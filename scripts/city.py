"""첫 화면의 건물 다섯 종류와 잔해를 Blender(bpy)로 모델링해 public/city에 넣는다. 사용: python scripts/city.py [0 1 2 3 4 rubble0 rubble1]
앞면이 정확한 직사각형으로 보이도록 사투영(뒤로 갈수록 오른쪽 위로 밀림)으로 그린다. 앞면 폭 = 1, 그림 폭 = 1.34, 지붕 위 여백 = 0.8."""
import math, pathlib, random, sys
import bpy
from mathutils import Matrix

OUT = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'city'; OUT.mkdir(exist_ok=True)
H, D, FLOORS = 6.6, 0.9, 26
F = H / FLOORS

def rgb(h): return (*[(v / 255) ** 2.2 for v in bytes.fromhex(h)], 1)
def mat(color, rough=0.7, metal=0.0, emit=0.0, bump=0.0):
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = rgb(color); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    if emit: p.inputs['Emission Color'].default_value = rgb(color); p.inputs['Emission Strength'].default_value = emit
    if bump:  # 때와 얼룩: 색과 거칠기를 같이 흔든다
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5; n.inputs['Detail'].default_value = 8
        co = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (3, 3, .5)
        nt.links.new(co.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
        r = nt.nodes.new('ShaderNodeValToRGB'); c = rgb(color); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7
        r.color_ramp.elements[0].color = (*[v * (1 - bump) for v in c[:3]], 1); r.color_ramp.elements[1].color = (*[min(1, v * (1 + bump * .4)) for v in c[:3]], 1)
        nt.links.new(n.outputs['Fac'], r.inputs['Fac']); nt.links.new(r.outputs['Color'], p.inputs['Base Color'])
    return m

class Kit:  # 재질별로 상자를 모아 한 번에 만든다
    def __init__(s): s.parts = {}
    def box(s, m, x0, x1, y0, y1, z0, z1): s.parts.setdefault(m, []).append((x0, x1, y0, y1, z0, z1))
    def build(s, shear=True):
        for m, boxes in s.parts.items():
            v, f = [], []
            for x0, x1, y0, y1, z0, z1 in boxes:
                b = len(v); v += [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
                f += [tuple(b + i for i in q) for q in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
            me = bpy.data.meshes.new('b'); me.from_pydata(v, [], f); me.materials.append(m)
            o = bpy.data.objects.new('b', me); bpy.context.collection.objects.link(o)
            if shear: o.matrix_world = Matrix(((1, .28, 0, 0), (0, 1, 0, 0), (0, .24, 1, 0), (0, 0, 0, 1)))

def scene(w, h, top, samples=96):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = round(w * 200), round(h * 200); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(w, h); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co)
    co.location = (w / 2 - .03, -12, top - h / 2); co.rotation_euler = (math.pi / 2, 0, 0); sc.camera = co
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.10, .14, .13, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .9
    def sun(rot, col, e, angle=.15):
        l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = col; l.angle = angle; o = bpy.data.objects.new('s', l); o.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(o)
    sun((52, 0, -38), (1, .88, .7), 2.3)   # 왼쪽 위 앞에서 드는 따뜻한 빛
    sun((74, 0, 62), (1, .42, .16), 2.2)    # 오른쪽 옆면을 물들이는 불빛
    return sc

STYLE = [  # 벽, 띠, 창 배치
    ('77715f', '8d866f', 'grid'), ('6b3d2c', '8a5a40', 'punch'), ('33453f', '5b7167', 'ribbon'), ('8c8064', 'a3977a', 'balcony'), ('3c3a36', '6d675b', 'rib')]

def building(i):
    random.seed(40 + i); wall, band, kind = STYLE[i]
    sc = scene(1.34, H + .8, H + .8); k = Kit()
    W, B, dark = mat(wall, .85, bump=.45), mat(band, .75, bump=.3), mat('0d1211', .12, .3)
    metal, duct = mat('8a8c86', .45, .7), mat('b9b4a4', .6)
    lit = [mat(c, emit=e) for c, e in (('ffb85a', 1.5), ('ffcf8a', 1.25), ('ff9a3c', 1.3), ('c9d8b4', .8))]
    glass = lambda: random.choice(lit) if random.random() < .3 else dark
    k.box(W, 0, 1, 0, D, 0, H)
    for n in range(FLOORS):
        z = n * F
        if kind == 'grid':
            for c in range(4): x = .07 + c * .225; k.box(glass(), x, x + .18, -.004, .01, z + .06, z + F - .045)
            k.box(B, 0, 1, -.028, 0, z, z + .035)
            for c in range(5): x = .035 + c * .225; k.box(B, x - .012, x + .02, -.024, 0, z, z + F)
        if kind == 'punch':
            for c in range(3):
                x = .1 + c * .29; g = glass(); k.box(g, x, x + .2, -.004, .01, z + .075, z + F - .04); k.box(B, x - .02, x + .22, -.035, 0, z + .05, z + .072)
                k.box(dark, x + .095, x + .105, -.012, 0, z + .075, z + F - .04)
                if random.random() < .2: k.box(duct, x + .02, x + .15, -.11, -.01, z - .02, z + .075); k.box(dark, x + .04, x + .1, -.114, -.11, z, z + .058)
        if kind == 'ribbon':
            for c in range(6): x = .03 + c * .158; k.box(glass(), x, x + .15, -.004, .01, z + .07, z + F - .03)
            k.box(B, -.01, 1.01, -.045, 0, z, z + .062)
        if kind == 'balcony':
            for c in range(2): x = .05 + c * .47; k.box(glass(), x, x + .21, -.004, .01, z + .05, z + F - .04); k.box(glass(), x + .22, x + .42, -.004, .01, z + .05, z + F - .04)
            k.box(B, .02, .98, -.1, 0, z, z + .025); k.box(W, .02, .98, -.1, -.088, z + .025, z + .085)
            if random.random() < .3: x = random.choice((.07, .54)); k.box(duct, x, x + .13, -.085, -.01, z + .025, z + .12)
        if kind == 'rib':
            for c in range(5): x = .06 + c * .186; k.box(glass(), x, x + .135, -.004, .01, z + .035, z + F - .02)
            for c in range(6): x = .035 + c * .186; k.box(B, x - .018, x + .018, -.07, 0, z, z + F)
        for c in range(3): y = .1 + c * .27; k.box(glass(), .99, 1.004, y, y + .17, z + .07, z + F - .05)  # 옆면 창
        if n % 2: k.box(B, 1, 1.02, 0, D, z, z + .03)
    # 옥상: 난간, 계단실, 물탱크, 실외기, 안테나
    for a in ((0, 1, -.03, .03), (0, 1, D - .05, D), ): k.box(B, *a, H, H + .09)
    k.box(B, 0, .04, 0, D, H, H + .09); k.box(B, .96, 1, 0, D, H, H + .09)
    k.box(W, .08, .44, .3, .75, H, H + .3); k.box(B, .05, .47, .27, .78, H + .3, H + .33); k.box(lit[1], .2, .3, .29, .3, H + .04, H + .2)
    tank = mat(('c98f2d', '4d6b60', 'b8b09a', 'b4532a', '7c7a70')[i], .5); k.box(tank, .58, .84, .35, .62, H + .1, H + .34); k.box(metal, .6, .62, .36, .6, H, H + .1); k.box(metal, .8, .82, .36, .6, H, H + .1)
    for c in range(2): k.box(duct, .56 + c * .18, .69 + c * .18, .1, .22, H, H + .13)
    k.box(metal, .25, .262, .5, .512, H + .3, H + .62); k.box(metal, .18, .33, .5, .508, H + .5, H + .508); k.box(metal, .2, .31, .5, .508, H + .56, H + .566)
    k.box(mat('ff3a1e', emit=6), .242, .27, .492, .52, H + .62, H + .645)
    k.build(); render(sc, f'b{i}')

def rubble(i):
    random.seed(9 + i); sc = scene(1.9, .8, .72); k = Kit()
    ms = [mat(c, .9, bump=.5) for c in ('77715f', '5f5a4e', '8c8064', '6b3d2c')]; bar = mat('6b4a35', .6, .6)
    for n in range(210):
        x = random.gauss(.92, .34); hill = max(0, .42 * math.exp(-((x - .92) / .42) ** 2)); z = random.random() * hill; y = random.uniform(-.2, .7)
        if not .05 < x < 1.8: continue
        a, b, c = [random.uniform(.03, .17 if n % 7 else .3) for _ in range(3)]
        me = bpy.data.meshes.new('r'); v = [(sx * a * random.uniform(.7, 1), sy * b * random.uniform(.7, 1), sz * c * .5) for sz in (-.5, .5) for sx, sy in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))]
        me.from_pydata(v, [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); me.materials.append(random.choice(ms))
        o = bpy.data.objects.new('r', me); bpy.context.collection.objects.link(o); o.location = (x - .03, y, z + .02 + .06 * y); o.rotation_euler = [random.uniform(-.8, .8) for _ in range(3)]
    for n in range(9): x = random.uniform(.5, 1.3); k.box(bar, x, x + .008, .1, .108, .1, random.uniform(.35, .55))
    e = mat('ff6a1a', emit=5)
    for n in range(14): x = random.uniform(.45, 1.35); z = random.uniform(.03, .2); k.box(e, x, x + .018, -.22, -.2, z, z + .014)  # 잔불
    k.build(False); render(sc, f'r{i}')

def render(sc, name):
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = 82
    sc.render.filepath = str(OUT / f'{name}.webp'); bpy.ops.render.render(write_still=True)

for a in sys.argv[1:] or ['0', '1', '2', '3', '4', 'rubble0', 'rubble1']:
    rubble(int(a[-1])) if a.startswith('rubble') else building(int(a))
