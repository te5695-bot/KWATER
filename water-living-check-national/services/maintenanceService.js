/* maintenanceService.js — K-apt 공개 입찰·계약 기록 + data/incoming 관리기록 */
const apartmentService = require("./apartmentService");
const WATER_RE = /급수|배관|저수조|펌프|상수|물탱크|수도|계량기|동파/;
function byCode(code) {
  const m = apartmentService.load("maintenance");
  const rec = (m.by || {})[code] || { n: 0, r: [] };
  const records = (rec.r || []).map(r => ({ type: r[0], type_label: r[0] === "B" ? "입찰공고" : r[0] === "C" ? "계약" : "관리기록", date: r[1], title: r[2], amount: r[3] === null || r[3] === undefined ? null : r[3], vendor: r[4] || null, scope: r[5] || "", status: r[0] === "B" ? "입찰 단계(교체 완료 아님)" : "공개 기록" }));
  const water = records.filter(r => WATER_RE.test(r.title || ""));
  return { apartment_id: code, total: records.length, water_related: water.length, records, water_records: water, status: records.length ? "OFFICIAL" : "UNKNOWN", note: "K-apt 공개 입찰·계약 자료입니다. 입찰공고만 있는 항목은 교체 완료가 아닙니다." };
}
module.exports = { byCode };
