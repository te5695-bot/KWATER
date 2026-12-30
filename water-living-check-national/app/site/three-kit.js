/* Water Living Check — three-kit.js
   Three.js 공용 스테이지(렌더러·환경맵·OrbitControls·리사이즈·GSAP 카메라 이동·GPU 자원 정리)와 전역 렌더 루프. */
(function () {
  "use strict";
  var T = window.THREE, K = window.WLC_3D = {};
  var stages = [], running = false, lastT = 0;

  function tick(now) {
    requestAnimationFrame(tick);
    if (document.hidden) { lastT = now; return; }
    var rdt = Math.min(0.25, Math.max(0.001, (now - lastT) / 1000 || 0.016)); lastT = now;
    for (var i = 0; i < stages.length; i++) {
      var s = stages[i];
      if (!s.active || !s.visible || s.disposed) continue;
      if (s.controls && s.controls.enabled) s.controls.update();
      if (s.onFrame) { try { s.onFrame(Math.min(0.05, rdt), now / 1000, rdt); } catch (e) {} }
      try { s.renderer.render(s.scene, s.camera); } catch (e) {}
    }
  }
  function ensureLoop() { if (!running) { running = true; lastT = performance.now(); requestAnimationFrame(tick); } }

  K.createStage = function (canvas, opts) {
    opts = opts || {};
    var r = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.dpr || 1.8));
    r.outputEncoding = T.sRGBEncoding;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = opts.exposure === undefined ? 1.0 : opts.exposure;
    r.shadowMap.enabled = opts.shadows !== false;
    r.shadowMap.type = T.PCFSoftShadowMap;
    if (opts.clip !== false) r.localClippingEnabled = true;

    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(opts.fov || 42, 1, opts.near || 0.05, opts.far || 600);
    camera.position.set(6, 4, 10);

    var stage = { renderer: r, scene: scene, camera: camera, canvas: canvas, active: true, visible: true, onFrame: null, disposed: false };
    try {
      var pm = new T.PMREMGenerator(r);
      scene.environment = pm.fromScene(new window.RoomEnvironment(), 0.04).texture;
      if (pm.dispose) pm.dispose();
    } catch (e) {}

    if (opts.controls !== false && window.OrbitControls) {
      var c = new window.OrbitControls(camera, canvas);
      c.enableDamping = true; c.dampingFactor = 0.08;
      c.enablePan = opts.pan === true;
      c.minDistance = opts.minD || 0.4; c.maxDistance = opts.maxD || 240;
      c.maxPolarAngle = opts.maxPolar || Math.PI * 0.492;
      c.rotateSpeed = opts.rotateSpeed || 0.85; c.zoomSpeed = 0.9;
      c.autoRotateSpeed = opts.autoRotateSpeed || 0.55;
      stage.controls = c;
    }

    function resize() {
      var w = canvas.clientWidth || (canvas.parentNode && canvas.parentNode.clientWidth) || 2;
      var h = canvas.clientHeight || (canvas.parentNode && canvas.parentNode.clientHeight) || 2;
      if (w < 2 || h < 2) return;
      r.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      if (stage.onResize) stage.onResize(w, h);
    }
    stage.resize = resize;
    resize();
    stage._onWinResize = resize;
    window.addEventListener("resize", resize);
    if (window.ResizeObserver) { stage._ro = new ResizeObserver(resize); stage._ro.observe(canvas); }
    if (window.IntersectionObserver) {
      stage._io = new IntersectionObserver(function (es) { stage.visible = !!(es[0] && es[0].isIntersecting); }, { threshold: 0.01 });
      stage._io.observe(canvas);
    }

    stage.setActive = function (b) { stage.active = !!b; };
    stage.onFrame = null;

    stages.push(stage); ensureLoop();
    stage.dispose = function () {
      if (stage.disposed) return;
      stage.disposed = true;
      var i = stages.indexOf(stage); if (i >= 0) stages.splice(i, 1);
      window.removeEventListener("resize", resize);
      if (stage._ro) { try { stage._ro.disconnect(); } catch (e) {} }
      if (stage._io) { try { stage._io.disconnect(); } catch (e) {} }
      if (stage._fly) { try { stage._fly.kill(); } catch (e) {} }
      if (stage.controls) { try { stage.controls.dispose(); } catch (e) {} }
      try {
        scene.traverse(function (o) {
          if (o.geometry && o.geometry.dispose) o.geometry.dispose();
          var ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
          ms.forEach(function (m) {
            if (!m) return;
            ["map", "emissiveMap", "roughnessMap", "normalMap", "alphaMap"].forEach(function (k) { if (m[k] && m[k].dispose) { try { m[k].dispose(); } catch (e) {} } });
            if (m.dispose) { try { m.dispose(); } catch (e) {} }
          });
        });
      } catch (e) {}
      if (scene.environment && scene.environment.dispose) { try { scene.environment.dispose(); } catch (e) {} }
      try { r.dispose(); } catch (e) {}
      try { r.forceContextLoss(); } catch (e) {}
      canvas.width = 1; canvas.height = 1;
    };
    return stage;
  };

  /* 재질 envMapIntensity 미지정(기본 1) 재질만 하향: 금속은 km, 비금속은 kd */
  K.env = function (root, kd, km) {
    kd = kd === undefined ? 0.32 : kd; km = km === undefined ? 0.85 : km;
    root.traverse(function (o) {
      if (!o.isMesh && !o.isPoints && !o.isLine) return;
      var ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      ms.forEach(function (m) {
        if (m && m.isMeshStandardMaterial && m.envMapIntensity === undefined) m.envMapIntensity = m.metalness > 0.5 ? km : kd;
      });
    });
  };

  K.fly = function (stage, pos, target, dur, done) {
    var c = stage.camera, ctl = stage.controls;
    var skip = !window.gsap || !window.WLC_SITE.motion() || !dur;
    if (skip) {
      c.position.copy(pos);
      if (ctl) { ctl.target.copy(target); ctl.update(); } else c.lookAt(target);
      if (done) done();
      return;
    }
    if (stage._fly) { try { stage._fly.kill(); } catch (e) {} stage._fly = null; }
    if (ctl) ctl.enabled = false;
    var tl = window.gsap.timeline({
      onComplete: function () {
        stage._fly = null;
        if (ctl) { ctl.enabled = true; ctl.update(); }
        if (done) done();
      }
    });
    tl.to(c.position, { x: pos.x, y: pos.y, z: pos.z, duration: dur, ease: "power2.inOut" }, 0);
    if (ctl) tl.to(ctl.target, { x: target.x, y: target.y, z: target.z, duration: dur, ease: "power2.inOut", onUpdate: function () { c.lookAt(ctl.target); } }, 0);
    stage._fly = tl;
  };
  K.snap = function (stage, pos, target) {
    stage.camera.position.copy(pos);
    if (stage.controls) { stage.controls.target.copy(target); stage.controls.update(); } else stage.camera.lookAt(target);
  };
  K.ray = function (stage, ev) {
    var rect = stage.canvas.getBoundingClientRect();
    var v = new T.Vector2(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
    var rc = new T.Raycaster(); rc.setFromCamera(v, stage.camera);
    return rc;
  };
  K.toScreen = function (stage, vec3) {
    var v = vec3.clone().project(stage.camera);
    var w = stage.canvas.clientWidth, h = stage.canvas.clientHeight;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, vis: v.z > -1 && v.z < 1 };
  };
  K.v3 = function (x, y, z) { return new T.Vector3(x, y, z); };

  /* GLB 로더 어댑터 — 모델 파일이 있으면 불러오고, 없거나 file:// 이면 실패 콜백(앱은 절차 모델 유지) */
  K.tryGLB = function (url, onProgress, onLoad, onError) {
    if (location.protocol === "file:") { if (onError) onError(new Error("file:// 에서는 GLB를 불러올 수 없습니다.")); return; }
    if (!window.GLTFLoader) { if (onError) onError(new Error("GLTFLoader 없음")); return; }
    try {
      new window.GLTFLoader().load(url, function (g) { if (onLoad) onLoad(g); }, function (x) { if (onProgress) onProgress(x.loaded / (x.total || 1)); }, function (e) { if (onError) onError(e); });
    } catch (e) { if (onError) onError(e); }
  };
})();
