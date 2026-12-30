/* test/api.v1.test.js — GET /api/v1/* 읽기 API 계약 테스트 (node --test, app.inject)
 *  실행: npm run test:api
 *  - DB(db/water_living_check.sqlite)가 있으면 DB 모드, 없으면 JSON 폴백 모드를 자동으로 검증
 *  - DB 전용 기대값(records=26 등)은 DB 가 있을 때만 확인하고, JSON 폴백은 별도 앱으로 확인
 */
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { buildApp } = require("../server/src/main.js");

const ROOT = path.resolve(__dirname, "..");
const DB_PATH = path.join(ROOT, "db", "water_living_check.sqlite");
const COVERAGE = JSON.parse(fs.readFileSync(path.join(ROOT, "app", "data", "coverage.json"), "utf8"));
const DATA_VERSION = COVERAGE.updated;
const HAS_DB = fs.existsSync(DB_PATH);

let app = null;
let jsonApp = null;

before(async () => {
  // 읽기 API 계약 테스트: 쓰기 DB(db/app.sqlite)는 열지 않는다(측정 테스트는 api.p2.test.js)
  app = await buildApp({ appDbPath: null, rateLimitMax: 10000, logger: false });
  jsonApp = await buildApp({ dbPath: null, appDbPath: null, rateLimitMax: 10000, logger: false });
});

after(async () => {
  if (app) await app.close();
  if (jsonApp) await jsonApp.close();
});

async function get(target, url, headers) {
  const res = await target.inject({ method: "GET", url, headers });
  let json = null;
  try {
    json = JSON.parse(res.body);
  } catch (e) {
    json = null;
  }
  return { res, json };
}

function enc(s) {
  return encodeURIComponent(s);
}

/* ---------- 1. health ---------- */
test("GET /api/v1/health — 상태·데이터 버전·no-store", async () => {
  const { res, json } = await get(app, "/api/v1/health");
  assert.equal(res.statusCode, 200);
  assert.equal(json.data.ok, true);
  assert.equal(json.data.apiVersion, "v1");
  assert.equal(json.data.db, HAS_DB);
  assert.equal(json.meta.dataVersion, DATA_VERSION);
  assert.equal(json.meta.storage, HAS_DB ? "db" : "json");
  assert.equal(res.headers["cache-control"], "no-store");
  assert.equal(res.headers.etag, undefined);
  assert.equal(res.headers["x-content-type-options"], "nosniff");
});

/* ---------- 2. 단지 검색 ---------- */
test("GET /api/v1/apartments — 봉투·정규화 필드·페이지네이션", async () => {
  const { res, json } = await get(app, "/api/v1/apartments?limit=3");
  assert.equal(res.statusCode, 200);
  assert.equal(json.data.total, COVERAGE.total);
  assert.equal(json.data.limit, 3);
  assert.equal(json.data.offset, 0);
  assert.equal(json.data.items.length, 3);
  assert.equal(json.meta.dataVersion, DATA_VERSION);
  assert.match(res.headers["cache-control"], /public, max-age=300/);
  assert.ok(res.headers.etag);

  const item = json.data.items[0];
  for (const key of ["code", "name", "sido", "sigg", "emd", "road", "jibun", "lat", "lon", "households", "dongCount", "useDate", "category", "saleType", "mgmtType", "heatType", "corridorType", "builder", "records", "phone", "status", "source"]) {
    assert.ok(key in item, "정규화 필드 누락: " + key);
  }
  assert.equal(item.status, "OFFICIAL");
  assert.equal(item.source, "K-apt");

  // offset 동작
  const page2 = await get(app, "/api/v1/apartments?limit=3&offset=3");
  assert.equal(page2.res.statusCode, 200);
  assert.notEqual(page2.json.data.items[0].code, item.code);
});

test("GET /api/v1/apartments?q=답십리 — FTS5/LIKE 검색 + 코드 검색 + 결과 없음", async () => {
  const { res, json } = await get(app, "/api/v1/apartments?q=" + enc("답십리") + "&limit=100");
  assert.equal(res.statusCode, 200);
  assert.ok(json.data.total >= 1);
  assert.ok(json.data.items.some((a) => a.code === "A13003404"), "답십리우성그린이 검색되어야 함");

  const byCode = await get(app, "/api/v1/apartments?q=A13003404");
  assert.equal(byCode.res.statusCode, 200);
  assert.equal(byCode.json.data.total, 1);
  assert.equal(byCode.json.data.items[0].name, "답십리우성그린");

  const none = await get(app, "/api/v1/apartments?q=" + enc("존재하지않는단지xyz"));
  assert.equal(none.res.statusCode, 200);
  assert.equal(none.json.data.total, 0);
  assert.deepEqual(none.json.data.items, []);

  // FTS 연산자 문자를 넣어도 오류 없이 처리
  const weird = await get(app, "/api/v1/apartments?q=" + enc('"*()답십리'));
  assert.equal(weird.res.statusCode, 200);
});

