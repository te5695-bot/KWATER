/* Water Living Check — AI 물관리 추론 + Three.js 3D 시뮬레이션 (오프라인 classic script)
   - 데이터 4분류: 실제측정(real/초록) · 공식자료(off/파랑) · 근거기반추론(inf/주황) · 가상시뮬레이션(sim/보라)
   - 공개정보에 없는 값은 임의로 만들지 않고 '가상 설정'으로 표시한다.
   - 규칙 개발 사례(CASE01~06)를 독립 검증에 재사용하지 않으며, 검증 미수행 지표는 '미산출'로 표시한다. */
(function () {
  "use strict";
  var T = window.THREE;
  var APT = window.WLC_APT || [];
  var HIST = window.WLC_HIST || { cats: [], by: {} };
  var CASES = window.WLC_CASES || { cases: [], candidates: [], meta: {} };
  var META = window.WLC_META || {};
  var I = { CODE: 0, NAME: 1, SIDO: 2, SGG: 3, EMD: 4, LAT: 5, LON: 6, USE: 7, HH: 8, DONG: 9, HEAT: 10, CORR: 11, MGMT: 12, SALE: 13, CAT: 14, PHONE: 15, ROAD: 16, JIBUN: 17, BUILDER: 18, REC: 19, SIG: 20 };
  var NOWY = 2026;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var fmt = function (n) { if (n === null || n === undefined || isNaN(n)) return "-"; return (+n).toLocaleString("ko-KR"); };
  function n1(x) { return (Math.round(x * 10) / 10).toFixed(1); }
  function n2(x) { return (Math.round(x * 100) / 100).toFixed(2); }

  var aptMap = new Map();
  APT.forEach(function (a) { aptMap.set(a[I.CODE], a); });
  function findApt(code) { return aptMap.get(code); }
  function ageOf(a) { var y = +(String(a[I.USE] || "").slice(0, 4)); return isFinite(y) && y > 1900 ? NOWY - y : null; }

  /* =====================================================================
     1. 수리 계산 (기능 B) — 가용수두 = 공급수두 + 펌프양정 − 높이차 − 마찰손실 − 국부손실
        Darcy-Weisbach, Swamee-Jain 마찰계수 근사. 가정값은 모두 화면에 '가상'으로 표시.
     ===================================================================== */
  var HYD = { FH: 2.8, RHO: 998, MU: 1.002e-3, G: 9.81, EPS: 0.05e-3, QHH: 8, KLOCAL: 1.5, HORIZ: 8 };
  var MODE_NAME = { booster: "부스터(가압펌프) 가압", elevated: "고가수조(옥상 물탱크)", direct: "직결급수" };
  function dispMode(m) { return m.mode === "unknown" ? "booster" : m.mode; }
  function modeText(m) { return m.mode === "unknown" ? "미확인 → 가상 예시: 부스터" : MODE_NAME[m.mode] + " (가상 설정)"; }
  function pumpFactor(s) { return s === "stop" ? 0 : s === "degraded" ? 0.5 : 1; }
  function supplyOf(m) { return m.supplyMode === "unset" ? 40 : m.supplyVal; }
  function headAt(m, fl, epsMM) {
    var mode = dispMode(m);
    var D = Math.max(0.01, m.dPipe / 1000);
    var Qlpm = m.users * HYD.QHH, Q = Qlpm / 60000, A = Math.PI * D * D / 4, v = Q / A;
    var Re = HYD.RHO * v * D / HYD.MU;
    var EPS = (epsMM === undefined ? 0.05 : epsMM) * 1e-3; // 관 거칠기(mm → m). 기본 0.05mm, 단지 비교에서 연식 가정 시 변경(가상)
    var f = Re < 2300 ? 64 / Math.max(Re, 1e-9) : 0.25 / Math.pow(Math.log10(EPS / (3.7 * D) + 5.74 / Math.pow(Re, 0.9)), 2);
    var z = fl * HYD.FH, L, Hsrc;
    if (mode === "elevated") {
      Hsrc = (m.floors + 0.9) * HYD.FH + 1.2;
      L = Math.max(1, Hsrc - z) + HYD.HORIZ;
    } else {
      L = z + HYD.HORIZ;
      Hsrc = supplyOf(m) + (mode === "booster" ? m.pumpHead * pumpFactor(m.pumpState) : 0);
    }
    var hf = f * (L / D) * (v * v / (2 * HYD.G));
    var hm = HYD.KLOCAL * (v * v / (2 * HYD.G));
    return { H: Hsrc - z - hf - hm, z: z, L: L, v: v, Re: Re, f: f, hf: hf, hm: hm, Hsrc: Hsrc, Qlpm: Qlpm, D: D, mode: mode };
  }
  function computeAll(m, epsMM) {
    var arr = [], N = m.floors, fl;
    for (fl = 1; fl <= N; fl++) arr.push(headAt(m, fl, epsMM));
    var mx = Math.max.apply(null, arr.map(function (x) { return x.H; }));
    var mn = Math.min.apply(null, arr.map(function (x) { return x.H; }));
    arr.forEach(function (x) { x.t = (mx - mn) > 1e-6 ? (x.H - mn) / (mx - mn) : 1; });
    return { floors: arr, sel: arr[Math.max(0, Math.min(N - 1, m.floor - 1))] };
  }
  // 단지 비교용: 사용승인 후 경과연수에 따른 배관 거칠기 가정(가상 가정, 실제 배관 상태 아님)
  function epsForAge(age) { if (age === null || age === undefined) return 0.05; return Math.min(0.35, Math.round((0.05 + 0.01 * Math.max(0, age)) * 1000) / 1000); }
  // 현재 선택 단지에 적용할 배관 거칠기(mm, 가상). 연식 반영=사용승인 경과연수로 가정, 끔=기본 0.05mm
  function curEps() { var a = currentApt(); return (state.ageReflect && a) ? epsForAge(ageOf(a)) : 0.05; }
  // 물줄기 세기(상대) → 이해하기 쉬운 표현 (가상 조건 기준)
  function tierOf(jr, H) {
    if (!(H > 0)) return { cls: "bad", word: "가상 계산상 물이 나오지 않음" };
    if (jr >= 0.8) return { cls: "good", word: "물이 잘 나오는 편" };
    if (jr >= 0.6) return { cls: "mid", word: "보통으로 나오는 편" };
    if (jr >= 0.35) return { cls: "low", word: "물줄기가 약한 편" };
    return { cls: "bad", word: "물줄기가 매우 약함" };
  }
  function kpa(H) { return H * HYD.RHO * HYD.G / 1000; }        // mH2O → kPa
  function kgf(H) { return H * HYD.RHO * HYD.G / 1000 / 98.0665; } // mH2O → kgf/cm²

  /* =====================================================================
     2. 상태
     ===================================================================== */
  function defaultModel() {
    return { floors: 15, floor: 3, mode: "unknown", dPipe: 50, pumpHead: 30, pumpState: "normal", supplyMode: "unset", supplyVal: 40, users: 6, wallTransparent: true, pipeHighlight: false, flow: true, compare: false, autoRotate: false };
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  var state = {
    code: null, tab: "build", model: defaultModel(), baseline: defaultModel(),
    obs: {}, ruleSel: "R1",
    shower: { A: { mode: "measured", flow: "", cap: "2", sec: "", vflow: 8 }, B: { mode: "virtual", flow: "", cap: "2", sec: "", vflow: 8 } },
    quality: { stage: 0, anim: "normal" },
    shirt: null,
    cmpCodes: [], ageReflect: true
  };
  function resetObs() { state.obs = {}; }
  function currentApt() { return state.code ? findApt(state.code) : null; }

  /* =====================================================================
     3. 추론 규칙 (CASE01~06 원문 규칙 그대로)
     ===================================================================== */
  var RULES = [
    { id: "R1", caseId: "CASE01", name: "직결 전환·관경 부족형 상층 수압 저하",
      conds: [
        { key: "extOK", label: "외부 공급압력 정상" },
        { key: "upperRepeat", label: "상층부에서 반복적인 급수 불편 발생" },
        { key: "direct", label: "직결급수 방식", auto: true },
        { key: "pipeCap", label: "급수관 공급능력 부족을 뒷받침하는 자료 존재" }
      ],
      then: "건물 내부 급수설비 및 관경 적정성 점검 권장",
      cause: "건물 내부 급수설비·인입관경 부족 가능성", segment: "건물 내부 급수설비·관경" },
    { id: "R2", caseId: "CASE02", name: "공용 가압설비(급수펌프) 고장",
      conds: [
        { key: "multiOutage", label: "동일 단지 다수 세대에서 급수 중단" },
        { key: "extOK", label: "외부 공급 정상" },
        { key: "ownBoost", label: "자체 가압설비 사용", auto: true }
      ],
      then: "공용 급수펌프와 전원 및 공용설비 점검 우선",
      cause: "공용 급수펌프·전원 등 공용 가압설비 이상 가능성", segment: "공용 가압설비" },
    { id: "R3", caseId: "CASE03", name: "외부 관망 침전물 이동에 따른 탁수",
      conds: [
        { key: "internalTurbid", label: "아파트 내부 탁수 발생" },
        { key: "extTurbidUp", label: "동일 공급계통 외부 탁도 상승" },
        { key: "nearbyWork", label: "인근 관련 공사 이력 존재" }
      ],
      then: "외부 관망 침전물 이동 가능성 검토",
      cause: "외부 공급관망 침전물 이동(인근 공사 진동 등) 가능성", segment: "외부 공급관망" },
    { id: "R4", caseId: "CASE04", name: "공통 공급시설(배수지 등) 영향 냄새",
      conds: [
        { key: "multiOdor", label: "여러 건물에서 동시다발적 냄새 민원 발생" },
        { key: "sameSubstance", label: "공급시설과 수도꼭지에서 동일 물질 검출" },
        { key: "sameSystem", label: "공급계통 일치" }
      ],
      then: "공통 공급시설 영향 가능성 우선 조사",
      cause: "공통 공급시설(정수장·배수지) 영향 가능성", segment: "공통 공급시설" },
    { id: "R5", caseId: "CASE05", name: "건물 내부 배관·급수설비 영향",
      conds: [
        { key: "inletNormal", label: "건물 유입부 검사 결과 정상" },
        { key: "internalExceed", label: "건물 내부 동일 항목 이상 검출" }
      ],
      then: "건물 내부 배관 및 급수설비 영향 가능성 검토",
      cause: "건물 내부 배관·급수설비 영향 가능성(방수공사 유기용제 침투 등)", segment: "건물 내부 배관·급수설비" },
    { id: "R6", caseId: "CASE06", name: "필터 변색만 있고 수질 이상 미확인",
      conds: [
        { key: "filterOnly", label: "필터 변색만 존재" },
        { key: "tapNotAbnormal", label: "실제 사용 지점의 수질 이상이 확인되지 않음" }
      ],
      then: "음용 안전성 판단 보류, 공식 수질검사 안내",
      cause: "수도 수질 이상 미확인(세대 내부 정수기 필터 변색)", segment: "세대 내부 정수기(필터)" }
  ];
  var RULE_BY_ID = {}; RULES.forEach(function (r) { RULE_BY_ID[r.id] = r; });
  var CASE_BY_ID = {}; (CASES.cases || []).forEach(function (c) { CASE_BY_ID[c.id] = c; });

  function autoVal(key) {
    var m = state.model;
    if (key === "direct") return m.mode === "unknown" ? null : m.mode === "direct";
    if (key === "ownBoost") return m.mode === "unknown" ? null : (m.mode === "booster" || m.mode === "elevated");
    return null;
  }
  function condVal(c) { return c.auto ? autoVal(c.key) : (state.obs[c.key] === undefined ? null : state.obs[c.key]); }
  function evalRule(rule) {
    var vals = rule.conds.map(condVal);
    var yes = vals.filter(function (v) { return v === true; }).length;
    var no = vals.filter(function (v) { return v === false; }).length;
    var unk = vals.filter(function (v) { return v === null; }).length;
    var status = no > 0 ? "no" : (yes === rule.conds.length ? "match" : "pending");
    return { rule: rule, vals: vals, yes: yes, no: no, unk: unk, status: status };
  }
  function evalAll() { return RULES.map(evalRule); }

  /* =====================================================================
     4. 추론 결과 8항목
     ===================================================================== */
  function currentRecords() { var a = currentApt(); return a ? (HIST.by[a[I.CODE]] || null) : null; }
  function catCount(name) { var d = currentRecords(); if (!d) return 0; var i = HIST.cats.indexOf(name); return i >= 0 ? (d.c[i] || 0) : 0; }
  function wqOfSido(a) {
    try { return META.coverage && META.coverage.waterQuality && META.coverage.waterQuality.bySido ? META.coverage.waterQuality.bySido[a[I.SIDO]] : null; } catch (e) { return null; }
  }
  function infer() {
    var a = currentApt(), d = currentRecords(), ev = evalAll();
    var matched = ev.filter(function (e) { return e.status === "match"; });
    var pending = ev.filter(function (e) { return e.status === "pending"; });
    var failed = ev.filter(function (e) { return e.status === "no"; });

    /* 1. 확인된 사실 */
    var facts = [];
    if (a) {
      facts.push("단지명: " + a[I.NAME] + " (K-apt " + a[I.CODE] + ")");
      facts.push("소재지: " + [a[I.SIDO], a[I.SGG], a[I.EMD]].join(" "));
      facts.push("사용승인일: " + (a[I.USE] || "미확인") + (ageOf(a) !== null ? " (" + ageOf(a) + "년 경과)" : ""));
      facts.push("세대수: " + (a[I.HH] ? fmt(a[I.HH]) + "세대" : "미확인") + " · 동수: " + (a[I.DONG] ? a[I.DONG] + "개동" : "미확인"));
      facts.push("난방방식: " + (a[I.HEAT] || "미확인") + " · 복도유형: " + (a[I.CORR] || "미확인") + " · 분양형태: " + (a[I.SALE] || "미확인"));
      facts.push("수도시설 관련 공개 기록: " + (d && d.n ? fmt(d.n) + "건 (저수조 " + catCount("저수조") + " · 급수펌프 " + catCount("급수펌프") + " · 누수 " + catCount("누수") + " · 급수배관 " + catCount("급수배관") + " · 수질·세척 " + catCount("수질·세척") + " · 계량기·동파 " + catCount("계량기·동파") + ")" : "검색된 기록 없음"));
    } else {
      facts.push("단지가 선택되지 않음 — 상단에서 실제 단지를 검색하세요.");
    }
    facts.push("급수방식: 미확인(K-apt 미제공) · 최고층: 미확인 → 3D 모델은 보라색 '가상 설정' 사용");
    Object.keys(state.obs).forEach(function (k) {
      if (state.obs[k] !== null && state.obs[k] !== undefined) {
        var lab = ""; RULES.forEach(function (r) { r.conds.forEach(function (c) { if (c.key === k && !lab) lab = c.label; }); });
        facts.push("사용자 확인(" + lab + "): " + (state.obs[k] ? "예" : "아니오"));
      }
    });

    /* 2. 사용된 데이터 */
    var rows = [];
    rows.push(["K-apt 단지 기본정보(명칭·주소·사용승인·세대수·동수·난방·복도)", a ? "확인됨" : "단지 미선택", "off"]);
    rows.push(["K-apt 공개 기록(입찰공고·수의계약 키워드 검색)", d && d.n ? fmt(d.n) + "건" : "0건(미검색)", "off"]);
    rows.push(["급수방식·최고층", "미확보(K-apt 미제공) → 가상 설정: " + modelSummary(), "sim"]);
    rows.push(["공급압력", state.model.supplyMode === "measured" ? "실측 입력 " + state.model.supplyVal + " m (" + n1(kpa(state.model.supplyVal)) + " kPa)" : state.model.supplyMode === "virtual" ? "가상 설정 " + state.model.supplyVal + " m" : "미입력(내부 상대 계산에만 가상 40 m 사용)", state.model.supplyMode === "measured" ? "real" : "sim"]);
    rows.push(["배관 관경·길이·동시사용량·층고·국부손실계수", "가상 설정(관경 " + state.model.dPipe + "mm · 동시사용 " + state.model.users + "세대 · 층고 2.8m · K=1.5)", "sim"]);
    var wq = a ? wqOfSido(a) : null;
    rows.push(["정수장 수질(" + (a ? a[I.SIDO] : "-") + " 평균)", wq ? "탁도 " + wq.avg.tb + " NTU · 잔류염소 " + wq.avg.cl + " mg/L (2025, K-water 정수장 평균 — 이 단지 수질 아님)" : "해당 시도 자료 없음", "off"]);
    rows.push(["국내 실제 사례 DB", (CASES.cases || []).length + "건(원본 확인) + 검증 후보 " + (CASES.candidates || []).length + "건", "off"]);
    rows.push(["지역 단수·동파 이력 / 단지 수압·수질 측정값", "미확보", "na"]);

    /* 3. 적용한 추론규칙 */
    /* 4. 원인 후보 */
    var causes = matched.map(function (e) { return { id: e.rule.id, caseId: e.rule.caseId, cause: e.rule.cause, then: e.rule.then, segment: e.rule.segment }; });

    /* 5. 국내 실제 근거 사례 (매칭된 규칙 사례 우선, 없으면 전체 참고) */
    var evCases = (matched.length ? matched : []).map(function (e) { return CASE_BY_ID[e.rule.caseId]; }).filter(Boolean);
    var refCases = (CASES.cases || []).filter(function (c) { return evCases.indexOf(c) < 0; });

    /* 6. 반대 가능성·대체 원인 */
    var alts = [];
    matched.forEach(function (e) {
      var c = CASE_BY_ID[e.rule.caseId];
      if (c && c.corrections) c.corrections.forEach(function (t) { alts.push(c.id + " 원문 주의: " + t); });
      if (c && c.unknown && c.unknown.length) alts.push(c.id + " 사례에서 확인되지 않은 것: " + c.unknown.join(" / "));
    });
    pending.forEach(function (e) { alts.push(e.rule.id + " 대체 후보(미확인 조건 " + e.unk + "개): " + e.rule.cause); });
    if (failed.length) alts.push("입력 조건상 성립하지 않은 규칙: " + failed.map(function (e) { return e.rule.id; }).join(", "));
    if (!alts.length) alts.push("현재 입력 조건만으로는 대체 원인을 좁힐 수 없음 — 실제 측정 필요");

    /* 7. 추가 확인 필요사항 */
    var checks = [];
    ev.forEach(function (e) {
      if (e.status !== "match") e.rule.conds.forEach(function (c, i) { if (e.vals[i] === null && !c.auto) checks.push(e.rule.id + " 조건 확인: " + c.label); });
    });
    if (a) {
      checks.push("계량기 입구(외부 공급) 수압 실측 — 정상 범위 여부");
      checks.push("선택 층 수도꼭지 수압·유량을 동시 사용 조건에서 직접 측정");
      checks.push("급수방식(직결/고가수조/부스터) · 저수조 · 가압펌프 유무를 관리사무소에 확인");
      checks.push("최근 급수펌프 점검·교체일과 예비펌프 유무");
      checks.push("저수조 청소·수질검사 최근 일자와 결과");
      checks.push("인입급수관·옥내 급수배관 관경 및 교체 이력");
      if (catCount("급수펌프") > 0) checks.push("공개 기록의 급수펌프 계약(" + catCount("급수펌프") + "건) 실제 완료 여부");
      if (catCount("저수조") > 0) checks.push("공개 기록의 저수조 계약(" + catCount("저수조") + "건) 범위·완료 여부");
    }
    checks = checks.filter(function (v, i, arr) { return arr.indexOf(v) === i; });

    /* 8. 판단 보류 사유 */
    var holds = [];
    if (!matched.length) {
      holds.push("성립한 규칙 없음 — 미확인 조건이 있는 규칙 " + pending.length + "개");
      ev.forEach(function (e) {
        if (e.status === "pending") holds.push(e.rule.id + " 보류: " + e.rule.conds.filter(function (c, i) { return e.vals[i] === null; }).map(function (c) { return c.label; }).join(", ") + " 미확인");
      });
    } else {
      holds.push("규칙은 성립했지만 이는 '근거 기반 추론'이며 실제 원인·수압을 확정하지 않음(확률 아님)");
    }
    holds.push("공개정보에 급수방식·최고층·수압·수질 측정값이 없어 절대 수압·수질은 판단하지 않음");
    if (!a) holds.push("단지 미선택");

    var verdict;
    if (matched.length) verdict = { cls: "inf", text: "근거 기반 추론: 원인 후보 " + matched.length + "개 (현장 확인 필요, 확률 아님)" };
    else if (pending.length) verdict = { cls: "na", text: "판단 보류 (미확인 조건이 있어 규칙을 확정할 수 없음)" };
    else verdict = { cls: "na", text: "입력 조건 기준으로는 해당 규칙 성립 안 함" };

    return { a: a, d: d, ev: ev, matched: matched, pending: pending, failed: failed, facts: facts, dataRows: rows, causes: causes, evCases: evCases, refCases: refCases, alts: alts, checks: checks, holds: holds, verdict: verdict };
  }
  function modelSummary() {
    var m = state.model;
    return m.floors + "층 · " + MODE_NAME[dispMode(m)] + " · 관경 " + m.dPipe + "mm · 동시사용 " + m.users + "세대";
  }
  function badge(cls, txt) {
    var names = { real: "실제 측정", off: "공식 자료", inf: "근거 기반 추론", sim: "가상 시뮬레이션", na: "미확보", user: "사용자 입력" };
    return '<span class="d4 ' + cls + '">' + esc(txt || names[cls] || cls) + "</span>";
  }

  /* =====================================================================
     5. Three.js 공통 도구
     ===================================================================== */
  var VIEWS = {};
  function hasWebGL() {
    try { var c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl"))); } catch (e) { return false; }
  }
  function makeView(hostId) {
    var host = document.getElementById(hostId);
    if (!host) return null;
    var canvas = document.createElement("canvas"); canvas.className = "s3cv"; host.appendChild(canvas);
    var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x0b1b33, 1);
    if (T.sRGBEncoding !== undefined) renderer.outputEncoding = T.sRGBEncoding;
    var scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff, 0x1e293b, 1.0));
    var dl = new T.DirectionalLight(0xffffff, 0.7); dl.position.set(8, 16, 10); scene.add(dl);
    var camera = new T.PerspectiveCamera(38, 1, 0.1, 600);
    return { host: host, canvas: canvas, renderer: renderer, scene: scene, camera: camera, ready: false, active: false, w: 0, h: 0,
      resize: function () {
        var w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return false;
        if (w !== this.w || h !== this.h) { this.w = w; this.h = h; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
        return true;
      } };
  }
  function MiniOrbit(dom, o) {
    o = o || {};
    this.az = o.az === undefined ? 0.75 : o.az; this.el = o.el === undefined ? 1.1 : o.el; this.dist = o.dist || 24;
    this.az0 = this.az; this.el0 = this.el; this.dist0 = this.dist;
    this.minDist = o.minDist || 6; this.maxDist = o.maxDist || 160; this.minEl = 0.12; this.maxEl = 1.52;
    this.target = new T.Vector3(0, o.ty || 0, 0);
    var self = this, drag = false, lx = 0, ly = 0;
    dom.addEventListener("pointerdown", function (e) { drag = true; lx = e.clientX; ly = e.clientY; if (dom.setPointerCapture) { try { dom.setPointerCapture(e.pointerId); } catch (x) {} } });
    dom.addEventListener("pointermove", function (e) { if (!drag) return; var dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; self.az -= dx * 0.008; self.el = Math.max(self.minEl, Math.min(self.maxEl, self.el - dy * 0.006)); });
    dom.addEventListener("pointerup", function (e) { drag = false; });
    dom.addEventListener("pointercancel", function () { drag = false; });
    dom.addEventListener("wheel", function (e) { e.preventDefault(); self.dist = Math.max(self.minDist, Math.min(self.maxDist, self.dist * (e.deltaY > 0 ? 1.08 : 0.925))); }, { passive: false });
  }
  MiniOrbit.prototype.apply = function (cam, autoRot) {
    if (autoRot) this.az += 0.0035;
    var st = Math.sin(this.el), ct = Math.cos(this.el);
    cam.position.set(this.target.x + this.dist * st * Math.sin(this.az), this.target.y + this.dist * ct, this.target.z + this.dist * st * Math.cos(this.az));
    cam.lookAt(this.target);
  };
  MiniOrbit.prototype.reset = function () { this.az = this.az0; this.el = this.el0; this.dist = this.dist0; };

  function labelSprite(text, opt) {
    opt = opt || {};
    var lines = String(text).split("\n");
    var fs = opt.fs || 38, pad = 16;
    var font = (opt.weight || "700") + " " + fs + "px 'Malgun Gothic','Apple SD Gothic Neo',sans-serif";
    var c = document.createElement("canvas"), ctx = c.getContext("2d");
    ctx.font = font;
    var w = 0; lines.forEach(function (l) { w = Math.max(w, ctx.measureText(l).width); });
    c.width = Math.max(40, Math.ceil(w + pad * 2)); c.height = Math.ceil(lines.length * fs * 1.26 + pad * 1.5);
    ctx = c.getContext("2d"); ctx.font = font;
    var r = 14, W = c.width, H = c.height;
    ctx.beginPath(); ctx.moveTo(r, 1); ctx.lineTo(W - r, 1); ctx.quadraticCurveTo(W - 1, 1, W - 1, r); ctx.lineTo(W - 1, H - r); ctx.quadraticCurveTo(W - 1, H - 1, W - r, H - 1); ctx.lineTo(r, H - 1); ctx.quadraticCurveTo(1, H - 1, 1, H - r); ctx.lineTo(1, r); ctx.quadraticCurveTo(1, 1, r, 1); ctx.closePath();
    ctx.fillStyle = opt.bg || "rgba(8,20,40,0.90)"; ctx.fill();
    if (opt.border) { ctx.strokeStyle = opt.border; ctx.lineWidth = 4; ctx.stroke(); }
    ctx.fillStyle = opt.color || "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    lines.forEach(function (l, i) { ctx.fillText(l, W / 2, pad * 0.75 + fs * 0.63 + i * fs * 1.26); });
    var tex = new T.CanvasTexture(c); tex.minFilter = T.LinearFilter; if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    var mat = new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    var sp = new T.Sprite(mat);
    var sc = opt.scale || 0.012;
    sp.scale.set(W * sc, H * sc, 1);
    sp.renderOrder = 30;
    return sp;
  }
  function disposeObj(o) {
    if (!o) return;
    o.traverse(function (c) {
      if (c.geometry) c.geometry.dispose();
      if (c.material) {
        var ms = Array.isArray(c.material) ? c.material : [c.material];
        ms.forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
      }
    });
  }
  function clearGroup(g) { while (g.children.length) { var c = g.children[0]; g.remove(c); disposeObj(c); } }
  function linkMesh(a, b, color, radius) {
    var dir = new T.Vector3().subVectors(b, a), len = dir.length();
    var geo = new T.CylinderGeometry(radius || 0.05, radius || 0.05, len, 6);
    var mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.85 }));
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize());
    return mesh;
  }
  function pointsCloud(count, color, size) {
    var geo = new T.BufferGeometry(), arr = new Float32Array(count * 3);
    geo.setAttribute("position", new T.BufferAttribute(arr, 3));
    var mat = new T.PointsMaterial({ color: color, size: size || 0.16, transparent: true, opacity: 0.95, sizeAttenuation: true });
    var pts = new T.Points(geo, mat);
    return { pts: pts, geo: geo, arr: arr, count: count };
  }

  /* =====================================================================
     6. 뷰 A/B : 급수구조 3D + 수압 시각화
     ===================================================================== */
  function colorForHead(hd) {
    if (hd.H <= 0) return new T.Color(0x64748b);
    return new T.Color().lerpColors(new T.Color(0x5b21b6), new T.Color(0xc4b5fd), Math.max(0, Math.min(1, hd.t)));
  }
  // lite=true: 단지 비교 3D용 간단 라벨 모드(제목·물줄기·수질만, 가상 조건 안내 라벨 생략)
  function buildOne(m, hyd, isMain, titleText, lite) {
    var g = new T.Group();
    var N = m.floors, mode = dispMode(m), W = 5, Dp = 3.2, rx = -1.95, i;
    var refs = { slabs: [], rotor: null, flow: null, spray: null, tank: null };

    var ground = new T.Mesh(new T.BoxGeometry(12, 0.07, 8), new T.MeshLambertMaterial({ color: 0x1e3a5f }));
    ground.position.set(0, -0.05, 0); g.add(ground);

    // 층 슬래브 (색 = 상대 가용수두)
    var slabGeo = new T.BoxGeometry(W, 0.07, Dp);
    for (i = 1; i <= N; i++) {
      var hd = hyd.floors[i - 1];
      var mat = new T.MeshLambertMaterial({ color: colorForHead(hd) });
      if (isMain && i === m.floor) { mat.emissive = new T.Color(0xb45309); }
      var slab = new T.Mesh(slabGeo, mat); slab.position.set(0, i, 0); g.add(slab);
    }

    // 외벽(투명/불투명)
    var shellMat = new T.MeshLambertMaterial({ color: 0x93c5fd, transparent: true, opacity: m.wallTransparent ? 0.08 : 0.42, depthWrite: false, side: T.DoubleSide });
    var shell = new T.Mesh(new T.BoxGeometry(W, N, Dp), shellMat); shell.position.y = N / 2; g.add(shell);
    var edge = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(W, N, Dp)), new T.LineBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.55 }));
    edge.position.y = N / 2; g.add(edge);

    // 배관(라이저·분기·수도꼭지)
    var pipeMat = new T.MeshLambertMaterial({ color: m.pipeHighlight ? 0xf59e0b : 0x38bdf8, emissive: new T.Color(m.pipeHighlight ? 0x7c2d12 : 0x082f49) });
    var topY = N + (mode === "elevated" ? 1.5 : 0.7);
    var riserH = topY - 0.35;
    var riser = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, riserH, 10), pipeMat); riser.position.set(rx, 0.35 + riserH / 2, 0); g.add(riser);
    var brGeo = new T.BoxGeometry(1.15, 0.055, 0.055), tapGeo = new T.BoxGeometry(0.15, 0.15, 0.15);
    for (i = 1; i <= N; i++) {
      var br = new T.Mesh(brGeo, pipeMat); br.position.set(rx + 0.62, i - 0.45, 0); g.add(br);
      var tap = new T.Mesh(tapGeo, pipeMat); tap.position.set(rx + 1.22, i - 0.45, 0); g.add(tap);
    }
    // 공급관
    var sup = new T.Mesh(new T.BoxGeometry(3.4, 0.09, 0.09), pipeMat); sup.position.set(rx - 1.75, 0.3, 0); g.add(sup);

    // 층별 물줄기 세기(상대) = √(H층 / H1층) · 수도기구 특성 q∝√H의 상대 지표(가상 시각화, L/min 아님)
    var tx = rx + 1.22, h1 = hyd.floors[0] ? hyd.floors[0].H : 0, jetInfo = [];
    for (i = 1; i <= N; i++) {
      var hh = hyd.floors[i - 1].H;
      var rr = (h1 > 1e-6 && hh > 0) ? Math.sqrt(Math.max(0, hh) / h1) : 0;
      jetInfo.push({ r: Math.max(0, Math.min(1, rr)), ty: i - 0.45, bottom: (i - 1) + 0.035, tx: tx });
    }
    refs.jetInfo = jetInfo; refs.jets = [];

    // 펌프 / 옥상 물탱크
    if (mode === "booster" || mode === "elevated") {
      var pf = pumpFactor(m.pumpState);
      var pcol = m.pumpState === "stop" ? 0xb91c1c : m.pumpState === "degraded" ? 0xd97706 : m.pumpState === "standby" ? 0x0ea5e9 : 0x7c3aed;
      var pumpG = new T.Group(); pumpG.position.set(rx - 0.85, 0.42, 0);
      var body = new T.Mesh(new T.BoxGeometry(0.72, 0.56, 0.56), new T.MeshLambertMaterial({ color: pcol })); pumpG.add(body);
      var rotor = new T.Group(); rotor.position.set(0, 0, 0.31);
      var ring = new T.Mesh(new T.TorusGeometry(0.2, 0.045, 8, 20), new T.MeshLambertMaterial({ color: 0xe2e8f0 })); rotor.add(ring);
      for (var b = 0; b < 4; b++) { var bl = new T.Mesh(new T.BoxGeometry(0.42, 0.06, 0.04), new T.MeshLambertMaterial({ color: 0xf8fafc })); bl.rotation.z = b * Math.PI / 4; rotor.add(bl); }
      pumpG.add(rotor); refs.rotor = rotor; refs.pumpState = pf;
      g.add(pumpG);
    }
    if (mode === "elevated") {
      var tank = new T.Mesh(new T.CylinderGeometry(1.15, 1.15, 1.15, 20, 1, true), new T.MeshLambertMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.35, side: T.DoubleSide }));
      tank.position.set(0, N + 0.95, 0); g.add(tank);
      var water = new T.Mesh(new T.CylinderGeometry(1.05, 1.05, 0.75, 20), new T.MeshLambertMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 }));
      water.position.set(0, N + 0.8, 0); g.add(water);
      for (var lg = 0; lg < 4; lg++) {
        var leg = new T.Mesh(new T.BoxGeometry(0.1, 0.5, 0.1), pipeMat);
        leg.position.set((lg < 2 ? -0.85 : 0.85), N + 0.25, (lg % 2 ? -0.85 : 0.85)); g.add(leg);
      }
      refs.tank = tank;
    }

    // 선택 층 강조
    if (isMain) {
      var mark = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(W + 0.2, 0.14, Dp + 0.2)), new T.LineBasicMaterial({ color: 0xfbbf24 }));
      mark.position.y = m.floor; refs.mark = mark; g.add(mark);
    }

    // 라벨
    if (lite) {
      if (titleText) { var tl0 = labelSprite(titleText, { fs: 34, bg: "rgba(8,47,73,0.94)", border: "#38bdf8", scale: 0.0098 }); tl0.position.set(0, N + 2.7, 0); g.add(tl0); }
      var wjl = jetInfo[m.floor - 1];
      var jtxt0 = (wjl && wjl.r > 0) ? ("물줄기 세기(상대) " + Math.round(wjl.r * 100) + "% · " + tierOf(wjl.r, hyd.sel.H).word + "\n√(H" + m.floor + "층/H1층) · 가상 조건") : "물줄기 없음\n(가상 계산상 공급 불가)";
      var jl0 = labelSprite(jtxt0, { fs: 26, scale: 0.0088, bg: (wjl && wjl.r > 0) ? "rgba(8,47,73,0.92)" : "rgba(71,85,105,0.92)", border: (wjl && wjl.r > 0) ? "#38bdf8" : "#94a3b8" });
      jl0.position.set(0, N + 1.15, 0); g.add(jl0);
    } else {
      if (titleText) { var tl = labelSprite(titleText, { fs: 44, bg: "rgba(180,83,9,0.92)", scale: 0.0105 }); tl.position.set(0, N + 3.0, 0); g.add(tl); }
      var flLabel = labelSprite((isMain ? "선택 " : "") + m.floor + "층", { fs: 36, bg: "rgba(180,83,9,0.92)", scale: 0.011 }); flLabel.position.set(W / 2 + 1.15, m.floor - 0.35, 0); g.add(flLabel);
      if (isMain) {
        var wj = jetInfo[m.floor - 1];
        var jtxt = (wj && wj.r > 0) ? ("물줄기 세기(상대) " + Math.round(wj.r * 100) + "%\n√(H" + m.floor + "층 / H1층) · 가상 시각화") : "물줄기 없음\n(가상 계산상 공급 불가)";
        var jl = labelSprite(jtxt, { fs: 27, scale: 0.0092, bg: (wj && wj.r > 0) ? "rgba(8,47,73,0.92)" : "rgba(71,85,105,0.92)", border: (wj && wj.r > 0) ? "#38bdf8" : "#94a3b8" });
        jl.position.set(W / 2 + 1.7, m.floor - 1.1, 0); g.add(jl);
      }
      var topLabel = labelSprite("최고 " + N + "층\n(가상 설정)", { fs: 32, scale: 0.0105 }); topLabel.position.set(W / 2 + 1.35, N + 0.45, 0); g.add(topLabel);
      var modeLbl = labelSprite("급수방식: " + modeText(m), { fs: 34, scale: 0.011, bg: "rgba(76,29,149,0.92)" }); modeLbl.position.set(0, -0.95, 0); g.add(modeLbl);
      if (mode === "booster" || mode === "elevated") {
        var pl = labelSprite(m.pumpState === "stop" ? "펌프 정지(가상)" : m.pumpState === "degraded" ? "펌프 성능 저하(가상)" : m.pumpState === "standby" ? "예비펌프 작동(가상)" : "가압펌프 작동(가상)", { fs: 30, scale: 0.0105, bg: "rgba(76,29,149,0.92)" });
        pl.position.set(rx - 1.5, 1.75, 0); g.add(pl);
      }
      if (mode === "elevated") { var tkl = labelSprite("옥상 물탱크(가상)", { fs: 32, scale: 0.0105, bg: "rgba(76,29,149,0.92)" }); tkl.position.set(0, N + 2.15, 0); g.add(tkl); }
      var sl = labelSprite("공급관(가상)", { fs: 30, scale: 0.0105 }); sl.position.set(rx - 2.7, 1.05, 0); g.add(sl);
    }

    // 물 흐름 파티클(입상관) + 층별 수도꼭지 물줄기 (비교 모드 lite에서도 물줄기 표시)
    if ((isMain || lite) && m.flow) {
      var fl = pointsCloud(130, 0x7dd3fc, 0.15); fl.top = topY; fl.down = (mode === "elevated");
      for (var pi = 0; pi < fl.count; pi++) { fl.arr[pi * 3] = rx + (Math.random() - 0.5) * 0.1; fl.arr[pi * 3 + 2] = (Math.random() - 0.5) * 0.1; }
      g.add(fl.pts); refs.flow = fl;

      // 층별 수도꼭지 물줄기(굵기·진하기 = 상대 세기)
      var jetGeo = new T.CylinderGeometry(1, 1, 1, 10, 1, true);
      var splashGeo = new T.CircleGeometry(1, 16);
      for (i = 1; i <= N; i++) {
        var ji = jetInfo[i - 1], jlen = ji.ty - 0.075 - ji.bottom;
        if (ji.r <= 0 || jlen <= 0) { refs.jets.push(null); continue; }
        var jm = new T.Mesh(jetGeo, new T.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.28 + 0.62 * ji.r, depthWrite: false }));
        var jrad = 0.022 + 0.07 * ji.r;
        jm.scale.set(jrad, jlen, jrad);
        jm.position.set(ji.tx, ji.ty - 0.075 - jlen / 2, 0);
        jm.renderOrder = 4; g.add(jm); refs.jets.push(jm);
        // 바닥에 떨어지는 물 자국
        var spl = new T.Mesh(splashGeo, new T.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.35 + 0.3 * ji.r, depthWrite: false, side: T.DoubleSide }));
        spl.rotation.x = -Math.PI / 2;
        var srad = 0.08 + 0.16 * ji.r;
        spl.scale.set(srad, srad, 1);
        spl.position.set(ji.tx, ji.bottom + 0.006, 0);
        g.add(spl);
      }
      // 층별 물방울(세기에 비례해 빠르게 떨어짐)
      var dp = pointsCloud(Math.max(90, N * 14), 0x7dd3fc, 0.14);
      dp.fl = new Int16Array(dp.count); dp.jx = new Float32Array(dp.count); dp.jz = new Float32Array(dp.count);
      for (var di = 0; di < dp.count; di++) { dp.fl[di] = (di % N) + 1; dp.jx[di] = Math.random() * 2 - 1; dp.jz[di] = Math.random() * 2 - 1; }
      g.add(dp.pts); refs.drops = dp;
      // 선택 층 물받이 컵 + 강조 물줄기
      var sf = jetInfo[m.floor - 1];
      if (sf && sf.r > 0) {
        var cup = new T.Mesh(new T.CylinderGeometry(0.2, 0.17, 0.3, 18, 1, true), new T.MeshLambertMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.4, side: T.DoubleSide }));
        cup.position.set(tx, sf.bottom + 0.15, 0); g.add(cup);
        var cupW = new T.Mesh(new T.CylinderGeometry(0.165, 0.165, 0.16, 18), new T.MeshLambertMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }));
        cupW.position.set(tx, sf.bottom + 0.085, 0); g.add(cupW);
        var sp = pointsCloud(60, 0xbae6fd, 0.15); sp.tx = tx; sp.ty = sf.ty - 0.075; sp.bot = sf.bottom; sp.r = sf.r;
        for (var si = 0; si < sp.count; si++) { sp.arr[si * 3] = sp.tx + (Math.random() - 0.5) * 0.08; sp.arr[si * 3 + 2] = (Math.random() - 0.5) * 0.08; }
        g.add(sp.pts); refs.spray = sp;
      }
    }
    return { group: g, refs: refs };
  }
  function updateFlow(refs, dt, time, speedScale) {
    var sp = speedScale || 1, arr, n, i, p;
    var f = refs.flow;
    if (f) {
      arr = f.arr; n = f.count;
      for (i = 0; i < n; i++) {
        p = ((i / n) + time * 0.32 * sp) % 1;
        arr[i * 3 + 1] = f.down ? (f.top - p * (f.top - 0.35)) : (0.35 + p * (f.top - 0.35));
      }
      f.geo.attributes.position.needsUpdate = true;
    }
    // 층별 수도꼭지 물방울
    var d = refs.drops, info = refs.jetInfo;
    if (d && info) {
      arr = d.arr; n = d.count;
      for (i = 0; i < n; i++) {
        var fi = info[d.fl[i] - 1];
        if (!fi || fi.r <= 0) { arr[i * 3 + 1] = -999; continue; }
        p = ((i / n) + time * (0.55 + 1.45 * fi.r) * sp) % 1;
        var spread = (0.05 + 0.22 * fi.r) * (0.35 + 0.9 * p);
        arr[i * 3] = fi.tx + d.jx[i] * spread;
        arr[i * 3 + 1] = (fi.ty - 0.075) - p * (fi.ty - 0.075 - fi.bottom);
        arr[i * 3 + 2] = d.jz[i] * spread;
      }
      d.geo.attributes.position.needsUpdate = true;
      if (refs.jets) {
        for (i = 0; i < refs.jets.length; i++) {
          var jm = refs.jets[i], ji = info[i];
          if (!jm || !ji) continue;
          jm.material.opacity = (0.28 + 0.62 * ji.r) * (0.9 + 0.1 * Math.sin(time * (7 + 6 * ji.r) + i * 1.7));
        }
      }
    }
    // 선택 층 강조 물줄기
    var s = refs.spray;
    if (s) {
      arr = s.arr; n = s.count;
      for (i = 0; i < n; i++) {
        p = ((i / n) + time * (0.9 + 1.3 * (s.r || 0.5)) * sp) % 1;
        var spr = (0.03 + 0.12 * (s.r || 0.5)) * (0.4 + 0.8 * p);
        arr[i * 3] = s.tx + (Math.random() - 0.5) * spr * 2;
        arr[i * 3 + 1] = s.ty - p * (s.ty - (s.bot || (s.ty - 0.5)));
        arr[i * 3 + 2] = (Math.random() - 0.5) * spr * 2;
      }
      s.geo.attributes.position.needsUpdate = true;
    }
  }

  /* =====================================================================
     7. 뷰: DOM 구성
     ===================================================================== */
  function d4legend() {
    return '<div class="s3lgd"><span>' + badge("real") + ' 초록</span><span>' + badge("off") + ' 파랑</span><span>' + badge("inf") + ' 주황</span><span>' + badge("sim") + ' 보라</span><span>' + badge("na") + ' 회색</span></div>';
  }
  function rangeRow(id, label, min, max, step) {
    return '<div class="s3r"><label for="' + id + '">' + label + '</label><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '"><span class="s3v" id="v_' + id + '"></span></div>';
  }
  function buildDomAll() {
    var head = $("#s3head");
    if (head) {
      head.innerHTML = ''
        + '<div class="s3hd"><div><h1>AI 물관리 추론 · 3D 시뮬레이션</h1>'
        + '<p class="sub"><b>내 단지를 선택하고 우리 집 층수를 고르면</b> 각 층 수도꼭지로 물이 나오는 모습(3D)과 <b>물이 잘 나오는지(상대)</b>를 바로 보여줍니다. '
        + '원인 후보 추론(국내 실제 사례 CASE 01~06의 IF/THEN 규칙)은 3D가 아닌 <b>2D 도식</b>으로 정리하고, 관측 조건 입력은 필요할 때만 쓰는 선택 항목입니다. '
        + '공개정보에 없는 값(최고층·급수방식·배관 상태)은 임의로 만들지 않고 보라색 <b>가상 설정</b>으로 표시하며, 실제 단지의 수압·수질을 측정·예측하지 않습니다.</p></div>'
        + '<div class="s3pick"><input id="s3q" placeholder="단지명·지역명 검색 (예: 율량현대산업개발, 등촌동)" autocomplete="off"><button class="btn primary" id="s3go">검색</button><div class="s3res" id="s3res"></div></div></div>'
        + '<div class="s3quick">빠른 선택(사용자 예시 단지): <button data-code="A36082012">율량현대산업개발(청주)</button><button data-code="A36784101">대원칸타빌2차(청주)</button><button data-code="A36009002">영운한진신세대(청주)</button>'
        + '<span class="s3muted">※ 세 단지의 최고층·급수방식은 공개 DB에 없어 3D에서 가상 설정으로 시작합니다.</span></div>'
        + '<div class="s3sel" id="s3sel"></div>';
    }
    var tabs = $("#s3tabs");
    if (tabs) {
      tabs.innerHTML = ''
        + '<button data-st="build" class="on">① 물 나오는 모습 3D</button>'
        + '<button data-st="infer">② 수압 추론 도식 (2D)</button>'
        + '<button data-st="shower">③ 샤워기 물줄기 체험</button>'
        + '<button data-st="quality">④ 수질 경로 3D</button>'
        + '<button data-st="compare">⑤ 단지 비교 3D</button>'
        + '<button data-st="case">⑥ 사례·검증</button>';
    }
    // ---- build view
    $("#sv-build").innerHTML = ''
      + '<div class="s3grid">'
      + '<div class="s3cw"><div class="s3canvas" id="cv-build"></div>'
      + '<div class="s3hint">드래그: 360° 회전 · 휠: 확대/축소 · 파란 물줄기 = 각 층 수도꼭지에서 나오는 물(굵기·세기 = √(H층/H1층) 상대값, 가상 시각화) · 보라 농도 = 상대 가용수두 · 회색 층 = 가상 계산상 공급 불가</div>'
      + '<div class="s3tools">'
      + '<button class="btn sm on" id="bWall">외벽 투명</button><button class="btn sm" id="bPipe">배관 강조</button><button class="btn sm on" id="bFlow">물줄기</button>'
      + '<button class="btn sm" id="bZoom">선택 층 확대</button><button class="btn sm" id="bCmp">변경 전후 비교</button><button class="btn sm" id="bRot">자동 회전</button><button class="btn sm" id="bView">시점 초기화</button>'
      + '</div><div class="s3legend" id="s3-legend"></div></div>'
      + '<div class="s3side">'
      + '<div class="s3card" id="s3-me"><div class="s3ct">내 단지 · 우리 집 층 물 나오는지 확인 ' + badge("inf", "근거 기반 추론") + '</div>'
      + '<div class="s3note">① 위에서 <b>단지 검색·선택</b> → ② <b>우리 집 층수</b> 선택 → ③ 물이 잘 나오는지 결과를 보여줍니다. (관측 조건을 직접 입력하지 않아도 됩니다)</div>'
      + '<div id="s3-meapt"></div>'
      + rangeRow("rFloor", "우리 집 층수", 1, 15, 1)
      + '<div class="s3r"><label for="bAge">단지 연식 반영</label><select id="bAge"><option value="1">켬 — 사용승인 경과연수로 배관 거칠기 가정(가상)</option><option value="0">끔 — 모든 단지 동일 ε=0.05mm</option></select></div>'
      + '<div id="s3-verdict"></div>'
      + '</div>'
      + '<div class="s3card" id="s3-pub"></div>'
      + '<div class="s3card"><details class="s3adv"><summary>고급: 가상 조건 직접 바꾸기 (기본값 사용 권장)</summary>'
      + '<div class="s3note">공개 DB에 없는 값(최고층·급수방식·관경·동시사용·펌프)은 모두 <b>가상 설정</b>입니다. 바꾸면 결과가 달라집니다.</div>'
      + rangeRow("rFloors", "건물 최고층(가상)", 5, 30, 1)
      + '<div class="s3r"><label for="selMode">급수방식</label><select id="selMode"><option value="unknown">미확인 → 가상 예시: 부스터</option><option value="booster">부스터(가압펌프) — 가상</option><option value="elevated">고가수조(옥상 물탱크) — 가상</option><option value="direct">직결급수 — 가상</option></select></div>'
      + rangeRow("rUsers", "동시 사용 세대 수(가상)", 1, 30, 1)
      + rangeRow("rDia", "배관 관경(가상, mm)", 15, 100, 5)
      + rangeRow("rPump", "펌프 양정(가상, m)", 0, 80, 1)
      + '<div class="s3r"><label for="selPump">펌프 상태</label><select id="selPump"><option value="normal">정상(가상)</option><option value="degraded">성능 저하(가상)</option><option value="stop">정지(가상)</option><option value="standby">예비펌프 작동(가상)</option></select></div>'
      + '<div class="s3r"><label for="selSupply">공급압력 입력</label><select id="selSupply"><option value="unset">미입력(절대 수압 비표시)</option><option value="virtual">가상 설정(절대 수압 비표시)</option><option value="measured">실측 입력(절대 수압 표시)</option></select></div>'
      + rangeRow("rSupply", "공급수두(계량기 입구)", 5, 80, 1)
      + '</details>'
      + '<div class="s3acts"><button class="btn sm" id="btnPreset1">울산 사례 조건 프리셋(가상)</button><button class="btn sm" id="btnReset3">초기화</button><button class="btn sm primary" id="btnToInfer">원인 추론 도식 보기</button><button class="btn sm" id="btnToCase">사례 보기</button></div>'
      + '</div>'
      + '<div class="s3card" id="s3-hyd"></div>'
      + '</div></div>'
      + '<div class="note s3disc"><b>해당 모델은 실제 단지의 공개된 급수방식과 건물 특성을 반영한 가상 구조도입니다. 실제 내부 배관 배치 및 설비 상태와 차이가 있을 수 있습니다.</b> '
      + (function () { var a = currentApt(); return a ? "현재 선택 단지(" + esc(a[I.NAME]) + ")는 공개 DB에 급수방식·최고층이 없어 3D 층수·급수방식은 보라색 가상 설정입니다." : "단지를 선택하지 않아 가상 조건만 표시합니다."; })() + '</div>'
      + d4legend();

    // ---- infer view (2D 도식 — 3D 아님)
    $("#sv-infer").innerHTML = ''
      + '<div class="s3grid">'
      + '<div class="s3card s3d2card"><div class="s3ct">수압 추론 도식 ' + badge("inf", "근거 기반 추론") + ' <span class="s3muted">— 3D가 아닌 2D 도식입니다</span></div><div id="s3-diagram"></div>'
      + '<div class="s3note">규칙 카드를 클릭하면 오른쪽에서 IF/THEN 조건과 근거 사례를 볼 수 있습니다. 보라색 = 가상 설정 · 파랑 = 공개정보 · 주황 = 근거 기반 추론(원인 후보)이며 확률이 아닙니다.</div></div>'
      + '<div class="s3side">'
      + '<div class="s3card"><div class="s3ct">관측 조건 입력 (선택) ' + badge("user") + '</div><div class="s3note">① 탭에서 <b>단지·층만 고르면</b> 물 나오는 정도(가상 조건 기준)는 바로 확인됩니다. 이 화면은 원인 후보를 좁히고 싶을 때만 사용하세요. 직접 확인한 사실만 예/아니오로 선택하고, 모르는 항목은 <b>미확인</b>으로 두면 규칙이 자동으로 <b>판단 보류</b> 처리됩니다.</div><div id="s3-obs"></div></div>'
      + '<div class="s3card"><div class="s3ct">규칙 선택</div><div class="s3rulebtns" id="s3-rulebtns"></div><div id="s3-rule-detail"></div></div>'
      + '</div></div>'
      + '<div class="panel" id="s3-ai" style="margin-top:14px"></div>' + d4legend();

    // ---- shower view
    function sideCard(side) {
      return '<div class="s3card"><div class="s3ct">세대 ' + side + ' <span id="sh_badge_' + side + '"></span></div>'
        + '<div class="s3r"><label for="sh_mode_' + side + '">모드</label><select id="sh_mode_' + side + '"><option value="measured">실측(직접 측정)</option><option value="virtual">가상 시뮬레이션</option></select></div>'
        + '<div id="sh_m_' + side + '">'
        + '<div class="s3r"><label for="sh_flow_' + side + '">측정 유량(L/min)</label><input type="number" id="sh_flow_' + side + '" min="0" step="0.1" placeholder="직접 입력"></div>'
        + '<div class="s3r"><label for="sh_sec_' + side + '">또는 용량·충전시간</label><select id="sh_cap_' + side + '"><option value="2">2L</option><option value="10">10L</option></select><input type="number" id="sh_sec_' + side + '" min="0" step="0.1" placeholder="초"></div>'
        + '<div class="s3note">유량(L/min) = 용기 용량(L) × 60 ÷ 충전시간(초)</div></div>'
        + '<div id="sh_v_' + side + '"><div class="s3r"><label for="sh_vflow_' + side + '">가상 유량(L/min)</label><input type="range" id="sh_vflow_' + side + '" min="2" max="20" step="0.5" value="8"><span class="s3v" id="v_sh_vflow_' + side + '"></span></div></div>'
        + '<div class="s3shres" id="sh_res_' + side + '"></div>'
        + '<div class="s3acts"><button class="btn sm" data-fill="2" data-side="' + side + '">2L 채우기</button><button class="btn sm" data-fill="10" data-side="' + side + '">10L 채우기</button><button class="btn sm" data-fill="0" data-side="' + side + '">정지</button></div>'
        + '</div>';
    }
    $("#sv-shower").innerHTML = ''
      + '<div class="s3grid">'
      + '<div class="s3cw"><div class="s3canvas" id="cv-shower"></div><div class="s3hint">물방울 수·속도는 유량에 비례(가상 시각화) · 채우기 애니메이션은 ×10 가속</div></div>'
      + '<div class="s3side">' + sideCard("A") + sideCard("B") + '</div></div>'
      + '<div class="note">실측 모드(초록)는 사용자가 직접 잰 값만 사용합니다. 가상 모드(보라)는 슬라이더 값에 따른 시각화이며 실제 단지 유량이 아닙니다. 유량·수압 관계는 수도기구 특성에 따라 달라지므로 임의의 배수를 곱해 유량을 만들지 않습니다.</div>';

    // ---- quality view
    $("#sv-quality").innerHTML = ''
      + '<div class="s3grid">'
      + '<div class="s3cw"><div class="s3canvas" id="cv-quality"></div><div class="s3hint">구간 버튼으로 선택 · 드래그 회전 · 휠 확대/축소 · 회색 입자 = 교육용 시각화(가상 입자)</div></div>'
      + '<div class="s3side"><div class="s3card"><div class="s3ct">구간 선택</div><div class="s3stages" id="s3-stages"></div>'
      + '<div class="s3r"><label for="qAnim">현상 애니메이션</label><select id="qAnim"><option value="normal">정상 흐름</option><option value="sediment">침전물 축적</option><option value="resuspend">유속 변화·침전물 이동</option><option value="corrosion">배관 내부 부식</option><option value="stagnation">저수조 체류</option><option value="replace">배관 교체 전후</option></select></div>'
      + '<div class="s3note">실제 오염물질 농도와 물의 색을 임의로 연결하지 않습니다. 물(파랑)과 가상 입자(회색)는 별개이며, 입자는 <b>교육용 시각화</b>입니다.</div>'
      + '</div><div class="s3card" id="s3-qinfo"></div></div></div>';

    // ---- compare view (⑤ 단지 비교 3D: 물줄기 + 수질 지표 비교)
    $("#sv-compare").innerHTML = ''
      + '<div class="s3grid">'
      + '<div class="s3cw"><div class="s3canvas" id="cv-compare"></div>'
      + '<div class="s3hint">드래그: 360° 회전 · 휠: 확대/축소 · 건물마다 층별 수도꼭지 물줄기(굵기 = √(H층/H1층) 상대 세기, 가상) · 파란 라벨 = 시도 정수장 평균 수질(공식, 단지 수질 아님)</div>'
      + '<div class="s3tools"><button class="btn sm" id="cRot">자동 회전</button><button class="btn sm" id="cView">시점 초기화</button></div>'
      + '<div class="s3legend" id="s3-legend-cmp"></div></div>'
      + '<div class="s3side">'
      + '<div class="s3card"><div class="s3ct">비교할 단지 (최대 3개) ' + badge("off") + '</div>'
      + '<div class="s3pick" style="margin-bottom:8px"><input id="cQ" placeholder="단지명·지역명 검색 후 추가" autocomplete="off"><button class="btn primary" id="cGo">추가</button><div class="s3res" id="cRes"></div></div>'
      + '<div class="s3quick">예시(시도 정수장 수질 자료가 있는 지역): <button data-code="A46377908">수내푸른마을(경기)</button><button data-code="A36784101">대원칸타빌2차(충북)</button><button data-code="A50013011">오치주공2단지(광주)</button><button data-code="A22093811">세경3차(강원)</button></div>'
      + '<div id="cChips"></div>'
      + '<div class="s3acts"><button class="btn sm" id="cFrom2d">2D 비교함에서 가져오기</button><button class="btn sm" id="cClear">비우기</button></div>'
      + '</div>'
      + '<div class="s3card"><div class="s3ct">우리 집 층수 · 연식 반영 ' + badge("sim") + '</div>'
      + '<div class="s3note">비교할 단지를 고르고 <b>같은 층수</b>를 선택하면, 각 단지의 물줄기 세기(상대)와 수질 지표를 나란히 비교합니다.</div>'
      + rangeRow("cFloor", "비교할 세대 층수", 1, 15, 1)
      + '<div class="s3r"><label for="cAge">연식 반영(가상)</label><select id="cAge"><option value="1">켬 — 경과연수로 배관 거칠기 가정</option><option value="0">끔 — 모든 단지 동일 ε=0.05mm</option></select></div>'
      + '<div class="s3note" id="cAgeNote"></div>'
      + '<details class="s3adv"><summary>고급: 공통 가상 조건 바꾸기 (기본값 사용 권장)</summary>'
      + '<div class="s3note">모든 비교 단지에 <b>같은 가상 조건</b>을 적용합니다. 공개 DB에 급수방식·최고층이 없어 실제 값이 아닙니다(① 탭과 같은 조건 공유).</div>'
      + rangeRow("cFloors", "건물 최고층(가상)", 5, 30, 1)
      + '<div class="s3r"><label for="cMode">급수방식</label><select id="cMode"><option value="unknown">미확인 → 가상 예시: 부스터</option><option value="booster">부스터(가압펌프) — 가상</option><option value="elevated">고가수조(옥상 물탱크) — 가상</option><option value="direct">직결급수 — 가상</option></select></div>'
      + rangeRow("cUsers", "동시 사용 세대 수(가상)", 1, 30, 1)
      + rangeRow("cDia", "배관 관경(가상, mm)", 15, 100, 5)
      + rangeRow("cPump", "펌프 양정(가상, m)", 0, 80, 1)
      + '<div class="s3r"><label for="cSupply">공급압력 입력</label><select id="cSupply"><option value="unset">미입력(절대 수압 비표시)</option><option value="virtual">가상 설정(절대 수압 비표시)</option><option value="measured">실측 입력(절대 수압 표시)</option></select></div>'
      + rangeRow("cSupplyV", "공급수두(계량기 입구)", 5, 80, 1)
      + '</details>'
      + '</div>'
      + '<div class="s3card" id="cSummary"></div>'
      + '</div></div>'
      + '<div class="panel" id="cTable" style="margin-top:14px"></div>'
      + '<div class="note s3disc"><b>해당 모델은 실제 단지의 공개된 급수방식과 건물 특성을 반영한 가상 구조도입니다. 실제 내부 배관 배치 및 설비 상태와 차이가 있을 수 있습니다.</b> '
      + '물줄기 세기는 모든 단지에 같은 가상 조건을 적용한 <b>상대 지표</b>이며 실제 수압·유량 측정값이 아닙니다. 단지별 수질 측정값은 확보하지 못해(미확보) 수질 항목은 <b>시도 정수장 평균(공식)</b>만 비교합니다.</div>'
      + d4legend();

    // ---- case view
    $("#sv-case").innerHTML = renderCaseTab();
  }

  /* =====================================================================
     8. DOM 갱신 — 급수구조·수압
     ===================================================================== */
  function refreshPub() {
    var el = $("#s3-pub"), a = currentApt(), d = currentRecords();
    if (!el) return;
    if (!a) { el.innerHTML = '<div class="s3ct">선택된 단지 없음</div><div class="s3note">상단에서 단지를 검색하거나 빠른 선택 버튼을 누르세요. 단지 없이도 3D 가상 조건 시뮬레이션은 동작합니다.</div>'; return; }
    var ag = ageOf(a);
    el.innerHTML = '<div class="s3ct">' + esc(a[I.NAME]) + ' ' + badge("off") + '</div>'
      + '<div class="s3mini"><div><span>K-apt</span><b>' + esc(a[I.CODE]) + '</b></div>'
      + '<div><span>주소</span><b>' + esc(a[I.ROAD] || a[I.JIBUN] || "-") + '</b></div>'
      + '<div><span>사용승인</span><b>' + esc(a[I.USE] || "미확인") + (ag !== null ? " (" + ag + "년)" : "") + '</b></div>'
      + '<div><span>세대수</span><b>' + (a[I.HH] ? fmt(a[I.HH]) + "세대" : "미확인") + '</b></div>'
      + '<div><span>동수</span><b>' + (a[I.DONG] ? a[I.DONG] + "개동" : "미확인") + '</b></div>'
      + '<div><span>난방·복도</span><b>' + esc((a[I.HEAT] || "미확인") + " · " + (a[I.CORR] || "미확인")) + '</b></div>'
      + '<div><span>공개 기록</span><b>' + (d && d.n ? fmt(d.n) + "건 (저수조 " + catCount("저수조") + " · 펌프 " + catCount("급수펌프") + " · 누수 " + catCount("누수") + " · 급수배관 " + catCount("급수배관") + ")" : "검색된 기록 없음") + '</b></div>'
      + '<div><span>급수방식·최고층</span><b class="na">미확보 → 가상 설정</b></div>'
      + '<div><span>지역 단수·동파</span><b class="na">미확보</b></div></div>'
      + '<div class="s3note">K-apt 공개 자료이며, 기록 없음이 공사·점검 없음을 뜻하지 않습니다.</div>';
  }
  // '내 단지 물 나오는지' 요약 카드 (단지 선택 + 층 선택 → 결과). 실제 수압 측정값 아님.
  function refreshVerdict(hyd, eps) {
    var box = $("#s3-verdict"); if (!box) return;
    var m = state.model, a = currentApt(), sel = hyd.sel, f1 = hyd.floors[0];
    var jr = (f1.H > 1e-6 && sel.H > 0) ? Math.min(1, Math.sqrt(sel.H / f1.H)) : 0;
    var t = tierOf(jr, sel.H), ag = a ? ageOf(a) : null;
    var apt = $("#s3-meapt");
    if (apt) {
      apt.innerHTML = a
        ? '<div class="s3meapt on"><span>선택 단지</span><b>' + esc(a[I.NAME]) + '</b><small>' + esc(a[I.SIDO] + ' ' + a[I.SGG]) + ' · ' + (a[I.USE] ? esc(a[I.USE]) + ' 승인 (' + ag + '년 경과)' : '사용승인 미확인') + (a[I.HH] ? ' · ' + fmt(a[I.HH]) + '세대' : '') + ' · <b>공식정보</b></small></div>'
        : '<div class="s3meapt"><span>선택 단지 없음</span><b>위에서 단지를 검색·선택하세요</b><small>단지 없이도 가상 조건 결과는 표시됩니다.</small></div>';
    }
    var h = '<div class="s3vd ' + t.cls + '"><div class="k">' + m.floor + '층 · 물 나오는 정도(상대)</div><div class="w">' + t.word + '</div>'
      + '<div class="p"><b>' + (jr > 0 ? Math.round(jr * 100) : 0) + '%</b> <span>1층 물줄기 대비 √(H' + m.floor + '층 ÷ H1층)</span></div>'
      + s3bar(jr * 100, t.cls) + '</div>';
    h += '<div class="s3mini">'
      + '<div><span>적용한 가상 조건</span><b>최고 ' + m.floors + '층 · ' + modeText(m) + ' · 관경 ' + m.dPipe + 'mm' + (dispMode(m) === "booster" ? ' · 펌프 ' + m.pumpHead + 'm' : '') + ' · 동시사용 ' + m.users + '세대</b></div>'
      + '<div><span>배관 거칠기 ε(가상)</span><b>' + n2(eps) + ' mm' + ((state.ageReflect && a && ag !== null) ? ' (경과 ' + ag + '년 반영)' : ' (기본값)') + '</b></div>'
      + '</div>';
    if (!a) h += '<div class="s3note">단지를 선택하면 사용승인 경과연수에 따른 배관 거칠기 가정(가상)이 결과에 반영됩니다.</div>';
    h += '<div class="s3note"><b>실제 이 단지의 수압·유량을 측정한 값이 아닙니다.</b> 공개 DB에 급수방식·최고층·배관 상태가 없어 모든 단지에 같은 가상 조건을 적용하고, 경과연수만 거칠기 가정(가상)으로 반영한 <b>상대 결과</b>입니다. 현장 측정 없이는 실제 물 나오는 정도를 단정할 수 없습니다.</div>';
    box.innerHTML = h;
  }
  function refreshHyd() {
    var el = $("#s3-hyd"); if (!el) return;
    var m = state.model, eps = curEps(), a = currentApt();
    var hyd = computeAll(m, eps), base = computeAll(state.baseline, eps);
    refreshVerdict(hyd, eps);
    var sel = hyd.sel, bsel = base.sel, fl = m.floor;
    var dH = sel.H - bsel.H;
    var f1 = hyd.floors[0], rel1 = sel.H - f1.H;
    var h = '<div class="s3ct">수압 시뮬레이션 결과 ' + badge("sim") + '</div>';
    if (m.supplyMode === "measured") {
      h += '<div class="s3abs"><div class="k">예상 가용수두 (공급압력 실측값 포함)</div><div class="v">' + n1(sel.H) + ' mH₂O ≈ ' + fmt(Math.round(kpa(sel.H))) + ' kPa ≈ ' + n2(kgf(sel.H)) + ' kgf/㎠</div>'
        + '<div class="d">' + badge("real", "공급압력 실측") + ' + ' + badge("sim", "관경·길이·동시사용·층고 가상") + ' 조합값입니다. 실제 수압 측정 결과가 아닙니다.</div></div>';
    } else {
      h += '<div class="s3abs na"><div class="k">절대 예상 수압</div><div class="v">표시하지 않음</div><div class="d">공급압력 실측값이 입력되지 않아 절대 수압을 제시하지 않습니다. 아래는 <b>조건 변화에 따른 상대 결과</b>입니다.</div></div>';
    }
    h += '<div class="s3res2">'
      + '<div><span>기준 조건 대비 ΔH (' + fl + '층)</span><b class="' + (dH < -0.05 ? "bad" : dH > 0.05 ? "good" : "") + '">' + (dH >= 0 ? "+" : "") + n1(dH) + ' m</b></div>'
      + '<div><span>1층 대비 가용수두 차이 (' + fl + '층)</span><b>' + (rel1 >= 0 ? "+" : "") + n1(rel1) + ' m</b></div>'
      + '<div><span>유속 v (가상 조건)</span><b>' + n2(sel.v) + ' m/s</b></div>'
      + '<div><span>마찰손실 h<sub>f</sub> / 국부손실 h<sub>m</sub></span><b>' + n2(sel.hf) + ' / ' + n2(sel.hm) + ' m</b></div>'
      + '<div><span>동시 사용 유량 Q (가상)</span><b>' + n1(sel.Qlpm) + ' L/min</b></div>'
      + '<div><span>레이놀즈수 Re</span><b>' + fmt(Math.round(sel.Re)) + '</b></div>'
      + '</div>';
    if (sel.H > 0 && bsel.H > 0) h += '<div class="s3note">기준 조건 대비 이론 유량비(수도기구 특성 q∝√H, <b>가상</b>): <b>' + n2(Math.sqrt(sel.H / bsel.H)) + '</b> — 임의의 배수로 유량을 환산한 값이 아닙니다.</div>';
    var jr = (f1.H > 1e-6 && sel.H > 0) ? Math.min(1, Math.sqrt(sel.H / f1.H)) : 0;
    h += '<div class="s3note">3D 물줄기 세기(상대) = √(H' + fl + '층 ÷ H1층) = <b>' + (jr > 0 ? Math.round(jr * 100) + '%' : '0% (물줄기 없음)') + '</b> — 각 층 수도꼭지 물줄기의 굵기·물방울 수에 반영한 <b>가상 시각화</b> 지표이며 실제 유량(L/min)이 아닙니다.</div>';
    if (sel.H < bsel.H - 0.05 && sel.H > 0) h += '<div class="s3warn">변경 전보다 물줄기가 약해집니다(상대 세기 ' + Math.round(jr * 100) + '%).</div>';
    h += '<div class="s3formula">가용수두 = 공급수두 + 펌프양정 − 높이차 − 배관 마찰손실(Darcy-Weisbach) − 국부손실<br>'
      + '현재 계산: ' + (sel.mode === "elevated" ? '탱크 수면 높이 ' + n1(sel.Hsrc) + ' m − 높이 ' + n1(sel.z) + ' m − h<sub>f</sub> ' + n2(sel.hf) + ' − h<sub>m</sub> ' + n2(sel.hm) : '공급 ' + n1(supplyOf(m)) + ' m' + (m.supplyMode === "unset" ? '(미입력→내부 기준)' : '') + ' + 펌프 ' + n1(sel.mode === "booster" ? m.pumpHead * pumpFactor(m.pumpState) : 0) + ' m − 높이 ' + n1(sel.z) + ' m − h<sub>f</sub> ' + n2(sel.hf) + ' − h<sub>m</sub> ' + n2(sel.hm)) + '</div>';
    if (sel.H <= 0) h += '<div class="s3warn">가상 조건에서 계산된 가용수두가 0 이하입니다(공급 불가로 표시). 실제 값이 아닌 가상 설정 결과입니다.</div>';
    h += '<div class="s3note">가정(모두 가상 설정): 층고 2.8 m, 세대당 동시 사용 유량 8 L/min, 국부손실계수 K=1.5, 수평 배관 8 m, 관 거칠기 <b>' + n2(eps) + ' mm</b>'
      + ((state.ageReflect && a) ? ' (사용승인 경과연수 반영 가상: ε = 0.05 + 0.01 × 연수, 최대 0.35)' : ' (기본값)') + '. 펌프 성능 저하는 양정 50%로 가정.</div>';
    el.innerHTML = h;
  }
  function syncBuild() {
    var m = state.model;
    var set = function (id, v) { var e = $(id); if (e) e.value = v; };
    var txt = function (id, v) { var e = $(id); if (e) e.textContent = v; };
    $("#rFloors").value = m.floors; $("#v_rFloors").textContent = m.floors + "층";
    $("#rFloor").max = m.floors; $("#rFloor").value = m.floor; $("#v_rFloor").textContent = m.floor + "층";
    $("#rUsers").value = m.users; $("#v_rUsers").textContent = m.users + "세대";
    $("#rDia").value = m.dPipe; $("#v_rDia").textContent = m.dPipe + " mm";
    $("#rPump").value = m.pumpHead; $("#v_rPump").textContent = m.pumpHead + " m";
    $("#rSupply").value = m.supplyVal; $("#v_rSupply").textContent = m.supplyVal + " m (" + n1(kpa(m.supplyVal)) + " kPa)";
    set("#selMode", m.mode); set("#selPump", m.pumpState); set("#selSupply", m.supplyMode);
    set("#bAge", state.ageReflect ? "1" : "0");
    var dp = dispMode(m);
    $("#rPump").disabled = dp !== "booster"; $("#selPump").disabled = dp === "direct";
    $("#rSupply").disabled = m.supplyMode === "unset" || dp === "elevated";
    $("#bWall").classList.toggle("on", m.wallTransparent);
    $("#bPipe").classList.toggle("on", m.pipeHighlight);
    $("#bFlow").classList.toggle("on", m.flow);
    $("#bCmp").classList.toggle("on", m.compare);
    $("#bRot").classList.toggle("on", m.autoRotate);
  }
  function refreshLegend() {
    var el = $("#s3-legend"); if (!el) return;
    el.innerHTML = '<b>물줄기</b>: <i style="background:#7dd3fc"></i> 각 층 수도꼭지 물(굵기 = √(H층/H1층) 상대 세기, 가상 시각화) · <b>층 색</b>: <i style="background:#c4b5fd"></i> 상대 수두 높음 → <i style="background:#5b21b6"></i> 낮음(가상 계산) · <i style="background:#64748b"></i> 공급 불가(가상) · <i style="background:#fbbf24"></i> 선택 층';
  }
  function refreshSelBar() {
    var el = $("#s3sel"); if (!el) return;
    var a = currentApt();
    el.innerHTML = a
      ? '선택 단지: <b>' + esc(a[I.NAME]) + '</b> · ' + esc(a[I.SIDO] + " " + a[I.SGG] + " " + a[I.EMD]) + ' · K-apt ' + esc(a[I.CODE]) + ' · <span class="d4 sim">최고층·급수방식은 가상 설정</span>'
      : '<span class="s3muted">단지 미선택 — 가상 조건으로만 3D가 동작합니다. 단지를 검색하면 K-apt 공개정보가 연결됩니다.</span>';
  }

  /* =====================================================================
     9. DOM 갱신 — 관측 조건 / 규칙 / AI 카드
     ===================================================================== */
  function renderObs() {
    var el = $("#s3-obs"); if (!el) return;
    var h = "";
    RULES.forEach(function (r) {
      h += '<div class="s3obsgrp"><div class="s3obsh">' + r.id + ' · ' + esc(r.caseId) + ' — ' + esc(r.cause) + '</div>';
      r.conds.forEach(function (c) {
        if (c.auto) {
          h += '<div class="s3obs"><span>' + esc(c.label) + '</span><span class="s3auto" id="auto_' + r.id + '_' + c.key + '"></span></div>';
        } else {
          h += '<div class="s3obs"><span>' + esc(c.label) + '</span><select data-obs="' + c.key + '"><option value="">미확인</option><option value="1">예</option><option value="0">아니오</option></select></div>';
        }
      });
      h += '</div>';
    });
    el.innerHTML = h;
    $$("#s3-obs select[data-obs]").forEach(function (s) { s.onchange = function () { var k = s.getAttribute("data-obs"); state.obs[k] = s.value === "" ? null : s.value === "1"; syncObsInputs(); refreshAll(); }; });
  }
  function syncObsInputs() {
    $$("#s3-obs select[data-obs]").forEach(function (s) { var k = s.getAttribute("data-obs"), v = state.obs[k]; s.value = v === true ? "1" : v === false ? "0" : ""; });
    RULES.forEach(function (r) {
      r.conds.forEach(function (c) {
        if (!c.auto) return;
        var e = $("#auto_" + r.id + "_" + c.key); if (!e) return;
        var v = autoVal(c.key), m = state.model;
        e.textContent = m.mode === "unknown" ? "미확인 (급수방식 미확인)" : (v ? "예" : "아니오") + " (급수방식 가상 설정에서 자동)";
        e.className = "s3auto" + (v === null ? "" : v ? " yes" : " no");
      });
    });
  }
  function condMark(v) { return v === true ? '<span class="cmk yes">✓ 예</span>' : v === false ? '<span class="cmk no">✗ 아니오</span>' : '<span class="cmk unk">? 미확인</span>'; }
  function statusBadge(st) { return st === "match" ? '<span class="d4 inf">성립</span>' : st === "no" ? '<span class="d4 na">불성립</span>' : '<span class="d4 na">판단 보류</span>'; }

  function renderRuleDetail() {
    var el = $("#s3-rule-detail"); if (!el) return;
    var e = evalRule(RULE_BY_ID[state.ruleSel]), r = e.rule, c = CASE_BY_ID[r.caseId];
    var h = '<div class="s3rd"><div class="s3rdh">' + r.id + ' · ' + esc(r.name) + ' ' + statusBadge(e.status) + '</div>';
    h += '<div class="s3if">IF</div><ul>' + r.conds.map(function (cd, i) { return '<li>' + condMark(e.vals[i]) + ' ' + esc(cd.label) + (cd.auto ? ' <span class="s3auto">(급수방식 가상 설정 기반)</span>' : '') + '</li>'; }).join("") + '</ul>';
    h += '<div class="s3if">THEN</div><div class="s3then">' + esc(r.then) + '</div>';
    if (c) h += '<div class="s3note">근거 사례: <b>' + esc(c.id) + '</b> ' + esc(c.title) + '<br>' + esc(c.source.org) + ' · ' + esc(c.period) + '<br><a href="' + esc(c.source.url) + '" target="_blank" rel="noopener">원문 보기</a> (원본 확인 완료)</div>';
    h += '</div>';
    el.innerHTML = h;
  }
  function renderRuleButtons() {
    var el = $("#s3-rulebtns"); if (!el) return;
    var ev = evalAll();
    el.innerHTML = ev.map(function (e) {
      var cls = e.status === "match" ? "on match" : e.status === "pending" ? "on pending" : "on no";
      return '<button class="s3rb ' + cls + (state.ruleSel === e.rule.id ? " sel" : "") + '" data-rule="' + e.rule.id + '">' + e.rule.id + ' ' + (e.status === "match" ? "✓" : e.status === "pending" ? "?" : "✗") + ' <small>' + e.yes + "/" + e.rule.conds.length + '</small></button>';
    }).join("");
    $$("#s3-rulebtns .s3rb").forEach(function (b) { b.onclick = function () { state.ruleSel = b.getAttribute("data-rule"); renderRuleButtons(); renderRuleDetail(); renderInferDiagram(); }; });
  }
  function condDot(v) { return v === true ? '<i class="cd yes">✓</i>' : v === false ? '<i class="cd no">✗</i>' : '<i class="cd unk">?</i>'; }
  function renderInferDiagram() {
    var el = $("#s3-diagram"); if (!el) return;
    var R = infer();
    var h = '<div class="s3d2">';
    // ① 확인된 사실
    h += '<div class="s3d2col"><div class="s3d2h">① 확인된 사실</div><div class="s3d2box"><ul class="s3d2ul">'
      + R.facts.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul></div></div>';
    h += '<div class="s3d2arrow">→</div>';
    // ② 규칙 조건 대입
    h += '<div class="s3d2col"><div class="s3d2h">② 규칙 조건 대입 <span class="s3muted">(클릭: 상세)</span></div><div class="s3d2rules">';
    R.ev.forEach(function (e) {
      var st = e.status === "match" ? "성립" : e.status === "no" ? "불성립" : "판단 보류";
      h += '<button class="s3d2r ' + e.status + (state.ruleSel === e.rule.id ? " sel" : "") + '" data-rule="' + e.rule.id + '">'
        + '<div class="t"><b>' + e.rule.id + '</b> <span class="c">' + e.rule.caseId + '</span><span class="st">' + st + '</span></div>'
        + '<div class="n">' + esc(e.rule.name) + '</div>'
        + '<div class="m">' + e.vals.map(condDot).join("") + ' <span class="c">' + e.yes + '/' + e.rule.conds.length + ' 충족' + (e.unk ? ' · 미확인 ' + e.unk : '') + '</span></div>'
        + '</button>';
    });
    h += '</div></div>';
    h += '<div class="s3d2arrow">→</div>';
    // ③ 원인 후보
    h += '<div class="s3d2col"><div class="s3d2h">③ 원인 후보</div><div class="s3d2box">';
    if (R.causes.length) h += R.causes.map(function (c) { return '<div class="s3d2cause"><b>' + c.id + ' · ' + esc(c.caseId) + '</b><div>' + esc(c.cause) + '</div></div>'; }).join("");
    else h += '<div class="s3muted">원인 후보 없음<br>(성립한 규칙 없음 · 판단 보류)</div>';
    h += '</div></div>';
    h += '<div class="s3d2arrow">→</div>';
    // ④ 현재 판단
    h += '<div class="s3d2col"><div class="s3d2h">④ 현재 판단</div><div class="s3d2box s3d2v ' + R.verdict.cls.replace("na", "sim") + '">' + esc(R.verdict.text)
      + '<div class="s3muted" style="margin-top:5px;font-weight:600">확률·정확도 아님 · 현장 확인 필요</div></div></div>';
    h += '</div>';
    el.innerHTML = h;
    $$("#s3-diagram .s3d2r").forEach(function (b) {
      b.onclick = function () { state.ruleSel = b.getAttribute("data-rule"); renderRuleButtons(); renderRuleDetail(); renderInferDiagram(); };
    });
  }
  function renderAI() {
    var el = $("#s3-ai"); if (!el) return;
    var R = infer();
    var h = '<h3>AI 물관리 분석 — 수압 추론 결과 ' + R.verdict.cls.replace("na", "sim") + '</h3><div class="ph">아래 8개 항목은 추론 과정을 설명하기 위한 필수 항목입니다. 확률·정확도 수치는 독립 검증 전이므로 표시하지 않습니다.</div>';
    h += '<div class="s3verdict ' + R.verdict.cls + '">현재 판단: ' + esc(R.verdict.text) + '</div>';
    h += '<div class="s3ai8">';
    // 1
    h += '<div class="s3sec"><h4>1. 확인된 사실</h4><ul>' + R.facts.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join("") + '</ul></div>';
    // 2
    h += '<div class="s3sec"><h4>2. 사용된 데이터</h4><table class="tbl"><thead><tr><th>데이터</th><th>값</th><th>구분</th></tr></thead><tbody>' + R.dataRows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + badge(r[2]) + '</td></tr>'; }).join("") + '</tbody></table></div>';
    // 3
    h += '<div class="s3sec"><h4>3. 적용한 추론규칙 (IF / THEN)</h4>' + R.ev.map(function (e) {
      var r = e.rule;
      return '<div class="s3rule ' + e.status + '"><div class="s3rh">' + r.id + ' · ' + esc(r.name) + ' ' + statusBadge(e.status) + '</div><div class="s3rc">IF ' + r.conds.map(function (cd, i) { return condMark(e.vals[i]) + ' ' + esc(cd.label); }).join(' <span class="sep">AND</span> ') + '</div><div class="s3rt">THEN ' + esc(r.then) + '</div></div>';
    }).join("") + '</div>';
    // 4
    h += '<div class="s3sec"><h4>4. 원인 후보 ' + badge("inf") + '</h4>';
    if (R.causes.length) h += '<ul>' + R.causes.map(function (c) { return '<li><b>' + c.id + ' (' + esc(c.caseId) + ')</b> ' + esc(c.cause) + ' → 권장: ' + esc(c.then) + '</li>'; }).join("") + '</ul><div class="s3note">성립한 규칙에서 나온 후보이며 확률·순위가 아닙니다. 같은 규칙에 여러 조건이 미확인이면 후보가 아니라 판단 보류로 처리됩니다.</div>';
    else h += '<div class="s3note">현재 입력 조건으로 성립한 규칙이 없어 원인 후보를 제시하지 않습니다(판단 보류).</div>';
    h += '</div>';
    // 5
    h += '<div class="s3sec"><h4>5. 국내 실제 근거 사례</h4>';
    if (R.evCases.length) h += '<div class="s3cases">' + R.evCases.map(caseMini).join("") + '</div>';
    h += '<div class="s3note">참고(규칙 개발에 사용한 전체 국내 사례): ' + (CASES.cases || []).map(function (c) { return c.id + " " + c.title; }).join(" / ") + '. 해외 사례와 해외 시설 기준은 근거에서 제외했습니다.</div></div>';
    // 6
    h += '<div class="s3sec"><h4>6. 반대 가능성 및 대체 원인</h4><ul>' + R.alts.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul></div>';
    // 7
    h += '<div class="s3sec"><h4>7. 추가 확인 필요사항</h4><ul>' + R.checks.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul></div>';
    // 8
    h += '<div class="s3sec"><h4>8. 판단 보류 사유</h4><ul>' + R.holds.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul></div>';
    h += '</div>';
    el.innerHTML = h;
    return R;
  }
  function caseMini(c) {
    return '<div class="s3case"><div class="t">' + esc(c.id) + ' · ' + esc(c.title) + ' ' + badge("off", "국내 사례") + '</div>'
      + '<div class="m">' + esc(c.source.org) + ' · ' + esc(c.period) + ' · ' + esc(c.region) + '</div>'
      + '<div class="m">' + esc(c.source.doc) + '</div>'
      + '<div class="m"><a href="' + esc(c.source.url) + '" target="_blank" rel="noopener">원문</a> · 원본 확인: ' + (c.source.originalChecked ? "완료" : "미확인") + '</div></div>';
  }

  /* =====================================================================
     10. 3D 뷰 초기화
     ===================================================================== */
  function initBuildView() {
    var v = makeView("cv-build"); if (!v) return;
    v.orbit = new MiniOrbit(v.host, { az: 0.78, el: 1.13, dist: 30, minDist: 8, maxDist: 140 });
    v.root = null; v.cur = null;
    v.rebuild = function () {
      if (v.root) { v.scene.remove(v.root); disposeObj(v.root); v.root = null; }
      var m = state.model;
      var root = new T.Group(); v.root = root; v.scene.add(root);
      var eps = curEps();
      var hydCur = computeAll(m, eps), hydBase = computeAll(state.baseline, eps);
      var offset = m.compare ? 4.9 : 0;
      if (m.compare) { var b = buildOne(state.baseline, hydBase, false, "변경 전 (기준 조건)"); b.group.position.x = -offset; root.add(b.group); }
      var c = buildOne(m, hydCur, true, m.compare ? "현재 조건" : ""); c.group.position.x = offset; root.add(c.group);
      v.cur = c.refs;
      v.orbit.target.set(0, m.floors * 0.5 + 0.6, 0);
      if (m.compare) v.orbit.dist = Math.max(v.orbit.dist, m.floors * 2.1 + 8);
    };
    v.update = function (dt, time) {
      if (!v.orbit) return;
      v.orbit.apply(v.camera, state.model.autoRotate);
      var refs = v.cur; if (!refs) return;
      if (refs.rotor) refs.rotor.rotation.z += dt * 7 * pumpFactor(state.model.pumpState);
      var sel = computeAll(state.model, curEps()).sel;
      var sp = Math.max(0.4, Math.min(4, sel.v * 2.2));
      updateFlow(refs, dt, time, sp);
    };
    v.ready = true; VIEWS.build = v;
  }


  function initShowerView() {
    var v = makeView("cv-shower"); if (!v) return;
    v.orbit = new MiniOrbit(v.host, { az: 0.25, el: 1.25, dist: 11.5, minDist: 5, maxDist: 30 });
    v.orbit.el0 = 1.25; v.orbit.target.set(0, 1.7, 0);
    v.orbit.minEl = 0.3;
    var root = new T.Group(); v.scene.add(root); v.root = root;
    v.sides = {};
    ["A", "B"].forEach(function (side, si) {
      var g = new T.Group(); g.position.x = si === 0 ? -2.1 : 2.1; root.add(g);
      var metal = new T.MeshLambertMaterial({ color: 0xcbd5e1 }), dark = new T.MeshLambertMaterial({ color: 0x475569 });
      var pipe = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 1.5, 10), metal); pipe.position.set(0, 3.75, 0); g.add(pipe);
      var neck = new T.Mesh(new T.CylinderGeometry(0.1, 0.28, 0.35, 14), metal); neck.position.set(0, 3.0, 0); g.add(neck);
      var head = new T.Mesh(new T.CylinderGeometry(0.5, 0.56, 0.12, 20), metal); head.position.set(0, 2.78, 0); g.add(head);
      var wall = new T.Mesh(new T.PlaneGeometry(2.4, 4.4), new T.MeshLambertMaterial({ color: 0x1e3a5f }));
      wall.position.set(0, 2.2, -0.7); g.add(wall);
      // 물병
      var bottle = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 1.0, 20, 1, true), new T.MeshLambertMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.3, side: T.DoubleSide }));
      bottle.position.set(0.95, 0.5, 0.55); g.add(bottle);
      var water = new T.Mesh(new T.CylinderGeometry(0.31, 0.31, 1.0, 20), new T.MeshLambertMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8 }));
      water.position.set(0.95, 0.0, 0.55); water.scale.y = 0.001; g.add(water);
      var lbl = labelSprite("세대 " + side, { fs: 34, scale: 0.011, bg: "rgba(8,47,73,0.95)", border: "#38bdf8" }); lbl.position.set(0, 4.35, 0); g.add(lbl);
      var stat = labelSprite("", { fs: 30, scale: 0.011, bg: "rgba(76,29,149,0.92)" }); stat.position.set(0, 1.95, 0.5); g.add(stat);
      // 물방울
      var drops = pointsCloud(140, 0x7dd3fc, 0.1);
      for (var i = 0; i < drops.count; i++) { drops.arr[i * 3] = (Math.random() - 0.5) * 0.7; drops.arr[i * 3 + 2] = (Math.random() - 0.5) * 0.7; drops.arr[i * 3 + 1] = 2.7 - Math.random() * 2.4; }
      g.add(drops.pts);
      v.sides[side] = { group: g, water: water, stat: stat, drops: drops };
    });
    v.update = function (dt, time) {
      v.orbit.apply(v.camera, false);
      ["A", "B"].forEach(function (side) {
        var s = v.sides[side], st = state.shower[side], q = effectiveFlow(side), d = s.drops;
        var frac = q == null ? 0 : Math.max(0, Math.min(1, (q - 1) / 19));
        d.pts.visible = q != null && q > 0;
        if (d.pts.visible) {
          var nActive = Math.max(6, Math.round(d.count * (0.12 + 0.88 * frac)));
          for (var i = 0; i < d.count; i++) {
            var p = ((i / d.count) + time * (0.55 + 1.5 * frac)) % 1;
            d.arr[i * 3] = (Math.random() - 0.5) * (0.25 + 0.45 * frac) * (0.4 + p);
            d.arr[i * 3 + 1] = 2.7 - p * 2.45;
            d.arr[i * 3 + 2] = (Math.random() - 0.5) * (0.25 + 0.45 * frac) * (0.4 + p);
            if (i >= nActive) { d.arr[i * 3 + 1] = 2.75; d.arr[i * 3] = 0; d.arr[i * 3 + 2] = 0; }
          }
          d.geo.attributes.position.needsUpdate = true;
        }
        // 물병 채우기 (가속 ×10)
        var f = st.fill;
        if (f) {
          var dur = f.cap * 60 / f.q; // 실제 초
          var el = (time - f.t0) * 10; // 가속
          var k = Math.max(0.001, Math.min(1, el / dur));
          s.water.scale.y = k; s.water.position.y = 0.0 + (1.0 * k) / 2;
          if (k >= 1) { st.fill = null; st.fillDone = f.cap + "L 완료(계산 " + n1(dur) + "초)"; if (state.tab === "shower") refreshShowerUI(); }
        } else if (!st.fillDone) { s.water.scale.y = 0.001; }
      });
    };
    v.ready = true; VIEWS.shower = v;
  }
  function effectiveFlow(side) {
    var st = state.shower[side];
    if (st.mode === "virtual") return +st.vflow;
    var f = parseFloat(st.flow);
    if (isFinite(f) && f > 0) return f;
    var sec = parseFloat(st.sec), cap = parseFloat(st.cap);
    if (isFinite(sec) && sec > 0 && cap > 0) return cap * 60 / sec;
    return null;
  }
  function refreshShowerUI() {
    ["A", "B"].forEach(function (side) {
      var st = state.shower[side];
      var m = $("#sh_mode_" + side); if (!m) return;
      m.value = st.mode;
      $("#sh_m_" + side).style.display = st.mode === "measured" ? "" : "none";
      $("#sh_v_" + side).style.display = st.mode === "virtual" ? "" : "none";
      var fl = $("#sh_flow_" + side); if (fl) fl.value = st.flow;
      var sc = $("#sh_sec_" + side); if (sc) sc.value = st.sec;
      var cp = $("#sh_cap_" + side); if (cp) cp.value = st.cap;
      var vf = $("#sh_vflow_" + side); if (vf) vf.value = st.vflow;
      var vv = $("#v_sh_vflow_" + side); if (vv) vv.textContent = st.vflow + " L/min";
      $("#sh_badge_" + side).innerHTML = st.mode === "measured" ? badge("real", "실측 모드") : badge("sim", "가상 모드");
      var q = effectiveFlow(side), h;
      if (q == null) h = '<div class="s3note">유량이 입력되지 않았습니다. 측정 유량(L/min) 또는 용량·충전시간을 입력하세요.</div>';
      else {
        var src = st.mode === "measured" ? badge("real", isFinite(parseFloat(st.flow)) && parseFloat(st.flow) > 0 ? "입력 유량" : "용량×60÷시간으로 계산") : badge("sim", "가상 유량");
        h = '<div><span>유량</span><b>' + n1(q) + ' L/min</b> ' + src + '</div>'
          + '<div><span>2L 물병 채우기</span><b>' + n1(2 * 60 / q) + ' 초</b></div>'
          + '<div><span>10L 물통 채우기</span><b>' + n1(10 * 60 / q) + ' 초</b></div>'
          + (st.fillDone ? '<div class="s3note">' + esc(st.fillDone) + '</div>' : '');
      }
      $("#sh_res_" + side).innerHTML = h;
      var vs = VIEWS.shower && VIEWS.shower.sides && VIEWS.shower.sides[side];
      if (vs && vs.stat) { /* 3D 라벨은 갱신 빈도를 줄이기 위해 유량 변경 시에만 다시 그림 */ }
    });
    if (VIEWS.shower && VIEWS.shower.ready) updateShower3DLabels();
  }
  function updateShower3DLabels() {
    var v = VIEWS.shower;
    ["A", "B"].forEach(function (side) {
      var s = v.sides[side]; if (!s) return;
      var q = effectiveFlow(side), st = state.shower[side];
      var txt = q == null ? "유량 미입력" : n1(q) + " L/min · 2L " + n1(120 / q) + "초";
      v.root.remove(s.stat); disposeObj(s.stat);
      s.stat = labelSprite(txt, { fs: 28, scale: 0.0105, bg: st.mode === "measured" ? "rgba(22,101,52,0.95)" : "rgba(76,29,149,0.95)" });
      s.stat.position.set(0, 1.95, 0.5); s.group.add(s.stat);
    });
  }

  /* ---- 수질 경로 3D ---- */
  var QSTAGES = [
    { id: "plant", name: "정수장", role: "원수(강·호소·지하수)를 정수 처리해 먹는물 수질기준에 맞게 생산하는 시설", problems: "약품 주입 설비 오작동, 응집제 과다 유출 등 생산 단계 이상", cases: "CAND-C(정수장 응집제 과다 유출 — 검증 후보, 미검증)", checks: "정수장 처리수 수질검사 결과(탁도·pH·알루미늄·잔류염소)" },
    { id: "reservoir", name: "배수지", role: "정수장에서 보낸 물을 저장하면서 수요 변동에 맞춰 공급하는 저수 시설", problems: "내벽면 방수·도장 공사 중 휘발성 유기물질 용해, 체류에 따른 수질 저하", cases: "CASE04(대구 수성구 냄새 — 배수지 내벽면 SPE패널 방수 라이닝 공사)", checks: "배수지 최근 공사·도장 이력과 공사 중 수질 모니터링 기록" },
    { id: "main", name: "외부 공급관", role: "배수지에서 단지 인입부(계량기)까지 수돗물을 보내는 관망", problems: "배관 바닥 침전물, 인근 공사 진동에 따른 침전물 부상, 관 노후·부식", cases: "CASE03(인천 서구 마전동 — 지하철 공사 진동, 소화전 2.32NTU)", checks: "인근 공사 이력, 동일 공급계통 소화전 탁도, 관망 세척·방류 기록" },
    { id: "tank", name: "저수조", role: "단지 내 물을 일시 저장해 세대에 안정적으로 공급하는 시설(고가수조·지하저수조)", problems: "청소·점검 소홀에 따른 침전물, 체류 시간 증가, 유입 오염", cases: "CASE03(저수조 탁도 0.45NTU), CASE06(저수조 48항목 적합 사례)", checks: "저수조 청소·수질검사 최근 일자, 저수조 유입수 탁도·잔류염소" },
    { id: "common", name: "공용배관", role: "저수조 또는 인입부에서 각 세대 직전까지 연결되는 단지 공용 급수배관·입상관", problems: "관 노후·부식, 침전물 축적, 방수·도장 공사 유기용제 침투", cases: "CASE05(원룸 욕실 방수공사 유기용제 — PB관 침투, 내부 3~7배 초과)", checks: "공용배관 재질·교체 이력, 최근 내부 공사(방수·도장) 이력" },
    { id: "unit", name: "세대배관", role: "세대 내부로 들어와 주방·욕실 수도꼭지로 이어지는 배관", problems: "세대 내 배관 재질(PB·X-L 등), 방수공사 유기용제 침투, 장기간 미사용에 따른 체류", cases: "CASE05(2층·5층 욕실 기준 3~7배 초과, 3층은 재시공 후 감소), CAND-B(X-L 파이프 냄새 — 참고)", checks: "세대 내 배관 재질, 최근 방수·도장 공사 여부, 오랫동안 사용하지 않은 배관 여부" },
    { id: "tap", name: "수도꼭지", role: "사용자가 실제로 물을 받는 최종 지점", problems: "필터·정수기 변색, 세대 내부 배관 영향, 냄새·색깔·침전물 등 민원 체감 지점", cases: "CASE04(수도꼭지 톨루엔 0.375mg/L), CASE06(정수기 필터 변색, 수도꼭지 수질은 48항목 적합)", checks: "수도꼭지 수질검사(공식 검사기관), 정수기 필터 용출수 검사, 사용 전 충분히 흘려보낸 뒤 채수" }
  ];
  function initQualityView() {
    var v = makeView("cv-quality"); if (!v) return;
    v.orbit = new MiniOrbit(v.host, { az: 0.12, el: 1.28, dist: 26, minDist: 8, maxDist: 70 });
    v.orbit.el0 = 1.28; v.orbit.target.set(0, 0.3, 0);
    v.nodes = [];
    var root = new T.Group(); v.scene.add(root); v.root = root;
    var X = [-10.5, -7, -3.5, 0, 3.5, 7, 10.5];
    var baseMat = function () { return new T.MeshLambertMaterial({ color: 0x1d4ed8 }); };
    // 연결 배관
    for (var i = 0; i < X.length - 1; i++) {
      var pipe = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, X[i + 1] - X[i] - 1.4, 10), new T.MeshLambertMaterial({ color: 0x38bdf8 }));
      pipe.rotation.z = Math.PI / 2; pipe.position.set((X[i] + X[i + 1]) / 2, -0.15, 0); root.add(pipe);
      v.nodes.push({ pipe: pipe, pipeIdx: i });
    }
    // 구간 노드
    QSTAGES.forEach(function (st, i) {
      var mesh, mat = new T.MeshLambertMaterial({ color: 0x2563eb });
      if (i === 0 || i === 1 || i === 3) { mesh = new T.Mesh(new T.CylinderGeometry(0.62, 0.62, 1.1, 20), mat); mesh.position.set(X[i], 0.35, 0); }
      else if (i === 6) { mesh = new T.Mesh(new T.BoxGeometry(0.35, 0.35, 0.35), mat); mesh.position.set(X[i], 0.2, 0); }
      else { mesh = new T.Mesh(new T.BoxGeometry(1.25, 0.9, 0.9), mat); mesh.position.set(X[i], 0.3, 0); }
      root.add(mesh);
      var lb = labelSprite((i + 1) + ". " + st.name, { fs: 32, scale: 0.011, bg: "rgba(8,47,73,0.95)", border: "#38bdf8" }); lb.position.set(X[i], 1.85, 0); root.add(lb);
      v.nodes.push({ stage: i, mesh: mesh, mat: mat, label: lb, x: X[i] });
    });
    // 물 흐름 파티클
    v.flow = pointsCloud(200, 0x38bdf8, 0.14); root.add(v.flow.pts);
    // 가상 입자(교육용 시각화)
    v.viz = pointsCloud(160, 0xa8a29e, 0.16); root.add(v.viz.pts);
    for (var k = 0; k < v.viz.count; k++) { v.viz.arr[k * 3 + 1] = -999; }
    v.vizGeo = new T.Group();
    var vizLbl = labelSprite("회색 입자 = 교육용 시각화(가상 입자)\n실제 오염물질 농도와 무관", { fs: 28, scale: 0.0105, bg: "rgba(2,6,23,0.9)", border: "#a8a29e", color: "#e7e5e4" });
    vizLbl.position.set(0, -2.6, 0); root.add(vizLbl);
    v.update = function (dt, time) {
      v.orbit.apply(v.camera, false);
      var anim = state.quality.anim, sel = state.quality.stage;
      // 물 흐름
      var fa = v.flow.arr, fn = v.flow.count;
      for (var i = 0; i < fn; i++) {
        var p = ((i / fn) + time * (anim === "stagnation" ? 0.06 : 0.1)) % 1;
        var x = -11.5 + p * 23;
        var inTank = x > -0.7 && x < 0.7 && anim === "stagnation";
        fa[i * 3] = x; fa[i * 3 + 1] = inTank ? -0.15 + Math.sin(time * 2 + i) * 0.3 : -0.15 + (Math.random() - 0.5) * 0.08; fa[i * 3 + 2] = (Math.random() - 0.5) * 0.08;
      }
      v.flow.geo.attributes.position.needsUpdate = true;
      // 가상 입자
      var va = v.viz.arr, vn = v.viz.count, pipeX = function (x) { return x > -5.25 && x < -1.75 ? "main" : x > 1.75 && x < 5.25 ? "common" : x > 5.25 && x < 8.75 ? "unit" : ""; };
      var seg = function () { for (var j = 0; j < vn; j++) { va[j * 3 + 1] = -999; } };
      if (anim === "normal") { seg(); }
      else if (anim === "sediment") {
        var frac = Math.min(1, (time % 12) / 8);
        for (var j = 0; j < vn; j++) {
          var use = j < Math.floor(vn * frac);
          var sx = -5.1 + (j / vn) * 3.2 + ((j % 5) * 0.05);
          va[j * 3] = use ? sx : 0; va[j * 3 + 1] = use ? -0.5 + (j % 3) * 0.04 : -999; va[j * 3 + 2] = use ? ((j % 4) - 1.5) * 0.08 : 0;
        }
      } else if (anim === "resuspend") {
        for (var j = 0; j < vn; j++) {
          if (j > vn * 0.5) { va[j * 3 + 1] = -999; continue; }
          var p = ((j / (vn * 0.5)) + time * 0.35) % 1;
          va[j * 3] = -5.25 + p * 10.5;
          va[j * 3 + 1] = -0.45 + Math.abs(Math.sin(time * 5 + j)) * 0.55;
          va[j * 3 + 2] = Math.sin(time * 3 + j) * 0.18;
        }
      } else if (anim === "corrosion") {
        for (var j = 0; j < vn; j++) {
          var p = ((j / vn) + time * 0.2) % 1;
          va[j * 3] = 1.75 + p * 7; va[j * 3 + 1] = 0.3 + Math.sin(j * 2.1) * 0.35; va[j * 3 + 2] = Math.cos(j * 1.7) * 0.35;
        }
      } else { seg(); }
      v.viz.geo.attributes.position.needsUpdate = true;
      // 노드 강조
      v.nodes.forEach(function (n) {
        if (n.mat) {
          n.mat.emissive = new T.Color(n.stage === sel ? 0xb45309 : 0x000000);
          n.mesh.scale.setScalar(n.stage === sel ? 1.16 : 1);
          if (anim === "corrosion" && n.stage >= 4) n.mat.color.setHex(0x92400e);
          else if (anim === "replace" && (n.stage === 4 || n.stage === 5)) n.mat.color.setHex(Math.sin(time * 1.6) > 0 ? 0x92400e : 0x22d3ee);
          else n.mat.color.setHex(0x2563eb);
        } else if (n.pipe) {
          var pIdx = n.pipeIdx;
          if (anim === "corrosion" && pIdx >= 4) n.pipe.material.color.setHex(0x92400e);
          else if (anim === "replace" && (pIdx === 4 || pIdx === 5)) n.pipe.material.color.setHex(Math.sin(time * 1.6) > 0 ? 0x92400e : 0x22d3ee);
          else n.pipe.material.color.setHex(0x38bdf8);
        }
      });
    };
    v.ready = true; VIEWS.quality = v;
  }
  function refreshQualityUI() {
    var st = $("#s3-stages"); if (!st) return;
    st.innerHTML = QSTAGES.map(function (s, i) { return '<button class="' + (state.quality.stage === i ? "on" : "") + '" data-stage="' + i + '">' + (i + 1) + '. ' + esc(s.name) + '</button>'; }).join("");
    $$("#s3-stages button").forEach(function (b) { b.onclick = function () { state.quality.stage = +b.getAttribute("data-stage"); refreshQualityUI(); }; });
    var a = currentApt(), s = QSTAGES[state.quality.stage], wq = a ? wqOfSido(a) : null;
    var got;
    if (state.quality.stage === 0) got = wq ? 'K-water 정수장 ' + esc(a[I.SIDO]) + ' 평균(2025): 탁도 ' + wq.avg.tb + ' NTU · 잔류염소 ' + wq.avg.cl + ' mg/L · pH ' + wq.avg.ph + ' ' + badge("off") + ' — <b>이 단지에 공급하는 정수장의 수질이 아닌 시도 평균입니다.</b>' : '해당 시도 정수장 평균 자료 없음';
    else got = '<span class="d4 na">미확보</span> — 단지·구간별 수질검사 자료는 확보하지 못했습니다.';
    $("#s3-qinfo").innerHTML = '<div class="s3ct">' + (state.quality.stage + 1) + '. ' + esc(s.name) + '</div>'
      + '<div class="s3qd"><div class="k">역할</div><div>' + esc(s.role) + '</div></div>'
      + '<div class="s3qd"><div class="k">확보한 수질검사 결과</div><div>' + got + '</div></div>'
      + '<div class="s3qd"><div class="k">발생 가능한 문제</div><div>' + esc(s.problems) + '</div></div>'
      + '<div class="s3qd"><div class="k">국내 실제 민원사례</div><div>' + esc(s.cases) + '</div></div>'
      + '<div class="s3qd"><div class="k">추가 검사 필요사항</div><div>' + esc(s.checks) + '</div></div>';
  }

  /* =====================================================================
     10-b. ⑤ 단지 비교 3D (물줄기 세기 + 시도 정수장 평균 수질 + 공개 기록)
     ===================================================================== */
  function cmpMetrics() {
    var m = state.model;
    return state.cmpCodes.map(function (code) {
      var a = findApt(code); if (!a) return null;
      var age = ageOf(a), eps = state.ageReflect ? epsForAge(age) : 0.05;
      var hyd = computeAll(m, eps);
      var f1 = hyd.floors[0].H, sel = hyd.sel;
      var jr = (f1 > 1e-6 && sel.H > 0) ? Math.min(1, Math.sqrt(sel.H / f1)) : 0;
      var d = HIST.by[code] || null;
      return { code: code, a: a, age: age, eps: eps, hyd: hyd, jr: jr, d: d, wq: wqOfSido(a),
        cc: function (name) { var i = HIST.cats.indexOf(name); return (d && i >= 0) ? (d.c[i] || 0) : 0; } };
    }).filter(Boolean);
  }
  function cmpSave() { try { localStorage.setItem("wlc3_cmp3d", JSON.stringify(state.cmpCodes)); } catch (e) {} }
  function cmpAdd(code) {
    if (!findApt(code)) return;
    if (state.cmpCodes.indexOf(code) >= 0) return;
    if (state.cmpCodes.length >= 3) { alert("비교는 최대 3개 단지까지 가능합니다."); return; }
    state.cmpCodes.push(code); cmpSave(); refreshCompare();
  }
  function cmpRemove(code) { state.cmpCodes = state.cmpCodes.filter(function (c) { return c !== code; }); cmpSave(); refreshCompare(); }
  function refreshCompare() {
    syncCompare(); renderCompareUI();
    if (VIEWS.compare && VIEWS.compare.ready) VIEWS.compare.rebuild();
  }
  function syncCompare() {
    var m = state.model, e;
    e = $("#cFloors"); if (e) { e.value = m.floors; var v1 = $("#v_cFloors"); if (v1) v1.textContent = m.floors + "층"; }
    e = $("#cFloor"); if (e) { e.max = m.floors; e.value = m.floor; var v2 = $("#v_cFloor"); if (v2) v2.textContent = m.floor + "층"; }
    e = $("#cUsers"); if (e) { e.value = m.users; var v3 = $("#v_cUsers"); if (v3) v3.textContent = m.users + "세대"; }
    e = $("#cDia"); if (e) { e.value = m.dPipe; var v4 = $("#v_cDia"); if (v4) v4.textContent = m.dPipe + " mm"; }
    e = $("#cPump"); if (e) { e.value = m.pumpHead; var v5 = $("#v_cPump"); if (v5) v5.textContent = m.pumpHead + " m"; }
    e = $("#cSupplyV"); if (e) { e.value = m.supplyVal; var v6 = $("#v_cSupplyV"); if (v6) v6.textContent = m.supplyVal + " m (" + n1(kpa(m.supplyVal)) + " kPa)"; }
    e = $("#cMode"); if (e) e.value = m.mode;
    e = $("#cSupply"); if (e) e.value = m.supplyMode;
    e = $("#cAge"); if (e) e.value = state.ageReflect ? "1" : "0";
    var dp = dispMode(m);
    if ($("#cPump")) $("#cPump").disabled = dp !== "booster";
    if ($("#cSupplyV")) $("#cSupplyV").disabled = m.supplyMode === "unset" || dp === "elevated";
  }
  function s3bar(pct, cls) { return '<div class="s3bar"><i class="' + (cls || "") + '" style="width:' + Math.max(0, Math.min(100, pct)) + '%"></i></div>'; }
  function renderCompareUI() {
    var chips = $("#cChips"); if (!chips) return;
    var ms = cmpMetrics();
    chips.innerHTML = ms.length
      ? ms.map(function (x) { return '<div class="s3chip"><b>' + esc(x.a[I.NAME]) + '</b> <small>' + esc(x.a[I.SIDO] + " " + x.a[I.SGG]) + '</small><button data-rmcode="' + esc(x.code) + '" title="비교에서 빼기">✕</button></div>'; }).join("")
      : '<div class="s3note">비교할 단지를 1~3개 선택하세요. 검색해서 추가하거나 예시 버튼을 누르면 3D에 나란히 표시됩니다.</div>';
    $$("#cChips [data-rmcode]").forEach(function (b) { b.onclick = function () { cmpRemove(b.getAttribute("data-rmcode")); }; });

    var an = $("#cAgeNote");
    if (an) an.innerHTML = state.ageReflect
      ? '연식 반영(가상): 배관 거칠기 ε(mm) = 0.05 + 0.01 × 경과연수 (최대 0.35). <b>사용승인일(공식)만 사용한 가상 가정</b>이며 실제 배관 상태가 아닙니다.'
      : '연식 반영 꺼짐: 모든 단지에 같은 거칠기 ε = 0.05 mm(가상)를 적용하므로 물줄기 세기는 모든 단지가 같습니다.';

    var lg = $("#s3-legend-cmp");
    if (lg) lg.innerHTML = '<b>물줄기</b>: <i style="background:#7dd3fc"></i> 층별 수도꼭지(굵기 = √(H층/H1층), 가상) · <b>층 색</b>: <i style="background:#c4b5fd"></i> 수두 높음 → <i style="background:#5b21b6"></i> 낮음 · <i style="background:#64748b"></i> 공급 불가 · <b>파란 라벨</b>: 시도 정수장 평균 수질(공식, 단지 수질 아님)';

    var sum = $("#cSummary");
    if (sum) {
      var h = '<div class="s3ct">비교 요약 ' + badge("sim") + '</div>';
      if (!ms.length) h += '<div class="s3note">비교할 단지를 선택하면 여기에 물줄기 세기(상대)와 수질 지표가 정리됩니다.</div>';
      else {
        h += '<div class="s3mini">';
        ms.forEach(function (x) {
          var tw = tierOf(x.jr, x.hyd.sel.H);
          h += '<div><span>' + esc(x.a[I.NAME]) + '</span><b>' + (x.jr > 0 ? n1(x.jr * 100) + '% · ' + tw.word : tw.word) + '</b></div>';
        });
        h += '</div>';
        var jrs = ms.map(function (x) { return x.jr; });
        var spread = Math.max.apply(null, jrs) - Math.min.apply(null, jrs);
        h += '<div class="s3note">' + (spread < 0.0005
          ? '<b>같은 가상 조건에서는 물줄기 세기가 단지 간 거의 같습니다(차이 ' + (spread * 100).toFixed(3) + '%p).</b> 공개 DB에 급수방식·최고층·배관 상태가 없어 단지별 실제 조건을 반영할 수 없기 때문입니다. 층수 슬라이더를 바꾸면 모든 단지가 함께 달라집니다.'
          : state.model.floor + '층 물줄기 세기(상대): ' + ms.slice().sort(function (p, q) { return q.jr - p.jr; }).map(function (x) { return esc(x.a[I.NAME]) + ' ' + n1(x.jr * 100) + '% (' + tierOf(x.jr, x.hyd.sel.H).word + ')'; }).join(' / '))
          + ' — 가상 조건 비교값이며 실제 수압이 아닙니다.</div>';
        h += '<div class="s3mini">';
        ms.forEach(function (x) {
          h += '<div><span>시도 정수장 평균 · ' + esc(x.a[I.SIDO]) + '</span><b>' + (x.wq ? '탁도 ' + x.wq.avg.tb + ' NTU · 염소 ' + x.wq.avg.cl + ' mg/L · pH ' + x.wq.avg.ph : '<span class="na">자료 없음</span>') + '</b></div>';
        });
        h += '</div><div class="s3note">수질(오염도) 비교는 <b>시도 정수장 평균(공식, K-water 2025)</b>만 가능하며 <b>이 단지·수도꼭지 수질이 아닙니다</b>. 단지별 수질 측정값은 <b>미확보</b>입니다.</div>';
      }
      sum.innerHTML = h;
    }
    renderCompareTable(ms);
  }
  function renderCompareTable(ms) {
    var el = $("#cTable"); if (!el) return;
    var m = state.model;
    if (!ms.length) { el.innerHTML = '<h3>단지 비교표</h3><div class="ph">비교할 단지를 선택하면 항목별 비교표가 표시됩니다.</div>'; return; }
    var ths = ms.map(function (x) { return '<th>' + esc(x.a[I.NAME]) + '<br><small>' + esc(x.a[I.SIDO] + ' ' + x.a[I.SGG]) + '</small></th>'; }).join("");
    var row = function (label, note, cells) { return '<tr><td>' + label + (note ? ' ' + note : '') + '</td>' + cells.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; };
    var maxTb = Math.max.apply(null, ms.map(function (x) { return x.wq ? x.wq.avg.tb : 0; }));
    var h = '<h3>단지 비교표 — 물줄기(가상) · 수질(공식) · 공개 기록(공식)</h3><div class="ph">모든 단지에 같은 가상 조건을 적용했습니다. 수질은 시도 정수장 평균이며 단지 수질이 아닙니다. 공개 기록은 K-apt 입찰공고·수의계약 키워드 검색 결과(계약 단계)입니다.</div><div class="scrollx"><table class="tbl cmptbl"><thead><tr><th>항목</th>' + ths + '</tr></thead><tbody>';
    h += row('사용승인 (경과연수)', badge("off"), ms.map(function (x) { return esc(x.a[I.USE] || "미확인") + (x.age !== null ? ' (' + x.age + '년)' : ''); }));
    h += row('세대수 / 동수', badge("off"), ms.map(function (x) { return (x.a[I.HH] ? fmt(x.a[I.HH]) + '세대' : '미확인') + ' / ' + (x.a[I.DONG] ? x.a[I.DONG] + '개동' : '미확인'); }));
    h += row('물줄기 세기(상대, ' + m.floor + '층) = √(H층/H1층)', badge("sim"), ms.map(function (x) { return x.jr > 0 ? '<b>' + n1(x.jr * 100) + '%</b> · ' + tierOf(x.jr, x.hyd.sel.H).word + s3bar(x.jr * 100, 'sim') : '<b class="na">' + tierOf(0, 0).word + '</b>'; }));
    h += row('가상 계산 가용수두 (1층 대비 차이)', badge("sim"), ms.map(function (x) { var d = x.hyd.sel.H - x.hyd.floors[0].H; return '<b>' + (d >= 0 ? '+' : '') + n1(d) + ' m</b>'; }));
    h += row('배관 거칠기 가정 ε', badge("sim"), ms.map(function (x) { return n2(x.eps) + ' mm' + ((state.ageReflect && x.age !== null) ? ' <span class="s3muted">(경과 ' + x.age + '년)</span>' : ''); }));
    h += row('시도 정수장 평균 탁도 (2025)', badge("off"), ms.map(function (x) { return x.wq ? '<b>' + x.wq.avg.tb + ' NTU</b>' + s3bar(maxTb > 0 ? (x.wq.avg.tb / maxTb) * 100 : 0, 'off') : '<span class="d4 na">자료 없음</span>'; }));
    h += row('시도 정수장 평균 잔류염소 (2025)', badge("off"), ms.map(function (x) { return x.wq ? '<b>' + x.wq.avg.cl + ' mg/L</b>' : '<span class="d4 na">자료 없음</span>'; }));
    h += row('시도 정수장 평균 pH (2025)', badge("off"), ms.map(function (x) { return x.wq ? '<b>' + x.wq.avg.ph + '</b>' : '<span class="d4 na">자료 없음</span>'; }));
    h += row('단지 수질(수도꼭지) 측정값', badge("na"), ms.map(function () { return '<span class="d4 na">미확보</span>'; }));
    h += row('공개 기록: 저수조 / 급수펌프 / 누수', badge("off"), ms.map(function (x) { return x.d ? x.cc('저수조') + ' / ' + x.cc('급수펌프') + ' / ' + x.cc('누수') + '건' : '<span class="d4 na">기록 없음</span>'; }));
    h += row('공개 기록: 급수배관 / 수질·세척 / 계량기·동파', badge("off"), ms.map(function (x) { return x.d ? x.cc('급수배관') + ' / ' + x.cc('수질·세척') + ' / ' + x.cc('계량기·동파') + '건' : '<span class="d4 na">기록 없음</span>'; }));
    h += row('공개 기록 합계', badge("off"), ms.map(function (x) { return x.d ? '<b>' + fmt(x.d.n) + '건</b>' : '<span class="d4 na">기록 없음</span>'; }));
    h += '</tbody></table></div>';
    h += '<div class="s3note"><b>해석 주의</b>: ① 물줄기 세기는 모든 단지에 같은 가상 조건(최고층·급수방식·관경·동시사용·펌프)을 적용한 결과입니다. 단지별로 다른 공개자료는 사용승인 연수뿐이어서, "연식 반영(가상)"을 켜도 단지 간 차이는 매우 작습니다(같은 조건이면 사실상 동일). 실제 수압·유량 측정값이 아닙니다. '
      + '② 수질은 <b>시도 정수장 평균(K-water 법정검사, 2025)</b>이며 해당 단지·수도꼭지 수질이 아니고, 단지별 수질 측정값은 <b>미확보</b>입니다. '
      + '③ 공개 기록이 없거나 적다고 해서 점검·공사가 없었다는 뜻이 아니며, 기록이 많다고 수질이 나쁘다는 뜻도 아닙니다(계약·입찰 단계). '
      + '④ 물줄기 세기·수질 수치는 참고용 공식·가상 값이며 어느 단지가 더 낫다고 순위를 단정하지 않습니다. ⑤ 단지별 실제 차이는 공개되지 않은 급수방식·최고층·관경·배관 상태에서 결정됩니다.</div>';
    el.innerHTML = h;
  }
  function initCompareView() {
    var v = makeView("cv-compare"); if (!v) return;
    v.orbit = new MiniOrbit(v.host, { az: 0.5, el: 1.2, dist: 36, minDist: 12, maxDist: 160 });
    v.root = null; v.list = []; v.lastN = 0;
    v.rebuild = function () {
      if (v.root) { v.scene.remove(v.root); disposeObj(v.root); v.root = null; }
      var root = new T.Group(); v.root = root; v.scene.add(root);
      v.list = [];
      var m = state.model, ms = cmpMetrics(), n = ms.length;
      if (!n) {
        var hint = labelSprite("비교할 단지를 오른쪽에서 선택하세요\n(최대 3개 · 검색 또는 예시 버튼)", { fs: 34, bg: "rgba(8,47,73,0.92)", border: "#38bdf8", scale: 0.012 });
        hint.position.set(0, 4, 0); root.add(hint);
        return;
      }
      var span = 7.4;
      ms.forEach(function (x, i) {
        var mm = clone(m);
        var hyd = computeAll(mm, state.ageReflect ? epsForAge(x.age) : 0.05);
        var title = x.a[I.NAME] + "\n" + (x.a[I.USE] ? x.a[I.USE].slice(0, 4) + "년 승인" : "사용승인 미확인") + (x.age !== null ? " (" + x.age + "년 경과)" : "") + "\n" + (x.a[I.HH] ? fmt(x.a[I.HH]) + "세대 · " + (x.a[I.DONG] || "?") + "개동" : "세대수 미확인");
        var d = buildOne(mm, hyd, false, title, true);
        d.group.position.x = (i - (n - 1) / 2) * span;
        root.add(d.group);
        // 시도 정수장 평균 수질(공식) — 단지 수질 아님
        var qtxt = x.wq ? ("시도 정수장 평균(2025)\n탁도 " + x.wq.avg.tb + " NTU · 잔류염소 " + x.wq.avg.cl + " mg/L\n※ 이 단지 수질 아님 · 단지 수질 미확보")
                        : "시도 정수장 평균 자료 없음\n※ 단지 수질 미확보";
        var ql = labelSprite(qtxt, { fs: 24, scale: 0.0082, bg: "rgba(29,78,216,0.92)", border: "#93c5fd" });
        ql.position.set(0, -1.6, 0); d.group.add(ql);
        v.list.push({ code: x.code, refs: d.refs, hyd: hyd });
      });
      v.orbit.target.set(0, m.floors * 0.5 + 0.3, 0);
      if (v.lastN !== n) { v.lastN = n; v.orbit.dist = Math.max(30, 30 + (n - 1) * 4.5); }
    };
    v.update = function (dt, time) {
      v.orbit.apply(v.camera, state.model.autoRotate);
      for (var i = 0; i < v.list.length; i++) {
        var b = v.list[i], refs = b.refs;
        if (refs.rotor) refs.rotor.rotation.z += dt * 7 * pumpFactor(state.model.pumpState);
        var sp = Math.max(0.4, Math.min(4, b.hyd.sel.v * 2.2));
        updateFlow(refs, dt, time, sp);
      }
    };
    v.ready = true; VIEWS.compare = v;
  }

  /* =====================================================================
     11. 사례·검증 탭
     ===================================================================== */
  function renderCaseTab() {
    var cs = CASES.cases || [], cand = CASES.candidates || [], mt = CASES.meta || {};
    var h = '<div class="panel" style="margin-bottom:14px"><h3>추론규칙 검증 대시보드</h3><div class="ph">규칙 설계에 사용한 사례와 독립 검증 사례를 분리합니다. 독립 검증을 수행하지 않았으므로 정확도 관련 지표는 <b>미산출</b>로 표시합니다.</div>';
    h += '<div class="scrollx"><table class="tbl"><thead><tr><th>지표</th><th>산출 기준</th><th class="num">값</th><th>비고</th></tr></thead><tbody>'
      + '<tr><td>국내 사례 확보 건수</td><td>실제 수집 건수</td><td class="num"><b>' + cs.length + '건</b></td><td>원본 직접 확인 6건(사용자 제공 사례)</td></tr>'
      + '<tr><td>추가 수집 검증 후보</td><td>규칙 설계에 사용하지 않은 사례</td><td class="num">' + cand.length + '건</td><td>미검증(같은 문헌 수록 사례로 출처 독립성 낮음)</td></tr>'
      + '<tr><td>독립 검증 건수</td><td>규칙 설계에 사용하지 않은 사례</td><td class="num"><b>0건</b></td><td>검증 미수행</td></tr>'
      + '<tr><td>판단 가능률</td><td>판단한 사례 ÷ 전체 검증 사례</td><td class="num">미산출</td><td>검증 사례 0건</td></tr>'
      + '<tr><td>원인 구간 일치율</td><td>일치 사례 ÷ 판단한 사례</td><td class="num">미산출</td><td>—</td></tr>'
      + '<tr><td>판단 보류율</td><td>보류 사례 ÷ 전체 검증 사례</td><td class="num">미산출</td><td>—</td></tr>'
      + '<tr><td>오판율</td><td>불일치 사례 ÷ 판단한 사례</td><td class="num">미산출</td><td>—</td></tr>'
      + '<tr><td>부분 일치</td><td>별도 집계(정답에 자동 포함 안 함)</td><td class="num">미산출</td><td>—</td></tr>'
      + '</tbody></table></div>'
      + '<div class="s3note">국내 사례 ' + cs.length + '건은 규칙 개발(설계)에 사용했으므로 검증 지표 계산에 넣지 않습니다. 후보 ' + cand.length + '건은 관측 정보와 사후 조사 결과는 분리했으나, 규칙 적용·채점은 수행하지 않았습니다. ' + esc(mt.note || '') + '</div></div>';
    h += '<div class="panel"><h3>규칙 개발에 사용한 국내 사례 (검증 아님)</h3><div class="ph">각 사례는 원본을 직접 받아 텍스트로 대조했습니다. 관측 정보와 사후 조사 결과를 분리해 기록했습니다.</div>';
    cs.forEach(function (c) { h += caseFull(c); });
    h += '</div>';
    if (cand.length) {
      h += '<div class="panel" style="margin-top:14px"><h3>추가 수집한 국내 사례 — 독립 검증 후보 (미검증)</h3><div class="ph">규칙 설계에 사용하지 않은 사례이나, 아직 규칙을 적용해 채점하지 않았습니다.</div>';
      cand.forEach(function (c) {
        h += '<div class="s3cand"><div class="t">' + esc(c.id) + ' · ' + esc(c.title) + ' <span class="d4 na">미검증</span></div>'
          + '<div class="m">' + esc(c.region) + ' · ' + esc(c.period) + '</div>'
          + '<div class="m">관측: ' + esc((c.observed || []).join(" / ")) + '</div>'
          + '<div class="m">조사 결과: ' + esc((c.investigation || []).join(" / ")) + '</div>'
          + '<div class="m">규칙 연결 메모: ' + esc(c.ruleLink || "") + '</div>'
          + '<div class="m">' + esc(c.relationToDevCases || "") + '</div>'
          + '<div class="m"><a href="' + esc(c.source.url) + '" target="_blank" rel="noopener">원문 보기</a></div></div>';
      });
      h += '</div>';
    }
    return h;
  }
  function caseFull(c) {
    var h = '<div class="s3casefull"><div class="t">' + esc(c.id) + ' · ' + esc(c.title) + ' ' + badge("off", "국내 사례") + '</div>'
      + '<div class="m">' + esc(c.region) + ' · ' + esc(c.period) + ' · ' + esc(c.buildingType || "") + ' · 규칙 ' + esc(c.rule.id) + '</div>'
      + '<div class="m">출처: ' + esc(c.source.org) + ' — ' + esc(c.source.doc) + ' · <a href="' + esc(c.source.url) + '" target="_blank" rel="noopener">원문</a> · 원본 확인 ' + (c.source.originalChecked ? "완료" : "미확인") + '</div>'
      + '<div class="s3ccols"><div><div class="k">관측 정보 (알고리즘 입력)</div><ul>' + (c.observed || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul></div>'
      + '<div><div class="k">사후 조사·판정 (정답 비교용)</div><ul>' + (c.investigation || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul></div></div>'
      + '<div class="s3rule ' + 'match' + '"><div class="s3rc">IF ' + c.rule.if.map(esc).join(' <span class="sep">AND</span> ') + '</div><div class="s3rt">THEN ' + esc(c.rule.then) + '</div></div>'
      + ((c.corrections && c.corrections.length) ? '<div class="s3note"><b>원문 대조 메모</b><ul>' + c.corrections.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul></div>' : "")
      + '</div>';
    return h;
  }

  /* =====================================================================
     12. 전체 갱신 / 이벤트
     ===================================================================== */
  function refreshAll() {
    syncBuild(); refreshSelBar(); refreshPub(); refreshHyd(); refreshLegend();
    syncObsInputs(); renderRuleButtons(); renderRuleDetail(); renderAI();
    if (VIEWS.build && VIEWS.build.ready) VIEWS.build.rebuild();
    renderInferDiagram();
    refreshCompare();
  }
  function onModelChange() {
    syncBuild(); refreshPub(); refreshHyd(); syncObsInputs(); renderRuleButtons(); renderRuleDetail(); renderAI(); renderInferDiagram();
    if (VIEWS.build && VIEWS.build.ready) VIEWS.build.rebuild();
    refreshCompare();
  }

  function bindBuildEvents() {
    $("#rFloors").oninput = function () { state.model.floors = +this.value; if (state.model.floor > state.model.floors) state.model.floor = state.model.floors; onModelChange(); };
    $("#rFloor").oninput = function () { state.model.floor = +this.value; onModelChange(); };
    $("#rUsers").oninput = function () { state.model.users = +this.value; onModelChange(); };
    $("#rDia").oninput = function () { state.model.dPipe = +this.value; onModelChange(); };
    $("#rPump").oninput = function () { state.model.pumpHead = +this.value; onModelChange(); };
    $("#rSupply").oninput = function () { state.model.supplyVal = +this.value; onModelChange(); };
    $("#selMode").onchange = function () { state.model.mode = this.value; onModelChange(); };
    $("#selPump").onchange = function () { state.model.pumpState = this.value; onModelChange(); };
    $("#selSupply").onchange = function () { state.model.supplyMode = this.value; onModelChange(); };
    $("#bAge").onchange = function () { state.ageReflect = this.value === "1"; onModelChange(); };
    $("#bWall").onclick = function () { state.model.wallTransparent = !state.model.wallTransparent; onModelChange(); };
    $("#bPipe").onclick = function () { state.model.pipeHighlight = !state.model.pipeHighlight; onModelChange(); };
    $("#bFlow").onclick = function () { state.model.flow = !state.model.flow; onModelChange(); };
    $("#bCmp").onclick = function () { state.model.compare = !state.model.compare; if (state.model.compare) { state.baseline = clone(state.model); state.baseline.compare = false; } onModelChange(); };
    $("#bRot").onclick = function () { state.model.autoRotate = !state.model.autoRotate; syncBuild(); };
    $("#bView").onclick = function () { if (VIEWS.build) { var o = VIEWS.build.orbit, m = state.model; o.az = o.az0; o.el = o.el0; o.dist = Math.max(14, m.floors * 1.9); o.target.set(0, m.floors * 0.5 + 0.6, 0); } };
    $("#bZoom").onclick = function () { applyZoomToSelected(); };
    $("#btnReset3").onclick = function () { state.model = defaultModel(); state.baseline = defaultModel(); resetObs(); refreshAll(); };
    $("#btnPreset1").onclick = function () {
      applyPreset1();
      refreshAll();
      if (VIEWS.build) { VIEWS.build.orbit.dist = 16; }
    };
    $("#btnToInfer").onclick = function () { showTab("infer"); };
    $("#btnToCase").onclick = function () { showTab("case"); };
  }
  function bindInferEvents() {
    // 관측 select는 renderObs에서, 규칙 버튼은 renderRuleButtons에서 바인딩
  }
  function bindShowerEvents() {
    ["A", "B"].forEach(function (side) {
      $("#sh_mode_" + side).onchange = function () { state.shower[side].mode = this.value; state.shower[side].fill = null; state.shower[side].fillDone = null; refreshShowerUI(); };
      $("#sh_flow_" + side).oninput = function () { state.shower[side].flow = this.value; refreshShowerUI(); };
      $("#sh_sec_" + side).oninput = function () { state.shower[side].sec = this.value; refreshShowerUI(); };
      $("#sh_cap_" + side).onchange = function () { state.shower[side].cap = this.value; refreshShowerUI(); };
      $("#sh_vflow_" + side).oninput = function () { state.shower[side].vflow = +this.value; refreshShowerUI(); };
    });
    $$('#sv-shower [data-fill]').forEach(function (b) {
      b.onclick = function () {
        var side = b.getAttribute("data-side"), cap = +b.getAttribute("data-fill"), st = state.shower[side];
        if (!cap) { st.fill = null; refreshShowerUI(); return; }
        var q = effectiveFlow(side);
        if (q == null) { alert("먼저 유량을 입력하세요."); return; }
        st.fillDone = null;
        st.fill = { cap: cap, q: q, t0: (performance.now() / 1000) };
        refreshShowerUI();
      };
    });
  }
  function bindQualityEvents() {
    var sel = $("#qAnim");
    if (sel) sel.onchange = function () { state.quality.anim = this.value; };
  }
  function bindHeaderEvents() {
    var doSearch = function () {
      var q = ($("#s3q").value || "").trim().toLowerCase(), el = $("#s3res");
      if (!q) { el.innerHTML = '<div class="s3note">검색어를 입력하세요.</div>'; return; }
      var res = [];
      for (var i = 0; i < APT.length && res.length < 12; i++) {
        var a = APT[i], hay = (a[I.NAME] + " " + a[I.SIDO] + " " + a[I.SGG] + " " + a[I.EMD] + " " + a[I.JIBUN] + " " + a[I.ROAD]).toLowerCase();
        if (hay.indexOf(q) >= 0) res.push(a);
      }
      if (!res.length) { el.innerHTML = '<div class="s3note">검색 결과가 없습니다.</div>'; return; }
      el.innerHTML = res.map(function (a) { return '<button data-code="' + esc(a[I.CODE]) + '">' + esc(a[I.NAME]) + ' <small>' + esc(a[I.SIDO] + " " + a[I.SGG] + " " + a[I.EMD]) + (a[I.HH] ? " · " + fmt(a[I.HH]) + "세대" : "") + '</small></button>'; }).join("");
      $$("#s3res button").forEach(function (b) { b.onclick = function () { open(b.getAttribute("data-code")); }; });
    };
    $("#s3go").onclick = doSearch;
    $("#s3q").onkeydown = function (e) { if (e.key === "Enter") doSearch(); };
    $$("#s3head .s3quick button").forEach(function (b) { b.onclick = function () { open(b.getAttribute("data-code")); }; });
    $$("#s3tabs button").forEach(function (b) { b.onclick = function () { showTab(b.getAttribute("data-st")); }; });
  }
  function bindCompareEvents() {
    var el;
    el = $("#cFloors"); if (el) el.oninput = function () { state.model.floors = +this.value; if (state.model.floor > state.model.floors) state.model.floor = state.model.floors; onModelChange(); };
    el = $("#cFloor"); if (el) el.oninput = function () { state.model.floor = +this.value; onModelChange(); };
    el = $("#cUsers"); if (el) el.oninput = function () { state.model.users = +this.value; onModelChange(); };
    el = $("#cDia"); if (el) el.oninput = function () { state.model.dPipe = +this.value; onModelChange(); };
    el = $("#cPump"); if (el) el.oninput = function () { state.model.pumpHead = +this.value; onModelChange(); };
    el = $("#cSupplyV"); if (el) el.oninput = function () { state.model.supplyVal = +this.value; onModelChange(); };
    el = $("#cMode"); if (el) el.onchange = function () { state.model.mode = this.value; onModelChange(); };
    el = $("#cSupply"); if (el) el.onchange = function () { state.model.supplyMode = this.value; onModelChange(); };
    el = $("#cAge"); if (el) el.onchange = function () { state.ageReflect = this.value === "1"; onModelChange(); };
    var doSearch = function () {
      var q = ($("#cQ").value || "").trim().toLowerCase(), res = $("#cRes");
      if (!q) { res.innerHTML = '<div class="s3note">단지명·지역명을 입력하세요.</div>'; return; }
      var out = [], i, a, hay;
      for (i = 0; i < APT.length && out.length < 12; i++) {
        a = APT[i]; hay = (a[I.NAME] + " " + a[I.SIDO] + " " + a[I.SGG] + " " + a[I.EMD] + " " + a[I.JIBUN] + " " + a[I.ROAD]).toLowerCase();
        if (hay.indexOf(q) >= 0) out.push(a);
      }
      if (!out.length) { res.innerHTML = '<div class="s3note">검색 결과가 없습니다.</div>'; return; }
      res.innerHTML = out.map(function (a) { return '<button data-addcode="' + esc(a[I.CODE]) + '">' + esc(a[I.NAME]) + ' <small>' + esc(a[I.SIDO] + " " + a[I.SGG] + " " + a[I.EMD]) + (a[I.HH] ? " · " + fmt(a[I.HH]) + "세대" : "") + '</small></button>'; }).join("");
      $$("#cRes [data-addcode]").forEach(function (b) { b.onclick = function () { cmpAdd(b.getAttribute("data-addcode")); res.innerHTML = ""; $("#cQ").value = ""; }; });
    };
    el = $("#cGo"); if (el) el.onclick = doSearch;
    el = $("#cQ"); if (el) el.onkeydown = function (e) { if (e.key === "Enter") doSearch(); };
    $$("#sv-compare .s3quick button[data-code]").forEach(function (b) { b.onclick = function () { cmpAdd(b.getAttribute("data-code")); }; });
    el = $("#cFrom2d"); if (el) el.onclick = function () {
      var arr = [];
      try { arr = JSON.parse(localStorage.getItem("wlc3_cmp") || "[]") || []; } catch (e) {}
      if (!arr.length) { alert("2D 비교함이 비어 있습니다. 먼저 '단지 탐색'에서 비교함에 단지를 담아주세요."); return; }
      var add = arr.filter(function (c) { return !!findApt(c) && state.cmpCodes.indexOf(c) < 0; }).slice(0, Math.max(0, 3 - state.cmpCodes.length));
      if (!add.length) { alert("가져올 단지가 없거나 이미 3개를 채웠습니다."); return; }
      state.cmpCodes = state.cmpCodes.concat(add).slice(0, 3); cmpSave(); refreshCompare();
    };
    el = $("#cClear"); if (el) el.onclick = function () { state.cmpCodes = []; cmpSave(); refreshCompare(); };
    el = $("#cRot"); if (el) el.onclick = function () { state.model.autoRotate = !state.model.autoRotate; el.classList.toggle("on", state.model.autoRotate); };
    el = $("#cView"); if (el) el.onclick = function () {
      if (!VIEWS.compare || !VIEWS.compare.orbit) return;
      var o = VIEWS.compare.orbit, m = state.model, n = state.cmpCodes.length;
      o.az = o.az0; o.el = o.el0; o.dist = Math.max(30, 30 + Math.max(0, n - 1) * 4.5); o.target.set(0, m.floors * 0.5 + 0.3, 0);
    };
  }

  /* =====================================================================
     13. 탭 / 외부 API
     ===================================================================== */
  function activateView(tab) {
    // 3D 뷰는 build / shower / quality / compare 만 사용. infer(수압 추론 도식)는 2D 도식(HTML)이며 3D 캔버스를 만들지 않는다.
    ["build", "infer", "shower", "quality", "compare"].forEach(function (k) { var v = VIEWS[k]; if (v) v.active = (k === tab); });
    if (tab === "build" && !VIEWS.build) initBuildView();
    if (tab === "shower" && !VIEWS.shower) initShowerView();
    if (tab === "quality" && !VIEWS.quality) initQualityView();
    if (tab === "compare" && !VIEWS.compare) initCompareView();
    ["build", "infer", "shower", "quality", "compare"].forEach(function (k) { var v = VIEWS[k]; if (v) v.active = (k === tab); });
    if (tab === "infer") renderInferDiagram();
    if (tab === "build" && VIEWS.build && VIEWS.build.ready) VIEWS.build.rebuild();
    if (tab === "shower" && VIEWS.shower && VIEWS.shower.ready) updateShower3DLabels();
    if (tab === "quality") { var qa = $("#qAnim"); if (qa) qa.value = state.quality.anim; refreshQualityUI(); }
    if (tab === "compare" && VIEWS.compare && VIEWS.compare.ready) VIEWS.compare.rebuild();
  }
  function showTab(tab) {
    state.tab = tab;
    $$("#s3tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-st") === tab); });
    ["build", "infer", "shower", "quality", "compare", "case"].forEach(function (k) { var el = document.getElementById("sv-" + k); if (el) el.classList.toggle("active", k === tab); });
    if (tab === "infer") renderInferDiagram();
    if (tab === "compare") refreshCompare();
    if (tab === "case") { var c = $("#sv-case"); if (c) c.innerHTML = renderCaseTab(); }
    activateView(tab);
  }
  var SUBTABS = ["build", "infer", "shower", "quality", "compare", "case"];
  // 시연용 프리셋(가상): 울산 사례 조건 — 5층·직결·40mm·동시사용 5세대 + R1 관측조건 3개 '예'
  function applyPreset1() {
    var m = state.model;
    m.mode = "direct"; m.dPipe = 40; m.floors = 5; m.floor = 5; m.users = 5; m.pumpHead = 0; m.pumpState = "normal";
    state.baseline = defaultModel(); state.baseline.floors = 5; state.baseline.floor = 5; state.baseline.users = 5;
    state.obs = { extOK: true, upperRepeat: true, pipeCap: true };
    state.ruleSel = "R1";
  }
  // 딥링크 옵션: preset(울산 프리셋) · dry(직결 15층 상층 공급 불가) · zoom(선택 층 확대)
  function applyZoomToSelected() {
    var v = VIEWS.build; if (!v || !v.orbit) return false;
    var m = state.model;
    v.orbit.target.set(m.compare ? 4.9 : 0, m.floor - 0.35, 0);
    v.orbit.dist = m.compare ? 18 : 13; v.orbit.el = 1.3;
    return true;
  }
  function open(code, tab, opts) {
    var a = findApt(code);
    if (!a) return;
    opts = opts || [];
    state.code = code;
    state.model = defaultModel();
    state.baseline = defaultModel();
    resetObs();
    state.ruleSel = "R1";
    if (opts.indexOf("preset") >= 0) applyPreset1();
    if (opts.indexOf("dry") >= 0) { state.model.mode = "direct"; state.model.floors = 15; state.model.floor = 15; }
    var wantTab = (tab && SUBTABS.indexOf(tab) >= 0) ? tab : "";
    state.tab = wantTab || "build";
    if (state.tab === "compare") {
      // 딥링크 옵션 with=CODE,CODE → 함께 비교할 단지(최대 3개)
      var withs = [];
      opts.forEach(function (x) { if (x.indexOf("with=") === 0) withs = x.slice(5).split(","); });
      var list = [code].concat(withs).filter(function (c, i, arr) { return c && arr.indexOf(c) === i; });
      state.cmpCodes = list.filter(function (c) { return !!findApt(c); }).slice(0, 3);
      cmpSave();
    }
    refreshAll();
    // 단지를 새로 열면 3D 시점을 전체 건물 보기로 되돌림(물줄기가 보이도록)
    if (VIEWS.build && VIEWS.build.orbit) { var o = VIEWS.build.orbit; o.az = o.az0; o.el = o.el0; o.dist = 30; o.target.set(0, state.model.floors * 0.5 + 0.6, 0); }
    try { history.replaceState(null, "", "#sim3d/" + encodeURIComponent(code) + (state.tab !== "build" ? "/" + state.tab : "") + opts.map(function (x) { return "/" + encodeURIComponent(x); }).join("")); } catch (e) {}
    // 상단 '단지탐색' 페이지에서 sim3d 페이지로 전환
    var nav = document.querySelector('#nav button[data-pg="sim3d"]');
    if (nav) nav.click();
    if (wantTab) {
      // 상세 분석 탭을 명시한 딥링크(#sim3d/<코드>/compare 등)는 기존 상세 화면을 펼쳐 보여준다.
      revealLegacy(wantTab);
      if (opts.indexOf("zoom") >= 0) applyZoomToSelected();
    } else {
      // 새 3D 체험 기본 화면에서 해당 단지 선택
      collapseLegacy();
      if (window.WLC_EXP3D && window.WLC_EXP3D.pick) { try { window.WLC_EXP3D.pick(code); } catch (e) {} }
    }
  }
  function init() {
    var page = document.getElementById("pg-sim3d");
    if (!page) return;
    if (!T) { var h = document.getElementById("s3head"); if (h) h.innerHTML = '<div class="note">Three.js를 불러오지 못해 3D 화면을 표시할 수 없습니다. app/vendor/three.min.js 파일이 있는지 확인하세요.</div>'; return; }
    if (!hasWebGL()) { var h2 = document.getElementById("s3head"); if (h2) h2.innerHTML = '<div class="note">이 브라우저에서 WebGL을 사용할 수 없어 3D 화면을 표시할 수 없습니다. 최신 Chrome/Edge에서 하드웨어 가속을 켜고 열어보세요.</div>'; return; }
    buildDomAll();
    bindHeaderEvents(); bindBuildEvents(); bindInferEvents(); bindShowerEvents(); bindQualityEvents(); bindCompareEvents();
    try { var saved = JSON.parse(localStorage.getItem("wlc3_cmp3d") || "[]"); if (saved && saved.length) state.cmpCodes = saved.filter(function (c) { return !!findApt(c); }).slice(0, 3); } catch (e) {}
    renderObs(); refreshAll(); refreshShowerUI(); refreshQualityUI();
    // 캔버스 뷰는 해당 탭을 처음 열 때 생성 (activateView)
    if (!window.__wlc3dLoop) { window.__wlc3dLoop = true; requestAnimationFrame(loop); }
  }
  var lastT = 0;
  function pageActive() { var p = document.getElementById("pg-sim3d"); return !!(p && p.classList.contains("active")); }
  function loop(t) {
    requestAnimationFrame(loop);
    if (!pageActive()) { lastT = t; return; }
    if (!legacyOpen()) { lastT = t; return; } // 상세 분석이 접혀 있으면 렌더하지 않음(새 3D 체험이 화면을 사용)
    var dt = Math.min(0.06, Math.max(0.001, (t - lastT) / 1000 || 0.016)); lastT = t;
    for (var k in VIEWS) {
      var v = VIEWS[k]; if (!v || !v.ready || !v.active) continue;
      if (!v.resize()) continue;
      if (v.update) v.update(dt, t / 1000);
      v.renderer.render(v.scene, v.camera);
    }
  }

  function legacyOpen() { var d = document.getElementById("s3legacy"); return !!(d && d.open); }
  // 새 3D 체험(기본 화면)을 접고 기존 상세 분석(2D 도식·관측 조건·사례·검증·비교함)을 펼친다.
  function revealLegacy(tab) {
    var d = document.getElementById("s3legacy"); if (d) d.open = true;
    if (window.WLC_EXP3D && window.WLC_EXP3D.setHidden) { try { window.WLC_EXP3D.setHidden(true); } catch (e) {} }
    var head = $("#s3head"); if (head && !head.children.length) { try { init(); } catch (e) {} }
    showTab(tab || "infer");
    if (d && d.scrollIntoView) { try { d.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {} }
  }
  function collapseLegacy() {
    var d = document.getElementById("s3legacy"); if (d) d.open = false;
    if (window.WLC_EXP3D && window.WLC_EXP3D.setHidden) { try { window.WLC_EXP3D.setHidden(false); } catch (e) {} }
  }
  window.WLC3D = {
    init: init,
    open: open,
    revealLegacy: revealLegacy,
    collapseLegacy: collapseLegacy,
    onShow: function () {
      if (window.WLC_EXP3D && window.WLC_EXP3D.onShow) { try { window.WLC_EXP3D.onShow(); } catch (e) {} }
      if (!legacyOpen()) return; // 기본은 새 3D 체험 화면 — 상세 분석은 펼쳤을 때만 렌더
      var head = $("#s3head");
      if (head && !head.children.length) init();
      if (window.WLC_EXP3D) showTab(state.tab && state.tab !== "build" ? state.tab : "infer");
      else showTab(state.tab || "build");
    },
    showTab: showTab
  };
  document.addEventListener("DOMContentLoaded", function () {
    var d = document.getElementById("s3legacy"); if (!d) return;
    d.addEventListener("toggle", function () {
      if (d.open) {
        if (window.WLC_EXP3D && window.WLC_EXP3D.setHidden) { try { window.WLC_EXP3D.setHidden(true); } catch (e) {} }
        var head = $("#s3head"); if (head && !head.children.length) init();
        if (window.WLC_EXP3D) showTab(state.tab && state.tab !== "build" ? state.tab : "infer");
      } else if (window.WLC_EXP3D && window.WLC_EXP3D.setHidden) {
        try { window.WLC_EXP3D.setHidden(false); } catch (e) {}
      }
    });
  });
})();
