/*
 * STEP 5. 통합 데이터셋/DB/대시보드 데이터 생성
 * 입력 : data/raw/kapt/kapt_list_raw.jsonl, kapt_detail_raw.jsonl, maintenance_raw.jsonl
 *        data/refined/water_quality_plants_2025.json (K-water 정수장 법정수질검사 2025)
 * 출력 : data/refined/apartments.csv, apartments.json, maintenance_history.csv, coverage.json, data_sources.json
 *        db/water_living_check.sqlite
 *        app/data/apartments.js, history.js, water_quality.js, meta.js
 */
const fs = require("fs");
const path = require("path");
const { readJsonl, readJson } = require("./lib/kapt_client");
const { toWgs84 } = require("./lib/coords");

const ROOT = path.resolve(__dirname, "..");
const RAW = path.join(ROOT, "data", "raw", "kapt");
const REF = path.join(ROOT, "data", "refined");
const APP = path.join(ROOT, "app", "data");
const DB = path.join(ROOT, "db");
for (const d of [REF, APP, DB]) fs.mkdirSync(d, { recursive: true });

/* ---------- 0. 분류 규칙 ---------- */
const CATS = [
  ["저수조", /저수조|물탱크|고가수조|지하저수조/],
  ["급수펌프", /부스터\s*펌프|가압\s*펌프|급수\s*펌프|급수펌프|부스터펌프|펌프\s*(교체|보수|수리|설치|개선)|(교체|보수|수리|설치).{0,6}펌프/],
  ["계량기·동파", /계량기|동파|동결/],
  ["보온", /보온|단열|히터|열선/],
  ["누수", /누수|누설|leak/i],
  ["수질·세척", /수질|녹물|배관\s*세척|세척|소독|청소.*(저수조|물탱크)/],
  ["급수배관", /급수\s*배관|수도\s*배관|급수관|노후관|급수\s*배관|배관\s*(교체|개선|보수|공사)|노후\s*배관|옥내\s*배관|입상관|지관/],
  ["급수설비", /급수|수도|상수도|밸브|감압|제수변|수도꼬치|수도꼭지/]
];
function classify(title) {
  for (const [name, re] of CATS) if (re.test(title)) return name;
  return "기타";
}
function normDate(s) {
  if (!s) return "";
  const m = String(s).match(/(\d{4})[-./]?(\d{2})[-./]?(\d{2})?/);
  if (!m) return "";
  return m[1] + "-" + m[2] + (m[3] ? "-" + m[3] : "");
}
function csvCell(v) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCsv(rows) { return "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n"; }

/* ---------- 1. 단지 목록 (K-apt getKaptList) ---------- */
const listRaw = readJsonl(path.join(RAW, "kapt_list_raw.jsonl"));
const listMap = new Map();
for (const r of listRaw) {
  if (!r.kaptCode) continue;
  if (!listMap.has(r.kaptCode)) listMap.set(r.kaptCode, r);
}
/* ---------- 2. 단지 상세 (K-apt 기본정보) ---------- */
const detailRaw = readJsonl(path.join(RAW, "kapt_detail_raw.jsonl"));
const detailMap = new Map();
for (const d of detailRaw) if (d.kaptCode && !detailMap.has(d.kaptCode)) detailMap.set(d.kaptCode, d);

/* ---------- 3. 유지관리 기록 ---------- */
const maintRaw = readJsonl(path.join(RAW, "maintenance_raw.jsonl"));
const recMap = new Map(); // record_type|record_id → record
for (const r of maintRaw) {
  if (!r.record_id) continue;
  const k = r.record_type + "|" + r.record_id;
  const prev = recMap.get(k);
  if (!prev) recMap.set(k, r);
  else if (r.keyword && !(prev.keywords || "").includes(r.keyword)) prev.keywords = ((prev.keywords || prev.keyword || "") + "," + r.keyword);
}
const records = [...recMap.values()].map((r) => {
  const date = r.record_type === "private_contract" ? (normDate(r.contract_date) || normDate(r.registered_date)) : (normDate(r.notice_date) || normDate(r.bid_deadline));
  return Object.assign({}, r, { category: classify(r.title || ""), main_date: date });
});
const recByCode = new Map();
const unmatchedRecords = [];
for (const r of records) {
  if (r.kapt_code && listMap.has(r.kapt_code)) {
    if (!recByCode.has(r.kapt_code)) recByCode.set(r.kapt_code, []);
    recByCode.get(r.kapt_code).push(r);
  } else {
    unmatchedRecords.push(r);
  }
}

