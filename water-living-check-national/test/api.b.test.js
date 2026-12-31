/* test/api.b.test.js — "지금 해도 되는 B"(페이지 수정과 무관한 서버·데이터 계층) 계약 테스트
 *  실행: npm run test:api
 *  (B7 관심 단지·최근 검색, B8 측정 표본/내 기록 서버 저장은 개인정보 미수집 원칙에 따라 제거됨)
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
  tempDir,
  tempAppDb,
  removeDir,
  buildTestApp,
  makeReq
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

const code2 = "A10021754"; // 데이터에 있는 다른 단지 코드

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
