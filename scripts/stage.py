"""첫 화면의 거리를 통째로 Blender(bpy)에 세우고, 카메라 하나와 조명 하나로 그려 겹겹이 나눈다.
사용: python scripts/stage.py <bend|gate|hill|tall|step> [--draft] [--only=이름,이름]   → public/stage/<구도>/*.webp, lib/stage.json
plate: 먼 동네와 길(건물이 비치고 그림자가 진 모습), bare: 건물이 모두 무너진 자리, b0~9: 건물 한 채씩, front: 가로수·가로등·세워 둔 차, foe: 악당, ride: 지나가는 차
간판은 글자 없이 켜진 판만 그리고, 판의 네 변을 stage.json에 적어 화면에서 이름을 얹는다."""
import json, math, pathlib, random, sys, tempfile
import bpy, numpy as np
from mathutils import Matrix, Vector
from PIL import Image
import characters
from kit import LOOKS, ROOT, Kit, Mats, building, car, tree

NAME = sys.argv[1]; DRAFT = '--draft' in sys.argv; ONLY = next((a[7:].split(',') for a in sys.argv if a.startswith('--only=')), None)
OUT = ROOT / 'public' / 'stage' / NAME; OUT.mkdir(parents=True, exist_ok=True); TMP = pathlib.Path(tempfile.mkdtemp())
AIR = np.array([.030, .042, .056])  # 먼 곳이 잠기는 밤공기
D = 15.0  # 카메라에서 y=0까지. 카메라는 늘 정면을 보므로 세로선이 서고, 정면을 보는 간판은 화면에서도 반듯한 네모다
# 자리 하나: x, y(깊이), 돌린 각도(도), 폭, 깊이, 높이, 벽 모양, 간판 색, 간판 x(건물 폭의 비율)
PLANS = {
    'bend': dict(size=(1920, 1200), width=19.2, eye=1.5, horizon=.575, foe=(5.9, 9.5, 7.3, 2.5), lots=[
        (-8.25, -.2, 20, 2.0, 2.0, 3.0, 7, 0, .0), (-6.2, .5, 16, 1.95, 2.0, 4.0, 4, 1, .16), (-4.2, 1.0, 10, 1.9, 2.0, 5.0, 1, 2, .14), (-2.2, 1.3, 4, 1.95, 2.0, 6.0, 9, 0, .1), (-.2, 1.4, 0, 1.95, 2.0, 5.5, 2, 1, .0),
        (1.8, 1.3, -4, 1.9, 2.0, 4.5, 5, 2, -.1), (3.75, 1.0, -9, 1.85, 2.0, 3.5, 0, 0, -.12), (5.55, .6, -14, 1.75, 2.0, 3.0, 8, 1, -.14), (7.2, .0, -18, 1.7, 2.0, 3.5, 5, 2, -.14), (8.75, -.7, -22, 1.6, 2.0, 2.5, 3, 0, .0)]),
    'gate': dict(size=(1920, 1200), width=19.2, eye=1.5, horizon=.575, foe=(.1, 10, 7.6, 2.3), lots=[
        (-8.3, -.6, 24, 2.1, 2.0, 3.5, 1, 2, .0), (-6.35, .7, 26, 2.0, 2.0, 4.5, 7, 0, .22), (-4.75, 2.2, 28, 2.0, 2.0, 5.0, 2, 1, .24), (-3.3, 3.9, 28, 2.0, 2.0, 6.0, 5, 2, .26), (-1.95, 5.6, 26, 2.0, 2.0, 6.5, 9, 0, .26),
        (2.15, 5.6, -26, 2.0, 2.0, 7.0, 0, 1, -.26), (3.5, 3.9, -28, 2.0, 2.0, 6.0, 4, 2, -.26), (4.95, 2.2, -28, 2.0, 2.0, 5.5, 3, 0, -.24), (6.5, .7, -26, 2.0, 2.0, 4.0, 5, 1, -.22), (8.4, -.6, -24, 2.1, 2.0, 3.0, 8, 2, .0)]),
    'hill': dict(size=(1920, 1200), width=19.2, eye=1.5, horizon=.575, foe=(-4.7, 11, 8.7, 2.5), lots=[
        (-7.7, 0, 9, 2.5, 2.0, 2.5, 8, 1, .0), (-5.85, 3.4, 6, 2.2, 2.0, 5.5, 3, 0, -.05), (-4.0, .2, 5, 2.5, 2.0, 3.0, 1, 2, .0), (-1.95, 3.6, 2, 2.3, 2.0, 7.0, 0, 1, .0), (-.1, .3, 0, 2.5, 2.0, 2.5, 7, 0, .0),
        (2.3, 3.6, -2, 2.3, 2.0, 7.5, 5, 2, -.05), (3.9, .2, -5, 2.5, 2.0, 3.0, 6, 1, .0), (6.3, 3.4, -6, 2.3, 2.0, 7.0, 2, 0, -.05), (7.7, 0, -9, 2.4, 2.0, 3.0, 5, 2, .0), (10.0, 3.2, -9, 2.3, 2.0, 6.5, 9, 1, -.3)]),
    'tall': dict(size=(1170, 1500), width=12.0, eye=1.4, horizon=.64, foe=(.2, 9.5, 11.3, 2.45), lots=[
        (-4.85, 0, 7, 2.2, 2.0, 3.0, 7, 0, .0), (-4.0, 3.4, 5, 2.3, 2.0, 6.5, 2, 1, .0), (-2.45, .2, 4, 2.2, 2.0, 3.5, 1, 2, .0), (-1.45, 3.6, 2, 2.2, 2.0, 7.0, 0, 0, .0), (0, .3, 0, 2.2, 2.0, 3.0, 4, 1, .0),
        (1.3, 3.6, -2, 2.2, 2.0, 7.5, 5, 2, .0), (2.45, .2, -4, 2.2, 2.0, 3.5, 6, 0, .0), (3.85, 3.4, -5, 2.2, 2.0, 7.0, 9, 1, .0), (4.85, 0, -7, 2.2, 2.0, 3.0, 8, 2, .0), (6.35, 3.2, -6, 2.2, 2.0, 6.5, 3, 0, -.15)]),
}
P = PLANS[NAME]; WIDE = NAME != 'tall'; K = .5 if DRAFT else 4 / 3 if WIDE else 1.0; W, H = round(P['size'][0] * K), round(P['size'][1] * K)  # 가로 화면은 큰 모니터에 맞춰 2560픽셀

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 7; sc.render.film_transparent = True; sc.render.use_persistent_data = True
sc.render.resolution_x, sc.render.resolution_y = W, H; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.color_mode = 'RGBA'
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.location = (0, -D, P['eye']); co.rotation_euler = (math.pi / 2, 0, 0); cam.sensor_fit = 'HORIZONTAL'; cam.angle = 2 * math.atan(P['width'] / 2 / D)
cam.shift_y = (P['horizon'] - .5) * H / W; cam.clip_end = 300
def px(x, y, z): k = D / (D + y) / P['width']; return .5 + x * k, P['horizon'] - (z - P['eye']) * k * W / H  # 화면 비율(0~1)
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; BG = wd.node_tree.nodes['Background']; BG.inputs[0].default_value = (.06, .09, .14, 1); BG.inputs[1].default_value = 1.1
def lamp(kind, loc, rot, col, e, **kw):
    l = bpy.data.lights.new('l', kind); l.energy = e; l.color = col; [setattr(l, k, v) for k, v in kw.items()]; o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(o); return o
