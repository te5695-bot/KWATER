/* server/src/repo/apartmentsRepo.js — 단지 검색·상세·관리기록 요약 조회
 *  - DB(읽기 전용 SQLite) 있으면 FTS5(접두어) + LIKE OR 조건으로 검색, 없으면 services(JSON) 폴백
 *  - 응답 필드는 DB·JSON 어느 쪽이든 동일한 정규화 형태로 반환
 *  - 결측 값은 null 로 유지한다(빈 문자열/undefined → null). 0으로 대체하지 않는다.
 */
const { WATER_KEYWORDS } = require("../lib/rules"); // 관리기록 물 관련 키워드(단일 정의)

const NOTE_MAINT = "K-apt 공개 입찰·계약 자료입니다. 입찰공고만 있는 항목은 교체 완료가 아닙니다.";

// 관리기록 분류 순서(app/data/maintenance.json 의 cats 와 동일) — 실적 산정(급수환경 등급 근거)이 이 순서의 건수 배열을 쓴다.
const MAINT_CATEGORIES = ["저수조", "급수펌프", "계량기·동파", "보온", "누수", "수질·세척", "급수배관", "급수설비", "기타"];

const WATER_TITLE_SQL = WATER_KEYWORDS.map((k) => "title LIKE '%" + k + "%'").join(" OR ");

// apartments + apartment_locations + 관리기록 수(records)
const SELECT_ROW =
  "SELECT a.kapt_code, a.kapt_name, a.sido, a.sgg, a.emd, a.use_date, a.households, a.dong_count, " +
  "a.category, a.sale_type, a.mgmt_type, a.heat_type, a.corridor_type, a.builder, a.phone, " +
  "l.addr_road, l.addr_jibun, l.lat, l.lon, " +
  "(SELECT COUNT(*) FROM maintenance_history m WHERE m.kapt_code = a.kapt_code) AS records " +
  "FROM apartments a LEFT JOIN apartment_locations l ON l.kapt_code = a.kapt_code";

function nz(v) {
  return v === undefined || v === null || v === "" ? null : v;
}

function normalizeDbRow(r) {
  return {
    code: nz(r.kapt_code),
    name: nz(r.kapt_name),
    sido: nz(r.sido),
    sigg: nz(r.sgg),
    emd: nz(r.emd),
    road: nz(r.addr_road),
    jibun: nz(r.addr_jibun),
    lat: r.lat === undefined ? null : r.lat,
    lon: r.lon === undefined ? null : r.lon,
    households: r.households === undefined ? null : r.households,
    dongCount: r.dong_count === undefined ? null : r.dong_count,
    useDate: nz(r.use_date),
    category: nz(r.category),
    saleType: nz(r.sale_type),
    mgmtType: nz(r.mgmt_type),
    heatType: nz(r.heat_type),
    corridorType: nz(r.corridor_type),
    builder: nz(r.builder),
    records: r.records === undefined ? null : r.records,
    phone: nz(r.phone),
    status: "OFFICIAL",
    source: "K-apt"
  };
}

// app/data/apartments.json item → 정규화 형태
function normalizeJsonItem(a) {
  return {
    code: nz(a.id),
    name: nz(a.name),
    sido: nz(a.sido),
    sigg: nz(a.sigg),
    emd: nz(a.emd),
    road: nz(a.road),
    jibun: nz(a.jibun),
    lat: a.lat === undefined ? null : a.lat,
    lon: a.lon === undefined ? null : a.lon,
    households: a.hh === undefined ? null : a.hh,
    dongCount: a.dong === undefined ? null : a.dong,
    useDate: nz(a.approval),
    category: nz(a.cat),
    saleType: nz(a.sale),
    mgmtType: nz(a.mgmt),
    heatType: nz(a.heat),
    corridorType: nz(a.corr),
    builder: nz(a.builder),
    records: a.rec === undefined ? null : a.rec,
    phone: nz(a.phone),
    status: "OFFICIAL",
    source: "K-apt"
  };
}

