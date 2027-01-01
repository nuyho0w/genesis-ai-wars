"""작전판의 동네를 Blender(bpy)로 모델링해 public/district와 lib/district.json에 넣는다.
사용: python scripts/district.py [--draft] [--ruins | --light]   (numpy, Pillow 필요)
base: 전기가 나간 동네 전체. lit0~13: 그 건물의 불만 켠 그림(검은 바탕, 화면에서 더한다). ruin0~13: 그 건물이 무너진 자리를 덮는 그림."""
import json, math, pathlib, random, sys, tempfile
import bpy, numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector
from PIL import Image, ImageFilter
from kit import LOOKS, Kit, Mats, building, car, rgb, tree

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'district'; OUT.mkdir(exist_ok=True)
DRAFT = '--draft' in sys.argv
TMP = pathlib.Path(tempfile.mkdtemp())
# 화면 좌표는 작전판 SVG(1000×700)와 같다. 그림은 그보다 넓게 그려 어떤 화면 비율에서도 가장자리가 빈 채 보이지 않는다.
VIEW = (-300, -225, 1600, 1060); K = 0.55 if DRAFT else 1.5
LOTS, R, TALL = 14, 10.0, 8.0
HAZE = np.array([0.040, 0.062, 0.088])

def disc(m, r0, r1, z, sides=160, a0=0, a1=math.tau):
    v, f = [], []
    for i in range(sides + 1):
        a = a0 + (a1 - a0) * i / sides; v += [(r0 * math.cos(a), r0 * math.sin(a), z), (r1 * math.cos(a), r1 * math.sin(a), z)]
        if i: f.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
    me = bpy.data.meshes.new('d'); me.from_pydata(v, [], f); me.materials.append(m); u = me.uv_layers.new(name='UVMap').data
    for l in me.loops: i = l.vertex_index; u[l.index].uv = ((a0 + (a1 - a0) * (i // 2) / sides) * (r0 + r1) / 2, r1 if i % 2 else r0)
    o = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(o); return o

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 12; sc.cycles.diffuse_bounces = 8  # 벽과 길에서 튄 빛까지 따라간다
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
M = Mats()
asphalt = M('34383b', .5, grime=.5, bump=.25); road = M('3f4346', .34, grime=.45, bump=.18); walk = M('8b8678', .8, grime=.4, tile=(.3, .15, .5)); plaza = M('7d7564', .78, grime=.4, tile=(.16, .16, .5)); curb = M('a8a292', .7, grime=.3)
paint = M('d9d4c2', .6, grime=.4); yellow = M('d8a520', .6, grime=.4); steel = M('7d8285', .45, .7); duct = M('b5b2a6', .6, grime=.3); dark = M('14181b', .1, .2); wood = M('6d5338', .8, grime=.4, tile=(.9, .09, .4))
water = M('123440', .05, bump=.1, scale=1)
on, off = M.picture(M.rooms, 2.4, .05, .1), M.picture(M.rooms, 0, .05, .07); town_board, town_shop = M.picture(M.boards, 1.1, .5, .4), M.picture(M.rooms, 3.6, .1)
lamp_hot = M('ffc27a', emit=34.); hot = [on, town_board, town_shop, lamp_hot]
SIGN = ('ff5a36', '3fb3ff', '46d184', 'ffd23f', 'f2c9a0', 'f4f1e6', 'ff8a2b')
# 구역 건물의 유리와 간판. 꺼진 채로 두었다가 불빛을 그릴 때만 켠다
glows = [dict(room=M.picture(M.rooms, 0, .05, .07), shop=M.picture(M.rooms, 0, .08, .07), board=M.picture(M.boards, 0, .42, .45), sign=M.picture(M.columns, 0, .34, .4, rgb(SIGN[i % 7])[:3])) for i in range(LOTS)]
POWER = dict(room=2.6, shop=6.0, board=3.2, sign=4.2)

rnd = random.Random(7); town = Kit(); lots = []
# 답에 많이 나온 곳일수록 높다. 높은 건물은 뒤에, 낮은 건물은 앞에 세워 물가를 가리지 않는다.
spots = sorted(range(LOTS), key=lambda j: -math.sin(math.tau * j / LOTS + math.pi / 2) * 1 + abs(math.cos(math.tau * j / LOTS + math.pi / 2)) * .01)
for rank, j in enumerate(spots):
    a = math.tau * j / LOTS + math.pi / 2; r = R + (.35 if j % 2 else -.15)
    x, y = r * math.cos(a) * 1.06, r * math.sin(a); rot = a - math.pi / 2 + (math.pi if y < 0 else 0); rot = math.atan2(math.sin(rot), math.cos(rot)) * .42
    w, d = rnd.uniform(1.9, 2.35), rnd.uniform(1.65, 1.95); h = 5.4 - 3.3 * (rank / (LOTS - 1)) ** .8
    lots.append(dict(x=x, y=y, rot=rot, w=w, d=d, h=h, style=rank))
whole, wreck = [], []
for i, L in enumerate(lots):
    g = glows[i]; lr = random.Random(100 + i); k = Kit(); k.at = Matrix.Translation((L['x'], L['y'], .08)) @ Matrix.Rotation(L['rot'], 4, 'Z')
    L['h'] = building(k, M, lr, L['w'], L['d'], L['h'], (L['style'] * 7 + 1) % 10, lambda: g['room'] if lr.random() < .8 else off, g['shop'], g['board'], g['sign'])
    m = L['h']; k.box(steel, .32, .36, -.5, -.46, m, m + 1.05); k.box(steel, .16, .52, -.49, -.47, m + .82, m + .85); k.box(steel, .2, .48, -.49, -.47, m + .66, m + .69)  # 전화선을 매는 기둥
    for c in (.18, .34, .5): k.box(duct, c - .02, c + .02, -.5, -.46, m + .85, m + .92)
    L['mast'] = k.at @ Vector((.34, -.48, m + .95)); L['roof'] = k.at @ Vector((0, 0, m + .5)); L['foot'] = k.at @ Vector((0, -L['d'] / 2 - .3, 0))
    town_at = k.at.copy(); k.box(walk, -L['w'] / 2 - .35, L['w'] / 2 + .35, -L['d'] / 2 - .35, L['d'] / 2 + .35, -.08, 0)
    whole.append(k.build())
    k = Kit(); k.at = town_at; c, t, b, _ = LOOKS[(L['style'] * 7 + 1) % 10]; W, B = M(c, .9, grime=.5, tile=t), M(b, .85, grime=.5)  # 무너진 모습: 남은 벽, 잔해 더미, 철근, 출입 금지 띠
    hw, hd = L['w'] / 2, L['d'] / 2; k.box(walk, -hw - .35, hw + .35, -hd - .35, hd + .35, -.08, 0)
    for s in range(7): x = -hw + s * L['w'] / 7; k.box(W, x, x + L['w'] / 7 + .01, hd - .12, hd, 0, lr.uniform(.25, 1.25) * (1 - s / 11))
    for s in range(5): y = -hd + s * L['d'] / 5; k.box(W, -hw, -hw + .12, y, y + L['d'] / 5 + .01, 0, lr.uniform(.1, .8))
    keep = k.at
    for s in range(420):
        px, py = lr.gauss(0, hw * .5), lr.gauss(0, hd * .5); hill = .85 * math.exp(-(px / hw) ** 2 * 1.5 - (py / hd) ** 2 * 1.5)
        q = .025 + .2 * lr.random() ** 3; k.at = keep @ Matrix.Translation((px, py, lr.random() * hill)) @ Matrix.Rotation(lr.uniform(0, 6), 4, Vector((lr.random(), lr.random(), lr.random())).normalized())
        k.box(lr.choice([W, W, B, duct, M('6b665b', .95, grime=.5)]), -q, q, -q * .7, q * .7, -q * .25, q * .25)
    k.at = keep
    for s in range(16): px, py = lr.uniform(-hw, hw) * .7, lr.uniform(-hd, hd) * .7; k.rod(M('7a4f35', .6, .5), (px, py, .2), (px + lr.uniform(-.2, .2), py + lr.uniform(-.2, .2), lr.uniform(.6, 1.1)), .011)
    for s in range(6): x = -hw - .3 + s * (L['w'] + .6) / 5; k.box(yellow, x - .03, x + .03, -hd - .33, -hd - .27, 0, .42)
    k.box(yellow, -hw - .3, hw + .3, -hd - .31, -hd - .29, .3, .37)
    wreck.append(k.build())

# ── 바닥: 저수지, 산책로, 도로, 골목
bpy.ops.mesh.primitive_plane_add(size=240, location=(0, 0, -.02)); bpy.context.object.data.materials.append(asphalt)
bpy.ops.mesh.primitive_circle_add(vertices=160, radius=4.55, fill_type='NGON', location=(0, 0, .0)); bpy.context.object.data.materials.append(water)
disc(curb, 8.05, 8.12, .1)
for i in range(LOTS):  # 건물 터를 잇는 보도블록. 사이마다 골목이 난다
    a = math.tau * i / LOTS + math.pi / 2; disc(walk, 8.05, 11.9, .055, 12, a - .172, a + .172); disc(curb, 11.9, 11.98, .07, 12, a - .172, a + .172)
disc(road, 12.1, 13.5, .0); disc(yellow, 12.78, 12.81, .004); disc(walk, 13.55, 14.15, .05); disc(curb, 13.5, 13.56, .065)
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
for i in range(18): a = math.tau * (i + .35) / 18; tree(town, M, rnd, 5.15 * math.cos(a), 5.15 * math.sin(a), .07, rnd.uniform(.8, 1.1)); town.tube(M('3a2f24', .95), 5.15 * math.cos(a), 5.15 * math.sin(a), .07, .11, .16, 12)
# 저수지: 나무 선착장과 오리배
town.box(wood, -.5, .5, -4.6, -3.4, .1, .15); town.box(wood, -1.3, 1.3, -3.4, -2.9, .1, .15)
for x in (-1.25, -.45, .45, 1.25): town.tube(steel, x, -2.95, -.1, .34, .025, 8)
shell, beak = M('ece8dc', .35), M('e0912a', .5)
def duck(x, y, rot):
    def ball(px, py, pz, sx, sy, sz, m): bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, location=(x + px * math.cos(rot) - py * math.sin(rot), y + px * math.sin(rot) + py * math.cos(rot), pz), rotation=(0, 0, rot)); o = bpy.context.object; o.scale = (sx, sy, sz); o.data.materials.append(m); bpy.ops.object.shade_smooth()
    ball(0, 0, .08, .36, .2, .15, shell); ball(-.3, 0, .17, .12, .1, .1, shell); ball(.25, 0, .3, .055, .055, .2, shell); ball(.28, 0, .5, .09, .08, .085, shell); ball(.38, 0, .485, .06, .035, .02, beak); ball(-.02, 0, .2, .17, .14, .06, dark)
for q in ((-1.0, -2.55, 1.2), (.2, -2.5, 1.9), (1.05, -2.6, .7), (1.9, .9, 2.6)): duck(*q)
head, tail = M('fff1d6', emit=14.), M('ff2a18', emit=7.); hot += [head, tail]
paints = [M(c, .25, .3) for c in ('b9bcbd', '2a2d31', '7e1f1a', 'd8d5cb', '38506a', 'c77f1c')]
for i in range(15): a = math.tau * i / 15 + rnd.uniform(-.1, .1); out = i % 2; r = (6.98, 6.3)[out]; car(town, M, rnd, r * math.cos(a), r * math.sin(a), 0, a + (math.pi / 2 if out else -math.pi / 2), rnd.choice(paints), head, tail)
for i in range(22): a = math.tau * i / 22 + rnd.uniform(-.06, .06); r = (12.45, 13.15)[i % 2]; car(town, M, rnd, r * math.cos(a), r * math.sin(a), 0, a + (math.pi / 2 if i % 2 else -math.pi / 2), rnd.choice(paints), *((head, tail) if i % 3 else ()))
spots_on = []
def lamp(x, y, rot, h=1.55, reach=.45, e=52):
    c, s = math.cos(rot), math.sin(rot); town.tube(steel, x, y, .05, h, .022, 8, .014); town.rod(steel, (x, y, h - .03), (x + c * reach, y + s * reach, h), .012); hx, hy = x + c * reach, y + s * reach; town.box(dark, hx - .07, hx + .07, hy - .04, hy + .04, h - .01, h + .015); town.box(lamp_hot, hx - .045, hx + .045, hy - .025, hy + .025, h - .018, h - .011)
    l = bpy.data.lights.new('l', 'SPOT'); l.energy = e; l.color = (1, .66, .34); l.spot_size = 2.3; l.spot_blend = .9; l.shadow_soft_size = .05; o = bpy.data.objects.new('l', l); o.location = (hx, hy, h - .03); sc.collection.objects.link(o); spots_on.append(o)
for i in range(LOTS):  # 가로등과 골목의 전봇대. 전봇대끼리는 전선이 늘어진다
    a = math.tau * (i + .5) / LOTS + math.pi / 2; lamp(7.9 * math.cos(a), 7.9 * math.sin(a), a + math.pi); q = 11.6; lamp(q * math.cos(a), q * math.sin(a), a + math.pi, 1.3, .3, 34)
    b = a + .05; x, y = 8.6 * math.cos(b), 8.6 * math.sin(b); town.tube(M('77746a', .9, grime=.3), x, y, 0, 2.0, .05, 10, .035); u = Vector((-math.sin(b), math.cos(b), 0))
    for z in (1.72, 1.88): town.rod(steel, Vector((x, y, z)) - u * .22, Vector((x, y, z)) + u * .22, .014)
    town.tube(duct, x + .09, y, 1.3, 1.58, .07, 10); n = b + math.tau / LOTS; x2, y2 = 8.6 * math.cos(n), 8.6 * math.sin(n); p = Vector((x, y, 0)); v = Vector((x2, y2, 0))
    for e, z in ((-.2, 1.9), (.2, 1.9), (-.2, 1.74), (.2, 1.74), (0, 1.62)):
        last = None
        for g in range(13):
            t = g / 12; w = p.lerp(v, t) + Vector((math.cos(b), math.sin(b), 0)) * e * .4; w.z = z - .28 * 4 * t * (1 - t) * (1 + e * .5); last is not None and town.rod(dark, last, w, .006); last = w
    if i % 2: tree(town, M, rnd, 11.3 * math.cos(a + .2), 11.3 * math.sin(a + .2), .05, rnd.uniform(.9, 1.3))
    for g in range(3): c = a - .06 + g * .02; town.box(M(('2f5d46', '3a4a63', '7c7667')[g], .6, grime=.4), 10.6 * math.cos(c) - .06, 10.6 * math.cos(c) + .06, 10.6 * math.sin(c) - .06, 10.6 * math.sin(c) + .06, 0, .2)
for i in range(34):  # 바깥 길의 가로수와 가로등
    a = math.tau * (i + .3) / 34; x, y = 13.85 * math.cos(a), 13.85 * math.sin(a)
    if i % 3: tree(town, M, rnd, x, y, .05, rnd.uniform(.9, 1.3))
    else: lamp(x, y, a + math.pi, 1.5, .4, 46)
# ── 바깥 동네
cells = [(x * 3.0 + rnd.uniform(-.5, .5), y * 2.9 + rnd.uniform(-.4, .4)) for x in range(-17, 18) for y in range(-7, 26)]
for n, (x, y) in enumerate(cells):
    r = math.hypot(x / 1.06, y)
    if r < 15.1 or y < -19.5: continue
    low = y < -4 and abs(x) < 17; h = rnd.uniform(.9, 1.4) if y < -13 else rnd.uniform(1.0, 2.0) if low else rnd.uniform(1.5, 3.4) + (2.6 if rnd.random() < .12 and y > 8 else 0)
    town.at = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rnd.uniform(-.12, .12), 4, 'Z'); near = r < 24; lively = rnd.random() < .5
    building(town, M, rnd, rnd.uniform(1.7, 2.5), rnd.uniform(1.5, 2.2), h, rnd.randrange(10), (lambda: on if rnd.random() < (.2 if lively else .07) else off), town_shop if rnd.random() < .4 else off, town_board, fine=near)
    town.box(walk, -1.4, 1.4, -1.35, 1.35, -.01, .03); town.at = Matrix()
    if rnd.random() < .3: tree(town, M, rnd, x + 1.5, y - 1.3, 0, 1.2)
    if near and n % 3 == 0: lamp(x + 1.45, y - 1.4, math.pi / 2, 1.4, .3, 32)
for n in range(40): x, y = rnd.uniform(-45, 45), rnd.uniform(16, 70); town.box(lamp_hot, x - .05, x + .05, y - .05, y + .05, 1.5, 1.55)
town.build()
moon = sun((44, 10, -38), (.56, .72, 1), 1.0, .02); fill = sun((66, 0, 74), (1, .6, .34), .12, .6)

# ── 그리기
def render(name, samples, box=None):
    sc.cycles.samples = 16 if DRAFT else samples; sc.render.use_border = bool(box); sc.render.use_crop_to_border = bool(box)
    if box: sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = box[0] + .3 / W, box[1] + .3 / W, box[2] + .3 / H, box[3] + .3 / H
    sc.render.filepath = str(TMP / name); bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(str(TMP / f'{name}.exr')); w, h = im.size; a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1, :, :3]; bpy.data.images.remove(im); return a
