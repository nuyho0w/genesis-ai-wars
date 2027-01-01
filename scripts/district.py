"""작전판의 동네를 Blender(bpy)로 모델링해 public/district와 lib/district.json에 넣는다.
사용: python scripts/district.py [--draft]   (numpy, Pillow 필요)
base: 전기가 나간 동네 전체. lit0~13: 그 건물의 불만 켠 그림(검은 바탕, 화면에서 더한다). ruin0~13: 그 건물이 무너진 자리를 덮는 그림."""
import json, math, pathlib, random, sys, tempfile
import bpy, numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'district'; OUT.mkdir(exist_ok=True)
DRAFT = '--draft' in sys.argv
TMP = pathlib.Path(tempfile.mkdtemp())
# 화면 좌표는 작전판 SVG(1000×700)와 같다. 그림은 그보다 넓게 그려 어떤 화면 비율에서도 가장자리가 빈 채 보이지 않는다.
VIEW = (-300, -225, 1600, 1060); K = 0.55 if DRAFT else 1.25
LOTS, R, FLOOR = 14, 10.0, 0.5
HAZE = np.array([0.052, 0.070, 0.088])

def rgb(h): return (*[(v / 255) ** 2.2 for v in bytes.fromhex(h)], 1)
def mat(color, rough=.8, metal=0., emit=0., grime=0., bump=0.):
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = rgb(color); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    if emit: p.inputs['Emission Color'].default_value = rgb(color); p.inputs['Emission Strength'].default_value = emit
    if grime or bump:
        co = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.7; n.inputs['Detail'].default_value = 10; n.inputs['Roughness'].default_value = .68
        nt.links.new(co.outputs['Object'], n.inputs['Vector'])
        if grime:
            r = nt.nodes.new('ShaderNodeValToRGB'); c = rgb(color); r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .68
            r.color_ramp.elements[0].color = (*[v * (1 - grime) for v in c[:3]], 1); r.color_ramp.elements[1].color = (*[min(1, v * (1 + grime * .5)) for v in c[:3]], 1)
            nt.links.new(n.outputs['Fac'], r.inputs['Fac']); nt.links.new(r.outputs['Color'], p.inputs['Base Color'])
        if bump:
            n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 3.2; n2.inputs['Detail'].default_value = 5; nt.links.new(co.outputs['Object'], n2.inputs['Vector'])
            b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .05
            nt.links.new(n2.outputs['Fac'], b.inputs['Height']); nt.links.new(b.outputs['Normal'], p.inputs['Normal'])
    return m

