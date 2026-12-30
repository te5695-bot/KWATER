/*
 * Water Living Check — Node 기반 웹서버 (소비자 웹서비스 + 데이터 API, 외부 패키지 0개)
 *
 * 실행:  npm start          (= node app/server.js, 기본 포트 8080)
 *         npm run dev        (파일 변경 시 자동 재시작, node --watch)
 *         PORT=3000 npm start
 *
 * 페이지(SPA)  GET / , /search , /map , /apartment/:code , /experience , /compare ,
 *              /quality , /facility , /measure , /analysis , /favorites , /sources
 *              → 모두 app/index.html 을 돌려주고 브라우저 라우터가 화면을 그립니다(딥링크 폴백).
 * 기존 대시보드 GET /dashboard.html (보존용)
 *
 * 데이터 API   GET /api/health              서버 상태
 *              GET /api/search             ?q=검색어&sido=&sgg=&limit=20&offset=0
 *              GET /api/apartment/:code    단지 상세 + 유지관리 기록
 *              GET /api/coverage           확보율(coverage.json)
 *
 * 브라우저에서 index.html 을 파일로 직접 열어도(file://) 동작하며, 이 Node 서버는
 *  · 사람이 읽기 쉬운 주소(History API: /search, /apartment/A123 …)와
 *  · 선택적 데이터 API(SQLite)
 * 를 제공합니다.
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const APP = __dirname;
const DB_FILE = path.resolve(APP, "..", "db", "water_living_check.sqlite");
const COV_FILE = path.resolve(APP, "..", "data", "refined", "coverage.json");
const PORT = +(process.env.PORT || 8080);

let db = null;
try {
  if (fs.existsSync(DB_FILE)) {
    const { DatabaseSync } = require("node:sqlite");
    db = new DatabaseSync(DB_FILE, { readOnly: true });
  }
} catch (e) {
  console.error("[db] 열기 실패:", e.message);
}

const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".csv": "text/csv; charset=utf-8" };

function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" });
  res.end(body);
}

function q(searchParams) {
  return {
    q: (searchParams.get("q") || "").trim(),
    sido: (searchParams.get("sido") || "").trim(),
    sgg: (searchParams.get("sgg") || "").trim(),
    limit: Math.max(1, Math.min(100, +(searchParams.get("limit") || 20))),
    offset: Math.max(0, +(searchParams.get("offset") || 0))
  };
}

// FTS5 토큰 인용: 입력에서 따옴표를 제거하고 각 단어를 접두 검색으로 변환
function ftsQuery(s) {
  const terms = s.replace(/["*()]/g, " ").split(/\s+/).filter(Boolean).slice(0, 5);
  if (!terms.length) return "";
  return terms.map((t) => '"' + t + '"*').join(" ");
}

function apiSearch(p, res) {
  if (!db) return json(res, 503, { error: "DB 파일이 없습니다. collector/05_build_dataset.js 를 먼저 실행하세요." });
  const where = [], args = [];
  let from = "FROM apartments a LEFT JOIN apartment_locations l ON l.kapt_code = a.kapt_code";
  if (p.q) {
    from += " JOIN apartments_fts f ON f.kapt_code = a.kapt_code";
    where.push("apartments_fts MATCH ?"); args.push(ftsQuery(p.q));
  }
  if (p.sido) { where.push("a.sido = ?"); args.push(p.sido); }
  if (p.sgg) { where.push("a.sgg = ?"); args.push(p.sgg); }
  const w = where.length ? " WHERE " + where.join(" AND ") : "";
  const cnt = db.prepare("SELECT COUNT(*) AS n " + from + w).get(...args);
  const rows = db.prepare(
    "SELECT a.kapt_code, a.kapt_name, a.sido, a.sgg, a.emd, a.bjd_code, a.use_date, a.households, a.dong_count, a.category, a.sale_type, a.mgmt_type, a.heat_type, a.corridor_type, a.builder, l.addr_road, l.addr_jibun, l.lat, l.lon, " +
    "(SELECT COUNT(*) FROM maintenance_history m WHERE m.kapt_code = a.kapt_code) AS records " + from + w + " ORDER BY a.sido, a.sgg, a.kapt_name LIMIT ? OFFSET ?"
  ).all(...args, p.limit, p.offset);
  json(res, 200, { total: cnt.n, limit: p.limit, offset: p.offset, items: rows });
}

function apiApartment(code, res) {
  if (!db) return json(res, 503, { error: "DB 파일이 없습니다." });
  const a = db.prepare("SELECT a.*, l.addr_road, l.addr_jibun, l.lat, l.lon, l.tm_x, l.tm_y, w.supply_type, w.note AS facility_note FROM apartments a LEFT JOIN apartment_locations l ON l.kapt_code = a.kapt_code LEFT JOIN water_facilities w ON w.kapt_code = a.kapt_code WHERE a.kapt_code = ?").get(code);
  if (!a) return json(res, 404, { error: "단지를 찾을 수 없습니다." });
  const hist = db.prepare("SELECT record_type, record_id, category, title, main_date, contract_date, state, vendor, amount, contract_period, keywords FROM maintenance_history WHERE kapt_code = ? ORDER BY main_date DESC LIMIT 100").all(code);
  json(res, 200, { apartment: a, maintenance: hist });
}

/* ---------- 소비자 웹서비스 데이터 API (services/*.js → app/data/*.json, npm run data 로 갱신) ---------- */
const siteSvc = {};
function svc(name) {
  if (!(name in siteSvc)) { try { siteSvc[name] = require(path.resolve(__dirname, "..", "services", name + ".js")); } catch (e) { console.error("[svc] " + name + ": " + e.message); siteSvc[name] = null; } }
  return siteSvc[name];
}
function apiSite(pn, url, res) {
  const sp = url.searchParams;
  if (pn === "/api/site/apartments") {
    const s = svc("apartmentService"); if (!s) return json(res, 503, { error: "데이터가 없습니다. npm run data 를 먼저 실행하세요." });
    return json(res, 200, s.search(sp.get("q") || "", { sido: sp.get("sido") || "", sigg: sp.get("sigg") || "", limit: +(sp.get("limit") || 20), offset: +(sp.get("offset") || 0) }));
  }
  if (pn.startsWith("/api/site/apartment/")) {
    const code = decodeURIComponent(pn.split("/").pop());
    const a = svc("apartmentService") && svc("apartmentService").byCode(code);
    if (!a) return json(res, 404, { error: "단지를 찾을 수 없습니다." });
    const wq = svc("waterQualityService").bySido(a.sido);
    return json(res, 200, {
      apartment: a, supply: svc("waterSupplyService").byCode(code),
      quality: { sido: wq.sido, regional: wq.regional, status: wq.status, note: wq.note, incoming: (wq.records || []).filter(r => r.apartment_id === code).length },
      maintenance: svc("maintenanceService").byCode(code), comparison: svc("comparisonService").sourcesFor(code)
    });
  }
  if (pn === "/api/site/quality") return json(res, 200, svc("waterQualityService").bySido(sp.get("sido") || ""));
  if (pn === "/api/site/rules") return json(res, 200, { summary: svc("inferenceService").summary(), rules: svc("inferenceService").rules() });
  if (pn === "/api/site/coverage") { const f = path.join(APP, "data", "coverage.json"); if (!fs.existsSync(f)) return json(res, 404, { error: "coverage 없음" }); res.writeHead(200, { "Content-Type": MIME[".json"], "Cache-Control": "no-store" }); return res.end(fs.readFileSync(f)); }
  return json(res, 404, { error: "알 수 없는 API 경로입니다." });
}

