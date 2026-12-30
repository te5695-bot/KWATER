/*
 * Water Living Check — 데이터 갱신 명령 (한 번에: 가져오기 → 정제 → 검증 → 웹데이터 반영)
 *
 *   npm run data        (= node scripts/refresh_data.js)
 *
 * 1) 기존 저장소의 공개데이터(app/data/*.js: K-apt 22,671단지 · 유가관리 기록 · K-water 정수장 수질 · 국내 사례 R1~R6)를
 *    웹서비스가 바로 읽는 표준 JSON(app/data/{apartments,water_quality,water_supply,maintenance,measurements,inference_rules,coverage}.json)으로
 *    다시 만듭니다.
 * 2) data/incoming/ 폴더에 새 자료(CSV/JSON, UTF-8 또는 CP949)를 넣어 두면 컬럼 이름을 자동 인식·매핑해 함께 반영합니다.
 *    (아파트 기본정보 / 수질검사 / 실측 유량 / 시설 관리기록 / 급수정보)
 * 3) 매핑 실패·중복·결측은 data/review/ 아래 리포트로 남기고 원본은 수정하지 않습니다.
 *
 * 새 자료의 컬럼 예시(한글·영문 모두 허용):
 *   아파트:  단지코드|kapt_code|apartment_id, 단지명|kapt_name|apartment_name, 시도|sido, 시군구|sigungu|sgg,
 *            도로명주소|road_address, 사용승인일|use_date|approval_date, 세대수|households, 최고층|max_floor, 급수방식|water_supply_type
 *   수질:    검사일|inspection_date, 검사지점|inspection_point, 지점유형|inspection_type, 탁도|turbidity, 철|iron, 망간|manganese,
 *            잔류염소|residual_chlorine, pH|ph, 일반세균|bacteria, 총대장균군|total_coliform, 결과|result, 출처|source
 *   실측:    단지코드|apartment_id, 유량|flow_lpm, 수압|pressure_mpa, 측정일|measurement_date, 측정위치|measurement_location,
 *            측정방법|measurement_method, 출처|source
 *   관리:    단지코드|apartment_id, 공사명|construction_name, 공사일|construction_date, 공사범위|construction_scope,
 *            관리기록|management_record, 출처|source
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const APP_DATA = path.join(ROOT, "app", "data");
const INCOMING = path.join(ROOT, "data", "incoming");
const REVIEW = path.join(ROOT, "data", "review");
const UPDATED = "2026-12-30";

fs.mkdirSync(INCOMING, { recursive: true });
fs.mkdirSync(REVIEW, { recursive: true });

function loadJsGlobal(file, name) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  return ctx.window[name];
}
function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { return fallback; }
}
function writeJson(file, obj) { fs.writeFileSync(file, JSON.stringify(obj), "utf8"); return fs.statSync(file).size; }

/* ---------- 1) 기존 공개데이터 로드 ---------- */
const WAPT = loadJsGlobal(path.join(APP_DATA, "apartments.js"), "WLC_APT");
const WHIST = loadJsGlobal(path.join(APP_DATA, "history.js"), "WLC_HIST");
const WWQ = loadJsGlobal(path.join(APP_DATA, "water_quality.js"), "WLC_WQ");
const WMETA = loadJsGlobal(path.join(APP_DATA, "meta.js"), "WLC_META");
const WCASES = loadJsGlobal(path.join(APP_DATA, "cases.js"), "WLC_CASES");
const I = window_freeze({ CODE: 0, NAME: 1, SIDO: 2, SGG: 3, EMD: 4, LAT: 5, LON: 6, USE: 7, HH: 8, DONG: 9, HEAT: 10, CORR: 11, MGMT: 12, SALE: 13, CAT: 14, PHONE: 15, ROAD: 16, JIBUN: 17, BUILDER: 18, REC: 19, SIG: 20 });
function window_freeze(o) { return o; }

const apartments = WAPT.map(a => ({
  id: a[I.CODE], name: a[I.NAME], sido: a[I.SIDO], sigg: a[I.SGG], emd: a[I.EMD],
  lat: a[I.LAT], lon: a[I.LON], approval: a[I.USE], hh: a[I.HH], dong: a[I.DONG],
  heat: a[I.HEAT], corr: a[I.CORR], mgmt: a[I.MGMT], sale: a[I.SALE], cat: a[I.CAT],
  phone: a[I.PHONE], road: a[I.ROAD], jibun: a[I.JIBUN], builder: a[I.BUILDER], rec: a[I.REC], sig: a[I.SIG]
}));

