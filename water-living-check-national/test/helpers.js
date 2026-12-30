/* test/helpers.js — API 테스트 공통 헬퍼 (테스트 파일 아님, node:test 아님)
 *  새 라우트 테스트는 이 헬퍼를 재사용한다 (예: test/api.p2.test.js · docs/기능추가_체크리스트.md).
 *
 *  사용 예:
 *    const { VALID_BODY, tempDir, tempAppDb, removeDir, buildTestApp, makeReq, newDevice } = require("./helpers.js");
 *    let app, req;
 *    before(async () => { app = await buildTestApp({ appDbPath: tempAppDb(DIR) }); req = makeReq(app); });
 *    after(async () => { await app.close(); removeDir(DIR); });
 *    const dev = await newDevice(req);                       // 기기 토큰 쿠키 발급(201)
 *    const { res, json } = await req("GET", "/api/v1/me/measurements", { cookie: dev.cookie });
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");

const ROOT = path.resolve(__dirname, "..");
const MIGRATIONS_DIR = path.join(ROOT, "db", "migrations");

// 프론트(#/measure 2L·15초 = 8 L/min)와 같은 유효한 측정 본문
const VALID_BODY = {
  apartmentCode: "A13003404",
  tap: "욕실 샤워기",
  temp: "냉수",
  openState: "완전 개방",
  useState: "단독 사용",
  containerL: 2,
  seconds: 14.9 // 60×2÷14.9 = 8.053… → 8.05 L/min
};

function tempDir(prefix = "wlc-test-") {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}
function tempAppDb(dir, name = "app.sqlite") {
  return path.join(dir, name);
}
function removeDir(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch (e) {
    /* 이미 삭제됨 등 무시 */
  }
}

// 테스트용 앱: 기본은 쓰기 DB 끔(appDbPath:null)·레이트리밋 사실상 해제·로그 끔.
// 사용자 데이터 라우트 테스트는 { appDbPath: tempAppDb(TMP_DIR) } 를 넘긴다.
function buildTestApp(overrides = {}) {
  const { buildApp } = require("../server/src/main.js");
  return buildApp(Object.assign({ appDbPath: null, rateLimitMax: 10000, logger: false }, overrides));
}

// Set-Cookie 에서 wlc_device 쿠키를 꺼낸다(발급 안 됐으면 null)
function cookieFrom(res) {
  const sc = res.headers["set-cookie"];
  const list = Array.isArray(sc) ? sc : sc ? [sc] : [];
  for (const raw of list) {
    const m = /wlc_device=([^;]+)/.exec(raw);
    if (m) return { raw, token: m[1], header: "wlc_device=" + m[1] };
  }
  return null;
}

// app.inject 요청 래퍼. body 는 자동으로 JSON(payload)으로 보낸다.
// 반환: { res, json } (본문이 JSON 이 아니면 json=null)
function makeReq(app) {
  return async function req(method, url, { body, cookie, headers } = {}) {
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
  };
}

// 새 익명 기기 토큰 발급(POST /api/v1/auth/device → 201 + wlc_device 쿠키)
async function newDevice(req) {
  const { res, json } = await req("POST", "/api/v1/auth/device");
  assert.equal(res.statusCode, 201);
  const c = cookieFrom(res);
  assert.ok(c, "Set-Cookie wlc_device 필요");
  assert.equal(json.data.created, true);
  return { cookie: c.header, token: c.token, raw: c.raw, deviceId: json.data.deviceId };
}

module.exports = {
  ROOT,
  MIGRATIONS_DIR,
  VALID_BODY,
  tempDir,
  tempAppDb,
  removeDir,
  buildTestApp,
  cookieFrom,
  makeReq,
  newDevice
};