test("GET /api/v1/apartments?sido=&sigg= — 지역 필터", async () => {
  const { res, json } = await get(app, "/api/v1/apartments?sido=" + enc("서울특별시") + "&sigg=" + enc("동대문구") + "&limit=100");
  assert.equal(res.statusCode, 200);
  assert.ok(json.data.total >= 1);
  for (const a of json.data.items) {
    assert.equal(a.sido, "서울특별시");
    assert.equal(a.sigg, "동대문구");
  }
});

test("GET /api/v1/apartments — 잘못된 쿼리 400 VALIDATION_ERROR", async () => {
  for (const qs of ["limit=0", "limit=101", "limit=abc", "limit=1.5", "offset=-1", "offset=xyz"]) {
    const { res, json } = await get(app, "/api/v1/apartments?" + qs);
    assert.equal(res.statusCode, 400, qs);
    assert.equal(json.error.code, "VALIDATION_ERROR");
    assert.ok(Array.isArray(json.error.details) && json.error.details.length >= 1);
    assert.equal(res.headers["cache-control"], "no-store");
  }
});

/* ---------- 3. 단지 종합 ---------- */
test("GET /api/v1/apartments/A13003404 — 기본정보 OFFICIAL · 수질/급수/실측 UNKNOWN(null 유지) · 관리기록 OFFICIAL", async () => {
  const { res, json } = await get(app, "/api/v1/apartments/A13003404");
  assert.equal(res.statusCode, 200);
  const d = json.data;

  assert.equal(d.apartment.code, "A13003404");
  assert.equal(d.apartment.name, "답십리우성그린");
  assert.equal(d.apartment.sido, "서울특별시");
  assert.equal(d.apartment.sigg, "동대문구");
  assert.equal(d.apartment.status, "OFFICIAL");
  assert.equal(d.apartment.source, "K-apt");
  assert.equal(d.apartment.asOf, DATA_VERSION);
  assert.equal(d.apartment.households, 496);
  assert.ok(d.apartment.road);

  // 서울특별시는 시도 정수장 평균 자료가 없음 → null + UNKNOWN (0으로 대체 금지)
  assert.equal(d.quality.sido, "서울특별시");
  assert.equal(d.quality.regional, null);
  assert.equal(d.quality.status, "UNKNOWN");
  assert.equal(d.quality.household.value, null);
  assert.equal(d.quality.household.status, "UNKNOWN");

  // 급수방식 등 공개자료 미확보 → null + UNKNOWN
  assert.equal(d.supply.status, "UNKNOWN");
  assert.equal(d.supply.water_supply_type, null);
  assert.equal(d.supply.pipe_material, null);

  // 공개 입찰·계약 기록(원본 K-apt)
  assert.equal(d.maintenance.status, "OFFICIAL");
  assert.equal(d.maintenance.total, 26);
  assert.ok(Array.isArray(d.maintenance.recent) && d.maintenance.recent.length > 0);
  assert.ok(d.maintenance.recent.length <= 10);
  assert.ok(d.maintenance.recent.some((r) => /급수|배관|저수조|펌프/.test(r.title || "")), "물 관련 기록이 포함되어야 함");
  assert.ok(d.maintenance.waterRelated >= 1);

  // 공개 실측 0건 → [] + UNKNOWN
  assert.deepEqual(d.measurements.public, []);
  assert.equal(d.measurements.count, 0);
  assert.equal(d.measurements.status, "UNKNOWN");

  assert.equal(json.meta.dataVersion, DATA_VERSION);
});

test("GET /api/v1/apartments/A10021754 — 경기도 시도 평균은 REGIONAL 참고자료", async () => {
  const { res, json } = await get(app, "/api/v1/apartments/A10021754");
  assert.equal(res.statusCode, 200);
  assert.equal(json.data.apartment.sido, "경기도");
  assert.equal(json.data.quality.status, "REGIONAL");
  assert.ok(json.data.quality.regional);
  assert.equal(typeof json.data.quality.regional.avg.ph, "number");
  assert.equal(typeof json.data.quality.regional.avg.tb, "number");
  // 세대 수질은 여전히 미확보
  assert.equal(json.data.quality.household.value, null);
  assert.equal(json.data.quality.household.status, "UNKNOWN");
  // 공개 관리기록 없음
  assert.equal(json.data.maintenance.status, "UNKNOWN");
  assert.equal(json.data.maintenance.total, 0);
});

