/* test/api.b.test.js — "지금 해도 되는 B"(페이지 수정과 무관한 서버·데이터 계층) 계약 테스트
 *  실행: npm run test:api
 *  B7  /api/v1/me/favorites · /api/v1/me/recent-searches (기기별·격리·검증·no-store)
 *  B8  측정 표본(samples) 저장 + 내 기록 단지 필터(?apartmentCode=)
 *  B10 공개 실측 검증 로직·CLI(dry-run)
 *  B11 관리자 API(/api/v1/admin/data-versions · /publish, ADMIN_TOKEN·ADMIN_IPS)
 *  B12 CORS_ORIGIN 제한
 */
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const { verifyPublicMeasurements } = require("../scripts/lib/publicMeasurements.js");
const {
  ROOT,
  VALID_BODY,
  tempDir,
  tempAppDb,
  removeDir,
  buildTestApp,
  makeReq,
  newDevice: issueDevice
} = require("./helpers.js");

const ADMIN_TOKEN = "test-admin-token-123";
const TMP_DIR = tempDir("wlc-b-");
const APP_DB = tempAppDb(TMP_DIR);

let app = null;
let req = null;

before(async () => {
  app = await buildTestApp({ appDbPath: APP_DB, adminToken: ADMIN_TOKEN, adminIps: [] });
  req = makeReq(app);
});

after(async () => {
  if (app) await app.close();
  removeDir(TMP_DIR);
});

const newDevice = () => issueDevice(req);
const code2 = "A10021754"; // 데이터에 있는 다른 단지 코드

/* ---------- B7: 관심 단지 ---------- */
test("B7 관심 단지 — PUT/PUT/GET/DELETE, 기기 격리, 검증, no-store", async () => {
  const devA = await newDevice();
  const devB = await newDevice();
  const code = "A13003404";

  // 토큰 없음 → 401
  const noTok = await req("GET", "/api/v1/me/favorites");
  assert.equal(noTok.res.statusCode, 401);
  assert.equal(noTok.json.error.code, "UNAUTHORIZED");

  // 신규 추가 → 201 created true, no-store
  const add = await req("PUT", "/api/v1/me/favorites/" + code, { cookie: devA.cookie });
  assert.equal(add.res.statusCode, 201);
  assert.equal(add.json.data.created, true);
  assert.equal(add.json.data.favorite.apartmentCode, code);
  assert.ok(!Number.isNaN(Date.parse(add.json.data.favorite.createdAt)));
  assert.equal(add.res.headers["cache-control"], "no-store");
  assert.equal(add.res.headers.etag, undefined);

  // 다시 추가 → 200 created false (중복 없음)
  const again = await req("PUT", "/api/v1/me/favorites/" + code, { cookie: devA.cookie });
  assert.equal(again.res.statusCode, 200);
  assert.equal(again.json.data.created, false);

  const listA = await req("GET", "/api/v1/me/favorites", { cookie: devA.cookie });
  assert.equal(listA.res.statusCode, 200);
  assert.equal(listA.json.data.count, 1);

  // 다른 기기 B 는 A 의 관심 단지를 보지 못하고, 삭제도 404
  const listB = await req("GET", "/api/v1/me/favorites", { cookie: devB.cookie });
  assert.equal(listB.json.data.count, 0);
  const foreignDel = await req("DELETE", "/api/v1/me/favorites/" + code, { cookie: devB.cookie });
  assert.equal(foreignDel.res.statusCode, 404);
  assert.equal(foreignDel.json.error.code, "NOT_FOUND");

  // 잘못된 코드 400 / 데이터에 없는 단지 404
  const bad = await req("PUT", "/api/v1/me/favorites/bad%20code", { cookie: devA.cookie });
  assert.equal(bad.res.statusCode, 400);
  assert.equal(bad.json.error.code, "VALIDATION_ERROR");
  const missing = await req("PUT", "/api/v1/me/favorites/A99999999", { cookie: devA.cookie });
  assert.equal(missing.res.statusCode, 404);
  assert.equal(missing.json.error.code, "NOT_FOUND");

  // 본인 삭제 → 200, 다시 삭제 → 404
  const del = await req("DELETE", "/api/v1/me/favorites/" + code, { cookie: devA.cookie });
  assert.equal(del.res.statusCode, 200);
  assert.equal(del.json.data.deleted, true);
  const delAgain = await req("DELETE", "/api/v1/me/favorites/" + code, { cookie: devA.cookie });
  assert.equal(delAgain.res.statusCode, 404);

  // limit 검증
  for (const qs of ["limit=0", "limit=201", "limit=abc"]) {
    const r = await req("GET", "/api/v1/me/favorites?" + qs, { cookie: devA.cookie });
    assert.equal(r.res.statusCode, 400, qs);
  }
});

