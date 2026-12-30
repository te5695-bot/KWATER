# -*- coding: utf-8 -*-
"""
generate_models.py — Water Living Check 3D 「Premium Water Digital Twin」 모델 생성 스크립트 (Blender bpy)

  ▣ 실행 상태 안내
     이 스크립트는 Blender(bpy)가 설치되지 않은 환경에서 **작성만** 한 파일입니다.
     (= 이 저장소에는 아직 Blender를 실제로 실행해 만든 .blend / .glb 가 없습니다.)
     웹앱(app/index.html)은 app/models/*.glb 가 없으면 절차적 Three.js 모델로 동작하며,
     'AI 추론·3D > 아파트 급수구조' 화면의 [Blender GLB 보기] 버튼으로 GLB가 있을 때만 교체합니다.

  ▣ 실행 방법 (Blender 3.6 LTS / 4.x, 프로젝트 루트에서)
     blender --background --python blender/generate_models.py
     blender --background --python blender/generate_models.py -- --floors 15 --out-glb app/models --out-blend blender

  ▣ 산출물
     blender/apartment.blend, bathroom.blend, shower.blend, pipeline.blend
     app/models/apartment.glb, bathroom.glb, shower.glb, pipe.glb, tank.glb, pump.glb

  ▣ 좌표/단위
     Blender Z-up, 1 unit = 1 m. glTF 내보내기 시 자동으로 Y-up 으로 변환된다.
     색상은 앱 디자인 토큰: 배경 #F2F6FA, 네이비 #0B2545, 배관 #008CFF, 물 흐름 #35D6FF,
     선택 세대 #FFB547, 외벽 #E4E9EF, 유리 #A8CADA, 시설물 #64748B.
     모든 수치는 대표 모델용 '가상' 치수이며 실제 도면·배관과 다르다.
"""
import os
import sys
import math
import argparse

try:
    import bpy
except Exception as e:  # Blender 밖에서 실행한 경우
    print("[generate_models] 이 스크립트는 Blender의 bpy 환경에서 실행해야 합니다:", e)
    sys.exit(1)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

COL = {
    "navy": (0x0B / 255, 0x25 / 255, 0x45 / 255, 1),
    "pipe": (0x00 / 255, 0x8C / 255, 0xFF / 255, 1),
    "flow": (0x35 / 255, 0xD6 / 255, 0xFF / 255, 1),
    "wall": (0xE4 / 255, 0xE9 / 255, 0xEF / 255, 1),
    "glass": (0xA8 / 255, 0xCA / 255, 0xDA / 255, 0.45),
    "facility": (0x64 / 255, 0x74 / 255, 0x8B / 255, 1),
    "select": (0xFF / 255, 0xB5 / 255, 0x47 / 255, 0.6),
    "chrome": (0xDB / 255, 0xE3 / 255, 0xEC / 255, 1),
    "white": (0xF7 / 255, 0xFA / 255, 0xFC / 255, 1),
    "tile": (0xCF / 255, 0xDA / 255, 0xE6 / 255, 1),
    "floor": (0xAE / 255, 0xBC / 255, 0xCD / 255, 1),
    "ground": (0xC8 / 255, 0xD3 / 255, 0xDF / 255, 1),
    "grass": (0x84 / 255, 0xA9 / 255, 0x7A / 255, 1),
    "road": (0x5B / 255, 0x66 / 255, 0x75 / 255, 1),
}


def parse_args():
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--floors", type=int, default=15, help="가상 최고층 (앱의 최고층 선택값과 맞춤)")
    p.add_argument("--out-glb", default=os.path.join(ROOT, "app", "models"))
    p.add_argument("--out-blend", default=HERE)
    p.add_argument("--skip-blend", action="store_true")
    return p.parse_args(argv)


