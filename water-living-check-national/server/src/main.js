/*
 * Water Living Check — GET /api/v1/* 읽기 API 서버 골격 (Fastify 5 + zod + SQLite FTS5)
 *
 * 실행:  npm run start:api      (= node server/src/main.js, 기본 포트 8080)
 *        npm run test:api       (= node --test test/)
 *  env:  PORT(8080) · HOST(0.0.0.0) · DB_PATH(기본 db/water_living_check.sqlite, 없으면 JSON 폴백)
 *        APP_DIR(정적 서빙 폴더, 기본 app/) · RATE_LIMIT_MAX(분당 60) · LOG_LEVEL
 *
 * 같은 서버가 ① app/ 정적 파일(소비자 화면)과 ② /api/v1/* 읽기 API 를 함께 제공한다.
 * 응답 봉투 { data, meta:{ dataVersion, storage:"db"|"json" } } · 오류 { error:{ code, message, details? } }
 * 공개 조회는 ETag + Cache-Control: public, max-age=300 (If-None-Match 일치 시 304)
 * DB(db/water_living_check.sqlite)가 없으면 services/*.js(app/data/*.json) 폴백으로 동작한다.
 */
const path = require("node:path");
const fs = require("node:fs");
const Fastify = require("fastify");
const cookie = require("@fastify/cookie");
const rateLimit = require("@fastify/rate-limit");

const { loadConfig } = require("./config");
const { openReadDb } = require("./db");
const { openAppDb } = require("./appDb");
const { createContext } = require("./context");
const { ApiError, errorBody } = require("./lib/errors");
const { sendError } = require("./lib/http");

const healthRoutes = require("./routes/health");
const apartmentRoutes = require("./routes/apartments");
const qualityRoutes = require("./routes/quality");
const rulesRoutes = require("./routes/rules");
const coverageRoutes = require("./routes/coverage");
const sourcesRoutes = require("./routes/sources");
const authRoutes = require("./routes/auth");
const measurementRoutes = require("./routes/measurements");
const meCollectionsRoutes = require("./routes/meCollections");
const adminRoutes = require("./routes/admin");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".wasm": "application/wasm",
  ".csv": "text/csv; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8"
};

function registerStaticFallback(app, appDir, cfg) {
  const indexFile = path.join(appDir, "index.html");
  const cors = cfg && cfg.corsOrigin;

  app.setNotFoundHandler((request, reply) => {
    let pathname;
    try {
      pathname = decodeURIComponent(String(request.url || "/").split("?")[0]);
    } catch (e) {
      pathname = String(request.url || "/").split("?")[0];
    }

    // /api/* 미지원 경로 → 404 JSON 봉투 (정적 index.html 폴백 금지)
    if (pathname === "/api" || pathname.startsWith("/api/")) {
      return sendError(reply, 404, "NOT_FOUND", "알 수 없는 API 경로입니다.", undefined, cors);
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return sendError(reply, 404, "NOT_FOUND", "요청한 경로를 찾을 수 없습니다.", undefined, cors);
    }

    // 정적 파일 (app 디렉터리 밖으로 나가는 경로 차단)
    const rel = pathname === "/" ? "/index.html" : pathname;
    const target = path.normalize(path.join(appDir, rel));
    if (target !== appDir && !target.startsWith(appDir + path.sep)) {
      reply.header("Content-Type", "text/plain; charset=utf-8");
      return reply.code(403).send("forbidden");
    }

    let file = target;
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      // SPA 딥링크 폴백: 확장자가 없는 경로는 index.html
      if (path.extname(rel)) {
        reply.header("Content-Type", "text/plain; charset=utf-8");
        return reply.code(404).send("404");
      }
      file = indexFile;
      if (!fs.existsSync(file)) {
        reply.header("Content-Type", "text/plain; charset=utf-8");
        return reply.code(404).send("404");
      }
    }

    const ext = path.extname(file).toLowerCase();
    reply.header("Content-Type", MIME[ext] || "application/octet-stream");
    reply.header("Cache-Control", "no-cache");
    return reply.send(fs.createReadStream(file));
  });
}

