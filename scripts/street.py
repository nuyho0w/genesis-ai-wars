"""첫 화면의 젖은 밤길과 옥상 간판 로고를 Blender(bpy)로 그린다.
사용: python scripts/street.py <RussoOne-Regular.ttf> [paper sky marks ride street logo]   → public/city/{sky-*,street,curb0~2,pylon,wheel,crane,ride}.webp, public/logo/genesis.webp, public/paper.webp"""
import math, pathlib, random, sys
import bpy, numpy as np
from PIL import Image
from mathutils import Matrix
from kit import Kit, Mats, car, tree

PUB = pathlib.Path(__file__).resolve().parent.parent / 'public'
def rgb(h): return (*[(v / 255) ** 2.2 for v in bytes.fromhex(h)], 1)
def start(w, h, samples, clear):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.film_transparent = clear; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (.06, .085, .11, 1); bg.inputs[1].default_value = .8
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; return sc, co, cam
def mat(color, rough=.7, metal=0., emit=0., noise=None):
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = rgb(color); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    if emit: p.inputs['Emission Color'].default_value = rgb(color); p.inputs['Emission Strength'].default_value = emit
    if noise:  # noise=(마른 거칠기, 젖은 거칠기, 크기): 물웅덩이가 얼룩얼룩 남은 길
        dry, wet, size = noise; co = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = size; n.inputs['Detail'].default_value = 7
        r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .46; r.inputs['From Max'].default_value = .6; r.inputs['To Min'].default_value = wet; r.inputs['To Max'].default_value = dry
        g = nt.nodes.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 42; g.inputs['Detail'].default_value = 4; b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .22; b.inputs['Distance'].default_value = .02
        mix = nt.nodes.new('ShaderNodeMixRGB'); c = rgb(color); mix.inputs[1].default_value = (*[v * .45 for v in c[:3]], 1); mix.inputs[2].default_value = c
        L = nt.links.new; L(co.outputs['Object'], n.inputs['Vector']); L(co.outputs['Object'], g.inputs['Vector']); L(n.outputs['Fac'], r.inputs['Value']); L(r.outputs['Result'], p.inputs['Roughness']); L(g.outputs['Fac'], b.inputs['Height']); L(b.outputs['Normal'], p.inputs['Normal']); L(r.outputs['Result'], mix.inputs[0]); L(mix.outputs[0], p.inputs['Base Color'])
    return m
