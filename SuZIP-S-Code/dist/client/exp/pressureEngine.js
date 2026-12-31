/* Water Living Check 3D — pressureEngine.js
   '물이 잘 나오는지' 해석(가상 조건 기준) + 수압·유량·사용량 환산.
   - 상대 세기 jr = √(H층 / H1층) (수도기구 특성 q∝√H의 상대 지표, L/min 아님)
   - 결과 문구는 이해하기 쉬운 표현으로 바꾼다. 실제 수압 측정값이 아니다. */
(function () {
  "use strict";
  var HY = window.WLC_HYD;

  function tierOf(jr, H) {
    if (!(H > 0)) return { cls: "bad", word: "가상 계산상 물이 나오지 않음", short: "공급 불가" };
    if (jr >= 0.8) return { cls: "good", word: "물이 잘 나오는 편", short: "잘 나옴" };
    if (jr >= 0.6) return { cls: "mid", word: "보통으로 나오는 편", short: "보통" };
    if (jr >= 0.35) return { cls: "low", word: "물줄기가 약한 편", short: "약함" };
    return { cls: "bad", word: "물줄기가 매우 약함", short: "매우 약함" };
  }

  /* 아파트 모델(가상)을 만들고 선택 층 결과를 계산 */
  function evaluate(apt, opts) {
    opts = opts || {};
    var age = opts.age;
    var eps = (opts.ageReflect === false) ? 0.05 : HY.epsForAge(age);
    var m = {
      floors: opts.floors || 15, floor: opts.floor || 1, mode: opts.mode || "unknown",
      dPipe: opts.dPipe || 50, pumpHead: opts.pumpHead === undefined ? 30 : opts.pumpHead,
      pumpState: "normal", supplyMode: "unset", supplyVal: 40, users: opts.users || 6
    };
    var all = HY.computeAll(m, eps);
    var f1 = all.floors[0].H, sel = all.sel;
    var jr = (f1 > 1e-6 && sel.H > 0) ? Math.min(1, Math.sqrt(sel.H / f1)) : 0;
    return { model: m, eps: eps, all: all, sel: sel, jr: jr, tier: tierOf(jr, sel.H), floor: m.floor, floors: m.floors };
  }

  /* 샤워기 체험 지표 (flow L/min, minutes 사용시간) */
  function showerMetrics(flowLpm, minutes) {
    var f = Math.max(0, flowLpm || 0), min = Math.max(0, minutes || 0);
    return {
      flow: f,
      fill10s: f > 0 ? HY.fillTime(10, f) : Infinity,          // 10L 충전 시간(초)
      use10minL: f * min,                                       // 사용 시간 동안 사용량(L)
      bottles2L: (f * min) / 2,                                 // 2L 생수병 환산(개)
      perMinL: f
    };
  }
  function fmtSec(sec) {
    if (!isFinite(sec)) return "충전 불가";
    if (sec >= 60) { var m = Math.floor(sec / 60); return m + "분 " + (sec - m * 60).toFixed(1) + "초"; }
    return sec.toFixed(1) + "초";
  }

  window.WLC_PRESS = { tierOf: tierOf, evaluate: evaluate, showerMetrics: showerMetrics, fmtSec: fmtSec };
})();