test("GET /api/v1/apartments/:code — 404/400", async () => {
  const nf = await get(app, "/api/v1/apartments/A99999999");
  assert.equal(nf.res.statusCode, 404);
  assert.equal(nf.json.error.code, "NOT_FOUND");

  const bad = await get(app, "/api/v1/apartments/" + enc("bad code!"));
  assert.equal(bad.res.statusCode, 400);
  assert.equal(bad.json.error.code, "VALIDATION_ERROR");
});

/* ---------- 4. 공개 실측 ---------- */
test("GET /api/v1/apartments/:code/measurements — 공개 실측만, 없으면 []·UNKNOWN", async () => {
  const { res, json } = await get(app, "/api/v1/apartments/A13003404/measurements");
  assert.equal(res.statusCode, 200);
  assert.equal(json.data.apartmentId, "A13003404");
  assert.equal(json.data.scope, "public");
  assert.equal(json.data.count, 0);
  assert.deepEqual(json.data.items, []);
  assert.equal(json.data.status, "UNKNOWN");

  const badScope = await get(app, "/api/v1/apartments/A13003404/measurements?scope=private");
  assert.equal(badScope.res.statusCode, 400);
  assert.equal(badScope.json.error.code, "VALIDATION_ERROR");

  const nf = await get(app, "/api/v1/apartments/A99999999/measurements");
  assert.equal(nf.res.statusCode, 404);
  assert.equal(nf.json.error.code, "NOT_FOUND");
});

/* ---------- 5. 시도 수질 ---------- */
test("GET /api/v1/quality/regions/:sido — REGIONAL / UNKNOWN(자료 없음) / 404", async () => {
  const gyeonggi = await get(app, "/api/v1/quality/regions/" + enc("경기도"));
  assert.equal(gyeonggi.res.statusCode, 200);
  assert.equal(gyeonggi.json.data.status, "REGIONAL");
  assert.equal(gyeonggi.json.data.regional.plants, 9);
  assert.equal(gyeonggi.json.data.regional.checks, 108);
  assert.ok(Array.isArray(gyeonggi.json.data.standards) && gyeonggi.json.data.standards.length > 0);
  assert.ok(Array.isArray(gyeonggi.json.data.records));

  const seoul = await get(app, "/api/v1/quality/regions/" + enc("서울특별시"));
  assert.equal(seoul.res.statusCode, 200);
  assert.equal(seoul.json.data.regional, null);
  assert.equal(seoul.json.data.status, "UNKNOWN");

  const unknown = await get(app, "/api/v1/quality/regions/" + enc("없는지역"));
  assert.equal(unknown.res.statusCode, 404);
  assert.equal(unknown.json.error.code, "NOT_FOUND");
});

/* ---------- 6. 규칙·확보율·출처 ---------- */
test("GET /api/v1/rules — R1~R6 + 출처 요약", async () => {
  const { res, json } = await get(app, "/api/v1/rules");
  assert.equal(res.statusCode, 200);
  assert.equal(json.data.summary.total, 6);
  assert.deepEqual(json.data.summary.ids, ["R1", "R2", "R3", "R4", "R5", "R6"]);
  assert.equal(json.data.rules.length, 6);
  for (const r of json.data.rules) {
    assert.ok(r.rule_id);
    assert.ok(r.rule_name);
  }
});

test("GET /api/v1/coverage — 확보/미확보 현황", async () => {
  const { res, json } = await get(app, "/api/v1/coverage");
  assert.equal(res.statusCode, 200);
  assert.equal(json.data.updated, DATA_VERSION);
  assert.equal(json.data.total, COVERAGE.total);
  assert.ok(Array.isArray(json.data.bySido) && json.data.bySido.length > 0);
  assert.ok(Array.isArray(json.data.missing) && json.data.missing.length > 0);
});

test("GET /api/v1/sources — 출처 목록(id·name·status)", async () => {
  const { res, json } = await get(app, "/api/v1/sources");
  assert.equal(res.statusCode, 200);
  assert.equal(json.data.count, json.data.items.length);
  assert.ok(json.data.count >= 1);
  for (const s of json.data.items) {
    assert.ok(s.id);
    assert.ok("status" in s);
  }
});

/* ---------- 7. ETag / 304 ---------- */
test("공개 조회 ETag + If-None-Match → 304 (일치할 때만)", async () => {
  const first = await get(app, "/api/v1/apartments/A13003404");
  const etag = first.res.headers.etag;
  assert.ok(etag);

  const hit = await get(app, "/api/v1/apartments/A13003404", { "if-none-match": etag });
  assert.equal(hit.res.statusCode, 304);
  assert.equal(hit.res.body, "");

  const weak = await get(app, "/api/v1/apartments/A13003404", { "if-none-match": "W/" + etag });
  assert.equal(weak.res.statusCode, 304);

  const miss = await get(app, "/api/v1/apartments/A13003404", { "if-none-match": '"other-etag"' });
  assert.equal(miss.res.statusCode, 200);
  assert.ok(miss.json.data.apartment);
});