def box(m, x0, x1, y0, y1, z0, z1):
    me = bpy.data.meshes.new('b'); v = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; me.from_pydata(v, [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); me.materials.append(m)
    o = bpy.data.objects.new('b', me); bpy.context.collection.objects.link(o); return o
def light(kind, loc, rot, col, e, size=1):
    l = bpy.data.lights.new('l', kind); l.energy = e; l.color = col
    if kind == 'AREA': l.size = size
    if kind == 'SUN': l.angle = size
    o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; bpy.context.collection.objects.link(o); return o
def out(sc, path, q):
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA' if sc.render.film_transparent else 'RGB'; sc.render.image_settings.quality = q; sc.render.filepath = str(path); bpy.ops.render.render(write_still=True)

def street():
    rnd = random.Random(5); W, H = 2600, 520; sc, co, cam = start(W, H, 56, False)
    # 눈높이보다 조금 위에서 길을 내려다본다. 위 끝이 건물 바로 앞 보도다
    cam.type = 'PERSP'; cam.angle = math.radians(74); co.location = (0, -11.5, 4.6); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = -.4013  # 카메라를 숙이지 않고 그림만 내려 세로선을 곧게 둔다
    walk = mat('857f71', noise=(.75, .2, 1.3)); joint = mat('3c3a35', .9); curb = mat('a39e90', .6); tar = mat('43474a', noise=(.5, .05, .55)); line = mat('d8a11c', .55); white = mat('d6d2c4', .6); iron = mat('4a4a48', .4, .8)
    box(walk, -30, 30, -1.9, 3, -.3, .0)
    for i in range(-60, 60): box(joint, i * .5, i * .5 + .02, -1.9, 3, 0, .003)
    for y in (-1.5, -1.0, -.5, 0): box(joint, -30, 30, y, y + .02, 0, .003)
    for i in range(-16, 16): box(curb, i * 1.9 + .01, i * 1.9 + 1.88, -2.15, -1.9, -.3, .02)
    box(tar, -40, 40, -14, -2.15, -.35, -.16); box(white, -40, 40, -2.75, -2.62, -.16, -.155)
    for i in range(9): box(white, 7.4 + i * .62, 7.75 + i * .62, -8.6, -2.9, -.16, -.154)
    for x, y in ((-6.5, -4.1), (3.2, -6.4)): bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.36, depth=.02, location=(x, y, -.155)); bpy.context.object.data.materials.append(iron)
    for x in (-10, -2.2, 5.6): box(iron, x, x + .7, -2.5, -2.2, -.16, -.15)
    # 길 건너편 건물의 불빛이 물에 비친다. 카메라에는 안 보이고 반사에만 나온다
    tone = [mat(c, emit=e) for c, e in (('ffb35c', 3.2), ('ffd9a0', 2.4), ('bfe0ea', 1.6), ('ff5a36', 4), ('3fb37a', 3))]; back = mat('15130f', .9)
    for i in range(10):
        x = -9.4 + i * 2.09; h = rnd.uniform(5, 8); box(back, x - .9, x + .9, 3.1, 3.4, 0, h).visible_camera = False
        for f in range(int(h / .55)):
            for c in range(4):
                if rnd.random() < .42: box(rnd.choice(tone[:3]), x - .8 + c * .42, x - .5 + c * .42, 3.05, 3.1, .5 + f * .55, .8 + f * .55).visible_camera = False
        box(tone[3 + i % 2], x - .2, x + .35, 2.9, 3, 1.4, min(h, 4.4)).visible_camera = False
    for x in (-8, 0, 8): light('SPOT', (x, -2.2, 6), (8, 0, 0), (1, .68, .36), 900, 1)
    for o in bpy.data.lights:
        if o.type == 'SPOT': o.spot_size = 1.9; o.spot_blend = 1
    # 길가의 물건 세 벌. 바닥 그림에는 비친 모습을 남기지 않고, 물건만 따로 그려 건물 앞에 겹친다. 건물을 가로지르는 가로등은 두지 않는다
    out(sc, PUB / 'city' / 'street.webp', 84)
    for o in [o for o in bpy.data.objects if o.type == 'MESH']: o.visible_camera = False
    sc.render.film_transparent = True; sc.render.resolution_y = 820; cam.shift_y += 150 / W; M = Mats()
    for n, place in enumerate((alley, station, market)):
        k = Kit(); place(k, M, random.Random(3 + n)); made = k.build(); glow = [light('POINT', p, (0, 0, 0), (1, .62, .3), e, .2) for p, e in GLOW[n]]
        out(sc, PUB / 'city' / f'curb{n}.webp', 84)
        for o in made + glow: bpy.data.objects.remove(o)

GLOW = ([((-3.2, -2.0, .5), 9), ((5.2, -2.0, .5), 9)], [((-5.2, -1.7, .75), 14), ((6.4, -1.7, .75), 14)], [((-6.1, -1.75, .6), 22), ((4.9, -1.75, .6), 22)])
def posts(k, M, xs):
    for x in xs: k.tube(M('c9a227', .5), x, -1.84, 0, .2, .025, 8)
def parked(k, M, r, cars):
    for x, c in cars: car(k, M, r, x, -2.45, -.16, 0, M(c, .22, .3))
