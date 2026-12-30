/* test/api.p2.test.js — P2: 익명 기기 토큰 + 사용자 측정 기록 저장 계약 테스트 (node --test)
 *  실행: npm run test:api
 *  - 임시 폴더의 쓰기 DB(db/app.sqlite 역할)로 테스트하고 끝나면 삭제한다.
 *  - 검증: 토큰 발급/재사용/401, 서버 재계산(60×L÷초), 범위·불일치 400, 없는 단지 404,
 *          내 기록만 조회·cursor 페이지네이션·본인 것만 삭제, CHECK 제약·WAL, 쓰기 DB 없을 때 503,
 *          사용자 측정이 공개 실측(/apartments/:code/measurements)에 섞이지 않음.
 */
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { buildApp } = require("../server/src/main.js");
const { openAppDb } = require("../server/src/appDb.js");

const ROOT = path.resolve(__dirname, "..");
const MIGRATIONS_DIR = path.join(ROOT, "db", "migrations");
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "wlc-p2-"));
const APP_DB = path.join(TMP_DIR, "app.sqlite");

const VALID_BODY = {
  apartmentCode: "A13003404",
  tap: "욕실 샤워기",
  temp: "냉수",
  openState: "완전 개방",
  useState: "단독 사용",
  containerL: 2,
  seconds: 14.9 // 60×2÷14.9 = 8.053… → 8.05 L/min
};

let app = null;
let cookieA = null;
let cookieB = null;

before(async () => {
  app = await buildApp({ appDbPath: APP_DB, rateLimitMax: 10000, logger: false });
});

after(async () => {
  if (app) await app.close();
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
});

function cookieFrom(res) {
  const sc = res.headers["set-cookie"];
  const list = Array.isArray(sc) ? sc : sc ? [sc] : [];
  for (const raw of list) {
    const m = /wlc_device=([^;]+)/.exec(raw);
    if (m) return { raw, token: m[1], header: "wlc_device=" + m[1] };
  }
  return null;
}

async function req(method, url, { body, cookie, headers } = {}) {
  const h = Object.assign({}, headers || {});
  if (cookie) h.cookie = cookie;
  const opts = { method, url, headers: h };
  if (body !== undefined) opts.payload = body;
  const res = await app.inject(opts);
  let json = null;
  try {
    json = JSON.parse(res.body);
  } catch (e) {
    json = null;
  }
  return { res, json };
}

async function newDevice() {
  const { res, json } = await req("POST", "/api/v1/auth/device");
  assert.equal(res.statusCode, 201);
  const c = cookieFrom(res);
  assert.ok(c, "Set-Cookie wlc_device 필요");
  assert.equal(json.data.created, true);
  return { cookie: c.header, token: c.token, raw: c.raw, deviceId: json.data.deviceId };
}

async function createMeasurement(cookie, body) {
  return req("POST", "/api/v1/measurements", { body, cookie });
}

