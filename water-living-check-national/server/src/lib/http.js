/* server/src/lib/http.js — 응답 봉투 { data, meta } · 오류 · ETag(304) · 공통 헤더
 *  meta = { dataVersion: coverage.updated, storage: "db" | "json" }
 *  공개 조회: Cache-Control: public, max-age=300 + ETag(payload sha1) → If-None-Match 일치 시 304
 *  health 처럼 no-store 응답은 ETag 없음
 *  CORS: Access-Control-Allow-Origin = ctx.cfg.corsOrigin (기본 "*", 운영은 CORS_ORIGIN 으로 제한)
 */
const crypto = require("node:crypto");
const { errorBody } = require("./errors");

// 공개 API CORS 헤더. 운영에서는 env CORS_ORIGIN 으로 자기 도메인만 허용(B12). 기본 "*"(개발용)
function corsHeaders(origin) {
  return { "Access-Control-Allow-Origin": origin || "*" };
}

function etagFor(body) {
  return '"' + crypto.createHash("sha1").update(body, "utf8").digest("hex").slice(0, 20) + '"';
}

function ifNoneMatchValues(header) {
  return String(header || "")
    .split(",")
    .map((s) => s.trim().replace(/^W\//, ""))
    .filter(Boolean);
}

function sendData(request, reply, data, ctx, opts) {
  const o = opts || {};
  const meta = { dataVersion: ctx.getDataVersion(), storage: ctx.storage };
  if (o.meta) Object.assign(meta, o.meta);
  const body = JSON.stringify({ data, meta });
  const cache = o.cache !== undefined ? o.cache : "public, max-age=300";

  reply.headers(corsHeaders(ctx && ctx.cfg && ctx.cfg.corsOrigin));
  reply.header("Content-Type", "application/json; charset=utf-8");
  reply.header("Cache-Control", cache);

  if (cache !== "no-store") {
    const etag = etagFor(body);
    reply.header("ETag", etag);
    if (ifNoneMatchValues(request.headers["if-none-match"]).includes(etag)) {
      return reply.code(304).send();
    }
  }
  return reply.code(o.statusCode || 200).send(body);
}

function sendError(reply, statusCode, code, message, details, corsOrigin) {
  const body = JSON.stringify(errorBody(code, message, details));
  reply.headers(corsHeaders(corsOrigin));
  reply.header("Content-Type", "application/json; charset=utf-8");
  reply.header("Cache-Control", "no-store");
  return reply.code(statusCode).send(body);
}

module.exports = { sendData, sendError, etagFor, ifNoneMatchValues };