/* ---------- B7: 최근 검색 ---------- */
test("B7 최근 검색 — 최신순·재검색 시 맨 앞으로·하나/전체 삭제·격리", async () => {
  const devA = await newDevice();
  const devB = await newDevice();

  for (const c of [code2, "A13003404"]) {
    const r = await req("PUT", "/api/v1/me/recent-searches/" + c, { cookie: devA.cookie });
    assert.equal(r.res.statusCode, 200);
    assert.equal(r.json.data.item.apartmentCode, c);
  }
  let list = await req("GET", "/api/v1/me/recent-searches", { cookie: devA.cookie });
  assert.deepEqual(list.json.data.items.map((x) => x.apartmentCode), ["A13003404", code2]);
  assert.equal(list.res.headers["cache-control"], "no-store");

  // 다시 검색하면 맨 앞으로(중복 없음)
  await req("PUT", "/api/v1/me/recent-searches/" + code2, { cookie: devA.cookie });
  list = await req("GET", "/api/v1/me/recent-searches", { cookie: devA.cookie });
  assert.deepEqual(list.json.data.items.map((x) => x.apartmentCode), [code2, "A13003404"]);
  assert.equal(list.json.data.count, 2);

  // limit
  const lim = await req("GET", "/api/v1/me/recent-searches?limit=1", { cookie: devA.cookie });
  assert.equal(lim.json.data.count, 1);
  assert.equal(lim.json.data.items[0].apartmentCode, code2);

  // 다른 기기는 비어 있음
  const b = await req("GET", "/api/v1/me/recent-searches", { cookie: devB.cookie });
  assert.equal(b.json.data.count, 0);

  // 없는 단지 404 / 잘못된 코드 400
  const missing = await req("PUT", "/api/v1/me/recent-searches/A99999999", { cookie: devA.cookie });
  assert.equal(missing.res.statusCode, 404);
  const bad = await req("PUT", "/api/v1/me/recent-searches/bad%20code", { cookie: devA.cookie });
  assert.equal(bad.res.statusCode, 400);

  // 하나 삭제 → 200, 다시 → 404
  const one = await req("DELETE", "/api/v1/me/recent-searches/" + code2, { cookie: devA.cookie });
  assert.equal(one.res.statusCode, 200);
  const oneAgain = await req("DELETE", "/api/v1/me/recent-searches/" + code2, { cookie: devA.cookie });
  assert.equal(oneAgain.res.statusCode, 404);

  // 전체 삭제 → cleared 1
  const all = await req("DELETE", "/api/v1/me/recent-searches", { cookie: devA.cookie });
  assert.equal(all.res.statusCode, 200);
  assert.equal(all.json.data.cleared, 1);
  const after = await req("GET", "/api/v1/me/recent-searches", { cookie: devA.cookie });
  assert.equal(after.json.data.count, 0);
});

