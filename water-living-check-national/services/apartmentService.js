/* apartmentService.js — 공개 아파트 기본정보 조회 (app/data/apartments.json, npm run data 로 갱신) */
const fs = require("fs");
const path = require("path");
const DIR = path.resolve(__dirname, "..", "app", "data");
const cache = {};
function load(name) {
  if (!cache[name]) cache[name] = JSON.parse(fs.readFileSync(path.join(DIR, name + ".json"), "utf8"));
  return cache[name];
}
function norm(s) { return String(s || "").toLowerCase().replace(/\s+/g, ""); }
function search(q, opt) {
  opt = opt || {};
  const limit = Math.max(1, Math.min(100, opt.limit || 20)), offset = Math.max(0, opt.offset || 0);
  const items = load("apartments").items;
  let rows = items;
  if (opt.sido) rows = rows.filter(a => a.sido === opt.sido);
  if (opt.sigg) rows = rows.filter(a => a.sigg === opt.sigg);
  const nq = norm(q);
  if (nq) rows = rows.filter(a => norm(a.name).includes(nq) || norm(a.sido + a.sigg + a.emd).includes(nq) || norm(a.road).includes(nq) || norm(a.jibun).includes(nq) || norm(a.id).includes(nq.toUpperCase()));
  return { total: rows.length, limit, offset, items: rows.slice(offset, offset + limit) };
}
function byCode(code) {
  const a = load("apartments").items.find(x => x.id === code);
  return a || null;
}
function stats() {
  const m = load("apartments").meta;
  return { total: m.total, updated: m.updated, source: m.source };
}
module.exports = { search, byCode, stats, load };
