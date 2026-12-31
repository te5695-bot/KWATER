/* Water Living Check 3D — waterParticles.js
   GLSL ShaderMaterial + BufferGeometry 기반 물 입자(샤워기 물줄기·바닥 튀김·물보라·배관 흐름).
   - 분사구별 물줄기: 각 입자는 중력 포물선을 따라 해석적으로 이동(y = y0 − v0·t − ½g t²) → 연속성 유지
   - 유량이 바뀌면 분사 속도·퍼짐·입자 수가 바뀌고, 유량 0이면 새 분사 없이 '잔수'만 낙하 후 사라짐
   - 좌표/속도/크기 단위는 m·s (장면 스케일 기준) */
(function () {
  "use strict";
  var T = window.THREE;
  var G = 9.81;

  var WATER_VERT = [
    "attribute float aSize;",
    "attribute float aAlpha;",
    "uniform float uPx;",
    "uniform float uMin;",
    "uniform float uMax;",
    "varying float vAlpha;",
    "void main() {",
    "  vAlpha = aAlpha;",
    "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
    "  float ps = aSize * (uPx / max(0.001, -mv.z)) * (0.6 + 0.4 * clamp(3.0 / max(0.6, -mv.z), 0.0, 1.6));",
    "  gl_PointSize = clamp(ps, uMin, uMax);",
    "  gl_Position = projectionMatrix * mv;",
    "}"
  ].join("\n");
  var WATER_FRAG = [
    "uniform vec3 uColor;",
    "uniform vec3 uHighlight;",
    "varying float vAlpha;",
    "void main() {",
    "  vec2 c = gl_PointCoord - vec2(0.5);",
    "  float d = length(c);",
    "  if (d > 0.5) discard;",
    "  float core = smoothstep(0.5, 0.10, d);",
    "  float hi = smoothstep(0.22, 0.0, length(c - vec2(-0.12, -0.14)));",
    "  vec3 col = mix(uColor, uHighlight, hi * 0.85);",
    "  float a = core * vAlpha;",
    "  if (a < 0.01) discard;",
    "  gl_FragColor = vec4(col, a);",
    "}"
  ].join("\n");

  var SURF_VERT = [
    "uniform float uTime; uniform float uAmp; varying vec2 vUv; varying float vWave;",
    "void main() {",
    "  vUv = uv; vec3 p = position;",
    "  float w = sin(p.x * 18.0 + uTime * 3.0) * 0.5 + sin(p.z * 15.0 - uTime * 2.3) * 0.5;",
    "  p.y += w * uAmp; vWave = w;",
    "  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);",
    "}"
  ].join("\n");
  var SURF_FRAG = [
    "uniform vec3 uColor; uniform vec3 uColor2; uniform float uOpacity; varying vec2 vUv; varying float vWave;",
    "void main() {",
    "  vec3 col = mix(uColor2, uColor, 0.5 + 0.5 * vWave);",
    "  float fres = pow(1.0 - abs(vWave) * 0.5, 2.0);",
    "  gl_FragColor = vec4(col + fres * 0.08, uOpacity);",
    "}"
  ].join("\n");

  function pointsMat(color, highlight) {
    return new T.ShaderMaterial({
      uniforms: { uColor: { value: new T.Color(color || 0x35d6ff) }, uHighlight: { value: new T.Color(highlight || 0xffffff) }, uPx: { value: 9.0 }, uMin: { value: 1.2 }, uMax: { value: 22.0 } },
      vertexShader: WATER_VERT, fragmentShader: WATER_FRAG,
      transparent: true, depthWrite: false, blending: T.NormalBlending
    });
  }
  function makePoints(count, color) {
    var geo = new T.BufferGeometry();
    var pos = new Float32Array(count * 3), size = new Float32Array(count), alpha = new Float32Array(count);
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    geo.setAttribute("aSize", new T.BufferAttribute(size, 1));
    geo.setAttribute("aAlpha", new T.BufferAttribute(alpha, 1));
    var pts = new T.Points(geo, pointsMat(color));
    pts.frustumCulled = false;
    return { pts: pts, geo: geo, pos: pos, size: size, alpha: alpha, count: count };
  }

  /* 레인 샤워기 물줄기 + 바닥 튀김 + 물보라
     opts: {x,y,z: 분사구 중심, radius: 헤드 반지름, floorY, quality: 'high'|'low'} */
  function createShowerRain(opts) {
    var cx = opts.x || 0, cy = opts.y || 2.1, cz = opts.z || 0;
    var R = opts.radius || 0.15, floorY = opts.floorY === undefined ? 0 : opts.floorY;
    var q = opts.quality === "low" ? 0.55 : 1;
    // 분사구: 원판 위 격자(9x9 중 원 안) — 실제 물리적 분사구 수가 아닌 시각화용 분사점
    var nozzles = [], gs = 9, i, j;
    for (i = 0; i < gs; i++) for (j = 0; j < gs; j++) {
      var ux = (i / (gs - 1) - 0.5) * 2 * R * 0.92, uz = (j / (gs - 1) - 0.5) * 2 * R * 0.92;
      if (Math.sqrt(ux * ux + uz * uz) <= R * 0.95) nozzles.push({ x: ux, z: uz });
    }
    var PER = Math.max(3, Math.round(6 * q));
    var NS = nozzles.length, N = NS * PER;
    var rain = makePoints(N, 0x35d6ff);
    var phase = new Float32Array(N), nz = new Uint16Array(N), live = new Uint8Array(N), speedJit = new Float32Array(N), spreadJit = new Float32Array(N);
    for (i = 0; i < N; i++) {
      nz[i] = Math.floor(i / PER);
      phase[i] = Math.random();
      speedJit[i] = 0.92 + Math.random() * 0.16;
      spreadJit[i] = 0.75 + Math.random() * 0.5;
      live[i] = 0;
    }
    rain.pts.renderOrder = 6;

    // 바닥 튀김 풀
    var SPL = Math.round(420 * q), splash = makePoints(SPL, 0x8fe8ff);
    var sp = { x: new Float32Array(SPL), y: new Float32Array(SPL), z: new Float32Array(SPL), vx: new Float32Array(SPL), vy: new Float32Array(SPL), vz: new Float32Array(SPL), life: new Float32Array(SPL), max: new Float32Array(SPL) };
    var spHead = 0;
    for (i = 0; i < SPL; i++) { sp.life[i] = 0; sp.max[i] = 1; splash.pos[i * 3 + 1] = -999; splash.alpha[i] = 0; }
    splash.pts.renderOrder = 5;

    // 물보라(미세 입자)
    var MIST = Math.round(140 * q), mist = makePoints(MIST, 0xbfefff);
    var mz = { bx: new Float32Array(MIST), by: new Float32Array(MIST), bz: new Float32Array(MIST), ph: new Float32Array(MIST), sp: new Float32Array(MIST) };
    for (i = 0; i < MIST; i++) {
      var a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * R * 1.5;
      mz.bx[i] = cx + Math.cos(a) * r; mz.bz[i] = cz + Math.sin(a) * r;
      mz.by[i] = floorY + Math.random() * (cy - floorY); mz.ph[i] = Math.random() * 6.28; mz.sp[i] = 0.3 + Math.random() * 0.5;
      mist.size[i] = 0.9 + Math.random() * 1.1; mist.alpha[i] = 0;
    }
    mist.pts.renderOrder = 4;

    var group = new T.Group();
    group.add(rain.pts); group.add(splash.pts); group.add(mist.pts);

    var flow = 0, emit = 0, residual = false;

    function spawnSplash(x, y, z, v0, fx) {
      var k = spHead; spHead = (spHead + 1) % SPL;
      var ang = Math.random() * Math.PI * 2, rad = (0.15 + Math.random() * 0.55) * (0.4 + fx);
      sp.x[k] = x; sp.y[k] = y + 0.004; sp.z[k] = z;
      sp.vx[k] = Math.cos(ang) * rad; sp.vz[k] = Math.sin(ang) * rad;
      sp.vy[k] = (0.25 + Math.random() * 0.75) * (0.35 + fx) * Math.min(1.6, v0 / 1.6 + 0.4);
      sp.max[k] = 0.35 + Math.random() * 0.45; sp.life[k] = sp.max[k];
      splash.size[k] = (1.1 + Math.random() * 1.6) * 0.9;
    }

    function setFlow(lpm) {
      flow = Math.max(0, lpm || 0);
      emit = flow > 0.05 ? 1 : 0;
      if (flow > 0.05) residual = true;
    }
    function reset() { for (var k = 0; k < N; k++) live[k] = 0; for (k = 0; k < SPL; k++) { sp.life[k] = 0; splash.pos[k * 3 + 1] = -999; splash.alpha[k] = 0; } flow = 0; emit = 0; residual = false; }

    /* update(dt, time, timeScale) — flowFactor: 12 L/min ≈ 1.0 (기준) */
    function update(dt, time, timeScale) {
      var ts = timeScale === undefined ? 1 : timeScale;
      var d = dt * ts;
      var fx = Math.min(1.6, flow / 12);                 // 유량 계수(12 L/min = 1.0)
      var v0 = 0.75 + 1.15 * fx;                          // 분사 속도(m/s) — 유량↑ → 빠르게
      var spread = 0.12 * fx;                             // 퍼짐(분사 각도) — 유량↑ → 넓게
      var drop = cy - floorY;
      var Tf = (-v0 + Math.sqrt(v0 * v0 + 2 * G * drop)) / G; // 바닥까지 비행시간
      var sizeBase = 2.6 + 2.8 * Math.min(1.3, fx);
      var a0 = (0.55 + 0.4 * Math.min(1, fx));

      for (var k = 0; k < N; k++) {
        if (!emit) { if (!live[k]) { rain.alpha[k] = 0; rain.pos[k * 3 + 1] = -999; continue; } }
        if (!live[k] && emit) { live[k] = 1; phase[k] = Math.random(); }
        var p = phase[k] + (d / Math.max(0.08, Tf)) * (0.25 + 0.75 * speedJit[k]) * (emit || !live[k] ? 1 : 0.75);
        if (p >= 1) {
          if (!emit) { live[k] = 0; rain.alpha[k] = 0; rain.pos[k * 3 + 1] = -999; continue; }
          // 바닥 도달 → 튀김 생성 후 분사구로 리셋
          var nk = nozzles[nz[k]];
          var tEnd = Tf;
          var hx = cx + nk.x + nk.x * spread * tEnd * spreadJit[k];
          var hz = cz + nk.z + nk.z * spread * tEnd * spreadJit[k];
          if (Math.random() < 0.55) spawnSplash(hx, floorY, hz, v0, fx);
          p -= 1;
        }
        phase[k] = p;
        var t = p * Tf;
        var n2 = nozzles[nz[k]];
        var px = cx + n2.x * (1 + spread * t * spreadJit[k]);
        var pz = cz + n2.z * (1 + spread * t * spreadJit[k]);
        var py = cy - 0.035 - v0 * speedJit[k] * t - 0.5 * G * t * t;
        if (py < floorY) { py = floorY; }
        rain.pos[k * 3] = px; rain.pos[k * 3 + 1] = py; rain.pos[k * 3 + 2] = pz;
        rain.size[k] = sizeBase * (0.7 + 0.6 * Math.min(1, t / Math.max(0.05, Tf) + 0.2)) * (0.85 + 0.3 * spreadJit[k]);
        var fade = emit ? 1 : Math.max(0, 1 - t / Math.max(0.05, Tf));
        rain.alpha[k] = a0 * fade * (0.75 + 0.25 * Math.sin(time * 18 + k));
      }
      rain.geo.attributes.position.needsUpdate = true;
      rain.geo.attributes.aSize.needsUpdate = true;
      rain.geo.attributes.aAlpha.needsUpdate = true;

      // 바닥 튀김 물리(중력 + 1회 튕김)
      for (var s = 0; s < SPL; s++) {
        if (sp.life[s] <= 0) { if (splash.pos[s * 3 + 1] !== -999) { splash.pos[s * 3 + 1] = -999; splash.alpha[s] = 0; } continue; }
        sp.life[s] -= d;
        sp.vy[s] -= G * d;
        sp.x[s] += sp.vx[s] * d; sp.y[s] += sp.vy[s] * d; sp.z[s] += sp.vz[s] * d;
        if (sp.y[s] < floorY) {
          sp.y[s] = floorY;
          if (sp.vy[s] < -0.6) { sp.vy[s] = -sp.vy[s] * 0.32; sp.vx[s] *= 0.55; sp.vz[s] *= 0.55; }
          else { sp.life[s] = 0; }
        }
        var lf = Math.max(0, sp.life[s] / sp.max[s]);
        splash.pos[s * 3] = sp.x[s]; splash.pos[s * 3 + 1] = sp.life[s] > 0 ? sp.y[s] : -999; splash.pos[s * 3 + 2] = sp.z[s];
        splash.size[s] = 1.3 + (1 - lf) * 1.6;
        splash.alpha[s] = lf * 0.75 * (emit ? 1 : 0.5);
      }
      splash.geo.attributes.position.needsUpdate = true;
      splash.geo.attributes.aSize.needsUpdate = true;
      splash.geo.attributes.aAlpha.needsUpdate = true;

      // 물보라
      for (var m = 0; m < MIST; m++) {
        var ph = time * mz.sp[m] + mz.ph[m];
        mist.pos[m * 3] = mz.bx[m] + Math.sin(ph) * 0.06;
        mist.pos[m * 3 + 1] = mz.by[m] + Math.sin(ph * 1.7) * 0.05;
        mist.pos[m * 3 + 2] = mz.bz[m] + Math.cos(ph * 1.3) * 0.06;
        mist.alpha[m] = (emit ? 0.10 + 0.16 * Math.min(1, fx) : 0) * (0.6 + 0.4 * Math.sin(ph * 2.3));
      }
      mist.geo.attributes.position.needsUpdate = true;
      mist.geo.attributes.aAlpha.needsUpdate = true;
      if (emit === 0 && !livesAny()) residual = false;
    }
    function livesAny() { for (var k = 0; k < N; k++) if (live[k]) return true; return false; }

    return { group: group, update: update, setFlow: setFlow, reset: reset, getFlow: function () { return flow; }, isEmitting: function () { return emit === 1; }, internal: { rain: rain, splash: splash, mist: mist } };
  }

  /* 배관 내부 흐름 입자: 원통 축(x)을 따라 이동. radius = 유효 반경(침전물 두께 반영) */
  function createPipeFlow(opts) {
    var len = opts.length || 2.4, rad = opts.radius || 0.06;
    var count = opts.count || 160;
    var pts = makePoints(count, 0x35d6ff);
    var ph = new Float32Array(count), ang = new Float32Array(count), rr = new Float32Array(count);
    for (var i = 0; i < count; i++) { ph[i] = Math.random(); ang[i] = Math.random() * Math.PI * 2; rr[i] = Math.sqrt(Math.random()) * 0.82; }
    pts.pts.renderOrder = 6;
    var speed = opts.speed || 0.6;
    function update(dt, time) {
      var x0 = -len / 2, x1 = len / 2;
      for (var k = 0; k < count; k++) {
        ph[k] = (ph[k] + dt * speed / len) % 1;
        var x = x0 + ph[k] * len;
        pts.pos[k * 3] = x;
        pts.pos[k * 3 + 1] = Math.cos(ang[k] + time * 0.6) * rad * rr[k];
        pts.pos[k * 3 + 2] = Math.sin(ang[k] + time * 0.6) * rad * rr[k];
        pts.size[k] = 2.0 + 1.6 * rr[k];
        pts.alpha[k] = (0.35 + 0.5 * rr[k]) * (0.75 + 0.25 * Math.sin(time * 14 + k));
      }
      pts.geo.attributes.position.needsUpdate = true;
      pts.geo.attributes.aAlpha.needsUpdate = true;
      pts.geo.attributes.aSize.needsUpdate = true;
    }
    return { pts: pts.pts, update: update, setSpeed: function (v) { speed = v; }, setRadius: function (r) { rad = r; }, count: count };
  }

  window.WLC_WATERP = {
    WATER_VERT: WATER_VERT, WATER_FRAG: WATER_FRAG, SURF_VERT: SURF_VERT, SURF_FRAG: SURF_FRAG,
    pointsMat: pointsMat, makePoints: makePoints, createShowerRain: createShowerRain, createPipeFlow: createPipeFlow
  };
})();
