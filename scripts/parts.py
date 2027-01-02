"""화면의 부품을 Blender(bpy)로 그려 public/ui에 넣는다: 창틀, 단추 세 색. 사용: python scripts/parts.py
창틀과 단추는 아홉 조각으로 나눠 늘려 쓰므로(CSS border-image) 모서리의 생김새는 가장자리 안에만 둔다."""
import math, sys
import bpy
from mathutils import Vector
from kit import Mats, ROOT

OUT = ROOT / 'public' / 'ui'; OUT.mkdir(exist_ok=True)
def scene(w, h, ppu, samples=128, warm=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 12; sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = round(w * ppu), round(h * ppu); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(w, h); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = (0, 0, 10); sc.camera = co
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.45, .55, .68, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .55
    for loc, e, size, col in (((-3, 4.5, 5), 420, 2.2, (1, .86, .66)), ((4, -3, 4), 90, 4, (.55, .75, 1))):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; l.color = col; o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    return sc, Mats()
def slab(m, w, h, t, r, z=0, x=0, y=0, corner=None):
    """모서리를 둥글린 판"""
    c = corner or r; v, n = [], 8
    for cx, cy, a0 in ((w / 2 - c, h / 2 - c, 0), (-w / 2 + c, h / 2 - c, 1), (-w / 2 + c, -h / 2 + c, 2), (w / 2 - c, -h / 2 + c, 3)):
        for i in range(n + 1): a = (a0 + i / n) * math.pi / 2; v.append((cx + c * math.cos(a), cy + c * math.sin(a), 0))
    me = bpy.data.meshes.new('s'); me.from_pydata(v, [], [tuple(range(len(v)))]); me.materials.append(m); o = bpy.data.objects.new('s', me); bpy.context.collection.objects.link(o); o.location = (x, y, z)
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = t; s.offset = 1; b = o.modifiers.new('b', 'BEVEL'); b.width = r; b.segments = 5; b.limit_method = 'ANGLE'; b.angle_limit = .9
    for p in me.polygons: p.use_smooth = True
    return o
def tube(m, x, y, z0, z1, r, r2=None, sides=40):
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r, radius2=r if r2 is None else r2, depth=z1 - z0, location=(x, y, (z0 + z1) / 2)); o = bpy.context.object; o.data.materials.append(m); b = o.modifiers.new('b', 'BEVEL'); b.width = .012; b.segments = 3; bpy.ops.object.shade_smooth_by_angle(); return o
def out(sc, name, q=88):
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = q; sc.render.filepath = str(OUT / f'{name}.webp'); bpy.ops.render.render(write_still=True)

def tilt(sc, deg):
    """카메라를 눕혀 단추의 아래 옆면이 보이게 한다"""
    a = math.radians(deg); sc.camera.location = (0, -10 * math.sin(a), 10 * math.cos(a)); sc.camera.rotation_euler = (a, 0, 0)
def frame():
    """창: 얇은 강철 테 안에 무광 검정 판. 글을 올리는 자리라 무늬를 거의 넣지 않는다"""
    sc, M = scene(4, 4, 160); slab(M('0b0e10', .7), 3.98, 3.98, .05, .02, corner=.12); slab(M('7d8682', .3, .95, grime=.12), 3.92, 3.92, .12, .035, .0, corner=.1)
    slab(M('0a0d0f', .8), 3.82, 3.82, .01, .004, .118, corner=.07); slab(M('1a2226', .72, 0, grime=.05, scale=.7), 3.77, 3.77, .012, .006, .122, corner=.055); out(sc, 'frame', 90)
def key(name, color, side, rough=.62):
    """낮은 단추: 어두운 홈에 앉은 뚜껑. 아래로 옆면이 보인다"""
    sc, M = scene(3, 1.2, 150, warm=False); tilt(sc, 24); slab(M('07090a', .8), 2.96, 1.16, .04, .015, corner=.13)
    slab(M(side, .5, 0), 2.84, .98, .2, .02, .04, 0, .03, corner=.1); slab(M(color, rough, 0, grime=.03, scale=1.5), 2.84, .98, .06, .03, .24, 0, .03, corner=.1); out(sc, f'key-{name}', 90)
JOBS = dict(frame=frame, amber=lambda: key('amber', 'f2ae14', '8a5200'), steel=lambda: key('steel', '3a464c', '171d20'), red=lambda: key('red', 'c23a22', '5a120a'))
for j in sys.argv[1:] or JOBS: JOBS[j]()
