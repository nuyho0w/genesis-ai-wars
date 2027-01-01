"""첫 화면의 젖은 밤길과 옥상 간판 로고를 Blender(bpy)로 그린다.
사용: python scripts/street.py <RussoOne-Regular.ttf> [paper street logo]   → public/city/street.webp, public/logo/genesis.webp, public/paper.webp"""
import math, pathlib, random, sys
import bpy, numpy as np
from PIL import Image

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
    o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; bpy.context.collection.objects.link(o)
def out(sc, path, q):
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA' if sc.render.film_transparent else 'RGB'; sc.render.image_settings.quality = q; sc.render.filepath = str(path); bpy.ops.render.render(write_still=True)

def street():
    rnd = random.Random(5); W, H = 2600, 520; sc, co, cam = start(W, H, 56, False)
    # 눈높이보다 조금 위에서 길을 내려다본다. 위 끝이 건물 바로 앞 보도다
    cam.type = 'PERSP'; cam.angle = math.radians(74); co.location = (0, -11.5, 4.6); co.rotation_euler = (math.radians(90 - 33.0), 0, 0)
    walk = mat('857f71', noise=(.75, .2, 1.3)); joint = mat('3c3a35', .9); curb = mat('a39e90', .6); tar = mat('43474a', noise=(.5, .05, .55)); line = mat('d8a11c', .55); white = mat('d6d2c4', .6); iron = mat('4a4a48', .4, .8)
    box(walk, -30, 30, -1.9, 3, -.3, .0)
    for i in range(-60, 60): box(joint, i * .5, i * .5 + .02, -1.9, 3, 0, .003)
    for y in (-1.5, -1.0, -.5, 0): box(joint, -30, 30, y, y + .02, 0, .003)
    for i in range(-16, 16): box(curb, i * 1.9 + .01, i * 1.9 + 1.88, -2.15, -1.9, -.3, .02)
    box(tar, -40, 40, -14, -2.15, -.35, -.16); box(line, -40, 40, -5.0, -4.88, -.16, -.155); box(line, -40, 40, -5.3, -5.18, -.16, -.155); box(white, -40, 40, -2.75, -2.62, -.16, -.155)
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
    out(sc, PUB / 'city' / 'street.webp', 84)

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

for job in sys.argv[2:] or ['paper', 'street', 'logo']: dict(paper=paper, street=street, logo=logo)[job]()