class Kit:
    """재질마다 상자를 모아 메시 하나로 만든다. at으로 건물의 자리와 방향을 정한다."""
    def __init__(s): s.parts = {}; s.at = Matrix()
    def box(s, m, x0, x1, y0, y1, z0, z1):
        v, f = s.parts.setdefault(m, ([], [])); b = len(v)
        v += [tuple(s.at @ Vector((x, y, z))) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        f += [tuple(b + i for i in q) for q in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
    def build(s):
        objs = []
        for m, (v, f) in s.parts.items():
            me = bpy.data.meshes.new('k'); me.from_pydata(v, [], f); me.materials.append(m)
            o = bpy.data.objects.new('k', me); bpy.context.collection.objects.link(o); objs.append(o)
        return objs

def disc(m, r0, r1, z, sides=160, a0=0, a1=math.tau):
    v, f = [], []
    for i in range(sides + 1):
        a = a0 + (a1 - a0) * i / sides; v += [(r0 * math.cos(a), r0 * math.sin(a), z), (r1 * math.cos(a), r1 * math.sin(a), z)]
        if i: f.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
    me = bpy.data.meshes.new('d'); me.from_pydata(v, [], f); me.materials.append(m); o = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(o); return o

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6
sc.render.resolution_x, sc.render.resolution_y = round(VIEW[2] * K), round(VIEW[3] * K)
sc.view_settings.view_transform = 'Raw'; sc.view_layers[0].use_pass_mist = True
sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER' if False else 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.color_mode = 'RGBA'
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
PITCH, DIST = .62, 3.2 * R
co.location = (0, -DIST * math.cos(PITCH), DIST * math.sin(PITCH)); co.rotation_euler = (math.pi / 2 - PITCH, 0, 0)
cam.angle = 2 * math.atan(VIEW[2] / 2 / (370 * 3.2)); cam.clip_end = 400
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; BG = wd.node_tree.nodes['Background']
def sun(rot, col, e, angle):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = col; l.angle = angle; o = bpy.data.objects.new('s', l); o.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(o); return o

# ── 재질
asphalt = mat('3a3d40', .55, grime=.45, bump=.25); road = mat('4a4d50', .42, grime=.35, bump=.2); walk = mat('8b877c', .85, grime=.35); plaza = mat('75705f', .8, grime=.4)
paint = mat('d9d4c2', .7, grime=.35); yellow = mat('d8a520', .7, grime=.35); steel = mat('7d8285', .45, .7); duct = mat('b5b2a6', .6, grime=.3); dark = mat('14181b', .1, .2)
water = mat('0a1216', .06, bump=.16); leaf = mat('26352a', .95, grime=.5); trunk = mat('41352a', .95)
tank = [mat(c, .5, grime=.25) for c in ('d9a21b', '2f6f9e', 'c9c4b4')]; awning = [mat(c, .8, grime=.3) for c in ('a83222', '2c5a47', '30507a', 'b98d2b')]
WALL = [('a89f8b', 'c8bfa9'), ('7a4434', '96705c'), ('979a92', 'bdbfb6'), ('c4b898', '938870'), ('67625a', '8b8579'), ('97775d', 'b79e82'), ('8a8d84', 'aeb0a5'), ('b3a487', '7f7461')]
wall = [(mat(a, .88, grime=.38), mat(b, .8, grime=.3)) for a, b in WALL]
far_lit = [mat('ffb45e', emit=1.9), mat('ffd9a0', emit=1.2), mat('ffc98a', emit=.6), mat('bcd6e6', emit=.7)]; lamp_hot = mat('ffc27a', emit=70)
roofs = [mat(c, .75, grime=.45) for c in ('3f7356', '4a7d62', '37664d', '8a8578', '6d6a62')]  # 옥상 방수 페인트
glows = [dict(warm=mat('ffb561'), pale=mat('ffe3b8'), cool=mat('cfe6ee'), shop=mat('fff0d2'), sign=mat(('ff5a36', '3fb3ff', '46d184', 'ffd23f', 'ff7aa8', 'f4f1e6', 'ff8a2b')[i % 7])) for i in range(LOTS)]
POWER = dict(warm=2.5, pale=1.5, cool=1.3, shop=5.5, sign=6.0)
for i, g in enumerate(glows):  # 꺼진 유리. 켤 때만 빛난다
    for k, m in g.items():
        p = m.node_tree.nodes['Principled BSDF']; p.inputs['Emission Color'].default_value = p.inputs['Base Color'].default_value
        c = p.inputs['Base Color'].default_value; p.inputs['Base Color'].default_value = (.012, .016, .02, 1) if k != 'sign' else (*[v * .35 for v in c[:3]], 1); p.inputs['Roughness'].default_value = .12 if k != 'sign' else .5; p.inputs['Emission Strength'].default_value = 0

def building(k, rnd, i, w, d, h, style, glass, sign=None, shop=None, fine=True):
    W, B = wall[style % len(wall)]; n = max(2, round(h / FLOOR)); h = n * FLOOR
    k.box(W, -w / 2, w / 2, -d / 2, d / 2, 0, h)
    kind = ('grid', 'band', 'punch', 'bay')[(style * 3 + i) % 4]
    for side in range(4):
        keep = k.at; k.at = keep @ Matrix.Rotation(side * math.pi / 2, 4, 'Z'); W2, D2 = (w, d) if side % 2 == 0 else (d, w); y = -D2 / 2; cols = max(2, round(W2 / .46))
        for f in range(n):
            z = f * FLOOR
            if f == 0 and side in (0, 1) and fine:  # 1층 가게: 유리문, 차양, 가로 간판
                k.box(shop or dark, -W2 / 2 + .12, W2 / 2 - .12, y - .012, y + .02, .05, .34)
                for c in range(5): x = -W2 / 2 + .12 + c * (W2 - .24) / 4; k.box(steel, x - .012, x + .012, y - .03, y, .03, .36)
                k.box(rnd.choice(awning), -W2 / 2 + .05, W2 / 2 - .05, y - .2, y, .335, .36); k.box(sign or W, -W2 / 2 + .1, W2 / 2 - .1, y - .055, y, .375, .495)
                continue
            if kind == 'band':
                for c in range(cols): a = -W2 / 2 + .08 + c * (W2 - .16) / cols; k.box(glass(), a + .012, a + (W2 - .16) / cols - .012, y - .008, y + .02, z + .15, z + .41)
                if fine: k.box(B, -W2 / 2 - .02, W2 / 2 + .02, y - .05, y, z + .0, z + .11)
            else:
                for c in range(cols):
                    a = -W2 / 2 + .1 + c * (W2 - .2) / cols; b = a + (W2 - .2) / cols - .09; k.box(glass(), a, b, y - .008, y + .02, z + .13, z + .42)
                    if not fine: continue
                    k.box(B, a - .02, b + .02, y - .035, y, z + .1, z + .13); k.box(steel, (a + b) / 2 - .006, (a + b) / 2 + .006, y - .014, y, z + .13, z + .42)
                    if kind == 'bay' and c % 2: k.box(B, a - .03, b + .03, y - .11, y, z + .03, z + .13)
                    if rnd.random() < .16: k.box(duct, a + .03, a + .2, y - .14, y - .02, z - .02, z + .1); k.box(dark, a + .06, a + .15, y - .144, y - .14, z, z + .08)
                if kind == 'grid' and fine: k.box(B, -W2 / 2, W2 / 2, y - .03, y, z + .46, z + .5)
        if fine and sign and side in (0, 1):  # 모서리에 튀어나온 세로 간판
            top = min(h - .1, 2.6); k.box(sign, W2 / 2 - .1, W2 / 2 - .05, y - .36, y - .06, .62, top); k.box(steel, W2 / 2 - .11, W2 / 2 - .04, y - .38, y - .03, top, top + .02)
        k.box(B, -W2 / 2, W2 / 2, y, y + .06, h, h + .12); k.at = keep
    # 옥상
    k.box(roofs[(style * 7 + i) % 5], -w / 2 + .06, w / 2 - .06, -d / 2 + .06, d / 2 - .06, h, h + .02)
    k.box(W, -w * .36, -w * .02, d * .02, d * .36, h, h + .42); k.box(B, -w * .39, w * .01, 0, d * .39, h + .42, h + .46)
    if fine:
        t = rnd.choice(tank); k.box(t, w * .12, w * .34, d * .06, d * .3, h + .14, h + .46)
        for a in (.13, .31): k.box(steel, w * a, w * a + .02, d * .08, d * .28, h, h + .14)
        for c in range(rnd.randint(2, 4)): k.box(duct, -w * .34 + c * .3, -w * .34 + c * .3 + .2, -d * .34, -d * .2, h, h + .17)
    return h

rnd = random.Random(7); town = Kit(); lots = []
# 답에 많이 나온 곳일수록 높다. 높은 건물은 뒤에, 낮은 건물은 앞에 세워 물가를 가리지 않는다.
spots = sorted(range(LOTS), key=lambda j: -math.sin(math.tau * j / LOTS + math.pi / 2) * 1 + abs(math.cos(math.tau * j / LOTS + math.pi / 2)) * .01)
for rank, j in enumerate(spots):
    a = math.tau * j / LOTS + math.pi / 2; r = R + (.35 if j % 2 else -.15)
    x, y = r * math.cos(a) * 1.06, r * math.sin(a); rot = a - math.pi / 2 + (math.pi if y < 0 else 0); rot = math.atan2(math.sin(rot), math.cos(rot)) * .42
    w, d = rnd.uniform(1.85, 2.3), rnd.uniform(1.6, 1.95); h = 5.4 - 3.3 * (rank / (LOTS - 1)) ** .8
    lots.append(dict(x=x, y=y, rot=rot, w=w, d=d, h=h, style=rank))
whole, wreck = [], []
for i, L in enumerate(lots):
    g = glows[i]; lr = random.Random(100 + i); k = Kit(); k.at = Matrix.Translation((L['x'], L['y'], .08)) @ Matrix.Rotation(L['rot'], 4, 'Z')
    L['h'] = building(k, lr, i, L['w'], L['d'], L['h'], L['style'], lambda: lr.choice([g['warm'], g['warm'], g['pale'], g['cool'], dark]), g['sign'], g['shop'])
    m = L['h']; k.box(steel, .32, .36, -.5, -.46, m, m + 1.05); k.box(steel, .16, .52, -.49, -.47, m + .82, m + .85); k.box(steel, .2, .48, -.49, -.47, m + .66, m + .69)  # 전화선을 매는 기둥
    for c in (.18, .34, .5): k.box(duct, c - .02, c + .02, -.5, -.46, m + .85, m + .92)
    L['mast'] = k.at @ Vector((.34, -.48, m + .95)); L['roof'] = k.at @ Vector((0, 0, m + .5)); L['foot'] = k.at @ Vector((0, -L['d'] / 2 - .3, 0))
    town_at = k.at.copy(); k.box(walk, -L['w'] / 2 - .35, L['w'] / 2 + .35, -L['d'] / 2 - .35, L['d'] / 2 + .35, -.08, 0)
    whole.append(k.build())
    k = Kit(); k.at = town_at; W, B = wall[L['style'] % len(wall)]  # 무너진 모습: 남은 벽, 잔해 더미, 철근, 출입 금지 띠
    hw, hd = L['w'] / 2, L['d'] / 2; k.box(walk, -hw - .35, hw + .35, -hd - .35, hd + .35, -.08, 0)
    for s in range(7): x = -hw + s * L['w'] / 7; k.box(W, x, x + L['w'] / 7 + .01, hd - .12, hd, 0, lr.uniform(.25, 1.25) * (1 - s / 11))
    for s in range(5): y = -hd + s * L['d'] / 5; k.box(W, -hw, -hw + .12, y, y + L['d'] / 5 + .01, 0, lr.uniform(.1, .8))
    keep = k.at
    for s in range(230):
        px, py = lr.gauss(0, hw * .5), lr.gauss(0, hd * .5); hill = .85 * math.exp(-(px / hw) ** 2 * 1.5 - (py / hd) ** 2 * 1.5)
        q = .05 + .2 * lr.random() ** 2.2; k.at = keep @ Matrix.Translation((px, py, lr.random() * hill)) @ Matrix.Rotation(lr.uniform(0, 6), 4, Vector((lr.random(), lr.random(), lr.random())).normalized())
        k.box(lr.choice([W, W, B, duct, asphalt]), -q, q, -q * .7, q * .7, -q * .25, q * .25)
    k.at = keep
    for s in range(12): px, py = lr.uniform(-hw, hw) * .7, lr.uniform(-hd, hd) * .7; k.box(steel, px, px + .018, py, py + .018, .2, lr.uniform(.7, 1.15))
    for s in range(6): x = -hw - .3 + s * (L['w'] + .6) / 5; k.box(yellow, x - .03, x + .03, -hd - .33, -hd - .27, 0, .42)
    k.box(yellow, -hw - .3, hw + .3, -hd - .31, -hd - .29, .3, .37)
    wreck.append(k.build())

# ── 바닥: 저수지, 산책로, 도로, 골목
bpy.ops.mesh.primitive_plane_add(size=240, location=(0, 0, -.02)); bpy.context.object.data.materials.append(asphalt)
bpy.ops.mesh.primitive_circle_add(vertices=160, radius=4.55, fill_type='NGON', location=(0, 0, .0)); bpy.context.object.data.materials.append(water)
disc(walk, 4.5, 4.72, .13); disc(plaza, 4.72, 5.5, .07); disc(walk, 5.5, 5.62, .1); disc(road, 5.62, 7.7, .03); disc(walk, 7.7, 8.05, .09)
for i in range(64):
    if i % 2: disc(yellow, 6.63, 6.69, .036, 4, math.tau * i / 64, math.tau * (i + .9) / 64)
for r in (5.78, 7.54): disc(paint, r, r + .04, .036)
for j in range(4):  # 횡단보도
    a = math.tau * j / 4 + .5
    for s in range(9): r = 5.85 + s * .2; disc(paint, r, r + .11, .037, 3, a - .075, a + .075)
for i in range(44):  # 물가 난간
    a = math.tau * i / 44; town.box(steel, 4.6 * math.cos(a) - .015, 4.6 * math.cos(a) + .015, 4.6 * math.sin(a) - .015, 4.6 * math.sin(a) + .015, .13, .42)
disc(steel, 4.585, 4.615, .42)
def tree(x, y, s):
    town.box(trunk, x - .03, x + .03, y - .03, y + .03, 0, .5 * s)
    for n in range(5):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rnd.uniform(.2, .34) * s, location=(x + rnd.uniform(-.2, .2) * s, y + rnd.uniform(-.2, .2) * s, (.62 + rnd.uniform(-.1, .28)) * s)); o = bpy.context.object; o.data.materials.append(leaf)
        for v in o.data.vertices: v.co *= rnd.uniform(.82, 1.14)
for i in range(18): a = math.tau * (i + .35) / 18; tree(5.15 * math.cos(a), 5.15 * math.sin(a), rnd.uniform(.75, 1.05))
def car(x, y, rot, m):
    town.at = Matrix.Translation((x, y, .05)) @ Matrix.Rotation(rot, 4, 'Z'); town.box(m, -.36, .36, -.15, .15, .06, .2); town.box(dark, -.2, .22, -.135, .135, .2, .31); town.box(m, -.18, .2, -.13, .13, .305, .32)
    for s in (-.24, .24): town.box(dark, s - .06, s + .06, -.16, .16, 0, .12)
    town.at = Matrix()
paints = [mat(c, .3, .3) for c in ('b9bcbd', '2a2d31', '7e1f1a', 'd8d5cb', '38506a')]
for i in range(15): a = math.tau * i / 15 + rnd.uniform(-.1, .1); r = rnd.choice([6.05, 7.3]); car(r * math.cos(a), r * math.sin(a), a + math.pi / 2, rnd.choice(paints))
for i in range(LOTS):  # 가로등. 전기가 나가지 않은 길만 약하게 밝힌다
    a = math.tau * (i + .5) / LOTS + math.pi / 2; x, y = 7.88 * math.cos(a), 7.88 * math.sin(a); town.box(steel, x - .022, x + .022, y - .022, y + .022, .05, 1.5); ix, iy = 7.4 * math.cos(a), 7.4 * math.sin(a)
    town.box(steel, min(x, ix), max(x, ix) + .01, min(y, iy), max(y, iy) + .01, 1.48, 1.5); town.box(lamp_hot, ix - .07, ix + .07, iy - .07, iy + .07, 1.44, 1.475)
# ── 바깥 동네
cells = [(x * 3.0 + rnd.uniform(-.5, .5), y * 2.9 + rnd.uniform(-.4, .4)) for x in range(-17, 18) for y in range(-7, 26)]
for n, (x, y) in enumerate(cells):
    r = math.hypot(x / 1.06, y)
    if r < 13.0 or y < -19.5: continue
    low = y < -4 and abs(x) < 17; h = rnd.uniform(.5, .9) if y < -13 else rnd.uniform(.8, 1.5) if low else rnd.uniform(1.2, 3.4) + (2.6 if rnd.random() < .12 and y > 8 else 0)
    town.at = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rnd.uniform(-.12, .12), 4, 'Z'); near = r < 22
    building(town, rnd, n, rnd.uniform(1.6, 2.5), rnd.uniform(1.5, 2.2), h, n, (lambda: rnd.choice(far_lit) if rnd.random() < .085 else dark), fine=near and y > -6)
    town.at = Matrix()
    if rnd.random() < .3: tree(x + 1.5, y - 1.3, 1.1)
