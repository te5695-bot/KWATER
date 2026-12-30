/* 사용자 측정 기록(P2) — 모두 익명 기기 토큰 필요, Cache-Control: no-store
 *  POST   /api/v1/measurements          내 측정 저장(서버가 60×용량(L)÷시간(초) 로 유량 재계산)
 *  GET    /api/v1/me/measurements       내 기록 목록(cursor 페이지네이션, 내 기기 것만)
 *  DELETE /api/v1/me/measurements/:id   내 기록 삭제(남의 기록 id 는 404)
 *  사용자 측정은 source_type='USER' · status='MEASURED' 이며 단지 공개 통계와 섞지 않는다.
 */
const { ApiError } = require("../lib/errors");
const { sendData } = require("../lib/http");
const { requireDevice } = require("../lib/deviceAuth");
const { parse, measurementBodySchema, meListQuerySchema, measurementIdParamSchema } = require("../lib/validate");

const FLOW_MIN = 0.1;
const FLOW_MAX = 100;
const FLOW_TOLERANCE = 0.05; // 클라이언트가 보낸 flowLpm 과 서버 계산값 허용 오차

module.exports = async function measurementRoutes(fastify, opts) {
  const { ctx } = opts;

  fastify.post("/measurements", { config: { rateLimit: ctx.writeRateLimit() } }, async (request, reply) => {
    const device = requireDevice(ctx, request);
    const body = parse(measurementBodySchema, request.body);

    // 서버 재계산(클라이언트 값을 신뢰하지 않는다)
    const raw = (60 * body.containerL) / body.seconds;
    const flowLpm = Math.round(raw * 100) / 100;
    const rawRounded = Math.round(raw * 1000) / 1000;
    if (!Number.isFinite(raw) || raw < FLOW_MIN - 1e-9 || raw > FLOW_MAX + 1e-9 || flowLpm < FLOW_MIN || flowLpm > FLOW_MAX) {
      throw new ApiError(400, "VALIDATION_ERROR", "계산된 유량이 지원 범위(0.1~100 L/min)를 벗어납니다.", [
        { path: "flowLpm", message: "60×용량(L)÷시간(초) = " + rawRounded + " L/min (지원 범위 0.1~100)" }
      ]);
    }
    if (body.flowLpm !== undefined && Math.abs(body.flowLpm - flowLpm) > FLOW_TOLERANCE) {
      throw new ApiError(400, "VALIDATION_ERROR", "유량이 서버 계산값과 다릅니다.", [
        { path: "flowLpm", message: "서버 계산값 " + flowLpm + " L/min, 요청값 " + body.flowLpm + " L/min" }
      ]);
    }
    if (body.apartmentCode) {
      const apt = ctx.repo.byCode(body.apartmentCode);
      if (!apt) throw new ApiError(404, "NOT_FOUND", "단지를 찾을 수 없습니다.");
    }

    const measurement = ctx.repo.measurements.createMeasurement(device.id, {
      apartmentCode: body.apartmentCode,
      tap: body.tap,
      temp: body.temp,
      openState: body.openState,
      useState: body.useState,
      containerL: body.containerL,
      seconds: body.seconds,
      flowLpm
    });
    return sendData(request, reply, { measurement }, ctx, { cache: "no-store", statusCode: 201 });
  });

  fastify.get("/me/measurements", { config: { rateLimit: ctx.rateLimit() } }, async (request, reply) => {
    const device = requireDevice(ctx, request);
    const query = parse(meListQuerySchema, request.query);
    const rows = ctx.repo.measurements.listMeasurements(device.id, { limit: query.limit + 1, cursor: query.cursor });
    const hasMore = rows.length > query.limit;
    const items = hasMore ? rows.slice(0, query.limit) : rows;
    const nextCursor = hasMore && items.length ? items[items.length - 1].id : null;
    return sendData(request, reply, { count: items.length, items, nextCursor }, ctx, { cache: "no-store" });
  });

  fastify.delete("/me/measurements/:id", { config: { rateLimit: ctx.writeRateLimit() } }, async (request, reply) => {
    const device = requireDevice(ctx, request);
    const { id } = parse(measurementIdParamSchema, request.params);
    const deleted = ctx.repo.measurements.deleteMeasurement(device.id, Number(id));
    if (!deleted) throw new ApiError(404, "NOT_FOUND", "측정 기록을 찾을 수 없습니다.");
    return sendData(request, reply, { deleted: true, id: Number(id) }, ctx, { cache: "no-store" });
  });
};
