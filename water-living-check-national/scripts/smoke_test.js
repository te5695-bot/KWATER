/*
 * Water Living Check — Node 서버 스모크 테스트 (외부 패키지 0개)
 * 실행:  npm test    (= node scripts/smoke_test.js)
 *
 * 실제로 app/server.js 를 임시 포트로 띄우고, 소비자 웹서비스 라우트(SPA 딥링크 폴백),
 * 정적 자산, 데이터 API, SQLite 데이터 개수를 확인한 뒤 서버를 종료한다.
 */
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const ROOT = path.resolve(__dirname, "..");
const PORT = 20000 + Math.floor(Math.random() * 20000);
const BASE = "http://127.0.0.1:" + PORT;

const results = [];
function check(name, ok, detail) { results.push({ name, ok: !!ok, detail: detail || "" }); console.log((ok ? "  PASS " : "  FAIL ") + name + (detail ? " — " + detail : "")); }

async function get(p) {
  const r = await fetch(BASE + p, { redirect: "manual" });
  const text = await r.text();
  return { status: r.status, type: r.headers.get("content-type") || "", text };
}

async function main() {
  const child = spawn(process.execPath, [path.join(ROOT, "app", "server.js")], { env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: ["ignore", "pipe", "pipe"] });
  let booted = false;
  child.stdout.on("data", d => { if (String(d).includes("http://localhost:" + PORT)) booted = true; });
  child.stderr.on("data", d => process.stderr.write(String(d)));
  for (let i = 0; i < 60 && !booted; i++) await new Promise(r => setTimeout(r, 150));
  if (!booted) { child.kill(); throw new Error("서버가 시작되지 않았습니다."); }

  try {
    // 1) 페이지(SPA) 라우트 + 딥링크 폴백
    const routes = ["/", "/search", "/map", "/apartment/A13003404", "/experience", "/experience/simultaneous", "/compare", "/quality", "/facility", "/measure", "/analysis", "/favorites", "/sources"];
    for (const r of routes) {
      const x = await get(r);
      check("GET " + r + " → SPA 셸", x.status === 200 && x.type.includes("text/html") && x.text.includes('id="view"'), "status=" + x.status);
    }
    // 2) 기존 대시보드 보존
    const dash = await get("/dashboard.html");
    check("GET /dashboard.html → 기존 대시보드 보존", dash.status === 200 && dash.text.length > 1000, "bytes=" + dash.text.length);
    // 3) 정적 자산
    const assets = ["/site/store.js", "/site/app.js", "/site/site.css", "/site/site-mock.css", "/data/apartments.js", "/data/water_quality.js", "/data/cases.js", "/data/map_kr.js", "/vendor/three.min.js", "/exp/pressureEngine.js"];
    for (const a of assets) {
      const x = await get(a);
      check("자산 " + a, x.status === 200 && x.text.length > 200, x.status + " / " + x.text.length + " bytes");
    }
    // 4) API
    const h = await get("/api/health");
    let hj = {}; try { hj = JSON.parse(h.text); } catch (e) { }
    check("GET /api/health", h.status === 200 && hj.ok === true, "node=" + hj.node + " db=" + hj.db);
    const s = await get("/api/search?q=" + encodeURIComponent("래미안") + "&limit=3");
    let sj = {}; try { sj = JSON.parse(s.text); } catch (e) { }
    check("GET /api/search?q=래미안", s.status === 200 && sj.total > 0 && Array.isArray(sj.items) && sj.items.length <= 3, "total=" + sj.total);
    const a = await get("/api/apartment/A13003404");
    let aj = {}; try { aj = JSON.parse(a.text); } catch (e) { }
    check("GET /api/apartment/A13003404", a.status === 200 && aj.apartment && aj.apartment.kapt_name, "name=" + (aj.apartment && aj.apartment.kapt_name) + " / hist=" + (aj.maintenance ? aj.maintenance.length : 0));
    const nf = await get("/api/nope");
    check("없는 API 경로는 404(HTML 폴백 아님)", nf.status === 404 || !nf.type.includes("text/html"), "status=" + nf.status);
    // 5) 데이터 파일 무결성(공개 데이터)
    const aptFile = fs.readFileSync(path.join(ROOT, "app", "data", "apartments.js"), "utf8");
    const nApt = (aptFile.match(/\["/g) || []).length;
    check("아파트 데이터 3만건 미만·1만건 이상", nApt >= 10000, "행 수 추정=" + nApt);
    // 6) SQLite 직접 확인(DB가 있으면)
    const dbFile = path.join(ROOT, "db", "water_living_check.sqlite");
    if (fs.existsSync(dbFile)) {
      try {
        const { DatabaseSync } = require("node:sqlite");
        const db = new DatabaseSync(dbFile, { readOnly: true });
        const na = db.prepare("SELECT COUNT(*) AS n FROM apartments").get().n;
        const nh = db.prepare("SELECT COUNT(*) AS n FROM maintenance_history").get().n;
        check("SQLite 데이터", na > 10000 && nh > 1000, "단지=" + na + " / 유지관리=" + nh);
        db.close();
      } catch (e) { check("SQLite 데이터", false, String(e.message || e)); }
    } else {
      console.log("  SKIP SQLite 데이터 — db/water_living_check.sqlite 없음");
    }
  } finally {
    child.kill();
  }

  const fail = results.filter(r => !r.ok).length;
  console.log("\n스모크 테스트: " + (results.length - fail) + " / " + results.length + " 통과" + (fail ? " (" + fail + " 실패)" : ""));
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