lamp('SUN', (0, 0, 9), (52, 0, -48), (.62, .76, 1), 2.1, angle=.05)   # 왼쪽 앞 위의 달
lamp('SUN', (0, 0, 9), (74, 0, 118), (1, .42, .2), 1.3, angle=.3)     # 악당 쪽에서 넘어오는 붉은 빛: 지붕과 옆면의 가장자리

M = Mats(); steel = M('7d8285', .45, .7); dark = M('14181b', .25, .3); walk = M('8b8678', .62, grime=.45, tile=(.5, .5, 0)); curb = M('a8a292', .6, grime=.3); paint = M('d9d4c2', .5, grime=.45); yellow = M('d8a520', .5, grime=.4)
on, off = M.picture(M.rooms, 1.9, .05, .1), M.picture(M.rooms, 0, .05, .06); shop, board = M.picture(M.rooms, 3.2, .1), M.picture(M.boards, 1.3, .5, .4); far_on = M.picture(M.rooms, 1.1, .05, .1)
def acrylic(color, e):  # 안에 형광등 두 줄이 든 아크릴 간판. 등이 지나는 곳은 밝고 가장자리는 어둡다
    m = bpy.data.materials.new('acrylic'); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes.new, nt.links.new; p = nt.nodes['Principled BSDF']; c = [*[(v / 255) ** 2.2 for v in bytes.fromhex(color)], 1]; p.inputs['Base Color'].default_value = [*[v * .45 for v in c[:3]], 1]; p.inputs['Emission Color'].default_value = c; p.inputs['Roughness'].default_value = .22
    uv, xyz = N('ShaderNodeUVMap'), N('ShaderNodeSeparateXYZ'); L(uv.outputs[0], xyz.inputs[0])
    def math_(op, a, b): n = N('ShaderNodeMath'); n.operation = op; [L(v, n.inputs[i]) if hasattr(v, 'links') else setattr(n.inputs[i], 'default_value', v) for i, v in enumerate((a, b)) if v is not None]; return n.outputs[0]
    def near(v, at, w): d = math_('DIVIDE', math_('ABSOLUTE', math_('SUBTRACT', v, at), None), w); return math_('MAXIMUM', math_('SUBTRACT', 1, math_('MULTIPLY', d, d)), 0)
    x, z = xyz.outputs[0], xyz.outputs[1]; tubes = math_('MAXIMUM', near(x, .27, .36), near(x, .73, .36)); ends = math_('MINIMUM', math_('MULTIPLY', math_('SUBTRACT', .5, math_('ABSOLUTE', math_('SUBTRACT', z, .5), None)), 14), 1); dust = N('ShaderNodeTexNoise'); dust.inputs['Scale'].default_value = 5; dust.inputs['Detail'].default_value = 6; L(N('ShaderNodeTexCoord').outputs['Object'], dust.inputs['Vector'])
    L(math_('MULTIPLY', math_('MULTIPLY', math_('ADD', math_('MULTIPLY', math_('MULTIPLY', tubes, ends), 1.35), .42), math_('ADD', math_('MULTIPLY', dust.outputs['Fac'], .5), .75)), e), p.inputs['Emission Strength']); return m
