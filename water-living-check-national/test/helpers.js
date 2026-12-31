/* test/helpers.js — API 테스트 공통 헬퍼 (테스트 파일 아님, node:test 아님)
 *  공개 읽기 API(/api/v1/apartments 등) 테스트에서 재사용한다.
 *
 *  사용 예:
 *    const { tempDir, tempAppDb, removeDir, buildTestApp, makeReq } = require("./helpers.js");
 *    let app, req;
 *    before(async () => { app = await buildTestApp({ appDbPath: tempAppDb(DIR) }); req = makeReq(app); });
 *    after(async () => { await app.close(); removeDir(DIR); });
 *    const { res, json } = await req("GET", "/api/v1/apartments?q=래미안");
 *  (사용자 데이터 API·기기 토큰은 없다 — 개인정보 미수집)
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");

const ROOT = path.resolve(__dirname, "..");
const MIGRATIONS_DIR = path.join(ROOT, "db", "migrations");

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

// 테스트용 앱: 기본은 운영 DB 끔(appDbPath:null)·레이트리밋 사실상 해제·로그 끔.
// 관리자 발행 이력(B11) 테스트는 { appDbPath: tempAppDb(TMP_DIR) } 를 넘긴다.
function buildTestApp(overrides = {}) {
  const { buildApp } = require("../server/src/main.js");
  return buildApp(Object.assign({ appDbPath: null, rateLimitMax: 10000, logger: false }, overrides));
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

module.exports = {
  ROOT,
  MIGRATIONS_DIR,
  tempDir,
  tempAppDb,
  removeDir,
  buildTestApp,
  makeReq
};