// FTS5 질의: 따옴표·연산자 제거 후 각 단어 접두어 검색 (기존 app/server.js 와 동일 규칙)
function ftsQuery(s) {
  const terms = String(s || "")
    .replace(/["*()^:\-{}]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5);
  if (!terms.length) return "";
  return terms.map((t) => '"' + t + '"*').join(" ");
}

function likeArg(s) {
  return "%" + String(s).replace(/[\\%_]/g, (m) => "\\" + m) + "%";
}

function mapMaintRow(r) {
  const isBid = r.record_type === "bid_notice";
  const isContract = r.record_type === "private_contract";
  return {
    type: isBid ? "B" : isContract ? "C" : nz(r.record_type),
    typeLabel: isBid ? "입찰공고" : isContract ? "계약" : "관리기록",
    date: nz(r.main_date),
    title: nz(r.title),
    amount: r.amount === undefined ? null : r.amount,
    vendor: nz(r.vendor),
    scope: nz(r.keywords),
    category: nz(r.category),
    status: isBid ? "입찰 단계(교체 완료 아님)" : "공개 기록"
  };
}

function mapJsonMaintRecord(r) {
  const isBid = r.type === "B";
  return {
    type: r.type || null,
    typeLabel: r.type_label || (isBid ? "입찰공고" : "계약"),
    date: nz(r.date),
    title: nz(r.title),
    amount: r.amount === undefined ? null : r.amount,
    vendor: nz(r.vendor),
    scope: nz(r.scope),
    category: null,
    status: r.status || (isBid ? "입찰 단계(교체 완료 아님)" : "공개 기록")
  };
}

function createApartmentsRepo({ db, services, svc }) {
  const RECENT_LIMIT = 10;

  function searchDb(query) {
    const { q, sido, sigg, limit, offset } = query;
    const where = [];
    const args = [];
    if (sido) { where.push("a.sido = ?"); args.push(sido); }
    if (sigg) { where.push("a.sgg = ?"); args.push(sigg); }
    if (q) {
      const ors = [];
      const fq = ftsQuery(q);
      if (fq) {
        ors.push("a.kapt_code IN (SELECT kapt_code FROM apartments_fts WHERE apartments_fts MATCH ?)");
        args.push(fq);
      }
      const la = likeArg(q);
      ors.push("a.kapt_name LIKE ? ESCAPE '\\'"); args.push(la);
      ors.push("(a.sido || ' ' || a.sgg || ' ' || a.emd) LIKE ? ESCAPE '\\'"); args.push(la);
      ors.push("l.addr_road LIKE ? ESCAPE '\\'"); args.push(la);
      ors.push("l.addr_jibun LIKE ? ESCAPE '\\'"); args.push(la);
      ors.push("a.kapt_code LIKE ? ESCAPE '\\'"); args.push(la);
      where.push("(" + ors.join(" OR ") + ")");
    }
    const w = where.length ? " WHERE " + where.join(" AND ") : "";
    const countSql = "SELECT COUNT(*) AS n FROM apartments a LEFT JOIN apartment_locations l ON l.kapt_code = a.kapt_code" + w;
    const total = db.prepare(countSql).get(...args).n;
    const rows = db
      .prepare(SELECT_ROW + w + " ORDER BY a.sido, a.sgg, a.kapt_name LIMIT ? OFFSET ?")
      .all(...args, limit, offset);
    return { total, limit, offset, items: rows.map(normalizeDbRow) };
  }

  function searchJson(query) {
    const { q, sido, sigg, limit, offset } = query;
    const r = svc(() => services.apartment.search(q, { sido, sigg, limit, offset }));
    return { total: r.total, limit: r.limit, offset: r.offset, items: (r.items || []).map(normalizeJsonItem) };
  }

  function search(query) {
    return db ? searchDb(query) : searchJson(query);
  }

  function byCode(code) {
    if (db) {
      const row = db.prepare(SELECT_ROW + " WHERE a.kapt_code = ?").get(code);
      return row ? normalizeDbRow(row) : null;
    }
    const item = svc(() => services.apartment.byCode(code));
    return item ? normalizeJsonItem(item) : null;
  }

  // 경량 색인 벌크(B9 읽기 API) — 검색·자동완성용 22,671단지 { code, name, sido, sigg, road }.
  // DB 있으면 DB, 없으면 app/data/apartments_index.json 폴백(정적 파일과 같은 순서: 시도·시군구·단지명).
  // 정적 응답이라 앱 인스턴스당 한 번만 만들어 캐시한다.
  let indexCache = null;
  function index() {
    if (indexCache) return indexCache;
    let items;
    if (db) {
      items = db
        .prepare(
          "SELECT a.kapt_code, a.kapt_name, a.sido, a.sgg, l.addr_road FROM apartments a " +
            "LEFT JOIN apartment_locations l ON l.kapt_code = a.kapt_code ORDER BY a.sido, a.sgg, a.kapt_name"
        )
        .all()
        .map((r) => ({ code: nz(r.kapt_code), name: nz(r.kapt_name), sido: nz(r.sido), sigg: nz(r.sgg), road: nz(r.addr_road) }));
    } else {
      const j = svc(() => services.apartment.load("apartments_index"));
      items = (j.rows || []).map((r) => ({ code: nz(r[0]), name: nz(r[1]), sido: nz(r[2]), sigg: nz(r[3]), road: nz(r[4]) }));
    }
    indexCache = { count: items.length, items };
    return indexCache;
  }

  function maintCategoriesFromDb(code) {
    const rows = db.prepare("SELECT category, COUNT(*) AS n FROM maintenance_history WHERE kapt_code = ? GROUP BY category").all(code);
    const counts = new Map(rows.map((r) => [r.category, r.n]));
    return MAINT_CATEGORIES.map((name) => ({ name, count: counts.get(name) || 0 }));
  }

  function maintCategoriesFromJson(m, code) {
    const rec = (m.by || {})[code];
    const cats = Array.isArray(m.cats) && m.cats.length ? m.cats : MAINT_CATEGORIES;
    const counts = rec && Array.isArray(rec.c) ? rec.c : null;
    return cats.map((name, i) => ({ name, count: counts ? Number(counts[i]) || 0 : 0 }));
  }

  function maintenanceSummaryDb(code) {
    const total = db.prepare("SELECT COUNT(*) AS n FROM maintenance_history WHERE kapt_code = ?").get(code).n;
    if (!total) {
      return {
        total: 0, waterRelated: 0, recent: [], waterRecent: [],
        categories: maintCategoriesFromDb(code), status: "UNKNOWN", note: NOTE_MAINT
      };
    }
    const cols = "record_type, main_date, title, amount, vendor, keywords, category";
    const recent = db
      .prepare("SELECT " + cols + " FROM maintenance_history WHERE kapt_code = ? ORDER BY main_date DESC LIMIT ?")
      .all(code, RECENT_LIMIT)
      .map(mapMaintRow);
    const waterRelated = db
      .prepare("SELECT COUNT(*) AS n FROM maintenance_history WHERE kapt_code = ? AND (" + WATER_TITLE_SQL + ")")
      .get(code).n;
    const waterRecent = waterRelated
      ? db
          .prepare("SELECT " + cols + " FROM maintenance_history WHERE kapt_code = ? AND (" + WATER_TITLE_SQL + ") ORDER BY main_date DESC LIMIT ?")
          .all(code, RECENT_LIMIT)
          .map(mapMaintRow)
      : [];
    return { total, waterRelated, recent, waterRecent, categories: maintCategoriesFromDb(code), status: "OFFICIAL", note: NOTE_MAINT };
  }

  function maintenanceSummary(code) {
    if (db) return maintenanceSummaryDb(code);
    const m = svc(() => services.maintenance.byCode(code));
    const json = svc(() => services.apartment.load("maintenance"));
    const records = (m.records || []).map(mapJsonMaintRecord);
    const water = (m.water_records || []).map(mapJsonMaintRecord);
    return {
      total: m.total || 0,
      waterRelated: m.water_related || 0,
      recent: records.slice(0, RECENT_LIMIT),
      waterRecent: water.slice(0, RECENT_LIMIT),
      categories: maintCategoriesFromJson(json, code),
      status: m.status || (records.length ? "OFFICIAL" : "UNKNOWN"),
      note: m.note || NOTE_MAINT
    };
  }

  return { search, byCode, index, maintenanceSummary };
}

module.exports = { createApartmentsRepo, ftsQuery };