panels = [acrylic(c, e) for c, e in (('efd59c', .3), ('17603c', .38), ('a82813', .46))]  # 상아색, 초록, 빨강
def wet(color):  # 군데군데 물이 고인 아스팔트
    m = bpy.data.materials.new('wet'); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes.new, nt.links.new; p = nt.nodes['Principled BSDF']; c = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .45; n.inputs['Detail'].default_value = 7; r = N('ShaderNodeMapRange')
    L(c.outputs['Object'], n.inputs['Vector']); L(n.outputs['Fac'], r.inputs['Value']); r.inputs['From Min'].default_value, r.inputs['From Max'].default_value, r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = .42, .62, .06, .42; L(r.outputs[0], p.inputs['Roughness'])
    g = N('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 42; g.inputs['Detail'].default_value = 4; L(c.outputs['Object'], g.inputs['Vector']); b = N('ShaderNodeBump'); b.inputs['Strength'].default_value = .16; b.inputs['Distance'].default_value = .01; L(g.outputs['Fac'], b.inputs['Height']); L(b.outputs[0], p.inputs['Normal'])
    p.inputs['Base Color'].default_value = [*[(v / 255) ** 2.2 for v in bytes.fromhex(color)], 1]; p.inputs['IOR'].default_value = 1.5; return m
tar = wet('2b2f32')

# ── 건물 열 채와 무너진 자리
whole, wreck, lots = [], [], []
for i, (x, y, rot, w, d, h, look, tint, sx) in enumerate(P['lots']):
    r = random.Random(60 + i); k = Kit(); at = k.at = Matrix.Translation((x, y + d / 2, .06)) @ Matrix.Rotation(math.radians(rot), 4, 'Z')
    top = building(k, M, r, w, d, h, look, lambda: on if r.random() < .38 else off, shop, board); k.at = Matrix()
    c = at @ Vector((sx * w, -d / 2, 0)); sw, room = .6 if WIDE else .96, top - 1.22; sh = min(2.5 if WIDE else 2.35, room) if NAME != 'hill' or y < 2.5 else 1.88; s1 = top - .12; s0 = s1 - sh; sy = c.y - .42
    k.box(dark, c.x - sw / 2 - .04, c.x + sw / 2 + .04, sy, sy + .16, s0 - .04, s1 + .04); k.add(panels[tint], [(c.x - sw / 2, sy - .012, s0), (c.x + sw / 2, sy - .012, s0), (c.x + sw / 2, sy - .012, s1), (c.x - sw / 2, sy - .012, s1)], [(0, 1, 2, 3)], [(0, 0), (1, 0), (1, 1), (0, 1)]); [k.box(steel, c.x + e * (sw / 2 + .02) - .012, c.x + e * (sw / 2 + .02) + .012, sy - .03, sy, s0 - .02, s1 + .02) for e in (-1, 1)]; [k.box(steel, c.x - sw / 2 - .03, c.x + sw / 2 + .03, sy - .03, sy, z - .012, z + .012) for z in (s0 - .02, s1 + .02)]
    for z in (s0 + .25, s1 - .25): k.box(steel, c.x - .03, c.x + .03, sy + .1, c.y + .3, z - .025, z + .025)
    whole.append(k.build()); a, b = px(c.x - sw / 2, sy - .012, s1), px(c.x + sw / 2, sy - .012, s0); lots.append(dict(x=x, y=y, w=w, d=d, h=top, at=at, c=px(x, y, 0), sign=[*a, b[0] - a[0], b[1] - a[1]], tint=tint))
    k = Kit(); k.at = at; col, tile, trim, _ = LOOKS[look]; Wm, B = M(col, .9, grime=.5, tile=tile), M(trim, .85, grime=.5); hw, hd = w / 2, d / 2; q = random.Random(200 + i)
    for s in range(8): u = -hw + s * w / 8; k.box(Wm, u, u + w / 8 + .01, hd - .12, hd, 0, q.uniform(.3, 1.3) * (1 - s / 12))
    for s in range(5): v = -hd + s * d / 5; k.box(Wm, -hw, -hw + .12, v, v + d / 5 + .01, 0, q.uniform(.1, .8))
    for s in range(560):
        u, v = q.gauss(0, hw * .55), q.gauss(0, hd * .5); hill = .95 * math.exp(-(u / hw) ** 2 * 1.4 - (v / hd) ** 2 * 1.4); e = .025 + .22 * q.random() ** 3; k.at = at @ Matrix.Translation((u, v, q.random() * hill)) @ Matrix.Rotation(q.uniform(0, 6), 4, Vector((q.random(), q.random(), q.random())).normalized())
        k.box(q.choice([Wm, Wm, B, M('6b665b', .95, grime=.5)]), -e, e, -e * .7, e * .7, -e * .25, e * .25)
    k.at = at
    for s in range(18): u, v = q.uniform(-hw, hw) * .7, q.uniform(-hd, hd) * .7; k.rod(M('7a4f35', .6, .5), (u, v, .2), (u + q.uniform(-.2, .2), v + q.uniform(-.2, .2), q.uniform(.6, 1.1)), .012)
    wreck.append(k.build())

# ── 길
ground = Kit(); ground.box(tar, -60, 60, -14, 90, -.3, -.12)
ground.box(walk, -40, 40, -1.75, 14, -.2, 0) if NAME != 'gate' else None
if NAME == 'gate':  # 가운데로 길이 뻗는다
    for e in (-1, 1): pts = [(e * 40, -2.4), (e * 7.0, -2.4), (e * .95, 6.2), (e * .95, 60), (e * 40, 60)]; pts = pts if e < 0 else pts[::-1]; ground.add(walk, [(a, b, 0) for a, b in pts] + [(a, b, -.2) for a, b in pts], [tuple(range(5)[::-1])] + [(n, (n + 1) % 5, 5 + (n + 1) % 5, 5 + n) for n in range(5)], [(a, b) for a, b in pts[::-1]] + [(0, 0)] * 20)
    for n in range(16): ground.box(yellow, -.03, .03, -3 + n * 1.3, -2.3 + n * 1.3, -.12, -.117)
    for n in range(13): ground.box(paint, -4.6 + n * .74, -4.2 + n * .74, -3.5, -2.5, -.12, -.116)
else:
    for n in range(-22, 22): ground.box(curb, n * 1.5 + .01, n * 1.5 + 1.49, -1.92, -1.75, -.2, .015)
    ground.box(paint, -40, 40, -2.2, -2.12, -.12, -.117)
    for n in range(10): ground.box(paint, (-7.6 if NAME != 'hill' else 4.6) + n * .5, (-7.32 if NAME != 'hill' else 4.88) + n * .5, -6.6, -2.4, -.12, -.116)
ground.box(yellow, -40, 40, -5.0, -4.93, -.12, -.117); ground.box(yellow, -40, 40, -5.16, -5.09, -.12, -.117)
ground.build()

# ── 먼 동네: 같은 거리 뒤로 이어지는 낮은 지붕들
r = random.Random(11); town = Kit()
for row, y in enumerate((7.5, 11, 15, 20, 26, 33, 41)):
    if NAME == 'gate' and row < 1: continue
    for n in range(-9 - row * 2, 10 + row * 2):
        x = n * 2.7 + r.uniform(-.5, .5)
        if NAME == 'gate' and abs(x) < 2.3: continue
        town.at = Matrix.Translation((x, y + 1 + r.uniform(-.4, .4), 0)) @ Matrix.Rotation(r.uniform(-.15, .15), 4, 'Z'); lively = r.random() < .5
        building(town, M, r, r.uniform(1.8, 2.5), 2, r.choice((1.5, 2, 2, 2.5, 3)) + row * .42 + (2.5 if r.random() < .1 and row > 2 else 0), r.randrange(10), lambda: far_on if r.random() < (.3 if lively else .1) else off, fine=row < 2, ground=row < 1)
town.at = Matrix(); town.build()

# ── 길가의 물건. 건물 사이 틈에만 세워 간판을 가로지르지 않는다
front = Kit(); r = random.Random(3); head, tail = M('fff1d6', emit=9.), M('ff2a18', emit=5.); paints = [M(c, .22, .3) for c in ('b9bcbd', '2a2d31', '7e1f1a', 'd8d5cb', 'c77f1c')]
near = sorted([l for l in lots if l['y'] < 2.5], key=lambda l: l['x']); gaps = [((a['x'] + a['w'] / 2 + b['x'] - b['w'] / 2) / 2 * (D - 1.35) / (D + (a['y'] + b['y']) / 2), 0) for a, b in zip(near, near[1:])]  # 카메라에서 보아 틈과 겹치는 자리
def post(x, y):  # 가로등
    front.tube(steel, x, y, 0, 2.15, .03, 10, .02); front.rod(steel, (x, y, 2.13), (x, y - .5, 2.2), .016); front.box(dark, x - .09, x + .09, y - .62, y - .38, 2.19, 2.24); front.box(M('ffc27a', emit=16.), x - .07, x + .07, y - .6, y - .4, 2.18, 2.19)
    lamp('SPOT', (x, y - .5, 2.15), (0, 0, 0), (1, .64, .32), 170, spot_size=2.5, spot_blend=.9, shadow_soft_size=.08)
for n, (x, y) in enumerate(gaps if NAME != 'gate' else []):
    if n % 3 == 1: post(x, -1.35)
    elif n % 3 == 0: tree(front, M, r, x, -1.3, 0, .82)
    else: front.box(M('2f5d46', .6, grime=.4), x - .16, x + .16, -1.45, -1.2, 0, .3); front.box(M('5a5d58', .6, grime=.4), x + .22, x + .42, -1.42, -1.22, 0, .42)
if NAME == 'gate':
    for e in (-1, 1): post(e * 6.3, -1.6); post(e * 3.55, 2.1); tree(front, M, r, e * 8.9, -2.0, 0, 1.1); tree(front, M, r, e * 4.75, .5, 0, 1.0); post(e * 1.15, 6.0)
    car(front, M, r, -.55, 3.4, -.12, -math.pi / 2, paints[0], head, tail); car(front, M, r, .55, 1.2, -.12, math.pi / 2, paints[2], head, tail)
spots = {'bend': (-6.9, -2.9, 2.6, 7.4), 'hill': (-8.2, -1.6, 1.7), 'tall': (-4.4, 2.9), 'gate': ()}[NAME]
for n, x in enumerate(spots): car(front, M, r, x, -2.55, -.12, 0 if n % 2 else math.pi, paints[n % 5], head if n == 1 else None, tail if n == 1 else None)
things = front.build()
ride = Kit(); car(ride, M, random.Random(21), 0, -4.2, -.12, 0, M('d8a11e', .22, .25), head, tail, True); rides = ride.build()
beam = lamp('SPOT', (.42, -4.2, .05), (80, 0, -90), (1, .9, .7), 60, spot_size=.9, spot_blend=.7, shadow_soft_size=.03)

# ── 악당: 통신 화면의 그 모습 그대로 동네 뒤에 선다
before = set(bpy.data.objects); characters.foe(); bpy.data.materials['cloth'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.016, .014, .016, 1); fx, fy, fz, fs = P['foe']; foes = [o for o in bpy.data.objects if o not in before]; turn = Matrix.Translation((fx, fy, fz)) @ Matrix.Rotation(math.radians(-10 if fx > 0 else 12 if fx < 0 else 0), 4, 'Z') @ Matrix.Scale(fs, 4)
bpy.context.view_layer.update()
for o in foes: o.matrix_world = turn @ o.matrix_world
glow = [lamp('SPOT', (fx - 5, fy - 9, fz + .4), (90, 0, -29), (1, .62, .4), 9000, spot_size=.55, spot_blend=.6, shadow_soft_size=1.2), lamp('AREA', (fx + 4.5, fy + 2.5, fz + 1.5), (80, 0, 118), (1, .25, .1), 2600, size=2), lamp('AREA', (fx - 4.5, fy + 2.5, fz + 2), (80, 0, -118), (.55, .7, 1), 480, size=2)]  # 거리의 불빛을 아래에서, 가장자리 빛을 뒤에서

# ── 그리기
def show(objs, render=True, camera=True):
    for o in objs: o.hide_render = not render; o.visible_camera = camera
def render(name, samples, box=None):
    sc.cycles.samples = 12 if DRAFT else samples; sc.render.use_border = sc.render.use_crop_to_border = bool(box)
    if box: sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = box[0] / W + .3 / W, box[2] / W + .3 / W, 1 - box[3] / H + .3 / H, 1 - box[1] / H + .3 / H
    sc.render.filepath = str(TMP / name); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(str(TMP / f'{name}.exr')); w, h = im.size; a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]; bpy.data.images.remove(im); return a
