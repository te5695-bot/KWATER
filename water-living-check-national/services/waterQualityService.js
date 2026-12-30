/* waterQualityService.js — 수질 자료 조회 (정수장 평균=시도 참고자료 + data/incoming 수질검사 기록) */
const apartmentService = require("./apartmentService");
function all() { return apartmentService.load("water_quality"); }
function bySido(sido) {
  const wq = all();
  const avg = (wq.bySido || {})[sido] || null;
  const records = (wq.records || []).filter(r => !sido || r.sido === sido);
  return { sido: sido || null, regional: avg, records, status: avg ? "REGIONAL" : "UNKNOWN", note: "시도 정수장 평균은 지역 참고자료이며 세대 수도꼭지 수질이 아닙니다." };
}
function standards() { return all().standards || []; }
module.exports = { all, bySido, standards };
