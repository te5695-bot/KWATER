/* GET /api/v1/quality/regions/:sido — 시도 정수장 평균 수질(REGIONAL 참고자료).
 *  자료가 없는 시도(예: 서울특별시)는 200 + regional:null + status:"UNKNOWN" (결측을 0으로 대체하지 않음).
 *  coverage/수질자료 어디에도 없는 시도 이름이면 404.
 */
const { ApiError } = require("../lib/errors");
const { sendData } = require("../lib/http");
const { parse, sidoParamSchema } = require("../lib/validate");

module.exports = async function qualityRoutes(fastify, opts) {
  const { ctx } = opts;

  fastify.get("/quality/regions/:sido", { config: { rateLimit: ctx.rateLimit() } }, async (request, reply) => {
    const { sido } = parse(sidoParamSchema, request.params);
    const all = ctx.svc(() => ctx.services.waterQuality.all());
    const coverage = ctx.getCoverage();

    const known = new Set();
    ((coverage && coverage.bySido) || []).forEach((r) => {
      if (r && r.name) known.add(r.name);
    });
    Object.keys((all && all.bySido) || {}).forEach((k) => known.add(k));
    if (!known.has(sido)) throw new ApiError(404, "NOT_FOUND", "해당 시도의 수질 자료가 없습니다.");

    const wq = ctx.svc(() => ctx.services.waterQuality.bySido(sido));
    return sendData(
      request,
      reply,
      {
        sido,
        regional: wq.regional || null, // { plants, checks, avg:{ ph, tb, cl, fe, gb } } | null
        status: wq.regional ? "REGIONAL" : "UNKNOWN",
        note: wq.note,
        standards: (all && all.standards) || [],
        records: wq.records || []
      },
      ctx
    );
  });
};
