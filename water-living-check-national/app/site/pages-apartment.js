/* Water Living Check — pages-apartment.js  (/apartment/:code) */
(function () {
  "use strict";
  var S = window.WLC_SITE, I = S.I;

  function cardWater(a, code, q) {
    var m = S.measMedian(code);
    var rows = "";
    rows += '<div><span>최고층·급수방식</span><b>공개정보 없음</b></div>';
    rows += '<div><span>실측 유량(내 기록)</span><b>' + (m ? S.fmt(m.median, 1) + " L/min · 중앙값" : "측정 기록 없음") + '</b></div>';
    rows += '<div><span>공개 기록(급수시설)</span><b>' + recCountText(code) + '</b></div>';
    var badge = S.badge("virtual", "가상 체험") + " " + S.badge("infer", "근거 기반 추론");
    return '<div class="qcard"><span class="qn">QUESTION 01</span><div class="row">' + badge + '</div>' +
      '<h3>물이 잘 나올까요?</h3>' +
      '<p class="note">이 단지의 실제 수압·유량 측정값은 공개정보에 없습니다. 3D 체험에서 층·급수방식을 바꿔 가상 조건으로 확인해 보세요.</p>' +
      '<div class="listrows">' + rows + '</div>' +
      '<div class="acts"><a class="btn pri sm" data-nav="/experience?apt=' + encodeURIComponent(code) + '" href="' + S.href("/experience?apt=" + encodeURIComponent(code)) + '">3D 물줄기 체험</a>' +
      '<a class="btn ghost sm" data-nav="/measure?apt=' + encodeURIComponent(code) + '" href="' + S.href("/measure?apt=" + encodeURIComponent(code)) + '">직접 측정</a>' +
      '<a class="btn ghost sm" data-nav="/experience/simultaneous?apt=' + encodeURIComponent(code) + '" href="' + S.href("/experience/simultaneous?apt=" + encodeURIComponent(code)) + '">동시 사용 체험</a></div>' +
      (m ? '<p class="note">' + S.badge("real", "실제 측정") + ' 이 브라우저에 저장된 내 측정값입니다. 단지 전체의 대푯값이 아닙니다.</p>' : "") +
      '</div>';
  }
  function recCountText(code) {
    var r = S.records(code);
    return r && r.n ? r.n + "건" : "검색된 기록 없음";
  }
  function cardQuality(a, code, q) {
    var sido = a[I.SIDO], av = S.sidoAvg(sido);
    var rows = '<div><span>정수장 평균 탁도</span><b>' + (av && av.tb !== undefined ? S.fmt(av.tb, 2) + " NTU" : "미확보") + '</b></div>' +
      '<div><span>정수장 평균 pH</span><b>' + (av && av.ph !== undefined ? S.fmt(av.ph, 2) : "미확보") + '</b></div>' +
      '<div><span>정수장 평균 잔류염소</span><b>' + (av && av.cl !== undefined ? S.fmt(av.cl, 2) + " mg/L" : "미확보") + '</b></div>' +
      '<div><span>이 단지·세대 수질검사</span><b>미확보</b></div>';
    return '<div class="qcard"><span class="qn">QUESTION 02</span><div class="row">' + S.badge("region", "지역 참고자료") + " " + S.badge("check", "추가 확인 필요") + '</div>' +
      '<h3>물이 깨끗할까요?</h3>' +
      '<p class="note">' + S.esc(sido) + ' 정수장의 2025년 법정수질검사 평균입니다. <b>이 단지 수도꼭지의 수질이 아닙니다.</b></p>' +
      '<div class="listrows">' + rows + '</div>' +
      '<div class="acts"><a class="btn pri sm" data-nav="/quality?apt=' + encodeURIComponent(code) + '" href="' + S.href("/quality?apt=" + encodeURIComponent(code)) + '">수질 확인</a>' +
      '<a class="btn ghost sm" data-nav="/sources" href="' + S.href("/sources") + '">출처 보기</a></div></div>';
  }
  function cardFacility(a, code) {
    var r = S.records(code);
    var cats = ["저수조", "급수펌프", "급수배관"];
    var lines = cats.map(function (c) { var n = S.catCount(code, c); return '<div><span>' + c + '</span><b>' + (n === null ? "기록 없음" : n + "건") + '</b></div>'; }).join("");
    var last = "";
    if (r && r.r && r.r.length) {
      var t = r.r[0];
      last = '<p class="note" style="margin-top:8px">최근 공개 기록 · ' + S.fmtDate(t[1]) + ' · ' + S.esc(t[2]) + '</p>';
    }
    return '<div class="qcard"><span class="qn">QUESTION 03</span><div class="row">' + S.badge("official", "공식 기록 확인") + '</div>' +
      '<h3>배관·시설 관리는 잘 되고 있을까요?</h3>' +
      '<p class="note">K-apt에 공개된 계약(수의계약)·입찰공고 기록 <b>' + (r && r.n ? r.n + "건" : "0건") + '</b>입니다. 기록이 없다고 관리하지 않았다는 뜻은 아닙니다.</p>' +
      '<div class="listrows">' + lines + '</div>' + last +
      '<div class="acts"><a class="btn pri sm" data-nav="/facility?apt=' + encodeURIComponent(code) + '" href="' + S.href("/facility?apt=" + encodeURIComponent(code)) + '">시설 관리 보기</a>' +
      '<a class="btn ghost sm" data-nav="/analysis?apt=' + encodeURIComponent(code) + '" href="' + S.href("/analysis?apt=" + encodeURIComponent(code)) + '">AI 분석 보고서</a></div></div>';
  }

  function render(view, ctx) {
    var code = ctx.params.code;
    var a = S.apt(code);
    if (!a) {
      view.innerHTML = '<div class="wrap"><div class="empty" style="margin-top:60px"><b>단지를 찾을 수 없습니다.</b><p class="note">주소의 단지 코드(' + S.esc(code) + ')가 데이터에 없습니다. 검색에서 다시 찾아 주세요.</p><div class="row" style="justify-content:center;margin-top:16px"><a class="btn pri" data-nav="/search" href="' + S.href("/search") + '">아파트 찾기</a></div></div></div>';
      return;
    }
    S.addRecent(code);
    var age = S.age(a);
    var fav = S.isFav(code);
    var r = S.records(code);
    var facts = [
      ["사용승인", S.useYear(a) || "미확인"],
      ["연식", age !== null ? "약 " + age + "년" : "미확인"],
      ["세대수", a[I.HH] ? S.fmtNum(a[I.HH]) + "세대" : "미확인"],
      ["동수", a[I.DONG] ? a[I.DONG] + "개동" : "미확인"],
      ["복도유형", a[I.CORR] || "미확인"],
      ["난방방식", a[I.HEAT] || "미확인"]
    ];
    var kv = [
      ["시·도 / 시·군·구 / 읍·면·동", S.region(a) || "-"],
      ["도로명주소", a[I.ROAD] || "미확인"],
      ["지번주소", a[I.JIBUN] || "미확인"],
      ["단지 분류", a[I.CAT] || "미확인"],
      ["분양형태", a[I.SALE] || "미확인"],
      ["관리방식", a[I.MGMT] || "미확인"],
      ["시공사", a[I.BUILDER] || "미확인"],
      ["관리사무소 연락처", a[I.PHONE] || "미확인"],
      ["K-apt 단지코드", code]
    ];
    var unknown = ["최고층 수", "급수방식(직결·저수조·부스터펌프)", "세대 수도꼭지 수질검사 결과", "망간(Mn) 수질 항목", "실측 수압·유량", "저수조 청소·펌프 유지보수 이력(공개 계약·입찰 외)"];
    view.innerHTML = '<div class="wrap page-enter">' +
      '<div class="crumb"><a data-nav="/search" href="' + S.href("/search") + '">아파트 찾기</a><span>›</span><span>' + S.esc(a[I.SIDO] + " " + a[I.SGG]) + '</span><span>›</span><b>' + S.esc(a[I.NAME]) + '</b></div>' +
      '<section class="apt-hero" style="margin-top:14px">' +
      '<div class="row" style="position:relative;z-index:1">' + S.badge("official", "K-apt 공개정보") + (S.nameCount(a[I.NAME]) > 1 ? '<span class="hero-dup">같은 이름 단지 ' + S.nameCount(a[I.NAME]) + '곳</span>' : "") + '</div>' +
      '<h1>' + S.esc(a[I.NAME]) + '</h1><div class="addr">' + S.esc(S.addr(a)) + '</div>' +
      '<div class="acts">' +
      '<a class="btn pri" data-nav="/experience?apt=' + encodeURIComponent(code) + '" href="' + S.href("/experience?apt=" + encodeURIComponent(code)) + '">3D 물줄기 체험</a>' +
      '<a class="btn ghost" data-nav="/compare?a=' + encodeURIComponent(code) + '" href="' + S.href("/compare?a=" + encodeURIComponent(code)) + '">우리 집과 비교</a>' +
      '<a class="btn ghost" data-nav="/measure?apt=' + encodeURIComponent(code) + '" href="' + S.href("/measure?apt=" + encodeURIComponent(code)) + '">직접 측정</a>' +
      '<button class="btn ghost' + (fav ? " on" : "") + '" id="favBtn" type="button" aria-pressed="' + (fav ? "true" : "false") + '">' + (fav ? "♥ 관심 단지" : "♡ 관심 단지") + '</button>' +
      '</div>' +
      '<div class="apt-facts">' + facts.map(function (f) { return '<div><span>' + f[0] + '</span><b>' + S.esc(f[1]) + '</b></div>'; }).join("") + '</div>' +
      '</section>' +
      '<div class="q-grid">' + cardWater(a, code) + cardQuality(a, code) + cardFacility(a, code) + '</div>' +
      '<div class="apt-two">' +
      '<section class="card"><h3>공개된 단지 정보</h3><dl class="kv" style="margin-top:14px">' + kv.map(function (x) { return "<dt>" + S.esc(x[0]) + "</dt><dd>" + S.esc(x[1]) + "</dd>"; }).join("") + '</dl>' +
      '<p class="note" style="margin-top:14px">출처: K-apt 공동주택관리정보시스템 공개 조회(단지 기본정보). 수집 시점 기준이며 변경될 수 있습니다.</p></section>' +
      '<section class="card"><h3>아직 확인되지 않은 정보</h3><p class="note" style="margin-top:6px">아래 항목은 공개 데이터에 없어 화면에서 <b>미확인·미확보</b>로 표시합니다. 없는 값을 만들어 넣지 않습니다.</p>' +
      '<div class="unknown-list">' + unknown.map(function (u) { return '<span class="chip">' + S.esc(u) + ' ' + S.badge("check") + '</span>'; }).join("") + '</div>' +
      '<p class="note" style="margin-top:14px">직접 확인한 측정값은 이 브라우저에만 저장되며, 저장한 뒤에는 ' + S.badge("real", "실제 측정") + ' 배지로 표시됩니다.</p></section>' +
      '</div>' +
      '<div class="apt-links">' +
      '<a class="linkpill" data-nav="/quality?apt=' + encodeURIComponent(code) + '" href="' + S.href("/quality?apt=" + encodeURIComponent(code)) + '">수질 확인</a>' +
      '<a class="linkpill" data-nav="/facility?apt=' + encodeURIComponent(code) + '" href="' + S.href("/facility?apt=" + encodeURIComponent(code)) + '">시설 관리</a>' +
      '<a class="linkpill" data-nav="/analysis?apt=' + encodeURIComponent(code) + '" href="' + S.href("/analysis?apt=" + encodeURIComponent(code)) + '">AI 분석 보고서</a>' +
      '<a class="linkpill" data-nav="/experience/simultaneous?apt=' + encodeURIComponent(code) + '" href="' + S.href("/experience/simultaneous?apt=" + encodeURIComponent(code)) + '">동시 물 사용 체험</a>' +
      '<a class="linkpill" data-nav="/map?sido=' + encodeURIComponent(a[I.SIDO]) + '&sgg=' + encodeURIComponent(a[I.SGG]) + '" href="' + S.href("/map?sido=" + encodeURIComponent(a[I.SIDO]) + "&sgg=" + encodeURIComponent(a[I.SGG])) + '">지도에서 보기</a>' +
      '<a class="linkpill" data-nav="/sources" href="' + S.href("/sources") + '">데이터 출처</a>' +
      '</div>' +
      '</div>';
    var fb = S.$("#favBtn", view);
    fb.addEventListener("click", function () {
      var on = S.toggleFav(code);
      fb.classList.toggle("on", on); fb.textContent = on ? "♥ 관심 단지" : "♡ 관심 단지"; fb.setAttribute("aria-pressed", on ? "true" : "false");
      S.header(S.current.path);
      S.toast(on ? "관심 단지에 추가했습니다." : "관심 단지에서 뺐습니다.");
    });
    void r;
  }

  S.route("/apartment/:code", {
    name: "apartment", title: function (cur, p) { var a = S.apt(p.code); return a ? a[I.NAME] : "단지 정보"; },
    render: render, match: ["/apartment"]
  });
})();
