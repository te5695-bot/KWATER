/* Water Living Check 3D — bathroomScene.js
   욕실(대형 포세린 타일·크롬 레인샤워기·유리 파티션·거울·세면대·배수구·간접조명) 3D 모델을 Three.js 기하·PBR 재질로 만든다.
   Blender GLB(bathroom.glb/shower.glb)가 있으면 main.js가 GLB를 우선 배치하고, 없을 때 이 절차적 모델을 사용한다.
   물줄기는 waterParticles.js(GLSL ShaderMaterial + BufferGeometry) 가 담당하며 setFlow(L/min)로 실시간 제어한다. */
(function () {
  "use strict";
  var T = window.THREE;

  function build(opts) {
    opts = opts || {};
    var M = window.WLC_MATS.mats();
    var q = opts.quality === "low" ? "low" : "high";
    var W = 3.0, H = 2.6, D = 2.4, zb = -D / 2;
    var g = new T.Group();
    var shadow = opts.shadows !== false;

    function box(w, h, d, mat, x, y, z, cast, recv) {
      var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); m.castShadow = !!cast; m.receiveShadow = recv !== false; g.add(m); return m;
    }
    function cyl(rt, rb, h, mat, x, y, z, seg, cast) {
      var m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 24), mat);
      m.position.set(x, y, z); m.castShadow = !!cast; m.receiveShadow = true; g.add(m); return m;
    }

    // 바닥 · 벽 · 천장 (타일)
    var floor = new T.Mesh(new T.PlaneGeometry(W, D), M.tileFloor);
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 0); floor.receiveShadow = true; g.add(floor);
    var back = new T.Mesh(new T.PlaneGeometry(W, H), M.tileWall);
    back.position.set(0, H / 2, zb); back.receiveShadow = true; g.add(back);
    var left = new T.Mesh(new T.PlaneGeometry(D, H), M.tileWall);
    left.rotation.y = Math.PI / 2; left.position.set(-W / 2, H / 2, 0); left.receiveShadow = true; g.add(left);
    var right = new T.Mesh(new T.PlaneGeometry(D, H), M.tileWall);
    right.rotation.y = -Math.PI / 2; right.position.set(W / 2, H / 2, 0); right.receiveShadow = true; g.add(right);
    var ceil = new T.Mesh(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({ color: 0xf7fafc, roughness: 0.95 }));
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 0); g.add(ceil);
    // 천장 간접조명(선형 LED)
    box(1.7, 0.025, 0.09, M.led, 0.25, H - 0.016, -0.35);
    box(0.06, 0.02, 1.2, M.led, -0.05, H - 0.016, -0.2);

    // 유리 파티션(샤워부스) + 크롬 상단바/하단 채널
    var gx = -0.05, gz0 = zb, gz1 = 0.28, glen = gz1 - gz0, gcz = (gz0 + gz1) / 2, gh = 2.02;
    var glass = box(0.014, gh, glen, M.glass, gx, gh / 2 + 0.02, gcz, false, false);
    glass.renderOrder = 2;
    box(0.03, 0.03, glen, M.chrome, gx, gh + 0.035, gcz, true, false);
    box(0.038, 0.016, glen, M.chrome, gx, 0.012, gcz, false, true);
    box(0.03, gh, 0.03, M.chrome, gx, gh / 2 + 0.02, gz1, true, false);

    // 벽면 니치(선반) + 용기
    box(0.78, 0.5, 0.02, M.navy, -0.58, 1.32, zb + 0.012, false, false);
    box(0.8, 0.035, 0.16, M.stone, -0.58, 1.1, zb + 0.09, true);
    var b1 = cyl(0.035, 0.03, 0.17, M.navy, -0.8, 1.2, zb + 0.1, 16, true);
    var b2 = cyl(0.03, 0.026, 0.15, M.white, -0.62, 1.19, zb + 0.1, 16, true);
    var b3 = cyl(0.028, 0.028, 0.12, M.cold, -0.44, 1.18, zb + 0.1, 16, true);
    void b1; void b2; void b3;

    // 레인샤워기(천장 암 + 디스크 헤드 + 분사판)
    var hx = -0.55, hz = -0.55, headY = 2.17;
    cyl(0.018, 0.018, 0.4, M.chrome, hx, H - 0.2, hz, 16, true);
    cyl(0.06, 0.07, 0.035, M.chrome, hx, H - 0.03, hz, 24, true);
    cyl(0.17, 0.165, 0.025, M.chrome, hx, headY, hz, 40, true);
    var face = new T.Mesh(new T.CircleGeometry(0.155, 40), new T.MeshStandardMaterial({ map: window.WLC_MATS.perfTexture(), metalness: 0.9, roughness: 0.3 }));
    face.rotation.x = Math.PI / 2; face.position.set(hx, headY - 0.0135, hz); g.add(face);

    // 벽면 온수/냉수 조절 밸브 + 레버
    var mx = -0.62, my = 1.02, mz = zb + 0.055;
    box(0.3, 0.13, 0.06, M.chrome, mx, my, mz, true);
    var kHot = cyl(0.042, 0.042, 0.045, M.chrome, mx - 0.085, my, mz + 0.045, 24, true); kHot.rotation.x = Math.PI / 2;
    var kCold = cyl(0.042, 0.042, 0.045, M.chrome, mx + 0.085, my, mz + 0.045, 24, true); kCold.rotation.x = Math.PI / 2;
    var rHot = new T.Mesh(new T.TorusGeometry(0.044, 0.006, 8, 28), M.hot); rHot.position.copy(kHot.position); rHot.position.z += 0.024; g.add(rHot);
    var rCold = new T.Mesh(new T.TorusGeometry(0.044, 0.006, 8, 28), M.cold); rCold.position.copy(kCold.position); rCold.position.z += 0.024; g.add(rCold);
    var lever = box(0.02, 0.2, 0.03, M.chrome, mx, my + 0.02, mz + 0.06, true);
    lever.rotation.z = -0.5; lever.position.y += 0.06;

    // 슬라이드 바 + 핸드샤워 + 호스(스테인리스)
    var sx = -1.18;
    cyl(0.012, 0.012, 0.85, M.chrome, sx, 1.42, zb + 0.07, 14, true);
    box(0.09, 0.05, 0.05, M.chrome, sx, 1.72, zb + 0.06, true);
    box(0.09, 0.05, 0.05, M.chrome, sx, 1.1, zb + 0.06, true);
    var hand = new T.Group();
    var hBody = new T.Mesh(new T.CylinderGeometry(0.019, 0.026, 0.2, 20), M.chrome); hand.add(hBody);
    var hHead = new T.Mesh(new T.CylinderGeometry(0.06, 0.065, 0.03, 28), M.chrome); hHead.position.y = 0.115; hand.add(hHead);
    hand.position.set(sx, 1.56, zb + 0.12); hand.rotation.x = 0.28; hand.rotation.z = -0.08;
    hand.traverse(function (o) { if (o.isMesh) o.castShadow = true; }); g.add(hand);
    var hosePts = [
      new T.Vector3(mx + 0.12, my - 0.05, mz + 0.03), new T.Vector3(mx + 0.22, 0.7, zb + 0.2),
      new T.Vector3(mx + 0.05, 0.5, zb + 0.26), new T.Vector3(sx + 0.22, 0.56, zb + 0.22),
      new T.Vector3(sx + 0.06, 0.94, zb + 0.16), new T.Vector3(sx, 1.44, zb + 0.14)
    ];
    var hose = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(hosePts), 48, 0.012, 8, false), M.chrome);
    hose.castShadow = true; g.add(hose);

    // 세면대 · 수납장 · 거울(LED 프레임)
    box(1.04, 0.07, 0.5, M.white, 0.78, 0.87, zb + 0.26, true);
    box(0.98, 0.5, 0.44, M.navy, 0.78, 0.58, zb + 0.24, true);
    var basin = cyl(0.19, 0.16, 0.11, M.white, 0.78, 0.95, zb + 0.27, 32, true);
    var basinIn = new T.Mesh(new T.CircleGeometry(0.16, 32), new T.MeshStandardMaterial({ color: 0xcfd8e2, roughness: 0.2 }));
    basinIn.rotation.x = -Math.PI / 2; basinIn.position.set(0.78, 1.006, zb + 0.27); g.add(basinIn);
    void basin;
    cyl(0.014, 0.014, 0.2, M.chrome, 0.78, 1.05, zb + 0.1, 16, true);
    box(0.028, 0.028, 0.16, M.chrome, 0.78, 1.15, zb + 0.17, true);
    var mirror = new T.Mesh(new T.PlaneGeometry(0.98, 1.15), M.mirror);
    mirror.position.set(0.78, 1.68, zb + 0.012); g.add(mirror);
    box(1.02, 0.025, 0.03, M.led, 0.78, 2.27, zb + 0.02);
    box(1.02, 0.025, 0.03, M.led, 0.78, 1.095, zb + 0.02);
    box(0.025, 1.17, 0.03, M.led, 0.27, 1.68, zb + 0.02);
    box(0.025, 1.17, 0.03, M.led, 1.29, 1.68, zb + 0.02);

    // 바닥 배수구 + 물에 젖은 바닥(반사 표현)
    var drain = cyl(0.075, 0.075, 0.008, new T.MeshStandardMaterial({ color: 0x3b4654, metalness: 0.8, roughness: 0.4 }), hx, 0.006, hz, 28);
    void drain;
    var wet = new T.Mesh(new T.CircleGeometry(0.62, 48), new T.MeshStandardMaterial({ color: 0xbcd3e2, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.3, envMapIntensity: 1.5 }));
    wet.rotation.x = -Math.PI / 2; wet.position.set(hx, 0.004, hz); g.add(wet);

    // 조명(부드러운 환경광 + 스폿 + 천장 포인트)
    var hemi = new T.HemisphereLight(0xffffff, 0x93a1b3, 0.28); g.add(hemi);
    var spot = new T.SpotLight(0xffffff, 0.8, 9, 0.62, 0.65, 1.6);
    spot.position.set(0.15, 2.52, 0.35); spot.target.position.set(hx, 0.9, hz); g.add(spot); g.add(spot.target);
    if (shadow) {
      spot.castShadow = true; spot.shadow.mapSize.set(q === "low" ? 512 : 1024, q === "low" ? 512 : 1024);
      spot.shadow.bias = -0.0008; spot.shadow.camera.near = 0.4; spot.shadow.camera.far = 7;
    }
    var warm = new T.PointLight(0xfff1dd, 0.22, 6.5, 1.5); warm.position.set(0.3, H - 0.35, -0.3); g.add(warm);
    var fill = new T.DirectionalLight(0xe9f3ff, 0.25); fill.position.set(2.0, 2.6, 3.4); g.add(fill);

    // 물줄기(레인샤워) — 유량은 main.js가 setFlow로 제어
    var water = window.WLC_WATERP.createShowerRain({ x: hx, y: headY - 0.045, z: hz, radius: 0.15, floorY: 0.012, quality: q });
    g.add(water.group);

    function dispose() {
      g.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach(function (m) { m.dispose(); });
          else o.material.dispose();
        }
      });
    }
    return {
      group: g, water: water, lights: { hemi: hemi, spot: spot, warm: warm, fill: fill },
      lever: lever, wallMat: M.tileWall, glassMat: M.glass,
      head: new T.Vector3(hx, headY, hz),
      setFlow: function (lpm) { water.setFlow(lpm); },
      setTimeScale: function (ts) { water._ts = ts; },
      update: function (dt, time, ts) { water.update(dt, time, ts === undefined ? (water._ts === undefined ? 1 : water._ts) : ts); },
      dispose: dispose
    };
  }
  window.WLC_BATH = { build: build };
})();