/* ---------- 4. 통합 단지 레코드 ---------- */
const apartments = [];
let noCoord = 0, noAddr = 0, noDetail = 0;
for (const [code, l] of listMap) {
  const d = detailMap.get(code) || {};
  let lat = null, lon = null;
  if (typeof l.x === "number" && typeof l.y === "number" && l.x > 0 && l.y > 0) {
    try { const w = toWgs84(l.x, l.y); lat = w.lat; lon = w.lon; } catch (e) {}
  }
  // 좌표 타당성(한국 영역) 체크
  if (lat !== null && !(lat > 32.5 && lat < 39.0 && lon > 124.0 && lon < 131.5)) { lat = null; lon = null; }
  if (lat === null) noCoord++;
  const bjd = String(d._list ? d._list.bjdCode || "" : l.bjdCode || "");
  const sigCode = bjd.slice(0, 5);
  // 지번주소: 상세(우리단지 기본정보) 우선, 없으면 목록 API의 지번주소(addr) 사용
  const addrJibun = d.addrJibun || String(l.addr || "").trim();
  const addrRoad = d.addrRoad || "";
  // 상세의 사용승인일이 "0000-00-00"(K-apt 미기재 값)이면 목록의 사용승인 연월로 보완
  const listUse = l.kaptUsedate && !/^0000/.test(String(l.kaptUsedate)) ? String(l.kaptUsedate).replace(/^(\d{4})(\d{2})$/, "$1-$2") : "";
  const useDate = (d.useDate && !/^0000/.test(d.useDate)) ? d.useDate : listUse;
  const hh = d.householdCount || null;
  if (!addrJibun && !addrRoad) noAddr++;
  if (!d.kaptName) noDetail++;
  const recs = recByCode.get(code) || [];
  // 시군구명 보정: K-apt 법정동 트리의 시군구 노드명이 "고양덕양구"처럼 붙어 있는 경우가 있어
  // 전체 법정동명(bjdName, 예: "경기도 고양시 덕양구 원신동")에서 시도·읍면동을 떼어낸 이름을 우선 사용
  const sidoNm = l._sido || (d._list && d._list._sido) || "";
  const emdNm = l._emd || (d._list && d._list._emd) || "";
  let sggNm = l._sgg || (d._list && d._list._sgg) || "";
  const bn = String(l.bjdName || "").trim();
  if (bn && sidoNm && bn.startsWith(sidoNm)) {
    const rem = bn.slice(sidoNm.length).trim();
    const idx = emdNm ? rem.indexOf(emdNm) : -1;
    if (idx > 0) sggNm = rem.slice(0, idx).trim() || sggNm;
  }
  apartments.push({
    kaptCode: code,
    kaptName: d.kaptName || l.kaptName || "",
    listName: l.kaptName || "",
    sido: sidoNm,
    sgg: sggNm,
    emd: emdNm,
    bjdCode: bjd, sigCode,
    lat, lon,
    useDate,
    households: hh,
    dongCount: d.dongCount || null,
    category: d.category || "",
    saleType: d.saleType || "",
    mgmtType: d.mgmtType || "",
    heatType: d.heatType || "",
    corridorType: d.corridorType || "",
    totalArea: d.totalArea || "",
    exclusiveArea: d.exclusiveArea || "",
    phone: null, fax: null, // 공개데이터 연락처(전화·FAX)는 저장하지 않는다
    kaptJoinDate: d.kaptJoinDate || "",
    builder: d.builder || "", developer: d.developer || "",
    addrJibun, addrRoad,
    records: recs.length,
    hasDetail: !!d.kaptName,
    x: l.x, y: l.y,
    addrList: l.addr || ""
  });
}
// 정렬: 시도 → 시군구 → 이름
apartments.sort((a, b) => (a.sido + a.sgg + a.kaptName).localeCompare(b.sido + b.sgg + b.kaptName, "ko"));