/* ---------- 1. 기기 토큰 ---------- */
test("POST /api/v1/auth/device — httpOnly 쿠키 발급, 재호출 시 같은 기기 재사용", async () => {
  const { res, json } = await req("POST", "/api/v1/auth/device");
  assert.equal(res.statusCode, 201);
  assert.equal(json.data.created, true);
  assert.equal(typeof json.data.deviceId, "number");
  const c = cookieFrom(res);
  assert.ok(c);
  // 쿠키 속성
  assert.match(c.raw, /HttpOnly/i);
  assert.match(c.raw, /SameSite=Lax/i);
  assert.match(c.raw, /Path=\//i);
  assert.match(c.raw, /Max-Age=15552000/i);
  // 토큰 원문은 응답 본문에 넣지 않는다
  assert.equal(c.token.length >= 40, true);
  assert.equal(JSON.stringify(json).includes(c.token), false);
  assert.equal(res.headers["cache-control"], "no-store");

  // 같은 쿠키로 다시 호출 → 새 기기 만들지 않음
  const again = await req("POST", "/api/v1/auth/device", { cookie: c.header });
  assert.equal(again.res.statusCode, 200);
  assert.equal(again.json.data.created, false);
  assert.equal(again.json.data.deviceId, json.data.deviceId);
  assert.equal(again.res.headers["set-cookie"], undefined);

  // 잘못된 토큰 쿠키 → 새 기기 발급
  const bad = await req("POST", "/api/v1/auth/device", { cookie: "wlc_device=not-a-real-token" });
  assert.equal(bad.res.statusCode, 201);
  assert.equal(bad.json.data.created, true);
  assert.notEqual(bad.json.data.deviceId, json.data.deviceId);
});

test("측정 API는 기기 토큰이 없거나 잘못되면 401 UNAUTHORIZED", async () => {
  const cases = [
    ["POST", "/api/v1/measurements", VALID_BODY],
    ["GET", "/api/v1/me/measurements", undefined],
    ["DELETE", "/api/v1/me/measurements/1", undefined]
  ];
  for (const [method, url, body] of cases) {
    const noToken = await req(method, url, { body });
    assert.equal(noToken.res.statusCode, 401, url);
    assert.equal(noToken.json.error.code, "UNAUTHORIZED");
    const badToken = await req(method, url, { body, cookie: "wlc_device=invalid-token" });
    assert.equal(badToken.res.statusCode, 401, url + " (bad token)");
    assert.equal(badToken.json.error.code, "UNAUTHORIZED");
  }
});

/* ---------- 2. 측정 저장 ---------- */
test("POST /api/v1/measurements — 서버 재계산(60×L÷초)·MEASURED/USER·201 no-store", async () => {
  const dev = await newDevice();
  cookieA = dev.cookie;

  const { res, json } = await createMeasurement(cookieA, VALID_BODY);
  assert.equal(res.statusCode, 201);
  const m = json.data.measurement;
  assert.equal(m.flowLpm, 8.05); // 60×2÷14.9 = 8.05369… → 8.05
  assert.equal(m.containerL, 2);
  assert.equal(m.seconds, 14.9);
  assert.equal(m.apartmentCode, "A13003404");
  assert.equal(m.tap, "욕실 샤워기");
  assert.equal(m.temp, "냉수");
  assert.equal(m.openState, "완전 개방");
  assert.equal(m.useState, "단독 사용");
  assert.equal(m.sourceType, "USER");
  assert.equal(m.status, "MEASURED");
  assert.equal(typeof m.id, "number");
  assert.ok(!Number.isNaN(Date.parse(m.createdAt)));
  assert.equal(res.headers["cache-control"], "no-store");
  assert.equal(res.headers.etag, undefined);
  assert.equal(json.meta.dataVersion, JSON.parse(fs.readFileSync(path.join(ROOT, "app", "data", "coverage.json"), "utf8")).updated);

  // 클라이언트 flowLpm 이 서버 계산값과 허용 오차(0.05) 이내면 통과
  const ok = await createMeasurement(cookieA, Object.assign({}, VALID_BODY, { flowLpm: 8.08 }));
  assert.equal(ok.res.statusCode, 201);
  assert.equal(ok.json.data.measurement.flowLpm, 8.05);

  // 불일치 → 400
  const mismatch = await createMeasurement(cookieA, Object.assign({}, VALID_BODY, { flowLpm: 20 }));
  assert.equal(mismatch.res.statusCode, 400);
  assert.equal(mismatch.json.error.code, "VALIDATION_ERROR");
  assert.equal(mismatch.json.error.details[0].path, "flowLpm");
  assert.match(mismatch.json.error.details[0].message, /8\.05/);

  // 단지코드 없음(null) 허용
  const noApt = await createMeasurement(cookieA, Object.assign({}, VALID_BODY, { apartmentCode: null }));
  assert.equal(noApt.res.statusCode, 201);
  assert.equal(noApt.json.data.measurement.apartmentCode, null);

  // 사용자 측정은 공개 실측(/apartments/:code/measurements)에 섞이지 않는다
  const pub = await req("GET", "/api/v1/apartments/A13003404/measurements");
  assert.equal(pub.res.statusCode, 200);
  assert.equal(pub.json.data.count, 0);
  assert.equal(pub.json.data.status, "UNKNOWN");
});

test("POST /api/v1/measurements — 범위·형식 오류 400, 없는 단지 404", async () => {
  const dev = await newDevice();
  const c = dev.cookie;

  const badCases = [
    [Object.assign({}, VALID_BODY, { containerL: 2, seconds: 0.1 }), "계산 유량 초과(1200 L/min)"],
    [Object.assign({}, VALID_BODY, { containerL: 0.01, seconds: 6.1 }), "계산 유량 미달(0.098 L/min)"],
    [Object.assign({}, VALID_BODY, { containerL: 0 }), "용기 0"],
    [Object.assign({}, VALID_BODY, { containerL: 101 }), "용기 101"],
    [Object.assign({}, VALID_BODY, { containerL: -1 }), "용기 음수"],
    [Object.assign({}, VALID_BODY, { seconds: 0.05 }), "시간 0.05"],
    [Object.assign({}, VALID_BODY, { seconds: 4000 }), "시간 4000"],
    [Object.assign({}, VALID_BODY, { seconds: 0.1, containerL: 0.01 }), "계산 유량 6? (0.01L/0.1s=6 L/min ok 아님)"],
    [Object.assign({}, VALID_BODY, { tap: "화장실" }), "측정 위치 enum"],
    [Object.assign({}, VALID_BODY, { temp: "미지근" }), "물 온도 enum"],
    [Object.assign({}, VALID_BODY, { openState: "반개방" }), "개방 enum"],
    [Object.assign({}, VALID_BODY, { useState: "동시" }), "사용조건 enum"],
    [Object.assign({}, VALID_BODY, { apartmentCode: "bad code!" }), "단지코드 형식"],
    [(() => { const b = Object.assign({}, VALID_BODY); delete b.containerL; return b; })(), "용기 누락"],
    [(() => { const b = Object.assign({}, VALID_BODY); delete b.seconds; return b; })(), "시간 누락"]
  ];
  // 참고: seconds 0.1 · containerL 0.01 은 6 L/min 로 유효하므로 제외
  const filtered = badCases.filter(([, label]) => label.indexOf("ok 아님") < 0);

  for (const [body, label] of filtered) {
    const r = await createMeasurement(c, body);
    assert.equal(r.res.statusCode, 400, label);
    assert.equal(r.json.error.code, "VALIDATION_ERROR", label);
    assert.ok(Array.isArray(r.json.error.details) && r.json.error.details.length >= 1, label);
    assert.equal(r.res.headers["cache-control"], "no-store");
  }

  // 경계값은 허용: 0.01L / 0.1s = 6 L/min, 0.1L / 60s = 0.1 L/min, 100L / 60s = 100 L/min
  for (const body of [
    Object.assign({}, VALID_BODY, { containerL: 0.01, seconds: 0.1, apartmentCode: null }),
    Object.assign({}, VALID_BODY, { containerL: 0.1, seconds: 60, apartmentCode: null }),
    Object.assign({}, VALID_BODY, { containerL: 100, seconds: 60, apartmentCode: null })
  ]) {
    const r = await createMeasurement(c, body);
    assert.equal(r.res.statusCode, 201);
  }

  // 없는 단지 → 404
  const nf = await createMeasurement(c, Object.assign({}, VALID_BODY, { apartmentCode: "A99999999" }));
  assert.equal(nf.res.statusCode, 404);
  assert.equal(nf.json.error.code, "NOT_FOUND");

  // 깨진 JSON 본문 → 400
  const broken = await req("POST", "/api/v1/measurements", {
    cookie: c,
    headers: { "content-type": "application/json" },
    body: "{not-json"
  });
  assert.equal(broken.res.statusCode, 400);
  assert.equal(broken.json.error.code, "VALIDATION_ERROR");
});

/* ---------- 3. 내 기록 조회 ---------- */
test("GET /api/v1/me/measurements — 내 기기 기록만·최신순·cursor 페이지네이션·no-store", async () => {
  const devA = await newDevice();
  const devB = await newDevice();
  cookieB = devB.cookie;

  const idsA = [];
  for (let i = 0; i < 2; i++) {
    const r = await createMeasurement(devA.cookie, Object.assign({}, VALID_BODY, { apartmentCode: null }));
    assert.equal(r.res.statusCode, 201);
    idsA.push(r.json.data.measurement.id);
  }
  const idsB = [];
  for (let i = 0; i < 3; i++) {
    const r = await createMeasurement(devB.cookie, Object.assign({}, VALID_BODY, { apartmentCode: "A10021754" }));
    assert.equal(r.res.statusCode, 201);
    idsB.push(r.json.data.measurement.id);
  }

  // B: limit=2 → 최신 2건 + nextCursor
  const p1 = await req("GET", "/api/v1/me/measurements?limit=2", { cookie: devB.cookie });
  assert.equal(p1.res.statusCode, 200);
  assert.equal(p1.res.headers["cache-control"], "no-store");
  assert.equal(p1.json.data.count, 2);
  assert.equal(p1.json.data.items.length, 2);
  assert.equal(p1.json.data.items[0].id, idsB[2]);
  assert.equal(p1.json.data.items[1].id, idsB[1]);
  assert.equal(p1.json.data.nextCursor, idsB[1]);
  for (const it of p1.json.data.items) {
    assert.equal(it.apartmentCode, "A10021754");
    assert.ok(!idsA.includes(it.id), "다른 기기 기록이 섞이면 안 됨");
  }

  // 다음 페이지
  const p2 = await req("GET", "/api/v1/me/measurements?limit=2&cursor=" + p1.json.data.nextCursor, { cookie: devB.cookie });
  assert.equal(p2.res.statusCode, 200);
  assert.equal(p2.json.data.items.length, 1);
  assert.equal(p2.json.data.items[0].id, idsB[0]);
  assert.equal(p2.json.data.nextCursor, null);

  // A 는 자기 기록 2건만
  const listA = await req("GET", "/api/v1/me/measurements?limit=100", { cookie: devA.cookie });
  assert.equal(listA.res.statusCode, 200);
  assert.equal(listA.json.data.items.length, 2);
  assert.deepEqual(listA.json.data.items.map((x) => x.id).sort((a, b) => a - b), idsA.slice().sort((a, b) => a - b));
  for (const id of idsB) assert.ok(!listA.json.data.items.some((x) => x.id === id));

  // 잘못된 쿼리 400
  for (const qs of ["limit=0", "limit=101", "limit=abc", "limit=1.5", "cursor=0", "cursor=abc", "cursor=-1"]) {
    const bad = await req("GET", "/api/v1/me/measurements?" + qs, { cookie: devA.cookie });
    assert.equal(bad.res.statusCode, 400, qs);
    assert.equal(bad.json.error.code, "VALIDATION_ERROR", qs);
  }
});

/* ---------- 4. 삭제 ---------- */
test("DELETE /api/v1/me/measurements/:id — 본인 것만 삭제, 남의 기록은 404", async () => {
  const devA = await newDevice();
  const devB = await newDevice();

  const created = await createMeasurement(devA.cookie, Object.assign({}, VALID_BODY, { apartmentCode: null }));
  assert.equal(created.res.statusCode, 201);
  const id = created.json.data.measurement.id;

  // B 가 A 의 기록을 삭제 시도 → 404 (존재 여부 노출하지 않음)
  const foreign = await req("DELETE", "/api/v1/me/measurements/" + id, { cookie: devB.cookie });
  assert.equal(foreign.res.statusCode, 404);
  assert.equal(foreign.json.error.code, "NOT_FOUND");

  // A 의 기록은 그대로
  const still = await req("GET", "/api/v1/me/measurements?limit=100", { cookie: devA.cookie });
  assert.ok(still.json.data.items.some((x) => x.id === id));

  // A 본인 삭제 → 200 deleted
  const del = await req("DELETE", "/api/v1/me/measurements/" + id, { cookie: devA.cookie });
  assert.equal(del.res.statusCode, 200);
  assert.equal(del.json.data.deleted, true);
  assert.equal(del.json.data.id, id);
  assert.equal(del.res.headers["cache-control"], "no-store");

  // 이미 삭제된 기록 → 404
  const again = await req("DELETE", "/api/v1/me/measurements/" + id, { cookie: devA.cookie });
  assert.equal(again.res.statusCode, 404);
  assert.equal(again.json.error.code, "NOT_FOUND");

  // 잘못된 id → 400
  for (const badId of ["abc", "0", "-1", "1.5"]) {
    const bad = await req("DELETE", "/api/v1/me/measurements/" + encodeURIComponent(badId), { cookie: devA.cookie });
    assert.equal(bad.res.statusCode, 400, badId);
    assert.equal(bad.json.error.code, "VALIDATION_ERROR", badId);
  }

  const gone = await req("GET", "/api/v1/me/measurements?limit=100", { cookie: devA.cookie });
  assert.ok(!gone.json.data.items.some((x) => x.id === id));
});

/* ---------- 5. 쓰기 DB 스키마/제약 ---------- */
test("쓰기 DB — 마이그레이션 1회 적용·WAL·CHECK 제약(유량 0.1~100, 시간 0.1~3600)", () => {
  const dbFile = path.join(TMP_DIR, "schema-check.sqlite");
  const first = openAppDb(dbFile, MIGRATIONS_DIR);
  assert.ok(first.db);
  assert.deepEqual(first.applied, ["001_init.sql"]);
  const db = first.db;
  try {
    assert.equal(db.prepare("PRAGMA journal_mode").get().journal_mode, "wal");
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((r) => r.name);
    for (const t of ["devices", "measurements", "data_versions", "schema_migrations"]) assert.ok(tables.includes(t), t);

    const dev = db.prepare("INSERT INTO devices (token_hash, created_at) VALUES (?, ?)").run("hash-1", new Date().toISOString());
    const devId = Number(dev.lastInsertRowid);
    const sql =
      "INSERT INTO measurements (device_id, apartment_code, tap, temp, open_state, use_state, container_l, seconds, flow_lpm, source_type, created_at) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, 'USER', ?)";
    const args = (c, s, f) => [devId, "욕실 샤워기", "냉수", "완전 개방", "단독 사용", c, s, f, new Date().toISOString()];

    // 정상 1건
    assert.doesNotThrow(() => db.prepare(sql).run(...args(2, 15, 8)));
    // CHECK 위반: 유량 0.1 미만 / 100 초과, 시간 0.1 미만 / 3600 초과, 용기 100 초과, 위치 enum
    for (const a of [args(2, 15, 0.05), args(2, 15, 101), args(2, 0.05, 8), args(2, 3600.5, 1), args(100.5, 60, 100.5), args(2, 15, 8).map((v, i) => (i === 1 ? "화장실" : v))]) {
      assert.throws(() => db.prepare(sql).run(...a), /CHECK|constraint/i);
    }
  } finally {
    db.close();
  }
  // 두 번째 호출에서는 새로 적용할 마이그레이션이 없다
  const second = openAppDb(dbFile, MIGRATIONS_DIR);
  assert.deepEqual(second.applied, []);
  second.db.close();
});

/* ---------- 6. 쓰기 DB 비활성 ---------- */
test("쓰기 DB 없음(appDbPath:null) — 토큰·측정 API는 503 DATA_UNAVAILABLE", async () => {
  const noWrite = await buildApp({ appDbPath: null, rateLimitMax: 10000, logger: false });
  try {
    const auth = await noWrite.inject({ method: "POST", url: "/api/v1/auth/device" });
    assert.equal(auth.statusCode, 503);
    assert.equal(JSON.parse(auth.body).error.code, "DATA_UNAVAILABLE");

    const post = await noWrite.inject({ method: "POST", url: "/api/v1/measurements", payload: VALID_BODY });
    assert.equal(post.statusCode, 503);
    assert.equal(JSON.parse(post.body).error.code, "DATA_UNAVAILABLE");

    const list = await noWrite.inject({ method: "GET", url: "/api/v1/me/measurements" });
    assert.equal(list.statusCode, 503);
    assert.equal(JSON.parse(list.body).error.code, "DATA_UNAVAILABLE");

    const health = await noWrite.inject({ method: "GET", url: "/api/v1/health" });
    assert.equal(health.statusCode, 200);
    assert.equal(JSON.parse(health.body).data.appDb, false);
  } finally {
    await noWrite.close();
  }
});
