/* comparisonService.js — 비교 대상 단지의 측정자료 유무 확인 (가상값 자동 입력 금지) */
const apartmentService = require("./apartmentService");
const MSG = "해당 단지의 실제 세대 유량 측정자료가 확보되지 않았습니다.";
function measurementsFor(code) {
  const m = apartmentService.load("measurements");
  return (m.items || []).filter(x => x.apartment_id === code && x.flow_lpm > 0);
}
function sourcesFor(code) {
  const apt = code ? apartmentService.byCode(code) : null;
  const meas = measurementsFor(code);
  return {
    apartment_id: code || null, name: apt ? apt.name : null,
    measured: meas.map(x => ({ flow_lpm: x.flow_lpm, date: x.measurement_date, location: x.measurement_location, method: x.measurement_method, source: x.source, status: "MEASURED" })),
    available: meas.length > 0, status: meas.length ? "MEASURED" : "UNKNOWN",
    message: meas.length ? null : MSG, options: ["직접 측정하기", "측정값 입력하기", "가상 조건으로 체험하기"]
  };
}
module.exports = { measurementsFor, sourcesFor, MESSAGE: MSG };