/* ---------- 5. CSV 산출 ---------- */
const basicHeader = ["kaptCode", "kaptName", "sido", "sgg", "emd", "bjdCode", "sigCode", "lat", "lon", "useDate", "households", "dongCount", "category", "saleType", "mgmtType", "heatType", "corridorType", "totalArea", "exclusiveArea", "phone", "fax", "kaptJoinDate", "builder", "developer", "addrRoad", "addrJibun", "maintenanceRecords"];
fs.writeFileSync(path.join(REF, "apartments.csv"), toCsv([basicHeader].concat(apartments.map((a) => basicHeader.map((k) => a[k])))), "utf8");
fs.writeFileSync(path.join(REF, "apartments.json"), JSON.stringify({ generatedAt: new Date().toISOString(), count: apartments.length, items: apartments }), "utf8");

const mhHeader = ["record_type", "record_id", "kaptCode", "kaptName", "category", "title", "main_date", "contract_date", "registered_date", "notice_date", "bid_deadline", "bid_method", "state", "vendor", "amount", "contract_period", "region_tag", "keywords"];
fs.writeFileSync(path.join(REF, "maintenance_history.csv"), toCsv([mhHeader].concat(records.map((r) => [r.record_type, r.record_id, r.kapt_code, r.kapt_name || "", r.category, r.title, r.main_date, r.contract_date || "", r.registered_date || "", r.notice_date || "", r.bid_deadline || "", r.bid_method || "", r.state || "", r.vendor || "", r.amount || "", r.contract_period || "", (String(r.title || "").match(/^\[([^\]]+)\]/) || [])[1] || "", r.keywords || r.keyword || ""]))), "utf8");

/* ---------- 6. 수질(정수장) 데이터 ---------- */
let wq = null;
try { wq = readJson(path.join(REF, "water_quality_plants_2025.json"), null); } catch (e) {}
if (wq) {
  fs.writeFileSync(path.join(APP, "water_quality.js"), "window.WLC_WQ=" + JSON.stringify(wq) + ";\n", "utf8");
}

/* ---------- 7. 대시보드 데이터 ---------- */
// [code, name, sido, sgg, emd, lat, lon, useDate, hh, dong, heat, corridor, mgmt, sale, category, phone(항상 null: 연락처 미저장), addrRoad, addrJibun, builder, recCount, sigCode(법정동코드 앞 5자리)]
const pack = apartments.map((a) => [a.kaptCode, a.kaptName, a.sido, a.sgg, a.emd, a.lat === null ? null : +a.lat.toFixed(5), a.lon === null ? null : +a.lon.toFixed(5), a.useDate, a.households, a.dongCount, a.heatType, a.corridorType, a.mgmtType, a.saleType, a.category, null, a.addrRoad, a.addrJibun, a.builder, a.records, a.sigCode]);
fs.writeFileSync(path.join(APP, "apartments.js"), "window.WLC_APT=" + JSON.stringify(pack) + ";\n", "utf8");

// 유지관리 기록: 단지별 목록(최신 40건) + 전체 수
const histByCode = {};
const catNames = ["저수조", "급수펌프", "계량기·동파", "보온", "누수", "수질·세척", "급수배관", "급수설비", "기타"];
const catIdx = Object.fromEntries(catNames.map((c, i) => [c, i]));
const fullHist = {};
for (const [code, list] of recByCode) {
  list.sort((a, b) => String(b.main_date).localeCompare(String(a.main_date)));
  histByCode[code] = {
    n: list.length,
    c: catNames.map((c) => list.filter((r) => r.category === c).length),
    last: list[0].main_date || "",
    r: list.slice(0, 40).map((r) => [r.record_type === "bid_notice" ? "B" : "C", r.main_date || "", r.title || "", r.amount || null, r.vendor || "", r.state || r.bid_method || "", r.kapt_code])
  };
}
fs.writeFileSync(path.join(APP, "history.js"), "window.WLC_HIST=" + JSON.stringify({ cats: catNames, by: histByCode }) + ";\n", "utf8");

