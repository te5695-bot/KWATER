/* Water Living Check — pages-compare.js  (/compare — 물줄기 비교, 목업 기준 레이아웃) */
(function () {
  "use strict";
  var S = window.WLC_SITE, I = S.I;
  var RESET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/></svg>';
  var FULL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';

  var alive = false, sa = null, sb = null, raf = 0;
  var st = null, my = {};

  function clampF(v) { v = +v; if (!isFinite(v)) return 0; return Math.max(0, Math.min(30, Math.round(v * 10) / 10)); }
  function fmtT(sec) {
    if (!isFinite(sec)) return "충전 불가";
    if (sec >= 60) { var m = Math.floor(sec / 60), r = sec - m * 60; return m + "분 " + (Math.round(r * 10) / 10) + "초"; }
    return (Math.round(sec * 10) / 10) + "초";
  }
  /* 가상 조건: 공용 분기관(D 20mm·L 15mm·ε 0.05mm)에서 다른 기구가 동시에 쓸 때 샤워 유량 감소율 (Darcy–Weisbach) */
  function simFactor(extraLpm) {
    var H = window.WLC_HYD, K = H.SHOWER_K;
    function g(P) { return H.maxFlowAtSupply({ supplyMpa: P, Dmm: 20, Lm: 15, epsMM: 0.05, elevM: 0 }) - extraLpm - K * Math.sqrt(P); }
    var lo = 0, hi = 0.25, i, mid;
    for (i = 0; i < 50; i++) { mid = (lo + hi) / 2; if (g(mid) < 0) lo = mid; else hi = mid; }
    var q = K * Math.sqrt((lo + hi) / 2);
    return q;
  }
  function computeSim() {
    var q0 = simFactor(0), q1 = simFactor(16);
    return { f: q0 > 0 ? q1 / q0 : 1, q0: q0, q1: q1 };
  }

  function resolve(side, spec) {
    var role = side === "a" ? "현재 집" : "이사 예정지";
    if (!spec && side === "a" && S.state.cur && S.apt(S.state.cur)) spec = "apt:" + S.state.cur;
    if (!spec) return { side: side, role: role, flow: side === "a" ? 6 : 10, kind: "demo", name: "가상 예시", code: "" };
    if (spec.indexOf("m:") === 0) return { side: side, role: role, flow: clampF(spec.slice(2)), kind: "manual", name: "직접 입력", code: "" };
    var code = spec.indexOf("apt:") === 0 ? spec.slice(4) : spec;
    var a = S.apt(code);
    if (!a) return { side: side, role: role, flow: side === "a" ? 6 : 10, kind: "demo", name: "가상 예시", code: "" };
    var m = S.measMedian(code);
    if (m) return { side: side, role: role, flow: clampF(m.median), kind: "real", name: a[I.NAME], code: code };
    var ev = window.WLC_PRESS.evaluate(a, { floors: 15, floor: 5, mode: "booster", dPipe: 50, age: S.age(a) });
    var mpa = window.WLC_HYD.mpaFromHead(Math.max(0, ev.sel.H));
    var f = window.WLC_HYD.showerFlowFromMpa(mpa);
    return { side: side, role: role, flow: clampF(f), kind: "virtual", name: a[I.NAME], code: code, note: "가상 조건(15층·5층·부스터펌프)" };
  }
  function kindBadge(k) { return k === "real" ? S.badge("real", "실제 측정") : k === "manual" ? S.badge("official", "직접 입력") : k === "virtual" ? S.badge("virtual", "가상 조건") : S.badge("virtual", "가상 예시"); }

  function render(view, ctx) {
    alive = true; sa = null; sb = null;
    var q = ctx.query;
    var specA = q.a || (q.fa ? "m:" + q.fa : "");
    var specB = q.b || "";
    st = { specA: specA, specB: specB, cap: [2, 5, 10].indexOf(+q.cap) >= 0 ? +q.cap : 2, speed: 1, elapsed: 0, running: false, head: "rain", simul: false, fA: 6, fB: 10, tA: 20, tB: 12, maxT: 20, done: false, sim: computeSim() };

    view.innerHTML = '<div class="wrap cmp-page page-enter" id="cmpPage">' +
      '<div class="cmp-head"><div class="cmp-title"><h1>물줄기 비교</h1><span class="cmp-pill" id="cmpBadge">가상 비교 체험</span></div>' +
      '<div class="cmp-capwrap"><span>물통 크기</span><div class="seg cmp-seg" id="cmpCap" role="group" aria-label="물통 크기"><button type="button" data-cap="2">2L</button><button type="button" data-cap="5">5L</button><button type="button" data-cap="10">10L</button></div></div></div>' +
      '<div class="cmp-cards">' +
      '  <div class="cmp-card" id="cmpCardA"><canvas id="cmpCvA" aria-label="현재 집 욕실 샤워기 3D 장면"></canvas>' +
      '    <div class="cmp-tag"><small id="labA">현재 집</small><b><span id="flA">6</span> <i>L/min</i></b><em id="subA"></em></div>' +
      '    <div class="cmp-foot"><span id="capTxtA">2L 충전 시간</span><b id="tA">20초</b></div></div>' +
      '  <div class="cmp-card" id="cmpCardB"><canvas id="cmpCvB" aria-label="이사 예정지 욕실 샤워기 3D 장면"></canvas>' +
      '    <div class="cmp-tag mint"><small id="labB">이사 예정지</small><b><span id="flB">10</span> <i>L/min</i></b><em id="subB"></em></div>' +
      '    <div class="cmp-foot"><span id="capTxtB">2L 충전 시간</span><b id="tB">12초</b></div></div>' +
      '</div>' +
      '<div class="cmp-ctrl" role="group" aria-label="재생 컨트롤">' +
      '  <button class="round" id="cmpReset" type="button" aria-label="처음부터">' + RESET + '</button>' +
      '  <button class="btn pri cmp-playbtn" id="cmpPlay" type="button">▶ 시작</button>' +
      '  <input type="range" id="cmpSeek" min="0" max="1000" step="1" value="0" aria-label="진행 위치">' +
      '  <span class="cmp-clock" id="cmpClock">00:00 / 00:20</span>' +
      '  <button class="btn ghost sm" id="cmpSpeed" type="button" aria-label="재생 속도">1×</button>' +
      '  <button class="round" id="cmpFull" type="button" aria-label="전체화면 발표 모드">' + FULL + '</button>' +
      '</div>' +
      '<p class="cmp-verdict" id="cmpVerdict" aria-live="polite"></p>' +
      '<p class="cmp-sub" id="cmpSub"></p>' +
      '<div id="cmpNote"></div>' +
      '<section class="cmp-setup">' +
      '  <div class="cmp-setup-head"><h2>비교 대상 바꾸기</h2><p class="note">아파트 검색 · 내 측정 기록 · 직접 입력으로 양쪽 대상을 바꿀 수 있어요. 두 대상은 항상 같은 샤워기·분사구·카메라·높이·물통·조명·시간·입자 기준으로 채웁니다.</p></div>' +
      '  <div class="cmp-room">' + pickerHTML("a", "현재 집") + pickerHTML("b", "이사 예정지") + '</div>' +
      '  <div class="cmp-opts card">' +
      '    <div class="row"><div class="grow"><b>샤워기 종류</b><p class="note">두 대상에 같은 샤워기를 적용합니다.</p></div><div class="seg" id="cmpHead" style="width:220px"><button type="button" data-h="rain">레인 샤워기</button><button type="button" data-h="hand">핸드 샤워기</button></div></div>' +
      '    <div class="row" style="margin-top:12px"><div class="grow"><b>동시 사용 조건</b><p class="note" id="cmpSimNote">단독 사용 기준입니다. 다른 기구를 동시에 쓰는 조건은 가상 배관 모델(Darcy–Weisbach)로 계산합니다.</p></div><div class="seg" id="cmpSim" style="width:220px"><button type="button" data-s="0">단독 사용</button><button type="button" data-s="1">동시 사용</button></div></div>' +
      '  </div>' +
      '</section>' +
      '</div>';

    var $ = function (s) { return S.$(s, view); };
    var seek = $("#cmpSeek"), playBtn = $("#cmpPlay"), clock = $("#cmpClock"), speedBtn = $("#cmpSpeed");
    my = { seek: seek, playBtn: playBtn, clock: clock, speedBtn: speedBtn };

    /* ---------- 대상 표시 ---------- */
    function paintSide(t) {
      var k = t.side;
      $("#lab" + k.toUpperCase()).textContent = t.role;
      $("#fl" + k.toUpperCase()).textContent = t.flow > 0 ? S.fmt(t.flow, t.flow % 1 ? 1 : 0) : "0";
      var sub = $("#sub" + k.toUpperCase());
      sub.innerHTML = (t.kind === "demo" ? "" : S.esc(t.name) + " · ") + kindBadge(t.kind) + (t.note ? ' <span class="cmp-note-in">' + S.esc(t.note) + "</span>" : "");
      $("#cur" + k.toUpperCase()).innerHTML = "현재 대상: <b>" + S.esc(t.role === "현재 집" ? "현재 집" : "이사 예정지") + "</b> · " + S.esc(t.name) + " · " + (t.flow > 0 ? S.fmt(t.flow, 1) + " L/min" : "유량 없음") + " " + kindBadge(t.kind);
    }
    function pickerHTML(side, title) {
      return '<div class="cmp-pick" data-side="' + side + '">' +
        '<h3><span class="who' + (side === "b" ? " r" : "") + '">' + (side === "a" ? "A" : "B") + '</span> ' + title + '</h3>' +
        '<div class="cmp-cur note" id="cur' + side.toUpperCase() + '"></div>' +
        '<div class="dd"><label class="fld">아파트 검색<input class="input" id="srch' + side.toUpperCase() + '" type="search" autocomplete="off" placeholder="단지 이름이나 지역으로 검색"></label><div class="dd-list" id="dd' + side.toUpperCase() + '" hidden></div></div>' +
        '<div class="row" style="margin-top:10px"><select class="input" id="meas' + side.toUpperCase() + '" aria-label="내 측정 기록 선택"><option value="">내 측정 기록에서 선택…</option></select></div>' +
        '<div class="row" style="margin-top:10px"><input class="input" id="man' + side.toUpperCase() + '" type="number" min="0.5" max="30" step="0.1" inputmode="decimal" placeholder="직접 입력 (L/min)" style="max-width:190px" aria-label="직접 입력 유량"><button class="btn tonal sm" id="manBtn' + side.toUpperCase() + '" type="button">직접 입력 적용</button></div>' +
        '<div class="row" style="margin-top:10px"><button class="btn ghost xs" id="clr' + side.toUpperCase() + '" type="button">기본값으로</button><a class="btn ghost xs" data-nav="/search" href="' + S.href("/search") + '">아파트 찾기</a></div>' +
        '</div>';
    }

    /* 측정 기록 목록 채우기 */
    function fillMeas() {
      var list = S.state.meas.slice().reverse().slice(0, 10);
      ["A", "B"].forEach(function (k) {
        var sel = $("#meas" + k);
        sel.innerHTML = '<option value="">내 측정 기록에서 선택…</option>' + list.map(function (m) {
          var a = S.apt(m.apt), nm = a ? a[I.NAME] : (m.apt || "단지 미지정");
          return '<option value="apt:' + S.esc(m.apt || "") + '">' + S.esc(nm + " · " + S.fmt(m.flow, 1) + " L/min · " + (m.place || "측정")) + "</option>";
        }).filter(function (x) { return x.indexOf('value="apt:"') < 0; }).join("");
      });
    }

    /* ---------- 계산 & 화면 갱신 ---------- */
    function refresh(keepElapsed) {
      var tA = resolve("a", st.specA), tB = resolve("b", st.specB);
      var fac = st.simul ? st.sim.f : 1;
      st.tA = tA; st.tB = tB;
      st.fA = Math.round(tA.flow * fac * 10) / 10; st.fB = Math.round(tB.flow * fac * 10) / 10;
      var TA = st.fA > 0 ? st.cap / st.fA * 60 : Infinity, TB = st.fB > 0 ? st.cap / st.fB * 60 : Infinity;
      st.TA = TA; st.TB = TB;
      st.maxT = Math.max(isFinite(TA) ? TA : 0, isFinite(TB) ? TB : 0);
      paintSide(tA); paintSide(tB);
      $("#capTxtA").textContent = st.cap + "L 충전 시간";
      $("#capTxtB").textContent = st.cap + "L 충전 시간";
      $("#tA").textContent = fmtT(TA);
      $("#tB").textContent = fmtT(TB);
      S.$$("#cmpCap button", view).forEach(function (b) { b.classList.toggle("on", +b.getAttribute("data-cap") === st.cap); });
      S.$$("#cmpHead button", view).forEach(function (b) { b.classList.toggle("on", (b.getAttribute("data-h") === "rain") === (st.head === "rain")); });
      S.$$("#cmpSim button", view).forEach(function (b) { b.classList.toggle("on", (b.getAttribute("data-s") === "1") === st.simul); });
      $("#cmpSimNote").textContent = st.simul
        ? "가상 조건: 공용 분기관 20mm·15m·ε 0.05mm에서 다른 기구(변기·주방·세탁, 가정 16 L/min)를 동시에 쓸 때 샤워 유량이 단독 사용의 약 " + Math.round(st.sim.f * 100) + "%로 계산됩니다."
        : "단독 사용 기준입니다. 다른 기구를 동시에 쓰는 조건은 가상 배관 모델(Darcy–Weisbach)로 계산합니다.";
      /* 배지 */
      var bothReal = tA.kind === "real" && tB.kind === "real";
      var bd = $("#cmpBadge");
      if (bothReal) { bd.className = "badge real"; bd.textContent = "실제 측정 비교"; }
      else { bd.className = "cmp-pill"; bd.textContent = "가상 비교 체험"; }
      /* 결과 문구 */
      var v = $("#cmpVerdict"), sub = $("#cmpSub");
      var aName = tA.kind === "demo" ? "현재 집" : (tA.kind === "manual" ? "현재 집(직접 입력)" : tA.name);
      var bName = tB.kind === "demo" ? "이사 예정지" : (tB.kind === "manual" ? "이사 예정지(직접 입력)" : tB.name);
      if (!isFinite(TA) || !isFinite(TB)) {
        v.innerHTML = "한쪽의 유량이 0이라서 충전 시간을 비교할 수 없어요.";
        sub.textContent = "유량이 0보다 큰 대상을 선택해 주세요.";
      } else {
        var diff = Math.abs(TA - TB);
        if (diff < 0.5) { v.innerHTML = "같은 " + st.cap + "L 물통을 채우는 데 걸리는 시간이 거의 같아요."; }
        else { v.innerHTML = "같은 물통을 채우는 데 <b>" + fmtT(diff) + "</b> 차이가 나요."; }
        var faster = TA < TB ? aName : bName, slower = TA < TB ? bName : aName;
        var pct = st.fA > 0 ? Math.abs(st.fB - st.fA) / Math.min(st.fA, st.fB) * 100 : 0;
        var cmp = st.fA === st.fB ? "두 대상의 유량이 같아요." : (st.fB > st.fA ? "이사 예정지" : "현재 집") + "의 유량이 약 " + S.fmt(Math.abs(st.fB - st.fA) / Math.min(st.fA, st.fB) * 100, 1) + "% 더 많아요.";
        if (diff >= 0.5) sub.innerHTML = "<b>" + S.esc(faster) + "</b>가 " + fmtT(diff) + " 더 짧게 걸립니다. " + cmp + "<br>같은 조건의 충전 시간 비교이며 <b>실제 수압·수질·주거환경의 우열이 아닙니다.</b>";
        else sub.innerHTML = cmp + "<br>같은 조건의 충전 시간 비교이며 <b>실제 수압·수질·주거환경의 우열이 아닙니다.</b>";
        void slower; void pct;
      }
      /* 유의 안내 */
      var note = "";
      [tA, tB].forEach(function (t) {
        if (t.kind === "virtual") note += '<div class="note warn" style="margin-top:12px">아직 <b>' + S.esc(t.name) + '</b>의 실제 세대 측정자료가 없습니다. 직접 측정하거나 가상 조건으로 비교해 보세요. <a data-nav="/measure?apt=' + encodeURIComponent(t.code) + '" href="' + S.href("/measure?apt=" + encodeURIComponent(t.code)) + '" style="font-weight:700;text-decoration:underline">직접 측정하기 →</a></div>';
      });
      if (tA.kind === "demo" && tB.kind === "demo") note += '<div class="note blue" style="margin-top:12px">지금은 기본 예시(가상) <b>' + S.fmt(tA.flow, 0) + ' L/min</b>과 <b>' + S.fmt(tB.flow, 0) + ' L/min</b>으로 비교하고 있어요. 아래 <b>비교 대상 바꾸기</b>에서 아파트를 검색하거나 내 측정 기록·직접 입력으로 바꿔 보세요.</div>';
      else if (!bothReal) note += '<div class="note" style="margin-top:12px">' + S.badge("virtual", "가상 비교 체험") + ' 가상 조건의 유량은 설명용 계산값입니다. 같은 조건의 물통 충전 시간만 비교합니다.</div>';
      $("#cmpNote").innerHTML = note;
      /* 3D 반영 */
      if (sa) { sa.setTank(st.cap); }
      if (sb) { sb.setTank(st.cap); }
      if (!keepElapsed) st.elapsed = 0;
      applyElapsed(Math.min(st.elapsed, st.maxT), false);
      updateURL();
    }
    function updateURL() {
      var qs = S.qs({ a: st.specA && st.specA !== "apt:" ? st.specA : "", b: st.specB, cap: st.cap !== 2 ? st.cap : "" });
      try { history.replaceState(history.state, "", S.href("/compare" + qs)); } catch (e) {}
    }
    function sideScene(k) { return k === "a" ? sa : sb; }
    function applyElapsed(t, fromFrame) {
      if (!isFinite(t)) t = 0;
      st.elapsed = Math.max(0, Math.min(st.maxT || 0, t));
      ["a", "b"].forEach(function (k) {
        var sc = sideScene(k), f = k === "a" ? st.fA : st.fB, T = k === "a" ? st.TA : st.TB;
        if (!sc) return;
        var frac = (f > 0 && T > 0) ? Math.min(1, st.elapsed / T) : 0;
        sc.setFrac(frac);
        sc.setFlow(st.running && frac < 1 && f > 0 ? f : 0);
      });
      var total = st.maxT > 0 ? st.maxT : 0;
      var cur = Math.min(st.elapsed, total);
      clock.textContent = S.fmtClock(cur) + " / " + S.fmtClock(total);
      seek.value = total > 0 ? Math.round(st.elapsed / total * 1000) : 0;
      if (!st.running) {
        if (st.done && st.elapsed >= st.maxT) playBtn.textContent = "▶ 다시 재생";
        else if (st.elapsed > 0) playBtn.textContent = "▶ 이어서 재생";
        else playBtn.textContent = "▶ 시작";
      }
      void fromFrame;
    }
    function setRunning(b) {
      if (b) {
        if (st.maxT <= 0) { S.toast("유량이 0이어서 재생할 수 없어요."); return; }
        if (st.elapsed >= st.maxT) { st.elapsed = 0; st.done = false; }
        st.running = true; st.done = false; playBtn.textContent = "⏸ 일시정지";
      } else { st.running = false; }
      applyElapsed(st.elapsed);
    }

    /* ---------- 컨트롤 ---------- */
    $("#cmpCap").addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button[data-cap]"); if (!b) return;
      st.cap = +b.getAttribute("data-cap");
      var ratio = st.maxT > 0 ? st.elapsed / st.maxT : 0;
      refresh(true);
      applyElapsed(ratio * st.maxT);
      S.$$("#cmpCap button", view).forEach(function (x) { x.classList.toggle("on", x === b); });
    });
    playBtn.addEventListener("click", function () { setRunning(!st.running); });
    $("#cmpReset").addEventListener("click", function () { st.running = false; st.done = false; st.elapsed = 0; applyElapsed(0); playBtn.textContent = "▶ 시작"; });
    seek.addEventListener("input", function () {
      var was = st.running; st.running = false; st.done = false;
      var t = (+seek.value / 1000) * st.maxT;
      applyElapsed(t);
      if (t >= st.maxT && st.maxT > 0) { st.done = true; playBtn.textContent = "▶ 다시 재생"; }
      void was;
    });
    speedBtn.addEventListener("click", function () {
      st.speed = st.speed === 1 ? 2 : st.speed === 2 ? 5 : 1;
      speedBtn.textContent = st.speed + "×";
    });
    $("#cmpFull").addEventListener("click", function () {
      var el = $("#cmpPage");
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) el.requestFullscreen().catch(function () { S.toast("전체화면을 지원하지 않는 브라우저예요."); });
      setTimeout(function () { if (sa) sa.stage.resize(); if (sb) sb.stage.resize(); }, 150);
    });
    $("#cmpHead").addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button[data-h]"); if (!b) return;
      st.head = b.getAttribute("data-h");
      if (sa) sa.setHead(st.head); if (sb) sb.setHead(st.head);
      S.$$("#cmpHead button", view).forEach(function (x) { x.classList.toggle("on", x === b); });
    });
    $("#cmpSim").addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button[data-s]"); if (!b) return;
      st.simul = b.getAttribute("data-s") === "1";
      refresh(true);
    });

    /* ---------- 대상 선택기 ---------- */
    function setSpec(side, spec) {
      if (side === "a") st.specA = spec; else st.specB = spec;
      refresh(false);
      S.toast((side === "a" ? "현재 집" : "이사 예정지") + " 대상을 바꿨습니다.");
    }
    ["A", "B"].forEach(function (K) {
      var side = K.toLowerCase(), inp = $("#srch" + K), dd = $("#dd" + K);
      S.$$(".cmp-pick", view).forEach(function (p) { if (p.getAttribute("data-side") !== side) return; });
      var run = S.debounce(function () {
        var v = inp.value.trim();
        if (!v) { dd.hidden = true; dd.innerHTML = ""; return; }
        var r = S.searchApts(v, { limit: 6 });
        dd.hidden = false;
        dd.innerHTML = r.items.length ? r.items.map(function (a) {
          return '<button type="button" data-code="' + S.esc(a[I.CODE]) + '"><b>' + S.esc(a[I.NAME]) + '</b><small>' + S.esc(S.region(a)) + " · " + S.esc(String(a[I.USE] || "").slice(0, 4)) + '년 사용</small></button>';
        }).join("") : '<div class="note" style="padding:10px 12px">검색 결과가 없습니다.</div>';
      }, 140);
      inp.addEventListener("input", run);
      dd.addEventListener("mousedown", function (e) { e.preventDefault(); });
      dd.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest("button[data-code]"); if (!b) return;
        dd.hidden = true; inp.value = "";
        setSpec(side, "apt:" + b.getAttribute("data-code"));
      });
      $("#meas" + K).addEventListener("change", function () {
        var v = this.value; if (!v) return; this.value = "";
        var code = v.slice(4); if (!code) { S.toast("단지가 지정되지 않은 측정 기록이에요. 직접 측정에서 단지를 선택해 저장할 수 있어요."); return; }
        setSpec(side, "apt:" + code);
      });
      $("#manBtn" + K).addEventListener("click", function () {
        var v = clampF($("#man" + K).value);
        if (!(v > 0)) { S.toast("0보다 큰 유량(L/min)을 입력해 주세요."); $("#man" + K).focus(); return; }
        setSpec(side, "m:" + v);
      });
      $("#man" + K).addEventListener("keydown", function (e) { if (e.key === "Enter") $("#manBtn" + K).click(); });
      $("#clr" + K).addEventListener("click", function () { setSpec(side, ""); });
    });
    fillMeas();

    /* ---------- 초기 표시 & 3D ---------- */
    refresh(false);
    setTimeout(function () {
      if (!alive) return;
      try {
        sa = window.WLC_SCENES.compareStall($("#cmpCvA", view), { quality: S.state.settings.quality === "low" ? "low" : "high" });
        sb = window.WLC_SCENES.compareStall($("#cmpCvB", view), { quality: S.state.settings.quality === "low" ? "low" : "high" });
      } catch (e) {
        if (window.console) console.error(e);
        $("#cmpNote").insertAdjacentHTML("afterbegin", '<div class="note warn" style="margin-top:12px">이 브라우저에서는 3D(WebGL)를 표시할 수 없어요. 충전 시간 비교와 컨트롤은 그대로 사용할 수 있습니다.</div>');
        return;
      }
      sa.setTank(st.cap); sb.setTank(st.cap);
      sa.setHead(st.head); sb.setHead(st.head);
      refresh(true);
      st.elapsed = 0; st.done = false;
      setRunning(true);
    }, 50);

    var last = 0;
    function tick(now) {
      if (!alive) return;
      raf = requestAnimationFrame(tick);
      var dt = Math.min(0.12, Math.max(0, (now - last) / 1000)); last = now;
      if (st.running) {
        var nt = st.elapsed + dt * st.speed;
        if (nt >= st.maxT) { nt = st.maxT; st.running = false; st.done = true; playBtn.textContent = "▶ 다시 재생"; }
        applyElapsed(nt, true);
      }
    }
    raf = requestAnimationFrame(tick);
  }

  S.route("/compare", {
    name: "compare", title: "물줄기 비교", render: render, match: ["/compare"],
    unmount: function () {
      alive = false; if (raf) cancelAnimationFrame(raf); raf = 0;
      if (sa) { try { sa.dispose(); } catch (e) {} sa = null; }
      if (sb) { try { sb.dispose(); } catch (e) {} sb = null; }
    }
  });
})();