def alley(k, M, r):
    """자판기와 가로수가 있는 골목 앞"""
    dark = M('1a1e20', .4, .3)
    for x in (-10.0, -6.5, -4.35, 1.95, 6.35, 10.0): tree(k, M, r, x, -1.6, 0, 1.1); k.box(dark, x - .16, x + .16, -1.76, -1.44, 0, .012)
    for x in (-3.2, 5.2):
        k.box(M('b6301b' if x < 0 else '23549a', .4), x - .17, x + .17, -1.45, -1.2, 0, .62); k.box(M('fff1d2', emit=2.2), x - .13, x + .13, -1.456, -1.45, .22, .57); k.box(dark, x - .1, x + .1, -1.46, -1.45, .06, .14)
        for j in range(3):
            for g in range(6): k.box(M(r.choice(('c8321e', '2c6f9a', '3f7f4f', 'd9a21e', '6a3a24', 'e8e2d2')), .5), x - .115 + g * .04, x - .088 + g * .04, -1.47, -1.456, .25 + j * .105, .32 + j * .105)
    parked(k, M, r, ((-5.3, '8f9596'), (3.5, 'b8b4a6'), (9.2, '7e2a20'))); posts(k, M, [-9.5 + i * 1.47 for i in range(14)])
def station(k, M, r):
    """유리 벽 버스 정류장과 세워 둔 배달 오토바이"""
    steel, glass, seat, dark = M('5b6265', .4, .7), M('27343a', .08, .2), M('8a6a45', .7, grime=.3), M('16191b', .5)
    for x in (-5.2, 6.4):
        for a in (-.72, .72): k.box(steel, x + a - .02, x + a + .02, -1.5, -1.46, 0, .86)
        k.box(steel, x - .86, x + .86, -1.86, -1.3, .86, .9); k.box(M('fff0d0', emit=3.2), x - .7, x + .7, -1.7, -1.6, .85, .862); k.box(glass, x - .7, x + .3, -1.47, -1.455, .12, .8); k.box(M('e9e3d2', emit=1.1), x + .36, x + .7, -1.49, -1.46, .14, .8); k.box(M('1f6b46', .5), x + .39, x + .67, -1.5, -1.49, .5, .76)
        k.box(seat, x - .55, x + .2, -1.66, -1.5, .22, .25)
        for a in (-.5, .12): k.box(steel, x + a, x + a + .03, -1.64, -1.52, 0, .22)
        k.tube(steel, x - 1.12, -1.7, 0, 1.0, .018, 8); k.box(M('23549a', .5), x - 1.25, x - .99, -1.72, -1.69, .82, 1.06)
    for x, c in ((-2.4, 'c43420'), (-1.75, '2b3034'), (2.9, 'd8a21c')):
        for a in (-.16, .16): k.at = Matrix.Translation((x + a, -1.75, .09)) @ Matrix.Rotation(math.pi / 2, 4, 'X'); k.tube(dark, 0, 0, -.025, .025, .09, 16)
        k.at = Matrix(); k.box(M(c, .3, .2), x - .15, x + .1, -1.79, -1.71, .12, .26); k.rod(dark, (x + .12, -1.75, .2), (x + .1, -1.75, .42), .014); k.rod(dark, (x + .1, -1.83, .42), (x + .1, -1.67, .42), .01); k.box(dark, x - .12, x + .04, -1.79, -1.71, .26, .3); k.box(M(c, .4), x - .26, x - .1, -1.83, -1.67, .28, .44)
    for x in (-10.2, -8.3, 9.3, 10.9): tree(k, M, r, x, -1.6, 0, 1.15)
    parked(k, M, r, ((-8.9, 'b8b4a6'), (9.6, '38506a')))