/* ---------- 8. 확보율 ---------- */
const N = apartments.length;
// 확보율: 소수 1자리 버림(전수가 아니면 100%로 표기되지 않게 한다)
const pct = (n) => N ? (n >= N ? 100 : Math.floor(n / N * 1000) / 10) : 0;
const withCoord = apartments.filter((a) => a.lat !== null).length;
const withAddr = apartments.filter((a) => a.addrJibun || a.addrRoad).length;
const withDetail = apartments.filter((a) => a.hasDetail).length;
const withUseDate = apartments.filter((a) => a.useDate).length;
const withHH = apartments.filter((a) => a.households).length;
const withSupply = 0; // K-apt 미제공
const withRecord = apartments.filter((a) => a.records > 0).length;
// histByCode[code].c 는 catNames 순서의 배열이므로 인덱스(catIdx)로 접근해야 함
const PIPE_CATS = ["저수조", "급수펌프", "급수배관", "계량기·동파", "수질·세척", "누수"];
const withPipeCat = apartments.filter((a) => {
  const h = histByCode[a.kaptCode];
  return h && PIPE_CATS.some((c) => (h.c[catIdx[c]] || 0) > 0);
}).length;
const bySido = {};
for (const a of apartments) {
  const k = a.sido || "(미분류)";
  if (!bySido[k]) bySido[k] = { name: k, count: 0, hh: 0, coord: 0, detail: 0, addr: 0, rec: 0, useDates: [] };
  const b = bySido[k];
  b.count++; b.hh += a.households || 0; if (a.lat !== null) b.coord++; if (a.hasDetail) b.detail++; if (a.addrJibun || a.addrRoad) b.addr++; if (a.records > 0) b.rec++;
  if (a.useDate) b.useDates.push(+a.useDate.slice(0, 4));
}
const bySgg = {};
for (const a of apartments) {
  const k = a.sigCode;
  if (!k) continue;
  if (!bySgg[k]) bySgg[k] = { sigCode: k, sgg: a.sgg, sido: a.sido, count: 0, hh: 0, rec: 0, coord: 0 };
  const b = bySgg[k]; b.count++; b.hh += a.households || 0; if (a.records > 0) b.rec++; if (a.lat !== null) b.coord++;
}
let wqSido = null;
if (wq && wq.plants) {
  wqSido = {};
  for (const p of wq.plants) {
    const k = p.region || "(미상)";
    if (!wqSido[k]) wqSido[k] = { plants: 0, checks: 0, ph: [], tb: [], cl: [], fe: [], gb: [] };
    const b = wqSido[k]; b.plants++;
    for (const r of p.rows || []) {
      b.checks++;
      const num = (v) => { const x = parseFloat(v); return isFinite(x) ? x : null; };
      if (num(r.ph) !== null) b.ph.push(num(r.ph)); if (num(r.tb) !== null) b.tb.push(num(r.tb));
      if (num(r.cl) !== null) b.cl.push(num(r.cl)); if (num(r.fe) !== null) b.fe.push(num(r.fe)); if (num(r.gb) !== null) b.gb.push(num(r.gb));
    }
  }
  for (const k in wqSido) { const b = wqSido[k]; const avg = (arr) => arr.length ? +(arr.reduce((s, x) => s + x, 0) / arr.length).toFixed(3) : null; b.avg = { ph: avg(b.ph), tb: avg(b.tb), cl: avg(b.cl), fe: avg(b.fe), gb: avg(b.gb) }; delete b.ph; delete b.tb; delete b.cl; delete b.fe; delete b.gb; }
}
const coverage = {
  generatedAt: new Date().toISOString(),
  total: N,
  bySido: Object.values(bySido).map((b) => ({ name: b.name, count: b.count, hh: b.hh, coord: b.coord, detail: b.detail, addr: b.addr, rec: b.rec })).sort((a, b) => b.count - a.count),
  bySgg: Object.values(bySgg).sort((a, b) => b.count - a.count),
  rates: {
    detail: { n: withDetail, pct: pct(withDetail) },
    useDate: { n: withUseDate, pct: pct(withUseDate) },
    households: { n: withHH, pct: pct(withHH) },
    address: { n: withAddr, pct: pct(withAddr) },
    coord: { n: withCoord, pct: pct(withCoord) },
    supplyType: { n: withSupply, pct: 0 },
    maintenanceAny: { n: withRecord, pct: pct(withRecord) },
    maintenancePipeEtc: { n: withPipeCat, pct: pct(withPipeCat) }
  },
  maintenance: {
    records: records.length,
    privateContracts: records.filter((r) => r.record_type === "private_contract").length,
    bidNotices: records.filter((r) => r.record_type === "bid_notice").length,
    complexes: recByCode.size,
    unmatched: unmatchedRecords.length,
    byCategory: catNames.map((c) => ({ c, n: records.filter((r) => r.category === c).length }))
  },
  waterQuality: wq ? { plants: wq.plants.length, checks: wq.meta && wq.meta.kwaterRows, kwaterRows: wq.meta && wq.meta.kwaterRows, sourceRows: wq.meta && wq.meta.totalRows, months: wq.meta && wq.meta.months, year: 2025, bySido: wqSido } : null,
  regionalOutageFreeze: { status: "미확보", reason: "data.go.kr 파일데이터(15118069 등)는 로그인/인증 필요" }
};
fs.writeFileSync(path.join(REF, "coverage.json"), JSON.stringify(coverage, null, 1), "utf8");

