/* server/src/lib/rules.js — 공통 정직성·분류 규칙
 *  WATER_KEYWORDS/WATER_RE: 관리기록 제목에서 물 관련(급수·배관·저수조·펌프·상수·물탱크·수도·계량기·동파) 항목 판별
 *  (services/maintenanceService.js 의 WATER_RE 와 동일한 키워드)
 */
const WATER_KEYWORDS = ["급수", "배관", "저수조", "펌프", "상수", "물탱크", "수도", "계량기", "동파"];
const WATER_RE = new RegExp(WATER_KEYWORDS.join("|"));

const STATUS = Object.freeze({
  MEASURED: "MEASURED",     // 단지·세대 직접 실측(검증 완료)
  OFFICIAL: "OFFICIAL",     // 공식 공개자료(K-apt 등)
  REGIONAL: "REGIONAL",     // 시도·정수장 평균 등 지역 참고자료
  INFERRED: "INFERRED",     // 실증사례 기반 추론
  SIMULATION: "SIMULATION", // 체험용 시뮬레이션
  UNKNOWN: "UNKNOWN"        // 자료 없음(결측은 null 유지)
});

module.exports = { WATER_KEYWORDS, WATER_RE, STATUS };
