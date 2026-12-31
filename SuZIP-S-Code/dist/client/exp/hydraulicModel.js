/* Water Living Check 3D — hydraulicModel.js
   수리 계산(가상 조건): Darcy–Weisbach 마찰손실 + Swamee–Jain 마찰계수 근사.
   - 기존 AI 추론·3D(sim3d.js)의 가정과 동일: 층고 2.8 m, 세대당 동시 사용 8 L/min, 관 거칠기 기본 0.05 mm, 수평 배관 8 m, 국부손실 K=1.5.
   - 모든 가정값은 '가상'이며 화면에 표시한다. 실제 단지의 측정값이 아니다. */
(function () {
  "use strict";
  var HYD = { FH: 2.8, RHO: 998, MU: 1.002e-3, G: 9.81, QHH: 8, KLOCAL: 1.5, HORIZ: 8 };
  var GL = 9.81;

  // 공급압력(MPa) ↔ 수두(m): P = ρ g H
  function headFromMpa(mpa) { return mpa * 1e6 / (HYD.RHO * GL); }
  function mpaFromHead(m) { return m * HYD.RHO * GL / 1e6; }
  function kpaFromHead(m) { return m * HYD.RHO * GL / 1000; }

  function frictionFactor(Re, epsMM, D) {
    var EPS = Math.max(0, epsMM) * 1e-3;
    if (Re < 2300) return 64 / Math.max(Re, 1e-9);
    return 0.25 / Math.pow(Math.log10(EPS / (3.7 * D) + 5.74 / Math.pow(Re, 0.9)), 2);
  }

  // 아파트 층별 가용수두(가상 모델) — sim3d.js와 동일한 식
  function headAt(m, fl, epsMM) {
    var mode = m.mode === "unknown" ? "booster" : m.mode;
    var D = Math.max(0.01, m.dPipe / 1000);
    var Qlpm = m.users * HYD.QHH, Q = Qlpm / 60000, A = Math.PI * D * D / 4, v = Q / A;
    var Re = HYD.RHO * v * D / HYD.MU;
    var f = frictionFactor(Re, epsMM === undefined ? 0.05 : epsMM, D);
    var z = fl * HYD.FH, L, Hsrc;
    if (mode === "elevated") {
      Hsrc = (m.floors + 0.9) * HYD.FH + 1.2;
      L = Math.max(1, Hsrc - z) + HYD.HORIZ;
    } else {
      L = z + HYD.HORIZ;
      var supply = m.supplyMode === "measured" ? m.supplyVal : (m.supplyVal || 40);
      var pf = m.pumpState === "stop" ? 0 : m.pumpState === "degraded" ? 0.5 : 1;
      Hsrc = supply + (mode === "booster" ? (m.pumpHead || 0) * pf : 0);
    }
    var hf = f * (L / D) * (v * v / (2 * GL));
    var hm = HYD.KLOCAL * (v * v / (2 * GL));
    return { H: Hsrc - z - hf - hm, z: z, L: L, v: v, Re: Re, f: f, hf: hf, hm: hm, Hsrc: Hsrc, Qlpm: Qlpm, D: D, mode: mode };
  }
  function computeAll(m, epsMM) {
    var arr = [], N = m.floors, fl;
    for (fl = 1; fl <= N; fl++) arr.push(headAt(m, fl, epsMM));
    var mx = Math.max.apply(null, arr.map(function (x) { return x.H; }));
    var mn = Math.min.apply(null, arr.map(function (x) { return x.H; }));
    arr.forEach(function (x) { x.t = (mx - mn) > 1e-6 ? (x.H - mn) / (mx - mn) : 1; });
    return { floors: arr, sel: arr[Math.max(0, Math.min(N - 1, (m.floor || 1) - 1))] };
  }
  // 경과연수에 따른 배관 거칠기 가정(가상): ε = min(0.35, 0.05 + 0.01×연수) mm
  function epsForAge(age) {
    if (age === null || age === undefined) return 0.05;
    return Math.min(0.35, Math.round((0.05 + 0.01 * Math.max(0, age)) * 1000) / 1000);
  }

  /* 샤워기 유량-수압: 수도기구 특성 q ∝ √P (임의 배수 아님 · 하나의 '가상 체험 샤워기 모델'의 계수)
     기준점: 이 샤워기 모델은 0.20 MPa에서 9.0 L/min (가상 예시) → K = 9.0 / √0.20 = 20.125 L/min/√MPa */
  var SHOWER_K = 9.0 / Math.sqrt(0.20);
  function showerFlowFromMpa(mpa) { return SHOWER_K * Math.sqrt(Math.max(0, mpa)); }
  function showerMpaFromFlow(lpm) { return Math.pow(Math.max(0, lpm) / SHOWER_K, 2); }

  /* 물통 충전(SCENE 04) — 요청된 공식 그대로 */
  function fillTime(capacityLiter, flowRate) { // 초
    if (!(flowRate > 0)) return Infinity;
    return (capacityLiter / flowRate) * 60;
  }
  function currentVolume(capacityLiter, flowRate, elapsedSeconds) {
    if (!(flowRate > 0)) return 0;
    return Math.min(capacityLiter, flowRate * elapsedSeconds / 60);
  }

  /* 배관 상태(SCENE 05) — Darcy–Weisbach
     - 모드 A '동일 유량 조건': 목표 유량 Q 고정 → v, Re, f, hf(압력손실) 계산 → 필요한 공급수두 확인
     - 모드 B '동일 공급압력 조건': 공급압력 고정 → 달성 가능한 유량을 이분법으로 계산(H = 공급 − 손실 = 0 되는 Q) */
  function pipeLoss(opts) { // opts: {Qlpm, Dmm, Lm, epsMM, K}
    var D = Math.max(0.005, opts.Dmm / 1000), L = Math.max(0.1, opts.Lm);
    var Q = Math.max(0, opts.Qlpm) / 60000, A = Math.PI * D * D / 4, v = Q / A;
    var Re = HYD.RHO * v * D / HYD.MU;
    var f = frictionFactor(Re, opts.epsMM, D);
    var K = opts.K === undefined ? HYD.KLOCAL : opts.K;
    var hf = f * (L / D) * (v * v / (2 * GL));
    var hm = K * (v * v / (2 * GL));
    return { D: D, L: L, v: v, Re: Re, f: f, hf: hf, hm: hm, total: hf + hm, Qlpm: Math.max(0, opts.Qlpm) };
  }
  function maxFlowAtSupply(opts) { // opts: {supplyMpa, Dmm, Lm, epsMM, elevM, K} → 유량 L/min
    var H0 = headFromMpa(opts.supplyMpa) - (opts.elevM || 0);
    if (!(H0 > 0)) return 0;
    var lo = 0, hi = 5000, i;
    for (i = 0; i < 60; i++) {
      var mid = (lo + hi) / 2;
      var r = pipeLoss({ Qlpm: mid, Dmm: opts.Dmm, Lm: opts.Lm, epsMM: opts.epsMM, K: opts.K });
      if (r.total <= H0) lo = mid; else hi = mid;
    }
    return lo;
  }

  window.WLC_HYD = {
    HYD: HYD, GL: GL, SHOWER_K: SHOWER_K,
    headFromMpa: headFromMpa, mpaFromHead: mpaFromHead, kpaFromHead: kpaFromHead,
    frictionFactor: frictionFactor, headAt: headAt, computeAll: computeAll, epsForAge: epsForAge,
    showerFlowFromMpa: showerFlowFromMpa, showerMpaFromFlow: showerMpaFromFlow,
    fillTime: fillTime, currentVolume: currentVolume, pipeLoss: pipeLoss, maxFlowAtSupply: maxFlowAtSupply
  };
})();