const sources = [
  { id: "kapt_list", name: "K-apt 공동주택관리정보시스템 — 관리정보 기본정보(전국 단지 조회)", url: "https://www.k-apt.go.kr/kaptinfo/openkaptinfo.do", method: "공개 웹 조회(인증키 불필요)", items: "단지코드, 단지명, 법정동코드, 법정동명, 좌표(TM 중부), 사용승인 연월, 지번주소", asOf: "수집일 기준 최신(2026-12)", status: "확보" },
  { id: "kapt_detail", name: "K-apt — 우리단지 기본정보(단지별 상세)", url: "https://www.k-apt.go.kr/kaptinfo/openkaptinfo.do", method: "공개 웹 조회(인증키 불필요)", items: "단지분류, 법정동·도로명주소, 분양형태, 관리방식, 난방방식, 복도유형, 연면적, 사용승인일, 동수, 세대수, 주거전용면적, 관리사무소 연락처, K-apt 가입일, 면적별 세대현황, 시공사/시행사", asOf: "수집일 기준 최신", status: "확보" },
  { id: "kapt_pc", name: "K-apt — 사업자 선정(수의계약) 결과 공개", url: "https://www.k-apt.go.kr/bid/privateContractList.do", method: "공개 웹 조회(키워드 검색)", items: "계약명, 단지명·단지코드, 계약업체, 등록일, 계약일, 계약금액, 계약기간", asOf: "2023-01-01 ~ 2026-12-30 등록분", status: "확보" },
  { id: "kapt_bid", name: "K-apt — 전국 입찰공고", url: "https://www.k-apt.go.kr/bid/bidList.do", method: "공개 웹 조회(키워드 검색)", items: "입찰공고명, 단지명·단지코드, 납찰방법, 입찰마감일, 상태, 공고일", asOf: "2023-01-01 ~ 2026-12-30 공고분", status: "확보" },
  { id: "kw_plant", name: "K-water — 법정수질검사결과(먹는물, 정수장) 2025", url: "https://www.data.go.kr/data/15093930/fileData.do", method: "파일데이터", items: "정수장 단위 월별 수질검사 결과(pH, 탁도, 잔류염소, 철, 일반세균, 총대장균 등) — 개별 단지·세대 수질 아님", asOf: "2025년 1~12월", status: "확보" },
  { id: "geo", name: "행정구역 경계(시도·시군구) — K-apt 공개 지도 데이터", url: "https://www.k-apt.go.kr/knew/js/geojson/TL_SCCO_SIG.js", method: "공개 파일", items: "시도 15개(원본에 없는 대구는 시군구 경계로 보완), 시군구 249개 경계 — 2026년 신설 시군구 코드는 미반영", asOf: "내려받은 시점(2026-12-30)", status: "확보" },
  { id: "molit_basic", name: "국토교통부 — 공동주택 단지 기본정보(파일 15073271) / 기본정보 API(15058453) / 단지목록 API(15057332)", url: "https://www.data.go.kr/data/15073271/fileData.do", method: "파일데이터(로그인 필요) / OpenAPI(인증키 필요)", items: "급수방식, 건물구조, 최고층, 관리사무소 연락처, 데이터 갱신일 등", asOf: "-", status: "미확보(인증 필요)" },
  { id: "kwater_freeze", name: "K-water — 국가상수도 단수 및 동파(15118069) / 수도계량기 동파 정보 분석(15117811)", url: "https://www.data.go.kr/data/15118069/fileData.do", method: "파일데이터(로그인/보안문자 필요)", items: "시도별 단수 발생, 동파 계량기, 급수관 동결", asOf: "-", status: "미확보(인증/로그인 필요)" },
  { id: "kwater_quality_api", name: "K-water — 상수도법정수질정보(15090339), 급수과정 수질검사(15093986), 수도꼭지 수질(15093931)", url: "https://www.data.go.kr/data/15093931/fileData.do", method: "파일데이터/OpenAPI(인증키 필요)", items: "정수장·급수과정·수도꼭지 수질검사", asOf: "-", status: "미확보(인증 필요)" },
  { id: "kma", name: "기상청 — ASOS/AWS/단기예보", url: "https://www.data.go.kr/data/15057234/openapi.do", method: "OpenAPI(인증키 필요)", items: "최저기온, 한파일수", asOf: "-", status: "미확보(인증 필요)" },
  { id: "kosis", name: "KOSIS — 주택·가구·인구", url: "https://kosis.kr", method: "OpenAPI(인증키 필요)/웹", items: "시군구별 주택 수, 가구 수, 인구", asOf: "-", status: "미확보" },
  { id: "lh_sh", name: "LH·마이홈포털, SH·GH 등 지방공사 공공임대 단지정보", url: "https://www.data.go.kr/data/15080989/fileData.do", method: "파일데이터/OpenAPI(인증 필요)", items: "공공임대 단지 보강", asOf: "-", status: "미확보(인증 필요)" }
];
fs.writeFileSync(path.join(REF, "data_sources.json"), JSON.stringify(sources, null, 1), "utf8");
const meta = { generatedAt: coverage.generatedAt, total: N, coverage, sources, collectedRange: { contract: "2023-01-01~2026-12-30", bid: "2023-01-01~2026-12-30", searchDate: "202612" } };
fs.writeFileSync(path.join(APP, "meta.js"), "window.WLC_META=" + JSON.stringify(meta) + ";\n", "utf8");