# ----------------------------------------------------------------------------- 유틸
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, key, metallic=0.0, roughness=0.5, alpha=None, emission=0.0):
    m = bpy.data.materials.get(name)
    if m is not None:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF") if m.use_nodes else None
    c = COL[key] if isinstance(key, str) else key
    a = c[3] if len(c) > 3 else 1.0
    if alpha is not None:
        a = alpha
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (c[0], c[1], c[2], 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = a
        if emission > 0:
            for k in ("Emission Color", "Emission"):
                if k in bsdf.inputs:
                    bsdf.inputs[k].default_value = (c[0], c[1], c[2], 1.0)
                    break
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = emission
    if a < 1.0:
        try:
            m.blend_method = "BLEND"
        except Exception:
            pass
    return m


def _link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def box(name, size, loc, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = (size[0], size[1], size[2])
    o.data.materials.append(material)
    return o


def cyl(name, radius, depth, loc, material, rot=(0, 0, 0), vertices=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(material)
    return o


def plane(name, size, loc, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = (size[0], size[1], 1.0)
    o.data.materials.append(material)
    return o


def export_glb(filename, objects=None):
    out_dir = ARGS.out_glb
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, filename)
    bpy.ops.object.select_all(action="DESELECT")
    if objects is None:
        objects = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0] if objects else None
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True)
    print("[generate_models] GLB →", path)


def save_blend(filename):
    if ARGS.skip_blend:
        return
    os.makedirs(ARGS.out_blend, exist_ok=True)
    path = os.path.join(ARGS.out_blend, filename)
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print("[generate_models] BLEND →", path)


# ----------------------------------------------------------------------------- 01 아파트
def build_apartment(floors):
    """SCENE 01: 아파트 급수구조 디지털 트윈(외벽·슬래브·창문·발코니·옥상 물탱크·지하 저수조·펌프·입상관·층별 분기관)."""
    reset_scene()
    F = max(3, min(30, floors))
    FH, W, D = 2.8, 14.0, 7.0
    H = F * FH
    m_wall = mat("M_Wall_Ext", "wall", roughness=0.72, alpha=0.42)
    m_slab = mat("M_Slab", "floor", roughness=0.8)
    m_win = mat("M_Window_Glass", "glass", metallic=0.15, roughness=0.08, alpha=0.72)
    m_pipe = mat("M_Pipe_Supply", "pipe", metallic=0.35, roughness=0.32, emission=0.6)
    m_navy = mat("M_Navy", "navy", roughness=0.45)
    m_chrome = mat("M_Chrome", "chrome", metallic=1.0, roughness=0.15)
    m_water = mat("M_Water", "flow", roughness=0.05, alpha=0.62, emission=0.2)
    m_fac = mat("M_Facility", "facility", roughness=0.85)
    m_sel = mat("M_Selected_Unit", "select", roughness=0.4, alpha=0.4, emission=0.5)
    m_ground = mat("M_Ground", "ground", roughness=0.9)
    m_grass = mat("M_Grass", "grass", roughness=0.95)
    m_road = mat("M_Road", "road", roughness=0.95)
    m_glass = mat("M_GlassTank", "glass", roughness=0.05, alpha=0.3)

    # 지면·조경
    box("Ground_Pavement", (40, 22, 0.3), (0, 0, -0.15), m_ground)
    box("Road", (40, 4.4, 0.08), (0, -12.6, 0.04), m_road)
    for i, (x, y, w, d) in enumerate([(-10.5, 8.2, 5.5, 2.2), (10.5, 8.2, 5.5, 2.2)]):
        box("Lawn_%d" % (i + 1), (w, d, 0.14), (x, y, 0.07), m_grass)
    for i, (x, y, s) in enumerate([(-9, 10.2, 1), (-5, 12, 0.85), (6, 11.6, 1), (11, 9.8, 0.9)]):
        cyl("Tree_Trunk_%d" % (i + 1), 0.16 * s, 1.8 * s, (x, y, 0.9 * s), m_fac, vertices=10)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1.0 * s, location=(x, y, 2.5 * s))
        leaf = bpy.context.active_object
        leaf.name = "Tree_Leaf_%d" % (i + 1)
        leaf.data.materials.append(m_grass)

    # 본체: 외벽 4면 + 층 슬래브
    box("Wall_Front", (W, 0.14, H), (0, D / 2, H / 2), m_wall)
    box("Wall_Back", (W, 0.14, H), (0, -D / 2, H / 2), m_wall)
    box("Wall_Left", (0.14, D, H), (-W / 2, 0, H / 2), m_wall)
    box("Wall_Right", (0.14, D, H), (W / 2, 0, H / 2), m_wall)
    for fl in range(0, F + 1):
        box("Slab_L%02d" % (fl + 1), (W + 0.3, D + 0.3, 0.16), (0, 0, fl * FH), m_slab)
    # 창문(앞·뒤 4열)
    cols = [-5.1, -1.7, 1.7, 5.1]
    for k in range(1, F + 1):
        z = (k - 1) * FH + 1.55
        for i, cx in enumerate(cols):
            box("Window_F_L%02d_%d" % (k, i + 1), (2.1, 0.08, 1.45), (cx, D / 2 + 0.06, z), m_win)
            box("Window_B_L%02d_%d" % (k, i + 1), (2.1, 0.08, 1.45), (cx, -D / 2 - 0.06, z), m_win)
            # 베란다(계단식)
            box("Balcony_Slab_L%02d_%d" % (k, i + 1), (2.5, 0.9, 0.12), (cx, D / 2 + 0.5, (k - 1) * FH + 0.06), m_slab)
            box("Balcony_Rail_L%02d_%d" % (k, i + 1), (2.5, 0.04, 0.95), (cx, D / 2 + 0.93, (k - 1) * FH + 0.6), m_win)
    # 옥상 파라펫 + 물탱크(고가수조)
    box("Parapet_Front", (W + 0.5, 0.25, 0.55), (0, D / 2 + 0.15, H + 0.3), m_slab)
    box("Parapet_Back", (W + 0.5, 0.25, 0.55), (0, -D / 2 - 0.15, H + 0.3), m_slab)
    cyl("Rooftop_Tank_Outer", 2.0, 2.7, (0, 0, H + 2.15), m_glass, vertices=32)
    cyl("Rooftop_Tank_Water", 1.9, 1.9, (0, 0, H + 1.85), m_water, vertices=32)
    cyl("Rooftop_Tank_Top", 2.05, 0.15, (0, 0, H + 3.55), m_chrome, vertices=32)
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4
        cyl("Rooftop_Tank_Leg_%d" % (i + 1), 0.09, 0.85, (math.cos(a) * 1.7, math.sin(a) * 1.7, H + 0.42), m_chrome, vertices=10)

    # 지하 기계실
    box("Basement_Floor", (16.4, 9.2, 0.3), (0, 0, -5.35), m_fac)
    box("Basement_Wall_Back", (16.4, 0.3, 5.0), (0, -4.5, -2.9), m_fac)
    box("Basement_Wall_Left", (0.3, 9.2, 5.0), (-8.1, 0, -2.9), m_fac)
    box("Basement_Wall_Right", (0.3, 9.2, 5.0), (8.1, 0, -2.9), m_fac)
    box("Basement_Ceiling", (16.4, 9.2, 0.25), (0, 0, -0.45), m_fac)
    # 저수조(지하)
    box("Storage_Tank_Outer", (5.0, 3.4, 2.6), (-3.9, -0.2, -3.75), m_glass)
    box("Storage_Tank_Water", (4.7, 3.1, 2.0), (-3.9, -0.2, -4.0), m_water)
    # 부스터펌프
    box("BoosterPump_Base", (2.6, 1.8, 0.22), (2.6, 0.2, -5.25), m_fac)
    cyl("BoosterPump_Motor", 0.42, 1.15, (2.05, 0.2, -4.75), m_navy, rot=(math.pi / 2, 0, 0), vertices=24)
    cyl("BoosterPump_Volute", 0.55, 0.34, (3.15, 0.2, -4.75), m_pipe, rot=(math.pi / 2, 0, 0), vertices=28)
    cyl("BoosterPump_Discharge", 0.14, 6.8, (3.15, 0.2, -1.2), m_pipe, vertices=20)
    # 급수관: 저수조 → 펌프 → 입상관 → 층별 분기관
    cyl("Pipe_Inlet", 0.18, 1.8, (-7.1, -0.2, -4.2), m_pipe, rot=(0, math.pi / 2, 0), vertices=16)
    cyl("Pipe_Tank_To_Pump", 0.16, 3.6, (0.3, 0.0, -4.2), m_pipe, rot=(0, math.pi / 2, 0), vertices=16)
    cyl("Riser_Main", 0.22, H + 4.4, (-0.4, 1.6, (H - 4.4) / 2.0), m_pipe, vertices=20)
    for k in range(1, F + 1):
        cyl("Branch_L%02d" % k, 0.09, W - 0.7, (0, 1.6, (k - 1) * FH + 0.62), m_pipe, rot=(0, math.pi / 2, 0), vertices=10)
    # 계량기·감압밸브
    cyl("Water_Meter", 0.3, 0.28, (-0.4, 1.76, -3.2), m_chrome, rot=(math.pi / 2, 0, 0), vertices=24)
    box("Pressure_Valve", (0.42, 0.34, 0.34), (-0.4, 1.6, 2.4), m_chrome)
    # 선택 층/선택 세대 강조(3층 기본)
    sel_y = 2 * FH
    box("Selected_Floor", (W + 0.5, D + 1.9, 0.22), (0, 0.35, sel_y + 0.08), m_sel)
    box("Selected_Unit", (2.4, 1.2, 2.3), (1.7, D / 2 + 0.45, sel_y + 1.45), m_sel)
    return [o for o in bpy.context.scene.objects if o.type == "MESH"]


