/* GET /api/v1/sources — 공개데이터 출처 목록
 *  DB(data_sources) 있으면 DB, 없으면 coverage.json 의 sources 로 폴백
 */
const { ApiError } = require("../lib/errors");
const { sendData } = require("../lib/http");

module.exports = async function sourcesRoutes(fastify, opts) {
  const { ctx } = opts;
  fastify.get("/sources", { config: { rateLimit: ctx.rateLimit() } }, async (request, reply) => {
    if (ctx.db) {
      try {
        const rows = ctx.db
          .prepare("SELECT id, name, url, method, items, as_of, status FROM data_sources ORDER BY id")
          .all();
        const items = rows.map((r) => ({
          id: r.id,
          name: r.name || null,
          url: r.url || null,
          method: r.method || null,
          items: r.items || null,
          asOf: r.as_of || null,
          status: r.status || null
        }));
        return sendData(request, reply, { count: items.length, items }, ctx);
      } catch (e) {
        throw new ApiError(503, "DATA_UNAVAILABLE", "출처 데이터(data_sources)를 불러올 수 없습니다.");
      }
    }
    const coverage = ctx.getCoverage();
    if (!coverage) {
      throw new ApiError(503, "DATA_UNAVAILABLE", "출처 데이터를 불러올 수 없습니다. npm run data 를 먼저 실행하세요.");
    }
    const items = Array.isArray(coverage.sources) ? coverage.sources : [];
    return sendData(request, reply, { count: items.length, items }, ctx);
  });
};
