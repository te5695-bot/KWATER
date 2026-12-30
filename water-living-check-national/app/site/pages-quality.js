/* Water Living Check — pages-quality.js  (/quality — 수질 확인) */
(function () {
  "use strict";
  var S = window.WLC_SITE, I = S.I;
  var alive = false, scene = null;

  var ITEMS = [
    { key: "tb", name: "탁도", std: "tb", unit: "NTU", mean: "물이 흐린 정도", why: "정수 처리와 관로 상태를 간접적으로 보여 주는 기본 항목입니다." },
    { key: "fe", name: "철", std: "fe", unit: "mg/L", mean: "녹슨 물 등에 영향을 주는 금속", why: "배관 부식이나 침전물이 물에 섞였을 때 올라갈 수 있는 항목입니다." },
    { key: "mn", name: "망간", std: null, unit: "mg/L", mean: "물 색과 냄새에 영향을 줄 수 있는 금속", why: "이 서비스의 공공데이터에는 망간 항목이 포함되어 있지 않아 결과를 보여 드리지 않습니다." },
    { key: "cl", name: "잔류염소", std: "cl", unit: "mg/L", mean: "남아 있는 소독 성분", why: "수돗물의 소독 상태를 확인하는 항목입니다. 수도꼭지까지 남아 있는 양은 건물 내부 조건에 따라 달라질 수 있습니다." },
    { key: "gb", name: "일반세균", std: "gb", unit: "CFU/mL", mean: "일반 세균 수", why: "배관이나 저수조 등의 위생 상태를 점검하는 미생물 항목입니다." },
    { key: "tc", name: "총대장균군", std: "tc", unit: "", mean: "오염 여부를 알려 주는 세균", why: "대장균군이 검출되면 오염 가능성을 뜻하므로 '불검출'이 기준입니다." },
    { key: "ph", name: "pH", std: "ph", unit: "", mean: "산성·알칼리성 정도", why: "물의 산성·알칼리성 정도로, 배관 부식과 맛에 영향을 줄 수 있습니다." }
  ];

  var STDMAP = null;
  function stdObj(key) {
    if (!STDMAP) { STDMAP = {}; ((window.WLC_WQ && window.WLC_WQ.standards) || []).forEach(function (s) { if (s && s.key) STDMAP[s.key] = s; }); }
    return STDMAP[key] || null;
  }
  function stdText(key) {
    var st = stdObj(key);
    if (!st) return null;
    return { criterion: st.criterion, legality: st.legality, max: st.max, min: st.min, type: st.type };
  }
  function fmtVal(key, v, unit) {
    if (v === null || v === undefined) return "미확보";
    if (key === "ph") return S.fmt(v, 2);
    if (key === "tb") return S.fmt(v, 2) + " " + unit;
    if (key === "fe") return S.fmt(v, 3) + " " + unit;
    if (key === "cl") return S.fmt(v, 2) + " " + unit;
    if (key === "gb") return S.fmt(v, 1) + " " + unit;
    return S.fmt(v, 2) + (unit ? " " + unit : "");
  }
  function judge(key, v) {
    var st = stdText(key);
    if (!st) return { ok: null, text: "기준·결과 미확보" };
    if (v === null || v === undefined) return { ok: null, text: "결과 미확보" };
    if (st.type === "max") return { ok: v <= st.max, text: v <= st.max ? "기준 충족" : "기준 초과" };
    if (st.type === "range") return { ok: v >= st.min && v <= st.max, text: (v >= st.min && v <= st.max) ? "기준 충족" : "기준 벗어남" };
    return { ok: null, text: "—" };
  }

  function render(view, ctx) {
    alive = true; scene = null;
    var WQ = window.WLC_WQ || { meta: {}, standards: [], plants: {}, stats: {} };
    var cov = (window.WLC_META && window.WLC_META.coverage && window.WLC_META.coverage.waterQuality) || { bySido: {} };
    var bySido = cov.bySido || {};
    var sidoKeys = Object.keys(bySido);
    var code = ctx.query.apt || ""; var a = code ? S.apt(code) : null; if (!a) code = "";
    var sido = ctx.query.sido || (a ? a[I.SIDO] : "") || (S.state.cur && S.apt(S.state.cur) ? S.apt(S.state.cur)[I.SIDO] : "") || sidoKeys[0] || "";
    var sel = ITEMS.some(function (it) { return it.key === ctx.query.item; }) ? ctx.query.item : "tb";

    function dataOf(sd) {
      var b = bySido[sd]; if (!b || !b.avg) return null;
      var av = b.avg;
      return { sido: sd, plants: b.plants, checks: b.checks, vals: { ph: av.ph, tb: av.tb, cl: av.cl, fe: av.fe, gb: av.gb } };
    }
    var D = dataOf(sido);

    view.innerHTML = '<div class="wrap page-enter">' +
      '<div class="page-head"><div class="eyebrow">수질 확인</div><div class="row" style="margin-bottom:8px">' + S.badge("region", "지역 참고자료") + S.badge("official", "공식 기록 확인") + S.badge("check", "추가 확인 필요") + '</div>' +
      '<h1>우리 동네 수돗물은 어떤 수질일까요?</h1><p class="sub">정수장 법정수질검사 결과(공식 기록)를 먼저 보여 드리고, 정수장 → 지역 수도꼭지 → 아파트 저수조 → 개별 세대 중 <b>어디까지 확인된 자료인지</b> 구분합니다.</p></div>' +
      '<div class="filters" style="margin-top:4px"><label class="fld" style="flex-direction:row;align-items:center;gap:8px">지역(시·도) <select class="input" id="qSido" style="width:auto;min-width:220px">' +
      '<option value="">시·도 선택</option>' + sidoKeys.map(function (k) { return '<option value="' + S.esc(k) + '"' + (k === sido ? " selected" : "") + '>' + S.esc(k) + ' · 정수장 ' + bySido[k].plants + '곳</option>'; }).join("") + '</select></label>' +
      (code && a ? '<a class="chip on" data-nav="/apartment/' + encodeURIComponent(code) + '" href="' + S.href("/apartment/" + encodeURIComponent(code)) + '">' + S.esc(a[I.NAME]) + ' · ' + S.esc(S.region(a)) + '</a>' : "") +
      '<a class="chip" data-nav="/sources" href="' + S.href("/sources") + '">출처 보기</a></div>' +
      '<div class="q-grid2">' +
      '  <div><div class="q-canvas"><canvas id="qCv" aria-label="수도꼭지와 유리컵, 배관 단면, 저수조를 표현한 3D 수질 시각화"></canvas><div class="q-note">수질 수치와 무관한 교육용 시각화 · 물 색을 임의로 바꾸지 않습니다</div></div>' +
      '  <div class="q-src" id="qSrc"></div></div>' +
      '  <div><div class="q-items" id="qItems" role="tablist" aria-label="수질 항목"></div><div class="q-detail card" id="qDetail" style="margin-top:12px"></div></div>' +
      '</div>' +
      '<div class="card" style="margin-top:22px"><h3>왜 이 단지의 수질이라고 말할 수 없나요?</h3>' +
      '<p class="note" style="margin-top:8px">한국수자원공사 법정수질검사결과는 <b>정수장에서 처리된 물</b>을 검사한 결과입니다. 아파트 저수조, 건물 내부 배관, 세대 수도꼭지를 거치면서 수질은 달라질 수 있습니다. 이 서비스는 단지·세대의 수도꼭지 수질검사 결과를 가지고 있지 않으므로, 확인되지 않은 항목은 <b>미확보</b>로 표시하고 <b>추가 확인 필요</b> 배지를 붙입니다.</p>' +
      '<div class="row" style="margin-top:14px"><a class="btn pri sm" data-nav="/measure' + (code ? "?apt=" + encodeURIComponent(code) : "") + '" href="' + S.href("/measure" + (code ? "?apt=" + encodeURIComponent(code) : "")) + '">내 수도꼭지 유량 직접 측정</a><a class="btn ghost sm" data-nav="/analysis' + (code ? "?apt=" + encodeURIComponent(code) : "") + '" href="' + S.href("/analysis" + (code ? "?apt=" + encodeURIComponent(code) : "")) + '">AI 분석 보고서</a>' +
      '<a class="btn ghost sm" data-nav="/facility' + (code ? "?apt=" + encodeURIComponent(code) : "") + '" href="' + S.href("/facility" + (code ? "?apt=" + encodeURIComponent(code) : "")) + '">저수조·배관 관리 기록</a></div></div>' +
      '</div>';

    var $ = function (s) { return S.$(s, view); };
    function resultFor(it) {
      if (it.key === "mn") return { v: null, txt: "미확보", st: null, ok: null, judge: "기준·결과 미확보", extra: "공공데이터에 망간 항목이 없습니다." };
      var st = stdText(it.std);
      if (it.key === "tc") {
        var s2 = WQ.stats && WQ.stats.byItem && WQ.stats.byItem.tc;
        return { v: null, txt: "시도별 미확보", st: st, ok: null, judge: "시도 평균 미확보", extra: "전국 정수장 법정검사 " + (s2 ? s2.pass + s2.fail + s2.missing : 0) + "건 모두 기준 충족(불검출)" };
      }
      var v = D ? D.vals[it.key] : null;
      var j = judge(it.std, v);
      return { v: v, txt: D ? fmtVal(it.key, v, it.unit) : "미확보", st: st, ok: j.ok, judge: j.text, extra: D ? "" : "선택한 시·도의 정수장 평균 데이터가 없습니다." };
    }
    function paintItems() {
      var r = resultFor(ITEMS[0]);
      void r;
      $("#qItems").innerHTML = ITEMS.map(function (it) {
        var r = resultFor(it);
        var badge = r.ok === true ? S.badge("official", "기준 충족") : r.ok === false ? S.badge("check", "기준 초과") : S.badge("check", "미확보");
        return '<button type="button" class="q-item' + (it.key === sel ? " on" : "") + '" data-k="' + it.key + '" role="tab" aria-selected="' + (it.key === sel) + '"><span><b>' + it.name + '</b><small>' + it.mean + '</small></span><span class="val">' + r.txt + '<small style="display:block">' + badge + '</small></span></button>';
      }).join("");
      paintDetail();
      paintSrc();
      if (scene) scene.highlight(sel);
    }
    function paintDetail() {
      var it = ITEMS.filter(function (x) { return x.key === sel; })[0] || ITEMS[0];
      var r = resultFor(it);
      var what = D ? (D.sido + " 정수장 " + D.plants + "곳 · " + D.checks + "건 평균") : "시·도 데이터 미확보";
      $("#qDetail").innerHTML = '<h3 style="font-size:21px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">' + it.name + ' <span class="q-mean">' + it.mean + '</span></h3>' +
        '<dl class="kv" style="margin-top:12px">' +
        '<dt>결과</dt><dd>' + r.txt + '</dd>' +
        '<dt>기준</dt><dd>' + (r.st ? S.esc(r.st.criterion) : "기준 항목 없음(미확보)") + '</dd>' +
        '<dt>판정</dt><dd>' + (r.ok === true ? S.badge("official", "기준 충족") : r.ok === false ? S.badge("check", "기준 초과") : S.badge("check", "결과 미확보")) + '</dd>' +
        '<dt>검사 시기</dt><dd>2025년 1~12월 (월별)</dd>' +
        '<dt>검사 지점</dt><dd>정수장 (가정 수도꼭지 아님)</dd>' +
        '<dt>기준 근거</dt><dd>' + (r.st ? S.esc(r.st.legality) : "-") + '</dd>' +
        '<dt>출처</dt><dd>한국수자원공사 법정수질검사결과(먹는물·정수장)</dd>' +
        '<dt>자료 범위</dt><dd>' + S.esc(what) + '</dd>' +
        '</dl>' +
        '<p class="note" style="margin-top:12px"><b>의미</b> · ' + it.why + '</p>' +
        (r.extra ? '<p class="note" style="margin-top:8px">' + S.esc(r.extra) + '</p>' : "") +
        '<p class="note" style="margin-top:8px"><b>추가 확인</b> · 이 단지 세대 수도꼭지의 ' + it.name + ' 결과는 공개정보에서 확인되지 않았습니다. 필요하면 관리사무소에 최근 수질검사 성적서를 요청하고, 냄새·색·침전물 등 눈에 보이는 이상이 있을 때는 직접 확인·공식 검사를 안내받으세요.</p>';
    }
    function paintSrc() {
      var s2 = WQ.stats && WQ.stats.byItem && WQ.stats.byItem.tc;
      var cards = [
        { t: "정수장 (공식 기록)", v: D ? D.sido + " " + D.plants + "곳 · " + D.checks + "건" : "미확보", e: "2025년 법정수질검사 평균", on: true, b: S.badge("official", "공식 기록 확인") },
        { t: "지역 수도꼭지", v: "미확보", e: "지역별 수도꼭지 수질검사 자료 없음", on: false, b: S.badge("check", "추가 확인 필요") },
        { t: "아파트 저수조", v: "미확보", e: "단지 저수조 수질검사 자료 없음", on: false, b: S.badge("check", "추가 확인 필요") },
        { t: "개별 세대 수도꼭지", v: "미확보", e: "세대 수질검사 자료 없음 · 직접 확인 필요", on: false, b: S.badge("check", "추가 확인 필요") }
      ];
      $("#qSrc").innerHTML = cards.map(function (c) {
        return '<div class="' + (c.on ? "on" : "") + '"><span>' + c.t + '</span><b>' + S.esc(c.v) + '</b><em>' + S.esc(c.e) + '</em><div style="margin-top:6px">' + c.b + '</div></div>';
      }).join("");
      void s2;
    }

    $("#qSido").addEventListener("change", function () {
      var v = this.value || sidoKeys[0] || "";
      S.nav("/quality" + S.qs({ sido: v, apt: code, item: sel }), { replace: true });
    });
    $("#qItems").addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".q-item"); if (!b) return;
      sel = b.getAttribute("data-k");
      S.$$(".q-item", view).forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", x === b ? "true" : "false"); });
      paintDetail();
      if (scene) scene.highlight(sel);
    });
    paintItems();

    setTimeout(function () {
      if (!alive) return;
      try { scene = window.WLC_SCENES.quality($("#qCv", view), {}); scene.highlight(sel); }
      catch (e) { if (window.console) console.error(e); }
    }, 40);
  }

  S.route("/quality", { name: "quality", title: "수질 확인", render: render, match: ["/quality"], unmount: function () { alive = false; if (scene) { try { scene.dispose(); } catch (e) {} scene = null; } } });
})();