const wqBySido = (WMETA.coverage.waterQuality && WMETA.coverage.waterQuality.bySido) || {};
const standards = (WWQ.standards || []).map(s => ({ key: s.key, name: s.name, short: s.short, unit: s.unit, criterion: s.criterion, legality: s.legality, type: s.type, max: s.max, min: s.min }));
const water_quality = {
  meta: Object.assign({}, WWQ.meta, { updated: UPDATED, scopeNote: "정수장(지역 참고자료)만 확보. 아파트 저수조·개별 세대 수도꼭지 검사 결과는 미확보." }),
  standards,
  stats: WWQ.stats ? { checks: WWQ.stats.checks, pass: WWQ.stats.pass, fail: WWQ.stats.fail, missing: WWQ.stats.missing, byItem: WWQ.stats.byItem } : null,
  plants: (WWQ.plants || []).map(p => ({ name: p.name, loc: p.loc, region: p.region, src: p.src, cap: p.cap, rows: (p.rows || []).length })),
  bySido: wqBySido,
  records: []
};
const water_supply = { meta: { updated: UPDATED, available: false, note: "급수방식(직결·저수조+가압 등)은 K-apt 공개정보에 포함되지 않아 미확보입니다. data/incoming 에 급수방식 자료를 넣으면 연결됩니다." }, by: {} };
const maintenance = { meta: { updated: UPDATED, source: "K-apt 공동주택관리정보시스템 공개 입찰·계약 자료", types: { C: "계약", B: "입찰공고" }, total: 0, codes: 0 }, cats: WHIST.cats, by: WHIST.by };
let maintTotal = 0, maintCodes = 0;
for (const k of Object.keys(maintenance.by)) { maintCodes++; maintTotal += (maintenance.by[k].r || []).length; }
maintenance.meta.total = maintTotal; maintenance.meta.codes = maintCodes;
const measurements = { meta: { updated: UPDATED, count: 0, note: "공개된 단지·세대 실측 유량 자료는 아직 없습니다. 사용자가 직접 측정한 값은 브라우저(localStorage)에만 저장됩니다. data/incoming 에 실측자료(flow_lpm)를 넣으면 여기 연결됩니다." }, items: [] };

const inference_rules = (WCASES.cases || []).map(c => ({
  rule_id: c.rule ? c.rule.id : null,
  rule_name: c.title,
  category: c.category,
  region: c.region,
  period: c.period,
  building_type: c.buildingType,
  conditions: (c.rule && c.rule.if) || [],
  conclusion: (c.rule && c.rule.then) || "",
  required_data: c.unknown || [],
  confirmed_facts: c.observed || [],
  possible_causes: c.investigation || [],
  domestic_evidence: [{
    case_id: c.id, title: c.title, region: c.region, period: c.period, building_type: c.buildingType, role: c.role,
    source_org: c.source && c.source.org, source_doc: c.source && c.source.doc, source_url: c.source && c.source.url,
    retrieved: c.source && c.source.retrieved, original_checked: !!(c.source && c.source.originalChecked)
  }],
  source_url: c.source ? c.source.url : null,
  limitations: c.unknown || [],
  corrections: c.corrections || [],
  recommended_actions: [(c.rule && c.rule.then) || ""].filter(Boolean),
  status: "INFERRED", independent_verified: 0
}));

const coverage = {
  updated: UPDATED, total: apartments.length,
  bySido: (WMETA.coverage.bySido || []).map(s => ({ name: s.name, count: s.count, hh: s.hh, coord: s.coord, detail: s.detail, addr: s.addr, rec: s.rec })),
  waterQuality: { plants: water_quality.plants.length, checks: water_quality.stats ? water_quality.stats.checks : 0, bySido: wqBySido, years: WWQ.meta && WWQ.meta.months ? "2025년" : "" },
  maintenance: { total: maintTotal, codes: maintCodes, types: maintenance.meta.types },
  cases: inference_rules.length,
  sources: WMETA.sources || null,
  missing: [
    "단지별 급수방식(직결·저수조+가압·부스터펌프)",
    "단지·세대별 실측 유량·수압",
    "아파트 저수조 및 개별 세대 수도꼭지 수질검사 결과",
    "저수조 청소일·펌프 점검일·배관 교체일(공개 기록 외)",
    "서울특별시 등 정수장 평균 자료가 없는 시·도"
  ]
};

