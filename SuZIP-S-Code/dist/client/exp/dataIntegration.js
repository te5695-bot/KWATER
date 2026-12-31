/* Water Living Check 3D — dataIntegration.js
   실제 전국 아파트 공개데이터(WLC_APT · WLC_HIST · WLC_META · WLC_CASES)를 3D 모델 파라미터로 변환한다.
   원칙: 공개 DB에 없는 값(최고층·급수방식·배관 상태)은 만들지 않고 '가상 설정'으로 둔다.
         연식만으로 녹물·부식·수압 저하를 표현하지 않는다. */
(function () {
  "use strict";
  var APT = window.WLC_APT || [];
  var HIST = window.WLC_HIST || { cats: [], by: {} };
  var META = window.WLC_META || {};
  var CASES = window.WLC_CASES || { cases: [], candidates: [], meta: {} };
  var I = { CODE: 0, NAME: 1, SIDO: 2, SGG: 3, EMD: 4, LAT: 5, LON: 6, USE: 7, HH: 8, DONG: 9, HEAT: 10, CORR: 11, MGMT: 12, SALE: 13, CAT: 14, PHONE: 15, ROAD: 16, JIBUN: 17, BUILDER: 18, REC: 19, SIG: 20 };
  var NOWY = 2026;
  var map = new Map();
  APT.forEach(function (a) { map.set(a[I.CODE], a); });

  function findApt(code) { return map.get(code) || null; }
  function ageOf(a) { var y = +(String(a[I.USE] || "").slice(0, 4)); return isFinite(y) && y > 1900 ? NOWY - y : null; }
  function records(code) { return HIST.by[code] || null; }
  function catCount(code, name) {
    var d = records(code), i = HIST.cats.indexOf(name);
    return (d && i >= 0) ? (d.c[i] || 0) : null;
  }
  function wqOfSido(sido) {
    try { var b = META.coverage.waterQuality.bySido[sido]; return (b && b.avg) ? b.avg : null; } catch (e) { return null; }
  }
  /* 3D 모델에 반영하는 단지 특성 (공식/가상 구분) */
  function modelParams(a, opts) {
    opts = opts || {};
    if (!a) return { code: null, name: "단지 미선택", dongs: 0, corrType: "계단식", age: null, floors: opts.floors || 15, mode: opts.mode || "unknown" };
    var corr = a[I.CORR] || "";
    var corrType = corr.indexOf("복도") >= 0 ? "복도식" : corr.indexOf("혼합") >= 0 ? "혼합식" : "계단식";
    return {
      code: a[I.CODE], name: a[I.NAME], addr: a[I.ROAD] || a[I.JIBUN] || "",
      use: a[I.USE] || "", age: ageOf(a),
      hh: a[I.HH] || null, dongs: a[I.DONG] || null,
      heat: a[I.HEAT] || null, corrType: corrType, corrRaw: corr || null,
      mgmt: a[I.MGMT] || null, sale: a[I.SALE] || null, builder: a[I.BUILDER] || null,
      sido: a[I.SIDO] || "", sgg: a[I.SGG] || "", emd: a[I.EMD] || "",
      wq: wqOfSido(a[I.SIDO]),
      records: records(a[I.CODE]) ? records(a[I.CODE]).n : 0,
      // 가상 설정(공개 DB 없음)
      floors: opts.floors || 15, mode: opts.mode || "unknown", dPipe: opts.dPipe || 50
    };
  }
  /* 시설물 클릭 패널 — 공개 기록(계약·입찰 단계)에서 확인된 건수만 표시. 없으면 0건이 아니라 '검색된 기록 없음' */
  function facilityInfo(a, key) {
    var d = a ? records(a[I.CODE]) : null, n = function (c) { var v = a ? catCount(a[I.CODE], c) : null; return v === null ? "기록 없음" : v + "건"; };
    var base = { real: false, via: "가상 구조도", lines: [] };
    switch (key) {
      case "tank":
        return { title: "지하 저수조", tag: "sim", desc: "외부 공급수를 받아 단지로 보내기 전 저장하는 시설(가상 모델). 공개 DB에 저수조 설치 여부·용량은 없습니다.", lines: [["K-apt 공개 기록 · 저수조", n("저수조")]] };
      case "pump":
        return { title: "부스터펌프(가압펌프)", tag: "sim", desc: "수압이 부족할 때 물을 가압해 고층으로 보내는 설비(가상 모델). 정상·저하·정지 상태를 체험할 수 있습니다.", lines: [["K-apt 공개 기록 · 급수펌프", n("급수펌프")], ["K-apt 공개 기록 · 급수설비", n("급수설비")]] };
      case "rooftank":
        return { title: "옥상 물탱크(고가수조)", tag: "sim", desc: "옥상에 물을 올려 높이차(수두)로 급수하는 방식(가상 모델). 공개 DB에 설치 여부는 없습니다.", lines: [["K-apt 공개 기록 · 저수조", n("저수조")]] };
      case "riser":
        return { title: "수직 입상관", tag: "sim", desc: "지하 기계실에서 각 층으로 물을 올리는 주 배관(가상 모델). 관경·길이는 가상 조건으로 계산합니다.", lines: [["K-apt 공개 기록 · 급수배관", n("급수배관")]] };
      case "branch":
        return { title: "층별 분기 배관", tag: "sim", desc: "입상관에서 각 세대로 물을 보내는 분기 배관(가상 모델).", lines: [["K-apt 공개 기록 · 급수배관", n("급수배관")], ["K-apt 공개 기록 · 누수", n("누수")]] };
      case "meter":
        return { title: "수도 계량기", tag: "sim", desc: "세대별 사용량을 계량하는 계량기(가상 모델). 계량기 동파·교체 기록은 공개 기록에서 확인됩니다.", lines: [["K-apt 공개 기록 · 계량기·동파", n("계량기·동파")]] };
      case "valve":
        return { title: "감압밸브", tag: "sim", desc: "높은 공급압력을 낮춰 세대에 공급하는 밸브(가상 모델). 감압밸브 고장 시 수압 변화가 생길 수 있습니다.", lines: [["K-apt 공개 기록 · 급수설비", n("급수설비")]] };
      case "unit":
        return { title: "선택 세대 (욕실·수도꼭지)", tag: "sim", desc: "선택한 층의 세대 내부 급수(가상 모델). 층이 높을수록 높이차가 커져 가용수두가 줄어듭니다.", lines: [["층수", (a && a._floor ? a._floor : "-") + "층 (선택)"], ["세대 수", a && a[I.HH] ? a[I.HH].toLocaleString("ko-KR") + "세대 (공식)" : "미확인"]] };
      default:
        return base;
    }
  }
  function cases() { return (CASES.cases || []).slice(); }
  function caseById(id) { return (CASES.cases || []).filter(function (c) { return c.id === id; })[0] || null; }
  function search(q, limit) {
    q = String(q || "").trim().toLowerCase();
    if (!q) return [];
    var out = [];
    for (var i = 0; i < APT.length && out.length < (limit || 10); i++) {
      var a = APT[i], hay = (a[I.NAME] + " " + a[I.SIDO] + " " + a[I.SGG] + " " + a[I.EMD] + " " + a[I.ROAD]).toLowerCase();
      if (hay.indexOf(q) >= 0) out.push(a);
    }
    return out;
  }
  window.WLC_DATA = {
    I: I, findApt: findApt, ageOf: ageOf, records: records, catCount: catCount, wqOfSido: wqOfSido,
    modelParams: modelParams, facilityInfo: facilityInfo, cases: cases, caseById: caseById, search: search,
    cats: HIST.cats
  };
})();