async function buildApp(overrides) {
  const cfg = loadConfig(overrides);
  const db = openReadDb(cfg.dbPath);
  const openedAppDb = openAppDb(cfg.appDbPath, cfg.migrationsDir);
  const appDb = openedAppDb.db;
  const ctx = createContext({ cfg, db, appDb });

  const app = Fastify({
    logger: cfg.logger,
    bodyLimit: 16 * 1024, // 요청 본문 16KB 제한(설계 §8)
    trustProxy: false
  });
  app.decorate("wlc", { cfg, storage: ctx.storage, db: Boolean(db), appDb: Boolean(appDb), appliedMigrations: openedAppDb.applied });

  await app.register(cookie);
  await app.register(rateLimit, {
    global: false, // 라우트별 config.rateLimit 로만 적용(health 는 제외)
    errorResponseBuilder: (request, context) => {
      const err = new Error("요청이 너무 많습니다. 잠시 후 다시 시도하세요.");
      err.statusCode = 429;
      err.code = "RATE_LIMITED";
      err.isRateLimit = true;
      err.retryAfter = context && context.after;
      return err;
    }
  });

  // 공통 보안 헤더
  app.addHook("onSend", async (request, reply, payload) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("Referrer-Policy", "strict-origin-when-cross-origin");
    return payload;
  });

  // 오류 → { error: { code, message, details? } }
  app.setErrorHandler((err, request, reply) => {
    const cors = cfg.corsOrigin;
    if (err instanceof ApiError) {
      return sendError(reply, err.statusCode, err.code, err.message, err.details, cors);
    }
    const status = err && Number.isInteger(err.statusCode) ? err.statusCode : 500;
    if (status === 429 || (err && err.isRateLimit)) {
      return sendError(reply, 429, "RATE_LIMITED", "요청이 너무 많습니다. 잠시 후 다시 시도하세요.", undefined, cors);
    }
    if (status === 400 || status === 415) {
      return sendError(reply, 400, "VALIDATION_ERROR", "요청이 올바르지 않습니다.", undefined, cors);
    }
    if (status === 404) {
      return sendError(reply, 404, "NOT_FOUND", "요청한 경로를 찾을 수 없습니다.", undefined, cors);
    }
    if (status >= 400 && status < 500) {
      return sendError(reply, status, "VALIDATION_ERROR", "요청이 올바르지 않습니다.", undefined, cors);
    }
    if (request && request.log && typeof request.log.error === "function") request.log.error(err);
    return sendError(reply, 500, "INTERNAL_ERROR", "서버 내부 오류가 발생했습니다.", undefined, cors);
  });

  const routeOpts = { prefix: "/api/v1", ctx };
  await app.register(healthRoutes, routeOpts);
  await app.register(apartmentRoutes, routeOpts);
  await app.register(qualityRoutes, routeOpts);
  await app.register(rulesRoutes, routeOpts);
  await app.register(coverageRoutes, routeOpts);
  await app.register(sourcesRoutes, routeOpts);
  await app.register(authRoutes, routeOpts);
  await app.register(measurementRoutes, routeOpts);
  await app.register(meCollectionsRoutes, routeOpts);
  await app.register(adminRoutes, routeOpts);

  registerStaticFallback(app, cfg.appDir, cfg);

  app.addHook("onClose", async () => {
    for (const handle of [db, appDb]) {
      if (!handle) continue;
      try {
        handle.close();
      } catch (e) {
        /* 이미 닫힘 등 무시 */
      }
    }
  });

  return app;
}

async function start() {
  const app = await buildApp();
  const { cfg } = app.wlc;
  await app.listen({ port: cfg.port, host: cfg.host });
  const base = "http://localhost:" + cfg.port;
  console.log("[api] Water Living Check API v1 + 정적 서빙 → " + base);
  console.log("  상태      " + base + "/api/v1/health");
  console.log("  단지 검색 " + base + "/api/v1/apartments?q=" + encodeURIComponent("래미안") + "&limit=10");
  console.log("  단지 종합 " + base + "/api/v1/apartments/A13003404");
  console.log("  수질(시도) " + base + "/api/v1/quality/regions/" + encodeURIComponent("경기도"));
  console.log("  규칙/확보율/출처 " + base + "/api/v1/rules · /coverage · /sources");
  console.log("  내 측정   " + base + "/api/v1/me/measurements (POST /api/v1/auth/device → POST /api/v1/measurements)");
  console.log("  내 컬렉션 " + base + "/api/v1/me/favorites · /api/v1/me/recent-searches (기기 토큰 필요)");
  console.log("  관리자    " + base + "/api/v1/admin/publish (ADMIN_TOKEN " + (cfg.adminToken ? "설정됨" : "미설정 → 비활성"));
  console.log("  DB        " + (app.wlc.db ? cfg.dbPath : "없음 → JSON 폴백(services/*.js)"));
  console.log("  쓰기 DB   " + (app.wlc.appDb ? cfg.appDbPath : "사용 안 함(측정 저장 비활성)"));
  return app;
}

if (require.main === module) {
  let appRef = null;
  start()
    .then((app) => {
      appRef = app;
    })
    .catch((err) => {
      console.error("[api] 시작 실패:", err);
      process.exit(1);
    });
  const shutdown = async () => {
    try {
      if (appRef) await appRef.close();
    } catch (e) {
      /* ignore */
    }
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

module.exports = { buildApp, start };