/* ---------- 2) 신규 자료(data/incoming) 가져오기 ---------- */
const REVIEW_LOG = { imported: [], skipped: [], unmatchedRows: 0 };
function decodeText(buf) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buf).replace(/^\uFEFF/, ""); }
  catch (e) { try { return new TextDecoder("euc-kr").decode(buf); } catch (e2) { return buf.toString("utf8"); } }
}
function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell.trim()); cell = ""; }
    else if (ch === "\n") { row.push(cell.trim()); rows.push(row); row = []; cell = ""; }
    else if (ch !== "\r") cell += ch;
  }
  if (cell.length || row.length) { row.push(cell.trim()); rows.push(row); }
  return rows.filter(r => r.length && r.some(v => v !== ""));
}
const ALIAS = {
  id: ["단지코드", "고유코드", "kapt_code", "apartment_id", "code", "아파트코드", "apt_code"],
  name: ["단지명", "아파트명", "kapt_name", "apartment_name", "name", "단지이름"],
  sido: ["시도", "시·도", "sido"],
  sigg: ["시군구", "시·군·구", "sgg", "sigungu"],
  emd: ["읍면동", "읍·면·동", "emd", "dong"],
  road: ["도로명주소", "road_address", "road", "주소"],
  jibun: ["지번주소", "jibun", "addr_jibun"],
  latchk: ["lat", "위도", "latitude"],
  lon: ["lon", "경도", "longitude"],
  approval: ["사용승인일", "use_date", "approval_date", "사용일"],
  hh: ["세대수", "households", "hh"],
  dong: ["동수", "동 수", "building_count", "dong_count"],
  max_floor: ["최고층", "max_floor"],
  heat: ["난방방식", "heat_type", "heat"],
  corr: ["복도유형", "corridor_type", "corr"],
  mgmt: ["관리방식", "mgmt_type", "management_type"],
  water_supply_type: ["급수방식", "water_supply_type", "supply_type"],
  phone: ["관리사무소", "관리사무소연락처", "management_office", "phone", "전화번호"],
  // 수질
  inspection_date: ["검사일", "검사일자", "inspection_date"],
  inspection_point: ["검사지점", "지점명", "inspection_point"],
  inspection_type: ["지점유형", "inspection_type"],
  water_plant: ["정수장", "정수장명", "water_plant"],
  turbidity: ["탁도", "turbidity"],
  iron: ["철", "iron"],
  manganese: ["망간", "manganese"],
  residual_chlorine: ["잔류염소", "residual_chlorine"],
  ph: ["ph", "pH", "수소이온농도"],
  bacteria: ["일반세균", "bacteria"],
  total_coliform: ["총대장균군", "total_coliform"],
  result: ["결과", "판정", "result"],
  standard: ["기준", "적용기준", "standard"],
  // 실측
  flow_lpm: ["유량", "유량(lpm)", "flow_lpm", "flow", "측정유량"],
  pressure_mpa: ["수압", "수압(mpa)", "pressure_mpa", "pressure"],
  supply_head: ["공급수두", "supply_head"],
  pipe_diameter: ["관경", "pipe_diameter"],
  pipe_length: ["배관길이", "배관 길이", "pipe_length"],
  pipe_material: ["배관재질", "배관 재질", "pipe_material"],
  pump_type: ["펌프종류", "펌프 종류", "pump_type"],
  pump_capacity: ["펌프용량", "펌프 용량", "pump_capacity"],
  floor_group: ["측정층구간", "측정 층 구간", "floor_group"],
  measurement_date: ["측정일", "측정일자", "measurement_date"],
  measurement_location: ["측정위치", "측정 위치", "measurement_location"],
  measurement_method: ["측정방법", "측정 방법", "measurement_method"],
  // 관리
  construction_name: ["공사명", "construction_name"],
  construction_date: ["공사일", "공사일자", "construction_date"],
  construction_scope: ["공사범위", "공사 범위", "construction_scope"],
  management_record: ["관리기록", "관리 기록", "management_record"],
  tank_cleaning_date: ["저수조청소일", "저수조 청소일", "tank_cleaning_date"],
  tank_inspection_date: ["저수조점검일", "저수조 점검일", "tank_inspection_date"],
  pipe_replacement_date: ["배관교체일", "배관 교체일", "pipe_replacement_date"],
  pump_inspection_date: ["펌프점검일", "펌프 점검일", "pump_inspection_date"],
  pump_replacement_date: ["펌프교체일", "펌프 교체일", "pump_replacement_date"],
  source: ["출처", "source", "자료출처"]
};
const LOOKUP = {};
for (const k of Object.keys(ALIAS)) for (const a of ALIAS[k]) LOOKUP[String(a).toLowerCase().replace(/\s+/g, "")] = k;
function normHeader(h) { return String(h || "").toLowerCase().replace(/\s+/g, "").replace(/[()]/g, ""); }
function mapHeader(h) { const n = normHeader(h); return LOOKUP[n] || LOOKUP[n.replace(/\(.*?\)/g, "")] || null; }
function normDate(v) {
  if (v === null || v === undefined) return null; let s = String(v).trim(); if (!s) return null;
  s = s.replace(/[.\/]/g, "-").replace(/년|월/g, "-").replace(/일/g, "");
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2);
  m = s.match(/^(\d{4})(\d{2})(\d{2})$/); if (m) return m[1] + "-" + m[2] + "-" + m[3];
  return null;
}
function num(v) { if (v === null || v === undefined || v === "") return null; const n = Number(String(v).replace(/[^0-9.\-]/g, "")); return isFinite(n) ? n : null; }
function classify(fields) {
  const s = new Set(fields);
  if (s.has("flow_lpm") || s.has("pressure_mpa")) return "measurements";
  if (s.has("turbidity") || s.has("inspection_date") || s.has("residual_chlorine")) return "water_quality";
  if (s.has("construction_name") || s.has("management_record") || s.has("tank_cleaning_date")) return "maintenance";
  if (s.has("water_supply_type") || s.has("pipe_material")) return "water_supply";
  if (s.has("name") && s.has("id")) return "apartments";
  return null;
}
const incomingFiles = fs.existsSync(INCOMING) ? fs.readdirSync(INCOMING).filter(f => /\.(csv|json)$/i.test(f)) : [];
const unmatched = [];
for (const fn of incomingFiles) {
  const full = path.join(INCOMING, fn);
  let rows = [];
  if (/\.json$/i.test(fn)) { const j = readJson(full, null); rows = Array.isArray(j) ? j : (j && Array.isArray(j.items) ? j.items : []); }
  else { const t = parseCsv(decodeText(fs.readFileSync(full))); const head = t[0] || []; rows = t.slice(1).map(r => { const o = {}; head.forEach((h, i) => o[h] = r[i]); return o; }); }
  if (!rows.length) { REVIEW_LOG.skipped.push({ file: fn, reason: "행이 없습니다." }); continue; }
  const headerMap = {}; let mappedCount = 0;
  for (const h of Object.keys(rows[0])) { const m = mapHeader(h); if (m) { headerMap[h] = m; mappedCount++; } }
  const fields = Object.values(headerMap);
  const kind = classify(fields);
  if (!kind || !mappedCount) { REVIEW_LOG.skipped.push({ file: fn, reason: "컬럼을 인식하지 못했습니다. 헤더 예시를 참고하세요.", headers: Object.keys(rows[0]) }); unmatched.push({ file: fn, headers: Object.keys(rows[0]) }); continue; }
  let ok = 0, bad = 0;
  for (const raw of rows) {
    const o = {}; for (const [h, m] of Object.entries(headerMap)) { const v = raw[h]; o[m] = (v === "" || v === undefined) ? null : v; }
    if (kind === "apartments") {
      if (!o.id && !o.name) { bad++; continue; }
      const id = o.id || ("U" + String(o.name).replace(/\s+/g, ""));
      const ex = apartments.find(a => a.id === id);
      const rec = Object.assign({}, ex || { id, sido: null, sigg: null, emd: null, lat: null, lon: null, approval: null, hh: null, dong: null, heat: null, corr: null, mgmt: null, sale: null, cat: null, phone: null, road: null, jibun: null, builder: null, rec: 0, sig: null }, {
        name: o.name || (ex && ex.name), sido: o.sido || (ex && ex.sido), sigg: o.sigg || (ex && ex.sigg), emd: o.emd || (ex && ex.emd),
        road: o.road || (ex && ex.road), jibun: o.jibun || (ex && ex.jibun), lat: num(o.lat), lon: num(o.lon), approval: normDate(o.approval) || (ex && ex.approval),
        hh: num(o.hh) !== null ? num(o.hh) : (ex && ex.hh), dong: num(o.dong) !== null ? num(o.dong) : (ex && ex.dong), heat: o.heat || (ex && ex.heat),
        corr: o.corr || (ex && ex.corr), mgmt: o.mgmt || (ex && ex.mgmt), phone: o.phone || (ex && ex.phone), source: o.source || "사용자 추가자료", updated: UPDATED
      });
      if (ex) Object.assign(ex, rec); else apartments.push(rec);
      if (o.water_supply_type) water_supply.by[id] = Object.assign(water_supply.by[id] || { source: o.source || "사용자 추가자료", updated: UPDATED }, { water_supply_type: o.water_supply_type });
      ok++;
    } else if (kind === "water_quality") {
      const rec = { inspection_id: o.inspection_id || null, inspection_date: normDate(o.inspection_date), inspection_point: o.inspection_point || null, inspection_type: o.inspection_type || null, water_plant: o.water_plant || null, turbidity: num(o.turbidity), iron: num(o.iron), manganese: num(o.manganese), residual_chlorine: num(o.residual_chlorine), ph: num(o.ph), bacteria: num(o.bacteria), total_coliform: o.total_coliform || null, standard: o.standard || null, result: o.result || null, source: o.source || fn, updated: UPDATED };
      if (!rec.inspection_date && !rec.inspection_point) { bad++; unmatched.push({ file: fn, row: rec }); continue; }
      water_quality.records.push(rec); ok++;
    } else if (kind === "measurements") {
      const rec = { apartment_id: o.id || null, flow_lpm: num(o.flow_lpm), pressure_mpa: num(o.pressure_mpa), supply_head: num(o.supply_head), pipe_diameter: num(o.pipe_diameter), pipe_length: num(o.pipe_length), pipe_material: o.pipe_material || null, pump_type: o.pump_type || null, pump_capacity: o.pump_capacity || null, floor_group: o.floor_group || null, measurement_date: normDate(o.measurement_date), measurement_location: o.measurement_location || null, measurement_method: o.measurement_method || null, source: o.source || fn, status: "MEASURED", updated: UPDATED };
      if (!(rec.flow_lpm > 0) && !(rec.pressure_mpa > 0)) { bad++; unmatched.push({ file: fn, row: rec }); continue; }
      if (rec.apartment_id && !apartments.some(a => a.id === rec.apartment_id)) { rec.link_status = "고유코드 미일치(검토 필요)"; bad++; unmatched.push({ file: fn, row: rec }); }
      measurements.items.push(rec); ok++;
    } else if (kind === "maintenance") {
      const id = o.id; if (!id) { bad++; continue; }
      const rec = [o.construction_name ? "C" : "M", normDate(o.construction_date) || normDate(o.tank_cleaning_date) || UPDATED, o.construction_name || o.management_record || "관리 기록", null, o.source || fn, o.construction_scope || "", id];
      const m = maintenance.by[id] || (maintenance.by[id] = { n: 0, c: [], last: null, r: [] });
      m.r.unshift(rec); m.n = m.r.length; m.last = rec[1]; ok++;
    } else if (kind === "water_supply") {
      const id = o.id; if (!id) { bad++; continue; }
      water_supply.by[id] = Object.assign(water_supply.by[id] || { updated: UPDATED }, { water_supply_type: o.water_supply_type || null, pipe_material: o.pipe_material || null, pipe_diameter: num(o.pipe_diameter), pipe_length: num(o.pipe_length), pump_type: o.pump_type || null, pump_capacity: o.pump_capacity || null, source: o.source || fn, updated: UPDATED });
      ok++;
    }
  }
  REVIEW_LOG.imported.push({ file: fn, kind, rows: rows.length, ok, bad });
  REVIEW_LOG.unmatchedRows += bad;
}
if (Object.keys(water_supply.by).length) water_supply.meta.available = true;

