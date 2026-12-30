/* GET /api/v1/rules — 국내 실증사례 기반 추론규칙(R1~R6) + 출처 URL */
const { sendData } = require("../lib/http");

module.exports = async function rulesRoutes(fastify, opts) {
  const { ctx } = opts;
  fastify.get("/rules", { config: { rateLimit: ctx.rateLimit() } }, async (request, reply) => {
    const rules = ctx.svc(() => ctx.services.inference.rules());
    const summary = ctx.svc(() => ctx.services.inference.summary());
    return sendData(request, reply, { summary, rules }, ctx);
  });
};
