/* Water Living Check 소비자 웹서비스 — store.js
   상태(localStorage) · 라우팅 기반 · 검색 · 배지/포맷 공용 헬퍼. (외부 전송 없음: 모든 저장은 이 브라우저에만) */
(function () {
  "use strict";
  var S = window.WLC_SITE = {};
  var BASE = S.base = window.__WLC_BASE__ || "/";
  S.hashMode = !!window.__WLC_HASH__;
  var I = window.WLC_DATA.I;
  S.I = I;

  /* ---------- DOM/포맷 ---------- */
  S.$ = function (s, r) { return (r || document).querySelector(s); };
  S.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  S.esc = function (s) { return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); };
  S.fmt = function (n, d) { n = +n; if (!isFinite(n)) return "-"; return n.toFixed(d === undefined ? 1 : d); };
  S.fmtSec = function (sec) { if (!isFinite(sec)) return "충전 불가"; if (sec >= 60) { var m = Math.floor(sec / 60); return m + "분 " + (sec - m * 60).toFixed(1) + "초"; } return sec.toFixed(1) + "초"; };
  S.fmtClock = function (sec) { sec = Math.max(0, sec || 0); var m = Math.floor(sec / 60), s = sec - m * 60; return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s.toFixed(1); };
  S.fmtDate = function (s) { if (!s) return "-"; var d = new Date(s); if (isNaN(d.getTime())) return String(s); return d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate(); };
  S.fmtNum = function (n) { return (+n || 0).toLocaleString("ko-KR"); };
  S.debounce = function (fn, ms) { var t; return function () { var a = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms || 120); }; };

  /* ---------- 데이터 상태 배지 (6종) ---------- */
  S.BADGE = {
    real: ["real", "실제 측정"], official: ["official", "공식 기록 확인"], region: ["region", "지역 참고자료"],
    infer: ["infer", "근거 기반 추론"], virtual: ["virtual", "가상 체험"], check: ["check", "추가 확인 필요"]
  };
  S.badge = function (kind, text) { var b = S.BADGE[kind] || [kind, kind]; return '<span class="badge ' + b[0] + '">' + S.esc(text || b[1]) + "</span>"; };

  /* ---------- 아파트 데이터 헬퍼 ---------- */
  S.apt = function (code) { return window.WLC_DATA.findApt(code); };
  S.nameOf = function (code) { var a = S.apt(code); return a ? a[I.NAME] : ""; };
  S.addr = function (a) { return a[I.ROAD] || a[I.JIBUN] || ""; };
  S.region = function (a) { return [a[I.SIDO], a[I.SGG], a[I.EMD]].filter(Boolean).join(" "); };
  S.age = function (a) { return window.WLC_DATA.ageOf(a); };
  S.useYear = function (a) { return String(a[I.USE] || "").slice(0, 4); };
  S.sidoAvg = function (sido) { return window.WLC_DATA.wqOfSido(sido); };
  S.records = function (code) { return window.WLC_DATA.records(code); };
  S.catCount = function (code, cat) { return window.WLC_DATA.catCount(code, cat); };
  S.cases = function () { return window.WLC_DATA.cases(); };

  var nameCounts = null;
  S.nameCount = function (name) {
    if (!nameCounts) { nameCounts = new Map(); window.WLC_APT.forEach(function (a) { nameCounts.set(a[I.NAME], (nameCounts.get(a[I.NAME]) || 0) + 1); }); }
    return nameCounts.get(name) || 0;
  };

  /* ---------- 검색 (22,671단지, 자동완성용 순위) ---------- */
  var hay = null;
  function buildHay() {
    if (hay) return hay;
    hay = new Array(window.WLC_APT.length);
    for (var i = 0; i < hay.length; i++) { var a = window.WLC_APT[i]; hay[i] = (a[I.NAME] + " " + a[I.SIDO] + " " + a[I.SGG] + " " + a[I.EMD] + " " + a[I.ROAD] + " " + a[I.JIBUN]).toLowerCase(); }
    return hay;
  }
  /* opts: {sido, sgg, limit} · 반환: {total, items} */
  S.searchApts = function (q, opts) {
    opts = opts || {};
    q = String(q || "").trim().toLowerCase();
    var h = buildHay(), out = [], total = 0, lim = opts.limit || 50, terms = q.split(/\s+/).filter(Boolean);
    for (var i = 0; i < window.WLC_APT.length; i++) {
      var a = window.WLC_APT[i];
      if (opts.sido && a[I.SIDO] !== opts.sido) continue;
      if (opts.sgg && a[I.SGG] !== opts.sgg) continue;
      if (terms.length) { var ok = true; for (var k = 0; k < terms.length; k++) if (h[i].indexOf(terms[k]) < 0) { ok = false; break; } if (!ok) continue; }
      total++;
      if (out.length < lim) out.push(a);
    }
    if (q) {
      var qn = q.replace(/\s+/g, "");
      out.sort(function (x, y) {
        function sc(a) {
          var nm = String(a[I.NAME]).toLowerCase(), s = 0;
          if (nm === q || nm.replace(/\s+/g, "") === qn) s += 100;
          if (nm.indexOf(q) === 0) s += 40; else if (nm.indexOf(q) >= 0) s += 20;
          if (String(a[I.EMD]).toLowerCase().indexOf(q) >= 0) s += 8;
          if (String(a[I.ROAD]).toLowerCase().indexOf(q) >= 0) s += 6;
          return s;
        }
        return sc(y) - sc(x) || (y[I.HH] || 0) - (x[I.HH] || 0);
      });
    }
    return { total: total, items: out };
  };
  S.sidoList = function () {
    if (S._sidos) return S._sidos;
    var m = new Map();
    window.WLC_APT.forEach(function (a) { m.set(a[I.SIDO], (m.get(a[I.SIDO]) || 0) + 1); });
    S._sidos = Array.from(m, function (x) { return { name: x[0], count: x[1] }; }).sort(function (a, b) { return b.count - a.count; });
    return S._sidos;
  };
  S.sggList = function (sido) {
    var m = new Map();
    window.WLC_APT.forEach(function (a) { if (!sido || a[I.SIDO] === sido) m.set(a[I.SGG], (m.get(a[I.SGG]) || 0) + 1); });
    return Array.from(m, function (x) { return { name: x[0], count: x[1] }; }).sort(function (a, b) { return b.count - a.count; });
  };

  /* ---------- 라우터 ---------- */
  S.routes = [];
  S.current = { path: "/", query: {}, raw: "/" };
  function compile(pattern) {
    if (pattern === "/") return { re: /^\/$/, keys: [] };
    var keys = [];
    var src = pattern.replace(/\/:([A-Za-z0-9_]+)/g, function (m, k) { keys.push(k); return "/([^/]+)"; });
    return { re: new RegExp("^" + src + "/?$"), keys: keys };
  }
  S.route = function (pattern, def) { var c = compile(pattern); S.routes.push({ pattern: pattern, re: c.re, keys: c.keys, def: def }); };

  S.parse = function (raw) {
    raw = raw || "/";
    var qi = raw.indexOf("?"), path = qi >= 0 ? raw.slice(0, qi) : raw, qs = qi >= 0 ? raw.slice(qi + 1) : "";
    var query = {};
    qs.split("&").forEach(function (kv) { if (!kv) return; var p = kv.split("="); query[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || "").replace(/\+/g, " ")); });
    return { path: path || "/", query: query, raw: raw };
  };
  S.match = function (path) {
    for (var i = 0; i < S.routes.length; i++) {
      var r = S.routes[i], m = r.re.exec(path);
      if (m) { var params = {}; r.keys.forEach(function (k, j) { params[k] = decodeURIComponent(m[j + 1]); }); return { def: r.def, params: params, pattern: r.pattern }; }
    }
    return null;
  };
  S.href = function (path) {
    if (S.hashMode) return "#" + path;
    var b = BASE.charAt(BASE.length - 1) === "/" ? BASE.slice(0, -1) : BASE;
    return b + path;
  };
  S.currentRoute = function () {
    if (S.hashMode) { var h = location.hash || "#/"; if (h.charAt(0) === "#") h = h.slice(1); if (!h) h = "/"; if (h.charAt(0) !== "/") h = "/" + h; return h; }
    var p = location.pathname;
    if (BASE !== "/" && p.indexOf(BASE) === 0) p = "/" + p.slice(BASE.length);
    p = p.replace(/\/index\.html$/, "/").replace(/\/404\.html$/, "/");
    if (!p) p = "/";
    return p + location.search;
  };
  S.nav = function (path, opts) {
    opts = opts || {};
    if (S.hashMode) {
      if (opts.replace) location.replace("#" + path); else location.hash = "#" + path;
      return;
    }
    var url = S.href(path);
    try { if (opts.replace) history.replaceState({ wlc: 1 }, "", url); else history.pushState({ wlc: 1 }, "", url); } catch (e) { location.hash = "#" + path; return; }
    S.render();
  };
  S.navApt = function (code) { S.addRecent(code); S.nav("/apartment/" + encodeURIComponent(code)); };
  S.setTitle = function (t) { document.title = t ? t + " — Water Living Check" : "Water Living Check — 이사하기 전, 우리 집 물부터 확인하세요"; };

  /* ---------- 사용자 상태 (localStorage, 이 기기에만 저장) ---------- */
  var KEY = "wlc_site_v1";
  var DEF = { fav: [], recent: [], cur: null, compare: [], meas: [], settings: { motion: true, quality: "high" } };
  function load() {
    try { var o = JSON.parse(localStorage.getItem(KEY) || "null"); if (!o || typeof o !== "object") return null; var s = Object.assign({}, DEF, o); s.settings = Object.assign({}, DEF.settings, o.settings || {}); ["fav", "recent", "compare", "meas"].forEach(function (k) { if (!Array.isArray(s[k])) s[k] = []; }); return s; } catch (e) { return null; }
  }
  S.state = load() || JSON.parse(JSON.stringify(DEF));
  S.save = function () { try { localStorage.setItem(KEY, JSON.stringify(S.state)); } catch (e) {} };
  S.isFav = function (code) { return S.state.fav.indexOf(code) >= 0; };
  S.toggleFav = function (code) { var i = S.state.fav.indexOf(code); if (i >= 0) S.state.fav.splice(i, 1); else S.state.fav.unshift(code); S.save(); return i < 0; };
  S.addRecent = function (code) { if (!code) return; var r = S.state.recent.filter(function (c) { return c !== code; }); r.unshift(code); S.state.recent = r.slice(0, 8); S.save(); };
  S.setCurrent = function (code) { S.state.cur = code; S.save(); };
  S.addCompare = function (code) { if (!code) return false; if (S.state.compare.indexOf(code) >= 0) return false; S.state.compare.push(code); S.state.compare = S.state.compare.slice(-5); S.save(); return true; };

  /* 측정 기록: {id, apt, place, cap, cond, seconds, flow, at} — 동일 조건 3회 중앙값 */
  S.measFor = function (code) { return S.state.meas.filter(function (m) { return m.apt === code; }); };
  S.measMedian = function (code, place) {
    var list = S.measFor(code).filter(function (m) { return !place || m.place === place; });
    if (!list.length) return null;
    var runs = list[list.length - 1].runs && list[list.length - 1].runs.length ? list[list.length - 1].runs : [list[list.length - 1].flow];
    var f = runs.slice().sort(function (a, b) { return a - b; });
    var med = f.length % 2 ? f[(f.length - 1) / 2] : (f[f.length / 2 - 1] + f[f.length / 2]) / 2;
    return { median: med, runs: runs, rec: list[list.length - 1] };
  };
  S.addMeasure = function (rec) { rec.id = "m" + Date.now(); rec.at = new Date().toISOString(); S.state.meas.push(rec); if (S.state.meas.length > 60) S.state.meas = S.state.meas.slice(-60); S.save(); return rec; };

  /* ---------- 공용 UI ---------- */
  S.toast = function (msg) { var t = S.$("#siteToast"); if (!t) return; t.textContent = msg; t.classList.add("on"); clearTimeout(S._tt); S._tt = setTimeout(function () { t.classList.remove("on"); }, 2400); };
  S.progress = function (v) { var p = S.$("#siteProgress"); if (!p) return; if (v === false || v >= 1) { p.style.width = "100%"; p.classList.remove("on"); setTimeout(function () { p.style.width = "0"; }, 320); return; } p.classList.add("on"); p.style.width = Math.round(Math.max(0.08, v) * 100) + "%"; };
  /* 정적 자산(스크립트·JSON 등)의 실제 경로. S.href()는 라우팅용(#/...)이므로 자산에는 쓰지 않는다. */
  S.asset = function (rel) { var b = BASE || "/"; if (b.charAt(b.length - 1) !== "/") b += "/"; return b + String(rel).replace(/^\//, ""); };
  S.loadScript = function (src) {
    if (S._scripts && S._scripts[src]) return S._scripts[src];
    S._scripts = S._scripts || {};
    return S._scripts[src] = new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = function () { res(); }; s.onerror = function () { rej(new Error("script load failed: " + src)); }; document.head.appendChild(s); });
  };
  S.motion = function () { return S.state.settings.motion !== false && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); };
  S.qs = function (obj) { var p = []; Object.keys(obj || {}).forEach(function (k) { if (obj[k] !== undefined && obj[k] !== null && obj[k] !== "") p.push(encodeURIComponent(k) + "=" + encodeURIComponent(obj[k])); }); return p.length ? "?" + p.join("&") : ""; };

  /* 아파트 선택 (상세로 이동 + 최근 검색 기록) */
  S.pickApt = function (code) { S.navApt(code); };
  /* 배지: URL 로고 등 공용 SVG */
  S.svg = {
    drop: '<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><defs><linearGradient id="lgw" x1="8" y1="6" x2="34" y2="36" gradientUnits="userSpaceOnUse"><stop stop-color="#087FF5"/><stop offset="1" stop-color="#13B8B0"/></linearGradient></defs><path d="M20 4c5.6 7.4 11 13.6 11 20.2A11 11 0 0 1 9 24.2C9 17.6 14.4 11.4 20 4Z" fill="url(#lgw)"/><path d="M14 27.5V19h4.4v-3.2h3.2V19H26v8.5h-4.4v-5.6h-3.2v5.6H14Z" fill="#fff"/></svg>'
  };
  S.logoSVG = function () { return '<span class="logo" aria-label="Water Living Check">' + S.svg.drop + '<span>Water Living Check<small>WATER · HOME · LIFE</small></span></span>'; };
})();
