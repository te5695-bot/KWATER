/* Water Living Check — pages-simultaneous.js  (/experience/simultaneous — 동시 물 사용 체험) */
(function () {
  "use strict";
  var S = window.WLC_SITE, I = S.I;
  var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5 8 12l6.5 7"/></svg>';
  var FULL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  var CAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/></svg>';

  var FIX = [
    { k: "showerA", label: "안방 욕실 샤워기", short: "샤워 A", fixed: 0 },
    { k: "showerB", label: "공용 욕실 샤워기", short: "샤워 B", fixed: 0 },
    { k: "toilet", label: "변기(세정)", short: "변기", fixed: 6 },
    { k: "kitchen", label: "주방 수도꼭지", short: "주방", fixed: 6 },
    { k: "washer", label: "세탁기", short: "세탁기", fixed: 10 }
  ];
  var SCEN = [
    { t: "아무도 사용하지 않음", f: {} },
    { t: "샤워 1곳만", f: { showerA: 1 } },
    { t: "샤워 2곳 동시", f: { showerA: 1, showerB: 1 } },
    { t: "샤워 + 변기 + 주방", f: { showerA: 1, toilet: 1, kitchen: 1 } },
    { t: "세탁기 + 주방", f: { washer: 1, kitchen: 1 } },
    { t: "모두 동시 사용", f: { showerA: 1, showerB: 1, toilet: 1, kitchen: 1, washer: 1 } }
  ];
  /* 가상 조건(교육용): 공급수두 28 m(≈0.275 MPa), 고저차 6 m, 공통관 D 20 mm·L 20 m·ε 0.05 mm·국부손실 K 1.5
     샤워 유량은 q = 20.125·√P(MPa) 샤워기 모델, 변기 6·주방 6·세탁기 10 L/min은 가정값. */
  var SIM = { H0: 28, elev: 6, D: 20, L: 20, eps: 0.05, K: 1.5 };

  function solve(act) {
    var H = window.WLC_HYD;
    var fixed = 0, nSh = 0;
    FIX.forEach(function (f) { if (!act[f.k]) return; if (f.fixed) fixed += f.fixed; else nSh++; });
    var h = Math.max(0, SIM.H0 - SIM.elev), i;
    var qSh = 0, loss = 0, Q = 0, pMpa = 0;
    for (i = 0; i < 60; i++) {
      pMpa = H.mpaFromHead(h);
      qSh = H.SHOWER_K * Math.sqrt(Math.max(0, pMpa));
      Q = fixed + nSh * qSh;
      loss = Q > 0 ? H.pipeLoss({ Qlpm: Q, Dmm: SIM.D, Lm: SIM.L, epsMM: SIM.eps, K: SIM.K }).total : 0;
      var hn = Math.max(0, SIM.H0 - SIM.elev - loss);
      h = h + (hn - h) * 0.45;
    }
    pMpa = H.mpaFromHead(h); qSh = H.SHOWER_K * Math.sqrt(Math.max(0, pMpa)); Q = fixed + nSh * qSh;
    loss = Q > 0 ? H.pipeLoss({ Qlpm: Q, Dmm: SIM.D, Lm: SIM.L, epsMM: SIM.eps, K: SIM.K }).total : 0;
    return { flows: { showerA: act.showerA ? qSh : 0, showerB: act.showerB ? qSh : 0, toilet: act.toilet ? 6 : 0, kitchen: act.kitchen ? 6 : 0, washer: act.washer ? 10 : 0 }, qSh: qSh, Q: Q, loss: loss, pMpa: pMpa, nSh: nSh, fixed: fixed };
  }
  var ALONE = null;

  var alive = false, scene = null, raf = 0, rafM = 0;
  var act = { showerA: false, showerB: false, toilet: false, kitchen: false, washer: false };

  function render(view, ctx) {
    alive = true;
    var code = ctx.query.apt || S.state.cur || ""; var a = code ? S.apt(code) : null; if (!a) code = "";
    act = { showerA: false, showerB: false, toilet: false, kitchen: false, washer: false };
    if (!ALONE) ALONE = solve({ showerA: true });
    view.innerHTML = '<div class="imm" id="simRoot">' +
      '<canvas class="main3d" id="simCv" aria-label="아파트 내부 단면 3D 모델. 수도기구를 클릭해 동시에 켜고 끌 수 있습니다." tabindex="0"></canvas>' +
      '<div class="imm-top"><div class="row"><button class="round" id="simBack" type="button" aria-label="뒤로 가기">' + BACK + '</button><div class="imm-title">동시 물 사용 체험 ' + S.badge("virtual", "가상 체험") + '</div></div>' +
      '<div class="row"><button class="round cmp-full" id="simFull" type="button" aria-label="전체화면">' + FULL + '</button><button class="round" id="simCam" type="button" aria-label="카메라 초기화">' + CAM + '</button></div></div>' +
      '<div class="imm-hud" id="simHud"></div>' +
      '<div class="imm-marks" id="simMarks"></div>' +
      '<aside class="panel" id="simPanel" aria-label="동시 사용 조절 패널">' +
      '  <div class="pcard"><h3>시나리오</h3><div class="sim-scen" id="simScen"></div></div>' +
      '  <div class="pcard"><h3>수도기구 <small class="note">(클릭해 켜고 끄기)</small></h3><div class="sim-fix" id="simFix"></div></div>' +
      '  <div class="pcard"><h3>가상 계산 결과</h3><div class="metrics" id="simMet"></div><p class="note" style="margin-top:10px" id="simCalc"></p>' +
      '    <p class="note" style="margin-top:8px">' + S.badge("virtual", "가상 체험") + ' 공급수두 ' + SIM.H0 + ' m · 고저차 ' + SIM.elev + ' m · 공통관 ' + SIM.D + ' mm·' + SIM.L + ' m · 거칠기 ' + SIM.eps + ' mm 가정. <b>교육용 가정 시뮬레이션이며 실제 단지의 측정값이 아닙니다.</b></p></div>' +
      '  <div class="pcard"><div class="act-grid"><a class="btn pri wide" data-nav="/experience' + (code ? "?apt=" + encodeURIComponent(code) : "") + '" href="' + S.href("/experience" + (code ? "?apt=" + encodeURIComponent(code) : "")) + '">3D 물줄기 체험</a>' +
      '    <a class="btn ghost wide" data-nav="/measure' + (code ? "?apt=" + encodeURIComponent(code) : "") + '" href="' + S.href("/measure" + (code ? "?apt=" + encodeURIComponent(code) : "")) + '">직접 측정하기</a>' +
      (code ? '    <a class="btn ghost wide" data-nav="/apartment/' + encodeURIComponent(code) + '" href="' + S.href("/apartment/" + encodeURIComponent(code)) + '">' + S.esc(a[I.NAME]) + ' 정보</a>' : '    <a class="btn ghost wide" data-nav="/search" href="' + S.href("/search") + '">아파트 찾기</a>') + '</div></div>' +
      '</aside></div>';
    var $ = function (s) { return S.$(s, view); };
    var fixWrap = $("#simFix"), scenWrap = $("#simScen"), met = $("#simMet"), calc = $("#simCalc"), hud = $("#simHud"), marks = $("#simMarks");

    function paint() {
      var r = solve(act);
      if (scene) scene.setFlows(r.flows);
      /* 시나리오 활성 표시 */
      S.$$("button", scenWrap).forEach(function (b, i) {
        var sc = SCEN[i].f, on = Object.keys(sc).every(function (k) { return act[k]; }) && FIX.every(function (f) { return sc[f.k] || !act[f.k]; });
        b.classList.toggle("on", on);
      });
      /* 기구 목록 */
      fixWrap.innerHTML = FIX.map(function (f) {
        var on = !!act[f.k], q = r.flows[f.k] || 0;
        return '<button type="button" class="sim-fi' + (on ? " on" : "") + '" data-k="' + f.k + '" aria-pressed="' + on + '"><span class="dot"></span><b>' + f.label + '</b><span class="q">' + (on ? S.fmt(q, 1) + " L/min" : "꺼짐") + '</span></button>';
      }).join("");
      var pct = ALONE.qSh > 0 ? r.qSh / ALONE.qSh * 100 : 0;
      met.innerHTML = '<div class="metric"><span>전체 사용량</span><b>' + S.fmt(r.Q, 1) + ' <small>L/min</small></b></div>' +
        '<div class="metric"><span>샤워기 1곳 유량</span><b>' + (r.nSh ? S.fmt(r.qSh, 1) + ' <small>L/min</small>' : '—') + '</b></div>' +
        '<div class="metric"><span>샤워 단독 사용 대비</span><b>' + (r.nSh ? S.fmt(pct, 0) + ' <small>%</small>' : '—') + '</b></div>' +
        '<div class="metric"><span>말단 압력(가상)</span><b>' + S.fmt(r.pMpa, 3) + ' <small>MPa</small></b></div>';
      if (!r.nSh) calc.textContent = r.Q > 0 ? "샤워기를 켜면 다른 기구를 동시에 쓸 때 유량이 어떻게 달라지는지 비교할 수 있어요." : "수도기구를 하나 이상 켜 보세요.";
      else calc.innerHTML = "단독 사용 시 샤워 유량은 <b>" + S.fmt(ALONE.qSh, 1) + " L/min</b>. 지금 조건에서는 <b>" + S.fmt(r.qSh, 1) + " L/min</b>(" + S.fmt(pct, 0) + "%)이고, 관로 마찰손실은 <b>" + S.fmt(r.loss, 2) + " m</b>로 계산됩니다.";
      hud.innerHTML = '<span class="hudpill">전체 <b>' + S.fmt(r.Q, 1) + ' L/min</b></span><span class="hudpill">가상 말단 압력 <b>' + S.fmt(r.pMpa, 3) + ' MPa</b></span>' + (code && a ? '<span class="hudpill"><span>단지</span>' + S.esc(a[I.NAME]) + '</span>' : '');
    }
    scenWrap.innerHTML = SCEN.map(function (s, i) { return '<button type="button" data-i="' + i + '">' + s.t + '</button>'; }).join("");
    scenWrap.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button[data-i]"); if (!b) return;
      var sc = SCEN[+b.getAttribute("data-i")].f;
      FIX.forEach(function (f) { act[f.k] = !!sc[f.k]; });
      paint();
    });
    fixWrap.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".sim-fi"); if (!b) return;
      var k = b.getAttribute("data-k"); act[k] = !act[k]; paint();
    });
    marks.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".imm-mark"); if (!b) return;
      var k = b.getAttribute("data-k"); act[k] = !act[k]; paint();
    });
    $("#simCam").addEventListener("click", function () { if (scene) scene.resetCam(); });
    $("#simBack").addEventListener("click", function () { S.APP.back("/"); });
    $("#simFull").addEventListener("click", function () {
      if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
      setTimeout(function () { if (scene) scene.stage.resize(); }, 120);
    });

    paint();
    var MK = [["showerA", "샤워 A"], ["showerB", "샤워 B"], ["toilet", "변기"], ["kitchen", "주방"], ["washer", "세탁기"], ["pump", "펌프"]];
    setTimeout(function () {
      if (!alive) return;
      try { scene = window.WLC_SCENES.simultaneous($("#simCv", view), {}); }
      catch (e) {
        if (window.console) console.error(e);
        marks.innerHTML = '<div class="point-hint" style="bottom:auto;top:90px">이 브라우저에서는 3D(WebGL)를 표시할 수 없어요. 오른쪽 패널의 계산은 그대로 사용할 수 있습니다.</div>';
        return;
      }
      marks.innerHTML = MK.map(function (m) { return '<button type="button" class="imm-mark" data-k="' + m[0] + '" style="left:50%;top:50%">' + m[1] + '</button>'; }).join("");
      var btns = S.$$(".imm-mark", marks);
      function mtick() {
        if (!alive || !scene) return;
        rafM = requestAnimationFrame(mtick);
        btns.forEach(function (b) {
          var k = b.getAttribute("data-k"), pr = scene.project(k === "pump" ? "pump" : k);
          if (!pr) { b.style.display = "none"; return; }
          b.style.display = pr.vis ? "" : "none";
          b.style.left = pr.x.toFixed(1) + "px"; b.style.top = pr.y.toFixed(1) + "px";
          b.classList.toggle("on", !!act[k]);
        });
      }
      mtick();
      paint();
    }, 40);
    void raf;
  }

  S.route("/experience/simultaneous", {
    name: "simultaneous", title: "동시 물 사용 체험", immersive: true, render: render, match: [],
    unmount: function () { alive = false; if (rafM) cancelAnimationFrame(rafM); rafM = 0; if (scene) { try { scene.dispose(); } catch (e) {} scene = null; } }
  });
})();
