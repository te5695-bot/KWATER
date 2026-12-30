/* GET /api/v1/health — 서버 상태(버전·DB·데이터 버전). Cache-Control: no-store, 레이트리밋 제외 */
const { sendData } = require("../lib/http");

module.exports = async function healthRoutes(fastify, opts) {
  const { ctx } = opts;
  fastify.get("/health", async (request, reply) => {
    const data = {
      ok: true,
      name: "water-living-check-api",
      apiVersion: "v1",
      node: process.version,
      uptime: Math.round(process.uptime()),
      db: Boolean(ctx.db),
      appDb: Boolean(ctx.appDb),
      storage: ctx.storage,
      dataVersion: ctx.getDataVersion()
    };
    return sendData(request, reply, data, ctx, { cache: "no-store" });
  });
};
