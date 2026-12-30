/*
 * Water Living Check — 정수장 월별 수질 상세 데이터 생성 (수질 확인 페이지 전용)
 *
 *   npm run data:quality   (= node scripts/build_water_quality_details.js)
 *
 * 원본: 「한국수자원공사_법정수질검사결과_먹는물_정수장_2025년.csv」
 *   - 공공데이터포털 파일데이터(15093930), 2025년 1~12월, 67개 컬럼, 5,200행
 *   - 이 중 수도사업자 = 한국수자원공사 인 39개 정수장 × 12개월 = 468행을 사용한다.
 *   - 값은 원본 그대로(숫자는 숫자로, '불검출'·'적합'은 문자열로) 옮기며,
 *     비어 있는 칸은 null(= 화면에서 "측정 정보 없음")로 남긴다. 임의 생성·보정 없음.
 *
 * 출력: app/data/water_quality_plants.json
 *   { meta, indicators[], regions[], plants[{ name, region, loc, src, cap, months, rows[{ym,date,...}] }] }
 *   → 사이트의 '수질 확인'(#/quality) 페이지가 읽는다.
 *   → npm run data(scripts/refresh_data.js)는 water_quality.json만 다시 쓰고 이 파일은 건드리지 않는다.
 *
 * csv 경로는 인자로 넘길 수 있다: node scripts/build_water_quality_details.js "C:\\...\\file.csv"
 * 인자가 없으면 저장소 안팎의 알려진 위치에서 같은 파일을 찾는다(인턴실습 → water-trust → dashboard-materials).
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const REPO = path.resolve(ROOT, "..");
const OUT = path.join(ROOT, "app", "data", "water_quality_plants.json");
const CSV_NAME = "한국수자원공사_법정수질검사결과_먹는물_정수장_2025년.csv";
const UPDATED = "2026-12-30";

const CSV_CANDIDATES = [
  process.argv[2],
  path.join(REPO, "인턴실습", CSV_NAME),
  path.join(REPO, "water-trust", "data", "raw", CSV_NAME),
  path.join(REPO, "dashboard-materials", CSV_NAME),
  path.join(ROOT, "data", "incoming", CSV_NAME)
].filter(Boolean);

function findCsv() {
  for (const p of CSV_CANDIDATES) if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  return null;
}

/* ---------- CSV 파서(따옴표 필드 지원, UTF-8 BOM 허용) ---------- */
function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  const s = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
  return rows.filter(r => r.length > 1 || (r[0] || "").trim() !== "");
}

/* ---------- 지표 정의(기준·단위·쉬운 설명) ----------
 * 기준/단위/근거는 기존 공개 기준표(app/data/water_quality.js의 standards, 별표1 기반)를 그대로 사용한다.
 * 여기서 추가하는 것은 화면용 묶음(group)과 일반인용 쉬운 설명(meaning)뿐이다. */
const EXTRA = {
  tb: { group: "핵심", order: 1, meaning: "물이 흐린 정도예요. 숫자가 작을수록 맑으며, 0.5 NTU 이하를 기준으로 해요." },
  ph: { group: "핵심", order: 2, meaning: "물의 산성·알칼리성 정도예요. 7에 가까우면 중성이고, 5.8~8.5 사이를 기준으로 해요." },
  cl: { group: "핵심", order: 3, meaning: "물을 소독하고 남은 염소 성분이에요. 세균이 번식하지 않도록 도와주며, 4.0 mg/L 이하를 기준으로 해요." },
  gb: { group: "핵심", order: 4, meaning: "물 1 mL에 있는 일반 세균 수예요. 100 CFU/mL 이하를 기준으로 해요." },
  tc: { group: "미생물", order: 5, meaning: "오염 여부를 살피는 대장균군이 있는지 확인해요. 100 mL에서 나오지 않아야(불검출) 해요." },
  ec: { group: "미생물", order: 6, meaning: "대장균 또는 분원성대장균군이 있는지 확인해요. 100 mL에서 나오지 않아야(불검출) 해요." },
  fe: { group: "금속·무기물질", order: 7, meaning: "배관 등에서 녹이 섞여 나올 때 늘어나는 금속이에요. 0.3 mg/L 이하를 기준으로 해요." },
  cu: { group: "금속·무기물질", order: 8, meaning: "구리 배관에서 녹아 나올 수 있는 금속이에요. 1 mg/L 이하를 기준으로 해요." },
  pb: { group: "금속·무기물질", order: 9, meaning: "오래된 배관 등에서 나올 수 있는 중금속이에요. 0.01 mg/L 이하를 기준으로 해요." },
  as: { group: "금속·무기물질", order: 10, meaning: "자연 상태에서도 나올 수 있는 중금속이에요. 0.01 mg/L 이하를 기준으로 해요." },
  hg: { group: "금속·무기물질", order: 11, meaning: "극소량도 기준으로 관리하는 중금속이에요. 0.001 mg/L 이하를 기준으로 해요." },
  no3: { group: "금속·무기물질", order: 12, meaning: "질소 화합물로, 비료 등에서 유입될 수 있어요. 10 mg/L 이하를 기준으로 해요." },
  hard: { group: "심미적 영향", order: 13, meaning: "물에 녹아 있는 칼슘·마그네슘의 양, 즉 물의 단단한 정도예요. 300 mg/L 이하를 기준으로 해요." },
  odor: { group: "심미적 영향", order: 14, meaning: "소독 냄새 외에 다른 냄새가 없는지 보는 항목이에요. 결과가 '적합'이면 기준을 충족해요." },
  taste: { group: "심미적 영향", order: 15, meaning: "소독 맛 외에 다른 맛이 없는지 보는 항목이에요. 결과가 '적합'이면 기준을 충족해요." }
};

