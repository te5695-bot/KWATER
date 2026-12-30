/* server/src/config.js — API 서버 설정(환경변수 + 테스트용 override)
 *  env: PORT(기본 8080) · HOST(기본 0.0.0.0) · DB_PATH(읽기 전용 SQLite, 없으면 JSON 폴백)
 *       APP_DB_PATH(쓰기 DB, 기본 db/app.sqlite) · APP_DIR(정적 서빙 폴더, 기본 app/)
 *       RATE_LIMIT_MAX(분당, 기본 60) · RATE_LIMIT_WINDOW · LOG_LEVEL
 *       COOKIE_SECURE=1 (HTTPS 배포 시 기기 토큰 쿠키에 Secure) · NODE_ENV=production 이면 자동
 *       CORS_ORIGIN(공개 API Access-Control-Allow-Origin, 기본 "*")
 *       ADMIN_TOKEN(관리자 API 토큰, 없으면 관리자 API 비활성) · ADMIN_IPS(허용 IP, 쉼표 구분, 선택)
 *  override: buildApp({ dbPath: null, appDbPath: null }) 처럼 넘기면 env 보다 우선(테스트용)
 */
const path = require("node:path");

const ROOT_DIR = path.resolve(__dirname, "..", ".."); // water-living-check-national/

function toNumber(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function loadConfig(overrides) {
  const o = overrides || {};
  const env = process.env;
  const rawDbPath = o.dbPath !== undefined ? o.dbPath : (env.DB_PATH || path.join(ROOT_DIR, "db", "water_living_check.sqlite"));
  const rawAppDbPath = o.appDbPath !== undefined ? o.appDbPath : (env.APP_DB_PATH || path.join(ROOT_DIR, "db", "app.sqlite"));
  return {
    rootDir: ROOT_DIR,
    appDir: path.resolve(o.appDir || env.APP_DIR || path.join(ROOT_DIR, "app")),
    dbPath: rawDbPath ? path.resolve(rawDbPath) : null,
    appDbPath: rawAppDbPath ? path.resolve(rawAppDbPath) : null,
    migrationsDir: path.resolve(o.migrationsDir || env.MIGRATIONS_DIR || path.join(ROOT_DIR, "db", "migrations")),
    port: toNumber(o.port !== undefined ? o.port : env.PORT, 8080),
    host: o.host || env.HOST || "0.0.0.0",
    rateLimitMax: Math.max(1, toNumber(o.rateLimitMax !== undefined ? o.rateLimitMax : env.RATE_LIMIT_MAX, 60)),
    rateLimitWindow: o.rateLimitWindow || env.RATE_LIMIT_WINDOW || "1 minute",
    cookieSecure: o.cookieSecure !== undefined ? Boolean(o.cookieSecure) : (env.COOKIE_SECURE === "1" || env.NODE_ENV === "production"),
    // 공개 API CORS 허용 origin (기본 "*" → 운영에서는 자기 도메인으로 제한, B12)
    corsOrigin: o.corsOrigin !== undefined ? o.corsOrigin : (env.CORS_ORIGIN || "*"),
    // 관리자 API(B11/P3) — ADMIN_TOKEN 미설정이면 비활성(503), ADMIN_IPS 설정 시 해당 IP만 허용
    adminToken: o.adminToken !== undefined ? o.adminToken : (env.ADMIN_TOKEN || null),
    adminIps: o.adminIps !== undefined
      ? o.adminIps
      : String(env.ADMIN_IPS || "").split(",").map((s) => s.trim()).filter(Boolean),
    logger: o.logger !== undefined ? o.logger : (env.LOG_LEVEL ? { level: env.LOG_LEVEL } : false)
  };
}

module.exports = { loadConfig, ROOT_DIR };
