/* waterSupplyService.js — 급수방식·배관·펌프 정보 (공개자료 미확보 시 null 유지) */
const apartmentService = require("./apartmentService");
function byCode(code) {
  const ws = apartmentService.load("water_supply");
  const rec = (ws.by || {})[code] || null;
  return { apartment_id: code, water_supply_type: rec ? rec.water_supply_type : null, pipe_material: rec ? rec.pipe_material : null, pipe_diameter: rec ? rec.pipe_diameter : null, pipe_length: rec ? rec.pipe_length : null, pump_type: rec ? rec.pump_type : null, pump_capacity: rec ? rec.pump_capacity : null, source: rec ? rec.source : null, status: rec ? "OFFICIAL" : "UNKNOWN", note: rec ? "" : "급수방식·배관 자료가 공개데이터에 없습니다(미확보)." };
}
function available() { return apartmentService.load("water_supply").meta; }
module.exports = { byCode, available };
