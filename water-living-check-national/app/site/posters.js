/* Water Living Check — posters.js
   메인 서비스 카드용 3D 오브젝트 이미지(Three.js로 1회 렌더). 실행 중 WebGL 컨텍스트를 추가로 점유하지 않도록
   오프스크린 렌더 → dataURL 이미지로 사용하고, 호버 시 CSS로 부드럽게 움직인다. */
(function () {
  "use strict";
  var T = window.THREE;
  var P = window.WLC_POSTERS = {};
  function std(color, o) {
    o = o || {};
    return new T.MeshStandardMaterial({ color: color, roughness: o.r === undefined ? 0.5 : o.r, metalness: o.m === undefined ? 0 : o.m, transparent: !!o.t, opacity: o.o === undefined ? 1 : o.o, envMapIntensity: o.e === undefined ? 0.4 : o.e, side: o.side === undefined ? T.FrontSide : o.side, depthWrite: o.dw === undefined ? true : o.dw });
  }
  function render(w, h, bg, build) {
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var r = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: false, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(w, h, false);
    r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    var scene = new T.Scene(); scene.background = new T.Color(bg);
    try { var pm = new T.PMREMGenerator(r); scene.environment = pm.fromScene(new window.RoomEnvironment(), 0.04).texture; if (pm.dispose) pm.dispose(); } catch (e) {}
    var cam = new T.PerspectiveCamera(34, w / h, 0.05, 100);
    var ctx = { scene: scene, tick: null, step: function (n, dt) { for (var i = 0; i < n; i++) if (ctx.tick) ctx.tick(dt || 0.033, i * (dt || 0.033)); } };
    build(ctx, cam);
    scene.updateMatrixWorld(true);
    if (ctx.tick) ctx.tick(0.016, 0);
    r.render(scene, cam);
    var url = c.toDataURL("image/jpeg", 0.86);
    scene.traverse(function (o) {
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
      var ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      ms.forEach(function (m) { if (m && m.dispose) m.dispose(); });
    });
    if (scene.environment && scene.environment.dispose) scene.environment.dispose();
    r.dispose(); try { r.forceContextLoss(); } catch (e) {}
    return url;
  }
  function box(w, h, d, m, x, y, z, s) { var me = new T.Mesh(new T.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; s.add(me); return me; }
  function cyl(rt, rb, h, m, x, y, z, s, seg) { var me = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 28), m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; s.add(me); return me; }
  function tube(a, b, r, m, s, seg) {
    var va = new T.Vector3(a[0], a[1], a[2]), vb = new T.Vector3(b[0], b[1], b[2]), dir = new T.Vector3().subVectors(vb, va);
    var me = new T.Mesh(new T.CylinderGeometry(r, r, dir.length(), seg || 16), m); me.position.copy(va).addScaledVector(dir, 0.5);
    me.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize()); me.castShadow = true; s.add(me); return me;
  }
  function lights(scene, warm) {
    scene.add(new T.HemisphereLight(0xffffff, warm || 0xd9e6f2, 0.55));
    var d = new T.DirectionalLight(0xfff6ea, 1.0); d.position.set(-2.4, 3.4, 3.0); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); d.shadow.bias = -0.0006; d.shadow.camera.left = -3; d.shadow.camera.right = 3; d.shadow.camera.top = 3.4; d.shadow.camera.bottom = -1; scene.add(d);
    var f = new T.DirectionalLight(0xe6f3ff, 0.35); f.position.set(2.6, 2.2, 2.4); scene.add(f);
  }
  var CHROME = null, GLASS = null;
  function chrome() { return CHROME || (CHROME = std(0xdbe3ec, { r: 0.14, m: 1, e: 0.9 })); }
  function glassMat() { return GLASS || (GLASS = new T.MeshPhysicalMaterial({ color: 0xe6f4fb, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.9 })); }

  /* 01 물이 잘 나올까요? — 크롬 레인샤워기 + 물줄기 */
  P.shower = function () {
    return render(880, 560, 0xe9f3fc, function (ctx, cam) {
      var s = ctx.scene; lights(s, 0xd8c9b6);
      var wall = new T.Mesh(new T.PlaneGeometry(5, 3.4), new T.MeshStandardMaterial({ color: 0xd7e7f6, roughness: 0.85 })); wall.position.set(0, 1.6, -0.85); wall.receiveShadow = true; s.add(wall);
      cyl(0.035, 0.035, 0.9, chrome(), 0, 2.55, -0.65, s, 20);
      tube([0, 2.14, -0.65], [0, 2.0, -0.05], 0.035, chrome(), s, 20);
      cyl(0.04, 0.04, 0.08, chrome(), 0, 1.95, -0.05, s, 20);
      var head = cyl(0.26, 0.25, 0.055, chrome(), 0, 1.88, -0.05, s, 48); head.castShadow = true;
      var face = new T.Mesh(new T.CircleGeometry(0.235, 48), new T.MeshStandardMaterial({ map: window.WLC_MATS.perfTexture(), metalness: 0.9, roughness: 0.3 })); face.rotation.x = Math.PI / 2; face.position.set(0, 1.85, -0.05); s.add(face);
      var w = window.WLC_WATERP.createShowerRain({ x: 0, y: 1.84, z: -0.05, radius: 0.22, floorY: 0.25, quality: "high" }); s.add(w.group); w.setFlow(11);
      ctx.tick = function (dt, t) { w.update(dt, t + 2, 1); };
      cam.position.set(0.35, 1.45, 2.55); cam.lookAt(0.05, 1.55, 0);
    });
  };

  /* 02 지금 집보다 좋을까요? — 동일한 투명 물컵 두 개(수위 차이) */
  P.compare = function () {
    return render(880, 560, 0xe3f5f0, function (ctx, cam) {
      var s = ctx.scene; lights(s, 0xd6ebe6);
      var fl = new T.Mesh(new T.PlaneGeometry(8, 5), std(0xd4efe8, { r: 0.6, e: 0.3 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl);
      [[-0.34, 0.42], [0.34, 0.86]].forEach(function (it, i) {
        var x = it[0], h = 0.62, fr = it[1];
        var cup = new T.Mesh(new T.CylinderGeometry(0.27, 0.255, h, 44, 1, true), glassMat()); cup.position.set(x, h / 2, 0); s.add(cup);
        var bot = new T.Mesh(new T.CylinderGeometry(0.255, 0.255, 0.02, 44), new T.MeshPhysicalMaterial({ color: 0xdceef8, roughness: 0.05, transparent: true, opacity: 0.5 })); bot.position.set(x, 0.01, 0); s.add(bot);
        var rim = new T.Mesh(new T.TorusGeometry(0.272, 0.012, 10, 44), new T.MeshPhysicalMaterial({ color: 0xeaf6fc, roughness: 0.05, transparent: true, opacity: 0.85 })); rim.rotation.x = Math.PI / 2; rim.position.set(x, h, 0); s.add(rim);
        var wh = h * fr * 0.86;
        var wm = new T.Mesh(new T.CylinderGeometry(0.25, 0.248, wh, 40), new T.MeshStandardMaterial({ color: i ? 0x2f9fe6 : 0x45b9c4, transparent: true, opacity: 0.82, roughness: 0.05, emissive: 0x0b4e73, emissiveIntensity: 0.2, envMapIntensity: 0.6 })); wm.position.set(x, 0.02 + wh / 2, 0); s.add(wm);
        var top = new T.Mesh(new T.CircleGeometry(0.25, 40), std(i ? 0x8fd8f5 : 0x8de0dc, { r: 0.05, t: true, o: 0.85, e: 0.8 })); top.rotation.x = -Math.PI / 2; top.position.set(x, 0.02 + wh + 0.002, 0); s.add(top);
      });
      cam.position.set(0, 0.82, 2.75); cam.lookAt(0, 0.34, 0);
    });
  };

  /* 03 물이 깨끗할까요? — 수도꼭지와 유리컵 */
  P.quality = function () {
    return render(880, 560, 0xeaf4fe, function (ctx, cam) {
      var s = ctx.scene; lights(s, 0xd9e6f2);
      var fl = new T.Mesh(new T.PlaneGeometry(8, 5), std(0xdbe9f6, { r: 0.5, e: 0.3 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl);
      cyl(0.16, 0.18, 0.06, chrome(), -0.35, 0.03, -0.35, s, 30);
      cyl(0.042, 0.042, 0.6, chrome(), -0.35, 0.36, -0.35, s, 22);
      tube([-0.35, 0.66, -0.35], [-0.08, 0.8, -0.35], 0.04, chrome(), s, 20); tube([-0.08, 0.8, -0.35], [0.2, 0.72, -0.35], 0.04, chrome(), s, 20); tube([0.2, 0.72, -0.35], [0.2, 0.62, -0.35], 0.038, chrome(), s, 20);
      var cup = new T.Mesh(new T.CylinderGeometry(0.2, 0.155, 0.44, 40, 1, true), glassMat()); cup.position.set(0.2, 0.22, -0.35); s.add(cup);
      var wm = new T.Mesh(new T.CylinderGeometry(0.175, 0.16, 0.26, 36), new T.MeshStandardMaterial({ color: 0x35d6ff, transparent: true, opacity: 0.55, roughness: 0.04, envMapIntensity: 0.5 })); wm.position.set(0.2, 0.14, -0.35); s.add(wm);
      var w = window.WLC_WATERP.createShowerRain({ x: 0.2, y: 0.6, z: -0.35, radius: 0.028, floorY: 0.27, quality: "low" }); s.add(w.group); w.setFlow(8);
      ctx.tick = function (dt, t) { w.update(dt, t + 1.5, 1); };
      cam.position.set(0.45, 0.62, 2.25); cam.lookAt(0.1, 0.36, -0.3);
    });
  };

  /* 04 직접 확인하고 싶어요 — 스마트폰·물병·타이머 */
  P.measure = function () {
    return render(880, 560, 0xf1f6fb, function (ctx, cam) {
      var s = ctx.scene; lights(s, 0xd9e6f2);
      var fl = new T.Mesh(new T.PlaneGeometry(8, 5), std(0xe2ecf6, { r: 0.6, e: 0.3 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl);
      var phone = box(0.62, 1.12, 0.07, std(0x102b46, { r: 0.3, m: 0.3, e: 0.5 }), -0.55, 0.58, -0.15, s); phone.rotation.y = 0.3; phone.rotation.x = -0.12;
      var scr = box(0.54, 0.98, 0.01, std(0xeaf6ff, { r: 0.3 }), -0.532, 0.59, -0.108, s, false); scr.rotation.copy(phone.rotation);
      var pill = box(0.46, 0.5, 0.012, std(0x087ff5, { r: 0.3, em: 0x087ff5, ei: 0.3 }), -0.52, 0.66, -0.1, s, false); pill.rotation.copy(phone.rotation);
      var cap = 0.66, cup = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, cap, 40, 1, true), glassMat()); cup.position.set(0.25, cap / 2, 0.15); s.add(cup);
      var wh = cap * 0.52; var wm = new T.Mesh(new T.CylinderGeometry(0.185, 0.185, wh, 36), new T.MeshStandardMaterial({ color: 0x35d6ff, transparent: true, opacity: 0.82, roughness: 0.05, envMapIntensity: 0.5 })); wm.position.set(0.25, wh / 2 + 0.01, 0.15); s.add(wm);
      var rim = new T.Mesh(new T.TorusGeometry(0.202, 0.012, 10, 40), chrome()); rim.rotation.x = Math.PI / 2; rim.position.set(0.25, cap, 0.15); s.add(rim);
      var ring = new T.Mesh(new T.TorusGeometry(0.2, 0.035, 14, 48), std(0x13b8b0, { r: 0.25, m: 0.4, e: 0.7, em: 0x0a6b66, ei: 0.3 })); ring.position.set(0.74, 0.52, -0.08); ring.rotation.y = -0.3; s.add(ring);
      box(0.04, 0.16, 0.03, std(0x13b8b0, { r: 0.3 }), 0.74, 0.74, -0.08, s, false);
      cam.position.set(0.1, 0.82, 2.35); cam.lookAt(0.02, 0.46, 0);
    });
  };

  /* 05 배관 관리는 잘 되고 있을까요? — 배관 단면·저수조·펌프 */
  P.facility = function () {
    return render(880, 560, 0xedf4fc, function (ctx, cam) {
      var s = ctx.scene; lights(s, 0xd9e6f2);
      var fl = new T.Mesh(new T.PlaneGeometry(8, 5), std(0xdbe8f4, { r: 0.7, e: 0.3 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl);
      // 배관 절개
      var outer = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 1.7, 40, 1, true), glassMat()); outer.rotation.z = Math.PI / 2; outer.position.set(-0.25, 0.48, 0.35); s.add(outer);
      var core = new T.Mesh(new T.CylinderGeometry(0.115, 0.115, 1.66, 32), new T.MeshStandardMaterial({ color: 0x35d6ff, transparent: true, opacity: 0.75, roughness: 0.05, emissive: 0x0b5c86, emissiveIntensity: 0.3, envMapIntensity: 0.5 })); core.rotation.z = Math.PI / 2; core.position.set(-0.25, 0.48, 0.35); s.add(core);
      [-0.78, 0.78].forEach(function (x) { var r = new T.Mesh(new T.TorusGeometry(0.175, 0.022, 12, 40), chrome()); r.rotation.y = Math.PI / 2; r.position.set(x - 0.25, 0.48, 0.35); s.add(r); });
      // 저수조
      box(0.82, 0.62, 0.62, new T.MeshPhysicalMaterial({ color: 0xd7eefc, transparent: true, opacity: 0.25, roughness: 0.05, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.7 }), 0.95, 0.32, -0.35, s, false);
      box(0.74, 0.42, 0.54, new T.MeshStandardMaterial({ color: 0x35d6ff, transparent: true, opacity: 0.55, roughness: 0.05, envMapIntensity: 0.5 }), 0.95, 0.23, -0.35, s, false);
      box(0.86, 0.06, 0.66, std(0xd5e0ec, { r: 0.5 }), 0.95, 0.66, -0.35, s);
      // 펌프
      var pm = cyl(0.18, 0.18, 0.5, std(0x102b46, { r: 0.45 }), -0.72, 0.3, -0.42, s, 28); pm.rotation.z = Math.PI / 2;
      var pv = cyl(0.25, 0.25, 0.16, std(0x087ff5, { r: 0.3, m: 0.35, em: 0x087ff5, ei: 0.4 }), -0.4, 0.3, -0.42, s, 32); pv.rotation.x = Math.PI / 2;
      cam.position.set(0.35, 0.95, 2.65); cam.lookAt(0.15, 0.38, -0.05);
    });
  };

  P.build = function (done) {
    var keys = ["shower", "compare", "quality", "measure", "facility"], i = 0;
    function next() {
      if (i >= keys.length) { if (done) done(P); return; }
      var k = keys[i++];
      try { P[k] = P[k](); } catch (e) { P[k] = null; }
      setTimeout(next, 30);
    }
    next();
  };
})();