/* ---------- 3) 검증 + 산출 ---------- */
const idsSeen = new Set(), dupIds = [];
for (const a of apartments) { if (idsSeen.has(a.id)) dupIds.push(a.id); idsSeen.add(a.id); }
const validation = {
  updated: UPDATED,
  apartments: { total: apartments.length, duplicateIds: dupIds.length, missingName: apartments.filter(a => !a.name).length, missingCoord: apartments.filter(a => !(a.lat && a.lon)).length },
  water_quality: { sidoRegions: Object.keys(wqBySido).length, plants: water_quality.plants.length, checks: water_quality.stats ? water_quality.stats.checks : 0, incomingRecords: water_quality.records.length },
  maintenance: { total: maintTotal, codes: maintCodes },
  measurements: { total: measurements.items.length },
  water_supply: { codes: Object.keys(water_supply.by).length },
  inference_rules: { total: inference_rules.length, withSource: inference_rules.filter(r => r.source_url).length },
  incoming: REVIEW_LOG,
  missing: coverage.missing,
  nullPolicy: "결측치는 null 로 유지하며 0 이나 정상으로 바꾸지 않습니다."
};

/* ---------- 4) 저장 ---------- */
const sizes = {};
sizes.apartments = writeJson(path.join(APP_DATA, "apartments.json"), { meta: { source: "K-apt 공동주택관리정보시스템 공개데이터", updated: UPDATED, total: apartments.length, status: "OFFICIAL" }, items: apartments });
// 검색·자동완성용 경량 색인(웹 앱이 먼저 읽는 파일): [코드, 이름, 시도, 시군구, 도로명주소]
sizes.apartments_index = writeJson(path.join(APP_DATA, "apartments_index.json"), { meta: { updated: UPDATED, total: apartments.length }, rows: apartments.map(a => [a.id, a.name, a.sido, a.sigg, a.road || a.jibun || ""]) });
sizes.water_quality = writeJson(path.join(APP_DATA, "water_quality.json"), water_quality);
sizes.water_supply = writeJson(path.join(APP_DATA, "water_supply.json"), water_supply);
sizes.maintenance = writeJson(path.join(APP_DATA, "maintenance.json"), maintenance);
sizes.measurements = writeJson(path.join(APP_DATA, "measurements.json"), measurements);
sizes.inference_rules = writeJson(path.join(APP_DATA, "inference_rules.json"), { meta: { updated: UPDATED, source: "국내 공문·민원 처리사례 기반(원문 대조)", note: "설계 사례 6건. 독립 검증 0건 → '검증됨' 표기 금지. 근거자료가 없는 규칙은 포함하지 않음." }, rules: inference_rules });
sizes.coverage = writeJson(path.join(APP_DATA, "coverage.json"), coverage);
writeJson(path.join(REVIEW, "validation_report.json"), validation);
writeJson(path.join(REVIEW, "unmatched.json"), { updated: UPDATED, count: unmatched.length, items: unmatched });

console.log("[refresh_data] 완료 (" + UPDATED + ")");
console.log("  아파트        " + apartments.length + "건  (" + Math.round(sizes.apartments / 1024) + " KB)");
console.log("  유지관리 기록 " + maintTotal + "건 / " + maintCodes + "단지");
console.log("  정수장 수질   " + water_quality.plants.length + "곳 / " + Object.keys(wqBySido).length + "개 시도 (검사 " + (water_quality.stats ? water_quality.stats.checks : 0) + "건)");
console.log("  실측 유량     " + measurements.items.length + "건");
console.log("  급수정보      " + Object.keys(water_supply.by).length + "단지");
console.log("  추론 규칙     " + inference_rules.length + "개 (R1~R6)");
console.log("  신규 자료     " + incomingFiles.length + "개 파일 중 " + REVIEW_LOG.imported.length + "개 반영, 실패 " + REVIEW_LOG.skipped.length + " / 미매칭 행 " + REVIEW_LOG.unmatchedRows);
console.log("  리포트        data/review/validation_report.json, unmatched.json");