# ----------------------------------------------------------------------------- 02 욕실
def build_bathroom():
    """SCENE 02/03: 욕실(포세린 타일·유리 파티션·레인샤워기·세면대·거울·배수구)."""
    reset_scene()
    W, D, H = 3.0, 2.4, 2.6
    m_tile = mat("M_Tile_Wall", "tile", roughness=0.3)
    m_floor = mat("M_Tile_Floor", "floor", roughness=0.14)
    m_glass = mat("M_Glass_Partition", "glass", roughness=0.03, alpha=0.2)
    m_chrome = mat("M_Chrome", "chrome", metallic=1.0, roughness=0.14)
    m_navy = mat("M_Navy", "navy", roughness=0.45)
    m_white = mat("M_White", "white", roughness=0.4)
    m_mirror = mat("M_Mirror", "chrome", metallic=1.0, roughness=0.02)
    m_led = mat("M_LED", "white", roughness=0.5, emission=4.0)
    m_dark = mat("M_Drain", "facility", metallic=0.8, roughness=0.4)
    m_water = mat("M_FloorWet", "flow", roughness=0.03, alpha=0.3)

    plane("Bath_Floor", (W, D), (0, 0, 0), m_floor)
    plane("Bath_Wall_Back", (W, H), (0, -D / 2, H / 2), m_tile, rot=(math.pi / 2, 0, 0))
    plane("Bath_Wall_Left", (D, H), (-W / 2, 0, H / 2), m_tile, rot=(math.pi / 2, 0, math.pi / 2))
    plane("Bath_Wall_Right", (D, H), (W / 2, 0, H / 2), m_tile, rot=(math.pi / 2, 0, -math.pi / 2))
    plane("Bath_Ceiling", (W, D), (0, 0, H), m_white, rot=(math.pi, 0, 0))
    box("Bath_LED_Line_A", (1.7, 0.09, 0.025), (0.25, -0.35, H - 0.016), m_led)
    box("Bath_LED_Line_B", (0.06, 1.2, 0.02), (-0.05, -0.2, H - 0.016), m_led)
    # 유리 파티션(샤워부스)
    box("Shower_Glass_Partition", (0.014, 0.28 + 1.2, 2.02), (-0.05, (-1.2 + 0.28) / 2, 1.03), m_glass)
    box("Shower_Glass_TopBar", (0.03, 1.48, 0.03), (-0.05, -0.46, 2.05), m_chrome)
    box("Shower_Glass_BottomRail", (0.038, 1.48, 0.016), (-0.05, -0.46, 0.012), m_chrome)
    # 레인샤워기(천장 암 + 디스크 헤드)
    hx, hz, head_y = -0.55, -0.55, 2.17
    cyl("RainShower_Arm", 0.018, 0.4, (hx, hz, H - 0.2), m_chrome, vertices=16)
    cyl("RainShower_CeilingPlate", 0.07, 0.035, (hx, hz, H - 0.03), m_chrome, vertices=24)
    cyl("RainShower_Disc", 0.17, 0.025, (hx, hz, head_y), m_chrome, vertices=40)
    # 벽면 냉온수 밸브 + 레버
    mx, my, mz = -0.62, 1.02, -D / 2 + 0.055
    box("Shower_Valve_Body", (0.3, 0.13, 0.06), (mx, mz, my), m_chrome)
    cyl("Shower_Knob_Hot", 0.042, 0.045, (mx - 0.085, mz + 0.045, my), m_chrome, rot=(0, math.pi / 2, 0), vertices=24)
    cyl("Shower_Knob_Cold", 0.042, 0.045, (mx + 0.085, mz + 0.045, my), m_chrome, rot=(0, math.pi / 2, 0), vertices=24)
    box("Shower_Lever", (0.03, 0.04, 0.24), (mx, mz + 0.06, my + 0.08), m_chrome, rot=(0, 0.5, 0))
    # 슬라이드 바 + 핸드샤워
    sx = -1.18
    cyl("HandShower_SlideBar", 0.012, 0.85, (sx, -D / 2 + 0.07, 1.42), m_chrome, vertices=14)
    cyl("HandShower_Body", 0.024, 0.2, (sx, -D / 2 + 0.12, 1.56), m_chrome, rot=(0.28, 0, 0), vertices=20)
    cyl("HandShower_Head", 0.062, 0.03, (sx, -D / 2 + 0.2, 1.68), m_chrome, rot=(0.28, 0, 0), vertices=28)
    # 세면대·수납장·거울
    box("Vanity_Top", (1.04, 0.5, 0.07), (0.78, -D / 2 + 0.26, 0.87), m_white)
    box("Vanity_Cabinet", (0.98, 0.44, 0.5), (0.78, -D / 2 + 0.24, 0.58), m_navy)
    cyl("Basin", 0.19, 0.11, (0.78, -D / 2 + 0.27, 0.95), m_white, vertices=32)
    cyl("Basin_Faucet", 0.014, 0.2, (0.78, -D / 2 + 0.1, 1.05), m_chrome, vertices=16)
    plane("Mirror", (0.98, 1.15), (0.78, -D / 2 + 0.012, 1.68), m_mirror, rot=(math.pi / 2, 0, 0))
    box("Mirror_LED_Top", (1.02, 0.03, 0.025), (0.78, -D / 2 + 0.02, 2.27), m_led)
    box("Mirror_LED_Bottom", (1.02, 0.03, 0.025), (0.78, -D / 2 + 0.02, 1.095), m_led)
    # 배수구·젖은 바닥
    cyl("Drain", 0.075, 0.008, (hx, hz, 0.006), m_dark, vertices=28)
    cyl("Floor_WetPatch", 0.62, 0.004, (hx, hz, 0.004), m_water, vertices=48)
    return [o for o in bpy.context.scene.objects if o.type == "MESH"]


