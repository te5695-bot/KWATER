/* Water Living Check 3D — materials.js
   오프라인에서도 동작하도록 외부 이미지 없이 CanvasTexture(절차적 텍스처)와 PBR 재질을 만든다.
   (텍스처는 재질의 표면 무늬일 뿐, 3D 기하는 Three.js Geometry 로 만든다.) */
(function () {
  "use strict";
  var T = window.THREE;
  function cvs(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function toTex(c, rx, ry) {
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    t.anisotropy = 8;
    t.encoding = T.sRGBEncoding;
    return t;
  }
  /* 대형 포세린 타일: cols×rows 타일 + 줄눈 + 은은한 대리석 결 */
  function tileTexture(opts) {
    opts = opts || {};
    var cols = opts.cols || 2, rows = opts.rows || 2, base = opts.base || "#eceff3", grout = opts.grout || "#b9c1cc";
    var S = 512, c = cvs(S, S), g = c.getContext("2d");
    g.fillStyle = grout; g.fillRect(0, 0, S, S);
    var tw = S / cols, th = S / rows, pad = Math.max(2, S * 0.006);
    for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) {
      var x = i * tw + pad, y = j * th + pad, w = tw - pad * 2, h = th - pad * 2;
      var gr = g.createLinearGradient(x, y, x + w, y + h);
      gr.addColorStop(0, base); gr.addColorStop(0.5, opts.base2 || "#f6f8fa"); gr.addColorStop(1, base);
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      // 대리석 결(가는 곡선)
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.strokeStyle = "rgba(140,155,175," + (opts.vein || 0.12) + ")"; g.lineWidth = 1.2;
      for (var k = 0; k < 4; k++) {
        g.beginPath();
        var y0 = y + h * (0.15 + 0.22 * k + Math.random() * 0.05);
        g.moveTo(x, y0);
        g.bezierCurveTo(x + w * 0.3, y0 - 14 + Math.random() * 28, x + w * 0.6, y0 + 16 - Math.random() * 32, x + w, y0 - 6 + Math.random() * 12);
        g.stroke();
      }
      g.restore();
      // 광택 하이라이트
      g.strokeStyle = "rgba(255,255,255,0.55)"; g.lineWidth = 1.5; g.strokeRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6);
    }
    return toTex(c, opts.rx || 1, opts.ry || 1);
  }
  /* 샤워기 헤드 분사판(구멍 무늬) */
  function perfTexture() {
    var S = 256, c = cvs(S, S), g = c.getContext("2d");
    g.fillStyle = "#c9d3de"; g.fillRect(0, 0, S, S);
    for (var ring = 0; ring < 4; ring++) {
      var r = 26 + ring * 28, n = 6 + ring * 6;
      for (var i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2 + ring * 0.3;
        var x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r;
        g.fillStyle = "#2a3644"; g.beginPath(); g.arc(x, y, 3.4, 0, 6.283); g.fill();
        g.fillStyle = "rgba(53,214,255,0.55)"; g.beginPath(); g.arc(x, y, 1.4, 0, 6.283); g.fill();
      }
    }
    return toTex(c, 1, 1);
  }
  /* 계량 물통 눈금(리터) — 투명 래퍼에 붙이는 라벨 텍스처 */
  function graduations(capL) {
    var W = 512, H = 512, c = cvs(W, H), g = c.getContext("2d");
    g.clearRect(0, 0, W, H);
    g.fillStyle = "rgba(11,37,69,0.92)"; g.font = "bold 22px Malgun Gothic, sans-serif"; g.textAlign = "left";
    g.strokeStyle = "rgba(11,37,69,0.85)"; g.lineWidth = 3;
    var steps = capL <= 2 ? 4 : 10, i;
    for (i = 0; i <= steps; i++) {
      var v = capL * i / steps, y = H - (i / steps) * (H - 30) - 14;
      g.beginPath(); g.moveTo(W - 86, y); g.lineTo(W - 18, y); g.stroke();
      g.fillText((Math.round(v * 10) / 10) + "L", W - 80, y - 7 > 0 ? y - 7 : y + 20);
    }
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  }
  /* 보도블록/조경 바닥 */
  function groundTexture() {
    var S = 512, c = cvs(S, S), g = c.getContext("2d");
    g.fillStyle = "#c8d3df"; g.fillRect(0, 0, S, S);
    for (var y = 0; y < S; y += 32) for (var x = 0; x < S; x += 48) {
      var ox = ((y / 32) % 2) * 24;
      g.fillStyle = "rgba(" + (135 + Math.random() * 30 | 0) + "," + (150 + Math.random() * 25 | 0) + "," + (170 + Math.random() * 20 | 0) + ",0.4)";
      g.fillRect(x + ox + 1, y + 1, 45, 29);
    }
    g.strokeStyle = "rgba(100,116,135,0.5)"; g.lineWidth = 1.5;
    for (var yy = 0; yy <= S; yy += 32) { g.beginPath(); g.moveTo(0, yy); g.lineTo(S, yy); g.stroke(); }
    return toTex(c, 8, 8);
  }
  /* 아파트 외벽 콘크리트(미세 패널 줄눈) */
  function facadeTexture() {
    var S = 256, c = cvs(S, S), g = c.getContext("2d");
    g.fillStyle = "#dde4ec"; g.fillRect(0, 0, S, S);
    g.strokeStyle = "rgba(120,137,155,0.85)"; g.lineWidth = 3;
    for (var i = 0; i <= S; i += S / 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke(); }
    g.fillStyle = "rgba(255,255,255,0.25)"; g.fillRect(0, 0, S, S / 2);
    return toTex(c, 3, 6);
  }
  /* 물통(아크릴) 라벨용 리터 눈금 텍스처 처리 후 공통 재질 */
  function mats() {
    return {
      tileWall: new T.MeshStandardMaterial({ map: tileTexture({ cols: 2, rows: 2, base: "#cfdae6", base2: "#e6eef6", grout: "#93a3b6", vein: 0.16 }), roughness: 0.3, metalness: 0.0, envMapIntensity: 0.3 }),
      tileFloor: new T.MeshStandardMaterial({ map: tileTexture({ cols: 3, rows: 3, base: "#aebccd", base2: "#cfdae6", grout: "#7f90a5", vein: 0.1, rx: 2, ry: 2 }), roughness: 0.14, metalness: 0.05, envMapIntensity: 0.5 }),
      chrome: new T.MeshStandardMaterial({ color: 0xdbe3ec, metalness: 1.0, roughness: 0.14, envMapIntensity: 1.05 }),
      chromeDark: new T.MeshStandardMaterial({ color: 0x9aa7b5, metalness: 1.0, roughness: 0.28, envMapIntensity: 0.85 }),
      glass: new T.MeshPhysicalMaterial({ color: 0xcfe9f2, metalness: 0.0, roughness: 0.03, transparent: true, opacity: 0.2, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.85, clearcoat: 1, clearcoatRoughness: 0.03 }),
      mirror: new T.MeshStandardMaterial({ color: 0xe8f0f6, metalness: 1.0, roughness: 0.02, envMapIntensity: 1.35 }),
      navy: new T.MeshStandardMaterial({ color: 0x0b2545, roughness: 0.45, metalness: 0.1, envMapIntensity: 0.35 }),
      white: new T.MeshStandardMaterial({ color: 0xf7fafc, roughness: 0.4, metalness: 0.0, envMapIntensity: 0.5 }),
      stone: new T.MeshStandardMaterial({ color: 0xb8c2cc, roughness: 0.55, metalness: 0.02, envMapIntensity: 0.4 }),
      pipe: new T.MeshStandardMaterial({ color: 0x008cff, roughness: 0.32, metalness: 0.2, emissive: 0x008cff, emissiveIntensity: 0.42, envMapIntensity: 0.5 }),
      water: new T.MeshStandardMaterial({ color: 0x35d6ff, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.82, envMapIntensity: 0.8 }),
      wallExt: new T.MeshStandardMaterial({ map: facadeTexture(), color: 0xffffff, roughness: 0.72, metalness: 0.02, transparent: true, opacity: 0.85 }),
      slab: new T.MeshStandardMaterial({ color: 0xa9b8ca, roughness: 0.8, metalness: 0.0, transparent: true, opacity: 0.95, envMapIntensity: 0.3 }),
      window: new T.MeshPhysicalMaterial({ color: 0x5a9bc9, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.85, envMapIntensity: 0.55 }),
      selected: new T.MeshStandardMaterial({ color: 0xffb547, roughness: 0.4, metalness: 0.1, emissive: 0x7a4a00, emissiveIntensity: 0.5, transparent: true, opacity: 0.9 }),
      ground: new T.MeshStandardMaterial({ map: groundTexture(), roughness: 0.9, metalness: 0, envMapIntensity: 0.22 }),
      grass: new T.MeshStandardMaterial({ color: 0x84a97a, roughness: 0.95, envMapIntensity: 0.3 }),
      road: new T.MeshStandardMaterial({ color: 0x5b6675, roughness: 0.95, envMapIntensity: 0.25 }),
      sediment: new T.MeshStandardMaterial({ color: 0x6b5a48, roughness: 0.95, metalness: 0 }),
      glassTank: new T.MeshPhysicalMaterial({ color: 0xd7eefc, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.75, clearcoat: 1 }),
      led: new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3df, emissiveIntensity: 1.5, roughness: 0.5 }),
      hot: new T.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5, emissive: 0x7f1d1d, emissiveIntensity: 0.4 }),
      cold: new T.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.5, emissive: 0x0c4a6e, emissiveIntensity: 0.4 })
    };
  }
  window.WLC_MATS = { mats: mats, tileTexture: tileTexture, perfTexture: perfTexture, graduations: graduations, groundTexture: groundTexture, facadeTexture: facadeTexture, toTex: toTex };
})();