def market(k, M, r):
    """불을 켠 포장마차와 화분"""
    dark, wood = M('1a1e20', .5), M('7a5a38', .8, grime=.4)
    for x, c in ((-6.1, 'c8452a'), (4.9, '2f6f52')):
        sheet = M(c, .7, grime=.25); lit = M('ffc578', emit=1.5)
        k.add(sheet, [(x - .95, -1.95, .74), (x + .95, -1.95, .74), (x + .95, -1.15, .74), (x - .95, -1.15, .74), (x - .8, -1.55, .98), (x + .8, -1.55, .98)], ((0, 1, 5, 4), (1, 2, 5, 5), (2, 3, 4, 5), (3, 0, 4, 4)), [(0, 0)] * 16)
        for g in range(8): k.box(sheet if g % 2 else M('e9e1cc', .8), x - .95 + g * .2375, x - .95 + (g + 1) * .2375, -1.965, -1.95, .62, .745)
        k.box(lit, x - .88, x + .88, -1.2, -1.18, .3, .74); k.box(wood, x - .85, x + .85, -1.85, -1.5, .26, .3); k.box(sheet, x - .85, x + .85, -1.86, -1.84, 0, .27)
        for a in (-.9, .9): k.rod(dark, (x + a, -1.93, 0), (x + a, -1.93, .74), .015)
        for g in range(3): k.tube(M('fff0c8', emit=12.), x - .5 + g * .5, -1.8, .56, .62, .03, 10); k.tube(M('b6b8b4', .3, .8), x - .55 + g * .45, -1.68, .3, .38, .1, 14)
        for g in range(4): k.tube(M('c4472c' if g % 2 else '2c5f8f', .6), x - .75 + g * .5, -2.02, 0, .14, .075, 12)
    for x in (-9.8, -3.4, -.8, 1.6, 8.2, 10.4): k.box(M('6b4a38', .9, grime=.3), x - .3, x + .3, -1.82, -1.6, 0, .16); [k.tube(M(r.choice(('3a5a34', '476b3a', '2f4a2c')), .9), x - .24 + g * .12, -1.71, .15, r.uniform(.26, .42), .07, 7, .02) for g in range(5)]
    parked(k, M, r, ((-2.0, '8f9596'), (8.4, 'c77f1c')))

def ride():
    """길을 지나가는 차. 전조등이 앞길을 비춘다"""
    sc, co, cam = start(900, 330, 96, True); cam.type = 'ORTHO'; cam.ortho_scale = 3.0; co.location = (.55, -12, 2.6); co.rotation_euler = (math.radians(80), 0, 0)
    k, M = Kit(), Mats(); car(k, M, random.Random(1), 0, 0, 0, 0, M('c77f1c', .2, .3), M('fff1d6', emit=30.), M('ff2a18', emit=12.)); k.box(M('ffcf7a', emit=3.), -.1, .1, -.05, .05, .385, .44); k.build()
    light('SUN', (0, 0, 0), (40, 0, -30), (.62, .76, 1), 2.2, .1); light('AREA', (-.5, -2, 2.4), (40, 0, 0), (1, .68, .4), 60, 2); out(sc, PUB / 'city' / 'ride.webp', 86)
    im = Image.open(PUB / 'city' / 'ride.webp'); w, h = im.size; yy, xx = np.mgrid[0:h, 0:w].astype(float); a = np.asarray(im).astype(float); hit = np.argwhere(a[..., 3] > 200); x0, y0 = hit[:, 1].max(), hit[:, 0].max() - .28 * (hit[:, 0].max() - hit[:, 0].min())
    d = np.maximum(1, xx - x0); beam = np.where(xx > x0, np.exp(-((yy - y0 - d * .07) / (6 + d * .16)) ** 2) * np.clip(1 - d / (w - x0), 0, 1) ** 1.3 * .55, 0); al = a[..., 3] / 255; al2 = al + beam * (1 - al); rgb = (a[..., :3] * al[..., None] + np.array([255, 226, 168]) * (beam * (1 - al))[..., None]) / np.maximum(al2, 1e-3)[..., None]
    Image.fromarray(np.dstack([rgb, al2 * 255]).clip(0, 255).astype('uint8')).save(PUB / 'city' / 'ride.webp', quality=86, method=6)