def tone(a): a = np.clip(a, 0, None) * 1.9; return np.clip((a * (2.51 * a + .03)) / (a * (2.43 * a + .59) + .14), 0, 1) ** (1 / 2.2)
def halo(c):  # 불빛 둘레의 번짐
    h, w = c.shape[:2]; fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]; f = np.fft.rfft2(np.clip(c - .8, 0, 5), axes=(0, 1)); k = sum(g * np.exp(-2 * (math.pi * s * K) ** 2 * (fx ** 2 + fy ** 2)) for s, g in ((3, .08), (11, .08), (34, .07))); return np.maximum(0, np.fft.irfft2(f * k[..., None], s=(h, w), axes=(0, 1)))
def save(name, a, far=0., q=84, soft=True, sink=0.):
    """a는 알파가 곱해진 선형 RGBA. 색을 눌러 담고, 번진 빛은 반투명한 빛으로 덧붙인다"""
    al = np.clip(a[..., 3:], 0, 1); c = a[..., :3] / np.maximum(al, 1e-4) * (1 - far) + AIR * far; g = tone(halo(a[..., :3]) * (1 - far)) * .9; g = g * edge(*g.shape[:2]) if soft else g; g = np.where(g < .012, 0, g); col = tone(c) * al; ga = g.max(2, keepdims=True); out = al + (1 - al) * ga; rgb = np.where(al > .999, col + g * (1 - col), (col + g * (1 - al * .5)) / np.maximum(out, 1e-4))
    if sink: out = out * np.clip((1 - np.linspace(0, 1, len(out))) / sink, 0, 1)[:, None, None]  # 아래쪽은 먼지 속으로 잠긴다
    Image.fromarray((np.clip(np.concatenate([rgb, out], 2), 0, 1) * 255 + .5).astype('uint8')).save(OUT / f'{name}.webp', quality=q, method=6)
