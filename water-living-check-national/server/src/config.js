/* server/src/config.js — API 서버 설정(환경변수 + 테스트용 override)
 *  env: PORT(기본 8080) · HOST(기본 0.0.0.0) · DB_PATH(읽기 전용 SQLite, 없으면 JSON 폴백)
 *       APP_DIR(정적 서빙 폴더, 기본 app/) · RATE_LIMIT_MAX(분당, 기본 60) · RATE_LIMIT_WINDOW · LOG_LEVEL
 *  override: buildApp({ dbPath: null }) 처럼 넘기면 env 보다 우선(테스트용)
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
  return {
    rootDir: ROOT_DIR,
    appDir: path.resolve(o.appDir || env.APP_DIR || path.join(ROOT_DIR, "app")),
    dbPath: rawDbPath ? path.resolve(rawDbPath) : null,
    port: toNumber(o.port !== undefined ? o.port : env.PORT, 8080),
    host: o.host || env.HOST || "0.0.0.0",
    rateLimitMax: Math.max(1, toNumber(o.rateLimitMax !== undefined ? o.rateLimitMax : env.RATE_LIMIT_MAX, 60)),
    rateLimitWindow: o.rateLimitWindow || env.RATE_LIMIT_WINDOW || "1 minute",
    logger: o.logger !== undefined ? o.logger : (env.LOG_LEVEL ? { level: env.LOG_LEVEL } : false)
  };
}

module.exports = { loadConfig, ROOT_DIR };
