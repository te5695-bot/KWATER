/* GET /api/v1/coverage — 확보/미확보 현황 + 데이터 버전(app/data/coverage.json) */
const { ApiError } = require("../lib/errors");
const { sendData } = require("../lib/http");

module.exports = async function coverageRoutes(fastify, opts) {
  const { ctx } = opts;
  fastify.get("/coverage", { config: { rateLimit: ctx.rateLimit() } }, async (request, reply) => {
    const coverage = ctx.getCoverage();
    if (!coverage) {
      throw new ApiError(503, "DATA_UNAVAILABLE", "확보율 데이터(coverage.json)를 불러올 수 없습니다. npm run data 를 먼저 실행하세요.");
    }
    return sendData(request, reply, coverage, ctx);
  });
};
