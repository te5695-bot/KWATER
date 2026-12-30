/* GET /api/v1/apartments · /apartments/:code · /apartments/:code/measurements
 *  결측·미확보 값은 null + status:"UNKNOWN" 유지(가상값 금지)
 */
const { ApiError } = require("../lib/errors");
const { sendData } = require("../lib/http");
const { parse, codeParamSchema, searchQuerySchema, measurementsQuerySchema } = require("../lib/validate");

const HOUSEHOLD_QUALITY = Object.freeze({
  value: null,
  status: "UNKNOWN",
  note: "세대 수도꼭지 수질 실측 자료는 공개데이터에 없습니다(미확보)."
});
const NOTE_MEASUREMENTS = "공개 실측(검증 완료) 자료만 제공합니다. 사용자가 직접 측정한 값은 서버에 저장되지 않습니다(브라우저 localStorage).";
const NOTE_NO_SIDO = "시도 정보가 없어 지역 수질 참고자료를 연결할 수 없습니다.";

function qualitySection(ctx, sido) {
  if (!sido) {
    return { sido: null, regional: null, status: "UNKNOWN", household: HOUSEHOLD_QUALITY, note: NOTE_NO_SIDO };
  }
  const wq = ctx.svc(() => ctx.services.waterQuality.bySido(sido));
  return {
    sido,
    regional: wq.regional || null, // { plants, checks, avg:{ ph, tb, cl, fe, gb } } | null
    status: wq.regional ? "REGIONAL" : "UNKNOWN",
    household: HOUSEHOLD_QUALITY,
    note: wq.note
  };
}

function measurementsSection(ctx, code) {
  const cmp = ctx.svc(() => ctx.services.comparison.sourcesFor(code));
  const items = (cmp.measured || []).map((m) => ({
    flowLpm: m.flow_lpm,
    date: m.date === undefined ? null : m.date,
    location: m.location === undefined ? null : m.location,
    method: m.method === undefined ? null : m.method,
    source: m.source === undefined ? null : m.source,
    status: "MEASURED"
  }));
  return {
    public: items,
    count: items.length,
    status: items.length ? "MEASURED" : "UNKNOWN",
    message: cmp.message || null,
    note: NOTE_MEASUREMENTS
  };
}

module.exports = async function apartmentRoutes(fastify, opts) {
  const { ctx } = opts;

  // 단지 검색(FTS5 접두어 + LIKE, DB 없으면 JSON 폴백)
  fastify.get("/apartments", { config: { rateLimit: ctx.rateLimit() } }, async (request, reply) => {
    const query = parse(searchQuerySchema, request.query);
    const r = ctx.repo.search(query);
    return sendData(
      request,
      reply,
      { total: r.total, limit: r.limit, offset: r.offset, count: r.items.length, items: r.items },
      ctx
    );
  });

  // B9: 단지 색인 벌크 — 검색·자동완성용 22,671단지 경량 목록 { code, name, sido, sigg, road }
  //  정적 경로 /apartments/index 가 /apartments/:code 보다 우선 매칭된다. ETag + public max-age=300.
  fastify.get("/apartments/index", { config: { rateLimit: ctx.rateLimit() } }, async (request, reply) => {
    const r = ctx.repo.index();
    return sendData(request, reply, r, ctx);
  });

  // 단지 종합(기본정보·지역수질·급수시설·관리기록 요약·실측 요약)
  fastify.get("/apartments/:code", { config: { rateLimit: ctx.rateLimit() } }, async (request, reply) => {
    const { code } = parse(codeParamSchema, request.params);
    const apt = ctx.repo.byCode(code);
    if (!apt) throw new ApiError(404, "NOT_FOUND", "단지를 찾을 수 없습니다.");

    const quality = qualitySection(ctx, apt.sido);
    const supply = ctx.svc(() => ctx.services.waterSupply.byCode(code));
    const maintenance = ctx.repo.maintenanceSummary(code);
    const measurements = measurementsSection(ctx, code);

    return sendData(
      request,
      reply,
      {
        apartment: Object.assign({}, apt, { asOf: ctx.getDataVersion() }),
        quality,
        supply,
        maintenance,
        measurements
      },
      ctx
    );
  });

  // B9: 단지 관리기록 요약·분류별 건수 — 급수환경 등급 근거(분류 건수)와 시설 확인 화면용.
  //  정적 maintenance.json(12MB) 대신 단지별로 내려준다. 없는 단지 404.
  fastify.get("/apartments/:code/maintenance", { config: { rateLimit: ctx.rateLimit() } }, async (request, reply) => {
    const { code } = parse(codeParamSchema, request.params);
    const apt = ctx.repo.byCode(code);
    if (!apt) throw new ApiError(404, "NOT_FOUND", "단지를 찾을 수 없습니다.");
    const m = ctx.repo.maintenanceSummary(code);
    return sendData(request, reply, Object.assign({ apartmentId: code }, m), ctx);
  });

  // 공개 실측(검증 완료)만. 없으면 [] + status UNKNOWN
  fastify.get(
    "/apartments/:code/measurements",
    { config: { rateLimit: ctx.rateLimit() } },
    async (request, reply) => {
      const { code } = parse(codeParamSchema, request.params);
      const { scope } = parse(measurementsQuerySchema, request.query);
      const apt = ctx.repo.byCode(code);
      if (!apt) throw new ApiError(404, "NOT_FOUND", "단지를 찾을 수 없습니다.");
      const m = measurementsSection(ctx, code);
      return sendData(
        request,
        reply,
        {
          apartmentId: code,
          scope,
          count: m.count,
          items: m.public,
          status: m.status,
          message: m.message,
          note: m.note
        },
        ctx
      );
    }
  );
};