function loadWq() {
  const file = path.join(ROOT, "app", "data", "water_quality.js");
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  return ctx.window.WLC_WQ;
}

function toValue(raw) {
  if (raw === undefined || raw === null) return null;
  const s = String(raw).trim();
  if (s === "" || s === "-" || s === "NA" || s === "N/A") return null; // 결측 → null (측정 정보 없음)
  if (!isNaN(Number(s))) return Number(s);
  return s; // '불검출', '적합' 등 원문 유지
}

function monthRange(yms) {
  const sorted = [...yms].sort();
  if (!sorted.length) return [];
  let [y, m] = sorted[0].split("-").map(Number);
  const [ey, em] = sorted[sorted.length - 1].split("-").map(Number);
  const out = [];
  while (y < ey || (y === ey && m <= em)) {
    out.push(y + "-" + String(m).padStart(2, "0"));
    m++; if (m > 12) { m = 1; y++; }
    if (out.length > 240) break;
  }
  return out;
}

function main() {
  const csvFile = findCsv();
  if (!csvFile) {
    console.error("[build_water_quality_details] 원본 CSV를 찾을 수 없습니다.");
    console.error("  찾은 위치 후보:\n   - " + CSV_CANDIDATES.join("\n   - "));
    console.error("  사용법: node scripts/build_water_quality_details.js <CSV 경로>");
    process.exit(1);
  }
  const table = parseCsv(fs.readFileSync(csvFile, "utf8"));
  const head = table[0].map(h => h.trim());
  const recs = table.slice(1);
  const col = name => head.indexOf(name);
  const cYm = col("검사연월"), cOp = col("수도사업자"), cName = col("시설명"), cLoc = col("소재지"),
    cSrc = col("수원"), cCap = col("시설용량"), cDate = col("채수일자");
  for (const [n, i] of [["검사연월", cYm], ["수도사업자", cOp], ["시설명", cName], ["탁도", col("탁도")], ["수소이온농도", col("수소이온농도")], ["잔류염소", col("잔류염소")]]) {
    if (i < 0) { console.error("[build_water_quality_details] CSV에 '" + n + "' 컬럼이 없습니다."); process.exit(1); }
  }

  const kw = recs.filter(r => String(r[cOp] || "").trim() === "한국수자원공사");
  if (!kw.length) { console.error("[build_water_quality_details] 수도사업자='한국수자원공사' 행이 없습니다."); process.exit(1); }

  const wq = loadWq();
  const plantMeta = new Map((wq.plants || []).map(p => [p.name, p]));

  /* 지표: 기존 기준표(standards) 중 이 CSV에 실제 컬럼이 있는 것만, 정해진 순서로 */
  const indicators = (wq.standards || [])
    .filter(s => col(s.csv) >= 0 && EXTRA[s.key])
    .map(s => {
      const e = EXTRA[s.key];
      const o = { key: s.key, csv: s.csv, name: s.name, short: s.short, easy: s.easy, meaning: e.meaning, group: e.group, core: e.group === "핵심", unit: s.unit || "", type: s.type, criterion: s.criterion, legality: s.legality };
      if (s.min !== undefined) o.min = s.min;
      if (s.max !== undefined) o.max = s.max;
      o._order = e.order;
      return o;
    })
    .sort((a, b) => a._order - b._order);
  for (const ind of indicators) delete ind._order;
  if (!indicators.length) { console.error("[build_water_quality_details] 사용할 지표가 없습니다."); process.exit(1); }
  const csvIndex = new Map(indicators.map(ind => [ind.key, col(ind.csv)]));

  /* 정수장별 월별 행 구성 */
  const byPlant = new Map();
  for (const r of kw) {
    const name = String(r[cName] || "").trim();
    if (!name) continue;
    if (!byPlant.has(name)) byPlant.set(name, []);
    const row = { ym: String(r[cYm] || "").trim(), date: String(r[cDate] || "").trim() || null };
    for (const ind of indicators) row[ind.key] = toValue(r[csvIndex.get(ind.key)]);
    byPlant.get(name).push(row);
  }
  const allYms = new Set(); for (const rows of byPlant.values()) for (const row of rows) if (row.ym) allYms.add(row.ym);
  const months = monthRange([...allYms]);

  const plants = [];
  let missingCells = 0, monthGaps = 0, recordCount = 0;
  for (const [name, rows] of byPlant) {
    const meta = plantMeta.get(name) || {};
    const csvLoc = String((kw.find(r => String(r[cName] || "").trim() === name) || [])[cLoc] || "").trim();
    const csvSrc = String((kw.find(r => String(r[cName] || "").trim() === name) || [])[cSrc] || "").trim();
    const csvCap = Number(String((kw.find(r => String(r[cName] || "").trim() === name) || [])[cCap] || "").replace(/[^0-9.]/g, ""));
    const byYm = new Map(rows.filter(r => r.ym).map(r => [r.ym, r]));
    const full = months.map(ym => {
      const hit = byYm.get(ym);
      if (hit) return hit;
      monthGaps++;
      const blank = { ym, date: null };
      for (const ind of indicators) blank[ind.key] = null;
      return blank;
    });
    full.sort((a, b) => a.ym.localeCompare(b.ym));
    for (const row of full) {
      recordCount++;
      for (const ind of indicators) if (row[ind.key] === null) missingCells++;
    }
    const withDate = full.filter(r => r.date).map(r => r.date).sort();
    plants.push({
      name,
      region: meta.region || null,
      loc: csvLoc || meta.loc || "",
      src: csvSrc || meta.src || "",
      cap: Number.isFinite(csvCap) && csvCap > 0 ? csvCap : (meta.cap || null),
      months: full.filter(r => r.date).length,
      latestDate: withDate.length ? withDate[withDate.length - 1] : null,
      rows: full
    });
  }

  /* 지역(시·도) 묶음 — 기존 정수장 목록의 순서를 유지 */
  const regionOrder = [];
  for (const p of wq.plants || []) if (p.region && !regionOrder.includes(p.region)) regionOrder.push(p.region);
  for (const p of plants) if (p.region && !regionOrder.includes(p.region)) regionOrder.push(p.region);
  const regions = regionOrder.map(name => {
    const list = plants.filter(p => p.region === name).map(p => p.name);
    return { name, plants: list };
  }).filter(r => r.plants.length);
  const noRegion = plants.filter(p => !p.region).map(p => p.name);

  const out = {
    meta: {
      source: "공공데이터포털 「한국수자원공사_법정수질검사결과_먹는물_정수장」(파일데이터, 2025년 1~12월)",
      sourceUrl: "https://www.data.go.kr/data/15093930/fileData.do",
      sourceFile: path.basename(csvFile),
      operator: "한국수자원공사",
      period: months.length ? months[0] + " ~ " + months[months.length - 1] : "",
      months: months.length,
      plantCount: plants.length,
      recordCount,
      standardsSource: "「먹는물 수질기준 및 검사 등에 관한 규칙」 별표 1 (먹는물의 수질기준)",
      standardsFile: "먹는물_수질기준_별표1.pdf",
      note: "정수장 단위 월별 법정검사 결과(채수일 기준). 개별 가수도·음수대·세대 수도꼭지 측정값이 아니다.",
      scopeNote: "정수장(지역 참고자료)만 확보. 아파트 저수조·개별 세대 수도꼭지 검사 결과는 미확보.",
      missingPolicy: "빈 값은 null로 두며 화면에서 '측정 정보 없음'으로 표시한다. 값을 임의로 채우지 않는다.",
      generatedAt: UPDATED
    },
    indicators,
    regions,
    plants
  };

  fs.writeFileSync(OUT, JSON.stringify(out), "utf8");
  const kb = Math.round(fs.statSync(OUT).size / 1024);
  console.log("[build_water_quality_details] 완료 — " + OUT.replace(REPO + path.sep, ""));
  console.log("  원본 CSV     " + csvFile.replace(REPO + path.sep, ""));
  console.log("  정수장       " + plants.length + "곳 / 지역 " + regions.length + "개 / 기간 " + out.meta.period);
  console.log("  검사 행      " + recordCount + "행 (월 누락 " + monthGaps + ", 결측 칸 " + missingCells + ")");
  console.log("  지표         " + indicators.length + "개 (" + indicators.map(i => i.key).join(", ") + ")");
  console.log("  파일 크기    " + kb + " KB");
  if (noRegion.length) console.log("  시·도 미분류 정수장: " + noRegion.join(", "));
  if (plants.length !== 39 || recordCount !== 468) console.log("  주의: 기존 안내(39곳·468행)와 숫자가 다릅니다. 원본을 확인하세요.");
}

main();