def edge(h, w): n = 46 * K; return (np.clip(np.minimum(np.arange(w), np.arange(w)[::-1]) / n, 0, 1)[None] * np.clip(np.minimum(np.arange(h), np.arange(h)[::-1]) / n, 0, 1)[:, None])[..., None]
def fog(dist): return np.clip(1 - np.exp(-np.maximum(0, dist - D - 3) / 30), 0, .94)
def want(n): return not ONLY or n in ONLY
def clip(x0, y0, x1, y1): return [round(max(0, min(W, x0 * W))), round(max(0, min(H, y0 * H))), round(max(0, min(W, x1 * W))), round(max(0, min(H, y1 * H)))]
every = [o for l in whole for o in l]; ruins = [o for l in wreck for o in l]; base = [o for o in sc.objects if o.type == 'MESH' and o not in every and o not in ruins and o not in things and o not in rides and o not in foes]
def foe_lights(v):
    for o in glow: o.hide_render = not v
show(ruins, False); show(rides, False); beam.hide_render = True; show(foes, False); foe_lights(False)
file = ROOT / 'lib' / 'stage.json'; book = json.loads(file.read_text()) if file.exists() else {}; info = dict(size=P['size'], lots=[], foe=None)
if want('plate') or want('bare'):
    g = bpy.data.materials.new('g'); g.use_nodes = True; nt = g.node_tree; nt.nodes.clear(); c = nt.nodes.new('ShaderNodeCameraData'); e = nt.nodes.new('ShaderNodeEmission'); o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(c.outputs['View Distance'], e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0])
    show(every, False); show(things, False); sc.view_layers[0].material_override = g; sc.cycles.use_denoising = False; z = render('depth', 6); sc.view_layers[0].material_override = None; sc.cycles.use_denoising = True; far = fog(z[..., :1] / np.maximum(z[..., 3:], .01)); far = np.where(z[..., 3:] < .02, 1, far)
    if want('plate'): show(every, True, False); show(things, True, False); save('plate', render('plate', 64), far, 86, False)
    if want('bare'): show(every, False); show(things, True, False); show(ruins, True); save('bare', render('bare', 48), far, 84, False); show(ruins, False)
