/* server/src/lib/meRoute.js — 사용자 데이터(/me/*) 라우트 공통 템플릿 (공통 기반 A3)
 *
 * 새로운 사용자 데이터 라우트(/me/favorites, /me/recent-searches, /me/settings …)는 모두 이 헬퍼로 등록한다.
 *   meRoute(fastify, ctx, { method: "GET", url: "/me/favorites", write: false }, handler)
 *
 * 공통 처리(빠뜨리면 테스트에서 잡는다 — test/api.p2.test.js · docs/기능추가_체크리스트.md):
 *  - 인증: requireDevice(ctx, request) — 기기 토큰 없음/잘못됨 401 UNAUTHORIZED, 쓰기 DB 비활성 503 DATA_UNAVAILABLE
 *  - 레이트리밋: 읽기 ctx.rateLimit() · 쓰기(write:true) ctx.writeRateLimit()
 *  - 응답: sendData(..., { cache: "no-store" }) — 사용자 데이터는 ETag·공개 캐시 금지
 *  - 핸들러 시그니처: ({ request, reply, device, ctx }) => out
 *      out 이 { data, statusCode?, meta? } 이면 그대로 사용하고, 아니면 out 자체를 응답 data 로 보낸다.
 *  - 검증은 핸들러에서 parse(schema, request.body | request.query | request.params) 로 한다(400 VALIDATION_ERROR).
 */
const { sendData } = require("./http");
const { requireDevice } = require("./deviceAuth");

function meRoute(fastify, ctx, { method, url, write = false }, handler) {
  const config = { rateLimit: write ? ctx.writeRateLimit() : ctx.rateLimit() };
  fastify[String(method).toLowerCase()](url, { config }, async (request, reply) => {
    const device = requireDevice(ctx, request);
    const out = await handler({ request, reply, device, ctx });
    const wrapped = out && typeof out === "object" && Object.prototype.hasOwnProperty.call(out, "data");
    return sendData(request, reply, wrapped ? out.data : out, ctx, {
      cache: "no-store",
      statusCode: (wrapped && out.statusCode) || 200,
      meta: wrapped ? out.meta : undefined
    });
  });
}

module.exports = { meRoute };
