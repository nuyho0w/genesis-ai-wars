"""첫 화면의 건물 다섯 종류, 1층 가게, 잔해를 Blender(bpy)로 모델링해 public/city에 넣는다. 사용: python scripts/city.py [0 1 2 3 4 rubble0 rubble1]
앞면이 정확한 직사각형으로 보이도록 사투영(뒤로 갈수록 오른쪽 위로 밀림)으로 그린다. 앞면 폭 = 1, 그림 폭 = 1.34, 지붕 위 여백 = 0.8.
건물마다 높이가 달라 아래가 잘리므로 b0~4에는 창만, s0~4에는 밑동에 덧대는 1층 가게(높이 0.4)만 담는다."""
import math, random, sys
import bpy
from mathutils import Matrix
from kit import Kit, Mats, building, rgb, ROOT

OUT = ROOT / 'public' / 'city'; OUT.mkdir(exist_ok=True)
H, SHOP = 13.0, .4  # H는 모델 높이. 그림에서는 절반이다
def shear(z): return Matrix(((.5, .14, 0, .626), (0, .5, 0, .45), (0, .12, z, .108), (0, 0, 0, 1)))  # 폭 2인 모델을 폭 1로, 뒤로 갈수록 오른쪽 위로

def scene(w, h, top, samples=96, ppu=240):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = round(w * ppu), round(h * ppu); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(w, h); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co)
    co.location = (w / 2 - .03, -12, top - h / 2); co.rotation_euler = (math.pi / 2, 0, 0); sc.camera = co
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.085, .125, .17, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .85
    def sun(rot, col, e, angle=.1):
        l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = col; l.angle = angle; o = bpy.data.objects.new('s', l); o.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(o)
    sun((54, 0, -42), (.66, .8, 1), 1.9)   # 왼쪽 위에서 드는 달빛. 창틀마다 그림자를 남긴다
    sun((78, 0, 66), (1, .5, .2), 2.6)      # 오른쪽 옆면을 물들이는 거리의 불빛
    sun((112, 0, -14), (1, .62, .34), .55)  # 길에서 올라오는 빛
    return sc

def model(i, top, shops):
    sc = scene(1.34, *top); M, k, r = Mats(), Kit(), random.Random(40 + i); on, off = M.picture(M.rooms, 2.1, .05, .1), M.picture(M.rooms, 0, .035, .06)
    lamp = M.picture(M.rooms, 3.4, .1); board = M.picture(M.boards, 1.5, .5, .4)
    building(k, M, r, 2, 1.8, H if not shops else .5, i, lambda: on if r.random() < .36 else off, lamp, board, ground=shops, flip=False); k.build(shear(.75 if shops else .5)); return sc

def rubble(i):
    random.seed(9 + i); r = random; sc = scene(1.9, .8, .72); M, k = Mats(), Kit()
    ms = [M(c, .92, grime=.5, bump=.4) for c in ('8f8771', '6a655a', 'a3977a', '7d5442', '5d7268')]; brick = M('8d6a55', .92, grime=.5, tile=(.05, .018, .5)); bar = M('7a4f35', .55, .6)
    for n in range(420):
        x = random.gauss(.92, .33); hill = max(0, .44 * math.exp(-((x - .92) / .4) ** 2)); z = random.random() * hill; y = random.uniform(-.2, .7)
        if not .05 < x < 1.8: continue
        a, b, c = [random.uniform(.015, .1 if n % 9 else .3) for _ in range(3)]; k.at = Matrix.Translation((x - .03, y, z + .02 + .06 * y)) @ Matrix.Rotation(r.uniform(-.9, .9), 4, 'X') @ Matrix.Rotation(r.uniform(-.9, .9), 4, 'Y') @ Matrix.Rotation(r.uniform(-.9, .9), 4, 'Z')
        k.box(brick if n % 9 == 0 else random.choice(ms), -a / 2, a / 2, -b / 2, b / 2, -c / 4, c / 4)
    k.at = Matrix()
    for n in range(18): x = random.uniform(.45, 1.35); z = random.uniform(.12, .3); k.rod(bar, (x, .1, z - .1), (x + random.uniform(-.12, .12), .1, z + random.uniform(.08, .26)), .005)
    for n in range(3): x = .6 + n * .28; k.at = Matrix.Translation((x, -.1, .1)) @ Matrix.Rotation(random.uniform(-.7, .7), 4, 'Y'); k.box(M('25292b', .4, .5), -.09, .09, -.01, .01, -.06, .06); k.pane(M.picture(M.rooms, 0, .05, .06), -.08, .08, -.012, -.05, .05, n)
    k.build(); render(sc, f'r{i}')

def render(sc, name):
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = 84
    sc.render.filepath = str(OUT / f'{name}.webp'); bpy.ops.render.render(write_still=True)

for a in sys.argv[1:] or ['0', '1', '2', '3', '4', 'rubble0', 'rubble1']:
    if a.startswith('rubble'): rubble(int(a[-1])); continue
    i = int(a); top = H / 2 + .108; sc = model(i, (H / 2 + .8, top + .8), False); render(sc, f'b{i}'); sc = model(i, (SHOP, SHOP), True); render(sc, f's{i}')