for n in range(26): x, y = rnd.uniform(-45, 45), rnd.uniform(14, 70); town.box(lamp_hot, x - .05, x + .05, y - .05, y + .05, 1.5, 1.55)
town.build()
moon = sun((38, 8, -32), (.62, .74, 1), .85, .03); fill = sun((60, 0, 70), (1, .62, .36), .16, .6)

# ── 그리기
def render(name, samples, box=None):
    sc.cycles.samples = 16 if DRAFT else samples; sc.render.use_border = bool(box); sc.render.use_crop_to_border = bool(box)
    if box: sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = box[0] + .3 / W, box[1] + .3 / W, box[2] + .3 / H, box[3] + .3 / H
    sc.render.filepath = str(TMP / name); bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(str(TMP / f'{name}.exr')); w, h = im.size; a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1, :, :3]; bpy.data.images.remove(im); return a
def tone(a):  # 어두운 곳을 살리고 밝은 곳은 눌러 필름처럼
    a = np.clip(a, 0, None) * 1.55; a = (a * (2.51 * a + .03)) / (a * (2.43 * a + .59) + .14); return np.clip(a, 0, 1) ** (1 / 2.2)
def save(a, path, alpha=None, q=84):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8'))
    if alpha is not None: im.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255).astype('uint8')))
    im.save(path, quality=q, method=6)
