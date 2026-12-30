/* test/api.b9.test.js — B9 읽기 API 전환(무거운 정적 데이터 → /api/v1) 계약 테스트
 *  실행: npm run test:api
 *  - GET /api/v1/apartments/index              22,671단지 경량 색인 벌크 { code, name, sido, sigg, road }
 *  - GET /api/v1/apartments/:code/maintenance  단지 관리기록 요약 + 분류별 건수(categories)
 *  - GET /api/v1/quality/plants                정수장 월별 법정수질검사 상세(15개 지표·39곳·12개월)
 *  정적 응답이므로 ETag/public max-age=300 이고, DB 가 없으면 JSON 폴백(storage:"json")으로 같은 형식을 준다.
 */
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { buildTestApp, makeReq } = require("./helpers.js");

let app = null;
let req = null;

before(async () => {
  app = await buildTestApp();
  req = makeReq(app);
});

after(async () => {
  if (app) await app.close();
});

test("B9 GET /apartments/index — 22,671단지 색인 벌크·필드·ETag 304·storage", async () => {
  const r = await req("GET", "/api/v1/apartments/index");
  assert.equal(r.res.statusCode, 200);
  assert.equal(r.json.data.count, 22671);
  assert.equal(r.json.data.items.length, 22671);
  const a = r.json.data.items[0];
  assert.deepEqual(Object.keys(a).sort(), ["code", "name", "road", "sido", "sigg"]);
  assert.ok(a.code && a.name && a.sido);
  assert.equal(r.json.meta.storage, "db");
  assert.equal(r.res.headers["cache-control"], "public, max-age=300");
  assert.ok(r.res.headers.etag, "ETag 필요");

  // If-None-Match 일치 → 304 (본문 없음)
  const cached = await req("GET", "/api/v1/apartments/index", { headers: { "if-none-match": r.res.headers.etag } });
  assert.equal(cached.res.statusCode, 304);

  // 정적 경로가 /apartments/:code 보다 우선한다(단지 코드 "index" 로 404 가 아니다)
  const missing = await req("GET", "/api/v1/apartments/A99999999");
  assert.equal(missing.res.statusCode, 404);
});

test("B9 GET /apartments/index — DB 없으면 JSON 폴백(같은 형식·건수)", async () => {
  const jsonApp = await buildTestApp({ dbPath: null });
  try {
    const r = await jsonApp.inject({ method: "GET", url: "/api/v1/apartments/index" });
    assert.equal(r.statusCode, 200);
    const j = JSON.parse(r.body);
    assert.equal(j.meta.storage, "json");
    assert.equal(j.data.count, 22671);
    assert.deepEqual(Object.keys(j.data.items[0]).sort(), ["code", "name", "road", "sido", "sigg"]);
  } finally {
    await jsonApp.close();
  }
});

test("B9 GET /apartments/:code/maintenance — 분류별 건수·요약·404/400", async () => {
  const r = await req("GET", "/api/v1/apartments/A13003404/maintenance");
  assert.equal(r.res.statusCode, 200);
  const d = r.json.data;
  assert.equal(d.apartmentId, "A13003404");
  assert.equal(d.total, 26);
  assert.ok(d.waterRelated > 0 && d.waterRelated <= d.total);
  assert.equal(d.categories.length, 9);
  assert.equal(d.categories.reduce((s, c) => s + c.count, 0), d.total);
  assert.deepEqual(
    d.categories.map((c) => c.name),
    ["저수조", "급수펌프", "계량기·동파", "보온", "누수", "수질·세척", "급수배관", "급수설비", "기타"]
  );
  assert.ok(d.recent.length > 0 && d.recent.length <= 10);
  assert.ok(d.waterRecent.length <= 10);
  assert.ok(d.recent[0].type && d.recent[0].date && typeof d.recent[0].title === "string");
  assert.equal(d.status, "OFFICIAL");
  assert.equal(r.res.headers["cache-control"], "public, max-age=300");

  const miss = await req("GET", "/api/v1/apartments/A99999999/maintenance");
  assert.equal(miss.res.statusCode, 404);
  assert.equal(miss.json.error.code, "NOT_FOUND");
  const bad = await req("GET", "/api/v1/apartments/bad%20code/maintenance");
  assert.equal(bad.res.statusCode, 400);
  assert.equal(bad.json.error.code, "VALIDATION_ERROR");
});

test("B9 GET /apartments/:code — 관리기록 요약에 categories 포함", async () => {
  const r = await req("GET", "/api/v1/apartments/A13003404");
  assert.equal(r.res.statusCode, 200);
  const m = r.json.data.maintenance;
  assert.equal(m.categories.length, 9);
  assert.equal(m.categories.reduce((s, c) => s + c.count, 0), m.total);
});

test("B9 GET /quality/plants — 정수장 상세(15개 지표·39곳·12개월·meta)", async () => {
  const r = await req("GET", "/api/v1/quality/plants");
  assert.equal(r.res.statusCode, 200);
  const d = r.json.data;
  assert.equal(d.indicators.length, 15);
  assert.equal(d.plants.length, 39);
  assert.equal(d.meta.period, "2025-01 ~ 2025-12");
  assert.equal(d.plants[0].rows.length, 12);
  assert.ok(Array.isArray(d.regions) && d.regions.length > 0);
  assert.equal(r.res.headers["cache-control"], "public, max-age=300");

  const cached = await req("GET", "/api/v1/quality/plants", { headers: { "if-none-match": r.res.headers.etag } });
  assert.equal(cached.res.statusCode, 304);
});
