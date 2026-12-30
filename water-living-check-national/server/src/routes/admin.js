/* 관리자 API (공통 기반 B11 / P3 최소 범위) — 소비자 화면·정적 배포와 무관한 운영자용
 *
 *  인증: 헤더 `x-admin-token` == 환경변수 ADMIN_TOKEN (없으면 503 DATA_UNAVAILABLE, 틀리면 401 UNAUTHORIZED)
 *  선택: ADMIN_IPS(쉼표 구분 IP 목록)가 설정돼 있으면 그 IP 외에는 401 (trustProxy=false 이므로 소켓 IP 기준)
 *
 *  GET  /api/v1/admin/data-versions?limit=  공개 데이터 발행 이력  { count, items[], current }
 *  POST /api/v1/admin/publish               발행 기록 추가         { published }  body { version?, note? }
 *
 *  "발행"은 공개 데이터 스냅샷 버전(dataVersion = coverage.json.updated)을 data_versions 에 기록하는 최소 기능이다.
 *  실제 데이터 파일 반영은 기존 CLI(npm run data)가 담당한다. 응답은 모두 Cache-Control: no-store.
 */
const crypto = require("node:crypto");
const { ApiError } = require("../lib/errors");
const { sendData } = require("../lib/http");
const { parse, publishBodySchema } = require("../lib/validate");

function tokenMatches(given, expected) {
  if (!given || !expected) return false;
  const a = crypto.createHash("sha256").update(String(given)).digest();
  const b = crypto.createHash("sha256").update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

// 헤더 토큰·IP 확인. 실패는 모두 401 UNAUTHORIZED(토큰 존재 여부를 노출하지 않는다)
function requireAdmin(ctx, request) {
  const cfg = ctx.cfg;
  if (!cfg.adminToken) {
    throw new ApiError(503, "DATA_UNAVAILABLE", "관리자 API가 비활성화되어 있습니다(ADMIN_TOKEN 미설정).");
  }
  if (!ctx.appDb || !ctx.repo.admin) {
    throw new ApiError(503, "DATA_UNAVAILABLE", "쓰기 DB(관리자 발행 이력)를 사용할 수 없습니다.");
  }
  const given = request.headers["x-admin-token"];
  if (!tokenMatches(given, cfg.adminToken)) {
    throw new ApiError(401, "UNAUTHORIZED", "관리자 토큰이 필요합니다.");
  }
  if (Array.isArray(cfg.adminIps) && cfg.adminIps.length && !cfg.adminIps.includes(request.ip)) {
    throw new ApiError(401, "UNAUTHORIZED", "허용되지 않은 접속입니다.");
  }
}

module.exports = async function adminRoutes(fastify, opts) {
  const { ctx } = opts;

  fastify.get("/admin/data-versions", { config: { rateLimit: ctx.rateLimit() } }, async (request, reply) => {
    requireAdmin(ctx, request);
    const raw = Number(request.query && request.query.limit);
    const limit = Number.isFinite(raw) ? Math.min(100, Math.max(1, Math.floor(raw))) : 20;
    const items = ctx.repo.admin.listVersions({ limit });
    return sendData(request, reply, { count: items.length, items, current: ctx.getDataVersion() }, ctx, { cache: "no-store" });
  });

  fastify.post("/admin/publish", { config: { rateLimit: ctx.writeRateLimit() } }, async (request, reply) => {
    requireAdmin(ctx, request);
    const body = parse(publishBodySchema, request.body);
    const published = ctx.repo.admin.publish({
      dataVersion: body.version || ctx.getDataVersion(),
      coverage: ctx.getCoverage(),
      note: body.note
    });
    return sendData(request, reply, { published }, ctx, { cache: "no-store", statusCode: 201 });
  });
};