def tone(a):  # 어두운 곳을 살리고 밝은 곳은 눌러 필름처럼
    a = np.clip(a, 0, None) * 1.95; a = (a * (2.51 * a + .03)) / (a * (2.43 * a + .59) + .14); return np.clip(a, 0, 1) ** (1 / 2.2)
def bloom(a):
    h, w = a.shape[:2]; fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]; f = np.fft.rfft2(np.clip(a - .9, 0, 6), axes=(0, 1)); k = sum(g * np.exp(-2 * (math.pi * s * K) ** 2 * (fx ** 2 + fy ** 2)) for s, g in ((3, .10), (10, .05)))
    return a + np.maximum(0, np.fft.irfft2(f * k[..., None], s=(h, w), axes=(0, 1)))
def save(a, path, alpha=None, q=84):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8'))
    if alpha is not None: im.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255).astype('uint8')))
    im.save(path, quality=q, method=6)
def edge(h, w, q):  # 네모난 그림의 가장자리를 서서히 지운다
    return np.minimum(1, np.minimum(np.arange(w), np.arange(w)[::-1]) / (w * q[0]))[None] * np.minimum(1, np.minimum(np.arange(h), np.arange(h)[::-1]) / (h * q[1]))[:, None]
def patch(new, old):  # 눈에 띄게 달라진 곳만 덮는다. 렌더 잡음까지 덮으면 네모난 자국이 남는다
    d = Image.fromarray((np.clip(np.abs(new - old).max(2), 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5)); m = Image.fromarray((np.clip((np.asarray(d, dtype=np.float32) / 255 - .045) / .05, 0, 1) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(4))
    return np.asarray(m, dtype=np.float32) / 255 * edge(*new.shape[:2], (.1, .1))
def show(objs, on):
    for o in objs: o.hide_render = not on
for w in wreck: show(w, False)
BG.inputs[0].default_value = (.045, .082, .14, 1); BG.inputs[1].default_value = .6
W, H = sc.render.resolution_x, sc.render.resolution_y
# 안개: 카메라에서 먼 만큼 하늘빛에 잠긴다 (바닥 평면의 거리로 계산)
ys = (np.arange(H) + .5) / H; tanv = math.tan(cam.angle / 2) * H / W; ang = PITCH - np.arctan((1 - 2 * ys) * tanv); dist = co.location.z / np.maximum(.02, np.sin(ang))
fog = np.clip(1 - np.exp(-np.maximum(0, dist - DIST - 4) / 42), 0, .97)[:, None, None]
CAM = dict(at=[round(v, 4) for v in co.location], pitch=PITCH, tan=math.tan(cam.angle / 2), tall=TALL)
if '--light' in sys.argv:
    # 실시간 조명의 재료: 그늘이 섞인 바탕색 한 장과, 법선 x, 법선 y, 높이를 위아래로 쌓은 흑백 한 장
    size = (1200, round(1200 * H / W)); shrink = lambda a: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')).resize(size, Image.LANCZOS))
    for m in bpy.data.materials:
        if m.node_tree and 'Principled BSDF' in m.node_tree.nodes: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
    moon.hide_render = fill.hide_render = True
    for o in spots_on: o.hide_render = True
    BG.inputs[0].default_value = (1, 1, 1, 1); BG.inputs[1].default_value = 1; sc.cycles.max_bounces = 0; Image.fromarray(shrink(np.clip(render('albedo', 32), 0, 1) ** (1 / 2.2))).save(OUT / 'albedo.webp', quality=80, method=6)
    g = bpy.data.materials.new('g'); g.use_nodes = True; nt = g.node_tree; nt.nodes.clear(); geo = nt.nodes.new('ShaderNodeNewGeometry'); n, p = [nt.nodes.new('ShaderNodeSeparateXYZ') for _ in range(2)]; mix = nt.nodes.new('ShaderNodeCombineXYZ'); em = nt.nodes.new('ShaderNodeEmission'); o = nt.nodes.new('ShaderNodeOutputMaterial'); L = nt.links.new
    L(geo.outputs['Normal'], n.inputs[0]); L(geo.outputs['Position'], p.inputs[0])
    for i, (src, mul, add) in enumerate(((n.outputs[0], .5, .5), (n.outputs[1], .5, .5), (p.outputs[2], 1 / TALL, 0))): a = nt.nodes.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; L(src, a.inputs[0]); a.inputs[1].default_value, a.inputs[2].default_value = mul, add; L(a.outputs[0], mix.inputs[i])
    L(mix.outputs[0], em.inputs[0]); L(em.outputs[0], o.inputs[0]); sc.view_layers[0].material_override = g; BG.inputs[1].default_value = 0; sc.cycles.use_denoising = False; a = shrink(render('shape', 12)); Image.fromarray(np.concatenate([a[..., i] for i in range(3)])).save(OUT / 'shape.webp', quality=88, method=6)
    file = ROOT / 'lib' / 'district.json'; d = json.loads(file.read_text()); d['cam'] = CAM
    for a, l in zip(d['lots'], lots): a['top'] = [round(v, 3) for v in l['mast']]
    file.write_text(json.dumps(d)); sys.exit()
RUINS = '--ruins' in sys.argv  # 무너진 자리만 다시 그린다
if RUINS: shown = np.asarray(Image.open(OUT / 'base.webp').convert('RGB'), dtype=np.float32) / 255
else: base = bloom(render('base', 48) * (1 - fog) + HAZE * fog); shown = tone(base); save(shown, OUT / 'base.webp', q=86)
if '--peek' in sys.argv: sys.exit()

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
def ruin(ids, name):
    xs, w = [info[i][k][0] for i in ids for k in ('foot', 'roof')], max(info[i]['w'] for i in ids); b = frame(min(xs) - w * 1.35, min(info[i]['roof'][1] for i in ids) - w * .6, max(xs) + w * 1.35, max(info[i]['foot'][1] for i in ids) + w * .6)
    for i in ids: show(whole[i], False); show(wreck[i], True)
    r = render('ruin', 36, b); f = part(np.broadcast_to(fog, (H, W, 1)), b); r = tone(r * (1 - f) + HAZE * f); save(r, OUT / f'{name}.webp', patch(r, part(shown, b)), 80)
    for i in ids: show(wreck[i], False); show(whole[i], True)
    return back(b)
# 앞 건물에 가려 있던 뒤 건물까지 함께 무너지면 두 채를 한 그림으로 덮어야 조각이 남지 않는다
# shortcut: 세 채가 잇달아 무너지면 뒤 건물 조각이 조금 남는다. 그런 구역이 생기면 세 채 묶음을 더한다
span = lambda n: (min(n['foot'][0], n['roof'][0]) - n['w'] * .62, max(n['foot'][0], n['roof'][0]) + n['w'] * .62, n['roof'][1] - n['w'] * .2, n['foot'][1])
pairs = []
for i, n in enumerate(info): n['ruin'] = ruin([i], f'ruin{i}')
for i in range(LOTS):
    for j in range(i):
        a, b = span(info[i]), span(info[j])
        if a[0] < b[1] and b[0] < a[1] and a[2] < b[3] and b[2] < a[3]: pairs.append(dict(of=[j, i], box=ruin([j, i], f'pair{j}-{i}')))
if RUINS:
    file = ROOT / 'lib' / 'district.json'; d = json.loads(file.read_text())
    for a, n in zip(d['lots'], info): a['ruin'] = [round(x, 1) for x in n['ruin']]
    d['pairs'] = [dict(of=p['of'], box=[round(x, 1) for x in p['box']]) for p in pairs]
    file.write_text(json.dumps(d)); sys.exit()
# 불빛: 다른 빛을 모두 끄고 그 건물만 켠다. 길과 물에 번진 빛까지 그대로 담긴다
moon.hide_render = fill.hide_render = True; BG.inputs[1].default_value = 0
for o in spots_on: o.hide_render = True
for m in hot: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
def power(i, on):
    for k, m in glows[i].items(): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = POWER[k] * on
for i, n in enumerate(info):
    power(i, 1); down = n['foot'][1] < 300; b = frame(n['foot'][0] - n['w'] * 1.9, n['roof'][1] - n['w'] * .5, n['foot'][0] + n['w'] * 1.9, n['foot'][1] + n['w'] * (2.6 if down else 1.0))
    r = bloom(render('lit', 48, b)); power(i, 0); f = part(np.broadcast_to(fog, (H, W, 1)), b); under = part(base, b); a = np.clip((tone(under + r * (1 - f)) - tone(under)) / np.maximum(.02, 1 - tone(under)), 0, 1)  # screen 합성에서 정확히 되살아나는 값
    save(a * edge(*a.shape[:2], (.16, .1))[..., None], OUT / f'lit{i}.webp', q=80); n['lit'] = back(b)
short = lambda v: [round(x, 1) for x in v] if isinstance(v, (list, tuple)) else round(v, 1)
(ROOT / 'lib' / 'district.json').write_text(json.dumps(dict(view=list(VIEW), cam=CAM, lots=[{**{k: short(v) for k, v in n.items()}, 'top': [round(v, 3) for v in l['mast']]} for n, l in zip(info, lots)], pairs=[dict(of=p['of'], box=short(p['box'])) for p in pairs])))
print('끝', sum(f.stat().st_size for f in OUT.glob('*.webp')) // 1024, 'KB')