def marks():
    """먼 배경에 하나씩 서는 구조물: 송전탑, 관람차, 타워크레인"""
    for name, draw in (('pylon', pylon), ('wheel', wheel), ('crane', crane)):
        sc, co, cam = start(520, 720, 48, True); cam.type = 'ORTHO'; cam.ortho_scale = 7.2; co.location = (0, -20, 3.5); co.rotation_euler = (math.pi / 2, 0, 0); light('SUN', (0, 0, 0), (50, 0, -34), (.66, .8, 1), 2.4, .1); light('SUN', (0, 0, 0), (76, 0, 60), (1, .55, .25), 1.6, .1)
        k = Kit(); draw(k, Mats()); k.build(); out(sc, PUB / 'city' / f'{name}.webp', 82)
def truss(k, m, a, b, w0, w1, n, r=.02):
    """네 모서리 기둥에 빗대를 엮은 철탑"""
    rows = [[(a[0] + (b[0] - a[0]) * i / n + sx * (w0 + (w1 - w0) * i / n), a[1] + sy * (w0 + (w1 - w0) * i / n), a[2] + (b[2] - a[2]) * i / n) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for i in range(n + 1)]
    for p, q in zip(rows, rows[1:]):
        for c in range(4): k.rod(m, p[c], q[c], r * 1.5); k.rod(m, p[c], q[(c + 1) % 4], r); k.rod(m, p[(c + 1) % 4], q[c], r); k.rod(m, q[c], q[(c + 1) % 4], r)
def pylon(k, M):
    m, hot = M('8a8f90', .5, .6), M('ff3a1e', emit=14.); truss(k, m, (0, 0, 0), (0, 0, 4.6), .85, .2, 8); truss(k, m, (0, 0, 4.6), (0, 0, 6.5), .2, .05, 4)
    for z, w in ((4.3, 1.7), (5.1, 1.35), (5.9, 1.0)):
        for e in (-1, 1): k.rod(m, (0, 0, z + .22), (e * w, 0, z), .024); k.rod(m, (0, 0, z), (e * w, 0, z), .03); k.tube(M('5a3c2c', .4), e * w, 0, z - .24, z, .035, 8)
    k.tube(hot, 0, 0, 6.5, 6.6, .06, 10)
def wheel(k, M):
    m, c0 = M('a7abab', .45, .5), (0, 3.9); R = 2.3
    for y in (-.22, .22):
        last = None
        for i in range(37): a = math.tau * i / 36; p = (R * math.cos(a), y, c0[1] + R * math.sin(a)); last and k.rod(m, last, p, .035); last = p
        for i in range(12): a = math.tau * i / 12; k.rod(m, (0, y, c0[1]), (R * math.cos(a), y, c0[1] + R * math.sin(a)), .014)
    for e in (-1, 1): k.rod(m, (e * 1.35, 0, 0), (0, 0, c0[1]), .07)
    for i in range(12):
        a = math.tau * i / 12; x, z = R * math.cos(a), c0[1] + R * math.sin(a); k.tube(M(('c43420', 'd8a21c', '2f6f9e', '3f7f5a')[i % 4], .4), x, 0, z - .34, z - .06, .17, 12); k.tube(M('ffe0a0', emit=2.4), x, 0, z - .22, z - .14, .175, 12)
    for i in range(36): a = math.tau * i / 36; k.tube(M('ffd27a', emit=9.), R * math.cos(a), -.27, c0[1] + R * math.sin(a) - .03, c0[1] + R * math.sin(a) + .03, .03, 6)
def crane(k, M):
    m, hot = M('c9911c', .5, .2, grime=.2), M('ff3a1e', emit=14.); truss(k, m, (-.7, 0, 0), (-.7, 0, 5.6), .19, .19, 15); k.box(M('d9d4c2', .5), -.95, -.42, -.24, .2, 5.55, 5.95); k.box(M('ffdf9a', emit=2.), -.9, -.5, -.25, -.24, 5.66, 5.86)
    for z0, z1 in ((6.0, 6.0), (6.26, 6.18)): k.rod(m, (-2.1, 0, z0), (2.45, 0, z1), .035)
    for i in range(18): x = -2.1 + i * .25; k.rod(m, (x, 0, 6.0), (x + .125, 0, 6.24), .016); k.rod(m, (x + .125, 0, 6.24), (x + .25, 0, 6.0), .016)
    k.rod(m, (-.7, 0, 6.2), (-.7, 0, 6.85), .05); k.rod(m, (-.7, 0, 6.85), (1.8, 0, 6.2), .014); k.rod(m, (-.7, 0, 6.85), (-2.0, 0, 6.24), .014); k.box(M('6f6a60', .9), -2.1, -1.6, -.15, .15, 5.62, 6.0); k.rod(M('2a2e30', .5), (1.6, 0, 6.0), (1.6, 0, 3.9), .012); k.box(M('8a8478', .9), 1.4, 1.8, -.1, .1, 3.72, 3.84); k.tube(hot, -.7, 0, 6.85, 6.94, .055, 10)

SKIES = (('night', [(9, 15, 22), (20, 32, 43), (58, 62, 62), (104, 84, 62)], (40, 44, 46)), ('dusk', [(20, 24, 34), (58, 50, 54), (138, 86, 58), (206, 128, 66)], (58, 40, 34)),
    ('fog', [(20, 30, 32), (48, 62, 62), (88, 102, 96), (128, 134, 116)], (40, 46, 42)), ('dawn', [(22, 36, 54), (52, 78, 98), (118, 138, 142), (190, 176, 146)], (44, 46, 46)))
def sky():
    """도시 불빛을 아래에서 받은 낮은 구름. 아래로 갈수록 밝은 안개"""
    w, h = 1600, 760; r = np.random.default_rng(8); fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None] * 3.4; k = np.hypot(fx, fy); n = np.fft.irfft2(np.fft.rfft2(r.standard_normal((h, w))) / np.maximum(k, 1 / 500) ** 1.75, s=(h, w)); n = (n - n.mean()) / n.std()
    t = np.linspace(0, 1, h)[:, None]; cloud = np.clip(.5 + n * .34, 0, 1) ** 1.6 * np.clip(1.25 - t, .25, 1); 
    for name, rows, tint in SKIES:
        keys = ([0, .35, .7, 1], rows); base = np.stack([np.interp(t[:, 0], keys[0], [c[i] for c in keys[1]]) for i in range(3)], 1)[:, None]
        im = base + cloud[..., None] * np.array(tint) * (.5 + t[..., None] * .5) + r.standard_normal((h, w, 1)) * 1.3; Image.fromarray(np.clip(im, 0, 255).astype('uint8')).save(PUB / 'city' / f'sky-{name}.webp', quality=72, method=6)

