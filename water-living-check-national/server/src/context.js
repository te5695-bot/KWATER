/* server/src/context.js — 라우트가 공유하는 컨텍스트(설정·DB·서비스·저장소·데이터 버전)
 *  데이터 버전(dataVersion) = app/data/coverage.json 의 updated (없으면 "unknown")
 *  storage = "db" | "json" → 응답 meta.storage 로 어느 백엔드가 응답했는지 표시
 */
const { ApiError } = require("./lib/errors");
const { createApartmentsRepo } = require("./repo/apartmentsRepo");
const { createMeasurementsRepo } = require("./repo/measurementsRepo");
const { createMeCollectionsRepo } = require("./repo/meCollectionsRepo");
const { createAdminRepo } = require("./repo/adminRepo");

// context.js 는 server/src/ → 프로젝트 루트의 services/*.js (app/data/*.json 로더, 프로세스 내 캐시)
function loadServices() {
  return {
    apartment: require("../../services/apartmentService"),
    waterQuality: require("../../services/waterQualityService"),
    waterSupply: require("../../services/waterSupplyService"),
    maintenance: require("../../services/maintenanceService"),
    comparison: require("../../services/comparisonService"),
    inference: require("../../services/inferenceService")
  };
}

function createContext({ cfg, db, appDb }) {
  const services = loadServices();
  const storage = db ? "db" : "json";
  let coverage = null;

  // services 가 데이터 파일을 못 읽으면(ENOENT/JSON 오류) 503 DATA_UNAVAILABLE 로 변환
  function svc(fn) {
    try {
      return fn();
    } catch (e) {
      if (e && (e.code === "ENOENT" || e instanceof SyntaxError)) {
        throw new ApiError(503, "DATA_UNAVAILABLE", "데이터 파일을 불러올 수 없습니다. npm run data 를 먼저 실행하세요.");
      }
      throw e;
    }
  }

  function getCoverage() {
    if (coverage) return coverage;
    try {
      coverage = services.apartment.load("coverage");
    } catch (e) {
      coverage = null;
    }
    return coverage;
  }

  function getDataVersion() {
    const c = getCoverage();
    return c && typeof c.updated === "string" && c.updated ? c.updated : "unknown";
  }

  const repo = createApartmentsRepo({ db, services, svc });
  repo.measurements = createMeasurementsRepo({ appDb }); // 쓰기 DB 없으면 null
  repo.meCollections = createMeCollectionsRepo({ appDb }); // 관심 단지·최근 검색(B7)
  repo.admin = createAdminRepo({ appDb }); // 관리자 발행 이력(B11)

  return {
    cfg,
    db,
    appDb,
    services,
    storage,
    repo,
    svc,
    getCoverage,
    getDataVersion,
    rateLimit() {
      return { max: cfg.rateLimitMax, timeWindow: cfg.rateLimitWindow };
    },
    // 쓰기(저장·삭제·토큰 발급)는 읽기보다 엄격하게: 기본 RATE_LIMIT_MAX=60 → 분당 10회
    writeRateLimit() {
      return { max: Math.max(1, Math.floor(cfg.rateLimitMax / 6)), timeWindow: cfg.rateLimitWindow };
    }
  };
}

module.exports = { createContext };
