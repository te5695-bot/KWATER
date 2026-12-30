/* GET /api/v1/quality/regions/:sido — 시도 정수장 평균 수질(REGIONAL 참고자료).
 *  자료가 없는 시도(예: 서울특별시)는 200 + regional:null + status:"UNKNOWN" (결측을 0으로 대체하지 않음).
 *  coverage/수질자료 어디에도 없는 시도 이름이면 404.
 */
const { ApiError } = require("../lib/errors");
const { sendData } = require("../lib/http");
const { parse, sidoParamSchema } = require("../lib/validate");

module.exports = async function qualityRoutes(fastify, opts) {
  const { ctx } = opts;

  // B9: 정수장 월별 법정수질검사 상세(app/data/water_quality_plants.json) — 수질 확인 화면용.
  //  읽기 DB(water_quality)에는 일부 지표만 있어 아직 JSON 원본을 그대로 응답한다(DB 적재 후 교체 예정).
  fastify.get("/quality/plants", { config: { rateLimit: ctx.rateLimit() } }, async (request, reply) => {
    const plants = ctx.svc(() => ctx.services.apartment.load("water_quality_plants"));
    return sendData(request, reply, plants, ctx);
  });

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