# ----------------------------------------------------------------------------- 03 샤워기
def build_shower():
    """SCENE 02 부속: 샤워기 헤드 어셈블리(레인 디스크·분사판·암·핸드샤워·호스·레버)."""
    reset_scene()
    m_chrome = mat("M_Chrome", "chrome", metallic=1.0, roughness=0.14)
    m_dark = mat("M_Nozzle_Face", "navy", metallic=0.9, roughness=0.3)
    m_pipe = mat("M_Pipe", "pipe", metallic=0.4, roughness=0.3)
    cyl("Shower_Head_Disc", 0.17, 0.025, (0, 0, 0), m_chrome, vertices=48)
    cyl("Shower_Head_Face", 0.155, 0.008, (0, 0, -0.016), m_dark, vertices=48)
    for i in range(9):
        for j in range(9):
            x = (i / 8.0 - 0.5) * 0.26
            y = (j / 8.0 - 0.5) * 0.26
            if math.hypot(x, y) <= 0.14:
                cyl("Nozzle_%d_%d" % (i + 1, j + 1), 0.006, 0.004, (x, y, -0.022), m_pipe, vertices=8)
    cyl("Shower_Arm", 0.018, 0.4, (0, 0, 0.22), m_chrome, vertices=16)
    cyl("Shower_Ceiling_Plate", 0.07, 0.035, (0, 0, 0.43), m_chrome, vertices=24)
    cyl("HandShower_Body", 0.024, 0.2, (0.35, 0, 0), m_chrome, rot=(0, 0.28, 0), vertices=20)
    cyl("HandShower_Head", 0.062, 0.03, (0.33, 0, 0.12), m_chrome, vertices=28)
    for k in range(10):
        t = k / 9.0
        angle = t * math.pi * 2.0
        cyl("Hose_Segment_%02d" % (k + 1), 0.012, 0.16, (0.4 - 0.1 * t, 0.12 * math.sin(angle), -0.3 - 0.3 * t), m_chrome,
            rot=(0.5 * math.cos(angle), 0.9, 0), vertices=10)
    box("Lever_Plate", (0.3, 0.13, 0.06), (-0.35, 0, -0.05), m_chrome)
    box("Lever_Handle", (0.03, 0.04, 0.24), (-0.35, 0.05, 0.08), m_chrome, rot=(0.4, 0, 0))
    return [o for o in bpy.context.scene.objects if o.type == "MESH"]


