/* Water Living Check 3D — apartmentScene.js
   SCENE 01: 아파트 급수구조 디지털 트윈(디오라마).
   실제 단지 공개데이터 반영: 동수·복도유형(계단식/복도식/혼합식)·사용승인 연수(정보), 세대수(규모).
   공개 DB에 없는 최고층·급수방식은 '가상 설정'(main.js의 선택값)으로 모델 높이·저수조/펌프/옥상탱크 구성을 바꾼다.
   연식만으로 녹물·부식·수압 저하를 표현하지 않는다(외관·구조만 바뀜). */
(function () {
  "use strict";
  var T = window.THREE;

  function labelSprite(text, bg) {
    var c = document.createElement("canvas"), S = 2, g;
    c.width = 512; c.height = 128;
    g = c.getContext("2d");
    g.fillStyle = bg || "rgba(11,37,69,0.92)";
    var r = 26; g.beginPath(); g.moveTo(r, 4); g.lineTo(508 - r, 4); g.quadraticCurveTo(508, 4, 508, 4 + r); g.lineTo(508, 124 - r); g.quadraticCurveTo(508, 124, 508 - r, 124); g.lineTo(r, 124); g.quadraticCurveTo(4, 124, 4, 124 - r); g.lineTo(4, 4 + r); g.quadraticCurveTo(4, 4, r, 4); g.closePath(); g.fill();
    g.fillStyle = "#e6f4ff"; g.textAlign = "center"; g.textBaseline = "middle";
    var fs = 46, maxW = 464;
    do { g.font = "bold " + fs + "px Malgun Gothic, sans-serif"; if (g.measureText(text).width <= maxW) break; fs -= 2; } while (fs > 20);
    g.fillText(text, 256, 66);
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding;
    var m = new T.SpriteMaterial({ map: t, transparent: true, depthTest: false });
    var s = new T.Sprite(m); s.scale.set(4.6 * S * 0.55, 1.15 * S * 0.55, 1); s.renderOrder = 20;
    return s;
  }
  function tube(a, b, r, mat, seg) {
    var va = new T.Vector3(a[0], a[1], a[2]), vb = new T.Vector3(b[0], b[1], b[2]);
    var dir = new T.Vector3().subVectors(vb, va), len = dir.length();
    var m = new T.Mesh(new T.CylinderGeometry(r, r, len, seg || 16), mat);
    m.position.copy(va).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize());
    m.castShadow = true; return m;
  }

  function build(opts) {
    opts = opts || {};
    var M = window.WLC_MATS.mats();
    var q = opts.quality === "low" ? "low" : "high";
    var F = Math.max(3, Math.min(30, opts.floors || 15)), FH = 2.8, H = F * FH;
    var W = 14, D = 7, Wd = W / 2, Dd = D / 2;
    var corrType = opts.corrType || "계단식";
    var g = new T.Group();
    var clipPlane = new T.Plane(new T.Vector3(0, 0, -1), 6);
    var clipMats = [];
    function clip(m) { if (m && clipMats.indexOf(m) < 0) { m.clippingPlanes = [clipPlane]; m.clipShadows = true; m.needsUpdate = true; clipMats.push(m); } return m; }
    function box(w, h, d, mat, x, y, z, cast, parent) {
      var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); m.castShadow = cast !== false; m.receiveShadow = true;
      (parent || g).add(m); return m;
    }
    var facMarks = [];
    function mark(obj, key) { obj.traverse(function (o) { if (o.isMesh) o.userData.fac = key; }); facMarks.push(key); }

    // ---------- 지면(보도블록) + 도로 + 조경 ----------
    var groundMat = clip(M.ground);
    var strips = [[40, 10.0, 0, 10.8], [40, 10.4, 0, -9.8], [11.8, 10.0, -14.1, 0.5], [11.8, 10.0, 14.1, 0.5]];
    strips.forEach(function (s) {
      var m = box(s[0], 0.4, s[1], groundMat, s[2], -0.2, s[3], false);
      m.userData.fixed = true;
    });
    // 잔디 화단
    [[-10.5, 8.2, 5.5, 2.2], [10.5, 8.2, 5.5, 2.2]].forEach(function (s) {
      var m = box(s[2], 0.14, s[3], clip(M.grass), s[0], 0.07, s[1], false); m.userData.fixed = true;
    });
    // 도로
    var road = box(40, 0.08, 4.4, clip(M.road), 0, 0.04, -12.6, false); road.userData.fixed = true;
    var dashGeo = new T.BoxGeometry(1.6, 0.02, 0.18), dashMat = new T.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 });
    var dashes = new T.InstancedMesh(dashGeo, dashMat, 10), dummy = new T.Object3D();
    for (var di = 0; di < 10; di++) { dummy.position.set(-18 + di * 4, 0.09, -12.6); dummy.updateMatrix(); dashes.setMatrixAt(di, dummy.matrix); }
    g.add(dashes);
    // 나무
    function tree(x, z, s) {
      var tr = new T.Group();
      var trunk = new T.Mesh(new T.CylinderGeometry(0.16 * s, 0.22 * s, 1.8 * s, 10), new T.MeshStandardMaterial({ color: 0x7c5b43, roughness: 0.9 }));
      trunk.position.y = 0.9 * s; tr.add(trunk);
      var leafMat = new T.MeshStandardMaterial({ color: 0x5d9b6c, roughness: 0.85 });
      for (var k = 0; k < 3; k++) {
        var leaf = new T.Mesh(new T.IcosahedronGeometry(1.0 * s * (1 - k * 0.18), 1), leafMat);
        leaf.position.set((k - 1) * 0.55 * s, (2.4 + k * 0.65) * s, (k % 2 ? 0.3 : -0.3) * s);
        leaf.castShadow = true; tr.add(leaf);
      }
      tr.position.set(x, 0, z); g.add(tr); return tr;
    }
    [[-9, 10.2, 1.0], [-5, 12, 0.85], [6, 11.6, 1.05], [11, 9.8, 0.9], [-15, 4, 1.0], [15.5, 3, 1.1], [-15.5, -4, 0.95], [15.5, -6, 1.0]].forEach(function (t) { tree(t[0], t[1], t[2]); });
    // 출입구 캐노피
    var ent = new T.Group();
    box(4.2, 0.22, 1.8, M.navy, 0, 3.0, 4.9, true, ent);
    box(0.28, 3.0, 0.28, M.navy, -1.9, 1.5, 5.6, true, ent);
    box(0.28, 3.0, 0.28, M.navy, 1.9, 1.5, 5.6, true, ent);
    box(3.6, 2.6, 0.12, new T.MeshStandardMaterial({ color: 0xa8cada, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.6 }), 0, 1.4, 4.1, false, ent);
    g.add(ent);

    // ---------- 건물(가상 최고층 F) ----------
    var wallMat = clip(new T.MeshStandardMaterial({ map: window.WLC_MATS.facadeTexture(), color: 0xffffff, roughness: 0.72, metalness: 0.02, transparent: true, opacity: 0.35 }));
    var slabMat = clip(M.slab.clone());
    var glassMat = clip(M.window.clone());
    var struct = new T.Group(); g.add(struct);
    // 앞/뒤/좌/우 외벽( 투명도 조절 대상 )
    var wFront = box(W, H, 0.14, wallMat, 0, H / 2, Dd, false, struct);
    var wBack = box(W, H, 0.14, wallMat, 0, H / 2, -Dd, false, struct);
    var wLeft = box(0.14, H, D, wallMat, -Wd, H / 2, 0, false, struct);
    var wRight = box(0.14, H, D, wallMat, Wd, H / 2, 0, false, struct);
    [wFront, wBack, wLeft, wRight].forEach(function (m) { m.receiveShadow = true; });
    // 층 슬래브
    for (var fl = 0; fl <= F; fl++) {
      var slab = box(W + 0.3, 0.16, D + 0.3, slabMat, 0, fl * FH, 0, false, struct);
      slab.receiveShadow = true;
    }
    // 창문(InstancedMesh): 앞·뒤 4열, 좌·우 2열
    var cols = [-5.1, -1.7, 1.7, 5.1], i, k;
    var winSpecs = [];
    for (k = 1; k <= F; k++) {
      var wy = (k - 1) * FH + 1.55;
      for (i = 0; i < 4; i++) { winSpecs.push([cols[i], wy, Dd + 0.075, 2.1, 1.45, 0.06]); winSpecs.push([cols[i], wy, -Dd - 0.075, 2.1, 1.45, 0.06]); }
      for (i = 0; i < 2; i++) { var zz = i ? 1.5 : -1.5; winSpecs.push([Wd + 0.075, wy, zz, 0.06, 1.45, 1.9]); winSpecs.push([-Wd - 0.075, wy, zz, 0.06, 1.45, 1.9]); }
    }
    var wins = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), glassMat, winSpecs.length);
    winSpecs.forEach(function (s, idx) { dummy.position.set(s[0], s[1], s[2]); dummy.scale.set(s[3], s[4], s[5]); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); wins.setMatrixAt(idx, dummy.matrix); });
    wins.instanceMatrix.needsUpdate = true; wins.userData.instanced = true; struct.add(wins);
    // 베란다(계단식·혼합식) / 복도(복도식·혼합식)
    var balSlabGeo = new T.BoxGeometry(2.5, 0.12, 0.9), balRailGeo = new T.BoxGeometry(2.5, 0.95, 0.035);
    var withBalcony = corrType !== "복도식";
    if (withBalcony) {
      var nBal = F * 4, balS = new T.InstancedMesh(balSlabGeo, slabMat, nBal), balR = new T.InstancedMesh(balRailGeo, glassMat, nBal), bi = 0;
      for (k = 1; k <= F; k++) for (i = 0; i < 4; i++) {
        dummy.rotation.set(0, 0, 0);
        dummy.position.set(cols[i], (k - 1) * FH + 0.06, Dd + 0.5); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); balS.setMatrixAt(bi, dummy.matrix);
        dummy.position.set(cols[i], (k - 1) * FH + 0.6, Dd + 0.93); dummy.updateMatrix(); balR.setMatrixAt(bi, dummy.matrix);
        bi++;
      }
      balS.instanceMatrix.needsUpdate = true; balR.instanceMatrix.needsUpdate = true; struct.add(balS); struct.add(balR);
    }
    var withCorridor = corrType === "복도식" || corrType === "혼합식";
    if (withCorridor) {
      var cS = new T.InstancedMesh(new T.BoxGeometry(W, 0.14, 1.3), slabMat, F), cR = new T.InstancedMesh(new T.BoxGeometry(W, 0.95, 0.035), glassMat, F);
      for (k = 1; k <= F; k++) {
        dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
        dummy.position.set(0, (k - 1) * FH + 0.07, Dd + 0.72); dummy.updateMatrix(); cS.setMatrixAt(k - 1, dummy.matrix);
        dummy.position.set(0, (k - 1) * FH + 0.62, Dd + 1.36); dummy.updateMatrix(); cR.setMatrixAt(k - 1, dummy.matrix);
      }
      cS.instanceMatrix.needsUpdate = true; cR.instanceMatrix.needsUpdate = true; struct.add(cS); struct.add(cR);
    }
    // 계단실 코어(계단식·혼합식)
    if (corrType !== "복도식") {
      [-5.4, 5.4].forEach(function (cx) {
        var core = box(2.0, H, 2.6, slabMat, cx, H / 2, -0.4, false, struct);
        core.material = slabMat;
        // 계단 단면 표현
        var stairMat = clip(new T.MeshStandardMaterial({ color: 0xc2ccd8, roughness: 0.8, transparent: true, opacity: 0.85 }));
        for (var st = 0; st < Math.min(F, 20); st++) box(1.5, 0.13, 0.4, stairMat, cx, st * FH + 0.45, -0.9 + (st % 2) * 0.7, false, struct);
      });
    }
    // 옥상 파라펫 · 물탱크(고가수조)
    box(W + 0.5, 0.55, 0.25, slabMat, 0, H + 0.3, Dd + 0.15, false, struct);
    box(W + 0.5, 0.55, 0.25, slabMat, 0, H + 0.3, -Dd - 0.15, false, struct);
    var roofTank = new T.Group();
    var rtOuter = new T.Mesh(new T.CylinderGeometry(2.0, 2.0, 2.7, 32, 1, true), clip(new T.MeshPhysicalMaterial({ color: 0xdfeaf2, roughness: 0.3, metalness: 0.1, transparent: true, opacity: 0.55, side: T.DoubleSide, envMapIntensity: 1.1 })));
    rtOuter.position.set(0, H + 2.15, 0); roofTank.add(rtOuter);
    var rtWater = new T.Mesh(new T.CylinderGeometry(1.9, 1.9, 1.9, 32), clip(M.water.clone()));
    rtWater.position.set(0, H + 1.85, 0); roofTank.add(rtWater);
    var rtTop = new T.Mesh(new T.CylinderGeometry(2.05, 2.05, 0.15, 32), clip(M.chrome.clone())); rtTop.position.set(0, H + 3.55, 0); roofTank.add(rtTop);
    for (var lg = 0; lg < 4; lg++) {
      var a = lg * Math.PI / 2 + Math.PI / 4;
      roofTank.add(tube([Math.cos(a) * 1.7, H, Math.sin(a) * 1.7], [Math.cos(a) * 1.7, H + 0.85, Math.sin(a) * 1.7], 0.09, clip(M.chrome.clone())));
    }
    roofTank.add(tube([0, H, 0], [0, H - 0.6, 0], 0.1, clip(M.pipe.clone())));
    mark(roofTank, "rooftank"); struct.add(roofTank);

    // ---------- 지하 기계실 ----------
    var bs = new T.Group(); g.add(bs);
    var bsMat = clip(new T.MeshStandardMaterial({ color: 0x8f9bab, roughness: 0.85, metalness: 0.05, transparent: true, opacity: 0.55 }));
    var bsFloor = box(16.4, 0.3, 9.2, bsMat, 0, -5.35, 0, false, bs);
    box(16.4, 5.0, 0.3, bsMat, 0, -2.9, -4.5, false, bs);
    box(0.3, 5.0, 9.2, bsMat, -8.1, -2.9, 0, false, bs);
    box(0.3, 5.0, 9.2, bsMat, 8.1, -2.9, 0, false, bs);
    box(16.4, 0.25, 9.2, bsMat, 0, -0.45, 0, false, bs); // 기계실 천장(지상 1층 바닥)
    // 저수조
    var tankG = new T.Group();
    var tkOuter = box(5.0, 2.6, 3.4, bsMat, 0, 0, 0, false, tankG);
    var tkWater = box(4.7, 2.0, 3.1, clip(M.water.clone()), 0, -0.25, 0, false, tankG);
    var tkEdge = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(5.0, 2.6, 3.4)), new T.LineBasicMaterial({ color: 0x38bdf8 })); tankG.add(tkEdge);
    tankG.position.set(-3.9, -3.75, -0.2); mark(tankG, "tank"); bs.add(tankG);
    // 부스터펌프
    var pumpG = new T.Group();
    box(2.6, 0.22, 1.8, clip(M.chromeDark.clone()), 0, -0.95, 0, true, pumpG);
    var motor = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 1.15, 24), clip(M.navy.clone())); motor.rotation.z = Math.PI / 2; motor.position.set(-0.55, -0.45, 0); motor.castShadow = true; pumpG.add(motor);
    var volute = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 0.34, 28), clip(M.pipe.clone())); volute.rotation.x = Math.PI / 2; volute.position.set(0.55, -0.45, 0); volute.castShadow = true; pumpG.add(volute);
    var rotor = new T.Group();
    var hub = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.1, 16), clip(M.chrome.clone())); hub.rotation.x = Math.PI / 2; rotor.add(hub);
    for (var bl = 0; bl < 6; bl++) {
      var blade = new T.Mesh(new T.BoxGeometry(0.42, 0.08, 0.02), clip(M.chrome.clone()));
      blade.position.set(Math.cos(bl * Math.PI / 3) * 0.22, Math.sin(bl * Math.PI / 3) * 0.22, 0.12); blade.rotation.z = bl * Math.PI / 3; rotor.add(blade);
    }
    rotor.position.set(0.55, -0.45, 0.2); pumpG.add(rotor);
    pumpG.position.set(2.6, -4.3, 0.2); mark(pumpG, "pump"); bs.add(pumpG);
    // 배관(공급 → 펌프 → 입상관)
    var pipeMat = clip(M.pipe.clone());
    var riserX = -0.4, riserZ = 1.6;
    var supplyIn = tube([-8.0, -4.2, -0.2], [-6.4, -4.2, -0.2], 0.16, pipeMat); supplyIn.userData.fac = "tank"; bs.add(supplyIn);
    bs.add(tube([-1.4, -4.2, -0.2], [2.05, -4.2, 0.2], 0.16, pipeMat));
    bs.add(tube([3.15, -4.2, 0.2], [3.15, -1.2, 0.2], 0.14, pipeMat));
    bs.add(tube([3.15, -1.2, 0.2], [riserX, -1.2, riserZ], 0.14, pipeMat));
    var riser = tube([riserX, -4.6, riserZ], [riserX, H, riserZ], 0.24, pipeMat, 20);
    riser.userData.fac = "riser"; g.add(riser);
    // 층별 분기 배관(InstancedMesh)
    var branchMat = clip(M.pipe.clone());
    var branches = new T.InstancedMesh(new T.CylinderGeometry(0.09, 0.09, W - 0.7, 10), branchMat, F);
    for (k = 1; k <= F; k++) {
      dummy.position.set(0, (k - 1) * FH + 0.62, riserZ); dummy.rotation.set(0, 0, Math.PI / 2); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      branches.setMatrixAt(k - 1, dummy.matrix);
    }
    branches.instanceMatrix.needsUpdate = true; branches.userData.fac = "branch"; g.add(branches);
    dummy.rotation.set(0, 0, 0);
    // 계량기 · 감압밸브
    var meter = new T.Group();
    var mBody = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.28, 24), clip(M.chrome.clone())); mBody.rotation.x = Math.PI / 2; meter.add(mBody);
    var mFace = new T.Mesh(new T.CircleGeometry(0.24, 24), clip(new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }))); mFace.position.z = 0.16; meter.add(mFace);
    meter.position.set(riserX, -3.2, riserZ + 0.16); mark(meter, "meter"); g.add(meter);
    var valve = new T.Group();
    box(0.42, 0.34, 0.34, clip(M.chrome.clone()), 0, 0, 0, true, valve);
    var vh = new T.Mesh(new T.TorusGeometry(0.2, 0.035, 10, 24), clip(M.hot.clone())); vh.position.set(0, 0.32, 0); vh.rotation.x = Math.PI / 2; valve.add(vh);
    valve.position.set(riserX, 2.4, riserZ); mark(valve, "valve"); g.add(valve);

    // ---------- 선택 층 강조 + 선택 세대 ----------
    var selG = new T.Group(); g.add(selG);
    var selSlab = new T.Mesh(new T.BoxGeometry(W + 0.5, 0.22, D + 1.9), new T.MeshBasicMaterial({ color: 0xffb547, transparent: true, opacity: 0.32, depthWrite: false }));
    selG.add(selSlab);
    var selEdge = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(W + 0.6, 0.3, D + 2.0)), new T.LineBasicMaterial({ color: 0xffb547 }));
    selG.add(selEdge);
    var unitEdge = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(2.6, 2.5, 1.4)), new T.LineBasicMaterial({ color: 0xffb547 }));
    selG.add(unitEdge);
    var unitMark = new T.Mesh(new T.BoxGeometry(2.4, 2.3, 1.2), new T.MeshBasicMaterial({ color: 0xffb547, transparent: true, opacity: 0.24, depthWrite: false }));
    unitMark.userData.fac = "unit"; selG.add(unitMark);

    // ---------- 시설 라벨 ----------
    var labels = new T.Group(); g.add(labels);
    var lblDefs = [
      ["지하 저수조", [-3.9, -2.1, 1.7], "rgba(11,37,69,0.92)"],
      ["부스터펌프", [2.6, -3.5, 1.3], "rgba(11,37,69,0.92)"],
      ["입상관", [riserX + 1.2, H * 0.55, riserZ], "rgba(0,86,160,0.92)"],
      ["계량기", [riserX + 1.2, -3.2, riserZ + 0.4], "rgba(11,37,69,0.92)"],
      ["감압밸브", [riserX + 1.3, 2.4, riserZ], "rgba(11,37,69,0.92)"]
    ];
    var roofLbl = labelSprite("옥상 물탱크", "rgba(0,86,160,0.92)"); roofLbl.position.set(0, H + 4.3, 0); labels.add(roofLbl);
    lblDefs.forEach(function (d) { var s = labelSprite(d[0], d[2]); s.position.set(d[1][0], d[1][1], d[1][2]); labels.add(s); });
    labels.userData.roofLbl = roofLbl;

    // ---------- 배관 흐름 입자 ----------
    var PC = q === "low" ? 140 : 260;
    var pGeo = new T.BufferGeometry(), pPos = new Float32Array(PC * 3), pSize = new Float32Array(PC), pAlpha = new Float32Array(PC);
    pGeo.setAttribute("position", new T.BufferAttribute(pPos, 3));
    pGeo.setAttribute("aSize", new T.BufferAttribute(pSize, 1));
    pGeo.setAttribute("aAlpha", new T.BufferAttribute(pAlpha, 1));
    var pPts = new T.Points(pGeo, window.WLC_WATERP.pointsMat(0x35d6ff)); pPts.frustumCulled = false; pPts.renderOrder = 8; g.add(pPts);
    // 건물 전체를 멀리서 볼 때도 파이프 흐름 입자가 보이도록 픽셀 크기 범위를 넓힌다(원거리 4~5px, 근거리 최대 12px).
    pPts.material.uniforms.uPx.value = 240; pPts.material.uniforms.uMin.value = 1.6; pPts.material.uniforms.uMax.value = 12;
    var pKind = new Uint8Array(PC), pPh = new Float32Array(PC), pFl = new Uint16Array(PC), pSide = new Float32Array(PC), pR = new Float32Array(PC), pA = new Float32Array(PC);
    for (i = 0; i < PC; i++) {
      if (i % 5 < 3) { pKind[i] = 0; }            // 입상관(상승)
      else { pKind[i] = 1; pFl[i] = 1 + Math.floor(Math.random() * F); pSide[i] = Math.random() < 0.5 ? -1 : 1; } // 분기관
      pPh[i] = Math.random(); pR[i] = Math.random(); pA[i] = Math.random() * 6.28;
    }
    var flowOn = true, flowSpeed = 1;

    // 업데이트
    var mode = opts.mode || "unknown";
    function dispMode() { return mode === "unknown" ? "booster" : mode; }
    function applyMode() {
      var dm = dispMode();
      roofTank.visible = (dm === "elevated");
      labels.userData.roofLbl.visible = labels.visible && (dm === "elevated");
      pumpG.visible = (dm !== "direct");
      bs.children.forEach(function (c) { if (c === pumpG) return; if (c.isMesh && c.geometry && c.geometry.type === "CylinderGeometry" && c.position.y < -3.5 && c.position.x > 0) c.visible = (dm !== "direct"); });
    }
    function setMode(m) { mode = m; applyMode(); }
    function setFloor(fl) {
      fl = Math.max(1, Math.min(F, fl));
      var y = (fl - 1) * FH;
      selSlab.position.set(0, y + 0.08, 0.35); selEdge.position.set(0, y + 0.1, 0.35);
      unitEdge.position.set(1.7, y + 1.45, Dd + 0.45); unitMark.position.set(1.7, y + 1.45, Dd + 0.45);
    }
    function setTransparency(v) { wallMat.opacity = v; wallMat.needsUpdate = true; }
    function setSection(p) { clipPlane.constant = 7 - (p / 100) * 6.6; }
    function setLabels(b) { labels.visible = !!b; labels.userData.roofLbl.visible = labels.visible && (dispMode() === "elevated"); }
    function setFlow(on) { flowOn = !!on; pPts.visible = flowOn; }

    function update(dt, time) {
      if (pumpG.visible) rotor.rotation.z += dt * 9;
      if (!flowOn) return;
      var topY = H - 0.2;
      for (var k = 0; k < PC; k++) {
        var x, y, z;
        if (pKind[k] === 0) { // 입상관: -4.6 → topY 상승
          pPh[k] = (pPh[k] + dt * 0.28 * flowSpeed) % 1;
          y = -4.4 + pPh[k] * (topY + 4.4);
          var ang = pA[k] + time * 1.4;
          x = riserX + Math.cos(ang) * 0.1; z = riserZ + Math.sin(ang) * 0.1;
        } else { // 분기관: 입상관 → 좌/우 끝
          pPh[k] = (pPh[k] + dt * 0.52 * flowSpeed) % 1;
          x = riserX + pSide[k] * pPh[k] * (Wd - 0.4);
          y = (pFl[k] - 1) * FH + 0.62 + Math.sin(time * 9 + k) * 0.03;
          z = riserZ + Math.sin(pA[k] + time * 1.2) * 0.04;
          if (pPh[k] > 0.985 && flowOn) { pPh[k] = 0; pFl[k] = 1 + Math.floor(Math.random() * F); pSide[k] = Math.random() < 0.5 ? -1 : 1; }
        }
        pPos[k * 3] = x; pPos[k * 3 + 1] = y; pPos[k * 3 + 2] = z;
        pSize[k] = 1.6 + 1.8 * pR[k];
        pAlpha[k] = (0.45 + 0.45 * pR[k]) * (0.7 + 0.3 * Math.sin(time * 12 + k));
      }
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.aSize.needsUpdate = true;
      pGeo.attributes.aAlpha.needsUpdate = true;
    }

    applyMode(); setFloor(opts.floor || 1);
    return {
      group: g, clipPlane: clipPlane, wallMat: wallMat,
      setFloor: setFloor, setMode: setMode, setTransparency: setTransparency, setSection: setSection, setLabels: setLabels, setFlow: setFlow,
      setFlowSpeed: function (s) { flowSpeed = s; },
      floors: F, height: H, footprint: { W: W, D: D },
      update: update,
      // 카메라 이동용 기준점(월드 좌표 = 그룹 로컬, 그룹은 원점)
      focusPoint: function (fl) {
        fl = Math.max(1, Math.min(F, fl || 1));
        return { pos: new T.Vector3(6.5, (fl - 1) * FH + 2.4, 11.5), target: new T.Vector3(0.5, (fl - 1) * FH + 1.4, 0.8) };
      },
      // 전체 건물이 화면에 들어오도록 건물 높이(H)에 비례해 카메라 거리를 잡는다(16:9 스테이지 기준).
      overallView: function () {
        var d = Math.max(42, (H + 8) * 1.9), az = 0.62, el = 0.28, ty = H * 0.42;
        return { pos: new T.Vector3(Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d), target: new T.Vector3(0, ty, 0) };
      },
      basementView: function () { return { pos: new T.Vector3(8.5, -1.9, 12.5), target: new T.Vector3(0.6, -3.8, 0) }; },
      dispose: function () {
        g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
      }
    };
  }
  window.WLC_APT3D = { build: build, labelSprite: labelSprite };
})();