def show(objs, on):
    for o in objs: o.hide_render = not on
for w in wreck: show(w, False)
BG.inputs[0].default_value = (.055, .085, .13, 1); BG.inputs[1].default_value = .62
W, H = sc.render.resolution_x, sc.render.resolution_y
# 안개: 카메라에서 먼 만큼 하늘빛에 잠긴다 (바닥 평면의 거리로 계산)
ys = (np.arange(H) + .5) / H; tanv = math.tan(cam.angle / 2) * H / W; ang = PITCH - np.arctan((1 - 2 * ys) * tanv); dist = co.location.z / np.maximum(.02, np.sin(ang))
fog = np.clip(1 - np.exp(-np.maximum(0, dist - DIST - 4) / 42), 0, .97)[:, None, None]
raw = render('base', 48); base = raw * (1 - fog) + HAZE * fog; save(tone(base), OUT / 'base.webp', q=86)

def px(v): p = world_to_camera_view(sc, co, Vector(v)); return VIEW[0] + p.x * VIEW[2], VIEW[1] + (1 - p.y) * VIEW[3]
info = []
for i, L in enumerate(lots):
    c = [px(k) for k in (L['mast'], L['roof'], L['foot'])]; wide = [px(Matrix.Translation((L['x'], L['y'], 0)) @ Matrix.Rotation(L['rot'], 4, 'Z') @ Vector((s * L['w'] / 2, -L['d'] / 2, 0))) for s in (-1, 1)]
    info.append(dict(mast=c[0], roof=c[1], foot=c[2], w=wide[1][0] - wide[0][0]))
