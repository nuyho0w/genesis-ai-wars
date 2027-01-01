"""조작반의 부품을 Blender(bpy)로 그려 public/ui에 넣는다: 철판, 누름단추 네 색, 퓨즈, 경광등. 사용: python scripts/parts.py
철판과 단추는 아홉 조각으로 나눠 늘려 쓰므로(CSS border-image) 나사와 모서리는 가장자리 안에만 둔다."""
import math, sys
import bpy
from mathutils import Matrix, Vector
from kit import Mats, rgb, ROOT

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

def plate():
    sc, M = scene(4, 4, 140); paint = M('3c4a45', .52, .15, grime=.34, scale=.9); steel = M('9a9d99', .32, .9); dark = M('15191a', .6)
    slab(paint, 3.98, 3.98, .16, .05, corner=.14); slab(M('33403c', .58, .15, grime=.3, scale=1.1), 3.5, 3.5, .02, .02, .15, corner=.06)
    for x in (-1.83, 1.83):
        for y in (-1.83, 1.83):
            tube(dark, x, y, .15, .165, .1); tube(steel, x, y, .16, .2, .082, .07); o = slab(dark, .13, .024, .012, .002, .196, x, y); o.rotation_euler[2] = .6 + x * y
    out(sc, 'plate', 82)
def button(name, color, text=None):
    """틀에 박힌 플라스틱 누름단추"""
    sc, M = scene(3, 1.2, 120); slab(M('1b2022', .45, .5), 2.98, 1.18, .12, .03, corner=.13); slab(M('0c0f10', .8), 2.86, 1.06, .02, .01, .115, corner=.1)
    o = slab(M(color, .34, 0, grime=.06, scale=2), 2.82, 1.0, .2, .07, .1, 0, .015, corner=.1); out(sc, name)
def fuse(on):
    """유리관 퓨즈. 켜지면 필라멘트가 빛난다"""
    sc, M = scene(.62, 1.24, 110); steel = M('b9b4a4', .28, .95); slab(M('171b1d', .7), .6, 1.22, .05, .02, corner=.08)
    def pipe(m, y0, y1, r): bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=r, depth=y1 - y0, location=(0, (y0 + y1) / 2, .28), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth_by_angle()
    for a, b in ((-.54, -.34), (.34, .54)): pipe(steel, a, b, .19)
    g = bpy.data.materials.new('g'); g.use_nodes = True; p = g.node_tree.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = .05; p.inputs['Transmission Weight'].default_value = .0; p.inputs['Base Color'].default_value = rgb('f2b21c' if on else '23282a')
    if on: p.inputs['Emission Color'].default_value = rgb('ff9a08'); p.inputs['Emission Strength'].default_value = 1.5
    pipe(g, -.35, .35, .165); pipe(M('ffe2a0', emit=7.) if on else M('0d1011', .5), -.3, .3, .05 if on else .03); bpy.context.object.location.z = .42; out(sc, 'fuse-on' if on else 'fuse-off')
def siren(on):
    sc, M = scene(1.5, 1.5, 110); tube(M('24292b', .45, .6), 0, 0, 0, .12, .7); tube(M('8d908c', .3, .9), 0, 0, .1, .2, .56)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=.48, location=(0, 0, .2)); o = bpy.context.object; o.data.materials.append(M('ff1c08', .12, emit=1.5) if on else M('7c160b', .1)); bpy.ops.object.shade_smooth()
    if on: tube(M('ffd2b8', emit=16.), 0, .0, .6, .72, .14)
    out(sc, 'siren-on' if on else 'siren-off')
JOBS = dict(plate=plate, yellow=lambda: button('yellow', 'f0b90f'), ivory=lambda: button('ivory', 'cfc8b2'), red=lambda: button('red', 'c9361d'), dark=lambda: button('dark', '39454a'), fuses=lambda: [fuse(v) for v in (0, 1)], sirens=lambda: [siren(v) for v in (0, 1)])
for j in sys.argv[1:] or JOBS: JOBS[j]()