/* ---------- B8: 측정 표본 + 단지 필터 ---------- */
test("B8 측정 표본(samples) 저장·검증, 내 기록 ?apartmentCode= 필터", async () => {
  const dev = await newDevice();

  // 표본 없이 저장 → samples []
  const plain = await req("POST", "/api/v1/measurements", { body: Object.assign({}, VALID_BODY, { apartmentCode: null }), cookie: dev.cookie });
  assert.equal(plain.res.statusCode, 201);
  assert.deepEqual(plain.json.data.measurement.samples, []);

  // 표본 3개 저장 → 그대로 반환(대표 유량은 서버 계산값)
  const withSamples = await req("POST", "/api/v1/measurements", {
    body: Object.assign({}, VALID_BODY, { apartmentCode: "A13003404", samples: [8, 8.1, 7.9] }),
    cookie: dev.cookie
  });
  assert.equal(withSamples.res.statusCode, 201);
  assert.deepEqual(withSamples.json.data.measurement.samples, [8, 8.1, 7.9]);
  assert.equal(withSamples.json.data.measurement.flowLpm, 8.05);

  // 잘못된 표본 → 400
  for (const samples of [[1, 2, 3, 4], [150], [0], ["x"]]) {
    const bad = await req("POST", "/api/v1/measurements", { body: Object.assign({}, VALID_BODY, { samples }), cookie: dev.cookie });
    assert.equal(bad.res.statusCode, 400, JSON.stringify(samples));
    assert.equal(bad.json.error.code, "VALIDATION_ERROR");
  }

  // ?apartmentCode= 필터 — 해당 단지 기록만
  const only = await req("GET", "/api/v1/me/measurements?apartmentCode=A13003404", { cookie: dev.cookie });
  assert.equal(only.res.statusCode, 200);
  assert.equal(only.json.data.count, 1);
  assert.equal(only.json.data.items[0].apartmentCode, "A13003404");

  const none = await req("GET", "/api/v1/me/measurements?apartmentCode=" + code2, { cookie: dev.cookie });
  assert.equal(none.json.data.count, 0);

  // 모든 기록은 그대로 2건
  const all = await req("GET", "/api/v1/me/measurements?limit=100", { cookie: dev.cookie });
  assert.equal(all.json.data.count, 2);

  // 잘못된 필터 값 → 400
  const badFilter = await req("GET", "/api/v1/me/measurements?apartmentCode=bad%20code", { cookie: dev.cookie });
  assert.equal(badFilter.res.statusCode, 400);
});

/* ---------- B10: 공개 실측 검증 ---------- */
test("B10 공개 실측 검증 — 근거·범위·개인정보 거부, CLI dry-run", () => {
  const valid = {
    apartment_id: "A13003404",
    flow_lpm: 8.053,
    measurement_date: "2026-12-30",
    measurement_location: "욕실 샤워기",
    measurement_method: "2L 물통 15초",
    source: "현장 기록",
    evidence: "https://example.org/report/1"
  };
  const r = verifyPublicMeasurements(
    [
      valid,
      Object.assign({}, valid, { evidence: "" }), // 근거 없음
      Object.assign({}, valid, { flow_lpm: 150 }), // 범위 밖
      Object.assign({}, valid, { measurement_date: "2026/12/30" }), // 날짜 형식
      Object.assign({}, valid, { apartment_id: "A99999999" }), // 없는 단지
      Object.assign({}, valid, { phone: "010-0000-0000" }) // 개인정보 키
    ],
    { hasApartment: (c) => c === "A13003404" || c === code2 }
  );
  assert.equal(r.verified.length, 1);
  assert.equal(r.verified[0].flow_lpm, 8.05);
  assert.equal(r.verified[0].verified, true);
  assert.equal(r.verified[0].status, "MEASURED");
  assert.equal(r.rejected.length, 5);
  for (const rej of r.rejected) assert.ok(rej.reasons.length >= 1);

  // CLI dry-run — 후보 파일을 주면 결과 JSON 만 출력하고 app/data 는 바꾸지 않는다
  const candidate = path.join(TMP_DIR, "candidates.json");
  fs.writeFileSync(candidate, JSON.stringify([valid, Object.assign({}, valid, { source: "" })]));
  const before = fs.readFileSync(path.join(ROOT, "app", "data", "measurements.json"), "utf8");
  const out = JSON.parse(execFileSync(process.execPath, [path.join(ROOT, "scripts", "verify_public_measurements.js"), candidate], { encoding: "utf8" }));
  assert.equal(out.apply, false);
  assert.equal(out.candidates, 2);
  assert.equal(out.verified, 1);
  assert.equal(out.rejected, 1);
  assert.equal(fs.readFileSync(path.join(ROOT, "app", "data", "measurements.json"), "utf8"), before);
});