function apiHealth(res) {
  json(res, 200, { ok: true, name: "water-living-check", node: process.version, db: !!db, uptime: Math.round(process.uptime()), time: new Date().toISOString() });
}

function apiStats(res) {
  if (!db) return json(res, 503, { error: "DB 파일이 없습니다." });
  const apt = db.prepare("SELECT COUNT(*) AS n FROM apartments").get().n;
  const hist = db.prepare("SELECT COUNT(*) AS n FROM maintenance_history").get().n;
  json(res, 200, { apartments: apt, maintenance: hist });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const pn = decodeURIComponent(url.pathname);
  try {
    if (pn === "/api/health") return apiHealth(res);
    if (pn === "/api/stats") return apiStats(res);
    if (pn.startsWith("/api/site/")) return apiSite(pn, url, res);
    if (pn === "/api/search") return apiSearch(q(url.searchParams), res);
    if (pn.startsWith("/api/apartment/")) return apiApartment(pn.split("/").pop(), res);
    if (pn === "/api/coverage") {
      if (!fs.existsSync(COV_FILE)) return json(res, 404, { error: "coverage.json 없음" });
      res.writeHead(200, { "Content-Type": MIME[".json"], "Cache-Control": "no-store" });
      return res.end(fs.readFileSync(COV_FILE));
    }
    if (pn.startsWith("/api/")) return json(res, 404, { error: "알 수 없는 API 경로입니다." });
    // 정적 파일 (app 디렉터리 밖으로 나가는 경로 차단)
    let rel = pn === "/" ? "/index.html" : pn;
    const file = path.normalize(path.join(APP, rel));
    if (!file.startsWith(APP)) { res.writeHead(403); return res.end("forbidden"); }
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      // SPA 딥링크 폴백: 확장자가 없는 경로(/search, /apartment/A123, /experience …)는 index.html을 돌려준다.
      if (!path.extname(rel)) {
        const idxFile = path.join(APP, "index.html");
        res.writeHead(200, { "Content-Type": MIME[".html"], "Cache-Control": "no-cache" });
        return fs.createReadStream(idxFile).pipe(res);
      }
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("404");
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    json(res, 500, { error: String(e && e.message || e) });
  }
});

server.listen(PORT, () => {
  console.log("[Water Living Check] http://localhost:" + PORT);
  console.log("  홈             http://localhost:" + PORT + "/");
  console.log("  아파트 찾기    http://localhost:" + PORT + "/search");
  console.log("  물줄기 비교    http://localhost:" + PORT + "/compare");
  console.log("  기존 대시보드  http://localhost:" + PORT + "/dashboard.html");
  console.log("  상태 API       http://localhost:" + PORT + "/api/health");
  console.log("  검색 API 예시  http://localhost:" + PORT + "/api/search?q=래미안&sido=서울특별시&limit=10");
  console.log("  DB             " + (db ? DB_FILE : "없음(정적 파일만 제공)"));
  for (const list of Object.values(os.networkInterfaces())) for (const ni of list || []) if (ni.family === "IPv4" && !ni.internal) console.log("  같은 네트워크  http://" + ni.address + ":" + PORT + "/");
});
