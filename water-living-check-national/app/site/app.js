/* Water Living Check 소비자 웹서비스 — app.js
   헤더·푸터·모바일 내비게이션, 라우터 렌더, 페이지 전환 연출, 뒤로/앞으로/새로고침 지원. */
(function () {
  "use strict";
  var S = window.WLC_SITE;
  var ICON = {
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.3s-7.3-4.5-9.5-8.9C.6 7.7 2.7 4.2 6.4 4.2c2.1 0 3.9 1.2 5.6 3.2 1.7-2 3.5-3.2 5.6-3.2 3.7 0 5.8 3.5 3.9 7.2-2.2 4.4-9.5 8.9-9.5 8.9Z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.6"/><path d="M12 7.4V12l3.2 2"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11 12 4l8 7v8.5a1 1 0 0 1-1 1h-4.5v-5.5h-5V20.5H5a1 1 0 0 1-1-1Z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 4.4 4.4"/></svg>',
    shower: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9h9M10.5 9V6.2A2.7 2.7 0 0 1 13.2 3.5h1.3"/><path d="M7.5 12.5v1.2M10.5 12.5v1.2M13.5 12.5v1.2M7.5 16.5v1.2M10.5 16.5v1.2M13.5 16.5v1.2"/></svg>',
    compare: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5h6v14H5zM13 5h6v14h-6z"/><path d="M7 15h2M15 11h2"/></svg>',
    timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13.4" r="7.6"/><path d="M12 9.6v4l2.6 1.7M9.6 3.4h4.8"/></svg>',
    logo: '<svg viewBox="0 0 44 44" aria-hidden="true" class="logo-svg"><rect x="4" y="13" width="21" height="25" rx="4" fill="#102B46"/><rect x="9" y="18.5" width="4.2" height="4.2" rx="1" fill="#fff"/><rect x="15.8" y="18.5" width="4.2" height="4.2" rx="1" fill="#fff"/><rect x="9" y="25" width="4.2" height="4.2" rx="1" fill="#fff"/><rect x="15.8" y="25" width="4.2" height="4.2" rx="1" fill="#fff"/><rect x="11.2" y="31.5" width="6.6" height="6.5" rx="1.2" fill="#EAF5FF"/><path d="M33 5.5c4.8 6.4 9.2 11.6 9.2 17.2a9.2 9.2 0 0 1-18.4 0c0-5.6 4.4-10.8 9.2-17.2Z" fill="#087FF5"/><path d="M33 14.6c1.3 1.9 2.3 3.2 2.3 4.6a2.3 2.3 0 0 1-4.6 0c0-1.4 1-2.7 2.3-4.6Z" fill="#fff" opacity=".9"/></svg>'
  };
  S.ICON = ICON;

  var NAV = [
    { path: "/search", text: "아파트 찾기", match: ["/search", "/map", "/apartment", "/favorites"] },
    { path: "/experience", text: "3D 물줄기 체험", match: ["/experience"] },
    { path: "/quality", text: "수질 확인", match: ["/quality"] },
    { path: "/compare", text: "우리 집과 비교", match: ["/compare"] },
    { path: "/measure", text: "직접 측정", match: ["/measure"] }
  ];
  var BNAV = [
    { path: "/", text: "홈", icon: "home", match: ["/"] },
    { path: "/search", text: "찾기", icon: "search", match: ["/search", "/map", "/apartment"] },
    { path: "/experience", text: "체험", icon: "shower", match: ["/experience"] },
    { path: "/compare", text: "비교", icon: "compare", match: ["/compare"] },
    { path: "/measure", text: "측정", icon: "timer", match: ["/measure"] }
  ];

  function isOn(path, def) {
    var ms = (def && def.match) || [path];
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i];
      if (m === "/") { if (path === "/") return true; continue; }
      if (path === m || path.indexOf(m + "/") === 0) return true;
    }
    return false;
  }

  function headerHTML() {
    var nav = NAV.map(function (n) { return '<a data-nav="' + n.path + '" data-hk="' + n.path + '" href="' + S.href(n.path) + '">' + n.text + "</a>"; }).join("");
    var mnav = NAV.concat([{ path: "/favorites", text: "관심 단지" }, { path: "/favorites?tab=recent", text: "최근 본 단지" }, { path: "/sources", text: "데이터 출처" }])
      .map(function (n) { return '<a data-nav="' + n.path + '" href="' + S.href(n.path) + '">' + n.text + "</a>"; }).join("");
    return '<header class="hdr" id="hdr"><div class="hdr-in">' +
      '<a class="logo" data-nav="/" href="' + S.href("/") + '" aria-label="Water Living Check 홈">' + ICON.logo + "<span>Water Living Check</span></a>" +
      '<nav class="hnav" aria-label="주요 메뉴">' + nav + "</nav>" +
      '<div class="hdr-r">' +
      '<a class="iconbtn plain" data-nav="/favorites" href="' + S.href("/favorites") + '" title="관심 단지" aria-label="관심 단지">' + ICON.heart + "</a>" +
      '<a class="iconbtn plain" data-nav="/favorites?tab=recent" href="' + S.href("/favorites?tab=recent") + '" title="최근 본 단지" aria-label="최근 본 단지">' + ICON.clock + "</a>" +
      '<button class="iconbtn hburger" id="hburger" type="button" aria-label="메뉴 열기" aria-expanded="false">' + ICON.menu + "</button>" +
      "</div></div>" +
      '<nav class="mnav" id="mnav" aria-label="모바일 메뉴">' + mnav + "</nav></header>";
  }

  function footerHTML() {
    var b = BNAV.map(function (n) { return '<a data-nav="' + n.path + '" data-bk="' + n.path + '" href="' + S.href(n.path) + '">' + ICON[n.icon] + "<span>" + n.text + "</span></a>"; }).join("");
    return '<footer class="ftr"><div class="wrap ftr-in">' +
      '<div class="ftr-brand"><b>Water Living Check</b><p class="note">이사하기 전, 우리 집 물을 3D 체험과 공공데이터로 확인하는 소비자 서비스입니다. 공공데이터는 K-apt · K-water 법정수질검사결과 · 국내 민원 사례를 활용하며, 화면의 3D 물줄기와 배관은 모두 <b>가상 체험</b>임을 표시합니다.</p></div>' +
      '<div class="ftr-links"><a data-nav="/search" href="' + S.href("/search") + '">아파트 찾기</a><a data-nav="/map" href="' + S.href("/map") + '">지도</a><a data-nav="/analysis" href="' + S.href("/analysis") + '">AI 분석 보고서</a><a data-nav="/facility" href="' + S.href("/facility") + '">시설 관리</a><a data-nav="/favorites" href="' + S.href("/favorites") + '">관심 단지</a><a data-nav="/sources" href="' + S.href("/sources") + '">데이터 출처</a><a href="' + S.href("dashboard.html") + '">전체 대시보드(기존)</a></div>' +
      "</div></footer>" + '<nav class="bnav" aria-label="하단 메뉴">' + b + "</nav>";
  }

  S.header = function (path) {
    S.$$(".hnav a").forEach(function (a) {
      var def = null; NAV.forEach(function (n) { if (n.path === a.getAttribute("data-hk")) def = n; });
      a.classList.toggle("on", !!(def && isOn(path, def)));
    });
    S.$$(".bnav a").forEach(function (a) {
      var def = null; BNAV.forEach(function (n) { if (n.path === a.getAttribute("data-bk")) def = n; });
      a.classList.toggle("on", !!(def && isOn(path, def)));
    });
    var f = S.$(".hdr-r .iconbtn[data-nav='/favorites']");
    if (f) { var n = S.state.fav.length; var old = f.querySelector(".cnt"); if (old) old.remove(); if (n) { var c = document.createElement("span"); c.className = "cnt"; c.textContent = n; f.appendChild(c); } }
  };

  function closeMenu() {
    var m = S.$("#mnav"), b = S.$("#hburger");
    if (m) m.classList.remove("open"); if (b) { b.innerHTML = ICON.menu; b.setAttribute("aria-expanded", "false"); }
  }

  /* ---------- 페이지 전환 연출 ---------- */
  var fxTimer = null;
  function clearFx() {
    var o = S.$("#siteOverlay"), sk = S.$("#siteSkip");
    if (o) { o.className = "fx"; o.innerHTML = ""; }
    if (sk) sk.classList.remove("on");
    document.documentElement.classList.remove("nav-fx");
    clearTimeout(fxTimer);
  }
  function fx(label, kind) {
    var o = S.$("#siteOverlay"), sk = S.$("#siteSkip"); if (!o) return;
    o.className = "fx on k-" + (kind || "move");
    o.innerHTML = '<div class="fx-in"><div class="fx-icon">' + (ICON[kind] || S.svg.drop) + '</div><div class="fx-t">' + S.esc(label) + "</div></div>";
    document.documentElement.classList.add("nav-fx");
    if (sk) sk.classList.add("on");
    clearTimeout(fxTimer);
    fxTimer = setTimeout(function () { if (o) { o.className = "fx"; o.innerHTML = ""; } if (sk) sk.classList.remove("on"); document.documentElement.classList.remove("nav-fx"); }, 620);
  }
  var pending = null;
  S.APP = {
    fx: fx,
    go: function (path, opts) {
      opts = opts || {};
      if (!opts.label || !S.motion()) { S.nav(path); return; }
      if (pending) clearTimeout(pending);
      fx(opts.label, opts.kind);
      pending = setTimeout(function () { pending = null; S.nav(path); }, opts.dur || 520);
    },
    back: function (fallback) {
      if (S._back) { var p = S._back; S._back = null; S.nav(p); } else S.nav(fallback || "/");
    },
    closeMenu: closeMenu,
    isOn: isOn
  };

  /* ---------- 라우터 렌더 ---------- */
  var cur = null, scrollMem = {};
  S.NOTFOUND = {
    name: "404", title: "페이지를 찾을 수 없습니다", render: function (view) {
      view.innerHTML = '<div class="wrap"><div class="empty" style="margin-top:70px"><b>페이지를 찾을 수 없습니다.</b><p class="note">주소가 바뀌었거나 잘못 입력된 주소입니다.</p><div class="row" style="justify-content:center;margin-top:18px"><a class="btn pri" data-nav="/" href="' + S.href("/") + '">홈으로</a><a class="btn ghost" data-nav="/search" href="' + S.href("/search") + '">아파트 찾기</a></div></div></div>';
    }
  };

  S.render = function (opt) {
    opt = opt || {};
    var raw = S.currentRoute();
    var parsed = S.parse(raw);
    S.current = parsed;
    var path = parsed.path;
    var m = S.match(path);
    var def = m ? m.def : S.NOTFOUND;
    var params = m ? m.params : {};
    if (cur && cur.def && cur.def.unmount) { try { cur.def.unmount(); } catch (e) {} }
    if (S._prevPath === undefined) { /* first render */ }
    if (S._lastPath !== path || opt.top) window.scrollTo(0, 0);
    document.body.classList.toggle("is-immersive", !!def.immersive);
    document.body.classList.remove("is-present");
    document.body.setAttribute("data-page", def.name || "");
    var view = S.$("#view");
    view.innerHTML = "";
    cur = { def: def, raw: raw, params: params };
    S.header(path);
    closeMenu();
    clearFx();
    try { def.render(view, { params: params, query: parsed.query, path: path, raw: raw }); }
    catch (e) {
      if (window.console) console.error(e);
      view.innerHTML = '<div class="wrap" style="padding:60px 0"><h1 style="font-size:28px">페이지를 표시하지 못했습니다.</h1><p class="note" style="margin-top:10px">' + S.esc(e && e.message || e) + '</p><div class="row" style="margin-top:18px"><a class="btn pri" data-nav="/" href="' + S.href("/") + '">홈으로</a></div></div>';
    }
    var t = def.title;
    if (typeof t === "function") { try { t = t(parsed, params); } catch (e) { t = ""; } }
    S.setTitle(t || "");
    S.progress(false);
  };

  function onPop() {
    var key = S.hashMode ? (location.hash || "#/") : (location.pathname + location.search);
    var y = scrollMem[key];
    S.render();
    if (y && S.motion()) setTimeout(function () { window.scrollTo(0, y); }, 0);
  }
  window.addEventListener("popstate", onPop);
  window.addEventListener("hashchange", function () { if (S.hashMode) onPop(); });
  window.addEventListener("beforeunload", function () { var key = S.hashMode ? (location.hash || "#/") : (location.pathname + location.search); scrollMem[key] = window.scrollY; });

  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var a = t.closest("[data-nav]");
    if (!a) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    if (a.target === "_blank") return;
    e.preventDefault();
    var p = a.getAttribute("data-nav");
    closeMenu();
    S.nav(p);
  });

  /* ---------- 부트 ---------- */
  function boot() {
    var hdr = S.$("#siteHeader"), ftr = S.$("#siteFooter");
    hdr.innerHTML = headerHTML(); ftr.innerHTML = footerHTML();
    hdr.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("#hburger"); if (!b) return;
      var m = S.$("#mnav"); var open = !m.classList.contains("open");
      m.classList.toggle("open", open); b.innerHTML = open ? ICON.close : ICON.menu; b.setAttribute("aria-expanded", open ? "true" : "false");
    });
    var sk = S.$("#siteSkip");
    if (sk) sk.addEventListener("click", function () { if (pending) { clearTimeout(pending); pending = null; } clearFx(); });
    var onScroll = function () { var h = S.$("#hdr"); if (h) h.classList.toggle("scrolled", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
    try { S.render(); } catch (e) { if (window.console) console.error(e); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
