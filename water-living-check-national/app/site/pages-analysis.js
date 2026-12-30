/* Water Living Check — pages-analysis.js  (/analysis — AI 분석 보고서, 규칙 R1~R6) */
(function () {
  "use strict";
  var S = window.WLC_SITE, I = S.I;

  var SYM = [
    { k: "press", t: "높은 층에서 물줄기가 약해요" },
    { k: "sudden", t: "어느 날 갑자기 물이 안 나와요(단수)" },
    { k: "turbid", t: "물이 흐리거나 탁해요" },
    { k: "odor", t: "소독 냄새가 아니라 이상한 냄새가 나요" },
    { k: "rust", t: "녹물이 나와요" },
    { k: "filter", t: "정수기 필터가 변색됐어요" }
  ];
  /* 국내 사례 규칙 R1~R6 (docs/AI_추론_3D_시뮬레이션.md §3) */
  var RULES = [
    { id: "R1", caseId: "CASE01", sym: ["press"], title: "건물 내부 급수설비 및 관경 적정성 점검", then: "건물 내부 급수설비 및 관경 적정성 점검 권장",
      ifs: ["외부 공급압력 정상", "상층부에서 반복적인 급수 불편 발생", "직결급수 방식", "급수관 공급능력 부족을 뒷받침하는 자료 존재"],
      st: ["unknown", "user", "unknown", "unknown"] },
    { id: "R2", caseId: "CASE02", sym: ["sudden"], title: "공용 급수펌프·전원·공용설비 점검 우선", then: "공용 급수펌프와 전원 및 공용설비 점검 우선",
      ifs: ["동일 단지 다수 세대에서 급수 중단", "외부 공급 정상 여부 확인", "자체 가압설비 사용"],
      st: ["user", "unknown", "unknown"] },
    { id: "R3", caseId: "CASE03", sym: ["turbid"], title: "외부 관망 침전물 이동 가능성 검토", then: "외부 관망 침전물 이동 가능성 검토",
      ifs: ["아파트 내부 탁수 발생", "동일 공급계통 외부 탁도 상승", "인근 관련 공사 이력 존재"],
      st: ["user", "unknown", "unknown"] },
    { id: "R4", caseId: "CASE04", sym: ["odor"], title: "공통 공급시설 영향 가능성 우선 조사", then: "공통 공급시설 영향 가능성 우선 조사",
      ifs: ["여러 건물에서 동시다발적 냄새 민원 발생", "공급시설과 수도꼭지에서 동일 물질 검출", "공급계통 일치"],
      st: ["user", "unknown", "unknown"] },
    { id: "R5", caseId: "CASE05", sym: ["odor"], title: "건물 내부 배관 및 급수설비 영향 가능성 검토", then: "건물 내부 배관 및 급수설비 영향 가능성 검토",
      ifs: ["건물 유입부 검사 결과 정상", "건물 내부 동일 항목 이상 검출"],
      st: ["unknown", "unknown"] },
    { id: "R6", caseId: "CASE06", sym: ["filter"], title: "음용 안전성 판단 보류, 공식 수질검사 안내", then: "음용 안전성 판단 보류, 공식 수질검사 안내",
      ifs: ["필터 변색만 존재", "실제 사용 지점의 수질 이상이 확인되지 않음"],
      st: ["user", "unknown"] }
  ];
  var STTXT = { user: ["사용자 체감", "check"], unknown: ["아직 확인되지 않음", "check"], ok: ["확인됨", "official"], no: ["해당 없음", "virtual"] };

  function render(view, ctx) {
    var q = ctx.query;
    var code = q.apt || ""; var a = code ? S.apt(code) : null; if (!a) code = "";
    var syms = String(q.s || "").split(",").filter(function (k) { return SYM.some(function (x) { return x.k === k; }); });
    if (!syms.length && a) syms = [];
    var st = { syms: syms };

    view.innerHTML = '<div class="wrap page-enter">' +
      '<div class="page-head"><div class="eyebrow">AI 분석 보고서</div><div class="row" style="margin-bottom:8px">' + S.badge("infer", "근거 기반 추론") + S.badge("official", "공식 기록 확인") + S.badge("check", "추가 확인 필요") + '</div>' +
      '<h1>체감 현상을 <b>확인된 사실</b>과 <b>가능성</b>으로 나눠 정리해 드려요</h1><p class="sub">AI가 단정하지 않습니다. 공개데이터로 확인된 사실, 직접 고른 체감 현상, 국내 민원 사례에서 만든 규칙 R1~R6에 비춰 본 원인 후보, 그리고 관리사무소에 물어볼 질문과 현장 체크리스트를 순서대로 보여 드립니다.</p></div>' +
      '<div id="anApt"></div><div class="report" id="anBody"></div></div>';

    var aptW = S.$("#anApt", view), body = S.$("#anBody", view);

    function aptPicker() {
      if (a) return '<div class="row" style="margin-bottom:6px"><span class="chip on">' + S.esc(a[I.NAME]) + '</span><span class="note">' + S.esc(S.region(a)) + '</span><span class="grow"></span><a class="btn ghost sm" data-nav="/analysis" href="' + S.href("/analysis") + '">다른 단지 선택</a></div>';
      return '<div class="card" style="margin-top:8px"><h3>어느 단지의 이야기인가요?</h3><p class="note" style="margin-top:6px">단지를 선택하면 공개데이터(기본정보·급수시설 기록·지역 정수장 수질)를 보고서에 반영합니다. 단지를 선택하지 않고 체감 현상만 볼 수도 있어요.</p><div class="dd" style="margin-top:10px"><input class="input" id="anQ" type="search" autocomplete="off" placeholder="아파트 이름이나 지역으로 검색" aria-label="아파트 검색"><div class="dd-list" id="anDd" hidden></div></div></div>';
    }
    function bindPicker() {
      var inp = S.$("#anQ", aptW); if (!inp) return;
      var dd = S.$("#anDd", aptW);
      var run = S.debounce(function () {
        var v = inp.value.trim(); if (!v) { dd.hidden = true; return; }
        var r = S.searchApts(v, { limit: 6 }); dd.hidden = false;
        dd.innerHTML = r.items.length ? r.items.map(function (x) { return '<button type="button" data-code="' + S.esc(x[I.CODE]) + '"><b>' + S.esc(x[I.NAME]) + '</b><small>' + S.esc(S.region(x)) + '</small></button>'; }).join("") : '<div class="note" style="padding:10px 12px">검색 결과가 없습니다.</div>';
      }, 140);
      inp.addEventListener("input", run);
      dd.addEventListener("mousedown", function (e) { e.preventDefault(); });
      dd.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("button[data-code]"); if (b) S.nav("/analysis?apt=" + encodeURIComponent(b.getAttribute("data-code")) + (st.syms.length ? "&s=" + st.syms.join(",") : "")); });
    }

    function matchedRules() {
      var out = [];
      RULES.forEach(function (r) { var hit = r.sym.some(function (k) { return st.syms.indexOf(k) >= 0; }); if (hit) out.push(r); });
      return out;
    }
    function timeStr() { var d = new Date(); return d.getFullYear() + ". " + (d.getMonth() + 1) + ". " + d.getDate() + "."; }

    function buildReport() {
      var av = a ? S.sidoAvg(a[I.SIDO]) : null;
      var meas = code ? S.measMedian(code) : null;
      var rec = code ? S.records(code) : null;
      var rules = matchedRules();

      /* 1. 확인된 사실 */
      var facts = [];
      if (a) {
        facts.push('<li>' + S.badge("official") + ' <b>' + S.esc(a[I.NAME]) + '</b> · ' + S.esc(S.region(a)) + ' · 사용승인 ' + S.esc(S.useYear(a) || "미확인") + (S.age(a) !== null ? " (약 " + S.age(a) + "년)" : "") + ' · ' + (a[I.HH] ? S.fmtNum(a[I.HH]) + "세대" : "세대수 미확인") + '</li>');
        facts.push('<li>' + S.badge("official") + ' K-apt 공개 급수시설 기록(계약·입찰) <b>' + (rec && rec.n ? rec.n + "건" : "0건") + '</b>' + (rec && rec.last ? " · 마지막 " + S.fmtDate(rec.last) : "") + ' — 기록이 없다고 관리하지 않았다는 뜻은 아닙니다.</li>');
        if (av) facts.push('<li>' + S.badge("region") + ' ' + S.esc(a[I.SIDO]) + ' 정수장 평균(2025년 법정검사): 탁도 <b>' + S.fmt(av.tb, 2) + ' NTU</b> · pH <b>' + S.fmt(av.ph, 2) + '</b> · 잔류염소 <b>' + S.fmt(av.cl, 2) + ' mg/L</b> — 정수장 기준이며 이 단지 수도꼭지 수질이 아닙니다.</li>');
        else facts.push('<li>' + S.badge("check") + ' ' + S.esc(a[I.SIDO]) + ' 정수장 수질 데이터가 없습니다(미확보).</li>');
      }
      if (meas) facts.push('<li>' + S.badge("real") + ' 내가 측정한 ' + S.esc(meas.rec.place || "수도꼭지") + ' 유량 중앙값 <b>' + S.fmt(meas.median, 1) + ' L/min</b> (' + meas.runs.length + '회 기록, 이 브라우저에만 저장).</li>');
      if (!facts.length) facts.push('<li class="muted">단지를 선택하지 않아 공개데이터로 확인된 사실이 없습니다. 오른쪽에서 단지를 선택해 보세요.</li>');

      /* 2. 체감 현상 */
      var symHtml = st.syms.length ? '<ul class="ul">' + st.syms.map(function (k) { var s = SYM.filter(function (x) { return x.k === k; })[0]; return '<li>' + S.badge("check", "사용자 체감") + ' ' + S.esc(s.t) + '</li>'; }).join("") + '</ul>' : '<p class="note">아직 고른 체감 현상이 없습니다. 오른쪽 <b>체감 현상 선택</b>에서 해당하는 것을 모두 골라 주세요. (여러 개 선택 가능)</p>';

      /* 3. 원인 후보 */
      var cand = "";
      if (!st.syms.length) cand = '<p class="note">체감 현상을 하나 이상 고르면 국내 사례 규칙(R1~R6)에 비춰 원인 후보를 정리해 드립니다.</p>';
      else if (!rules.length) cand = '<p class="note">선택한 현상과 직접 연결되는 규칙이 아직 없습니다. <b>' + S.esc(st.syms.map(function (k) { return SYM.filter(function (x) { return x.k === k; })[0].t; }).join(", ")) + '</b>은(는) 아래 <b>추가 확인</b>과 <b>현장 확인</b>을 먼저 진행해 주세요. 녹물은 배관 부식·내부 급수설비 점검, 공식 수질검사 확인이 우선입니다.</p>';
      else {
        cand = '<p class="note">아래 후보는 <b>가능성</b>이며 확정이 아닙니다. 사용자 체감 외의 조건은 아직 확인되지 않아 ' + S.badge("check") + ' 로 표시했습니다.</p>' + rules.map(function (r) {
          var cs = r.ifs.map(function (t, i) { var stt = STTXT[r.st[i]]; return '<li>' + S.badge(stt[1], stt[0]) + " " + S.esc(t) + '</li>'; }).join("");
          var c = window.WLC_DATA.caseById(r.caseId);
          return '<div class="cand"><div class="row" style="margin-bottom:6px"><span class="cand-id">' + r.id + '</span>' + S.badge("infer", "근거 기반 추론") + '<span class="note">참고 국내 사례 ' + r.caseId + (c ? " · " + S.esc(c.title) : "") + '</span></div>' +
            '<b>' + S.esc(r.title) + '</b><p class="note" style="margin:4px 0 8px">규칙: ' + r.ifs.map(function (t) { return S.esc(t); }).join(" + ") + " → " + S.esc(r.then) + '</p><ul class="ul cand-if">' + cs + '</ul></div>';
        }).join("");
      }

      /* 4. 국내 사례·근거 */
      var cases = (rules.length ? rules : []).map(function (r) { return window.WLC_DATA.caseById(r.caseId); }).filter(Boolean);
      if (!cases.length) cases = S.cases().slice(0, 2);
      var caseHtml = cases.map(function (c) {
        return '<div class="casebox"><div class="row" style="margin-bottom:4px"><b>' + S.esc(c.title) + '</b>' + S.badge("official", "국내 사례") + '</div>' +
          '<p class="note">' + S.esc(c.category || "") + ' · ' + S.esc(c.region || "") + ' · ' + S.esc(c.period || "") + '</p>' +
          '<p class="note" style="margin-top:6px"><b>관측:</b> ' + S.esc((c.observed || [])[0] || "") + '</p>' +
          '<p class="note" style="margin-top:4px"><b>조사 결과 요약:</b> ' + S.esc((c.investigation || []).slice(-1)[0] || "") + '</p>' +
          '<p class="note" style="margin-top:4px">출처: ' + S.esc((c.source && c.source.org) || "") + ' · ' + S.esc((c.source && c.source.doc) || "") + '</p></div>';
      }).join("");
      caseHtml += '<p class="note" style="margin-top:8px">사례는 규칙 개발에 사용한 <b>참고 사례</b>이며, 독립 검증 사례는 0건(검증 지표 미산출)입니다. <a data-nav="/sources" href="' + S.href("/sources") + '" style="color:var(--blue);font-weight:700">출처 보기</a></p>';

      /* 5. 추가 확인 */
      var add = ["단지 최고층과 급수방식(직수·저수조·부스터펌프) — 공개데이터 없음", "이 세대의 실측 수압·유량 — 직접 측정으로 확인", "세대 수도꼭지 수질검사(탁도·철·망간·잔류염소·세균) — 공개데이터 없음", "최근 저수조 청소·수질검사 성적서 — 관리사무소 요청 필요"];
      if (rules.length) rules.forEach(function (r) { r.ifs.forEach(function (t, i) { if (r.st[i] === "unknown") add.push(r.id + " 조건 · " + t); }); });
      if (st.syms.indexOf("rust") >= 0) add.push("녹물: 어느 수도꼭지(냉수/온수)에서, 언제부터 나오는지 기록하고 밸브·배관 점검 이력 확인");
      add = add.filter(function (x, i, arr) { return arr.indexOf(x) === i; });
      var addHtml = '<ul class="ul">' + add.map(function (t) { return '<li>' + S.badge("check") + " " + S.esc(t) + '</li>'; }).join("") + '</ul>';

      /* 6. 관리사무소 질문 */
      var qs = ["이 단지의 급수방식(직수·저수조·부스터펌프)과 최고층은 어떻게 되나요?", "최근 저수조 청소와 수질검사 결과(성적서)를 받아볼 수 있을까요?", "최근 급수펌프·감압밸브 교체나 고장 이력이 있나요?", "세대별 수압 저하·녹물·탁수 민원이 최근에 있었나요?", "올해 급수배관 교체·세척 공사 계획이 있나요?"];
      if (st.syms.indexOf("press") >= 0) qs.push("고층 세대만 물줄기가 약한지, 전 층이 같은지 확인된 내용이 있나요?");
      if (st.syms.indexOf("sudden") >= 0) qs.push("단수 발생 시점과 원인(외부 공급·펌프·정전 등)이 공지된 내용이 있나요?");
      if (st.syms.indexOf("turbid") >= 0) qs.push("최근 단지 주변 관로 공사나 단수 후 탁수 안내가 있었나요?");
      if (st.syms.indexOf("odor") >= 0) qs.push("같은 증상이 다른 세대에서도 있었는지, 공용 저수조 점검 결과가 있나요?");
      if (st.syms.indexOf("filter") >= 0) qs.push("최근 수질검사 성적서와 필터 변색 관련 점검 기록을 받아볼 수 있을까요?");
      var qHtml = '<ol class="qlist">' + qs.map(function (t) { return "<li>" + S.esc(t) + "</li>"; }).join("") + '</ol><p class="note" style="margin-top:8px">통화·방문 전에 이 목록을 그대로 보여 드려도 좋습니다. 관리사무소는 단지 사정을 가장 잘 아는 1차 확인 창구입니다.</p>';

      /* 7. 현장 확인 */
      var chk = ["욕실·주방 등 여러 수도꼭지에서 같은 증상인지 확인", "수도 계량기 직후(공용 측)와 세대 내부 수도꼭지를 비교", "이웃 세대(위·아래층)에도 같은 증상이 있는지 확인", "물을 1~2분 흘려보낸 뒤 변화가 있는지 확인 (녹물·탁수)", "저수조·펌프실 점검 일지와 최근 공사 공지 확인", "냄새·색·침전물이 있으면 사진과 시간을 기록"];
      var cHtml = '<ul class="chk">' + chk.map(function (t) { return '<li><label><input type="checkbox"> <span>' + S.esc(t) + "</span></label></li>"; }).join("") + '</ul>';

      var secs = [
        ["정말 확인된 사실", '<ul class="ul">' + facts.join("") + '</ul>'],
        ["체감 현상", symHtml],
        ["원인 후보", cand],
        ["국내 사례·근거", caseHtml],
        ["추가로 확인할 것", addHtml],
        ["관리사무소에 물어볼 질문", qHtml],
        ["현장에서 직접 확인", cHtml]
      ];
      var main = secs.map(function (s, i) {
        return '<section class="rsec" id="s' + (i + 1) + '"><h2><span class="rn">' + (i + 1) + '</span>' + s[0] + '</h2>' + s[1] + '</section>';
      }).join("");

      var verdict = '<div class="verdict"><small>한 줄 요약</small><h2>' + (rules.length ? "가능성 " + rules.length + "가지 · 확정 아님" : (st.syms.length ? "추가 확인이 필요한 상태" : "체감 현상을 골라 주세요")) + '</h2><p>' +
        (rules.length ? "체감 현상과 관련된 국내 사례 규칙 " + rules.map(function (r) { return r.id; }).join(", ") + "을(를) 참고했습니다. 나머지 조건은 현장 확인과 관리사무소 문의로 채워 주세요." : "확인되지 않은 조건을 만들어 결론을 내리지 않습니다. 측정과 현장 확인으로 사실을 채우면 후보가 좁혀집니다.") + '</p></div>' +
        '<div class="rsec"><h2><span class="rn">!</span>이 보고서의 한계</h2><p class="note">연식만으로 녹물·수압 저하를 확정하지 않으며, 층수만으로 수압 부족을 확정하지 않습니다. 지역 수질을 세대 수질로 표시하지 않습니다. 근거 없는 종합점수·안전등급은 제공하지 않습니다.</p></div>';

      var side = '<div class="report-side">' +
        '<div class="pcard"><h3>체감 현상 선택</h3><p class="note" style="margin-bottom:8px">해당하는 것을 모두 골라 주세요. 고르는 즉시 보고서가 바뀝니다.</p><div class="cond" id="anCond">' +
        SYM.map(function (s) { var on = st.syms.indexOf(s.k) >= 0; return '<div class="crow"><span>' + S.esc(s.t) + '</span><span class="cval"><button type="button" data-k="' + s.k + '" data-on="1" class="' + (on ? "on yes" : "") + '" aria-pressed="' + on + '">예</button><button type="button" data-k="' + s.k + '" data-on="0" class="' + (!on ? "on no" : "") + '" aria-pressed="' + (!on) + '">아니오</button></span></div>'; }).join("") +
        '</div><button type="button" class="btn ghost sm" id="anClear" style="margin-top:12px"' + (st.syms.length ? "" : " disabled") + '>모두 지우기</button></div>' +
        '<div class="pcard"><h3>바로 해보기</h3><div class="act-grid">' +
        '<a class="btn pri wide" data-nav="' + (code ? "/experience?apt=" + encodeURIComponent(code) : "/experience") + '" href="' + S.href(code ? "/experience?apt=" + encodeURIComponent(code) : "/experience") + '">3D로 원인 보기</a>' +
        '<button type="button" class="btn ghost wide" id="anGo6">관리사무소 질문 확인</button>' +
        '<button type="button" class="btn ghost wide" id="anGo7">현장 체크리스트</button>' +
        '<a class="btn ghost wide" data-nav="/measure' + (code ? "?apt=" + encodeURIComponent(code) : "") + '" href="' + S.href("/measure" + (code ? "?apt=" + encodeURIComponent(code) : "")) + '">직접 측정하기</a>' +
        (code ? '<a class="btn ghost wide" data-nav="/facility?apt=' + encodeURIComponent(code) + '" href="' + S.href("/facility?apt=" + encodeURIComponent(code)) + '">시설 관리 기록</a>' : "") +
        '</div></div>' +
        '<div class="pcard"><h3>이 보고서의 자료</h3><p class="note">작성 시각 ' + timeStr() + ' · 공개데이터 기준(수집 시점) · 규칙 R1~R6 및 국내 사례 6건 · 독립 검증 0건(미산출)</p></div>' +
        '</div>';

      body.innerHTML = '<div class="report-main">' + verdict + main + '</div>' + side;
      var cond = S.$("#anCond", body);
      cond.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest("button[data-k]"); if (!b) return;
        var k = b.getAttribute("data-k"), on = b.getAttribute("data-on") === "1";
        var i = st.syms.indexOf(k);
        if (on && i < 0) st.syms.push(k); else if (!on && i >= 0) st.syms.splice(i, 1);
        updateUrl();
        buildReport();
      });
      S.$("#anClear", body).addEventListener("click", function () { st.syms = []; updateUrl(); buildReport(); });
      var g6 = S.$("#anGo6", body); if (g6) g6.addEventListener("click", function () { scrollSec("s6"); });
      var g7 = S.$("#anGo7", body); if (g7) g7.addEventListener("click", function () { scrollSec("s7"); });
    }
    function scrollSec(id) {
      var el = S.$("#" + id, body); if (!el) return;
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 96, behavior: S.motion() ? "smooth" : "auto" });
      el.classList.add("flash"); setTimeout(function () { el.classList.remove("flash"); }, 1200);
    }
    function updateUrl() {
      try { history.replaceState(history.state, "", S.href("/analysis" + S.qs({ apt: code, s: st.syms.join(",") }))); } catch (e) {}
    }

    aptW.innerHTML = aptPicker(); bindPicker(); buildReport();
  }

  S.route("/analysis", { name: "analysis", title: "AI 분석 보고서", render: render, match: ["/analysis"] });
})();