/* ---------- B11: 관리자 API ---------- */
test("B11 관리자 API — ADMIN_TOKEN 인증·발행 이력 기록·비활성 503·IP 제한", async () => {
  // 토큰 없음/틀림 → 401
  const noTok = await req("GET", "/api/v1/admin/data-versions");
  assert.equal(noTok.res.statusCode, 401);
  assert.equal(noTok.json.error.code, "UNAUTHORIZED");
  const badTok = await req("POST", "/api/v1/admin/publish", { headers: { "x-admin-token": "wrong" }, body: {} });
  assert.equal(badTok.res.statusCode, 401);

  // 정상 토큰: 발행 → 201, 이력 → 200 (dataVersion = 현재 coverage.updated), no-store
  const pub = await req("POST", "/api/v1/admin/publish", {
    headers: { "x-admin-token": ADMIN_TOKEN },
    body: { note: "B11 테스트 발행" }
  });
  assert.equal(pub.res.statusCode, 201);
  assert.equal(pub.res.headers["cache-control"], "no-store");
  const current = JSON.parse(fs.readFileSync(path.join(ROOT, "app", "data", "coverage.json"), "utf8")).updated;
  assert.equal(pub.json.data.published.dataVersion, current);
  assert.equal(pub.json.data.published.note, "B11 테스트 발행");
  assert.ok(pub.json.data.published.coverage && pub.json.data.published.coverage.updated === current);

  const custom = await req("POST", "/api/v1/admin/publish", {
    headers: { "x-admin-token": ADMIN_TOKEN },
    body: { version: "2026-12-31", note: "v2" }
  });
  assert.equal(custom.json.data.published.dataVersion, "2026-12-31");

  const list = await req("GET", "/api/v1/admin/data-versions?limit=10", { headers: { "x-admin-token": ADMIN_TOKEN } });
  assert.equal(list.res.statusCode, 200);
  assert.equal(list.json.data.count, 2);
  assert.equal(list.json.data.items[0].dataVersion, "2026-12-31");
  assert.equal(list.json.data.current, current);

  // 잘못된 본문 → 400
  const badBody = await req("POST", "/api/v1/admin/publish", {
    headers: { "x-admin-token": ADMIN_TOKEN },
    body: { note: "x".repeat(201) }
  });
  assert.equal(badBody.res.statusCode, 400);

  // ADMIN_TOKEN 미설정 → 503
  const disabled = await buildTestApp({ appDbPath: APP_DB, adminToken: null, adminIps: [] });
  try {
    const r = await disabled.inject({ method: "GET", url: "/api/v1/admin/data-versions", headers: { "x-admin-token": ADMIN_TOKEN } });
    assert.equal(r.statusCode, 503);
    assert.equal(JSON.parse(r.body).error.code, "DATA_UNAVAILABLE");
  } finally {
    await disabled.close();
  }

  // ADMIN_IPS 불일치 → 토큰이 맞아도 401
  const ipLimited = await buildTestApp({ appDbPath: APP_DB, adminToken: ADMIN_TOKEN, adminIps: ["10.9.9.9"] });
  try {
    const r = await ipLimited.inject({ method: "GET", url: "/api/v1/admin/data-versions", headers: { "x-admin-token": ADMIN_TOKEN } });
    assert.equal(r.statusCode, 401);
    assert.equal(JSON.parse(r.body).error.code, "UNAUTHORIZED");
  } finally {
    await ipLimited.close();
  }
});

/* ---------- B12: CORS_ORIGIN 제한 ---------- */
test("B12 CORS — CORS_ORIGIN 으로 Access-Control-Allow-Origin 제한(성공·오류 응답 모두)", async () => {
  const limited = await buildTestApp({ appDbPath: null, corsOrigin: "https://wlc.example.test" });
  try {
    const ok = await limited.inject({ method: "GET", url: "/api/v1/health" });
    assert.equal(ok.headers["access-control-allow-origin"], "https://wlc.example.test");
    const err = await limited.inject({ method: "GET", url: "/api/v1/no-such-route" });
    assert.equal(err.statusCode, 404);
    assert.equal(err.headers["access-control-allow-origin"], "https://wlc.example.test");
  } finally {
    await limited.close();
  }
  // 기본값은 "*" (개발용)
  const def = await req("GET", "/api/v1/health");
  assert.equal(def.res.headers["access-control-allow-origin"], "*");
});
