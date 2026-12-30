/* Water Living Check — pages-misc.js  (/favorites · /sources) */
(function () {
  "use strict";
  var S = window.WLC_SITE, I = S.I;

  /* ====================================================== /favorites */
  function renderFav(view, ctx) {
    var favs = S.state.fav.map(function (c) { return S.apt(c); }).filter(Boolean);
    var recs = S.state.recent.map(function (c) { return S.apt(c); }).filter(Boolean);
    var tab = ctx.query.tab === "recent" ? "recent" : "fav";

    function card(a) {
      var code = a[I.CODE];
      return '<div class="fav-card"><button class="x" type="button" data-rm="' + S.esc(code) + '" aria-label="관심 단지에서 빼기">✕</button>' +
        '<span class="note">' + S.esc(a[I.SIDO] + " " + a[I.SGG]) + '</span>' +
        '<a data-nav="/apartment/' + encodeURIComponent(code) + '" href="' + S.href("/apartment/" + encodeURIComponent(code)) + '" style="font-size:19px;font-weight:800;letter-spacing:-.02em">' + S.esc(a[I.NAME]) + '</a>' +
        '<span class="note">' + S.esc(S.addr(a)) + '</span>' +
        '<div class="row" style="margin-top:4px">' + (a[I.HH] ? '<span class="tagp">' + S.fmtNum(a[I.HH]) + '세대</span>' : "") + (a[I.USE] ? '<span class="tagp">' + S.esc(String(a[I.USE]).slice(0, 7)) + ' 사용</span>' : "") + '</div>' +
        '<div class="row" style="margin-top:10px"><a class="btn pri xs" data-nav="/apartment/' + encodeURIComponent(code) + '" href="' + S.href("/apartment/" + encodeURIComponent(code)) + '">단지 정보</a>' +
        '<a class="btn ghost xs" data-nav="/compare?a=apt:' + encodeURIComponent(code) + '" href="' + S.href("/compare?a=apt:" + encodeURIComponent(code)) + '">비교하기</a>' +
        '<a class="btn ghost xs" data-nav="/experience?apt=' + encodeURIComponent(code) + '" href="' + S.href("/experience?apt=" + encodeURIComponent(code)) + '">3D 체험</a></div></div>';
    }
    view.innerHTML = '<div class="wrap page-enter">' +
      '<div class="page-head"><div class="eyebrow">관심 단지 · 최근 본 단지</div><h1>저장해 둔 단지를 다시 볼까요?</h1><p class="sub">관심 단지와 최근 본 단지는 이 브라우저에만 저장됩니다.</p></div>' +
      '<div class="row" style="margin-top:6px"><a class="chip' + (tab === "fav" ? " on" : "") + '" data-nav="/favorites" href="' + S.href("/favorites") + '">♥ 관심 단지 ' + favs.length + '</a><a class="chip' + (tab === "recent" ? " on" : "") + '" data-nav="/favorites?tab=recent" href="' + S.href("/favorites?tab=recent") + '">최근 본 단지 ' + recs.length + '</a></div>' +
      '<h2 style="font-size:24px;letter-spacing:-.03em;margin-top:34px">관심 단지</h2>' +
      (favs.length ? '<div class="cards-fav" id="favGrid">' + favs.map(card).join("") + '</div>' : '<div class="empty" style="margin-top:14px"><b>아직 관심 단지가 없어요.</b><p class="note">단지 정보 화면에서 ♡ 관심 단지를 누르면 여기에 모아 둘 수 있어요.</p><div class="row" style="justify-content:center;margin-top:14px"><a class="btn pri" data-nav="/search" href="' + S.href("/search") + '">아파트 찾기</a></div></div>') +
      '<h2 style="font-size:24px;letter-spacing:-.03em;margin-top:44px" id="recent">최근 본 단지</h2>' +
      (recs.length ? '<div class="cards-fav" id="recGrid">' + recs.slice(0, 8).map(function (a) {
        var code = a[I.CODE];
        return '<div class="fav-card"><span class="note">' + S.esc(a[I.SIDO] + " " + a[I.SGG]) + '</span><a data-nav="/apartment/' + encodeURIComponent(code) + '" href="' + S.href("/apartment/" + encodeURIComponent(code)) + '" style="font-size:18px;font-weight:800;letter-spacing:-.02em">' + S.esc(a[I.NAME]) + '</a><span class="note">' + S.esc(S.addr(a)) + '</span><div class="row" style="margin-top:8px"><a class="btn ghost xs" data-nav="/apartment/' + encodeURIComponent(code) + '" href="' + S.href("/apartment/" + encodeURIComponent(code)) + '">다시 보기</a></div></div>';
      }).join("") + '</div>' : '<div class="empty" style="margin-top:14px"><b>최근 본 단지가 없어요.</b><p class="note">아파트를 검색해 단지 정보를 열면 여기에 자동으로 남습니다.</p></div>') +
      '</div>';
    var grid = S.$("#favGrid", view);
    if (grid) grid.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button[data-rm]"); if (!b) return;
      var code = b.getAttribute("data-rm");
      S.toggleFav(code); S.header(S.current.path); S.toast("관심 단지에서 뺐습니다.");
      renderFav(view, ctx);
    });
    if (tab === "recent") setTimeout(function () { var el = S.$("#recent", view); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 110, behavior: S.motion() ? "smooth" : "auto" }); }, 30);
  }

  /* ====================================================== /sources */
  function renderSources(view) {
    var meta = window.WLC_META || {};
    var srcs = meta.sources || [];
    var wq = window.WLC_WQ || { meta: {}, stats: {} };
    var cs = (window.WLC_CASES && window.WLC_CASES.meta) || {};
    var st = wq.stats || {};
    var legend = [
      ["real", "실제 측정", "사용자가 이 브라우저에서 직접 측정해 저장한 값(3회 중앙값). 단지 전체의 대푯값이 아닙니다."],
      ["official", "공식 기록 확인", "K-apt·K-water 등 공개 기관 자료에서 직접 확인된 값(단지 기본정보, 계약·입찰 기록, 정수장 법정검사)."],
      ["region", "지역 참고자료", "시·도 단위 정수장 평균처럼 지역 수준의 참고값. 그 단지·세대의 값이 아닙니다."],
      ["infer", "근거 기반 추론", "국내 사례 규칙(R1~R6)과 확인된 사실에 근거한 가능성. 확정이 아니며 추가 확인이 필요합니다."],
      ["virtual", "가상 체험", "3D 물줄기·배관·물통 충전 시간처럼 체험을 위해 계산한 값. 실제 수압·유량이 아닙니다."],
      ["check", "추가 확인 필요", "공개데이터에 없거나 아직 확인되지 않은 항목(최고층, 급수방식, 세대 수질, 망간 등). 없는 값을 만들지 않습니다."]
    ];
    view.innerHTML = '<div class="wrap page-enter">' +
      '<div class="page-head"><div class="eyebrow">데이터 출처</div><h1>숫자마다 어디서 왔는지 함께 봅니다</h1><p class="sub">이 서비스가 사용하는 공공데이터와 배지 6종의 의미, 그리고 확인되지 않은 범위를 정리했습니다.</p></div>' +
      '<h2 class="src-h">배지 6종 안내</h2><div class="legend-grid">' + legend.map(function (l) { return '<div>' + S.badge(l[0]) + '<span><b>' + l[1] + '</b>' + l[2] + '</span></div>'; }).join("") + '</div>' +
      '<h2 class="src-h">공공데이터 출처</h2><div class="src-grid">' + srcs.map(function (s) {
        return '<div class="src-card"><h3>' + S.esc(s.name || s.id) + '</h3><div class="meta">' + S.esc(s.method || "") + " · " + S.esc(s.asOf || "") + " · " + S.esc(s.status || "") + '</div>' +
          '<p class="note" style="margin-bottom:8px">' + S.esc(s.items || "") + '</p>' + (s.url ? '<a href="' + S.esc(s.url) + '" target="_blank" rel="noopener">' + S.esc(s.url) + '</a>' : "") + '</div>';
      }).join("") + '</div>' +
      '<h2 class="src-h">수질 데이터 범위</h2><div class="card"><p class="note"><b>' + S.esc((wq.meta && wq.meta.source) || "") + '</b></p>' +
      '<dl class="kv" style="margin-top:12px"><dt>자료 범위</dt><dd>' + S.esc((wq.meta && wq.meta.note) || "") + '</dd><dt>정수장 수</dt><dd>' + ((wq.meta && wq.meta.plants) || "-") + '곳</dd><dt>검사 건수</dt><dd>' + S.fmtNum(st.checks || 0) + '건 (기준 충족 ' + S.fmtNum(st.pass || 0) + ' · 미충족 ' + S.fmtNum(st.fail || 0) + ')</dd><dt>수집 기준</dt><dd>' + S.esc((wq.meta && wq.meta.generatedAt) || "") + '</dd></dl>' +
      '<p class="note" style="margin-top:10px">정수장 단위 월별 법정검사 결과이며, 개별 단지·세대의 수도꼭지 수질이 아닙니다. 망간 항목은 포함되어 있지 않아 결과를 표시하지 않습니다.</p></div>' +
      '<h2 class="src-h">국내 사례 데이터</h2><div class="card"><p class="note">' + S.esc(cs.policy || "") + '</p>' +
      '<dl class="kv" style="margin-top:12px"><dt>사례 수</dt><dd>' + (cs.caseCount || 0) + '건 (규칙 개발용)</dd><dt>독립 검증 사례</dt><dd>' + (cs.independentVerified || 0) + '건 — 검증 지표 미산출</dd><dt>기준일</dt><dd>' + S.esc(cs.basisDate || "") + '</dd></dl>' +
      '<p class="note" style="margin-top:10px">' + S.esc(cs.note || "") + '</p></div>' +
      '<h2 class="src-h">이 서비스가 하지 않는 것</h2><div class="card"><ul class="ul">' +
      '<li>실측 없이 임의의 수압·유량을 실제 값처럼 표시하지 않습니다.</li>' +
      '<li>연식만으로 녹물·수압 저하를 확정하지 않고, 층수만으로 수압 부족을 확정하지 않습니다.</li>' +
      '<li>지역 수질을 이 세대의 검사 결과로 표시하지 않습니다.</li>' +
      '<li>공개되지 않은 관리이력을 만들어 넣지 않습니다.</li>' +
      '<li>근거 없는 종합점수·안전등급을 제공하지 않습니다.</li>' +
      '<li>가상 시뮬레이션을 실제 측정값처럼 표시하지 않고, 유량과 수압을 같은 것으로 표현하지 않습니다.</li>' +
      '</ul></div>' +
      '<div class="apt-links"><a class="linkpill" data-nav="/search" href="' + S.href("/search") + '">아파트 찾기</a><a class="linkpill" data-nav="/measure" href="' + S.href("/measure") + '">직접 측정</a><a class="linkpill" href="' + S.href("dashboard.html") + '">전체 대시보드(기존)</a></div>' +
      '</div>';
  }

  S.route("/favorites", { name: "favorites", title: "관심 단지", render: renderFav, match: ["/favorites"] });
  S.route("/sources", { name: "sources", title: "데이터 출처", render: renderSources, match: ["/sources"] });
})();