def frame(x0, y0, x1, y1):  # SVG 좌표 상자를 픽셀에 맞춘 렌더 범위로
    a = [(x0 - VIEW[0]) / VIEW[2], (x1 - VIEW[0]) / VIEW[2], 1 - (y1 - VIEW[1]) / VIEW[3], 1 - (y0 - VIEW[1]) / VIEW[3]]; a = [min(1, max(0, v)) for v in a]
    return [round(a[0] * W) / W, round(a[1] * W) / W, round(a[2] * H) / H, round(a[3] * H) / H]
def back(b): return [VIEW[0] + b[0] * VIEW[2], VIEW[1] + (1 - b[3]) * VIEW[3], (b[1] - b[0]) * VIEW[2], (b[3] - b[2]) * VIEW[3]]
def part(a, b): return a[round((1 - b[3]) * H):round((1 - b[3]) * H) + round((b[3] - b[2]) * H), round(b[0] * W):round(b[0] * W) + round((b[1] - b[0]) * W)]
for i, n in enumerate(info):
    b = frame(n['foot'][0] - n['w'] * 1.3, n['roof'][1] - n['w'] * .6, n['foot'][0] + n['w'] * 1.3, n['foot'][1] + n['w'] * .45)
    show(whole[i], False); show(wreck[i], True); r = render('ruin', 36, b); show(wreck[i], False); show(whole[i], True)
    d = np.abs(r - part(raw, b)).max(2); m = Image.fromarray((np.clip(d * 60, 0, 1) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(3 * K / 1.5)); m = np.asarray(m, dtype=np.float32) / 255
    f = part(np.broadcast_to(fog, (H, W, 1)), b); save(tone(r * (1 - f) + HAZE * f), OUT / f'ruin{i}.webp', np.clip(m * 1.6, 0, 1), 80); n['ruin'] = back(b)
# 불빛: 다른 빛을 모두 끄고 그 건물만 켠다. 길과 물에 번진 빛까지 그대로 담긴다
moon.hide_render = fill.hide_render = True; BG.inputs[1].default_value = 0
for m in far_lit + [lamp_hot]: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
def power(i, on):
    for k, m in glows[i].items(): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = POWER[k] * on
for i, n in enumerate(info):
    power(i, 1); down = n['foot'][1] < 300; b = frame(n['foot'][0] - n['w'] * 1.9, n['roof'][1] - n['w'] * .5, n['foot'][0] + n['w'] * 1.9, n['foot'][1] + n['w'] * (2.6 if down else 1.0))
    r = render('lit', 48, b); power(i, 0); f = part(np.broadcast_to(fog, (H, W, 1)), b); under = part(base, b); a = np.clip((tone(under + r * (1 - f)) - tone(under)) / np.maximum(.02, 1 - tone(under)), 0, 1)  # screen 합성에서 정확히 되살아나는 값
    h, w = a.shape[:2]; ex = np.minimum(1, np.minimum(np.arange(w), np.arange(w)[::-1]) / (w * .16)); ey = np.minimum(1, np.minimum(np.arange(h), np.arange(h)[::-1]) / (h * .1)); save(a * (ex[None, :, None] * ey[:, None, None]), OUT / f'lit{i}.webp', q=80); n['lit'] = back(b)
short = lambda v: [round(x, 1) for x in v] if isinstance(v, (list, tuple)) else round(v, 1)
(ROOT / 'lib' / 'district.json').write_text(json.dumps(dict(view=list(VIEW), lots=[{k: short(v) for k, v in n.items()} for n in info])))
print('끝', sum(f.stat().st_size for f in OUT.glob('*.webp')) // 1024, 'KB')
