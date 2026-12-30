/* 사용자 컬렉션 — 관심 단지 · 최근 검색 (공통 기반 B7 앞단: 서버 API만 먼저 구현, 화면 연결은 페이지 개편 후)
 *  라우트 공통 처리(인증·레이트리밋·no-store)는 lib/meRoute.js 템플릿을 쓴다.
 *
 *  GET    /api/v1/me/favorites                관심 단지 목록  { count, items:[{ apartmentCode, createdAt }] }
 *  PUT    /api/v1/me/favorites/:code          관심 단지 추가  { favorite, created } (신규 201 · 이미 있으면 200)
 *  DELETE /api/v1/me/favorites/:code          관심 단지 삭제  { deleted:true, apartmentCode } (없으면 404)
 *  GET    /api/v1/me/recent-searches?limit=   최근 검색 목록  { count, items:[{ apartmentCode, searchedAt }] }
 *  PUT    /api/v1/me/recent-searches/:code    최근 검색 추가/맨 앞으로  { item } (오래된 항목은 기기당 30개만 보관)
 *  DELETE /api/v1/me/recent-searches/:code    최근 검색 하나 삭제 { deleted:true, apartmentCode } (없으면 404)
 *  DELETE /api/v1/me/recent-searches          최근 검색 전체 삭제 { cleared }
 *
 *  모두 내 기기(device_id) 것만 조회·수정한다. 없는 단지 코드(데이터에 없음)는 404.
 */
const { ApiError } = require("../lib/errors");
const { meRoute } = require("../lib/meRoute");
const { parse, codeParamSchema, collectionListQuerySchema } = require("../lib/validate");

module.exports = async function meCollectionsRoutes(fastify, opts) {
  const { ctx } = opts;

  function requireApartment(code) {
    const apt = ctx.repo.byCode(code);
    if (!apt) throw new ApiError(404, "NOT_FOUND", "단지를 찾을 수 없습니다.");
    return apt;
  }

  /* ---------- 관심 단지 ---------- */
  meRoute(fastify, ctx, { method: "GET", url: "/me/favorites" }, ({ request, device, ctx: c }) => {
    const { limit } = parse(collectionListQuerySchema, request.query);
    const items = c.repo.meCollections.listFavorites(device.id, { limit });
    return { data: { count: items.length, items } };
  });

  meRoute(fastify, ctx, { method: "PUT", url: "/me/favorites/:code", write: true }, ({ request, device, ctx: c }) => {
    const { code } = parse(codeParamSchema, request.params);
    requireApartment(code);
    const r = c.repo.meCollections.addFavorite(device.id, code);
    return { data: { favorite: r.item, created: r.created }, statusCode: r.created ? 201 : 200 };
  });

  meRoute(fastify, ctx, { method: "DELETE", url: "/me/favorites/:code", write: true }, ({ request, device, ctx: c }) => {
    const { code } = parse(codeParamSchema, request.params);
    const deleted = c.repo.meCollections.removeFavorite(device.id, code);
    if (!deleted) throw new ApiError(404, "NOT_FOUND", "관심 단지에 없는 단지입니다.");
    return { data: { deleted: true, apartmentCode: code } };
  });

  /* ---------- 최근 검색 ---------- */
  meRoute(fastify, ctx, { method: "GET", url: "/me/recent-searches" }, ({ request, device, ctx: c }) => {
    const { limit } = parse(collectionListQuerySchema, request.query);
    const items = c.repo.meCollections.listRecent(device.id, { limit });
    return { data: { count: items.length, items } };
  });

  meRoute(fastify, ctx, { method: "PUT", url: "/me/recent-searches/:code", write: true }, ({ request, device, ctx: c }) => {
    const { code } = parse(codeParamSchema, request.params);
    requireApartment(code);
    const item = c.repo.meCollections.addRecent(device.id, code);
    return { data: { item } };
  });

  meRoute(fastify, ctx, { method: "DELETE", url: "/me/recent-searches", write: true }, ({ device, ctx: c }) => {
    const cleared = c.repo.meCollections.clearRecent(device.id);
    return { data: { cleared } };
  });

  meRoute(fastify, ctx, { method: "DELETE", url: "/me/recent-searches/:code", write: true }, ({ request, device, ctx: c }) => {
    const { code } = parse(codeParamSchema, request.params);
    const deleted = c.repo.meCollections.removeRecent(device.id, code);
    if (!deleted) throw new ApiError(404, "NOT_FOUND", "최근 검색에 없는 단지입니다.");
    return { data: { deleted: true, apartmentCode: code } };
  });
};
