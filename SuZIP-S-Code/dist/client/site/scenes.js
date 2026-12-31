/* Water Living Check — scenes.js
   독립 페이지용 실시간 3D 장면(메인 아파트 · 욕실 물줄기 · 좌우 비교 · 동시 사용 · 수질 · 시설 · 측정 물병).
   기존 exp/* 자산(WLC_APT3D·WLC_BATH·WLC_WATERP·WLC_HYD·WLC_MATS)을 재사용한다. 모든 모델은 설명용 가상 구조다. */
(function () {
  "use strict";
  var T = window.THREE, K = window.WLC_3D, SC = window.WLC_SCENES = {};
  var V = function (x, y, z) { return new T.Vector3(x, y, z); };
  function std(color, o) {
    o = o || {};
    return new T.MeshStandardMaterial({
      color: color, roughness: o.r === undefined ? 0.55 : o.r, metalness: o.m === undefined ? 0 : o.m,
      transparent: !!o.t, opacity: o.o === undefined ? 1 : o.o, envMapIntensity: o.e === undefined ? 0.4 : o.e,
      emissive: o.em === undefined ? 0x000000 : o.em, emissiveIntensity: o.ei === undefined ? 0 : o.ei,
      side: o.side === undefined ? T.FrontSide : o.side, depthWrite: o.dw === undefined ? true : o.dw
    });
  }
  function box(w, h, d, m, x, y, z, parent, shadow) {
    var me = new T.Mesh(new T.BoxGeometry(w, h, d), m); me.position.set(x, y, z);
    if (shadow !== false) { me.castShadow = true; me.receiveShadow = true; }
    if (parent) parent.add(me); return me;
  }
  function cyl(rt, rb, h, m, x, y, z, parent, seg) {
    var me = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 24), m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true;
    if (parent) parent.add(me); return me;
  }
  function tube(a, b, r, m, parent, seg) {
    var va = V(a[0], a[1], a[2]), vb = V(b[0], b[1], b[2]);
    var dir = new T.Vector3().subVectors(vb, va), len = dir.length();
    var me = new T.Mesh(new T.CylinderGeometry(r, r, len, seg || 14), m);
    me.position.copy(va).addScaledVector(dir, 0.5);
    me.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize());
    me.castShadow = true; if (parent) parent.add(me); return me;
  }
  function label(text, bg) { var s = window.WLC_APT3D.labelSprite(text, bg || "rgba(16,43,70,0.92)"); return s; }

  /* ============================================================ 1. 메인 아파트 (Hero) */
  SC.heroApartment = function (canvas, cb) {
    cb = cb || {};
    var stage = K.createStage(canvas, { fov: 36, dpr: 1.75, controls: true, pan: false, minD: 26, maxD: 180 });
    var scene = stage.scene;
    var model = window.WLC_APT3D.build({ floors: 15, floor: 6, mode: "booster", quality: cb.quality || "high", corrType: "계단식" });
    scene.add(model.group);
    model.setLabels(false); model.setTransparency(0.46); model.setSection(72); model.setFlow(true);
    K.env(scene, 0.28, 0.75);
    scene.add(new T.HemisphereLight(0xffffff, 0xdce8f6, 0.6));
    var dir = new T.DirectionalLight(0xffffff, 0.85); dir.position.set(20, 34, 24); scene.add(dir);
    var home = { pos: V(Math.sin(0.6) * Math.cos(0.24) * 86, 18 + Math.sin(0.24) * 86, Math.cos(0.6) * Math.cos(0.24) * 86), target: V(0, 18, 0) };
    K.snap(stage, home.pos, home.target);
    var ctl = stage.controls; ctl.autoRotate = true; ctl.autoRotateSpeed = 0.5;
    var upY = 5 * 2.8 + 1.2; // 6층(선택 층)
    var markers = [
      { key: "bath", title: "욕실", tip: "샤워기 물줄기를 3D로 체험해 보세요.", pos: V(4.6, upY + 2.8, 4.9) },
      { key: "kitchen", title: "주방", tip: "동시에 물을 쓸 때 물줄기가 어떻게 변하는지 체험해 보세요.", pos: V(-4.6, upY + 2.8, 4.9) },
      { key: "tank", title: "지하 저수조", tip: "저수조와 수질·시설 관리 정보를 확인해 보세요.", pos: V(-7.2, 1.2, 6.0) },
      { key: "pump", title: "부스터펌프", tip: "우리 단지의 공개된 급수방식·관리 이력을 확인해 보세요.", pos: V(7.2, 1.2, 6.0) },
      { key: "riser", title: "급수배관", tip: "배관 구조와 급수시설 관리 이력(공개 기록)을 확인해 보세요.", pos: V(0, 21.5, 4.2) }
    ];
    var byKey = {}; markers.forEach(function (m) { byKey[m.key] = m; });
    stage.onFrame = function (dt, t) { model.update(dt, t); };
    stage.onResize = function () { stage.camera.fov = stage.camera.aspect < 1 ? 44 : 36; stage.camera.updateProjectionMatrix(); };
    stage.onResize();
    function project(key) { var m = byKey[key]; return m ? K.toScreen(stage, m.pos) : null; }
    function focusMarker(key, done) {
      var m = byKey[key]; if (!m) { if (done) done(); return; }
      ctl.autoRotate = false;
      K.fly(stage, V(m.pos.x + 10, m.pos.y + 2.2, m.pos.z + 13), m.pos.clone(), 0.95, function () { if (done) done(); });
    }
    function homeView() { ctl.autoRotate = true; K.fly(stage, home.pos, home.target, 0.9); }
    function setQuality(q) { /* 품질 전환은 페이지에서 장면을 다시 만든다 */ }
    return { stage: stage, model: model, markers: markers, project: project, focusMarker: focusMarker, homeView: homeView, dispose: function () { stage.dispose(); } };
  };

  /* ============================================================ 2. 욕실 물줄기 체험 */
  SC.shower = function (canvas, opts) {
    opts = opts || {};
    var stage = K.createStage(canvas, { fov: 44, dpr: 1.75, controls: true, pan: false, minD: 1.1, maxD: 6.8, maxPolar: 1.58, rotateSpeed: 0.7 });
    var scene = stage.scene;
    var bath = window.WLC_BATH.build({ quality: opts.quality || "high" });
    scene.add(bath.group);
    K.env(bath.group, 0.3, 0.9);
    var homePos = V(1.55, 1.66, 3.85), homeTgt = V(-0.42, 1.2, -0.5);
    K.snap(stage, homePos, homeTgt);
    var ctl = stage.controls;

    /* 벽 뒤 급수배관(배관 보기 모드에서만 보임: 벽이 투명해짐) */
    var pipes = new T.Group(); pipes.visible = false; scene.add(pipes);
    var zb = -1.2;
    var mPipe = std(0x008cff, { r: 0.3, m: 0.35, em: 0x008cff, ei: 0.45, e: 0.55 });
    var mHot = std(0xf97316, { r: 0.35, m: 0.25, em: 0xb45309, ei: 0.35, e: 0.55 });
    var mCold = std(0x0ea5e9, { r: 0.35, m: 0.25, em: 0x0369a1, ei: 0.3, e: 0.55 });
    pipeSub();
    function pipeSub() {
      pipeDef([[-0.62, 0.02, zb - 0.12], [-0.62, 2.5, zb - 0.12], 0.036, mPipe]);
      pipeDef([[-2.5, 1.02, zb - 0.12], [-0.62, 1.02, zb - 0.12], 0.028, mHot]);
      pipeDef([[-2.5, 0.82, zb - 0.12], [-0.62, 0.82, zb - 0.12], 0.028, mCold]);
      pipeDef([[-0.62, 2.12, zb - 0.12], [-0.55, 2.12, zb - 0.3], 0.028, mPipe]);
      pipeDef([[-0.55, 2.12, zb - 0.3], [-0.55, 2.12, -0.55], 0.028, mPipe]);
      // 급수펌프(지하 기계실) 상징 모델
      var pg = new T.Group();
      var mot = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.3, 24), std(0x102b46, { r: 0.45 })); mot.rotation.z = Math.PI / 2; pg.add(mot);
      var vol = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.13, 28), mPipe); vol.rotation.x = Math.PI / 2; vol.position.x = 0.24; pg.add(vol);
      pg.position.set(-1.35, 0.3, zb - 0.12); pipes.add(pg);
      var lp = label("급수펌프(지하 기계실)", "rgba(8,127,245,0.94)"); lp.scale.multiplyScalar(0.2); lp.position.set(-1.35, 0.78, zb - 0.1); pipes.add(lp);
    }
    function pipeDef(it) { pipes.add(tube(it[0], it[1], it[2], it[3])); }
    var pfV = window.WLC_WATERP.createPipeFlow({ length: 2.3, radius: 0.032, count: 90, speed: 0.5 });
    pfV.pts.rotation.z = Math.PI / 2; pfV.pts.position.set(-0.62, 1.28, zb - 0.12); pipes.add(pfV.pts);
    var pfH = window.WLC_WATERP.createPipeFlow({ length: 1.8, radius: 0.025, count: 60, speed: 0.5 });
    pfH.pts.position.set(-1.55, 1.02, zb - 0.12); pipes.add(pfH.pts);
    var lRiser = label("수직 입상관", "rgba(8,127,245,0.94)"); lRiser.scale.multiplyScalar(0.2); lRiser.position.set(-0.62, 2.62, zb - 0.12); pipes.add(lRiser);

    /* 샤워기 헤드 클릭 핫스팟 */
    var hot = new T.Mesh(new T.SphereGeometry(0.4, 12, 10), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hot.position.copy(bath.head); scene.add(hot);

    var st = { flow: opts.flow || 8, on: !!opts.on, lever: -0.5, wallTarget: 1, pipeView: false, headFocus: null };
    bath.wallMat.transparent = true; bath.wallMat.opacity = 1; bath.wallMat.depthWrite = true;
    function applyFlow() { bath.setFlow(st.on ? st.flow : 0); }
    function setOn(b) { st.on = !!b; applyFlow(); }
    function setFlow(v) { st.flow = Math.max(0, +v || 0); if (st.on) applyFlow(); }
    function setPipeView(b) {
      st.pipeView = !!b; pipes.visible = st.pipeView; st.wallTarget = st.pipeView ? 0.22 : 1;
      if (st.pipeView) K.fly(stage, V(1.25, 1.6, 1.05), V(-0.62, 1.4, -1.3), 0.95);
      else K.fly(stage, homePos, homeTgt, 0.9);
    }
    function focusHead(done) {
      st.headFocus = true;
      K.fly(stage, V(0.95, 1.72, 1.5), V(-0.55, 1.62, -0.82), 0.85, function () { if (done) done(); });
    }
    function resetCam() { st.headFocus = false; if (st.pipeView) setPipeView(false); else K.fly(stage, homePos, homeTgt, 0.9); }
    function setAdvanced(o) { if (o.quality) { /* 재생성은 페이지에서 */ } }

    var down = null;
    function onDown(e) { down = { x: e.clientX, y: e.clientY }; }
    function onUp(e) {
      if (!down) return; var mv = Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y); down = null;
      if (mv > 6) return;
      var hits = K.ray(stage, e).intersectObject(hot, false);
      if (hits.length && cb.onHead) cb.onHead();
    }
    function onMove(e) {
      var hits = K.ray(stage, e).intersectObject(hot, false);
      canvas.style.cursor = hits.length ? "pointer" : "";
    }
    canvas.addEventListener("pointerdown", onDown); canvas.addEventListener("pointerup", onUp); canvas.addEventListener("pointermove", onMove);

    stage.onFrame = function (dt, t) {
      st.lever += ((st.on ? 0.72 : -0.5) - st.lever) * Math.min(1, dt * 9);
      if (bath.lever) bath.lever.rotation.z = st.lever;
      var op = bath.wallMat.opacity + (st.wallTarget - bath.wallMat.opacity) * Math.min(1, dt * 5);
      bath.wallMat.opacity = op; bath.wallMat.depthWrite = op > 0.6; bath.wallMat.needsUpdate = true;
      if (st.pipeView) { pfV.update(dt, t); pfH.update(dt, t); }
      bath.update(dt, t, 1);
    };
    applyFlow();
    return {
      stage: stage, bath: bath,
      setFlow: setFlow, setOn: setOn, isOn: function () { return st.on; }, getFlow: function () { return st.flow; },
      setPipeView: setPipeView, isPipeView: function () { return st.pipeView; },
      focusHead: focusHead, resetCam: resetCam, home: resetCam,
      dispose: function () {
        canvas.removeEventListener("pointerdown", onDown); canvas.removeEventListener("pointerup", onUp); canvas.removeEventListener("pointermove", onMove);
        stage.dispose();
      }
    };
  };

  /* ============================================================ 3. 좌우 3D 비교 (최우선) */
  SC.TANK_H = { 2: 0.34, 5: 0.5, 10: 0.64 };
  SC.compare = function (canvas, cb) {
    cb = cb || {};
    var stage = K.createStage(canvas, { fov: 40, dpr: 1.75, controls: true, pan: false, minD: 3.4, maxD: 14, maxPolar: 1.5 });
    var scene = stage.scene;
    var A = window.WLC_BATH.build({ quality: "high" }), B = window.WLC_BATH.build({ quality: "high" });
    A.group.position.x = -1.72; B.group.position.x = 1.72;
    scene.add(A.group); scene.add(B.group);
    K.env(scene, 0.3, 0.9);

    var floor = new T.Mesh(new T.CylinderGeometry(4.4, 4.4, 0.08, 64), std(0xe4eef8, { r: 0.85, e: 0.25 }));
    floor.position.set(0, -0.055, 0.2); floor.receiveShadow = true; scene.add(floor);

    /* 투명 물통(동일 크기·동일 위치) */
    function buildTank(x) {
      var g = new T.Group(); g.position.set(x, 0, 1.62);
      var u = {};
      u.stand = new T.Mesh(new T.CylinderGeometry(0.24, 0.27, 0.06, 36), std(0xd5e0ec, { r: 0.6, e: 0.3 })); u.stand.position.y = 0.03; u.stand.castShadow = true; g.add(u.stand);
      u.base = new T.Mesh(new T.CylinderGeometry(0.172, 0.172, 0.012, 40), std(0xdbe3ec, { r: 0.25, m: 0.9, e: 0.7 })); g.add(u.base);
      u.outer = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 1, 44, 1, true), new T.MeshPhysicalMaterial({ color: 0xd7eefc, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0, clearcoat: 1, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.6 })); g.add(u.outer);
      u.water = new T.Mesh(new T.CylinderGeometry(0.156, 0.156, 1, 36), new T.MeshStandardMaterial({ color: 0x35d6ff, transparent: true, opacity: 0.85, roughness: 0.05, metalness: 0, emissive: 0x0b5c86, emissiveIntensity: 0.25, envMapIntensity: 0.5 })); g.add(u.water);
      u.rim = new T.Mesh(new T.TorusGeometry(0.172, 0.008, 10, 44), std(0xdbe3ec, { r: 0.2, m: 0.9, e: 0.7 })); u.rim.rotation.x = Math.PI / 2; g.add(u.rim);
      u.h = 0.5; g.userData = u; scene.add(g); return g;
    }
    var tankA = buildTank(-1.72), tankB = buildTank(1.72);

    var homePos = V(0, 1.62, 6.2), homeTgt = V(0, 1.05, 0.35);
    K.snap(stage, homePos, homeTgt);
    var ctl = stage.controls;
    stage.onResize = function () {
      var a = stage.camera.aspect;
      stage.camera.fov = a < 0.85 ? 66 : a < 1.25 ? 52 : 40;
      stage.camera.updateProjectionMatrix();
    };
    stage.onResize();

    var st = {
      running: false, speed: 1, cap: 2, head: "rain", elapsed: 0, flowA: 6, flowB: 10, leverA: -0.5, leverB: -0.5, streams: false,
      a: { frac: 0, done: false, on: false }, b: { frac: 0, done: false, on: false }
    };
    function sideObj(s) { return s === "a" ? A : B; }
    function sideFlow(s) { return s === "a" ? st.flowA : st.flowB; }
    function applyFlows() {
      A.setFlow(st.a.on && st.flowA > 0 ? st.flowA : 0);
      B.setFlow(st.b.on && st.flowB > 0 ? st.flowB : 0);
    }
    function applyTank(s) {
      var tk = s === "a" ? tankA : tankB, u = tk.userData, h = SC.TANK_H[st.cap] || 0.5, frac = st[s].frac;
      u.h = h; u.outer.scale.y = h; u.outer.position.y = 0.06 + h / 2;
      u.rim.position.y = 0.06 + h + 0.006; u.base.position.y = 0.066;
      var wh = Math.max(0.001, h * frac); u.water.scale.y = wh; u.water.position.y = 0.072 + wh / 2; u.water.visible = frac > 0.002;
    }
    function applyHead() {
      [A, B].forEach(function (b) {
        var s = st.head === "hand" ? V(0.62, 1.08, 0.62) : V(1, 1, 1);
        b.water.group.scale.copy(s);
      });
    }
    function setFlows(a, b) { st.flowA = Math.max(0, +a || 0); st.flowB = Math.max(0, +b || 0); if (st.running) { st.a.on = !st.a.done && st.flowA > 0; st.b.on = !st.b.done && st.flowB > 0; applyFlows(); } }
    function setTank(cap) { st.cap = +cap || 2; applyTank("a"); applyTank("b"); }
    function start() {
      st.elapsed = 0; st.a.frac = 0; st.b.frac = 0; st.a.done = false; st.b.done = false;
      st.a.on = st.flowA > 0; st.b.on = st.flowB > 0; st.running = true; applyFlows(); applyTank("a"); applyTank("b");
    }
    function pause() { if (!st.running) return; st.running = false; st.a.on = false; st.b.on = false; applyFlows(); if (cb.onPause) cb.onPause(snap()); }
    function resume() {
      if (st.running) return;
      if (st.a.done && st.b.done) { start(); return; }
      st.running = true; st.a.on = !st.a.done && st.flowA > 0; st.b.on = !st.b.done && st.flowB > 0; applyFlows();
    }
    function reset() {
      st.running = false; st.elapsed = 0; st.a = { frac: 0, done: false, on: false }; st.b = { frac: 0, done: false, on: false };
      applyFlows(); applyTank("a"); applyTank("b"); if (cb.onState) cb.onState(snap());
    }
    function setSpeed(v) { st.speed = +v || 1; }
    function setHead(h) { st.head = h === "hand" ? "hand" : "rain"; applyHead(); }
    function tilt(on) { /* 발표 모드: 살짝 위에서 내려다보는 구도 */ K.fly(stage, on ? V(0, 2.5, 5.6) : homePos, on ? V(0, 0.85, 0.45) : homeTgt, 0.8); }
    function resetCam() { K.fly(stage, homePos, homeTgt, 0.8); }
    function snap() {
      function s(k) { var o = st[k], f = sideFlow(k); return { flow: f, frac: o.frac, done: o.done, on: o.on, tFull: f > 0 ? (st.cap / f) * 60 : Infinity, tElapsed: o.done ? (f > 0 ? (st.cap / f) * 60 : st.elapsed) : st.elapsed }; }
      return { running: st.running, elapsed: st.elapsed, speed: st.speed, cap: st.cap, head: st.head, a: s("a"), b: s("b") };
    }

    stage.onFrame = function (dt, t, rdt) {
      st.leverA += ((st.a.on ? 0.72 : -0.5) - st.leverA) * Math.min(1, dt * 9);
      st.leverB += ((st.b.on ? 0.72 : -0.5) - st.leverB) * Math.min(1, dt * 9);
      if (A.lever) A.lever.rotation.z = st.leverA;
      if (B.lever) B.lever.rotation.z = st.leverB;
      if (st.running) {
        st.elapsed += rdt * st.speed;
        ["a", "b"].forEach(function (k) {
          if (st[k].done) return;
          var f = sideFlow(k); if (!(f > 0)) return;
          var vol = f * st.elapsed / 60, frac = st.cap > 0 ? Math.min(1, vol / st.cap) : 0;
          st[k].frac = frac; applyTank(k);
          if (frac >= 1) { st[k].done = true; st[k].on = false; sideObj(k).setFlow(0); }
        });
        if (st.a.done && st.b.done) { st.running = false; if (cb.onDone) cb.onDone(snap()); }
      }
      var ts = st.running ? st.speed : 1;
      A.update(dt, t, ts); B.update(dt, t, ts);
    };
    setTank(st.cap); applyHead();

    return {
      stage: stage, setFlows: setFlows, setTank: setTank, start: start, pause: pause, resume: resume, reset: reset,
      setSpeed: setSpeed, setHead: setHead, tilt: tilt, resetCam: resetCam, getState: snap,
      isRunning: function () { return st.running; },
      dispose: function () { stage.dispose(); }
    };
  };

  /* ============================================================ 4. 동시 물 사용 체험 (아파트 내부 단면) */
  SC.simultaneous = function (canvas, cb) {
    cb = cb || {};
    var stage = K.createStage(canvas, { fov: 36, dpr: 1.7, controls: true, pan: false, minD: 4.5, maxD: 22, maxPolar: 1.46 });
    var scene = stage.scene;
    var mWall = std(0xf4f8fc, { r: 0.85, e: 0.25 }), mPart = std(0xdde8f3, { r: 0.8, e: 0.25 });
    var mFloor = std(0xdfe9f4, { r: 0.85, e: 0.22 }), mNavy = std(0x102b46, { r: 0.45, e: 0.3 }), mWhite = std(0xfbfdff, { r: 0.35, e: 0.4 });
    var mChrome = std(0xdbe3ec, { r: 0.16, m: 1, e: 0.8 }), mPipe = std(0x008cff, { r: 0.3, m: 0.35, em: 0x008cff, ei: 0.45, e: 0.55 });
    var mGlass = new T.MeshPhysicalMaterial({ color: 0xcfe9f2, roughness: 0.04, transparent: true, opacity: 0.18, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.6 });
    var mTile = std(0xcfe4f5, { r: 0.35, e: 0.3 }), mWood = std(0xf1e9dc, { r: 0.75, e: 0.25 });

    /* 좌표: x -4.6..4.4 (9m), z -1.6..1.6 */
    box(9.2, 0.1, 3.3, mFloor, -0.1, -0.05, 0, scene, false);
    box(9.2, 1.55, 0.1, mWall, -0.1, 0.775, -1.66, scene, false);
    box(0.1, 1.55, 2.6, mWall, -4.66, 0.775, -0.4, scene, false);
    box(0.1, 1.55, 2.6, mWall, 4.46, 0.775, -0.4, scene, false);
    [-2.9, -1.1, 1.9, 3.0].forEach(function (x) { box(0.07, 1.15, 2.1, mPart, x, 0.575, -0.62, scene, false); });
    // 바닥 재질 구분(욕실 타일·주방)
    box(3.5, 0.012, 2.0, mTile, -2.85, 0.006, -0.6, scene, false);
    box(2.9, 0.012, 2.0, mWood, 0.4, 0.006, -0.6, scene, false);

    /* 급수 메인 배관(뒤쪽 벽) + 분기 */
    tube([3.95, 0.16, -1.5], [-3.75, 0.16, -1.5], 0.05, mPipe, scene);
    // meter & pump
    var meter = cyl(0.11, 0.11, 0.07, mChrome, 3.4, 1.08, -1.56, scene, 28); meter.rotation.x = Math.PI / 2;
    box(0.24, 0.24, 0.12, mNavy, 3.4, 1.08, -1.62, scene, false);
    var pumpG = new T.Group(); pumpG.position.set(3.9, 0.26, -0.65);
    box(0.62, 0.08, 0.56, mNavy, 0, -0.2, 0, pumpG);
    var pMot = cyl(0.16, 0.16, 0.42, mNavy, -0.1, 0.02, 0, pumpG, 24); pMot.rotation.z = Math.PI / 2;
    var pVol = cyl(0.21, 0.21, 0.16, mPipe, 0.16, 0.02, 0, pumpG, 28); pVol.rotation.x = Math.PI / 2;
    scene.add(pumpG);
    tube([3.9, 0.16, -0.65], [3.9, 0.06, -0.65], 0.04, mPipe, scene);

    /* 각 수도기구 */
    function showerStall(x, z, key) {
      var g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
      // 유리 파티션
      box(0.02, 1.9, 1.0, mGlass, 0.5, 0.98, -0.1, g, false);
      box(0.86, 0.02, 0.05, mChrome, 0, 1.98, -0.62, g);
      tube([0, 1.98, -0.62], [0, 1.98, -0.34], 0.022, mChrome, g);
      var head = cyl(0.14, 0.135, 0.025, mChrome, 0, 1.95, -0.34, g, 32);
      box(0.06, 1.5, 0.02, mChrome, -0.55, 0.78, -0.66, g); // shower column
      var water = window.WLC_WATERP.createShowerRain({ x: x, y: 1.93, z: z - 0.34, radius: 0.11, floorY: 0.03, quality: "low" });
      scene.add(water.group);
      var drain = cyl(0.06, 0.06, 0.01, mNavy, 0, 0.012, 0, g, 20);
      return { water: water, group: g, key: key };
    }
    var sA = showerStall(-3.75, -0.45, "showerA");
    var sB = showerStall(-2.35, -0.45, "showerB");

    /* 변기 */
    var toiletG = new T.Group(); toiletG.position.set(-1.5, 0, -1.05); scene.add(toiletG);
    box(0.4, 0.42, 0.56, mWhite, 0, 0.21, 0.05, toiletG);
    var seat = cyl(0.2, 0.2, 0.05, mWhite, 0, 0.44, 0.1, toiletG, 28); seat.scale.z = 1.2;
    box(0.42, 0.62, 0.18, mWhite, 0, 0.75, -0.28, toiletG);
    var wToilet = window.WLC_WATERP.createShowerRain({ x: -1.5, y: 0.4, z: 0.05, radius: 0.07, floorY: 0.3, quality: "low" }); scene.add(wToilet.group);
    tube([-1.5, 0.16, -1.5], [-1.5, 0.16, -1.3], 0.03, mPipe, scene);

    /* 주방 수도 */
    var kG = new T.Group(); kG.position.set(0.4, 0, -1.2); scene.add(kG);
    box(1.5, 0.86, 0.55, mWhite, 0, 0.43, -0.1, kG);
    box(1.54, 0.05, 0.6, std(0xe2ebf4, { r: 0.4, e: 0.3 }), 0, 0.885, -0.1, kG);
    var basin = box(0.5, 0.04, 0.34, std(0xc9d6e4, { r: 0.3, e: 0.3 }), 0, 0.875, -0.05, kG);
    tube([0, 0.9, -0.34], [0, 1.22, -0.34], 0.022, mChrome, kG);
    tube([0, 1.22, -0.34], [0, 1.2, -0.06], 0.022, mChrome, kG);
    tube([0, 1.2, -0.06], [0, 1.12, -0.06], 0.022, mChrome, kG);
    var wKitchen = window.WLC_WATERP.createShowerRain({ x: 0.4, y: 1.1, z: -1.26, radius: 0.025, floorY: 0.87, quality: "low" }); scene.add(wKitchen.group);
    tube([0.4, 0.16, -1.5], [0.4, 0.16, -1.4], 0.03, mPipe, scene);

    /* 세탁기 */
    var wmG = new T.Group(); wmG.position.set(2.45, 0, -1.1); scene.add(wmG);
    box(0.68, 0.86, 0.62, mWhite, 0, 0.43, 0, wmG);
    var door = cyl(0.22, 0.22, 0.03, std(0x2b4a6b, { r: 0.1, m: 0.4, e: 0.6 }), 0, 0.46, 0.32, wmG, 32); door.rotation.x = Math.PI / 2;
    box(0.68, 0.07, 0.02, mNavy, 0, 0.78, 0.32, wmG, false);
    tube([2.1, 0.16, -1.5], [2.1, 0.7, -1.3], 0.03, mPipe, scene);

    /* 주 배관 흐름 입자 */
    var pf = window.WLC_WATERP.createPipeFlow({ length: 7.6, radius: 0.042, count: 150, speed: 0.35 });
    pf.pts.position.set(0.1, 0.16, -1.5); scene.add(pf.pts);

    var homePos = V(2.6, 3.4, 12.4), homeTgt = V(1.1, 0.55, -0.6);
    K.snap(stage, homePos, homeTgt);
    var ctl = stage.controls; ctl.minDistance = 4.5; ctl.maxDistance = 24;

    var lights = new T.HemisphereLight(0xffffff, 0xd8e5f3, 0.72); scene.add(lights);
    var dl = new T.DirectionalLight(0xffffff, 0.8); dl.position.set(7, 12, 9); scene.add(dl);
    var warm = new T.PointLight(0xfff1dd, 0.35, 12, 1.5); warm.position.set(0, 2.4, 0.8); scene.add(warm);
    K.env(scene, 0.3, 0.85);

    var markers = {
      showerA: V(-3.75, 2.25, -0.35), showerB: V(-2.35, 2.25, -0.35), toilet: V(-1.5, 1.15, -1.0),
      kitchen: V(0.4, 1.4, -1.2), washer: V(2.45, 1.15, -0.95), pump: V(3.9, 0.8, -0.6)
    };
    var flowMap = { showerA: 0, showerB: 0, toilet: 0, kitchen: 0, washer: 0 };
    function setFlows(f) {
      flowMap = Object.assign({}, flowMap, f || {});
      sA.water.setFlow(flowMap.showerA || 0); sB.water.setFlow(flowMap.showerB || 0);
      wToilet.setFlow(flowMap.toilet || 0); wKitchen.setFlow(flowMap.kitchen || 0);
      var tot = 0; Object.keys(flowMap).forEach(function (k) { tot += flowMap[k] || 0; });
      pf.setSpeed(0.12 + tot / 45);
    }
    stage.onFrame = function (dt, t) {
      sA.water.update(dt, t, 1); sB.water.update(dt, t, 1); wToilet.update(dt, t, 1); wKitchen.update(dt, t, 1); pf.update(dt, t);
      if (pumpG.visible) pVol.rotation.y += dt * (flowMap.showerA || flowMap.showerB || flowMap.kitchen || flowMap.washer ? 8 : 0);
    };
    function project(key) { return markers[key] ? K.toScreen(stage, markers[key]) : null; }
    function resetCam() { K.fly(stage, homePos, homeTgt, 0.8); }
    return { stage: stage, setFlows: setFlows, project: project, resetCam: resetCam, dispose: function () { stage.dispose(); } };
  };

  /* ============================================================ 5. 수질·녹물 3D 비주얼 */
  SC.quality = function (canvas, cb) {
    cb = cb || {};
    var stage = K.createStage(canvas, { fov: 36, dpr: 1.75, controls: true, pan: false, minD: 1.6, maxD: 7.5, maxPolar: 1.5 });
    var scene = stage.scene;
    scene.add(new T.HemisphereLight(0xffffff, 0xdbe7f5, 0.6));
    var dl = new T.DirectionalLight(0xffffff, 0.8); dl.position.set(3, 5, 4); scene.add(dl);
    var M = window.WLC_MATS.mats();
    var chrome, glass, water, tile, navy;
    chrome = M.chrome; glass = M.glass; water = M.water; tile = M.stone; navy = M.navy;

    var gCounter = new T.Group(); scene.add(gCounter);
    box(5.2, 0.1, 1.9, std(0xeef3f8, { r: 0.6, e: 0.3 }), 0.1, -0.05, -0.1, gCounter, false);
    box(5.2, 0.5, 0.08, std(0xe3ecf5, { r: 0.8, e: 0.25 }), 0.1, -0.3, -0.95, gCounter, false);

    /* 수도꼭지 + 유리컵 + 물줄기 */
    var gStream = new T.Group(); scene.add(gStream);
    cyl(0.13, 0.15, 0.05, chrome, -0.55, 0.025, -0.5, gStream, 28);
    cyl(0.035, 0.035, 0.5, chrome, -0.55, 0.3, -0.5, gStream, 20);
    tube([-0.55, 0.55, -0.5], [-0.32, 0.66, -0.5], 0.034, chrome, gStream, 18);
    tube([-0.32, 0.66, -0.5], [-0.06, 0.6, -0.5], 0.034, chrome, gStream, 18);
    tube([-0.06, 0.6, -0.5], [-0.06, 0.52, -0.5], 0.032, chrome, gStream, 18);
    var gCup = new T.Mesh(new T.CylinderGeometry(0.145, 0.11, 0.34, 36, 1, true), new T.MeshPhysicalMaterial({ color: 0xe4f3fb, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.9 }));
    gCup.position.set(-0.06, 0.17, -0.5); gStream.add(gCup);
    var cupFloor = cyl(0.11, 0.105, 0.02, new T.MeshPhysicalMaterial({ color: 0xdceef8, roughness: 0.05, transparent: true, opacity: 0.5 }), -0.06, 0.012, -0.5, gStream, 32);
    var cupWater = new T.Mesh(new T.CylinderGeometry(0.115, 0.105, 0.2, 32), new T.MeshStandardMaterial({ color: 0x35d6ff, transparent: true, opacity: 0.55, roughness: 0.04, envMapIntensity: 0.5 }));
    cupWater.position.set(-0.06, 0.11, -0.5); gStream.add(cupWater);
    var stream = window.WLC_WATERP.createShowerRain({ x: -0.06, y: 0.5, z: -0.5, radius: 0.02, floorY: 0.215, quality: "low" });
    gStream.add(stream.group); stream.setFlow(8);
    void cupFloor;

    /* 배관 단면 비교 (정상 / 부식·침전물 — 교육용) */
    var gPipe = new T.Group(); scene.add(gPipe);
    function pipeCut(z, bad, text) {
      var g = new T.Group(); g.position.set(1.15, 0.2, z); g.rotation.z = Math.PI / 2; gPipe.add(g);
      var outer = new T.Mesh(new T.CylinderGeometry(0.115, 0.115, 1.15, 36, 1, true), new T.MeshPhysicalMaterial({ color: 0xe4f3fb, roughness: 0.04, transparent: true, opacity: 0.25, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.8 })); g.add(outer);
      var innerM = bad ? std(0x6b5a48, { r: 0.95, e: 0.1 }) : std(0xdbe3ec, { r: 0.2, m: 0.95, e: 0.8 });
      var inner = new T.Mesh(new T.CylinderGeometry(bad ? 0.082 : 0.092, bad ? 0.082 : 0.092, 1.15, 28, 1, true), innerM); inner.material.side = T.DoubleSide; g.add(inner);
      var core = new T.Mesh(new T.CylinderGeometry(bad ? 0.05 : 0.075, bad ? 0.05 : 0.075, 1.12, 24), new T.MeshStandardMaterial({ color: 0x35d6ff, transparent: true, opacity: 0.45, roughness: 0.05, envMapIntensity: 0.5 })); g.add(core);
      if (bad) { for (var i = 0; i < 5; i++) { var s = new T.Mesh(new T.SphereGeometry(0.03 + Math.random() * 0.03, 10, 8), std(0x5b4a38, { r: 1 })); s.position.set(-0.42 + i * 0.2, Math.cos(i * 1.7) * 0.06, Math.sin(i * 1.7) * 0.06); g.add(s); } }
      var l = label(text, bad ? "rgba(180,83,9,0.94)" : "rgba(8,127,245,0.94)"); l.scale.multiplyScalar(0.14); l.position.set(1.15, 0.42, z); gPipe.add(l);
      return g;
    }
    pipeCut(0.18, false, "정상 배관(교육용)"); pipeCut(-0.34, true, "부식·침전물(교육용)");

    /* 저수조 내부(교육용) */
    var gTank = new T.Group(); gTank.position.set(-1.85, 0, -0.32); scene.add(gTank);
    box(1.0, 0.72, 0.7, new T.MeshPhysicalMaterial({ color: 0xd7eefc, transparent: true, opacity: 0.2, roughness: 0.05, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.7 }), 0, 0.36, 0, gTank, false);
    box(0.92, 0.5, 0.62, new T.MeshStandardMaterial({ color: 0x35d6ff, transparent: true, opacity: 0.5, roughness: 0.05, envMapIntensity: 0.5 }), 0, 0.25, 0, gTank, false);
    box(1.04, 0.06, 0.74, std(0xd5e0ec, { r: 0.5, e: 0.3 }), 0, 0.74, 0, gTank, false);
    tube([-1.85, 0.78, -0.32], [-1.85, 0.78, 0.1], 0.05, std(0x008cff, { r: 0.3, m: 0.3, em: 0x008cff, ei: 0.4 }), gTank);
    var lTank = label("저수조 내부(교육용)", "rgba(16,43,70,0.92)"); lTank.scale.multiplyScalar(0.14); lTank.position.set(-1.85, 0.96, -0.32); scene.add(lTank);
    gTank.userData.label = lTank;

    /* 정수장 → 배수지 → 가정 물 이동 경로(뒤쪽) */
    var gPath = new T.Group(); scene.add(gPath);
    tube([1.9, 0.08, -0.82], [-2.2, 0.08, -0.82], 0.035, std(0x008cff, { r: 0.3, m: 0.3, em: 0x008cff, ei: 0.35, e: 0.5 }), gPath);
    var pf = window.WLC_WATERP.createPipeFlow({ length: 4.0, radius: 0.03, count: 90, speed: 0.5 }); pf.pts.position.set(-0.15, 0.08, -0.82); gPath.add(pf.pts);
    [["정수장", 1.9], ["배수지", -0.1], ["우리 집", -2.1]].forEach(function (it) {
      box(0.16, 0.22, 0.16, std(0x102b46, { r: 0.5 }), it[1], 0.11, -0.82, gPath);
      var l = label(it[0], "rgba(16,43,70,0.9)"); l.scale.multiplyScalar(0.12); l.position.set(it[1], 0.42, -0.82); gPath.add(l);
    });

    var homePos = V(0.35, 1.25, 3.15), homeTgt = V(0.15, 0.32, -0.25);
    K.snap(stage, homePos, homeTgt);
    var ctl = stage.controls; ctl.minDistance = 1.5; ctl.maxDistance = 8;

    var focusMap = {
      tb: { g: gStream, pos: V(-0.1, 0.7, 1.7), tgt: V(-0.06, 0.3, -0.5) },
      gb: { g: gStream, pos: V(-0.1, 0.7, 1.7), tgt: V(-0.06, 0.3, -0.5) },
      tc: { g: gStream, pos: V(-0.1, 0.7, 1.7), tgt: V(-0.06, 0.3, -0.5) },
      ph: { g: gStream, pos: V(-0.1, 0.7, 1.7), tgt: V(-0.06, 0.3, -0.5) },
      fe: { g: gPipe, pos: V(1.1, 0.85, 1.5), tgt: V(1.1, 0.22, -0.1) },
      mn: { g: gPipe, pos: V(1.1, 0.85, 1.5), tgt: V(1.1, 0.22, -0.1) },
      cl: { g: gTank, pos: V(-1.5, 1.1, 1.5), tgt: V(-1.85, 0.4, -0.32) }
    };
    var cur = null;
    function highlight(key) {
      var f = focusMap[key]; cur = f || null;
      if (!f) { K.fly(stage, homePos, homeTgt, 0.8); return; }
      K.fly(stage, f.pos, f.tgt, 0.85);
    }
    stage.onFrame = function (dt, t) {
      stream.update(dt, t, 1); pf.update(dt, t);
      if (cur && cur.g) { var s = 1 + 0.03 * Math.sin(t * 4); cur.g.position.y = 0.012 * (1 + Math.sin(t * 4)); cur.g.scale.setScalar(s); }
      [gStream, gPipe, gTank, gPath].forEach(function (g) { if (g !== (cur && cur.g)) g.position.y += (0 - g.position.y) * Math.min(1, dt * 6); });
    };
    function resetCam() { K.fly(stage, homePos, homeTgt, 0.8); }
    return { stage: stage, highlight: highlight, resetCam: resetCam, dispose: function () { stage.dispose(); } };
  };

  /* ============================================================ 6. 시설 관리(건물 절개·지하 기계실) */
  SC.facility = function (canvas, opts) {
    opts = opts || {};
    var stage = K.createStage(canvas, { fov: 38, dpr: 1.7, controls: true, pan: false, minD: 12, maxD: 130 });
    var scene = stage.scene;
    var model = window.WLC_APT3D.build({ floors: 8, floor: 3, mode: opts.mode || "booster", quality: "high", corrType: "계단식" });
    scene.add(model.group);
    model.setLabels(true); model.setTransparency(0.32); model.setSection(30); model.setFlow(true);
    K.env(scene, 0.28, 0.75);
    scene.add(new T.HemisphereLight(0xffffff, 0xdce8f6, 0.6));
    var dir = new T.DirectionalLight(0xffffff, 0.85); dir.position.set(20, 34, 24); scene.add(dir);
    var home = model.overallView();
    K.snap(stage, home.pos, home.target);
    var ctl = stage.controls; ctl.autoRotate = true; ctl.autoRotateSpeed = 0.45;
    var H = model.height;
    var views = {
      tank: { pos: V(8.5, -1.6, 11.5), tgt: V(-2.8, -3.7, 0) },
      pump: { pos: V(9.2, -1.6, 11.0), tgt: V(2.6, -3.9, 0) },
      riser: { pos: V(9.5, 7.5, 14), tgt: V(-0.4, 8, 1.2) },
      rooftank: { pos: V(11, H + 3, 15), tgt: V(0, H + 2.4, 0) },
      overall: { pos: home.pos, tgt: home.target }
    };
    var cur = "overall";
    function focus(key) {
      cur = views[key] ? key : "overall"; var v = views[cur];
      ctl.autoRotate = false;
      K.fly(stage, v.pos.clone(), v.tgt.clone(), 0.95);
      if (cur === "tank" || cur === "pump") { model.setSection(0); model.setTransparency(0.16); } else if (cur === "overall") { model.setSection(30); model.setTransparency(0.32); }
    }
    stage.onFrame = function (dt, t) { model.update(dt, t); };
    function dispose() { stage.dispose(); }
    return { stage: stage, model: model, focus: focus, views: views, dispose: dispose };
  };

  /* ============================================================ 6-b. 비교 페이지용 샤워 부스 클로즈업 (좌/우 각각 1개) */
  SC.stallTex = null;
  function stallWallTex() {
    if (SC.stallTex) return SC.stallTex;
    var c = document.createElement("canvas"); c.width = 512; c.height = 512; var g = c.getContext("2d");
    g.fillStyle = "#D8CEC1"; g.fillRect(0, 0, 512, 512);
    for (var i = 0; i < 260; i++) { g.fillStyle = "rgba(" + (200 + Math.random() * 30 | 0) + "," + (188 + Math.random() * 26 | 0) + "," + (170 + Math.random() * 24 | 0) + ",0.16)"; g.fillRect(Math.random() * 512, Math.random() * 512, 12 + Math.random() * 40, 6 + Math.random() * 20); }
    g.strokeStyle = "rgba(150,138,122,0.55)"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.moveTo(0, 256); g.lineTo(512, 256); g.stroke();
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1.4, 1.1);
    SC.stallTex = t; return t;
  }
  /* 눈금 텍스처 (0.5L 간격) */
  function beakerGradTex(cap) {
    var W = 192, H = 512, c = document.createElement("canvas"); c.width = W; c.height = H; var g = c.getContext("2d");
    g.clearRect(0, 0, W, H);
    g.fillStyle = "rgba(30,50,72,0.9)"; g.font = "bold 34px 'Malgun Gothic', sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
    g.strokeStyle = "rgba(30,50,72,0.85)"; g.lineWidth = 4;
    var step = 0.5, n = Math.round(cap / step);
    for (var i = 0; i <= n; i++) {
      var v = i * step, y = H - 10 - (v / cap) * (H - 26);
      g.beginPath(); g.moveTo(8, y); g.lineTo(38, y); g.stroke();
      if (i > 0) g.fillText(v.toFixed(1) + "L", 46, y);
    }
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  }
  SC.compareStall = function (canvas, opts) {
    opts = opts || {};
    var stage = K.createStage(canvas, { fov: 34, dpr: 1.75, controls: true, pan: false, minD: 1.6, maxD: 4.8, maxPolar: 1.56, rotateSpeed: 0.6 });
    var scene = stage.scene;
    var chrome = std(0xdbe3ec, { r: 0.14, m: 1, e: 0.9 });
    var beige = std(0xcdbfae, { r: 0.7, e: 0.3 });
    var mWhite = std(0xf6f3ee, { r: 0.6, e: 0.3 });
    var mNavy = std(0x102b46, { r: 0.45, e: 0.3 });
    var mLed = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e8, emissiveIntensity: 1.2 });

    // 벽(베이지 대형 타일)·바닥·좌측 창
    var wall = new T.Mesh(new T.PlaneGeometry(4.4, 2.9), new T.MeshStandardMaterial({ map: stallWallTex(), roughness: 0.8, metalness: 0, envMapIntensity: 0.25 }));
    wall.position.set(0, 1.45, -0.78); wall.receiveShadow = true; scene.add(wall);
    var win = new T.Mesh(new T.PlaneGeometry(0.62, 2.0), new T.MeshBasicMaterial({ color: 0xf6fbff })); win.position.set(-1.72, 1.5, -0.76); scene.add(win);
    var winFrame = box(0.05, 2.06, 0.04, mWhite, -1.4, 1.5, -0.74, scene, false);
    void winFrame;
    // 조명
    scene.add(new T.HemisphereLight(0xffffff, 0xd8c9b6, 0.5));
    var dl = new T.DirectionalLight(0xfff4e6, 1.0); dl.position.set(-2.6, 3.4, 2.8); dl.castShadow = true;
    dl.shadow.mapSize.set(1024, 1024); dl.shadow.camera.left = -3; dl.shadow.camera.right = 3; dl.shadow.camera.top = 3.4; dl.shadow.camera.bottom = -1; dl.shadow.bias = -0.0006;
    scene.add(dl);
    var fill = new T.DirectionalLight(0xe8f4ff, 0.35); fill.position.set(2.4, 2.2, 2.6); scene.add(fill);
    K.env(scene, 0.3, 0.9);

    // 카운터(벤치)
    box(4.4, 0.5, 1.5, beige, 0, 0.17, 0.25, scene, false).receiveShadow = true;
    var top = box(4.4, 0.05, 1.52, std(0xd9cdbf, { r: 0.5, e: 0.3 }), 0, 0.44, 0.25, scene, false); top.receiveShadow = true;
    var counterY = 0.465;

    // 레인샤워기 (상단 중앙)
    cyl(0.03, 0.03, 0.42, chrome, 0, 2.42, -0.6, scene, 20);
    tube([0, 2.2, -0.6], [0, 2.06, -0.14], 0.03, chrome, scene, 18);
    cyl(0.036, 0.036, 0.07, chrome, 0, 2.02, -0.14, scene, 20);
    var head = new T.Mesh(new T.CylinderGeometry(0.195, 0.185, 0.042, 44), chrome); head.position.set(0, 1.97, -0.14); head.castShadow = true; scene.add(head);
    var face = new T.Mesh(new T.CircleGeometry(0.175, 44), new T.MeshStandardMaterial({ map: window.WLC_MATS.perfTexture(), metalness: 0.9, roughness: 0.3, envMapIntensity: 0.8 }));
    face.rotation.x = Math.PI / 2; face.position.set(0, 1.948, -0.14); scene.add(face);

    // 물줄기(GLSL 입자)
    var water = window.WLC_WATERP.createShowerRain({ x: 0, y: 1.94, z: -0.14, radius: 0.16, floorY: 0.86, quality: opts.quality || "high" });
    scene.add(water.group);

    // 투명 계량 물컵(비커) — 눈금 텍스처는 캡 변경 시 갱신
    var glassMat = new T.MeshPhysicalMaterial({ color: 0xe6f4fb, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.2, clearcoat: 1, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.9 });
    var cup = new T.Mesh(new T.CylinderGeometry(0.175, 0.17, 1, 48, 1, true), glassMat); cup.position.set(0, counterY + 0.25, 0.12); scene.add(cup);
    var cupBottom = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.015, 48), new T.MeshPhysicalMaterial({ color: 0xdceef8, roughness: 0.05, transparent: true, opacity: 0.55 })); cupBottom.position.set(0, counterY + 0.007, 0.12); scene.add(cupBottom);
    var cupRim = new T.Mesh(new T.TorusGeometry(0.176, 0.007, 10, 48), new T.MeshPhysicalMaterial({ color: 0xeaf6fc, roughness: 0.05, transparent: true, opacity: 0.8 })); cupRim.rotation.x = Math.PI / 2; scene.add(cupRim);
    var waterMat = new T.MeshStandardMaterial({ color: 0x4fc6c0, transparent: true, opacity: 0.8, roughness: 0.05, metalness: 0, emissive: 0x0e6b68, emissiveIntensity: 0.22, envMapIntensity: 0.6 });
    var fill = new T.Mesh(new T.CylinderGeometry(0.163, 0.16, 1, 40), waterMat); scene.add(fill);
    var gradMat = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.92 });
    var grad = new T.Mesh(new T.PlaneGeometry(0.25, 0.25), gradMat); scene.add(grad);

    // 소품: 화분·세제병·수건
    var plant = new T.Group(); plant.position.set(-1.42, counterY, 0.18); scene.add(plant);
    cyl(0.115, 0.09, 0.2, std(0xf1ece4, { r: 0.7, e: 0.3 }), 0, 0.1, 0, plant, 28);
    var leafM = std(0x5f9a58, { r: 0.8, e: 0.25 });
    [[0, 0.38, 0, 0.2], [-0.14, 0.34, 0.04, 0.15], [0.14, 0.33, -0.02, 0.16], [-0.05, 0.5, -0.05, 0.14], [0.08, 0.48, 0.06, 0.13]].forEach(function (l, i) {
      var s = new T.Mesh(new T.SphereGeometry(l[3], 14, 10), leafM); s.scale.set(1.25, 0.55, 0.9); s.position.set(l[0], l[1], l[2]); s.rotation.z = (i - 2) * 0.4; s.castShadow = true; plant.add(s);
    });
    [[1.12, 0xf0c06a, 0.24], [1.28, 0xf6f3ee, 0.2]].forEach(function (b) {
      cyl(0.058, 0.062, b[2], std(b[1], { r: 0.3, t: b[1] === 0xf0c06a, o: 0.85, e: 0.5 }), b[0], counterY + b[2] / 2, 0.2, scene, 24);
      cyl(0.016, 0.016, 0.07, chrome, b[0], counterY + b[2] + 0.035, 0.2, scene, 12);
      tube([b[0], counterY + b[2] + 0.07, 0.2], [b[0] + 0.06, counterY + b[2] + 0.07, 0.2], 0.013, chrome, scene, 12);
    });
    var towel = box(0.34, 0.11, 0.24, std(0xf7f4ef, { r: 0.92, e: 0.2 }), 1.55, counterY + 0.055, 0.22, scene); towel.receiveShadow = true;

    var homePos = V(0, 1.36, 3.15), homeTgt = V(0, 1.08, -0.05);
    K.snap(stage, homePos, homeTgt);
    stage.controls.enabled = false; // 카메라 각도·샤워기 높이·물통 크기를 좌우 동일하게 고정

    var st = { cap: 2, frac: 0, flow: 0, h: 0.46 };
    var CH = { 2: 0.46, 5: 0.54, 10: 0.62 };
    function applyCap() {
      st.h = CH[st.cap] || 0.46;
      cup.scale.y = st.h; cup.position.y = counterY + st.h / 2;
      cupRim.position.y = counterY + st.h + 0.004;
      gradMat.map = beakerGradTex(st.cap); gradMat.needsUpdate = true;
      grad.geometry.dispose(); grad.geometry = new T.PlaneGeometry(0.24, st.h * 0.94);
      grad.position.set(-0.03, counterY + st.h * 0.47, 0.12 + 0.176); grad.rotation.x = -0.06;
      applyFrac();
    }
    function applyFrac() {
      var wh = Math.max(0.001, st.h * st.frac);
      fill.scale.y = wh; fill.position.set(0, counterY + 0.012 + wh / 2, 0.12); fill.visible = st.frac > 0.002;
    }
    stage.onFrame = function (dt, t) { water.update(dt, t, 1); };
    applyCap();
    return {
      stage: stage,
      setCap: function (cap) { st.cap = +cap || 2; applyCap(); },
      setTank: function (cap) { st.cap = +cap || 2; applyCap(); },
      setHead: function () { /* 좌우 동일한 레인샤워기로 고정 */ },
      setFrac: function (f) { st.frac = Math.max(0, Math.min(1, +f || 0)); applyFrac(); },
      setFlow: function (lpm) { st.flow = +lpm || 0; water.setFlow(st.flow); },
      dispose: function () { stage.dispose(); }
    };
  };

  /* ============================================================ 7. 직접 측정 — 3D 물병 */
  SC.bottle = function (canvas, opts) {
    opts = opts || {};
    var stage = K.createStage(canvas, { fov: 34, dpr: 1.6, controls: true, pan: false, minD: 0.9, maxD: 3.2, maxPolar: 1.52 });
    var scene = stage.scene;
    scene.add(new T.HemisphereLight(0xffffff, 0xdbe7f5, 0.7));
    var dl = new T.DirectionalLight(0xffffff, 0.85); dl.position.set(2, 4, 3); scene.add(dl);
    var chrome = std(0xdbe3ec, { r: 0.15, m: 1, e: 0.85 });
    // 받침대
    cyl(0.42, 0.45, 0.04, std(0xe3edf7, { r: 0.6, e: 0.3 }), 0, -0.02, 0, scene, 40);
    var g = new T.Group(); scene.add(g);
    var outer = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 1, 40, 1, true), new T.MeshPhysicalMaterial({ color: 0xe0f1fb, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.8 })); g.add(outer);
    var water = new T.Mesh(new T.CylinderGeometry(0.136, 0.136, 1, 32), new T.MeshStandardMaterial({ color: 0x35d6ff, transparent: true, opacity: 0.85, roughness: 0.05, metalness: 0, emissive: 0x0b5c86, emissiveIntensity: 0.25, envMapIntensity: 0.5 })); g.add(water);
    var rim = new T.Mesh(new T.TorusGeometry(0.152, 0.01, 10, 40), chrome); rim.rotation.x = Math.PI / 2; g.add(rim);
    var base = new T.Mesh(new T.CylinderGeometry(0.152, 0.152, 0.015, 40), chrome); g.add(base);
    var gradMat = new T.MeshBasicMaterial({ map: window.WLC_MATS.graduations(2), transparent: true, depthWrite: false, opacity: 0.9 });
    var grad = new T.Mesh(new T.PlaneGeometry(0.26, 0.3), gradMat); grad.position.set(0.02, 0.3, 0.153); g.add(grad);
    // 수도꼭지
    cyl(0.06, 0.07, 0.04, chrome, 0, 1.0, -0.22, scene, 24);
    tube([0, 1.0, -0.22], [0, 1.13, -0.22], 0.022, chrome, scene);
    tube([0, 1.13, -0.22], [0, 1.13, -0.02], 0.022, chrome, scene);
    tube([0, 1.13, -0.02], [0, 1.07, -0.02], 0.022, chrome, scene);
    var stream = window.WLC_WATERP.createShowerRain({ x: 0, y: 1.05, z: 0, radius: 0.02, floorY: 0.02, quality: "low" });
    scene.add(stream.group);

    var homePos = V(0.42, 0.72, 1.38), homeTgt = V(0, 0.42, 0);
    K.snap(stage, homePos, homeTgt);
    var ctl = stage.controls; ctl.minDistance = 0.8; ctl.maxDistance = 3.4;
    var st = { cap: opts.cap || 2, frac: 0, running: false, flow: 8, h: 0.42 };
    var H = { 0.5: 0.32, 1: 0.38, 2: 0.44, 5: 0.54, 10: 0.62 };
    function apply() {
      var h = H[st.cap] || Math.min(0.7, 0.28 + st.cap * 0.035);
      st.h = h; outer.scale.y = h; outer.position.y = h / 2; rim.position.y = h; base.position.y = 0.008;
      var wh = Math.max(0.001, h * st.frac); water.scale.y = wh; water.position.y = wh / 2 + 0.01; water.visible = st.frac > 0.002;
      gradMat.map = window.WLC_MATS.graduations(st.cap); gradMat.needsUpdate = true;
      grad.scale.set(1, h / 0.42, 1); grad.position.y = h * 0.5;
    }
    stage.onFrame = function (dt, t) { stream.update(dt, t, 1); };
    function setCap(c) { st.cap = +c || 2; apply(); }
    function setFrac(f) { st.frac = Math.max(0, Math.min(1, +f || 0)); apply(); }
    function setFlow(v) { st.flow = +v || 0; stream.setFlow(st.flow); }
    function setRunning(b) { st.running = !!b; stream.setFlow(st.running ? st.flow : 0); }
    function resetCam() { K.fly(stage, homePos, homeTgt, 0.7); }
    apply(); stream.setFlow(0);
    return { stage: stage, setCap: setCap, setFrac: setFrac, setFlow: setFlow, setRunning: setRunning, resetCam: resetCam, dispose: function () { stage.dispose(); } };
  };
})();
