/* Water Living Check — pages-measure.js  (/measure — 직접 측정 5단계) */
(function () {
  "use strict";
  var S = window.WLC_SITE, I = S.I;
  var alive = false, scene = null, raf = 0;
  var ms = null;

  var PLACES = [
    { k: "욕실 샤워기", d: "샤워기(고정식·핸드식)" }, { k: "주방 수도꼭지", d: "싱크대 수전" },
    { k: "세면대", d: "화장실 세면대" }, { k: "기타", d: "그 밖의 수도꼭지" }
  ];
  var CAPS = [{ k: "0.5", t: "500 mL", d: "페트병·계량컵" }, { k: "1", t: "1 L", d: "1L 물병" }, { k: "2", t: "2 L", d: "2L 페트병" }, { k: "x", t: "직접 입력", d: "mL 단위" }];
  var WATERS = [{ k: "냉수", t: "냉수" }, { k: "온수", t: "온수" }, { k: "혼합", t: "혼합" }];
  var OPENS = [{ k: "완전 개방", t: "완전히 열기", d: "레버를 끝까지" }, { k: "부분 개방", t: "부분만 열기", d: "평소 사용하는 정도" }];
  var USES = [{ k: "단독", t: "단독 사용", d: "이 수도꼭지만" }, { k: "동시", t: "동시 사용", d: "다른 기구도 함께" }];

  function opt(list, cur, key, sub) {
    return '<div class="opt-grid">' + list.map(function (o) {
      return '<button type="button" class="opt' + (cur === o.k ? " on" : "") + '" data-v="' + S.esc(o.k) + '" aria-pressed="' + (cur === o.k) + '">' + S.esc(o.t) + (o.d ? "<small>" + S.esc(o.d) + "</small>" : "") + "</button>";
    }).join("") + "</div>";
  }
  function median(arr) { var f = arr.slice().sort(function (a, b) { return a - b; }); return f.length % 2 ? f[(f.length - 1) / 2] : (f[f.length / 2 - 1] + f[f.length / 2]) / 2; }
  function fmtSec(sec) { return (Math.round(sec * 100) / 100) + "초"; }

  function render(view, ctx) {
    alive = true; scene = null;
    var code = ctx.query.apt || S.state.cur || ""; var a = code ? S.apt(code) : null;
    ms = { step: 1, apt: a ? code : "", place: "", capKey: "2", capL: 2, capMl: 0, water: "냉수", open: "완전히 열기", use: "단독", runs: [], running: false, t0: 0, elapsed: 0, saved: false, raf: 0 };

    view.innerHTML = '<div class="wrap page-enter"><div class="meas-wrap">' +
      '<div class="page-head"><div class="eyebrow">직접 측정</div><h1>우리 집 수돗물 유량을 직접 재 볼까요?</h1><p class="sub">물통에 물을 받는 데 걸린 시간을 재면 <b>Q = 60V / t</b>로 1분 유량(L/min)을 계산할 수 있어요. 같은 조건(같은 수도꼭지·개방 정도·용기)으로 3번 측정해 중앙값을 사용합니다.</p></div>' +
      '<div class="steps" id="mSteps" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' +
      '<div class="step-card" id="mCard"></div>' +
      '<p class="note" style="margin-top:14px">' + S.badge("real", "실제 측정") + ' 측정값은 <b>이 브라우저(localStorage)에만</b> 저장되며 서버로 전송하지 않습니다. 저장한 값은 3D 체험·비교 화면에서 실측 유량으로 표시됩니다.</p>' +
      '</div></div>';
    var card = S.$("#mCard", view), steps = S.$$("#mSteps i", view);
    function paintSteps() { steps.forEach(function (d, i) { d.classList.toggle("on", i + 1 === ms.step); d.classList.toggle("done", i + 1 < ms.step); }); }

    function head(sn, title) { return '<div class="sn">STEP ' + ms.step + " / 5 · " + sn + '</div><h2>' + title + '</h2>'; }

    /* ---------- STEP 1: 위치 ---------- */
    function step1() {
      var recs = S.state.recent.map(function (c) { var x = S.apt(c); return x ? '<button type="button" class="chip' + (ms.apt === c ? " on" : "") + '" data-apt="' + S.esc(c) + '">' + S.esc(x[I.NAME]) + '</button>' : ""; }).join("");
      card.innerHTML = head("위치", "어디에서 물을 받을까요?") +
        '<div class="step-sub">측정하는 수도꼭지</div>' + opt(PLACES, ms.place, "place") +
        '<div class="step-sub" style="margin-top:18px">어느 단지인가요? <span class="note">(선택 · 저장하면 단지와 연결돼요)</span></div>' +
        '<div class="meas-apt"><div class="dd"><input class="input" id="mApt" type="search" autocomplete="off" placeholder="아파트 이름 검색" value="' + (ms.apt && S.apt(ms.apt) ? S.esc(S.apt(ms.apt)[I.NAME]) : "") + '" aria-label="아파트 검색"><div class="dd-list" id="mAptDd" hidden></div></div>' +
        '<div class="note" id="mAptCur" style="margin-top:8px"></div>' +
        (recs ? '<div class="recent" style="margin-top:8px"><button type="button" class="chip" data-apt="">단지 미지정</button>' + recs + '</div>' : "") + '</div>' +
        '<div class="row" style="margin-top:20px"><span class="grow note">' + (ms.apt && S.apt(ms.apt) ? S.region(S.apt(ms.apt)) : "아파트를 선택하지 않아도 측정할 수 있어요. 단지 없이 저장하면 내 기기 기록으로만 남습니다.") + '</span><button type="button" class="btn pri" id="mNext1"' + (ms.place ? "" : " disabled") + '>다음 → 용기</button></div>';
      var placeGrid = S.$(".opt-grid", card);
      if (placeGrid) placeGrid.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest(".opt[data-v]"); if (!b) return;
        ms.place = b.getAttribute("data-v");
        S.$$(".opt", placeGrid).forEach(function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
        var nx = S.$("#mNext1", card); if (nx) nx.disabled = false;
      });
      var inp = S.$("#mApt", card), dd = S.$("#mAptDd", card), cur = S.$("#mAptCur", card);
      function paintCur() { cur.innerHTML = ms.apt && S.apt(ms.apt) ? ("선택한 단지: <b>" + S.esc(S.apt(ms.apt)[I.NAME]) + "</b> · " + S.esc(S.region(S.apt(ms.apt)))) : "선택한 단지 없음"; }
      paintCur();
      var run = S.debounce(function () {
        var v = inp.value.trim(); if (!v) { dd.hidden = true; return; }
        var r = S.searchApts(v, { limit: 6 }); dd.hidden = false;
        dd.innerHTML = r.items.length ? r.items.map(function (x) { return '<button type="button" data-code="' + S.esc(x[I.CODE]) + '"><b>' + S.esc(x[I.NAME]) + '</b><small>' + S.esc(S.region(x)) + '</small></button>'; }).join("") : '<div class="note" style="padding:10px 12px">검색 결과가 없습니다.</div>';
      }, 140);
      inp.addEventListener("input", run);
      dd.addEventListener("mousedown", function (e) { e.preventDefault(); });
      dd.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest("button[data-code]"); if (!b) return;
        ms.apt = b.getAttribute("data-code"); inp.value = S.apt(ms.apt)[I.NAME]; dd.hidden = true; paintCur();
        S.$$(".chip[data-apt]", card).forEach(function (c) { c.classList.toggle("on", c.getAttribute("data-apt") === ms.apt); });
      });
      S.$(".meas-apt", card).addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest(".chip[data-apt]"); if (!b) return;
        ms.apt = b.getAttribute("data-apt"); inp.value = ms.apt && S.apt(ms.apt) ? S.apt(ms.apt)[I.NAME] : "";
        S.$$(".chip[data-apt]", card).forEach(function (c) { c.classList.toggle("on", c === b); }); paintCur();
      });
      S.$("#mNext1", card).addEventListener("click", function () { if (!ms.place) { S.toast("측정할 위치를 먼저 선택해 주세요."); return; } ms.step = 2; draw(); });
    }

    /* ---------- STEP 2: 용기 ---------- */
    function step2() {
      card.innerHTML = head("용기", "어떤 용기에 물을 받을까요?") +
        '<div class="step-sub">용기 크기</div><div id="mCapOpts">' + opt(CAPS, ms.capKey, "cap") + '</div>' +
        (ms.capKey === "x" ? '<div class="meas-capx"><label class="fld">용기 부피 (mL)<input class="input" id="mMl" type="number" min="100" max="20000" step="50" inputmode="numeric" placeholder="예: 1500" value="' + (ms.capMl || "") + '"></label><p class="note" id="mMlNote">100 ~ 20,000 mL 사이로 입력해 주세요.</p></div>' : '<p class="note" style="margin-top:12px">선택한 용기: <b>' + ms.capL + ' L</b> · 물이 가득 찼을 때를 기준으로 계산합니다.</p>') +
        '<div class="row" style="margin-top:20px"><button type="button" class="btn ghost" id="mPrev2">← 위치</button><span class="grow"></span><button type="button" class="btn pri" id="mNext2">다음 → 조건</button></div>';
      S.$("#mCapOpts", card).addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest(".opt[data-v]"); if (!b) return;
        var v = b.getAttribute("data-v");
        ms.capKey = v; if (v !== "x") { ms.capL = +v; ms.runs = []; } draw();
      });
      S.$("#mPrev2", card).addEventListener("click", function () { ms.step = 1; draw(); });
      S.$("#mNext2", card).addEventListener("click", function () {
        if (ms.capKey === "x") {
          var ml = +S.$("#mMl", card).value;
          if (!(ml >= 100 && ml <= 20000)) { S.toast("용기 부피를 100 ~ 20,000 mL로 입력해 주세요."); S.$("#mMl", card).focus(); return; }
          ms.capMl = ml; ms.capL = Math.round(ml / 10) / 100; ms.runs = [];
        }
        ms.step = 3; draw();
      });
    }

    /* ---------- STEP 3: 조건 ---------- */
    function step3() {
      card.innerHTML = head("조건", "측정 조건을 맞춰 주세요") +
        '<p class="note" style="margin-bottom:14px">모든 회차를 <b>같은 조건</b>으로 측정해야 비교할 수 있어요. 조건이 바뀌면 다시 측정해 주세요.</p>' +
        '<div class="step-sub">물 온도</div>' + '<div class="opt-grid" id="mWater">' + WATERS.map(function (o) { return '<button type="button" class="opt' + (ms.water === o.k ? " on" : "") + '" data-v="' + o.k + '">' + o.t + '</button>'; }).join("") + '</div>' +
        '<div class="step-sub" style="margin-top:16px">레버 개방 정도</div>' + '<div class="opt-grid" id="mOpen">' + OPENS.map(function (o) { return '<button type="button" class="opt' + (ms.open === o.k ? " on" : "") + '" data-v="' + o.k + '">' + o.t + '<small>' + o.d + '</small></button>'; }).join("") + '</div>' +
        '<div class="step-sub" style="margin-top:16px">사용 조건</div>' + '<div class="opt-grid" id="mUse">' + USES.map(function (o) { return '<button type="button" class="opt' + (ms.use === o.k ? " on" : "") + '" data-v="' + o.k + '">' + o.t + '<small>' + o.d + '</small></button>'; }).join("") + '</div>' +
        '<div class="row" style="margin-top:20px"><button type="button" class="btn ghost" id="mPrev3">← 용기</button><span class="grow"></span><button type="button" class="btn pri" id="mNext3">다음 → 타이머로 측정</button></div>';
      function grp(sel, key) {
        S.$(sel, card).addEventListener("click", function (e) {
          var b = e.target.closest && e.target.closest(".opt[data-v]"); if (!b) return;
          ms[key] = b.getAttribute("data-v");
          S.$$(".opt", S.$(sel, card)).forEach(function (x) { x.classList.toggle("on", x === b); });
          if (ms.runs.length) { ms.runs = []; S.toast("조건이 바뀌어 이전 측정 기록을 지웠어요."); }
        });
      }
      grp("#mWater", "water"); grp("#mOpen", "open"); grp("#mUse", "use");
      S.$("#mPrev3", card).addEventListener("click", function () { ms.step = 2; draw(); });
      S.$("#mNext3", card).addEventListener("click", function () { ms.step = 4; draw(); });
    }

    /* ---------- STEP 4: 타이머 ---------- */
    function stopTick() { if (ms.raf) cancelAnimationFrame(ms.raf); ms.raf = 0; }
    function step4() {
      stopTick();
      var tRef = ms.capL / 8 * 60;
      card.innerHTML = head("측정", "수도꼭지를 열면 바로 시작, 물통이 가득 차면 정지!") +
        '<div class="meas-cond">' + [ms.place, ms.capL + " L", ms.water, ms.open, ms.use].map(function (x) { return '<span class="tagp">' + S.esc(x) + '</span>'; }).join("") + '</div>' +
        '<div class="meas-timer" style="margin-top:12px"><canvas id="mCv" aria-label="물통 3D 애니메이션"></canvas>' +
        '  <div class="meas-clock"><b id="mClock">00:00.00</b><span id="mClockSub">준비되면 시작 버튼을 누르세요</span></div></div>' +
        '<p class="note" style="margin-top:8px">물 높이는 8 L/min 가정의 <b>예시 애니메이션</b>이고, 실제 측정값은 타이머로 잽니다. 물통이 가득 차면 <b>정지</b>를 누르세요.</p>' +
        '<div class="runs" id="mRuns" style="justify-content:flex-start;margin-top:12px"></div>' +
        '<div class="row" style="margin-top:14px"><button type="button" class="btn ghost" id="mPrev4">← 조건</button><span class="grow"></span>' +
        '  <button type="button" class="btn ghost" id="mUndo"' + (ms.runs.length ? "" : " disabled") + '>마지막 회차 지우기</button>' +
        '  <button type="button" class="btn pri btn-lg" id="mGo">▶ 시작</button>' +
        '  <button type="button" class="btn dark" id="mResult"' + (ms.runs.length >= 3 ? "" : " disabled") + '>결과 보기 →</button></div>' +
        '<p class="note" id="mProg" style="margin-top:10px"></p>';
      var clock = S.$("#mClock", card), sub = S.$("#mClockSub", card), go = S.$("#mGo", card), res = S.$("#mResult", card), runsW = S.$("#mRuns", card), prog = S.$("#mProg", card);
      function paintRuns() {
        runsW.innerHTML = ms.runs.map(function (r, i) { return '<span class="run">' + (i + 1) + '회차 · ' + fmtSec(r.sec) + ' → <b>' + S.fmt(r.flow, 1) + ' L/min</b></span>'; }).join("");
        prog.textContent = ms.runs.length >= 3 ? "3회 측정 완료! 결과 보기를 눌러 중앙값을 확인하세요." : "같은 조건으로 " + (3 - ms.runs.length) + "회 더 측정하면 중앙값을 계산할 수 있어요. (" + ms.runs.length + " / 3)";
        S.$("#mUndo", card).disabled = !ms.runs.length;
        res.disabled = ms.runs.length < 3;
      }
      function paintClock() {
        clock.textContent = S.fmtClock(ms.elapsed);
        if (scene) scene.setFrac(Math.min(1, ms.elapsed / tRef));
      }
      function tick() {
        if (!alive || !ms || !ms.running) return;
        ms.raf = requestAnimationFrame(tick);
        ms.elapsed = (performance.now() - ms.t0) / 1000;
        paintClock();
        if (ms.elapsed > tRef && !sub.classList.contains("full")) { sub.textContent = "물통이 가득 찼다면 정지를 눌러 주세요"; sub.classList.add("full"); }
      }
      function start() {
        if (ms.running) return;
        ms.running = true; ms.t0 = performance.now(); ms.elapsed = 0; sub.classList.remove("full");
        sub.textContent = "측정 중…"; go.textContent = "■ 정지"; go.className = "btn dark btn-lg";
        if (scene) scene.setRunning(true);
        tick();
      }
      function stop() {
        if (!ms.running) return;
        ms.running = false; stopTick();
        ms.elapsed = Math.max(0.05, (performance.now() - ms.t0) / 1000);
        if (scene) { scene.setRunning(false); scene.setFrac(1); }
        var flow = 60 * ms.capL / ms.elapsed;
        ms.runs.push({ sec: Math.round(ms.elapsed * 100) / 100, flow: Math.round(flow * 100) / 100 });
        paintClock(); paintRuns();
        go.textContent = "▶ 다시 시작"; go.className = "btn pri btn-lg";
        sub.textContent = (ms.runs.length) + "회차 기록 · " + fmtSec(ms.elapsed) + " → " + S.fmt(flow, 1) + " L/min";
      }
      go.addEventListener("click", function () { if (ms.running) stop(); else start(); });
      S.$("#mPrev4", card).addEventListener("click", function () { stop(); ms.step = 3; draw(); });
      S.$("#mUndo", card).addEventListener("click", function () { if (!ms.runs.length) return; ms.runs.pop(); ms.elapsed = 0; if (scene) scene.setFrac(0); clock.textContent = S.fmtClock(0); sub.textContent = "준비되면 시작 버튼을 누르세요"; paintRuns(); });
      res.addEventListener("click", function () { if (ms.runs.length < 3) return; stop(); ms.step = 5; draw(); });
      paintRuns(); paintClock(); sub.textContent = "준비되면 시작 버튼을 누르세요";
      go.textContent = ms.runs.length ? "▶ 다시 시작" : "▶ 시작";

      /* 3D 물병 */
      var cv = S.$("#mCv", card);
      var mapCap = [0.5, 1, 2, 5, 10].reduce(function (best, c) { return Math.abs(c - ms.capL) < Math.abs(best - ms.capL) ? c : best; }, 2);
      setTimeout(function () {
        if (!alive || ms.step !== 4) return;
        try { scene = window.WLC_SCENES.bottle(cv, { cap: mapCap }); scene.setFrac(ms.running ? Math.min(1, ms.elapsed / tRef) : (ms.runs.length >= 1 ? 1 : 0)); if (ms.running) scene.setRunning(true); }
        catch (e) { if (window.console) console.error(e); }
      }, 30);
      /* 타이머만으로 동작하도록 pointer로도 시작/정지 가능 */
      S.$(".meas-timer", card).addEventListener("click", function () { if (ms.running) stop(); else if (ms.runs.length < 3 || true) start(); });
    }

    /* ---------- STEP 5: 결과 ---------- */
    function step5() {
      stopTick();
      var secs = ms.runs.map(function (r) { return r.sec; }), flows = ms.runs.map(function (r) { return r.flow; });
      var medF = median(flows), medS = median(secs);
      ms.median = medF;
      var fmt = function (v) { return S.fmt(v, 1) + " L/min"; };
      card.innerHTML = head("결과", "직접 측정한 유량이에요") +
        '<div class="meas-cond">' + [ms.place, ms.capL + " L", ms.water, ms.open, ms.use, ms.apt && S.apt(ms.apt) ? S.apt(ms.apt)[I.NAME] : "단지 미지정"].map(function (x) { return '<span class="tagp">' + S.esc(x) + '</span>'; }).join("") + '</div>' +
        '<div class="big-res" style="margin-top:14px"><small>' + S.badge("real", "실제 측정") + ' 중앙값 · ' + ms.runs.length + '회</small><b>' + S.fmt(medF, 1) + ' <small>L/min</small></b><span style="opacity:.8;font-size:14px">평균이 아니라 가운데 값(중앙값)을 사용합니다</span></div>' +
        '<div class="runs" style="margin-top:14px">' + ms.runs.map(function (r, i) { return '<span class="run' + (r.flow === medF ? " med" : "") + '">' + (i + 1) + '회 · ' + fmtSec(r.sec) + ' → ' + fmt(r.flow) + (r.flow === medF ? " ★" : "") + '</span>'; }).join("") + '</div>' +
        '<div class="formula">Q = 60 × V ÷ t &nbsp;→&nbsp; 60 × ' + ms.capL + ' L ÷ ' + fmtSec(medS) + ' ≈ ' + S.fmt(medF, 1) + ' L/min</div>' +
        '<dl class="kv" style="margin-top:16px"><dt>2L 물병 충전</dt><dd>' + (medF > 0 ? S.fmtSec(window.WLC_HYD.fillTime(2, medF)) : "—") + '</dd><dt>10L 물통 충전</dt><dd>' + (medF > 0 ? S.fmtSec(window.WLC_HYD.fillTime(10, medF)) : "—") + '</dd><dt>10분 사용량</dt><dd>' + S.fmt(medF * 10, 0) + ' L</dd><dt>저장 위치</dt><dd>이 브라우저에만 저장 (서버 전송 없음)</dd></dl>' +
        '<div class="act-grid" style="margin-top:16px">' +
        '  <button type="button" class="btn pri" id="mSave">측정 기록 저장하기</button>' +
        '  <a class="btn ghost" data-nav="/experience?flow=' + S.fmt(medF, 1) + (ms.apt ? "&apt=" + encodeURIComponent(ms.apt) : "") + '" href="' + S.href("/experience?flow=" + S.fmt(medF, 1) + (ms.apt ? "&apt=" + encodeURIComponent(ms.apt) : "")) + '">3D로 체험하기</a>' +
        '  <button type="button" class="btn ghost" id="mCmp">현재 집과 비교하기</button>' +
        '  <button type="button" class="btn tonal" id="mAgain">다시 측정하기</button>' +
        '</div>' +
        '<p class="note" style="margin-top:12px">저장하지 않아도 이 화면의 계산은 그대로 볼 수 있어요. 저장한 측정값은 이 기기의 3D 체험·비교·단지 정보에 ' + S.badge("real", "실제 측정") + ' 배지로 표시됩니다. 단지 전체나 다른 세대의 대푯값은 아닙니다.</p>';
      S.$("#mSave", card).addEventListener("click", function () {
        S.addMeasure({ apt: ms.apt || "", place: ms.place, cap: ms.capL, cond: { water: ms.water, open: ms.open, use: ms.use }, seconds: Math.round(medS * 100) / 100, flow: Math.round(medF * 100) / 100, runs: flows });
        ms.saved = true;
        this.textContent = "저장됨 ✓"; this.disabled = true;
        S.toast("측정 기록을 이 브라우저에 저장했습니다.");
      });
      S.$("#mCmp", card).addEventListener("click", function () {
        if (ms.apt) { S.setCurrent(ms.apt); S.nav("/compare?a=apt:" + encodeURIComponent(ms.apt)); }
        else S.nav("/compare?fa=" + S.fmt(medF, 1));
      });
      S.$("#mAgain", card).addEventListener("click", function () { ms.runs = []; ms.elapsed = 0; ms.saved = false; ms.step = 4; draw(); });
    }

    function draw() {
      if (ms.step !== 4) { stopTick(); if (scene) { try { scene.dispose(); } catch (e) {} scene = null; } }
      paintSteps();
      if (ms.step === 1) step1(); else if (ms.step === 2) step2(); else if (ms.step === 3) step3(); else if (ms.step === 4) step4(); else step5();
      var top = S.$("#mCard", view).getBoundingClientRect().top + window.scrollY - 90;
      if (top > 0 && window.scrollY > top) window.scrollTo({ top: Math.max(0, top), behavior: S.motion() ? "smooth" : "auto" });
    }
    draw();
    void raf;
  }

  S.route("/measure", {
    name: "measure", title: "직접 측정", render: render, match: ["/measure"],
    unmount: function () {
      alive = false; if (ms) { ms.running = false; if (ms.raf) cancelAnimationFrame(ms.raf); ms.raf = 0; }
      if (raf) cancelAnimationFrame(raf); raf = 0;
      if (scene) { try { scene.dispose(); } catch (e) {} scene = null; }
    }
  });
})();
