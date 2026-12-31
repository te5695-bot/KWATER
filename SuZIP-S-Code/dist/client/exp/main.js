/* Water Living Check 3D — main.js
   'AI 추론·3D' 탭의 기본 화면: Premium Water Digital Twin 3D 수압 체험 (한눈에 보기)
   - SCENE 01 아파트 급수구조 디지털 트윈 / 02 욕실 샤워기 수압 체험 / 03 물줄기 비교 /
     04 물통 충전 / 05 배관 상태·수압 / 06 국내 실증사례 3D 재현
   - 실제 데이터(WLC_APT 등)로 단지 선택·층 선택, 수압/유량은 가상 조건 또는 사용자 직접 측정값만 사용한다.
   - Blender GLB는 http(s) 로컬 서버에서만 로드 시도하고, 없거나 file://이면 절차적 Three.js 모델을 사용한다(숨기지 않고 표시). */
(function () {
  "use strict";
  var T = window.THREE, HYD = window.WLC_HYD, PR = window.WLC_PRESS, DATA = window.WLC_DATA, WP = window.WLC_WATERP;
  if (!T || !HYD || !PR || !DATA || !WP) return;
  if (T && !T.OrbitControls && window.OrbitControls) T.OrbitControls = window.OrbitControls;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var fmt = function (n, d) { return (n === null || n === undefined || isNaN(n)) ? "-" : (+n).toLocaleString("ko-KR", { maximumFractionDigits: d === undefined ? 1 : d, minimumFractionDigits: d === undefined ? 0 : d }); };
  var badge = function (cls, txt) { return '<span class="d4 ' + cls + '">' + esc(txt || { real: "실제 측정", off: "공식 자료", inf: "근거 기반 추론", sim: "가상 시뮬레이션", na: "미확보", user: "사용자 입력" }[cls] || cls) + '</span>'; };

  var SC = ["shower", "apartment", "compare", "tank", "pipe", "cases"];
  var SC_NAME = { shower: "샤워기 수압 체험", apartment: "아파트 급수구조 3D", compare: "물줄기 비교", tank: "물통 충전", pipe: "배관 상태·수압", cases: "국내 사례 3D" };

  var state = {
    code: null, floor: 3, floors: 15, mode: "unknown", ageReflect: true, useGlb: {},
    scene: "shower", quality: "high", autoRotate: false,
    pressureMpa: 0.20, showerMin: 10, showerMode: "virtual", mFlow: 9.0, mMpa: 0.20, stopFlow: false,
    cmp: { on: true, slow: false, elapsed: 0, A: { mode: "virtual", flow: 12, mflow: 12 }, B: { mode: "virtual", flow: 6, mflow: 6 } },
    tank: { cap: 10, mode: "virtual", flow: 9.0, mflow: 9.0, running: false, elapsed: 0 },
    pipe: { state: "normal", mode: "sameQ", D: 50, L: 12, eps: 0.05, supplyMpa: 0.20, targetFlow: 9, users: 6 },
    cases: { id: "CASE01", phase: 0 }
  };

  var R = { renderer: null, env: null, pmrem: null, scenes: {}, active: null, canvas: null, lastT: 0, ready: false, glbMsg: "" };

  /* ================= 수압/유량 계산 ================= */
  function curApt() { return state.code ? DATA.findApt(state.code) : null; }
  function curEps() {
    var a = curApt();
    return (state.ageReflect && a) ? HYD.epsForAge(DATA.ageOf(a)) : 0.05;
  }
  function evalNow() {
    var a = curApt();
    return PR.evaluate(a, { floor: state.floor, floors: state.floors, mode: state.mode, age: a ? DATA.ageOf(a) : null, ageReflect: state.ageReflect });
  }
  function showerFlow() {
    if (state.stopFlow) return 0;
    return state.showerMode === "measured" ? Math.max(0, +state.mFlow || 0) : HYD.showerFlowFromMpa(state.pressureMpa);
  }
  function showerPressure() { return state.showerMode === "measured" ? Math.max(0, +state.mMpa || 0) : state.pressureMpa; }
  function cmpFlow(side) {
    var s = state.cmp[side];
    return s.mode === "measured" ? Math.max(0, +s.mflow || 0) : Math.max(0, +s.flow || 0);
  }
  function tankFlow() {
    var t = state.tank;
    return t.mode === "measured" ? Math.max(0, +t.mflow || 0) : Math.max(0, +t.flow || 0);
  }
  function pipeCalc() {
    var p = state.pipe;
    var effD = p.state === "sediment" ? p.D * 0.65 : p.D;         // 침전물로 유효 관경 35% 감소(가상)
    var eps = p.state === "cleaned" ? 0.015 : p.eps;              // 교체·세척 후 거칠기(가상)
    var Q = p.users * 8;                                           // 동시 사용 조건(세대×8 L/min, 가상)
    var sameQ = HYD.pipeLoss({ Qlpm: p.targetFlow, Dmm: effD, Lm: p.L, epsMM: eps });
    var samePflow = HYD.maxFlowAtSupply({ supplyMpa: p.supplyMpa, Dmm: effD, Lm: p.L, epsMM: eps, elevM: 0 });
    var sameP = HYD.pipeLoss({ Qlpm: samePflow, Dmm: effD, Lm: p.L, epsMM: eps });
    var supplyHead = HYD.headFromMpa(p.supplyMpa);
    return { effD: effD, eps: eps, Qusers: Q, sameQ: sameQ, sameP: sameP, samePflow: samePflow, supplyHead: supplyHead,
      needMpa: HYD.mpaFromHead(sameQ.total), margin: supplyHead - sameQ.total };
  }

  /* ================= DOM 셸 ================= */
  function shell() {
    var root = $("#exp3d"); if (!root) return false;
    root.innerHTML = ''
      + '<div class="x3" id="x3root">'
      + ' <div class="x3-head">'
      + '  <div class="x3-title"><h1>3D 수압 체험</h1><p>단지를 고르고 <b>우리 집 층수</b>를 고르면 물이 잘 나오는지 한눈에 보여줍니다. 샤워기·배관·물통을 실제 3D(WebGL)로 바로 체험하세요.</p></div>'
      + '  <div class="x3-pick"><input id="x3q" placeholder="단지명·지역명 검색 (예: 대원칸타빌2차, 수내푸른마을)" autocomplete="off"><button class="btn primary" id="x3go">검색</button><div class="x3-res" id="x3res"></div></div>'
      + '  <div class="x3-opts"><select id="x3qual" title="그래픽 품질"><option value="high">그래픽: 고사양</option><option value="low">그래픽: 저사양</option></select><button class="btn sm" id="x3Full">전체화면</button></div>'
      + ' </div>'
      + ' <div class="x3-quick" id="x3quick">빠른 선택: <button data-x3="A36784101">대원칸타빌2차(청주)</button><button data-x3="A46377908">수내푸른마을(성남)</button><button data-x3="A36082012">율량현대산업개발(청주)</button><button data-x3="A50013011">오치주공2단지(광주)</button><span class="x3-muted">※ 공개 DB에 최고층·급수방식이 없어 보라색 <b>가상 설정</b>으로 시작합니다.</span></div>'
      + ' <div class="x3-summary">'
      + '  <div class="x3-me" id="x3me"></div>'
      + '  <div class="x3-vd" id="x3vd"></div>'
      + '  <div class="x3-strip" id="x3strip"></div>'
      + ' </div>'
      + ' <div class="x3-tabs" id="x3tabs">' + SC.map(function (k, i) { return '<button data-sc="' + k + '">' + (i + 1) + '. ' + SC_NAME[k] + '</button>'; }).join("") + '</div>'
      + ' <div class="x3-grid">'
      + '  <div class="x3-stage" id="x3stage"><canvas id="x3cv"></canvas>'
      + '   <div class="x3-hud" id="x3hud"></div>'
      + '   <div class="x3-tools"><button class="btn sm" id="x3Reset">시점 초기화</button><button class="btn sm" id="x3Auto">자동 회전</button><button class="btn sm" id="x3Glb" title="Blender로 만든 apartment.glb가 로컬 서버 models/ 폴더에 있을 때 절차 모델 대신 불러옵니다">Blender GLB</button></div>'
      + '   <div class="x3-legend" id="x3legend"></div>'
      + '   <div class="x3-toast" id="x3toast"></div>'
      + '  </div>'
      + '  <div class="x3-side" id="x3side"></div>'
      + ' </div>'
      + ' <div class="x3-foot">'
      + '  <div class="x3-disc"><b>모델 안내</b>: 3D 아파트·욕실은 공개자료(동수·복도유형·사용승인)와 <b>가상 조건</b>(최고층·급수방식·관경·펌프)으로 만든 대표 모델이며 실제 건축도면·내부 배관과 다릅니다. 물줄기·유량은 가상 체험 모델 또는 사용자가 직접 잰 값만 사용하고, 실제 단지의 수압을 예측하지 않습니다.</div>'
      + '  <div class="x3-legacybar"><button class="btn sm" id="x3Legacy">상세 분석 · 검증 펼치기 (2D 수압 추론 도식 · 관측 조건 · 사례 원문 대조 · 검증 대시보드)</button></div>'
      + ' </div>'
      + '</div>';
    return true;
  }

  /* ================= 상단 요약 ================= */
  function refreshTop() {
    var a = curApt(), ev = evalNow(), p = a ? DATA.modelParams(a, { floors: state.floors, mode: state.mode }) : null;
    var me = $("#x3me");
    if (me) {
      me.innerHTML = ''
        + '<div class="x3-k">선택 아파트</div>'
        + (a
          ? '<div class="x3-apt"><b>' + esc(a[1]) + '</b><small>' + esc(a[2] + " " + a[3] + " " + a[4]) + '</small></div>'
            + '<div class="x3-facgrid">'
            + '<div><span>사용승인</span><b>' + esc(a[7] || "미확인") + (p.age !== null ? " (" + p.age + "년)" : "") + '</b></div>'
            + '<div><span>세대수</span><b>' + (a[8] ? fmt(a[8]) + "세대" : "미확인") + '</b></div>'
            + '<div><span>동수</span><b>' + (a[9] ? a[9] + "개동" : "미확인") + '</b></div>'
            + '<div><span>복도유형</span><b>' + esc(p.corrType) + '</b></div>'
            + '<div><span>최고층</span><b class="x3-virt">' + state.floors + '층 (가상)</b></div>'
            + '<div><span>급수방식</span><b class="x3-virt">' + (state.mode === "unknown" ? "미확인→부스터 (가상)" : ({ booster: "부스터", elevated: "고가수조", direct: "직결" }[state.mode] + " (가상)")) + '</b></div>'
            + '</div>'
          : '<div class="x3-apt"><b>단지를 검색·선택하세요</b><small>단지 없이도 가상 조건 체험은 동작합니다.</small></div>')
        + '<div class="x3-row"><label for="x3fl">우리 집 층수 <b id="x3flv">' + state.floor + '층</b></label><input type="range" id="x3fl" min="1" max="' + state.floors + '" value="' + state.floor + '"></div>'
        + '<div class="x3-adv"><label>최고층(가상) <select id="x3maxfl">' + [5, 10, 15, 20, 25].map(function (v) { return '<option value="' + v + '"' + (v === state.floors ? " selected" : "") + '>' + v + '층</option>'; }).join("") + '</select></label>'
        + '<label>급수방식(가상) <select id="x3mode"><option value="unknown"' + (state.mode === "unknown" ? " selected" : "") + '>미확인→부스터</option><option value="booster"' + (state.mode === "booster" ? " selected" : "") + '>부스터</option><option value="elevated"' + (state.mode === "elevated" ? " selected" : "") + '>고가수조</option><option value="direct"' + (state.mode === "direct" ? " selected" : "") + '>직결급수</option></select></label>'
        + '<label>연식 반영(가상) <select id="x3age"><option value="1"' + (state.ageReflect ? " selected" : "") + '>켬</option><option value="0"' + (!state.ageReflect ? " selected" : "") + '>끔</option></select></label></div>';
    }
    var vd = $("#x3vd");
    if (vd) {
      var t = ev.tier, pct = ev.jr > 0 ? Math.round(ev.jr * 100) : 0;
      vd.className = "x3-vd " + t.cls;
      vd.innerHTML = ''
        + '<div class="x3-k">' + state.floor + '층 · 물 나오는 정도(상대)</div>'
        + '<div class="x3-vw">' + t.word + '</div>'
        + '<div class="x3-vp"><b>' + pct + '%</b> <span>1층 물줄기 대비 √(H' + state.floor + '층 ÷ H1층) · 배관 거칠기 ε ' + ev.eps.toFixed(2) + 'mm(가상)</span></div>'
        + '<div class="x3-bar ' + t.cls + '"><i style="width:' + pct + '%"></i></div>'
        + '<div class="x3-vn">' + badge("sim") + ' 가상 조건 기준입니다. 실제 이 단지의 수압을 측정한 값이 아닙니다.</div>';
    }
    var fl = $("#x3fl"); if (fl) { fl.max = state.floors; fl.value = state.floor; }
    var flv = $("#x3flv"); if (flv) flv.textContent = state.floor + "층";
    var strip = $("#x3strip");
    if (strip) {
      var flow = showerFlow(), m = PR.showerMetrics(flow, state.showerMin), eb = state.showerMode === "measured" ? badge("real", "직접 측정") : badge("sim", "가상 체험");
      strip.innerHTML = ''
        + '<div class="x3-st"><span>유량</span><b>' + (flow > 0 ? fmt(flow, 2) + ' L/min' : '0 (공급 중단)') + '</b><small>' + eb + '</small></div>'
        + '<div class="x3-st"><span>10L 충전시간</span><b>' + (flow > 0 ? PR.fmtSec(m.fill10s) : '충전 불가') + '</b><small>10 ÷ 유량 × 60</small></div>'
        + '<div class="x3-st"><span>' + state.showerMin + '분 사용량</span><b>' + fmt(m.use10minL, 0) + ' L</b><small>유량 × 시간</small></div>'
        + '<div class="x3-st"><span>2L 생수병 환산</span><b>' + fmt(m.bottles2L, 1) + '개</b><small>사용량 ÷ 2L</small></div>';
    }
  }

  /* ================= 렌더러 / 장면 관리 ================= */
  function ensureRenderer() {
    if (R.renderer) return true;
    var c = $("#x3cv"); if (!c) return false;
    try {
      R.renderer = new T.WebGLRenderer({ canvas: c, antialias: state.quality !== "low", powerPreference: "high-performance" });
    } catch (e) {
      var st = $("#x3stage"); if (st) st.innerHTML = '<div class="x3-err">이 브라우저에서 WebGL을 사용할 수 없습니다. Chrome/Edge 최신 버전에서 하드웨어 가속을 켜고 열어 주세요.<br><small>' + esc(e.message || "") + '</small></div>';
      return false;
    }
    R.canvas = c;
    R.renderer.outputEncoding = T.sRGBEncoding;
    R.renderer.toneMapping = T.ACESFilmicToneMapping;
    R.renderer.toneMappingExposure = 1.05;
    R.renderer.localClippingEnabled = true;
    R.renderer.shadowMap.type = T.PCFSoftShadowMap;
    applyQuality();
    if (window.RoomEnvironment) {
      R.pmrem = new T.PMREMGenerator(R.renderer);
      R.env = R.pmrem.fromScene(new window.RoomEnvironment(), 0.04).texture;
    }
    c.addEventListener("pointerdown", onPointerDown);
    c.addEventListener("pointerup", onPointerUp);
    window.addEventListener("resize", resize);
    return true;
  }
  function applyQuality() {
    if (!R.renderer) return;
    var hi = state.quality !== "low";
    R.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, hi ? 2 : 1));
    R.renderer.shadowMap.enabled = hi;
    R.renderer.shadowMap.needsUpdate = true;
  }
  function resize() {
    if (!R.renderer) return;
    var host = $("#x3stage"); if (!host) return;
    var w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    R.renderer.setSize(w, h, false);
    if (R.active && R.active.camera) { R.active.camera.aspect = w / h; R.active.camera.updateProjectionMatrix(); }
  }
  function sceneTimeScale() { return (state.scene === "compare" && state.cmp.slow) ? 0.35 : 1; }

  function newCam(ctlOpts) {
    var cam = new T.PerspectiveCamera(40, 16 / 9, 0.03, 200);
    var ctl = new T.OrbitControls(cam, R.canvas);
    ctl.enableDamping = true; ctl.dampingFactor = 0.07; ctl.screenSpacePanning = true;
    ctl.autoRotateSpeed = 0.9;
    Object.keys(ctlOpts || {}).forEach(function (k) { ctl[k] = ctlOpts[k]; });
    return { cam: cam, ctl: ctl };
  }
  function baseScene(bg) {
    var s = new T.Scene();
    s.background = new T.Color(bg || 0xeef3f8);
    if (R.env) s.environment = R.env;
    return s;
  }
  function hemi(dir, dx, dy, dz, color, parent) {
    var d = new T.DirectionalLight(color || 0xffffff, dir);
    d.position.set(dx, dy, dz); d.castShadow = state.quality !== "low";
    if (d.castShadow) { d.shadow.mapSize.set(1024, 1024); d.shadow.bias = -0.0006; d.shadow.camera.near = 0.5; d.shadow.camera.far = 60; }
    parent.add(d); return d;
  }
  /* 환경맵(RoomEnvironment)은 물리 기반 조명용이라 그대로 쓰면 밝은 재질이 하얗게 뜬다.
     비금속 재질의 envMapIntensity 상한을 낮춰 타일·외벽·배관 색이 또렷하게 보이도록 맞춘다. */
  function tameEnv(root, kd, km) {
    var seen = [];
    root.traverse(function (o) {
      if (!o.material) return;
      var ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(function (m) {
        if (seen.indexOf(m) >= 0) return; seen.push(m);
        if (!(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) return;
        var metal = (m.metalness || 0) >= 0.6;
        var k = metal ? (km === undefined ? 0.8 : km) : (kd === undefined ? 0.3 : kd);
        var cur = (m.envMapIntensity === undefined ? 1 : m.envMapIntensity);
        m.envMapIntensity = Math.min(cur, k);
        m.needsUpdate = true;
      });
    });
  }
  function flyTo(sc, pos, target, dur) {
    dur = dur || 1.0;
    if (window.gsap) {
      window.gsap.to(sc.camera.position, { x: pos.x, y: pos.y, z: pos.z, duration: dur, ease: "power2.inOut" });
      window.gsap.to(sc.controls.target, { x: target.x, y: target.y, z: target.z, duration: dur, ease: "power2.inOut", onUpdate: function () { sc.controls.update(); } });
    } else {
      sc.camera.position.copy(pos); sc.controls.target.copy(target); sc.controls.update();
    }
  }

  /* ================= SCENE 02: 샤워기 ================= */
  function buildShower() {
    var scene = baseScene(0xeef3f8);
    var c = newCam({ minDistance: 1.1, maxDistance: 9, maxPolarAngle: 1.56 });
    c.cam.fov = 44; c.cam.position.set(1.55, 1.66, 3.85); c.ctl.target.set(-0.42, 1.2, -0.5); c.ctl.update();
    // 바깥 바닥(욕실 밖 복도 느낌)
    var out = new T.Mesh(new T.PlaneGeometry(14, 12), new T.MeshStandardMaterial({ color: 0xdfe7f0, roughness: 0.85 }));
    out.rotation.x = -Math.PI / 2; out.position.y = -0.012; out.receiveShadow = true; scene.add(out);
    var bath = window.WLC_BATH.build({ quality: state.quality, shadows: state.quality !== "low" });
    scene.add(bath.group);
    var sc = {
      name: "shower", scene: scene, camera: c.cam, controls: c.ctl, bath: bath, home: { pos: c.cam.position.clone(), target: c.ctl.target.clone() },
      onShow: function () { bath.setFlow(showerFlow()); },
      applyFlow: function () { bath.setFlow(showerFlow()); },
      update: function (dt, t) { bath.update(dt, t, sceneTimeScale()); },
      resetView: function () { flyTo(sc, sc.home.pos, sc.home.target, 0.8); },
      dispose: function () { bath.dispose(); }
    };
    return sc;
  }

  /* ================= SCENE 03: 비교 ================= */
  function buildCompare() {
    var scene = baseScene(0xeef3f8);
    var c = newCam({ minDistance: 2.5, maxDistance: 16, maxPolarAngle: 1.55 });
    c.cam.fov = 38; c.cam.position.set(0, 1.9, 7.6); c.ctl.target.set(0, 1.15, -0.1); c.ctl.update();
    var floor = new T.Mesh(new T.PlaneGeometry(12, 8), new T.MeshStandardMaterial({ color: 0xe2e9f1, roughness: 0.8 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.012, 0); scene.add(floor);
    var A = window.WLC_BATH.build({ quality: state.quality, shadows: false });
    var B = window.WLC_BATH.build({ quality: state.quality, shadows: false });
    A.group.position.x = -1.62; B.group.position.x = 1.62;
    A.group.scale.setScalar(0.98); B.group.scale.setScalar(0.98);
    scene.add(A.group); scene.add(B.group);
    var la = window.WLC_APT3D.labelSprite("A · 현재 거주지", "rgba(11,37,69,0.94)"); la.position.set(-1.62, 2.9, 0.3); la.scale.multiplyScalar(0.34); scene.add(la);
    var lb = window.WLC_APT3D.labelSprite("B · 이사 예정지", "rgba(0,86,160,0.94)"); lb.position.set(1.62, 2.9, 0.3); lb.scale.multiplyScalar(0.34); scene.add(lb);
    // 가운데 구분 기둥
    var div = new T.Mesh(new T.BoxGeometry(0.05, 2.9, 0.05), new T.MeshStandardMaterial({ color: 0x9fb3c8, roughness: 0.4, metalness: 0.5 }));
    div.position.set(0, 1.45, -1.2); scene.add(div);
    var sc = {
      name: "compare", scene: scene, camera: c.cam, controls: c.ctl, A: A, B: B, home: { pos: c.cam.position.clone(), target: c.ctl.target.clone() },
      onShow: function () { sc.applyFlow(); },
      applyFlow: function () {
        var fA = state.cmp.on ? cmpFlow("A") : 0, fB = state.cmp.on ? cmpFlow("B") : 0;
        A.setFlow(fA); B.setFlow(fB);
      },
      update: function (dt, t) { var ts = sceneTimeScale(); A.update(dt, t, ts); B.update(dt, t, ts); if (state.cmp.on) state.cmp.elapsed += (arguments[2] === undefined ? dt : arguments[2]); },
      resetView: function () { flyTo(sc, sc.home.pos, sc.home.target, 0.8); },
      dispose: function () { A.dispose(); B.dispose(); }
    };
    return sc;
  }

  /* ================= SCENE 01: 아파트 ================= */
  function buildApartment() {
    var scene = baseScene(0xf2f6fa);
    var c = newCam({ minDistance: 8, maxDistance: 190, maxPolarAngle: 1.53 });
    c.cam.fov = 38;
    var apt = curApt(), mp = todayParams();
    var model = window.WLC_APT3D.build({ floors: state.floors, mode: state.mode, corrType: mp.corrType, floor: state.floor, quality: state.quality });
    tameEnv(model.group, 0.26, 0.75);
    scene.add(model.group);
    scene.add(new T.HemisphereLight(0xffffff, 0x9fb0c3, 0.62));
    var sun = hemi(1.15, 26, 40, 22, 0xfff6e8, scene); sun.shadow.camera.far = 130;
    sun.shadow.camera.left = -30; sun.shadow.camera.right = 30; sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -20;
    var ov = model.overallView();
    c.cam.position.copy(ov.pos); c.ctl.target.copy(ov.target); c.ctl.update();
    var sc = {
      name: "apartment", scene: scene, camera: c.cam, controls: c.ctl, model: model, home: { pos: ov.pos.clone(), target: ov.target.clone() },
      glb: { name: "apartment", url: "models/apartment.glb", height: state.floors * 3.0 + 2.2, proc: model.group },
      onShow: function () { sc.applyAll(); applyGlb(sc); },
      applyAll: function () {
        model.setFloor(state.floor); model.setFloor(state.floor);
        if ($("#x3wtr")) model.setTransparency(+$("#x3wtr").value / 100);
        if ($("#x3sec")) model.setSection(+$("#x3sec").value);
        if ($("#x3lbl")) model.setLabels($("#x3lbl").checked);
        if ($("#x3flw")) model.setFlow($("#x3flw").checked);
      },
      focusFloor: function () { var f = model.focusPoint(state.floor); flyTo(sc, f.pos, f.target, 1.1); },
      viewPreset: function (kind) {
        if (kind === "ext") { flyTo(sc, sc.home.pos, sc.home.target, 0.9); }
        else if (kind === "in") { var f = model.focusPoint(state.floor); flyTo(sc, f.pos, f.target, 0.9); }
        else if (kind === "base") { var b = model.basementView(); flyTo(sc, b.pos, b.target, 0.9); }
      },
      update: function (dt, t) { model.update(dt, t); },
      resetView: function () { flyTo(sc, sc.home.pos, sc.home.target, 0.8); },
      dispose: function () { model.dispose(); }
    };
    return sc;
  }
  function todayParams() {
    var a = curApt();
    if (!a) return { corrType: "계단식" };
    return DATA.modelParams(a, { floors: state.floors, mode: state.mode });
  }
  function invalidateApartment() {
    var old = R.scenes.apartment;
    if (old && old.dispose) { try { old.dispose(); } catch (e) {} }
    delete R.scenes.apartment;
    if (state.scene === "apartment") { R.active = null; showScene("apartment"); }
  }

  /* ================= SCENE 04: 물통 ================= */
  function buildTank() {
    var scene = baseScene(0xf2f6fa);
    var c = newCam({ minDistance: 0.8, maxDistance: 3.6, maxPolarAngle: 1.5 });
    c.cam.fov = 34; c.cam.position.set(0.82, 0.7, 1.6); c.ctl.target.set(0.02, 0.31, 0); c.ctl.update();
    scene.add(new T.HemisphereLight(0xffffff, 0xaab8c7, 0.7));
    var dl = hemi(1.0, 1.2, 2.2, 1.6, 0xffffff, scene); dl.shadow.camera.far = 8;
    var M = window.WLC_MATS.mats();
    var table = new T.Mesh(new T.CylinderGeometry(0.5, 0.52, 0.04, 48), new T.MeshStandardMaterial({ color: 0x0b2545, roughness: 0.5, envMapIntensity: 0.05 })); table.position.y = -0.02; table.receiveShadow = true; scene.add(table);
    scene.add(new T.Mesh(new T.CylinderGeometry(0.78, 0.78, 0.02, 48), new T.MeshStandardMaterial({ color: 0xdfe6ee, roughness: 0.85, envMapIntensity: 0.2 })).translateY(-0.05));
    var baseY = 0.012, capH = 0.5, Rr = 0.17;
    var outer = new T.Mesh(new T.CylinderGeometry(Rr, Rr, capH, 48, 1, true), M.glassTank); outer.position.y = baseY + capH / 2; outer.renderOrder = 3; scene.add(outer);
    var bottom = new T.Mesh(new T.CylinderGeometry(Rr, Rr, 0.012, 48), M.chrome); bottom.position.y = baseY; scene.add(bottom);
    var ring = new T.Mesh(new T.TorusGeometry(Rr, 0.008, 8, 48), M.chrome); ring.rotation.x = Math.PI / 2; ring.position.y = baseY + capH; scene.add(ring);
    // 눈금 라벨(곡면)
    var labels = new T.Group(); scene.add(labels);
    function buildLabels(cap) {
      while (labels.children.length) { var ch = labels.children.pop(); if (ch.geometry) ch.geometry.dispose(); if (ch.material) { if (ch.material.map) ch.material.map.dispose(); ch.material.dispose(); } }
      var lg = new T.CylinderGeometry(Rr + 0.002, Rr + 0.002, capH, 32, 1, true, -0.55, 1.1);
      var lm = new T.MeshBasicMaterial({ map: window.WLC_MATS.graduations(cap), transparent: true, side: T.DoubleSide, depthWrite: false });
      var mesh = new T.Mesh(lg, lm); mesh.position.y = baseY + capH / 2; mesh.renderOrder = 5; labels.add(mesh);
    }
    buildLabels(state.tank.cap);
    // 물
    var waterMat = new T.MeshStandardMaterial({ color: 0x35d6ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.62, envMapIntensity: 1.25 });
    var water = new T.Mesh(new T.CylinderGeometry(Rr - 0.006, Rr - 0.006, 1, 40), waterMat); water.receiveShadow = true; scene.add(water);
    var surfMat = new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uAmp: { value: 0.004 }, uColor: { value: new T.Color(0x35d6ff) }, uColor2: { value: new T.Color(0x1aa7d6) }, uOpacity: { value: 0.9 } },
      vertexShader: WP.SURF_VERT, fragmentShader: WP.SURF_FRAG, transparent: true, side: T.DoubleSide
    });
    var surf = new T.Mesh(new T.CircleGeometry(Rr - 0.007, 40), surfMat); surf.rotation.x = -Math.PI / 2; scene.add(surf);
    // 크롬 수도꼭지
    function chromeTube(pts, r) { var m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); })), 24, r, 10, false), M.chrome); m.castShadow = true; scene.add(m); return m; }
    chromeTube([[-0.42, -0.02, 0], [-0.42, 0.72, 0], [-0.34, 0.83, 0], [-0.16, 0.84, 0], [-0.10, 0.78, 0]], 0.02);
    var tip = new T.Vector3(-0.085, 0.765, 0);
    var streamCount = state.quality === "low" ? 50 : 90;
    var sp = WP.makePoints(streamCount, 0x35d6ff);
    sp.pts.material.uniforms.uPx.value = 6.5; sp.pts.material.uniforms.uMin.value = 1.5; sp.pts.material.uniforms.uMax.value = 8;
    tameEnv(scene, 0.25, 0.8);
    var sph = new Float32Array(streamCount), sv0 = 0.85;
    for (var i = 0; i < streamCount; i++) sph[i] = Math.random();
    scene.add(sp.pts);
    var sc = {
      name: "tank", scene: scene, camera: c.cam, controls: c.ctl, home: { pos: c.cam.position.clone(), target: c.ctl.target.clone() },
      setCap: function (cap) { buildLabels(cap); },
      onShow: function () { sc.applyFlow(); },
      applyFlow: function () { },
      update: function (dt, t) {
        var rdt = arguments[2] === undefined ? dt : arguments[2]; // 실제 경과 시간(초) — 수위 = 유량 × 실제 경과초 ÷ 60
        var tk = state.tank, flow = tankFlow(), cap = tk.cap;
        if (tk.running) {
          tk.elapsed += rdt;
          var vol = HYD.currentVolume(cap, flow, tk.elapsed);
          if (flow > 0 && vol >= cap - 1e-9) { tk.running = false; if (typeof window.__x3TankDone === "function") window.__x3TankDone(); refreshSide(); }
        }
        var vol = HYD.currentVolume(cap, flow, tk.running || tk.elapsed > 0 ? tk.elapsed : 0);
        var frac = cap > 0 ? Math.min(1, vol / cap) : 0;
        var h = Math.max(0.0001, capH * frac);
        water.visible = frac > 0.0005;
        water.scale.set(1, h, 1); water.position.y = baseY + 0.006 + h / 2;
        surf.visible = frac > 0.0005;
        surf.position.y = baseY + 0.008 + h;
        surfMat.uniforms.uTime.value = t;
        surfMat.uniforms.uAmp.value = 0.002 + (tk.running ? 0.006 : 0.0015);
        // 흐르는 물줄기(꼭지 → 수면)
        var surfY = baseY + 0.008 + h, on = flow > 0.05 && (tk.running || frac < 1);
        for (var k = 0; k < streamCount; k++) {
          if (!on) { sp.alpha[k] = 0; sp.pos[k * 3 + 1] = -999; continue; }
          sph[k] = (sph[k] + dt * (0.85 + 0.25 * Math.min(1.5, flow / 9))) % 1;
          var tt = sph[k] * 0.32;
          var y = tip.y - sv0 * tt - 0.5 * 9.81 * tt * tt;
          if (y < surfY) y = surfY;
          sp.pos[k * 3] = tip.x + Math.sin(k * 1.7 + t * 6) * 0.004 + (sph[k] - 0.5) * 0.02;
          sp.pos[k * 3 + 1] = y;
          sp.pos[k * 3 + 2] = tip.z + (k % 7 - 3) * 0.003;
          sp.size[k] = 1.8 + 1.6 * (1 - sph[k]);
          sp.alpha[k] = 0.55 + 0.35 * Math.sin(t * 16 + k);
        }
        sp.geo.attributes.position.needsUpdate = true; sp.geo.attributes.aSize.needsUpdate = true; sp.geo.attributes.aAlpha.needsUpdate = true;
      },
      resetRun: function () { state.tank.elapsed = 0; state.tank.running = false; },      resetView: function () { flyTo(sc, sc.home.pos, sc.home.target, 0.8); },
      dispose: function () { }
    };
    return sc;
  }

  /* ================= SCENE 05: 배관 ================= */
  function buildPipe() {
    var scene = baseScene(0xf2f6fa);
    var c = newCam({ minDistance: 1.2, maxDistance: 6, maxPolarAngle: 1.52 });
    c.cam.fov = 38; c.cam.position.set(0.5, 1.05, 2.3); c.ctl.target.set(0, 0.02, 0); c.ctl.update();
    scene.add(new T.HemisphereLight(0xffffff, 0xaab8c7, 0.75));
    hemi(1.0, 2, 3.5, 2.5, 0xffffff, scene);
    var grp = new T.Group(); scene.add(grp);
    var flow = null;
    var steel = new T.MeshStandardMaterial({ color: 0xc9d5e2, metalness: 0.95, roughness: 0.25, side: T.DoubleSide, envMapIntensity: 0.6 });
    var outerMat = new T.MeshStandardMaterial({ color: 0x008cff, metalness: 0.4, roughness: 0.32, side: T.DoubleSide, envMapIntensity: 0.5, transparent: true, opacity: 0.92, emissive: 0x008cff, emissiveIntensity: 0.18 });
    var sedMat = new T.MeshStandardMaterial({ color: 0x7a6650, roughness: 0.95, metalness: 0.0, side: T.DoubleSide });
    var edgeMat = new T.LineBasicMaterial({ color: 0x0b2545 });
    function clear() { while (grp.children.length) { var ch = grp.children.pop(); if (ch.geometry) ch.geometry.dispose(); } }
    var sc = {
      name: "pipe", scene: scene, camera: c.cam, controls: c.ctl, home: { pos: c.cam.position.clone(), target: c.ctl.target.clone() },
      rebuild: function () {
        clear();
        var pc = pipeCalc(), p = state.pipe;
        var rVis = 0.04 + Math.max(10, pc.effD) * 0.0022;
        var Lvis = 1.7 + Math.min(1, p.L / 40) * 1.4;
        var wall = Math.min(0.02, rVis * 0.18);
        function half(r, thetaStart, thetaLen) { var g = new T.CylinderGeometry(r, r, Lvis, 48, 1, true, thetaStart, thetaLen); g.rotateZ(-Math.PI / 2); return g; }
        // 바깥 껍질(상단 절개: 윗부분이 뚫린 절개 모델) → thetaStart=π..2π 는 x_local≤0 → 회전 후 y≥0 (윗부분). 원하는 것은 '윗부분 제거' → thetaStart=0, length π (x_local≥0 → y≤0, 아래쪽 절반 유지)
        var shell = new T.Mesh(half(rVis, 0, Math.PI), outerMat); grp.add(shell);
        var inner = new T.Mesh(half(rVis - wall, 0.03, Math.PI - 0.06), steel); inner.renderOrder = 1; grp.add(inner);
        var sedR = (rVis - wall) * 0.62;
        if (p.state === "sediment") {
          var sed = new T.Mesh(half(sedR, 0.06, Math.PI - 0.12), sedMat); sed.renderOrder = 2; grp.add(sed);
        } else if (p.state === "cleaned") {
          inner.material = new T.MeshStandardMaterial({ color: 0xe8f2fb, metalness: 0.95, roughness: 0.08, side: T.DoubleSide, envMapIntensity: 0.65 });
        }
        // 절개 단면(양 끝 반원 테두리) + 길이 방향 모서리
        var e1 = new T.LineSegments(new T.EdgesGeometry(half(rVis, 0, Math.PI), 30), edgeMat); grp.add(e1);
        // 받침대
        var stand = new T.Mesh(new T.BoxGeometry(Lvis + 0.5, 0.05, 0.9), new T.MeshStandardMaterial({ color: 0xdfe7f0, roughness: 0.85 }));
        stand.position.y = -rVis - 0.09; stand.receiveShadow = true; grp.add(stand);
        var label = window.WLC_APT3D.labelSprite(p.state === "sediment" ? "침전물로 유효 관경 감소" : p.state === "cleaned" ? "교체·세척 후" : "정상 통수", "rgba(11,37,69,0.92)");
        label.scale.multiplyScalar(0.15);
        label.position.set(0, rVis + 0.42, 0); grp.add(label);
        // 흐름 입자
        flow = WP.createPipeFlow({ length: Lvis * 0.96, radius: Math.max(0.02, (rVis - wall) * (p.state === "sediment" ? 0.56 : 0.82)), count: state.quality === "low" ? 110 : 210, speed: 0.6 });
        grp.add(flow.pts);
        sc._vis = { rVis: rVis, Lvis: Lvis };
      },
      onShow: function () { sc.rebuild(); },
      update: function (dt, t) {
        if (!flow) return;
        var pc = pipeCalc();
        var Qlpm = state.pipe.mode === "sameQ" ? state.pipe.targetFlow : pc.samePflow;
        var loss = state.pipe.mode === "sameQ" ? pc.sameQ : pc.sameP;
        var sp = Math.max(0.05, Math.min(3.5, loss.v * 0.55));
        flow.setSpeed(sp);
        flow.update(dt, t);
      },
      resetView: function () { flyTo(sc, sc.home.pos, sc.home.target, 0.8); },
      dispose: function () { clear(); }
    };
    return sc;
  }

  /* ================= SCENE 06: 국내 사례 ================= */
  function buildCases() {
    var scene = baseScene(0xf2f6fa);
    var c = newCam({ minDistance: 2.5, maxDistance: 22, maxPolarAngle: 1.5 });
    c.cam.fov = 40; c.cam.position.set(5.4, 4.4, 10.6); c.ctl.target.set(-0.2, 1.7, 0); c.ctl.update();
    scene.add(new T.HemisphereLight(0xffffff, 0xaab8c7, 0.7));
    var dl = hemi(1.05, 5, 8, 6, 0xffffff, scene);
    var M = window.WLC_MATS.mats();
    var ground = new T.Mesh(new T.PlaneGeometry(30, 22), new T.MeshStandardMaterial({ color: 0xe4eaf1, roughness: 0.9 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    var groups = {};
    function mkBuilding(w, h, d, x, z) {
      var g = new T.Group();
      var b = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: 0xd6dee8, roughness: 0.75 }));
      b.position.set(0, h / 2, 0); b.castShadow = true; b.receiveShadow = true; g.add(b);
      var glass = new T.MeshStandardMaterial({ color: 0x5f9fc9, roughness: 0.1, metalness: 0.2 });
      var floors = Math.max(2, Math.round(h / 0.8));
      for (var f = 0; f < floors; f++) {
        var wy = 0.5 + f * (h - 0.6) / floors;
        for (var k = -1; k <= 1; k++) {
          var win = new T.Mesh(new T.BoxGeometry(w * 0.18, 0.28, 0.04), glass); win.position.set(k * w * 0.28, wy, d / 2 + 0.02); g.add(win);
        }
        var sl = new T.Mesh(new T.BoxGeometry(w + 0.08, 0.04, d + 0.08), new T.MeshStandardMaterial({ color: 0xcfd8e3, roughness: 0.8 }));
        sl.position.set(0, f * h / floors + 0.02, 0); g.add(sl);
      }
      g.position.set(x, 0, z); scene.add(g); return g;
    }
    function pipe(a, b, r, mat) {
      var va = new T.Vector3(a[0], a[1], a[2]), vb = new T.Vector3(b[0], b[1], b[2]);
      var dir = new T.Vector3().subVectors(vb, va), len = dir.length();
      var m = new T.Mesh(new T.CylinderGeometry(r, r, len, 14), mat || M.pipe.clone());
      m.position.copy(va).addScaledVector(dir, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize()); m.castShadow = true; return m;
    }
    function rainAt(parent, x, y, z, count) {
      var sys = WP.createShowerRain({ x: x, y: y, z: z, radius: 0.06, floorY: 0.05, quality: state.quality });
      var s = 0.55; sys.group.scale.setScalar(s); sys.group.position.set(x * (1 - s), y * (1 - s), z * (1 - s));
      ["rain", "splash", "mist"].forEach(function (k) { var u = sys.internal[k].pts.material.uniforms; u.uPx.value = 44; u.uMin.value = 1.4; u.uMax.value = 12; });
      parent.add(sys.group); return sys;
    }

    // ---- CASE01: 울산 남구 3~5층 수압 저하 (옥상 물탱크 철거 → 직결 전환) ----
    var g1 = new T.Group(); groups.CASE01 = g1; scene.add(g1);
    var b1 = mkBuilding(2.4, 3.6, 1.6, 0, 0);
    var roofTank = new T.Group();
    var rt = new T.Mesh(new T.CylinderGeometry(0.52, 0.52, 0.55, 24), new T.MeshStandardMaterial({ color: 0xdbe8f2, roughness: 0.35, metalness: 0.15, transparent: true, opacity: 0.75 })); rt.position.y = 4.28; roofTank.add(rt);
    roofTank.add(pipe([0, 3.86, 0], [0, 4.0, 0], 0.06));
    [-0.3, 0.3].forEach(function (x) { roofTank.add(pipe([x, 3.6, 0], [x, 4.02, 0], 0.035, M.chrome)); });
    g1.add(roofTank);
    var directPipe = pipe([-3.6, 0.25, 0.4], [-1.2, 0.35, 0.4], 0.09); g1.add(directPipe);
    g1.add(pipe([-1.15, 0.3, 0.4], [-1.15, 3.66, 0.4], 0.07));
    g1.add(pipe([-1.15, 3.3, 0.4], [0, 3.3, 0.75], 0.05));
    var l1a = window.WLC_APT3D.labelSprite("철거 전 · 옥상 물탱크(고가수조)", "rgba(0,86,160,0.92)"); l1a.scale.multiplyScalar(0.3); l1a.position.set(-0.1, 5.05, 0); g1.add(l1a);
    var l1b = window.WLC_APT3D.labelSprite("철거 후 · 직결급수(상층 3~5층 불편)", "rgba(180,83,9,0.94)"); l1b.scale.multiplyScalar(0.3); l1b.position.set(1.3, 4.45, 0.3); g1.add(l1b);
    var upMark = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(2.6, 1.7, 1.9)), new T.LineBasicMaterial({ color: 0xffb547 }));
    upMark.position.set(0, 3.0, 0); g1.add(upMark);
    var w1 = rainAt(g1, -0.75, 3.5, 0.95, 60); w1.setFlow(4);
    var w1b = rainAt(g1, 0.75, 3.5, 0.95, 60); w1b.setFlow(4); // 3~5층 물줄기(약)
    g1.add(pipe([-3.6, 0.25, 0.4], [-1.15, 0.3, 0.4], 0.09));

    // ---- CASE02: 서울 강서구(등촌동) 급수펌프 고장 ----
    var g2 = new T.Group(); groups.CASE02 = g2; scene.add(g2);
    mkBuilding(2.2, 3.4, 1.6, 1.0, 0.2);
    var bs = new T.Mesh(new T.BoxGeometry(3.0, 1.2, 2.2), new T.MeshStandardMaterial({ color: 0x8f9bab, roughness: 0.85, transparent: true, opacity: 0.5 }));
    bs.position.set(-1.6, -0.6, 0.2); g2.add(bs);
    var tk = new T.Mesh(new T.BoxGeometry(1.2, 0.8, 1.2), new T.MeshStandardMaterial({ color: 0x35d6ff, roughness: 0.1, transparent: true, opacity: 0.6 })); tk.position.set(-2.6, -0.45, 0.2); g2.add(tk);
    var tp = new T.Group();
    var mot = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.42, 18), M.navy); mot.rotation.z = Math.PI / 2; tp.add(mot);
    var rot2 = new T.Group();
    for (var i2 = 0; i2 < 6; i2++) { var bl = new T.Mesh(new T.BoxGeometry(0.2, 0.04, 0.012), M.chrome); bl.position.set(Math.cos(i2) * 0.1, Math.sin(i2) * 0.1, 0.1); bl.rotation.z = i2 * Math.PI / 3; rot2.add(bl); }
    tp.add(rot2); tp.position.set(-1.6, -0.28, 0.2); g2.add(tp);
    var ledMat = new T.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x14532d, emissiveIntensity: 0.8 });
    var lamp = new T.Mesh(new T.SphereGeometry(0.07, 16, 12), ledMat); lamp.position.set(-1.6, 0.06, 0.2); g2.add(lamp);
    g2.add(pipe([-2.0, -0.35, 0.2], [-1.85, -0.3, 0.2], 0.07));
    g2.add(pipe([-1.35, -0.3, 0.2], [-1.1, -0.3, 0.2], 0.07));
    g2.add(pipe([-1.1, -0.3, 0.3], [-0.1, 2.6, 0.5], 0.06));
    var l2a = window.WLC_APT3D.labelSprite("급수펌프 정상 작동", "rgba(15,118,110,0.94)"); l2a.scale.multiplyScalar(0.32); l2a.position.set(-1.6, 0.95, 0.2); g2.add(l2a);
    var l2b = window.WLC_APT3D.labelSprite("펌프 고장 → 단지 급수 중단", "rgba(185,28,28,0.94)"); l2b.scale.multiplyScalar(0.32); l2b.position.set(-1.6, 0.95, 0.2); g2.add(l2b);

    // ---- CASE03: 인천 서구 아파트 탁수 (지하철 공사 진동 → 침전물 이동) ----
    var g3 = new T.Group(); groups.CASE03 = g3; scene.add(g3);
    mkBuilding(2.2, 3.2, 1.6, 1.6, 0.2);
    var mainPipe = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 5.6, 20), new T.MeshStandardMaterial({ color: 0x008cff, roughness: 0.35, metalness: 0.4, transparent: true, opacity: 0.55 }));
    mainPipe.rotation.z = Math.PI / 2; mainPipe.position.set(-0.9, 0.25, 0.4); g3.add(mainPipe);
    var exc = new T.Group();
    var cone = new T.Mesh(new T.ConeGeometry(0.28, 0.6, 16), new T.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 })); cone.position.y = 0.3; exc.add(cone);
    var crane = new T.Mesh(new T.BoxGeometry(0.1, 1.6, 0.1), new T.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 })); crane.position.set(0.35, 0.8, 0); exc.add(crane);
    exc.position.set(-3.2, 0.02, 0.4); g3.add(exc);
    g3.add(pipe([-0.9, 0.25, 0.4], [1.6, 0.3, 0.4], 0.12));
    g3.add(pipe([1.6, 0.3, 0.4], [1.6, 3.3, 0.4], 0.08));
    var l3 = window.WLC_APT3D.labelSprite("외부 공사 진동 → 침전물 이동", "rgba(180,83,9,0.94)"); l3.scale.multiplyScalar(0.34); l3.position.set(-0.9, 1.5, 0.4); g3.add(l3);

    // 사례별 흐름 입자
    var flows = {};
    // (사례 씬 재질 환경맵 밝기 보정)
    tameEnv(scene, 0.28, 0.75);
    function mkFlow(kind) {
      var c = kind === "c01" ? { n: 90, rad: 0.05, len: 2.4, col: 0x35d6ff } : kind === "c01b" ? { n: 60, rad: 0.06, len: 2.5, col: 0x35d6ff } :
        kind === "c02" ? { n: 80, rad: 0.05, len: 2.4, col: 0x35d6ff } : kind === "c03" ? { n: 120, rad: 0.15, len: 4.8, col: 0x35d6ff } : { n: 70, rad: 0.13, len: 4.6, col: 0x9a7b5a };
      var f = WP.createPipeFlow({ length: c.len, radius: c.rad, count: c.n, speed: 0.5 });
      if (c.col !== 0x35d6ff) { f.pts.material = WP.pointsMat(c.col); }
      return f;
    }
    var f01 = mkFlow("c01b"); f01.pts.position.set(-2.37, 0.3, 0.4); f01.pts.rotation.y = 0; g1.add(f01.pts);
    var f02 = mkFlow("c02"); g2.add(f02.pts);
    var f03a = mkFlow("c03"); f03a.pts.position.set(-0.9, 0.25, 0.4); g3.add(f03a.pts);
    var f03b = mkFlow("c03"); f03b.pts.position.set(1.6, 1.8, 0.4); f03b.pts.rotation.z = Math.PI / 2; g3.add(f03b.pts);
    var f03s = mkFlow("c03s"); f03s.pts.position.set(-0.9, 0.2, 0.4); g3.add(f03s.pts);

    var sc = {
      name: "cases", scene: scene, camera: c.cam, controls: c.ctl, home: { pos: c.cam.position.clone(), target: c.ctl.target.clone() },
      onShow: function () { sc.apply(); },
      apply: function () {
        var id = state.cases.id, ph = state.cases.phase;
        g1.visible = id === "CASE01"; g2.visible = id === "CASE02"; g3.visible = id === "CASE03";
        if (id === "CASE01") {
          roofTank.visible = ph === 0; directPipe.visible = ph === 1;
          l1a.visible = ph === 0; l1b.visible = ph === 1; upMark.visible = ph === 1;
          w1.setFlow(ph === 1 ? 2.2 : 6); w1b.setFlow(ph === 1 ? 2.2 : 6);
          f01.pts.visible = ph === 1;
        } else if (id === "CASE02") {
          l2a.visible = ph === 0; l2b.visible = ph === 1;
          ledMat.color.set(ph === 0 ? 0x22c55e : 0xef4444); ledMat.emissive.set(ph === 0 ? 0x14532d : 0x7f1d1d);
        } else if (id === "CASE03") {
          f03s.pts.visible = ph === 1;
        }
      },
      update: function (dt, t) {
        var id = state.cases.id, ph = state.cases.phase;
        if (id === "CASE01") { w1.update(dt, t, 1); w1b.update(dt, t, 1); if (ph === 1) f01.update(dt, t); }
        else if (id === "CASE02") {
          if (ph === 0) { rot2.rotation.z += dt * 10; lamp.material.emissiveIntensity = 0.6 + 0.3 * Math.sin(t * 4); f02.update(dt, t); }
          else { lamp.material.emissiveIntensity = 0.4 + 0.6 * Math.abs(Math.sin(t * 7)); }
        } else if (id === "CASE03") {
          var shake = ph === 1 ? Math.sin(t * 38) * 0.035 : 0;
          exc.position.x = -3.2 + shake; cone.rotation.z = shake * 1.5;
          f03a.update(dt, t); if (ph === 1) { f03b.update(dt, t); f03s.update(dt, t); }
        }
      },
      resetView: function () { flyTo(sc, sc.home.pos, sc.home.target, 0.8); },
      dispose: function () { }
    };
    return sc;
  }

  var builders = { shower: buildShower, compare: buildCompare, apartment: buildApartment, tank: buildTank, pipe: buildPipe, cases: buildCases };

  /* ================= 레이캐스트(아파트 시설 클릭) ================= */
  var ray = new T.Raycaster(), ndc = new T.Vector2(), downXY = null;
  function onPointerDown(e) { downXY = { x: e.clientX, y: e.clientY }; }
  function onPointerUp(e) {
    if (!downXY) return;
    var moved = Math.abs(e.clientX - downXY.x) + Math.abs(e.clientY - downXY.y); downXY = null;
    if (moved > 6) return;
    var sc = R.active; if (!sc || sc.name !== "apartment") return;
    var rect = R.canvas.getBoundingClientRect();
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(ndc, sc.camera);
    var hits = ray.intersectObject(sc.model.group, true);
    for (var i = 0; i < hits.length; i++) {
      var o = hits[i].object;
      while (o) { if (o.userData && o.userData.fac) { showFacility(o.userData.fac); return; } o = o.parent; }
    }
  }
  function showFacility(key) {
    var box = $("#x3fac"); if (!box) return;
    var info = DATA.facilityInfo(curApt(), key);
    box.innerHTML = '<div class="x3-ct">' + esc(info.title) + ' ' + badge("sim") + '</div><div class="x3-note">' + esc(info.desc) + '</div>'
      + '<div class="x3-mini">' + info.lines.map(function (l) { return '<div><span>' + esc(l[0]) + '</span><b>' + esc(l[1]) + '</b></div>'; }).join("") + '</div>'
      + '<div class="x3-note">시설 위치·모양은 <b>가상 구조도</b>이며, 공개 기록은 K-apt 입찰공고·수의계약 검색 결과(계약 단계)입니다.</div>';
  }

  /* ================= 사이드 패널 ================= */
  function rangeRow(id, label, min, max, step, value, unit) {
    return '<div class="x3-row"><label for="' + id + '">' + label + ' <b id="v_' + id + '">' + value + (unit || "") + '</b></label><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + value + '"></div>';
  }
  function refreshSide() {
    var side = $("#x3side"); if (!side) return;
    var sc = state.scene, h = "";
    if (sc === "shower") {
      var f = showerFlow(), me = state.showerMode === "measured";
      h += '<div class="x3-card"><div class="x3-ct">공급 조건 ' + (me ? badge("real", "직접 측정") : badge("sim", "가상 체험")) + '</div>';
      if (!me) {
        h += rangeRow("x3p", "수압", 0.05, 0.60, 0.01, state.pressureMpa, " MPa");
        h += '<div class="x3-kv"><span>이 수압에서 유량</span><b>' + fmt(f, 2) + ' L/min</b></div><div class="x3-note">이 샤워기 모델(가상): 0.20 MPa에서 9.0 L/min → 수도기구 특성 q ∝ √P. 임의의 배수로 유량을 만들지 않습니다.</div>';
      } else {
        h += '<div class="x3-row2"><label>측정 수압(MPa)<input type="number" id="x3mMpa" min="0" step="0.01" value="' + state.mMpa + '"></label><label>측정 유량(L/min)<input type="number" id="x3mFlow" min="0" step="0.1" value="' + state.mFlow + '"></label></div>';
        h += '<div class="x3-note">' + badge("real", "실제 측정") + ' 직접 잰 값만 사용합니다. 측정하지 않은 값은 비워 두지 말고 실제 잰 값만 입력하세요.</div>';
      }
      h += rangeRow("x3min", "샤워 시간", 1, 30, 1, state.showerMin, "분");
      h += '<div class="x3-acts"><button class="btn sm ' + (!me ? "on" : "") + '" id="x3mV">가상 체험</button><button class="btn sm ' + (me ? "on" : "") + '" id="x3mM">직접 측정</button><button class="btn sm ' + (state.stopFlow ? "on" : "") + '" id="x3stop">' + (state.stopFlow ? "물 공급 재개" : "물 공급 중단") + '</button><button class="btn sm" id="x3toCmp">비교 모드 →</button></div>';
      h += '<div class="x3-note">① 물 공급 중단 시 새 물줄기는 멈추고 <b>잔수만 낙하</b>합니다. ② "비교 모드"에서 두 조건을 좌우로 동시에 볼 수 있습니다.</div>';
      h += '</div>';
      h += '<div class="x3-card"><div class="x3-ct">이 장면에서 보는 것</div><div class="x3-mini"><div><span>모델</span><b>욕실 3D (Three.js 절차 모델)</b></div><div><span>물줄기</span><b>GLSL 입자 셰이더 + 중력 포물선</b></div><div><span>물리</span><b>12 L/min 기준 유량계수, 유량↑ → 속도·퍼짐↑</b></div></div><div class="x3-note">바닥에 닿은 물방울은 튀김·물보라로 이어집니다. 모든 입자는 실시간 계산되며 이미지·영상이 아닙니다.</div></div>';
    } else if (sc === "compare") {
      function sideCard(k, title) {
        var s = state.cmp[k], flow = cmpFlow(k), me = s.mode === "measured", m = PR.showerMetrics(flow, 10);
        var hh = '<div class="x3-card"><div class="x3-ct">' + title + ' ' + (me ? badge("real", "직접 측정") : badge("sim", "가상 예시")) + '</div>';
        if (!me) hh += rangeRow("x3c" + k, "유량", 1, 20, 0.5, s.flow, " L/min");
        else hh += '<div class="x3-row2"><label>측정 유량(L/min)<input type="number" id="x3cf' + k + '" min="0" step="0.1" value="' + s.mflow + '"></label></div>';
        hh += '<div class="x3-acts"><button class="btn sm ' + (!me ? "on" : "") + '" data-cmode="' + k + ':virtual">가상</button><button class="btn sm ' + (me ? "on" : "") + '" data-cmode="' + k + ':measured">직접 측정</button></div>';
        hh += '<div class="x3-mini"><div><span>10L 충전 시간</span><b>' + (flow > 0 ? PR.fmtSec(m.fill10s) : "충전 불가") + '</b></div><div><span>10분 사용량</span><b>' + fmt(m.use10minL, 0) + ' L</b></div></div>';
        hh += '</div>';
        return hh;
      }
      h += sideCard("A", "A · 현재 거주지");
      h += sideCard("B", "B · 이사 예정지");
      var fA = cmpFlow("A"), fB = cmpFlow("B"), mA = PR.showerMetrics(fA, 10), mB = PR.showerMetrics(fB, 10);
      var dF = fA - fB, pct = fB > 0 ? (dF / fB) * 100 : 0;
      h += '<div class="x3-card"><div class="x3-ct">유량 차이 자동 계산</div>';
      h += '<div class="x3-mini"><div><span>유량 차이 (A − B)</span><b>' + (dF >= 0 ? "+" : "") + fmt(dF, 1) + ' L/min' + (fB > 0 ? " (" + (dF >= 0 ? "+" : "") + fmt(pct, 0) + "%)" : "") + '</b></div>'
        + '<div><span>10L 충전 시간</span><b>' + (fA > 0 ? PR.fmtSec(mA.fill10s) : "-") + ' vs ' + (fB > 0 ? PR.fmtSec(mB.fill10s) : "-") + '</b></div>'
        + '<div><span>10분 사용량</span><b>' + fmt(mA.use10minL, 0) + ' L vs ' + fmt(mB.use10minL, 0) + ' L</b></div></div>';
      h += '<div class="x3-tanks"><div><span>A</span><div class="x3-tbar"><i id="x3tbA"></i></div><small id="x3tbAt">0.0 / 10L</small></div><div><span>B</span><div class="x3-tbar"><i id="x3tbB"></i></div><small id="x3tbBt">0.0 / 10L</small></div></div>';
      h += '<div class="x3-acts"><button class="btn sm ' + (state.cmp.on ? "on" : "") + '" id="x3cPlay">' + (state.cmp.on ? "동시 재생 중" : "일시 정지") + '</button><button class="btn sm ' + (state.cmp.slow ? "on" : "") + '" id="x3cSlow">슬로모션 ×0.35</button><button class="btn sm" id="x3cReset">초기화</button></div>';
      h += '<div class="x3-note">A·B는 같은 욕실 모델·카메라·조명에서 유량만 다르게 동시에 재생합니다. 10L 물통이 차오르는 속도로 차이를 체감할 수 있습니다. 수치는 <b>가상 체험 예시</b>이며 실제 수압·유량이 아닙니다.</div></div>';
    } else if (sc === "apartment") {
      var mp = todayParams();
      h += '<div class="x3-card"><div class="x3-ct">보기 프리셋</div><div class="x3-acts">'
        + '<button class="btn sm" data-av="ext">외관 보기</button><button class="btn sm" data-av="in">내부 보기(선택 층)</button><button class="btn sm" data-av="base">지하 기계실</button></div>'
        + '<div class="x3-acts"><button class="btn sm" data-as="pipe">배관 보기 설정</button><button class="btn sm" data-as="cut">단면 보기 설정</button><button class="btn sm" id="x3FocusUnit">선택 세대 내부로 →</button></div></div>';
      h += '<div class="x3-card"><div class="x3-ct">표시 설정</div>'
        + rangeRow("x3wtr", "외벽 투명도", 5, 95, 1, 56, "%")
        + rangeRow("x3sec", "실시간 단면 절단", 0, 100, 1, 35, "%")
        + '<div class="x3-chk"><label><input type="checkbox" id="x3flw" checked> 배관 내 물 흐름 입자</label><label><input type="checkbox" id="x3lbl"> 시설 라벨</label></div>'
        + '<div class="x3-note">' + badge("sim") + ' 최고 15층·급수방식은 <b>가상 설정</b>(맨 위 카드에서 변경)입니다. 공개자료는 동수(' + (mp.dongs || "미확인") + '개동)·복도유형(' + esc(mp.corrType) + ')·사용승인 연수만 반영합니다.</div></div>';
      h += '<div class="x3-card"><div class="x3-ct">수도시설 (클릭해도 설명이 열립니다)</div><div class="x3-acts">'
        + [["tank", "지하 저수조"], ["pump", "부스터펌프"], ["rooftank", "옥상 물탱크"], ["riser", "수직 입상관"], ["meter", "수도계량기"], ["valve", "감압밸브"]].map(function (f) { return '<button class="btn sm" data-fac="' + f[0] + '">' + f[1] + '</button>'; }).join("")
        + '</div><div id="x3fac"><div class="x3-note">3D 화면에서 시설물을 클릭하거나 위 버튼을 누르면 설명과 공개 기록 건수가 표시됩니다.</div></div></div>';
    } else if (sc === "tank") {
      var tk = state.tank, flow = tankFlow(), cap = tk.cap, ft = HYD.fillTime(cap, flow);
      var vol = HYD.currentVolume(cap, flow, tk.elapsed), frac = cap > 0 ? Math.min(1, vol / cap) : 0;
      h += '<div class="x3-card"><div class="x3-ct">물통 충전 조건</div>'
        + '<div class="x3-row"><label>물통 용량</label><select id="x3tcap"><option value="2"' + (cap === 2 ? " selected" : "") + '>2L (생수병)</option><option value="10"' + (cap === 10 ? " selected" : "") + '>10L (계량 물통)</option></select></div>'
        + '<div class="x3-acts"><button class="btn sm ' + (tk.mode === "virtual" ? "on" : "") + '" data-tmode="virtual">가상 유량</button><button class="btn sm ' + (tk.mode === "measured" ? "on" : "") + '" data-tmode="measured">직접 측정 유량</button></div>';
      if (tk.mode === "virtual") h += rangeRow("x3tflow", "유량", 1, 20, 0.5, tk.flow, " L/min");
      else h += '<div class="x3-row2"><label>측정 유량(L/min)<input type="number" id="x3tmflow" min="0" step="0.1" value="' + tk.mflow + '"></label></div>';
      h += '<div class="x3-mini"><div><span>필요 시간 (용량 ÷ 유량 × 60)</span><b>' + PR.fmtSec(ft) + '</b></div>'
        + '<div><span>현재 수위</span><b>' + fmt(vol, 2) + ' / ' + cap + ' L (' + Math.round(frac * 100) + '%)</b></div>'
        + '<div><span>경과 시간(실제 초)</span><b>' + fmt(tk.elapsed, 1) + ' 초</b></div></div>'
        + '<div class="x3-tbar big"><i id="x3tbar" style="width:' + (frac * 100) + '%"></i></div>'
        + '<div class="x3-acts"><button class="btn sm primary" id="x3tstart">' + (tk.running ? "일시정지" : (tk.elapsed > 0 && vol >= cap ? "가득 참 — 다시" : "충전 시작")) + '</button><button class="btn sm" id="x3treset">초기화</button></div>'
        + '<div class="x3-note">수위는 <b>실제 경과 시간(초)</b>과 같은 공식으로 계산합니다: 물높이 = min(용량, 유량 × 경과초 ÷ 60). 유량이 0이면 <b>충전 불가</b>로 처리합니다.</div></div>';
    } else if (sc === "pipe") {
      var p = state.pipe, pc = pipeCalc();
      h += '<div class="x3-card"><div class="x3-ct">배관 상태 ' + badge("sim") + '</div><div class="x3-acts">'
        + '<button class="btn sm ' + (p.state === "normal" ? "on" : "") + '" data-pstate="normal">정상 통수</button>'
        + '<button class="btn sm ' + (p.state === "sediment" ? "on" : "") + '" data-pstate="sediment">침전물(유효 관경 65%)</button>'
        + '<button class="btn sm ' + (p.state === "cleaned" ? "on" : "") + '" data-pstate="cleaned">교체·세척 후</button></div>'
        + '<div class="x3-acts"><button class="btn sm ' + (p.mode === "sameQ" ? "on" : "") + '" data-pmode="sameQ">동일 유량 조건</button><button class="btn sm ' + (p.mode === "sameP" ? "on" : "") + '" data-pmode="sameP">동일 공급압력 조건</button></div>';
      h += rangeRow("x3pD", "유효 관경 D", 15, 100, 5, p.D, " mm") + rangeRow("x3pL", "배관 길이 L", 1, 50, 1, p.L, " m")
        + rangeRow("x3pE", "내부 거칠기 ε", 0.015, 0.5, 0.005, p.eps, " mm") + rangeRow("x3pS", "공급압력", 0.05, 0.60, 0.01, p.supplyMpa, " MPa")
        + rangeRow("x3pQ", "목표 유량", 1, 40, 0.5, p.targetFlow, " L/min") + rangeRow("x3pU", "동시 사용(가상)", 1, 30, 1, p.users, "세대");
      h += '<div class="x3-note">δ 침전물 상태는 <b>유효 관경 65%</b>, 교체·세척 후는 <b>ε 0.015mm</b>로 가정한 값입니다(가상). 동시 사용 유량 = 세대수 × 8 L/min.</div></div>';
      h += '<div class="x3-card"><div class="x3-ct">Darcy–Weisbach 계산 결과 ' + badge("sim") + '</div>';
      h += '<div class="x3-mini">'
        + '<div><span>계산 기준</span><b>' + (p.mode === "sameQ" ? "동일 유량 Q = " + fmt(p.targetFlow, 1) + " L/min" : "동일 공급압력 P = " + fmt(p.supplyMpa, 2) + " MPa") + '</b></div>'
        + '<div><span>유효 관경 D</span><b>' + fmt(pc.effD, 1) + ' mm</b></div>'
        + '<div><span>유속 v</span><b>' + fmt(p.mode === "sameQ" ? pc.sameQ.v : pc.sameP.v, 2) + ' m/s</b></div>'
        + '<div><span>레이놀즈수 Re</span><b>' + fmt(p.mode === "sameQ" ? pc.sameQ.Re : pc.sameP.Re, 0) + '</b></div>'
        + '<div><span>마찰계수 f</span><b>' + fmt(p.mode === "sameQ" ? pc.sameQ.f : pc.sameP.f, 4) + '</b></div>'
        + '<div><span>마찰손실수두 h<sub>f</sub></span><b>' + fmt(p.mode === "sameQ" ? pc.sameQ.hf : pc.sameP.hf, 3) + ' m</b></div>'
        + '<div><span>국부손실 h<sub>m</sub></span><b>' + fmt(p.mode === "sameQ" ? pc.sameQ.hm : pc.sameP.hm, 3) + ' m</b></div>'
        + '<div><span>손실 압력 (h<sub>f</sub>+h<sub>m</sub>)</span><b>' + fmt(HYD.kpaFromHead((p.mode === "sameQ" ? pc.sameQ : pc.sameP).total), 1) + ' kPa</b></div>'
        + '<div><span>목표 유량에 필요한 공급압력</span><b>' + fmt(pc.needMpa, 3) + ' MPa</b></div>'
        + '<div><span>동일 공급압력에서 공급 가능 유량</span><b>' + fmt(pc.samePflow, 1) + ' L/min</b></div>'
        + '</div>';
      var pen = p.state === "sediment" ? "침전물로 유효 관경이 줄면 같은 유량을 보내기 위해 <b>유속↑ → 마찰손실 h_f ∝ v²↑</b>, 필요한 공급압력도 커집니다. 공급압력이 그대로면 <b>공급 가능 유량이 줄어듭니다</b>."
        : p.state === "cleaned" ? "교체·세척 후에는 내부 거칠기 ε가 작아져 마찰계수 f가 줄고, 같은 공급압력에서 더 많은 유량을 보낼 수 있습니다."
        : "정상 상태 기준입니다. 관경·길이·거칠기·공급압력·목표 유량을 바꾸면 v·h_f·공급 가능 유량이 즉시 다시 계산됩니다.";
      h += '<div class="x3-note">' + pen + ' 모든 수치는 가정 조건 계산값이며 실제 배관 측정값이 아닙니다.</div></div>';
    } else if (sc === "cases") {
      var cs = DATA.cases().filter(function (c) { return c.id === "CASE01" || c.id === "CASE02" || c.id === "CASE03"; });
      var cur = DATA.caseById(state.cases.id) || cs[0];
      h += '<div class="x3-card"><div class="x3-ct">국내 실증사례 ' + badge("off", "국내 사례") + '</div><div class="x3-acts">'
        + cs.map(function (c) { return '<button class="btn sm ' + (c.id === state.cases.id ? "on" : "") + '" data-case="' + c.id + '">' + c.id + '</button>'; }).join("")
        + '</div><div class="x3-note"><b>' + esc(cur.id) + ' · ' + esc(cur.title) + '</b><br>' + esc(cur.region) + ' · ' + esc(cur.period) + ' · ' + esc(cur.buildingType || "") + '</div>';
      var phLabel = state.cases.id === "CASE01" ? (state.cases.phase === 0 ? "▶ 직결 전환 후(철거 후) 재생" : "◀ 철거 전(옥상 물탱크)으로") : state.cases.id === "CASE02" ? (state.cases.phase === 0 ? "▶ 펌프 고장(정지) 재생" : "◀ 정상 작동으로") : (state.cases.phase === 0 ? "▶ 외부 공사 진동 재생" : "◀ 평상 상태로");
      h += '<div class="x3-acts"><button class="btn sm primary" id="x3cphase">' + phLabel + '</button></div></div>';
      h += '<div class="x3-card"><div class="x3-ct">원문에서 확인된 내용 ' + badge("off") + '</div>'
        + '<div class="x3-k">관측 정보 (사실)</div><ul class="x3-ul">' + (cur.observed || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul>'
        + '<div class="x3-k">조사·판정 (원문)</div><ul class="x3-ul">' + (cur.investigation || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul>'
        + '<div class="x3-note">출처: ' + esc(cur.source.org) + ' — ' + esc(cur.source.doc) + ' · <a href="' + esc(cur.source.url) + '" target="_blank" rel="noopener">원문 보기</a></div>'
        + '<div class="x3-note">' + badge("sim") + ' 3D 화면은 이해를 돕기 위한 <b>설명용 가상 도식</b>이며 실제 현장 사진·축척 모델이 아닙니다.</div></div>';
    }
    side.innerHTML = h;
    bindSide();
    var scn = R.scenes[sc]; if (scn && scn.applyFlow) scn.applyFlow();
    if (sc === "apartment" && scn) scn.applyAll();
    if (sc === "cases" && scn) scn.apply();
    refreshHud();
    updateGlbBtn();
  }

  /* ================= 사이드 이벤트 ================= */
  function bindSide() {
    var sc = state.scene;
    function on(id, ev, fn) { var el = $("#" + id); if (el) el[ev] = fn; }
    if (sc === "shower") {
      on("x3p", "oninput", function () { state.pressureMpa = +this.value; state.stopFlow = false; refreshTop(); refreshSide(); });
      on("x3min", "oninput", function () { state.showerMin = +this.value; refreshTop(); refreshSide(); });
      on("x3mV", "onclick", function () { state.showerMode = "virtual"; refreshTop(); refreshSide(); });
      on("x3mM", "onclick", function () { state.showerMode = "measured"; refreshTop(); refreshSide(); });
      on("x3stop", "onclick", function () { state.stopFlow = !state.stopFlow; refreshTop(); refreshSide(); });
      on("x3toCmp", "onclick", function () { setScene("compare"); });
      on("x3mMpa", "oninput", function () { state.mMpa = +this.value; refreshTop(); refreshSide(); });
      on("x3mFlow", "oninput", function () { state.mFlow = +this.value; refreshTop(); refreshSide(); });
    } else if (sc === "compare") {
      on("x3cA", "oninput", function () { state.cmp.A.flow = +this.value; refreshSide(); });
      on("x3cB", "oninput", function () { state.cmp.B.flow = +this.value; refreshSide(); });
      on("x3cfA", "oninput", function () { state.cmp.A.mflow = +this.value; refreshSide(); });
      on("x3cfB", "oninput", function () { state.cmp.B.mflow = +this.value; refreshSide(); });
      $$("#x3side [data-cmode]").forEach(function (b) {
        b.onclick = function () { var p = b.getAttribute("data-cmode").split(":"); state.cmp[p[0]].mode = p[1]; refreshSide(); };
      });
      on("x3cPlay", "onclick", function () { state.cmp.on = !state.cmp.on; refreshSide(); });
      on("x3cSlow", "onclick", function () { state.cmp.slow = !state.cmp.slow; refreshSide(); });
      on("x3cReset", "onclick", function () { state.cmp.on = true; state.cmp.slow = false; state.cmp.elapsed = 0; state.cmp.A.flow = 12; state.cmp.B.flow = 6; state.cmp.A.mode = "virtual"; state.cmp.B.mode = "virtual"; refreshSide(); });
    } else if (sc === "apartment") {
      on("x3wtr", "oninput", function () { if (R.active) R.active.model.setTransparency(+this.value / 100); this.previousElementSibling.querySelector("b").textContent = this.value + "%"; });
      on("x3sec", "oninput", function () { if (R.active) R.active.model.setSection(+this.value); this.previousElementSibling.querySelector("b").textContent = this.value + "%"; });
      on("x3flw", "onchange", function () { if (R.active) R.active.model.setFlow(this.checked); });
      on("x3lbl", "onchange", function () { if (R.active) R.active.model.setLabels(this.checked); });
      on("x3FocusUnit", "click", function () { if (R.active && R.active.focusFloor) R.active.focusFloor(); });
      $$("#x3side [data-fac]").forEach(function (b) { b.onclick = function () { showFacility(b.getAttribute("data-fac")); }; });
      $$("#x3side [data-av]").forEach(function (b) {
        b.onclick = function () {
          var k = b.getAttribute("data-av"), m = R.active && R.active.model; if (!m) return;
          if (k === "ext") { setSlider("x3wtr", 80); setSlider("x3sec", 0); m.setTransparency(0.8); m.setSection(0); R.active.viewPreset("ext"); }
          if (k === "in") { setSlider("x3wtr", 30); setSlider("x3sec", 35); m.setTransparency(0.3); m.setSection(35); R.active.viewPreset("in"); }
          if (k === "base") { setSlider("x3wtr", 25); setSlider("x3sec", 20); m.setTransparency(0.25); m.setSection(20); R.active.viewPreset("base"); }
        };
      });
      $$("#x3side [data-as]").forEach(function (b) {
        b.onclick = function () {
          var k = b.getAttribute("data-as"), m = R.active && R.active.model; if (!m) return;
          if (k === "pipe") { setSlider("x3wtr", 14); setSlider("x3sec", 45); m.setTransparency(0.14); m.setSection(45); var cb = $("#x3flw"); if (cb) cb.checked = true; var lb = $("#x3lbl"); if (lb) lb.checked = true; m.setFlow(true); m.setLabels(true); }
          if (k === "cut") { setSlider("x3wtr", 15); setSlider("x3sec", 62); m.setTransparency(0.15); m.setSection(62); }
        };
      });
    } else if (sc === "tank") {
      on("x3tcap", "onchange", function () { state.tank.cap = +this.value; state.tank.elapsed = 0; state.tank.running = false; var s = R.scenes.tank; if (s && s.setCap) s.setCap(state.tank.cap); refreshSide(); });
      $$("#x3side [data-tmode]").forEach(function (b) { b.onclick = function () { state.tank.mode = b.getAttribute("data-tmode"); state.tank.elapsed = 0; state.tank.running = false; refreshSide(); }; });
      on("x3tflow", "oninput", function () { state.tank.flow = +this.value; state.tank.elapsed = 0; state.tank.running = false; refreshSide(); });
      on("x3tmflow", "oninput", function () { state.tank.mflow = +this.value; state.tank.elapsed = 0; state.tank.running = false; refreshSide(); });
      on("x3tstart", "click", function () {
        var tk = state.tank, flow = tankFlow();
        if (!(flow > 0)) { toast("유량이 0이면 충전할 수 없습니다."); return; }
        if (tk.elapsed > 0 && HYD.currentVolume(tk.cap, flow, tk.elapsed) >= tk.cap) { tk.elapsed = 0; }
        tk.running = !tk.running; refreshSide();
      });
      on("x3treset", "click", function () { state.tank.elapsed = 0; state.tank.running = false; refreshSide(); });
      on("x3tflow", "input", function () { if (state.tank.running) { state.tank.elapsed = 0; state.tank.running = false; refreshSide(); } });
    } else if (sc === "pipe") {
      $$("#x3side [data-pstate]").forEach(function (b) { b.onclick = function () { state.pipe.state = b.getAttribute("data-pstate"); refreshSide(); var s = R.scenes.pipe; if (s) s.rebuild(); }; });
      $$("#x3side [data-pmode]").forEach(function (b) { b.onclick = function () { state.pipe.mode = b.getAttribute("data-pmode"); refreshSide(); }; });
      function bindP() {
        ["x3pD", "x3pL", "x3pE", "x3pS", "x3pQ", "x3pU"].forEach(function (id) {
          var el = $("#" + id); if (!el) return;
          el.oninput = function () {
            var u = { x3pD: "D", x3pL: "L", x3pE: "eps", x3pS: "supplyMpa", x3pQ: "targetFlow", x3pU: "users" }[id];
            state.pipe[u] = +this.value; refreshSide();
            if (u === "D" || u === "L") { var s = R.scenes.pipe; if (s) s.rebuild(); }
          };
        });
      }
      bindP();
    } else if (sc === "cases") {
      $$("#x3side [data-case]").forEach(function (b) { b.onclick = function () { state.cases.id = b.getAttribute("data-case"); state.cases.phase = 0; refreshSide(); }; });
      on("x3cphase", "click", function () { state.cases.phase = state.cases.phase ? 0 : 1; refreshSide(); });
    }
  }
  function setSlider(id, v) { var el = $("#" + id); if (!el) return; el.value = v; var b = el.previousElementSibling ? el.previousElementSibling.querySelector("b") : null; if (b) b.textContent = v + "%"; }

  /* ================= 전역 이벤트 ================= */
  function bindGlobal() {
    var go = function () {
      var q = ($("#x3q").value || "").trim(), res = $("#x3res");
      if (!q) { res.innerHTML = '<div class="x3-note">단지명·지역명을 입력하세요.</div>'; return; }
      var out = DATA.search(q, 10);
      if (!out.length) { res.innerHTML = '<div class="x3-note">검색 결과가 없습니다.</div>'; return; }
      res.innerHTML = out.map(function (a) { return '<button data-x3="' + esc(a[0]) + '">' + esc(a[1]) + ' <small>' + esc(a[2] + " " + a[3] + " " + a[4]) + (a[8] ? " · " + fmt(a[8]) + "세대" : "") + '</small></button>'; }).join("");
      bindPickButtons(res);
    };
    $("#x3go").onclick = go;
    $("#x3q").onkeydown = function (e) { if (e.key === "Enter") go(); };
    bindPickButtons($("#x3quick"));
    $$("#x3tabs button").forEach(function (b) { b.onclick = function () { setScene(b.getAttribute("data-sc")); }; });
    $("#x3Reset").onclick = function () { if (R.active && R.active.resetView) R.active.resetView(); };
    $("#x3Auto").onclick = function () { state.autoRotate = !state.autoRotate; this.classList.toggle("on", state.autoRotate); applyAutoRotate(); };
    $("#x3qual").onchange = function () { state.quality = this.value; applyQuality(); rebuildAllScenes(); };
    $("#x3Full").onclick = toggleFull;
    $("#x3Glb").onclick = function () {
      var sc = R.scenes[state.scene];
      if (!sc || !sc.glb) { toast("이 장면은 Blender GLB 대신 절차적 Three.js 모델을 사용합니다."); return; }
      state.useGlb[state.scene] = !state.useGlb[state.scene];
      applyGlb(sc);
    };
    $("#x3Legacy").onclick = function () { if (window.WLC3D && window.WLC3D.revealLegacy) window.WLC3D.revealLegacy("infer"); };
    // 상단 요약 이벤트(위임)
    var me = $("#x3me");
    if (me) me.addEventListener("input", function (e) {
      var id = e.target.id;
      if (id === "x3fl") { state.floor = +e.target.value; var v = $("#x3flv"); if (v) v.textContent = state.floor + "층"; afterFloorChange(); }
    });
    if (me) me.addEventListener("change", function (e) {
      var id = e.target.id;
      if (id === "x3maxfl") { state.floors = +e.target.value; if (state.floor > state.floors) state.floor = state.floors; afterModelChange(); }
      if (id === "x3mode") { state.mode = e.target.value; afterModelChange(); }
      if (id === "x3age") { state.ageReflect = e.target.value === "1"; refreshTop(); }
    });
  }
  function bindPickButtons(root) {
    $$("[data-x3]", root).forEach(function (b) { b.onclick = function () { pickApt(b.getAttribute("data-x3")); var r = $("#x3res"); if (r) r.innerHTML = ""; var q = $("#x3q"); if (q) q.value = ""; }; });
  }
  function pickApt(code) {
    var a = DATA.findApt(code); if (!a) return;
    state.code = code;
    refreshTop();
    if (state.scene === "apartment") { invalidateApartment(); }
    refreshSide();
    var fac = $("#x3fac"); if (fac) showFacility("unit");
  }
  function afterFloorChange() {
    refreshTop();
    if (R.active && R.active.model) R.active.model.setFloor(state.floor);
    refreshHud();
  }
  function afterModelChange() {
    refreshTop();
    if (state.scene === "apartment") invalidateApartment(); else { refreshSide(); }
    refreshHud();
  }
  function applyAutoRotate() { Object.keys(R.scenes).forEach(function (k) { var s = R.scenes[k]; if (s && s.controls) s.controls.autoRotate = state.autoRotate; }); }

  /* ================= Blender GLB 로딩 (GLTFLoader) =================
     Blender(bpy) 스크립트로 만든 models/apartment.glb 가 http(s) 로컬 서버에 있을 때만 불러오고,
     없거나 file:// 이면 절차적 Three.js 모델을 그대로 사용한다(숨기지 않고 상태를 표시). */
  var GLB_URLS = { apartment: "models/apartment.glb", bathroom: "models/bathroom.glb", shower: "models/shower.glb", pipe: "models/pipe.glb", tank: "models/tank.glb", pump: "models/pump.glb" };
  var glbCache = {};
  function glbAvailable() { return /^https?:/i.test(location.protocol) && !!window.GLTFLoader; }
  function loadGlbModel(name, cb) {
    var url = GLB_URLS[name]; if (!url) return cb(null, "unknown");
    var rec = glbCache[name];
    if (rec && rec.pending) { rec.pending.push(cb); return; }
    if (rec && rec.ok) return cb(rec.obj, "ok");
    if (rec && rec.failed) return cb(null, "failed");
    if (!glbAvailable()) { glbCache[name] = { ok: false, failed: true, why: "file:// 또는 GLTFLoader 없음" }; return cb(null, "nofile"); }
    rec = glbCache[name] = { pending: [cb] };
    try {
      new window.GLTFLoader().load(url, function (g) {
        rec.ok = true; rec.obj = g.scene; var ls = rec.pending; rec.pending = null;
        (ls || []).forEach(function (f) { f(g.scene, "ok"); });
      }, undefined, function () {
        rec.ok = false; rec.failed = true; var ls = rec.pending; rec.pending = null;
        (ls || []).forEach(function (f) { f(null, "failed"); });
      });
    } catch (e) {
      rec.ok = false; rec.failed = true; var ls = rec.pending; rec.pending = null;
      (ls || []).forEach(function (f) { f(null, "failed"); });
    }
  }
  function applyGlb(sc) {
    if (!sc || !sc.glb) return;
    var on = !!state.useGlb[sc.name];
    if (!on) { if (sc.glbObj) sc.glbObj.visible = false; if (sc.glb.proc) sc.glb.proc.visible = true; updateGlbBtn(); return; }
    loadGlbModel(sc.glb.name, function (src, why) {
      if (!src) {
        state.useGlb[sc.name] = false;
        toast(why === "nofile" ? "GLB는 http(s) 로컬 서버에서만 불러옵니다. 절차적 Three.js 모델을 사용합니다." : "models/" + sc.glb.name + ".glb 파일이 없어 절차 모델을 사용합니다. (blender/generate_models.py 실행 필요)");
        updateGlbBtn(); return;
      }
      if (!sc.glbObj) {
        var o = src.clone(true);
        var bb = new T.Box3().setFromObject(o), sz = new T.Vector3(); bb.getSize(sz);
        var k = sz.y > 1e-6 ? (sc.glb.height || 3) / sz.y : 1;
        o.scale.multiplyScalar(k);
        bb.setFromObject(o); var ctr = new T.Vector3(); bb.getCenter(ctr);
        o.position.x -= ctr.x; o.position.z -= ctr.z; o.position.y -= bb.min.y;
        o.traverse(function (n) { if (n.isMesh) { n.castShadow = state.quality !== "low"; n.receiveShadow = true; } });
        sc.glbObj = o; sc.scene.add(o);
      }
      sc.glbObj.visible = true; if (sc.glb.proc) sc.glb.proc.visible = false;
      updateGlbBtn();
    });
  }
  function updateGlbBtn() {
    var b = $("#x3Glb"); if (!b) return;
    var sc = R.scenes[state.scene], sup = !!(sc && sc.glb);
    b.style.display = sup ? "" : "none";
    b.classList.toggle("on", !!(sup && state.useGlb[state.scene]));
    b.textContent = (sup && state.useGlb[state.scene]) ? "GLB 사용 중 (Blender)" : "Blender GLB 보기";
  }
  function toggleFull() {
    var el = $("#x3root"); if (!el) return;
    try { if (!document.fullscreenElement) el.requestFullscreen(); else document.exitFullscreen(); } catch (e) {}
  }

  /* ================= 장면 전환 / 루프 ================= */
  function setScene(name) {
    if (SC.indexOf(name) < 0) return;
    state.scene = name;
    $$("#x3tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-sc") === name); });
    showScene(name);
    refreshSide();
    refreshHud();
  }
  function showScene(name) {
    if (!ensureRenderer()) return;
    var sc = R.scenes[name];
    if (!sc) { try { sc = R.scenes[name] = builders[name](); } catch (e) { toast("3D 장면을 만드는 중 오류: " + e.message); if (window.console) console.error(e); return; } }
    R.active = sc;
    sc.controls.autoRotate = state.autoRotate;
    if (sc.onShow) sc.onShow();
    resize();
    refreshLegend();
    refreshHud();
  }
  function rebuildAllScenes() {
    Object.keys(R.scenes).forEach(function (k) { var s = R.scenes[k]; if (s && s.dispose) { try { s.dispose(); } catch (e) {} } });
    R.scenes = {}; R.active = null;
    showScene(state.scene);
    refreshSide();
  }
  function refreshHud() {
    var hud = $("#x3hud"); if (!hud) return;
    var s = state.scene;
    if (s === "shower") {
      var f = showerFlow(), p = showerPressure();
      hud.innerHTML = '<b>실시간 물줄기 렌더링</b> · 수압 ' + fmt(p, 2) + ' MPa (가상 체험) · 유량 ' + fmt(f, 2) + ' L/min' + (state.stopFlow ? ' · <span style="color:#fca5a5">공급 중단(잔수 낙하)</span>' : '');
    } else if (s === "compare") {
      hud.innerHTML = 'A ' + fmt(cmpFlow("A"), 1) + ' L/min ↔ B ' + fmt(cmpFlow("B"), 1) + ' L/min' + (state.cmp.slow ? ' · 슬로모션 ×0.35' : '') + (state.cmp.on ? '' : ' · 일시정지');
    } else if (s === "apartment") {
      var ev = evalNow();
      hud.innerHTML = '선택 ' + state.floor + '층 · ' + ev.tier.word + ' (' + Math.round(ev.jr * 100) + '%) · 건물 최고 ' + state.floors + '층(가상) · 위 카드의 슬라이더로 층 선택';
    } else if (s === "tank") {
      var tk = state.tank, flow = tankFlow();
      hud.innerHTML = '물통 ' + tk.cap + 'L · 유량 ' + fmt(flow, 2) + ' L/min · ' + (flow > 0 ? '필요 시간 ' + PR.fmtSec(HYD.fillTime(tk.cap, flow)) : '충전 불가(유량 0)');
    } else if (s === "pipe") {
      var pc = pipeCalc(), p = state.pipe;
      hud.innerHTML = (p.state === "sediment" ? "침전물 상태(유효 관경 65%)" : p.state === "cleaned" ? "교체·세척 후(ε 0.015mm)" : "정상 통수") + ' · ' + (p.mode === "sameQ" ? "Q " + fmt(p.targetFlow, 1) + " L/min → h_f " + fmt(pc.sameQ.hf, 3) + " m" : "P " + fmt(p.supplyMpa, 2) + " MPa → " + fmt(pc.samePflow, 1) + " L/min") + ' (가상 조건)';
    } else if (s === "cases") {
      var cur = DATA.caseById(state.cases.id);
      hud.innerHTML = '국내 실증사례 ' + state.cases.id + ' · ' + (cur ? esc(cur.title) : '') + ' · <span style="color:#fcd34d">설명용 가상 도식</span>';
    }
  }
  function refreshLegend() {
    var lg = $("#x3legend"); if (!lg) return;
    lg.innerHTML = '<span><i class="x3sw" style="background:#35d6ff"></i>물 흐름(가상)</span><span><i class="x3sw" style="background:#008cff"></i>공급 배관</span><span><i class="x3sw" style="background:#ffb547"></i>선택 세대/층</span><span><i class="x3sw" style="background:#e4e9ef"></i>외벽</span><span><i class="x3sw" style="background:#a8cada"></i>유리</span><span><i class="x3sw" style="background:#64748b"></i>시설물</span>';
  }
  function toast(msg) {
    var el = $("#x3toast"); if (!el) return;
    el.textContent = msg; el.classList.add("on");
    clearTimeout(toast._t); toast._t = setTimeout(function () { el.classList.remove("on"); }, 2600);
  }
  function loop(t) {
    requestAnimationFrame(loop);
    var pg = document.getElementById("pg-sim3d");
    if (!pg || !pg.classList.contains("active") || R.hidden) { R.lastT = t; return; }
    var sc = R.active; if (!sc || !R.renderer) { R.lastT = t; return; }
    var rdt = Math.min(1, Math.max(0.001, (t - R.lastT) / 1000 || 0.016)); R.lastT = t;
    var dt = Math.min(0.05, rdt);
    if (sc.controls) sc.controls.update();
    if (sc.update) sc.update(dt, t / 1000, rdt);
    R.renderer.render(sc.scene, sc.camera);
    // 1초에 한 번 HUD/사이드 숫자 갱신이 필요한 장면
    if ((state.scene === "tank" || state.scene === "compare") && (t - (loop._lastUi || 0)) > 200) {
      loop._lastUi = t; updateLiveNumbers();
    }
  }
  function updateLiveNumbers() {
    if (state.scene === "tank") {
      var tk = state.tank, flow = tankFlow(), vol = HYD.currentVolume(tk.cap, flow, tk.elapsed), frac = tk.cap > 0 ? Math.min(1, vol / tk.cap) : 0;
      var bar = $("#x3tbar"); if (bar) bar.style.width = (frac * 100) + "%";
      var rows = $$("#x3side .x3-mini b");
      if (rows.length >= 3) { rows[1].textContent = fmt(vol, 2) + " / " + tk.cap + " L (" + Math.round(frac * 100) + "%)"; rows[2].textContent = fmt(tk.elapsed, 1) + " 초"; }
    } else if (state.scene === "compare") {
      // 10L 물통 충전 진행률(두 화면 비교): 실제 경과 시간(state.cmp.elapsed)과 같은 공식(용량÷유량×60)으로 각자 반복 충전
      var el = state.cmp.elapsed || 0;
      ["A", "B"].forEach(function (k) {
        var f = state.cmp.on ? cmpFlow(k) : 0, bar = $("#x3tb" + k), tx = $("#x3tb" + k + "t");
        if (!bar) return;
        var ft = f > 0 ? HYD.fillTime(10, f) : 0;
        var vol = f > 0 ? HYD.currentVolume(10, f, el % ft) : 0;
        bar.style.width = ((vol / 10) * 100) + "%";
        if (tx) tx.textContent = fmt(vol, 1) + " / 10L" + (f > 0 ? " · 한 바퀴 " + PR.fmtSec(ft) : " · 충전 불가");
      });
    }
  }

  /* ================= 외부 API ================= */
  window.WLC_EXP3D = {
    init: function () {
      if (R.ready) return;
      if (!shell()) return;
      bindGlobal();
      // ?x3=apartment|compare|tank|pipe|cases|shower 로 특정 3D 장면 바로 열기(검증·공유용)
      try { var xq = new URLSearchParams(location.search); var xs = xq.get("x3"); if (xs && SC.indexOf(xs) >= 0) state.scene = xs; var xa = xq.get("apt"); if (xa && DATA.findApt(xa)) state.code = xa; } catch (e) {}
      refreshTop();
      setScene(state.scene);
      if (!window.__x3Loop) { window.__x3Loop = true; requestAnimationFrame(loop); }
      R.ready = true;
    },
    onShow: function () { if (R.ready) { resize(); refreshHud(); if (R.active && R.active.onShow) R.active.onShow(); } },
    setHidden: function (h) {
      R.hidden = !!h;
      var root = $("#exp3d"); if (root) root.style.display = h ? "none" : "";
      if (R.ready && !h) { setTimeout(resize, 30); refreshHud(); }
    },
    setScene: function (n) { if (R.ready) setScene(n); },
    pick: function (code) { pickApt(code); },
    state: state, _R: R
  };
  // 탱크 완료 시 사이드 갱신
  window.__x3TankDone = function () { refreshSide(); toast("물통이 가득 찼습니다."); };
})();