def logo():
    """건물 옥상에 세운 간판: 안에 불이 든 글자와 뒤의 철골"""
    rnd = random.Random(2); sc, co, cam = start(1200, 560, 96, True); cam.type = 'ORTHO'; cam.ortho_scale = 11.9; yaw, up = math.radians(13), math.radians(11); co.location = (.1 + 20 * math.sin(yaw), -20 * math.cos(yaw), .75 - 20 * math.tan(up)); co.rotation_euler = (math.radians(90) + up, 0, yaw)
    font = bpy.data.fonts.load(sys.argv[1]); steel = mat('a3a8a6', .5, .3); rust = mat('9a5b38', .8, .1); tin = mat('23282a', .55, .5); face = mat('ffe2a8', .4, emit=.95); red = mat('f0260c', .4, emit=1.5)
    def letters(body, size, z, x0, gap, front, side, depth):
        x = x0
        for i, ch in enumerate(body):
            if ch == ' ': x += size * .38; continue
            c = bpy.data.curves.new(ch, 'FONT'); c.body, c.font, c.size = ch, font, size; c.extrude = depth; c.bevel_depth = .018; o = bpy.data.objects.new(ch, c); bpy.context.collection.objects.link(o); o.rotation_euler = (math.pi / 2, 0, 0); bpy.context.view_layer.update(); w = o.dimensions.x
            o.location = (x - o.bound_box[0][0], 0, z); bpy.context.view_layer.objects.active = o; [v.select_set(v is o) for v in bpy.context.collection.objects]; bpy.ops.object.convert(target='MESH'); o = bpy.context.object
            o.data.materials.clear(); o.data.materials.append(side); o.data.materials.append(front(i))
            for p in o.data.polygons: p.material_index = 1 if p.normal.z > .9 else 0
            x += w + gap
        return x
    end = letters('GENESIS', 2.35, 1.0, -5.2, .17, lambda i: face, tin, .17)
    letters('AI WARS', 1.05, -.62, -3.05, .34, lambda i: red, tin, .08)
    a, b = -5.35, end + .0
    for z in (1.0, 2.75): box(steel, a, b, .3, .38, z - .04, z + .04)
    for z in (-.55, .05): box(steel, -3.4, 3.6, .3, .38, z - .03, z + .03)
    n = 9
    for i in range(n + 1):
        x = a + (b - a) * i / n; box(rust if i % 3 == 1 else steel, x - .035, x + .035, .38, .46, -1.9, 2.95)
        if i < n:
            for s in (0, 1):
                x2 = a + (b - a) * (i + 1) / n; z0, z1 = (.1, 1.0) if s else (-1.8, -.6); m = box(steel, -.5, .5, -.02, .02, -.02, .02); L = math.hypot(x2 - x, z1 - z0); m.scale = (L, 1, 1); m.location = ((x + x2) / 2, .5, (z0 + z1) / 2); m.rotation_euler = (0, -math.atan2(z1 - z0, x2 - x) * (1 if i % 2 else -1), 0)
    box(tin, a - .3, b + .3, .1, 1.0, -2.1, -1.85)
    light('SUN', (0, 0, 0), (50, 0, -30), (.6, .74, 1), 2.2, .1); light('AREA', (-4, -5, -4), (120, 0, -20), (1, .7, .42), 420, 5)
    out(sc, PUB / 'logo' / 'genesis.webp', 88)
    im = Image.open(PUB / 'logo' / 'genesis.webp'); im = im.crop(im.getbbox()); im.thumbnail((1000, 1000)); im.save(PUB / 'logo' / 'genesis.webp', quality=86, method=6); print('로고', im.size)

def paper():
    """종이 결: 짧은 섬유와 얼룩. 이어 붙여도 경계가 없게 말아 그린다"""
    r = np.random.default_rng(3); n = 420; a = np.zeros((n, n))
    for _ in range(5200):
        x, y, t, l, v = r.uniform(0, n), r.uniform(0, n), r.uniform(0, 6.3), r.uniform(3, 13), r.uniform(-1, .7)
        for s in np.arange(0, l, .7): a[int(y + s * np.sin(t)) % n, int(x + s * np.cos(t)) % n] += v
    k = np.hypot(*np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n))); big = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) / np.maximum(k, 1 / n) ** 1.5)); big = (big - big.mean()) / big.std()
    im = np.clip(np.array([231, 223, 201]) + (a * 3.2 + big * 2.4 + r.standard_normal((n, n)) * 1.8)[..., None] * np.array([1, 1, 1.15]), 0, 255); Image.fromarray(im.astype('uint8')).save(PUB / 'paper.webp', quality=78, method=6)

for job in sys.argv[2:] or ['paper', 'sky', 'marks', 'ride', 'street', 'logo']: dict(paper=paper, sky=sky, marks=marks, ride=ride, street=street, logo=logo)[job]()
