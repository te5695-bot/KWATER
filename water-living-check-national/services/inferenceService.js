/* inferenceService.js — 국내 실증사례 기반 추론 규칙(R1~R6). 근거 없는 규칙은 포함하지 않음. */
const apartmentService = require("./apartmentService");
function rules() { return apartmentService.load("inference_rules").rules || []; }
function byId(id) { return rules().find(r => r.rule_id === id) || null; }
function summary() {
  const list = rules();
  return { total: list.length, ids: list.map(r => r.rule_id), with_source: list.filter(r => r.source_url).length, independent_verified: 0 };
}
module.exports = { rules, byId, summary };