/* ---------- 9. SQLite ---------- */
const { DatabaseSync } = require("node:sqlite");
const dbFile = path.join(DB, "water_living_check.sqlite");
if (fs.existsSync(dbFile)) fs.unlinkSync(dbFile);
const db = new DatabaseSync(dbFile);
db.exec(`
CREATE TABLE apartments (kapt_code TEXT PRIMARY KEY, kapt_name TEXT, list_name TEXT, sido TEXT, sgg TEXT, emd TEXT, bjd_code TEXT, sig_code TEXT, use_date TEXT, households INTEGER, dong_count INTEGER, category TEXT, sale_type TEXT, mgmt_type TEXT, heat_type TEXT, corridor_type TEXT, total_area TEXT, exclusive_area TEXT, phone TEXT, fax TEXT, kapt_join_date TEXT, builder TEXT, developer TEXT, src TEXT);
CREATE TABLE apartment_locations (kapt_code TEXT PRIMARY KEY, addr_road TEXT, addr_jibun TEXT, lat REAL, lon REAL, tm_x REAL, tm_y REAL, coord_src TEXT);
CREATE TABLE water_facilities (kapt_code TEXT PRIMARY KEY, supply_type TEXT, heat_type TEXT, corridor_type TEXT, note TEXT);
CREATE TABLE maintenance_history (record_type TEXT, record_id TEXT, kapt_code TEXT, kapt_name TEXT, category TEXT, title TEXT, main_date TEXT, contract_date TEXT, registered_date TEXT, notice_date TEXT, bid_deadline TEXT, bid_method TEXT, state TEXT, vendor TEXT, amount INTEGER, contract_period TEXT, keywords TEXT, PRIMARY KEY (record_type, record_id));
CREATE TABLE regional_outages (sido TEXT, year INTEGER, outages INTEGER, duration_hours REAL, affected_households INTEGER, source TEXT, status TEXT);
CREATE TABLE regional_freezing (sido TEXT, year INTEGER, frozen_meters INTEGER, frozen_pipes INTEGER, source TEXT, status TEXT);
CREATE TABLE water_quality (plant TEXT, region TEXT, loc TEXT, ym TEXT, sample_date TEXT, ph REAL, turbidity REAL, chlorine REAL, iron REAL, general_bacteria REAL, total_coliform TEXT, source TEXT);
CREATE TABLE weather (sido TEXT, year INTEGER, min_temp REAL, cold_days INTEGER, source TEXT, status TEXT);
CREATE TABLE data_sources (id TEXT PRIMARY KEY, name TEXT, url TEXT, method TEXT, items TEXT, as_of TEXT, status TEXT);
CREATE TABLE data_coverage (metric TEXT, numerator INTEGER, denominator INTEGER, rate_pct REAL, note TEXT);
CREATE INDEX idx_apt_sido_sgg ON apartments(sido, sgg);
CREATE INDEX idx_apt_name ON apartments(kapt_name);
CREATE INDEX idx_apt_sig ON apartments(sig_code);
CREATE INDEX idx_loc_sig ON apartment_locations(kapt_code);
CREATE INDEX idx_mh_code ON maintenance_history(kapt_code);
CREATE INDEX idx_mh_cat ON maintenance_history(category);
CREATE INDEX idx_mh_date ON maintenance_history(main_date);
CREATE VIRTUAL TABLE apartments_fts USING fts5(kapt_name, list_name, sgg, emd, kapt_code UNINDEXED, tokenize='unicode61 remove_diacritics 0');
`);
const ins = {
  apt: db.prepare("INSERT INTO apartments VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"),
  loc: db.prepare("INSERT INTO apartment_locations VALUES (?,?,?,?,?,?,?,?)"),
  fac: db.prepare("INSERT INTO water_facilities VALUES (?,?,?,?,?)"),
  mh: db.prepare("INSERT INTO maintenance_history VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"),
  wq: db.prepare("INSERT INTO water_quality VALUES (?,?,?,?,?,?,?,?,?,?,?,?)"),
  ds: db.prepare("INSERT INTO data_sources VALUES (?,?,?,?,?,?,?)"),
  dc: db.prepare("INSERT INTO data_coverage VALUES (?,?,?,?,?)")
};
db.exec("BEGIN");
for (const a of apartments) {
  ins.apt.run(a.kaptCode, a.kaptName, a.listName, a.sido, a.sgg, a.emd, a.bjdCode, a.sigCode, a.useDate, a.households, a.dongCount, a.category, a.saleType, a.mgmtType, a.heatType, a.corridorType, a.totalArea, a.exclusiveArea, a.phone, a.fax, a.kaptJoinDate, a.builder, a.developer, "K-apt 공개 화면(단지정보)");
  ins.loc.run(a.kaptCode, a.addrRoad, a.addrJibun, a.lat, a.lon, a.x, a.y, a.lat !== null ? "K-apt TM중부 좌표 → WGS84 변환" : "");
  ins.fac.run(a.kaptCode, "", a.heatType, a.corridorType, "급수방식은 K-apt 미제공, 국토교통부 공동주택 기본정보 API/파일 필요");
}
for (const r of records) {
  ins.mh.run(r.record_type, r.record_id, r.kapt_code || "", r.kapt_name || "", r.category, r.title || "", r.main_date || "", r.contract_date || "", r.registered_date || "", r.notice_date || "", r.bid_deadline || "", r.bid_method || "", r.state || "", r.vendor || "", r.amount || null, r.contract_period || "", r.keywords || r.keyword || "");
}
if (wq && wq.plants) for (const p of wq.plants) for (const r of p.rows || []) ins.wq.run(p.name, p.region || "", p.loc || "", r.ym || "", r.date || "", parseFloat(r.ph), parseFloat(r.tb), parseFloat(r.cl), parseFloat(r.fe), parseFloat(r.gb), r.tc || "", "K-water 법정수질검사(정수장) 2025");
for (const s of sources) ins.ds.run(s.id, s.name, s.url, s.method, s.items, s.asOf, s.status);
const covRows = [
  ["단지 상세정보 확보", withDetail, N, pct(withDetail), "K-apt 우리단지 기본정보 수집"],
  ["사용승인일 확보", withUseDate, N, pct(withUseDate), "K-apt 목록(연월)·상세(일자)"],
  ["세대수 확보", withHH, N, pct(withHH), "K-apt 상세"],
  ["주소 확보", withAddr, N, pct(withAddr), "지번 또는 도로명"],
  ["좌표 확보", withCoord, N, pct(withCoord), "TM중부 → WGS84 변환"],
  ["급수방식 확보", withSupply, N, 0, "K-apt 미제공. 국토부 공동주택 기본정보 필요"],
  ["수도시설 공개기록 보유 단지", withRecord, N, pct(withRecord), "K-apt 입찰공고·수의계약에서 키워드 검색된 기록 기준"],
  ["배관·저수조·펌프 등 기록 보유 단지", withPipeCat, N, pct(withPipeCat), "분류: 저수조/급수펌프/계량기·동파/수질·세척/누수/급수배관"],
  ["지역 단수·동파 연결", 0, N, 0, "K-water 파일데이터 미확보(인증 필요)"],
  ["수질(시도 단위 정수장) 연결", wqSido ? Object.keys(wqSido).length : 0, 15, wqSido ? +(Object.keys(wqSido).length / 15 * 100).toFixed(1) : 0, "정수장 수질만. 단지·세대 수질 아님"]
];
for (const c of covRows) ins.dc.run(c[0], c[1], c[2], c[3], c[4]);
// 검색 인덱스(FTS5): 단지명·시군구·읍면동. 한국어는 형태소 분석 없이 unicode61 토큰 → 접두 검색은 "래미안*" 형태 사용
db.exec("INSERT INTO apartments_fts(kapt_name, list_name, sgg, emd, kapt_code) SELECT kapt_name, list_name, sgg, emd, kapt_code FROM apartments");
db.exec("COMMIT");
db.close();

console.log("apartments", N, "detail", withDetail, "coord", withCoord, "addr", withAddr, "records", records.length, "recordComplexes", recByCode.size, "unmatched", unmatchedRecords.length);
console.log("sizes: apt.js", (fs.statSync(path.join(APP, "apartments.js")).size / 1024).toFixed(0) + "KB", "history.js", (fs.statSync(path.join(APP, "history.js")).size / 1024).toFixed(0) + "KB", "meta.js", (fs.statSync(path.join(APP, "meta.js")).size / 1024).toFixed(0) + "KB", "db", (fs.statSync(dbFile).size / 1024).toFixed(0) + "KB");