# ----------------------------------------------------------------------------- 04 배관·물통·펌프
def build_pipeline():
    """SCENE 04/05: 절개 배관(pipe.glb), 계량 물통(tank.glb), 부스터펌프(pump.glb). 세 그룹을 한 .blend에 담고 각각 GLB로 내보낸다."""
    reset_scene()
    m_pipe = mat("M_Pipe_Outer", "pipe", metallic=0.4, roughness=0.32, emission=0.4)
    m_steel = mat("M_Pipe_Steel", "chrome", metallic=0.95, roughness=0.25)
    m_sed = mat("M_Sediment", (0x6B / 255, 0x5A / 255, 0x48 / 255, 1), roughness=0.95)
    m_flow = mat("M_Water_Flow", "flow", roughness=0.05, alpha=0.7, emission=0.4)
    m_glass = mat("M_Tank_Glass", "glass", roughness=0.05, alpha=0.25)
    m_chrome = mat("M_Chrome", "chrome", metallic=1.0, roughness=0.14)
    m_navy = mat("M_Navy", "navy", roughness=0.45)
    m_fac = mat("M_Facility", "facility", roughness=0.85)

    # ---- pipe 그룹 (X축 길이 3.4m, 절개를 위해 상단 제거: CylinderGeometry thetaLength 대신 반원 튜브를 사용하지 않고 받침+내부 표현)
    pipe_objs = []
    pipe_objs.append(cyl("Pipe_Outer", 0.16, 3.4, (0, 0, 0.0), m_pipe, rot=(0, math.pi / 2, 0), vertices=48))
    pipe_objs.append(cyl("Pipe_Inner", 0.125, 3.36, (0, 0, 0.0), m_steel, rot=(0, math.pi / 2, 0), vertices=40))
    pipe_objs.append(cyl("Pipe_Water_Core", 0.105, 3.3, (0, 0, 0.0), m_flow, rot=(0, math.pi / 2, 0), vertices=32))
    pipe_objs.append(box("Pipe_Stand", (3.9, 0.9, 0.05), (0, 0, -0.24), m_fac))
    # 침전물 상태용 별도 오브젝트(앱에서 상태 전환 시 참고)
    pipe_objs.append(cyl("Pipe_Sediment_Ref", 0.065, 2.6, (0, 0, 0.0), m_sed, rot=(0, math.pi / 2, 0), vertices=24))

    # ---- tank 그룹 (아크릴 계량 물통 10L: 반지름 0.17m, 높이 0.5m)
    tank_objs = []
    tank_objs.append(cyl("Tank_Glass", 0.17, 0.5, (4.2, 0, 0.25), m_glass, vertices=48))
    tank_objs.append(cyl("Tank_Base", 0.17, 0.012, (4.2, 0, 0.012), m_chrome, vertices=48))
    tank_objs.append(cyl("Tank_Rim", 0.178, 0.016, (4.2, 0, 0.505), m_chrome, vertices=48))
    tank_objs.append(cyl("Tank_Water", 0.162, 0.2, (4.2, 0, 0.11), m_flow, vertices=40))
    tank_objs.append(cyl("Tank_Faucet_Riser", 0.02, 0.74, (3.78, 0, 0.35), m_chrome, vertices=16))
    tank_objs.append(cyl("Tank_Faucet_Spout", 0.02, 0.32, (3.94, 0, 0.72), m_chrome, rot=(0, math.pi / 2, 0), vertices=16))
    tank_objs.append(cyl("Tank_Table", 0.5, 0.04, (4.2, 0, -0.02), m_navy, vertices=48))

    # ---- pump 그룹 (부스터펌프)
    pump_objs = []
    pump_objs.append(box("Pump_Base", (2.6, 1.8, 0.22), (8.0, 0, 0.11), m_fac))
    pump_objs.append(cyl("Pump_Motor", 0.42, 1.15, (7.45, 0, 0.6), m_navy, rot=(0, math.pi / 2, 0), vertices=24))
    pump_objs.append(cyl("Pump_Volute", 0.55, 0.34, (8.55, 0, 0.6), m_pipe, rot=(math.pi / 2, 0, 0), vertices=28))
    pump_objs.append(cyl("Pump_Suction", 0.16, 0.9, (6.6, 0, 0.6), m_pipe, rot=(0, math.pi / 2, 0), vertices=20))
    pump_objs.append(cyl("Pump_Discharge", 0.14, 1.4, (8.55, 0, 1.45), m_pipe, vertices=20))
    for i in range(6):
        a = i * math.pi / 3
        pump_objs.append(box("Pump_Blade_%d" % (i + 1), (0.42, 0.08, 0.02),
                             (8.55 + 0.22 * math.cos(a), 0.22 * math.sin(a), 0.77), m_chrome, rot=(0, 0, a)))

    all_objs = pipe_objs + tank_objs + pump_objs
    save_blend("pipeline.blend")
    export_glb("pipe.glb", pipe_objs)
    export_glb("tank.glb", tank_objs)
    export_glb("pump.glb", pump_objs)
    return all_objs


def main():
    print("[generate_models] floors =", ARGS.floors, "| out-glb =", ARGS.out_glb, "| out-blend =", ARGS.out_blend)
    objs = build_apartment(ARGS.floors)
    save_blend("apartment.blend")
    export_glb("apartment.glb", objs)

    objs = build_bathroom()
    save_blend("bathroom.blend")
    export_glb("bathroom.glb", objs)

    objs = build_shower()
    save_blend("shower.blend")
    export_glb("shower.glb", objs)

    build_pipeline()
    print("[generate_models] 완료 — .blend 4개, .glb 6개를 생성했습니다.")


if __name__ == "__main__":
    ARGS = parse_args()
    main()
