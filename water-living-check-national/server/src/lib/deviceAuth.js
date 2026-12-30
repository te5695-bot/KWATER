/* server/src/lib/deviceAuth.js — 익명 기기 토큰(쿠키) 발급·검증
 *  - 토큰: 32바이트 랜덤(base64url), httpOnly; SameSite=Lax; Path=/ 쿠키(wlc_device, 180일)
 *  - DB(devices)에는 sha256 해시만 저장. 이름·전화번호·IP 등 개인정보는 저장하지 않는다.
 *  - 토큰이 없거나 유효하지 않으면 401 UNAUTHORIZED
 */
const crypto = require("node:crypto");
const { ApiError } = require("./errors");

const COOKIE_NAME = "wlc_device";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 180; // 180일(초)

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function cookieOptions(ctx) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(ctx.cfg && ctx.cfg.cookieSecure),
    path: "/",
    maxAge: COOKIE_MAX_AGE
  };
}

function tokenFrom(request) {
  return (request.cookies && request.cookies[COOKIE_NAME]) || null;
}

// 요청 쿠키의 기기(없거나 잘못된 토큰이면 null)
function currentDevice(ctx, request) {
  const repo = ctx.repo && ctx.repo.measurements;
  const token = tokenFrom(request);
  if (!repo || !token) return null;
  return repo.findDevice(hashToken(token));
}

// 측정 API 공통: 기기 토큰 필요
function requireDevice(ctx, request) {
  const repo = ctx.repo && ctx.repo.measurements;
  if (!ctx.appDb || !repo) {
    throw new ApiError(503, "DATA_UNAVAILABLE", "쓰기 DB(측정 저장소)를 사용할 수 없습니다.");
  }
  const token = tokenFrom(request);
  if (!token) {
    throw new ApiError(401, "UNAUTHORIZED", "기기 토큰이 필요합니다. POST /api/v1/auth/device 로 발급받으세요.");
  }
  const device = repo.findDevice(hashToken(token));
  if (!device) {
    throw new ApiError(401, "UNAUTHORIZED", "기기 토큰이 유효하지 않습니다. POST /api/v1/auth/device 로 다시 발급받으세요.");
  }
  repo.touchDevice(device.id);
  return device;
}

// 이미 유효한 토큰이 있으면 그 기기를 재사용하고, 없을 때만 새 토큰을 발급해 쿠키로 내려준다.
function issueDevice(ctx, request, reply) {
  const repo = ctx.repo && ctx.repo.measurements;
  if (!ctx.appDb || !repo) {
    throw new ApiError(503, "DATA_UNAVAILABLE", "쓰기 DB(측정 저장소)를 사용할 수 없습니다.");
  }
  const existing = currentDevice(ctx, request);
  if (existing) {
    repo.touchDevice(existing.id);
    return { deviceId: existing.id, created: false };
  }
  const token = crypto.randomBytes(32).toString("base64url");
  const device = repo.createDevice(hashToken(token));
  reply.setCookie(COOKIE_NAME, token, cookieOptions(ctx));
  return { deviceId: device.id, created: true };
}

module.exports = { COOKIE_NAME, COOKIE_MAX_AGE, hashToken, cookieOptions, currentDevice, requireDevice, issueDevice };