/* ---------- 8. 404 / 메서드 ---------- */
test("알 수 없는 /api 경로·미지원 메서드는 404 JSON 봉투", async () => {
  const unknown = await get(app, "/api/v1/unknown-endpoint");
  assert.equal(unknown.res.statusCode, 404);
  assert.equal(unknown.json.error.code, "NOT_FOUND");

  const root = await get(app, "/api/v1");
  assert.equal(root.res.statusCode, 404);
  assert.equal(root.json.error.code, "NOT_FOUND");

  const post = await app.inject({ method: "POST", url: "/api/v1/apartments" });
  assert.equal(post.statusCode, 404);
  assert.equal(JSON.parse(post.body).error.code, "NOT_FOUND");
});

/* ---------- 9. DB 없는 JSON 폴백 ---------- */
test("DB 없음(JSON 폴백) — 같은 계약으로 응답, meta.storage='json'", async () => {
  const health = await get(jsonApp, "/api/v1/health");
  assert.equal(health.res.statusCode, 200);
  assert.equal(health.json.data.db, false);
  assert.equal(health.json.meta.storage, "json");

  const search = await get(jsonApp, "/api/v1/apartments?q=" + enc("답십리") + "&limit=100");
  assert.equal(search.res.statusCode, 200);
  assert.ok(search.json.data.total >= 1);
  assert.ok(search.json.data.items.some((a) => a.code === "A13003404"));
  assert.equal(search.json.meta.storage, "json");

  const detail = await get(jsonApp, "/api/v1/apartments/A13003404");
  assert.equal(detail.res.statusCode, 200);
  assert.equal(detail.json.meta.storage, "json");
  assert.equal(detail.json.data.apartment.name, "답십리우성그린");
  assert.equal(detail.json.data.quality.status, "UNKNOWN");
  assert.equal(detail.json.data.supply.status, "UNKNOWN");
  assert.equal(detail.json.data.maintenance.total, 26);
  assert.equal(detail.json.data.maintenance.status, "OFFICIAL");
  assert.ok(detail.json.data.maintenance.recent.length <= 10);
  assert.equal(detail.json.data.measurements.count, 0);

  const seoul = await get(jsonApp, "/api/v1/quality/regions/" + enc("서울특별시"));
  assert.equal(seoul.res.statusCode, 200);
  assert.equal(seoul.json.data.status, "UNKNOWN");

  const sources = await get(jsonApp, "/api/v1/sources");
  assert.equal(sources.res.statusCode, 200);
  assert.equal(sources.json.data.count, (COVERAGE.sources || []).length);
});

/* ---------- 10. 정적 서빙 ---------- */
test("정적 서빙 — app/ 파일·SPA 폴백·경로 탈출 차단", async () => {
  const root = await get(app, "/");
  assert.equal(root.res.statusCode, 200);
  assert.match(root.res.headers["content-type"], /text\/html/);
  assert.match(root.res.body.toLowerCase(), /<!doctype html>/);

  const data = await get(app, "/data/coverage.json");
  assert.equal(data.res.statusCode, 200);
  assert.match(data.res.headers["content-type"], /application\/json/);
  assert.equal(JSON.parse(data.res.body).updated, DATA_VERSION);

  const spa = await get(app, "/apartment/A13003404");
  assert.equal(spa.res.statusCode, 200);
  assert.match(spa.res.headers["content-type"], /text\/html/);

  const missing = await get(app, "/no-such-file.js");
  assert.equal(missing.res.statusCode, 404);

  const traversal = await get(app, "/..%2fpackage.json");
  assert.equal(traversal.res.statusCode, 403);
});

/* ---------- 11. 레이트리밋 ---------- */
test("레이트리밋 — 초과 시 429 RATE_LIMITED 봉투, health 는 제외", async () => {
  const limited = await buildApp({ appDbPath: null, rateLimitMax: 2, rateLimitWindow: "1 minute", logger: false });
  try {
    const r1 = await get(limited, "/api/v1/rules");
    const r2 = await get(limited, "/api/v1/rules");
    const r3 = await get(limited, "/api/v1/rules");
    assert.equal(r1.res.statusCode, 200);
    assert.equal(r2.res.statusCode, 200);
    assert.equal(r3.res.statusCode, 429);
    assert.equal(r3.json.error.code, "RATE_LIMITED");

    const h = await get(limited, "/api/v1/health");
    assert.equal(h.res.statusCode, 200);
  } finally {
    await limited.close();
  }
});
