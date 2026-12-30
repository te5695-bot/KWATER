/* POST /api/v1/auth/device — 익명 기기 토큰 발급(이미 유효한 토큰이 있으면 재사용)
 *  토큰은 httpOnly 쿠키(wlc_device)로만 전달하고 응답 본문에는 넣지 않는다.
 */
const { sendData } = require("../lib/http");
const { issueDevice } = require("../lib/deviceAuth");

const NOTE = "익명 기기 토큰은 httpOnly 쿠키(wlc_device)로만 전달되며 서버에는 해시만 저장합니다. 이름·전화번호 등 개인정보는 저장하지 않습니다.";

module.exports = async function authRoutes(fastify, opts) {
  const { ctx } = opts;
  fastify.post("/auth/device", { config: { rateLimit: ctx.writeRateLimit() } }, async (request, reply) => {
    const r = issueDevice(ctx, request, reply);
    return sendData(request, reply, { deviceId: r.deviceId, created: r.created, note: NOTE }, ctx, {
      cache: "no-store",
      statusCode: r.created ? 201 : 200
    });
  });
};
