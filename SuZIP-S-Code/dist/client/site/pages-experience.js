/* Water Living Check — pages-experience.js  (/experience — 3D 물줄기 체험) */
(function () {
  "use strict";
  var S = window.WLC_SITE, I = S.I;
  var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5 8 12l6.5 7"/></svg>';
  var FULL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  var CAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/></svg>';
  var scene = null, alive = false;

  function metrics(flow) {
    var H = window.WLC_HYD;
    var f2 = flow > 0 ? S.fmtSec(H.fillTime(2, flow)) : "—";
    var f10 = flow > 0 ? S.fmtSec(H.fillTime(10, flow)) : "—";
    var use10 = f10, u10 = flow > 0 ? S.fmt(flow * 10, 0) + " L" : "—";
    return '<div class="metric"><span>2L 물병</span><b>' + f2 + '</b></div><div class="metric"><span>10L 물통</span><b>' + f10 + '</b></div><div class="metric"><span>10분 사용량</span><b>' + u10 + '</b></div><div class="metric"><span>1분 유량</span><b>' + S.fmt(flow, 1) + ' <small>L/min</small></b></div>';
  }

  function render(view, ctx) {
    alive = true;
    var q = ctx.query;
    var code = q.apt || S.state.cur || "";
    var a = code ? S.apt(code) : null;
    if (!a) { code = ""; }
    var flow = Math.max(1, Math.min(14, +(q.flow || 8)));
    var measured = code ? S.measMedian(code) : null;
    if (q.flow === undefined && measured) flow = Math.max(1, Math.min(14, Math.round(measured.median * 10) / 10));

    view.innerHTML = '<div class="imm" id="expRoot">' +
      '<canvas class="main3d" id="expCv" aria-label="욕실 샤워기 3D 체험. 드래그로 회전, 스크롤로 확대할 수 있습니다." tabindex="0"></canvas>' +
      '<div class="imm-top"><div class="row"><button class="round" id="expBack" type="button" aria-label="뒤로 가기">' + BACK + '</button>' +
      '<div class="imm-title">3D 물줄기 체험 ' + S.badge("virtual", "가상 체험") + '</div></div>' +
      '<div class="row"><button class="round cmp-full" id="expFull" type="button" aria-label="전체화면">' + FULL + '</button><button class="round" id="expCam" type="button" aria-label="카메라 초기화">' + CAM + '</button></div></div>' +
      '<div class="imm-hud" id="expHud"></div>' +
      '<div class="point-hint" id="expHint">샤워기(헤드)를 클릭하면 카메라가 다가가고 레버가 열려요</div>' +
      '<aside class="panel" id="expPanel" aria-label="체험 조절 패널">' +
      '  <div class="pcard">' +
      '    <h3>물줄기 세기</h3>' +
      '    <div class="seg" id="expPresets" role="group" aria-label="유량 프리셋">' +
      '      <button type="button" data-f="4">적게<small>4 L/min</small></button><button type="button" data-f="8">중간<small>8 L/min</small></button><button type="button" data-f="12">많게<small>12 L/min</small></button>' +
      '    </div>' +
      '    <label class="range"><label><span>유량 조절</span><b id="expFlowTxt">8 L/min</b></label><input id="expFlow" type="range" min="1" max="14" step="0.5" value="' + flow + '" aria-label="유량 조절 (L/min)"></label>' +
      '    <div class="metrics" id="expMetrics" style="margin-top:10px"></div>' +
      '  </div>' +
      '  <div class="pcard">' +
      '    <h3>다음에 해볼까요?</h3>' +
      '    <div class="act-grid">' +
      '      <button class="btn pri wide" id="expToggle" type="button">물 켜기</button>' +
      '      <button class="btn ghost" id="expCmp" type="button">현재 집과 비교하기</button>' +
      '      <button class="btn ghost" id="expMeas" type="button">직접 측정값 입력</button>' +
      '      <button class="btn ghost" id="expSim" type="button">동시 물 사용 체험</button>' +
      '      <button class="btn ghost" id="expPipe" type="button">배관 보기</button>' +
      '      <button class="btn ghost" id="expAdvBtn" type="button" aria-expanded="false">전문가 설정</button>' +
      '    </div>' +
      '    <div id="expAdv" class="adv" hidden>' +
      '      <h4>가상 공급압력 → 샤워기 유량</h4>' +
      '      <p class="note">샤워기 모델 q = 20.125 × √P (0.20 MPa에서 9.0 L/min이 되는 가상 체험용 계수). 실제 단지의 수압이 아닙니다.</p>' +
      '      <label class="range"><label><span>가상 공급압력</span><b id="expPtxt">0.20 MPa</b></label><input id="expP" type="range" min="0.08" max="0.50" step="0.01" value="0.20" aria-label="가상 공급압력 (MPa)"></label>' +
      '      <button class="btn tonal sm" id="expApplyP" type="button" style="margin-top:6px">이 압력의 유량 적용</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="pcard" id="expCtx"></div>' +
      '</aside></div>';

    var $ = function (s) { return S.$(s, view); };
    var hud = $("#expHud"), hint = $("#expHint"), flowIn = $("#expFlow"), flowTxt = $("#expFlowTxt"), mets = $("#expMetrics");
    var toggleBtn = $("#expToggle"), pipeBtn = $("#expPipe"), presets = S.$$("#expPresets button", view);

    function hudPaint() {
      var on = scene && scene.isOn();
      var f = flow + " L/min";
      var v = (S.state.settings.quality === "low" ? "절약" : "고화질");
      hud.innerHTML = '<span class="hudpill">유량 <b>' + f + '</b></span><span class="hudpill">물 <b>' + (on ? "켜짐" : "꺼짐") + '</b></span>' + (code && a ? '<span class="hudpill"><span>단지</span>' + S.esc(a[I.NAME]) + '</span>' : "") + (scene && scene.isPipeView() ? '<span class="hudpill">배관 보기 <b>켜짐</b></span>' : "") + '<span class="hudpill"><span>품질</span>' + v + '</span>';
    }
    function paint() {
      flowTxt.textContent = S.fmt(flow, flow % 1 ? 1 : 0) + " L/min";
      flowIn.value = flow;
      presets.forEach(function (b) { b.classList.toggle("on", +b.getAttribute("data-f") === flow); });
      mets.innerHTML = metrics(flow);
      if (scene) { scene.setFlow(flow); }
      toggleBtn.textContent = scene && scene.isOn() ? "물 끄기" : "물 켜기";
      toggleBtn.className = "btn wide " + (scene && scene.isOn() ? "ghost" : "pri");
      pipeBtn.textContent = scene && scene.isPipeView() ? "배관 보기 끄기" : "배관 보기";
      pipeBtn.classList.toggle("on", !!(scene && scene.isPipeView()));
      hudPaint();
    }
    function setFlow(v) { flow = Math.max(1, Math.min(14, Math.round(v * 10) / 10)); paint(); }
    function turnOn(b) {
      if (!scene) return;
      scene.setOn(!!b);
      if (b) hint.classList.add("off");
      paint();
    }

    var actx = "";
    if (code && a) {
      actx = '<h3>이 단지와 함께 보기</h3><div class="listrows"><div><span>단지</span><b>' + S.esc(a[I.NAME]) + '</b></div>' +
        '<div><span>내 실측 유량</span><b>' + (measured ? S.fmt(measured.median, 1) + " L/min · 중앙값" : "측정 기록 없음") + '</b></div>' +
        '<div><span>공개 기록(급수시설)</span><b>' + (S.records(code) && S.records(code).n ? S.records(code).n + "건" : "검색된 기록 없음") + '</b></div></div>' +
        '<div class="row" style="margin-top:10px"><a class="btn tonal sm" data-nav="/apartment/' + encodeURIComponent(code) + '" href="' + S.href("/apartment/" + encodeURIComponent(code)) + '">단지 정보</a>' +
        (measured ? '<button class="btn tonal sm" id="expUseM" type="button">측정값 적용</button>' : '<a class="btn pri sm" data-nav="/measure?apt=' + encodeURIComponent(code) + '" href="' + S.href("/measure?apt=" + encodeURIComponent(code)) + '">직접 측정하기</a>') + '</div>';
    } else {
      actx = '<h3>직접 측정해 보셨나요?</h3><p class="note">물병에 물을 받는 시간을 재면 1분 유량을 계산할 수 있어요. 저장한 측정값은 이 브라우저에만 남습니다.</p><div class="row" style="margin-top:10px"><a class="btn pri sm" data-nav="/measure" href="' + S.href("/measure") + '">직접 측정하기</a><a class="btn ghost sm" data-nav="/search" href="' + S.href("/search") + '">아파트 찾기</a></div>';
    }
    $("#expCtx").innerHTML = actx;

    flowIn.addEventListener("input", function () { setFlow(+flowIn.value); });
    presets.forEach(function (b) { b.addEventListener("click", function () { setFlow(+b.getAttribute("data-f")); }); });
    toggleBtn.addEventListener("click", function () { turnOn(!(scene && scene.isOn())); });
    pipeBtn.addEventListener("click", function () { if (scene) { scene.setPipeView(!scene.isPipeView()); paint(); if (scene.isPipeView()) hint.classList.add("off"); } });
    $("#expCam").addEventListener("click", function () { if (scene) scene.resetCam(); });
    $("#expBack").addEventListener("click", function () { S.APP.back("/"); });
    $("#expCmp").addEventListener("click", function () {
      var cur = S.state.cur;
      if (code && cur && cur !== code) S.nav("/compare?a=" + encodeURIComponent(cur) + "&b=" + encodeURIComponent(code));
      else if (code) S.nav("/compare?b=" + encodeURIComponent(code) + "&fa=" + flow);
      else S.nav("/compare?fa=" + flow);
    });
    $("#expMeas").addEventListener("click", function () { S.nav("/measure" + (code ? "?apt=" + encodeURIComponent(code) : "")); });
    $("#expSim").addEventListener("click", function () { S.nav("/experience/simultaneous" + (code ? "?apt=" + encodeURIComponent(code) : "")); });
    $("#expAdvBtn").addEventListener("click", function () {
      var p = $("#expAdv"), open = p.hidden; p.hidden = !open; this.setAttribute("aria-expanded", open ? "true" : "false"); this.classList.toggle("on", open);
    });
    var pIn = $("#expP"), pTxt = $("#expPtxt");
    pIn.addEventListener("input", function () {
      var P = +pIn.value, f = window.WLC_HYD.showerFlowFromMpa(P);
      pTxt.textContent = P.toFixed(2) + " MPa → " + S.fmt(f, 1) + " L/min";
    });
    $("#expApplyP").addEventListener("click", function () {
      var f = window.WLC_HYD.showerFlowFromMpa(+pIn.value); setFlow(Math.max(1, Math.min(14, f)));
      S.toast("가상 공급압력 " + (+pIn.value).toFixed(2) + " MPa의 유량 " + S.fmt(f, 1) + " L/min을 적용했습니다.");
    });
    var ub = $("#expUseM"); if (ub) ub.addEventListener("click", function () { setFlow(Math.max(1, Math.min(14, measured.median))); S.toast("내 측정값 중앙값을 적용했습니다."); });
    $("#expP").addEventListener("input", function () {
      var P = +pIn.value; pTxt.textContent = P.toFixed(2) + " MPa → " + S.fmt(window.WLC_HYD.showerFlowFromMpa(P), 1) + " L/min";
    });
    var fullBtn = $("#expFull");
    fullBtn.addEventListener("click", function () {
      if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
      setTimeout(function () { if (scene) scene.stage.resize(); }, 120);
    });

    paint();
    setTimeout(function () {
      if (!alive) return;
      try {
        scene = window.WLC_SCENES.shower($("#expCv", view), {
          flow: flow, on: q.on === "1", quality: S.state.settings.quality === "low" ? "low" : "high",
          onHead: function () {
            if (!scene) return;
            hint.classList.add("off");
            scene.focusHead(function () { if (scene && !scene.isOn()) { scene.setOn(true); paint(); } });
            if (scene.isOn()) paint();
          }
        });
      } catch (e) {
        if (window.console) console.error(e);
        hint.textContent = "이 브라우저에서는 3D(WebGL)를 표시할 수 없어요. 패널의 조절과 계산은 그대로 사용할 수 있습니다.";
        return;
      }
      paint();
      if (q.on === "1") hint.classList.add("off");
      if (q.pipe === "1") { scene.setPipeView(true); paint(); }
    }, 40);
  }

  S.route("/experience", {
    name: "experience", title: "3D 물줄기 체험", immersive: true, render: render, match: ["/experience"],
    unmount: function () { alive = false; if (scene) { try { scene.dispose(); } catch (e) {} scene = null; } }
  });
})();
