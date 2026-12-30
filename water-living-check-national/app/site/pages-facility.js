/* Water Living Check — pages-facility.js  (/facility — 시설 관리) */
(function () {
  "use strict";
  var S = window.WLC_SITE, I = S.I;
  var alive = false, scene = null;

  var FOCUS = [
    { k: "overall", t: "전체 보기" }, { k: "tank", t: "지하 저수조" }, { k: "pump", t: "급수펌프" }, { k: "riser", t: "수직 입상관" }, { k: "rooftank", t: "옥상 물탱크" }
  ];
  var CAT_RE = { "저수조": /저수조|물탱크|청소/, "급수펌프": /펌프|가압/, "급수배관": /배관|급수관/, "계량기·동파": /계량기|동파/, "누수": /누수/, "수질·세척": /수질|세척|소독/, "급수설비": /급수설비|감압|밸브|급수/, "보온": /보온|단열/, "기타": /.^/ };

  function recs(code, re) {
    var d = S.records(code); if (!d || !d.r) return [];
    return d.r.filter(function (r) { return !re || re.test(r[2]); });
  }
  function recLine(r) {
    var amt = r[3] ? S.fmtNum(r[3]) + "원" : "";
    return '<div><b>' + S.esc(r[2]) + '</b><span>' + S.fmtDate(r[1]) + (amt ? " · " + amt : "") + (r[4] ? " · " + S.esc(r[4]) : "") + '</span></div>';
  }

  function render(view, ctx) {
    alive = true; scene = null;
    var code = ctx.query.apt || S.state.cur || ""; var a = code ? S.apt(code) : null; if (!a) code = "";
    var focus = ctx.query.focus || "overall";
    if (!FOCUS.some(function (f) { return f.k === focus; })) focus = "overall";
    var r = code ? S.records(code) : null;
    var cats = window.WLC_HIST.cats;

    var facItems = "";
    if (code && a) {
      var tank = S.catCount(code, "저수조"), pump = S.catCount(code, "급수펌프"), fac = S.catCount(code, "급수설비"), pipe = S.catCount(code, "급수배관");
      var tankR = recs(code, CAT_RE["저수조"]).slice(0, 4), pumpR = recs(code, CAT_RE["급수펌프"]).slice(0, 4), pipeR = recs(code, CAT_RE["급수배관"]).slice(0, 4);
      facItems += '<div class="fac-item"><div class="row"><b>급수방식</b>' + S.badge("check", "공개 데이터 없음") + '</div><p class="note" style="margin-top:6px">K-apt 기본정보에는 이 단지의 급수방식(직수·저수조·부스터펌프) 항목이 없습니다. 3D 모델은 <b>가상 구조</b>이며, 실제 방식은 관리사무소에 확인해 주세요.</p></div>';
      facItems += '<div class="fac-item"><div class="row"><b>저수조</b><span class="cnt">' + (tank === null ? "기록 없음" : tank + "건") + '</span>' + S.badge("official", "공식 기록 확인") + '</div>' + (tankR.length ? '<div class="rec">' + tankR.map(recLine).join("") + '</div>' : '<p class="note" style="margin-top:6px">검색된 저수조 관련 계약·공고 기록이 없습니다. 기록이 없다고 청소·점검을 하지 않았다는 뜻은 아닙니다.</p>') + '</div>';
      facItems += '<div class="fac-item"><div class="row"><b>급수펌프 · 급수설비</b><span class="cnt">' + ((pump || 0) + (fac || 0)) + '건</span>' + S.badge("official", "공식 기록 확인") + '</div><p class="note" style="margin-top:4px">급수펌프 ' + (pump === null ? "기록 없음" : pump + "건") + ' · 급수설비 ' + (fac === null ? "기록 없음" : fac + "건") + '</p>' + (pumpR.length ? '<div class="rec">' + pumpR.map(recLine).join("") + '</div>' : '') + '</div>';
      facItems += '<div class="fac-item"><div class="row"><b>급수배관</b><span class="cnt">' + (pipe === null ? "기록 없음" : pipe + "건") + '</span>' + S.badge("official", "공식 기록 확인") + '</div>' + (pipeR.length ? '<div class="rec">' + pipeR.map(recLine).join("") + '</div>' : '<p class="note" style="margin-top:6px">검색된 급수배관 계약·공고 기록이 없습니다.</p>') + '</div>';
    } else {
      facItems = '<div class="card"><h3>단지를 선택하면 공개 기록을 보여 드려요</h3><p class="note" style="margin-top:8px">K-apt에 공개된 급수시설 계약(수의계약)·입찰공고 기록은 단지별로 다릅니다. 아래에서 아파트를 찾아 선택해 주세요.</p><div class="row" style="margin-top:12px"><a class="btn pri sm" data-nav="/search" href="' + S.href("/search") + '">아파트 찾기</a><a class="btn ghost sm" data-nav="/map" href="' + S.href("/map") + '">지도에서 찾기</a></div></div>';
    }

    var catsHtml = "";
    if (code && a) {
      catsHtml = '<div class="card" style="margin-top:22px"><h3>공개 기록 분야별 건수</h3><p class="note" style="margin-top:6px">K-apt 계약·입찰공개에서 제목 키워드로 분류한 건수입니다(중복 분류 가능).</p><div class="cats">' + cats.map(function (c) { var n = S.catCount(code, c); return '<div><span>' + S.esc(c) + '</span><b>' + (n === null ? "0" : n) + '</b></div>'; }).join("") + '</div></div>';
    }

    var allRecs = code && r && r.r ? r.r.slice(0, 12) : [];
    var recsHtml = "";
    if (code && a) {
      recsHtml = '<div class="card" style="margin-top:22px"><div class="row" style="justify-content:space-between"><h3>최근 공개 기록</h3><span class="note">' + (r && r.last ? "마지막 기록 " + S.fmtDate(r.last) : "") + '</span></div>' +
        (allRecs.length ? '<div class="rec" style="max-height:420px;margin-top:12px">' + allRecs.map(recLine).join("") + '</div>' : '<p class="note" style="margin-top:10px">이 단지에서 검색된 급수시설 관련 계약·입찰공고 기록이 없습니다. K-apt 공개 범위(2023년 이후 등록분) 밖의 기록은 확인할 수 없습니다.</p>') +
        '<p class="note" style="margin-top:12px">출처: K-apt 공동주택관리정보시스템 사업자 선정(수의계약) 결과 공개 · 전국 입찰공고. 공개 기록은 계약·공고 단계의 정보이며 실제 시공·유지관리 상태를 뜻하지 않습니다.</p></div>';
    }

    view.innerHTML = '<div class="wrap page-enter">' +
      '<div class="page-head"><div class="eyebrow">시설 관리</div><div class="row" style="margin-bottom:8px">' + S.badge("official", "공식 기록 확인") + S.badge("virtual", "가상 체험") + '</div>' +
      '<h1>배관·저수조·펌프 관리는 어떻게 되어 있을까요?</h1><p class="sub">공개된 계약·공고 기록만 보여 드립니다. 기록이 없는 항목은 <b>검색된 기록 없음</b>으로 표시하며, 없는 이력을 만들어 넣지 않습니다.</p></div>' +
      (code && a ? '<div class="row"><a class="chip on" data-nav="/apartment/' + encodeURIComponent(code) + '" href="' + S.href("/apartment/" + encodeURIComponent(code)) + '">' + S.esc(a[I.NAME]) + '</a><span class="note">' + S.esc(S.region(a)) + '</span></div>' : "") +
      '<div class="fac-wrap">' +
      '  <div class="fac-canvas"><canvas id="facCv" aria-label="아파트 급수시설 3D 단면 모델(가상 구조)"></canvas>' +
      '    <div class="fac-btns" role="group" aria-label="3D 시설 보기">' + FOCUS.map(function (f) { return '<button type="button" class="chip' + (f.k === focus ? " on" : "") + '" data-focus="' + f.k + '">' + f.t + '</button>'; }).join("") + '</div>' +
      '    <div class="q-note">가상 구조도 · 실제 단지 도면 아님</div></div>' +
      '  <div class="fac-list">' + facItems + (code ? '' : '') + '</div>' +
      '</div>' + catsHtml + recsHtml +
      '<div class="apt-links">' +
      (code ? '<a class="linkpill" data-nav="/experience?apt=' + encodeURIComponent(code) + '&pipe=1" href="' + S.href("/experience?apt=" + encodeURIComponent(code) + "&pipe=1") + '">배관 보기 3D 체험</a>' +
        '<a class="linkpill" data-nav="/analysis?apt=' + encodeURIComponent(code) + '" href="' + S.href("/analysis?apt=" + encodeURIComponent(code)) + '">AI 분석 보고서</a>' +
        '<a class="linkpill" data-nav="/measure?apt=' + encodeURIComponent(code) + '" href="' + S.href("/measure?apt=" + encodeURIComponent(code)) + '">직접 측정</a>' +
        '<a class="linkpill" data-nav="/quality?apt=' + encodeURIComponent(code) + '" href="' + S.href("/quality?apt=" + encodeURIComponent(code)) + '">수질 확인</a>' : "") +
      '<a class="linkpill" data-nav="/sources" href="' + S.href("/sources") + '">데이터 출처</a></div>' +
      '</div>';

    var $ = function (s) { return S.$(s, view); };
    function setFocus(k) {
      focus = k;
      S.$$(".fac-btns .chip", view).forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-focus") === k); });
      if (scene) scene.focus(k);
      try { history.replaceState(history.state, "", S.href("/facility" + S.qs({ apt: code, focus: k === "overall" ? "" : k }))); } catch (e) {}
    }
    S.$$(".fac-btns .chip", view).forEach(function (b) { b.addEventListener("click", function () { setFocus(b.getAttribute("data-focus")); }); });

    setTimeout(function () {
      if (!alive) return;
      try {
        scene = window.WLC_SCENES.facility($("#facCv", view), { mode: "booster" });
        if (focus !== "overall") scene.focus(focus);
      } catch (e) { if (window.console) console.error(e); }
    }, 40);
    void setFocus;
  }

  S.route("/facility", { name: "facility", title: "시설 관리", render: render, match: ["/facility"], unmount: function () { alive = false; if (scene) { try { scene.dispose(); } catch (e) {} scene = null; } } });
})();
