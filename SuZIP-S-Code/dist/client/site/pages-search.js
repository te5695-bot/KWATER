/* Water Living Check — pages-search.js  (/search · /map) */
(function () {
  "use strict";
  var S = window.WLC_SITE, I = S.I;
  var PAGE = 20;
  var PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 1 0-13 0c0 5.4 6.5 11 6.5 11Z"/><circle cx="12" cy="10" r="2.3"/></svg>';
  var SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.4"/><path d="m15.8 15.8 4.4 4.4"/></svg>';
  var APTIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V8.5L11 5v16M11 21V9h9v12M2.5 21h19"/><path d="M7 11h.01M7 14.5h.01M15 13h.01M15 16.5h.01"/></svg>';
  var alive = false, st = null;

  function resItem(a) {
    var code = a[I.CODE], nm = a[I.NAME], dup = S.nameCount(nm) > 1;
    var rec = S.records(code);
    var tags = [];
    if (a[I.HH]) tags.push('<span class="tagp">' + S.fmtNum(a[I.HH]) + '세대</span>');
    if (a[I.USE]) tags.push('<span class="tagp">' + S.esc(String(a[I.USE]).slice(0, 7)) + ' 사용</span>');
    if (rec && rec.n) tags.push('<span class="tagp">급수시설 공개기록 ' + rec.n + '건</span>');
    if (dup) tags.push('<span class="tagp dup">동명 ' + S.nameCount(nm) + '곳</span>');
    if (S.isFav(code)) tags.push('<span class="tagp fav">♥ 관심</span>');
    return '<a class="res-item" data-nav="/apartment/' + encodeURIComponent(code) + '" href="' + S.href("/apartment/" + encodeURIComponent(code)) + '">' +
      '<span class="thumb">' + APTIC + '</span><span class="grow"><b>' + S.esc(nm) + '</b><small>' + S.esc(S.region(a)) + (S.addr(a) ? " · " + S.esc(S.addr(a)) : "") + '</small></span>' +
      '<span class="tags">' + tags.join("") + '</span></a>';
  }

  /* ====================================================== /search */
  function renderSearch(view, ctx) {
    alive = true;
    var q0 = ctx.query.q || "", sido0 = ctx.query.sido || "", sgg0 = ctx.query.sgg || "", page0 = Math.max(1, +ctx.query.page || 1);
    st = { q: q0, sido: sido0, sgg: sgg0, page: page0 };
    var sidos = S.sidoList();
    view.innerHTML = '<div class="wrap page-enter">' +
      '<div class="page-head"><div class="eyebrow">아파트 찾기</div><h1>우리 집 후보를 찾아보세요</h1><p class="sub">전국 공동주택 ' + S.fmtNum(window.WLC_APT.length) + '단지의 K-apt 공개정보를 검색할 수 있어요. 이름, 지역, 도로명·지번 주소로 찾아보세요.</p></div>' +
      '<div class="search-bar">' + PIN + '<input id="sq" type="search" inputmode="search" autocomplete="off" placeholder="아파트 이름이나 주소를 입력해 주세요" aria-label="아파트 검색" value="' + S.esc(q0) + '"><button class="btn pri" id="sgo" type="button">검색</button></div>' +
      '<div class="filters">' +
      '<select id="fSido" aria-label="시·도"><option value="">시·도 전체</option>' + sidos.map(function (s) { return '<option value="' + S.esc(s.name) + '"' + (s.name === sido0 ? " selected" : "") + '>' + S.esc(s.name) + ' (' + S.fmtNum(s.count) + ')</option>'; }).join("") + '</select>' +
      '<select id="fSgg" aria-label="시·군·구"></select>' +
      '<button class="chip" id="fReset" type="button">조건 초기화</button>' +
      '<a class="chip" data-nav="/map" href="' + S.href("/map") + '">지도에서 찾기 →</a>' +
      '</div>' +
      '<div class="result-meta"><span id="rcnt"></span><span class="note">공개정보 기준 · 세대 수·사용승인일은 K-apt 기본정보</span></div>' +
      '<div class="res" id="res"></div><div class="pager" id="pg"></div>' +
      '<div class="sugg" id="pre"></div>' +
      '</div>';

    var q = S.$("#sq", view), fSido = S.$("#fSido", view), fSgg = S.$("#fSgg", view), res = S.$("#res", view), pg = S.$("#pg", view), pre = S.$("#pre", view), cnt = S.$("#rcnt", view);

    function fillSgg() {
      var list = S.sggList(st.sido);
      fSgg.innerHTML = '<option value="">시·군·구 전체</option>' + list.map(function (s) { return '<option value="' + S.esc(s.name) + '"' + (s.name === st.sgg ? " selected" : "") + '>' + S.esc(s.name) + ' (' + S.fmtNum(s.count) + ')</option>'; }).join("");
      if (st.sgg && !list.some(function (s) { return s.name === st.sgg; })) st.sgg = "";
      fSgg.value = st.sgg || "";
    }
    function setUrl() {
      var qs = S.qs({ q: st.q, sido: st.sido, sgg: st.sgg, page: st.page > 1 ? st.page : "" });
      var url = S.href("/search" + qs);
      try { history.replaceState(history.state, "", S.hashMode ? url : url); } catch (e) {}
    }
    function apply(toTop) {
      var r = S.searchApts(st.q, { sido: st.sido, sgg: st.sgg, limit: 20000 });
      var total = r.total, pages = Math.max(1, Math.ceil(total / PAGE));
      if (st.page > pages) st.page = pages;
      var items = r.items.slice((st.page - 1) * PAGE, st.page * PAGE);
      var hasCond = !!(st.q || st.sido || st.sgg);
      cnt.innerHTML = hasCond ? ("검색 결과 <b>" + S.fmtNum(total) + "</b>단지" + (total ? " · " + st.page + " / " + pages + " 페이지" : "")) : ("전체 <b>" + S.fmtNum(window.WLC_APT.length) + "</b>단지");
      if (total) {
        res.innerHTML = items.map(resItem).join("");
      } else if (hasCond) {
        res.innerHTML = '<div class="empty"><b>조건에 맞는 단지가 없습니다.</b><p class="note">아파트 이름 일부(예: 래미안, 자이)나 지역 이름(예: 수지, 목동)으로 다시 검색해 보세요.</p></div>';
      } else {
        res.innerHTML = "";
      }
      if (pages > 1) {
        var btns = [], start = Math.max(1, st.page - 2), end = Math.min(pages, start + 4); start = Math.max(1, end - 4);
        btns.push('<button type="button" data-p="' + (st.page - 1) + '"' + (st.page <= 1 ? " disabled" : "") + ' aria-label="이전 페이지">‹</button>');
        for (var p = start; p <= end; p++) btns.push('<button type="button" data-p="' + p + '" class="' + (p === st.page ? "on" : "") + '">' + p + '</button>');
        btns.push('<button type="button" data-p="' + (st.page + 1) + '"' + (st.page >= pages ? " disabled" : "") + ' aria-label="다음 페이지">›</button>');
        pg.innerHTML = btns.join("");
      } else pg.innerHTML = "";
      renderPre(hasCond, total);
      setUrl();
      if (toTop) { var y = S.$("#res").getBoundingClientRect().top + window.scrollY - 150; window.scrollTo({ top: Math.max(0, y), behavior: S.motion() ? "smooth" : "auto" }); }
    }
    function renderPre(hasCond, total) {
      if (hasCond && total) { pre.innerHTML = ""; return; }
      var html = "";
      var rec = S.state.recent.slice(0, 6).map(function (c) { var a = S.apt(c); return a ? '<a class="chip" data-nav="/apartment/' + encodeURIComponent(c) + '" href="' + S.href("/apartment/" + encodeURIComponent(c)) + '">' + S.esc(a[I.NAME]) + '</a>' : ""; }).join("");
      if (rec) html += '<h3>최근 본 단지</h3><div class="recent">' + rec + '</div>';
      var favs = S.state.fav.slice(0, 6).map(function (c) { var a = S.apt(c); return a ? '<a class="chip" data-nav="/apartment/' + encodeURIComponent(c) + '" href="' + S.href("/apartment/" + encodeURIComponent(c)) + '">♥ ' + S.esc(a[I.NAME]) + '</a>' : ""; }).join("");
      if (favs) html += '<h3 style="margin-top:22px">관심 단지</h3><div class="recent">' + favs + '</div>';
      var seeds = ["래미안", "자이", "힐스테이트", "푸르지오", "수지", "목동", "분당", "송파"];
      html += '<h3 style="margin-top:22px">이렇게 검색해 보세요</h3><div class="recent">' + seeds.map(function (s) { return '<button type="button" class="chip seed" data-q="' + s + '">' + s + '</button>'; }).join("") + '</div>';
      html += '<h3 style="margin-top:26px">시·도별로 찾기</h3><div class="recent">' + S.sidoList().slice(0, 12).map(function (s) { return '<button type="button" class="chip sido" data-sido="' + S.esc(s.name) + '">' + S.esc(s.name) + ' <span class="note">' + S.fmtNum(s.count) + '</span></button>'; }).join("") + '</div>';
      pre.innerHTML = html;
    }

    fillSgg();
    var deb = S.debounce(function () { st.q = q.value.trim(); st.page = 1; apply(false); }, 200);
    q.addEventListener("input", deb);
    q.addEventListener("keydown", function (e) { if (e.key === "Enter") { st.q = q.value.trim(); st.page = 1; apply(true); } });
    S.$("#sgo", view).addEventListener("click", function () { st.q = q.value.trim(); st.page = 1; apply(true); });
    fSido.addEventListener("change", function () { st.sido = fSido.value; st.sgg = ""; st.page = 1; fillSgg(); apply(true); });
    fSgg.addEventListener("change", function () { st.sgg = fSgg.value; st.page = 1; apply(true); });
    S.$("#fReset", view).addEventListener("click", function () { st = { q: "", sido: "", sgg: "", page: 1 }; q.value = ""; fSido.value = ""; fillSgg(); apply(false); });
    pg.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("button[data-p]"); if (!b || b.disabled) return; st.page = +b.getAttribute("data-p"); apply(true); });
    pre.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button"); if (!b) return;
      if (b.classList.contains("seed")) { q.value = b.getAttribute("data-q"); st.q = q.value; st.page = 1; apply(true); }
      else if (b.classList.contains("sido")) { st.sido = b.getAttribute("data-sido"); st.sgg = ""; st.page = 1; fSido.value = st.sido; fillSgg(); apply(true); }
    });
    apply(false);
  }

  /* ====================================================== /map */
  function renderMap(view, ctx) {
    alive = true;
    view.innerHTML = '<div class="wrap page-enter">' +
      '<div class="page-head"><div class="eyebrow">지도에서 찾기</div><h1>지역을 선택해 아파트를 찾아보세요</h1><p class="sub">시·군·구 경계를 선택하면 그 지역의 단지를 보여 드려요. 경계는 K-apt 공개 지도 데이터 기준입니다.</p></div>' +
      '<div class="map-grid"><div class="map-box"><div id="mapSvg" class="map-svg"><div class="map-load"><div class="spin"></div>지도를 불러오는 중…</div></div>' +
      '<div class="map-legend"><span><i style="background:#DCEBFB"></i>선택 가능 지역</span><span><i style="background:#087FF5"></i>선택한 지역</span><span><i style="background:#A9E3DE"></i>단지 100곳 이상</span></div></div>' +
      '<div class="map-side card" id="mapSide"><h3>지역을 선택해 주세요</h3><p class="note">왼쪽 지도에서 시·군·구를 클릭하거나, 아래에서 시·도를 고르세요.</p><div class="recent" style="margin-top:12px" id="sidoChips"></div><div id="sggWrap" style="margin-top:14px"></div></div></div>' +
      '</div>';
    var box = S.$("#mapSvg", view), side = S.$("#mapSide", view);
    S.$("#sidoChips", view).innerHTML = S.sidoList().map(function (s) { return '<button type="button" class="chip msido" data-sido="' + S.esc(s.name) + '">' + S.esc(s.name) + '</button>'; }).join("");
    function loadMap() {
      if (window.WLC_MAP) return Promise.resolve();
      return S.loadScript(S.asset("data/map_kr.js"));
    }
    loadMap().then(function () {
      if (!alive) return;
      var M = window.WLC_MAP;
      if (!M) throw new Error("map data missing");
      var counts = {};
      window.WLC_APT.forEach(function (a) { var k = a[I.SIDO] + "|" + a[I.SGG]; counts[k] = (counts[k] || 0) + 1; });
      function toPath(d) {
        var out = "", first = true;
        String(d || "").split(/\s+/).forEach(function (pt) {
          var q = pt.split(","), x = +q[0], y = +q[1]; if (!isFinite(x) || !isFinite(y)) return;
          out += (first ? "M" : "L") + x.toFixed(0) + "," + y.toFixed(0); first = false;
        });
        return out ? out + "Z" : "";
      }
      var sigs = M.sig.map(function (s) {
        var n = counts[s.sidoName + "|" + s.name] || 0;
        var cls = "map-path" + (n >= 100 ? " hot" : "");
        return '<path class="' + cls + '" data-sido="' + S.esc(s.sidoName) + '" data-sgg="' + S.esc(s.name) + '" data-n="' + n + '" d="' + toPath(s.d) + '"><title>' + S.esc(s.sidoName + " " + s.name) + " · " + n + '단지</title></path>';
      }).join("");
      var sidos = M.sido.map(function (s) { return '<path class="map-sido" d="' + toPath(s.d) + '"></path>'; }).join("");
      box.innerHTML = '<svg viewBox="150 80 5150 5450" role="img" aria-label="대한민국 시·군·구 경계 지도"><g id="mapG">' + sigs + "</g>" + sidos + "</svg>";
      var g = S.$("#mapG", box);
      g.addEventListener("click", function (e) {
        var p = e.target.closest && e.target.closest("path.map-path"); if (!p) return;
        var sido = p.getAttribute("data-sido"), sgg = p.getAttribute("data-sgg");
        S.$$("path.map-path", g).forEach(function (x) { x.classList.toggle("on", x === p); });
        showSgg(sido, sgg);
      });
      box.addEventListener("mouseover", function (e) { var p = e.target.closest && e.target.closest("path.map-path"); if (p) p.classList.add("hov"); });
      box.addEventListener("mouseout", function (e) { var p = e.target.closest && e.target.closest("path.map-path"); if (p) p.classList.remove("hov"); });
    }).catch(function (e) {
      if (window.console) console.error(e);
      box.innerHTML = '<div class="map-load">지도 데이터를 불러오지 못했어요. 오른쪽에서 시·도를 선택해 검색할 수 있어요.</div>';
      side.insertAdjacentHTML("beforeend", '<p class="note" style="margin-top:12px">지도 대신 <a data-nav="/search" href="' + S.href("/search") + '" style="color:var(--blue);font-weight:700">아파트 검색</a>을 이용해 주세요.</p>');
    });

    function pickSido(sido) {
      var html = '<h4 class="ms-h">' + S.esc(sido) + ' 시·군·구</h4><div class="recent">' + S.sggList(sido).map(function (s) { return '<button type="button" class="chip msgg" data-sido="' + S.esc(sido) + '" data-sgg="' + S.esc(s.name) + '">' + S.esc(s.name) + ' <span class="note">' + S.fmtNum(s.count) + '</span></button>'; }).join("") + '</div>';
      var w = S.$("#sggWrap", side); w.innerHTML = html;
      if (window.WLC_MAP) {
        S.$$("path.map-path", box).forEach(function (x) { x.classList.toggle("on", x.getAttribute("data-sido") === sido); });
      }
    }
    function showSgg(sido, sgg) {
      var r = S.searchApts("", { sido: sido, sgg: sgg, limit: 9 });
      var list = r.items.sort(function (a, b) { return (b[I.HH] || 0) - (a[I.HH] || 0); }).slice(0, 8);
      side.innerHTML = '<div class="eyebrow" style="font-size:13px;font-weight:800;color:var(--blue)">선택한 지역</div><h3 style="margin:4px 0 2px">' + S.esc(sido + " " + sgg) + '</h3><p class="note">아파트 <b>' + S.fmtNum(r.total) + '단지</b> · 세대 수가 많은 순서로 보여 드려요.</p>' +
        '<div class="map-list">' + list.map(function (a) { return '<a data-nav="/apartment/' + encodeURIComponent(a[I.CODE]) + '" href="' + S.href("/apartment/" + encodeURIComponent(a[I.CODE])) + '"><b>' + S.esc(a[I.NAME]) + '</b><small>' + S.esc(a[I.EMD] || "") + (a[I.HH] ? " · " + S.fmtNum(a[I.HH]) + "세대" : "") + '</small></a>'; }).join("") + '</div>' +
        '<div class="row" style="margin-top:14px"><a class="btn pri sm" data-nav="/search?sido=' + encodeURIComponent(sido) + '&sgg=' + encodeURIComponent(sgg) + '" href="' + S.href("/search?sido=" + encodeURIComponent(sido) + "&sgg=" + encodeURIComponent(sgg)) + '">이 지역 전체 검색</a><a class="btn ghost sm" data-nav="/map" href="' + S.href("/map") + '">지도로 돌아가기</a></div>';
    }
    side.addEventListener("click", function (e) {
      var s = e.target.closest && e.target.closest(".msido"); if (s) { pickSido(s.getAttribute("data-sido")); return; }
      var g = e.target.closest && e.target.closest(".msgg"); if (g) { showSgg(g.getAttribute("data-sido"), g.getAttribute("data-sgg")); }
    });
    if (ctx.query.sido) pickSido(ctx.query.sido);
    if (ctx.query.sido && ctx.query.sgg) { showSgg(ctx.query.sido, ctx.query.sgg); }
    void S.href;
  }

  S.route("/search", { name: "search", title: "아파트 찾기", render: renderSearch, match: ["/search"] });
  S.route("/map", { name: "map", title: "지도에서 찾기", render: renderMap, match: ["/map"] });
})();