show(base, True, False)
show(every, True, False); show(things, True, False)
for i, l in enumerate(lots):
    s = l['sign']; left, right = px(l['x'] - l['w'] * .86 - .3, l['y'] - .5, 0)[0], px(l['x'] + l['w'] * .86 + .3, l['y'] - .5, 0)[0]; b = clip(min(left, s[0] - .012), px(0, l['y'] - .5, l['h'] + 1.45)[1], max(right, s[0] + s[2] + .012), px(0, l['y'] - .4, -.02)[1])
    if want(f'b{i}'): show(every, False); show(whole[i], True, True); save(f'b{i}', render(f'b{i}', 56, b), float(fog(D + l['y'])), 86); show(every, True, False)  # 이웃을 치우고 그린다. 무너진 뒤에 옆면이 새까맣게 남지 않게
    info['lots'].append(dict(box=[b[0] / W, b[1] / H, (b[2] - b[0]) / W, (b[3] - b[1]) / H], sign=s, tint=l['tint'], x=l['c'][0], foot=l['c'][1], deep=l['y'], tall=l['h'] * D / (D + l['y'])))
if want('front'): show(things, True, True); save('front', render('front', 48), 0., 84, False); show(things, True, False)
a, b = px(-.95, -4.2, .6), px(2.6, -4.2, -.45); rb = clip(a[0], a[1], b[0], b[1]); info['ride'] = [rb[0] / W, rb[1] / H, (rb[2] - rb[0]) / W, (rb[3] - rb[1]) / H]
if want('ride'): show(every, False); show(rides, True, True); beam.hide_render = False; save('ride', render('ride', 64, rb), 0., 84); show(rides, False); beam.hide_render = True
k = fs; a, b = px(fx - 2.3 * k, fy, fz + 2.0 * k), px(fx + 2.3 * k, fy, fz - 2.4 * k); fb = clip(a[0], a[1], b[0], b[1]); info['foe'] = [fb[0] / W, fb[1] / H, (fb[2] - fb[0]) / W, (fb[3] - fb[1]) / H]
if want('foe'): show(every, False); show(foes, True, True); foe_lights(True); save('foe', render('foe', 90, fb), .1, 86, True, .5)
trim = lambda v: {k: trim(x) for k, x in v.items()} if isinstance(v, dict) else [trim(x) for x in v] if isinstance(v, (list, tuple)) else round(v, 4) if isinstance(v, float) else v
book[NAME] = trim(info)
file.write_text(json.dumps(book)); print('끝', NAME, sum(f.stat().st_size for f in OUT.glob('*.webp')) // 1024, 'KB')
