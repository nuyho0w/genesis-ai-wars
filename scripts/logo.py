"""게임 로고를 Blender(bpy)로 입체 렌더해 public/logo에 넣는다. 사용: python scripts/logo.py <RussoOne-Regular.ttf> [--draft]
글꼴: Russo One (SIL OFL 1.1), https://github.com/google/fonts/tree/main/ofl/russoone"""
import math, pathlib, sys
import bpy, bmesh
from mathutils import Vector
from PIL import Image

OUT = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'logo'
FONT = sys.argv[1]
DRAFT = '--draft' in sys.argv

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
font = bpy.data.fonts.load(FONT)

def linear(h): return (*[(v / 255) ** 2.2 for v in bytes.fromhex(h)], 1)

def mat(name, color, rough=0.4, metal=0.0, emit=0.0, wear=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = linear(color)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emit:
        p.inputs['Emission Color'].default_value = linear(color)
        p.inputs['Emission Strength'].default_value = emit
    if wear:  # 손때와 긁힌 자국: 얼룩 색과 거친 표면
        co = nt.nodes.new('ShaderNodeTexCoord')
        noise = nt.nodes.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 2.6; noise.inputs['Detail'].default_value = 12; noise.inputs['Roughness'].default_value = 0.72
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.42; ramp.color_ramp.elements[0].color = linear(wear)
        ramp.color_ramp.elements[1].position = 0.60; ramp.color_ramp.elements[1].color = linear(color)
        fine = nt.nodes.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 34; fine.inputs['Detail'].default_value = 4
        bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.12; bump.inputs['Distance'].default_value = 0.02
        nt.links.new(co.outputs['Object'], noise.inputs['Vector'])
        nt.links.new(co.outputs['Object'], fine.inputs['Vector'])
        nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], p.inputs['Base Color'])
        nt.links.new(fine.outputs['Fac'], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m

steel = mat('steel', 'f4ecd8', 0.34, 0.75, wear='cabfa6')
brass = mat('brass', 'e0b25a', 0.24, 1.0)
bronze = mat('bronze', '7a3a18', 0.42, 0.85)
iron = mat('iron', '262b2a', 0.5, 0.9, wear='14181a')
enamel = mat('enamel', 'e8692c', 0.3, 0.1, wear='b8481a')
ink = mat('ink', 'fff4dc', 0.35, 0.2)
glow = mat('glow', 'ff8a3a', 0.4, 0.0, emit=4.0)

def text(body, size, y, z, depth, bevel, face, edge, side, offset=0.0, spacing=1.0):
    c = bpy.data.curves.new(body, 'FONT')
    c.body, c.font, c.size = body, font, size
    c.align_x, c.align_y = 'CENTER', 'CENTER'
    c.extrude, c.bevel_depth, c.bevel_resolution = depth, bevel, 2
    c.offset, c.space_character = offset, spacing
    o = bpy.data.objects.new(body, c); scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    for other in scene.collection.objects: other.select_set(other is o)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.view_layer.objects.active
    o.data.materials.clear()
    for m in (face, edge, side): o.data.materials.append(m)
    for p in o.data.polygons:  # 앞면, 모따기, 옆면을 다른 금속으로
        p.material_index = 0 if p.normal.z > 0.98 else 1 if p.normal.z > 0.15 else 2
    o.rotation_euler = (math.radians(90), 0, 0)
    o.location = (0, y, z)
    return o

def plate(points, y, depth, m, bevel=0.03):  # (x, z) 다각형을 두께 있는 판으로
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, y, z)) for x, z in points])
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('plate'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('plate', me); scene.collection.objects.link(o)
    me.materials.append(m)
    md = o.modifiers.new('b', 'BEVEL'); md.width, md.segments = bevel, 2
    return o

def bar(a, b, r, m):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=(b - a).length, location=(a + b) / 2, vertices=20)
    o = bpy.context.object; o.rotation_euler = (b - a).to_track_quat('Z', 'Y').to_euler(); o.data.materials.append(m)

def ball(at, r, m):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=at, segments=32, ring_count=16)
    bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(m)

# GENESIS: 금속 글자 + 뒤에 두꺼운 검은 테두리
word = text('GENESIS', 1.9, 0, 0.62, 0.2, 0.028, steel, brass, bronze, spacing=1.05)
text('GENESIS', 1.9, 0.34, 0.62, 0.1, 0.02, iron, brass, iron, offset=0.075, spacing=1.05)
bpy.context.view_layer.update()
half = word.dimensions.x / 2

# 뒤의 육각 문장(지도의 거점 모양)과 꼭짓점의 신호등
hexagon = [(math.sin(i * math.pi / 3) * 2.05, 0.42 + math.cos(i * math.pi / 3) * 1.62) for i in range(6)]
for i, (x, z) in enumerate(hexagon):
    nx, nz = hexagon[(i + 1) % 6]
    bar((x, 0.75, z), (nx, 0.75, nz), 0.085, iron)
    bar((x * 0.9, 0.68, 0.42 + (z - 0.42) * 0.9), (nx * 0.9, 0.68, 0.42 + (nz - 0.42) * 0.9), 0.022, brass)
    ball((x, 0.72, z), 0.15, brass)
    ball((x, 0.6, z), 0.072, glow)
plate([(x * 0.98, 0.42 + (z - 0.42) * 0.98) for x, z in hexagon], 0.85, 0.06, mat('shade', '101614', 0.8, 0.3))

# AI WARS 명판과 양옆으로 뻗는 연결선
rim = [(-2.55, -0.72), (-2.12, -0.3), (2.12, -0.3), (2.55, -0.72), (2.12, -1.14), (-2.12, -1.14)]
plate(rim, -0.02, 0.22, brass, 0.035)
plate([(x * 0.955, -0.72 + (z + 0.72) * 0.82) for x, z in rim], -0.07, 0.1, enamel)
text('AI WARS', 0.6, -0.11, -0.72, 0.025, 0.012, ink, brass, bronze, spacing=1.55)
for s in (-1, 1):
    ball((s * 2.2, -0.11, -0.72), 0.055, iron)
    bar((s * 2.6, 0.05, -0.72), (s * (half - 0.1), 0.05, -0.72), 0.028, brass)
    ball((s * (half - 0.05), 0.02, -0.72), 0.12, brass)
    ball((s * (half - 0.05), -0.09, -0.72), 0.062, glow)

# 카메라: 살짝 아래에서 올려다본다
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam
cam.data.lens = 85
target = Vector((0, 0, 0.3))
dist = (half * 2 + 1.0) / (36 / 85)
cam.location = (0, -dist, target.z - dist * math.tan(math.radians(9)))
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()

def light(at, power, color, size):
    d = bpy.data.lights.new('l', 'AREA'); d.energy, d.color, d.size = power, linear(color)[:3], size
    o = bpy.data.objects.new('l', d); scene.collection.objects.link(o); o.location = at
    o.rotation_euler = (target - Vector(at)).to_track_quat('-Z', 'Y').to_euler()

light((-4.5, -4.5, 4.5), 420, 'fff0d0', 2.2)   # 주광
light((5.5, -3.0, 1.0), 220, '8fc4ff', 2.5)    # 푸른 역광
light((0.5, -3.0, -3.5), 130, 'ff8a40', 3.0)   # 아래에서 올라오는 주황빛
light((0.0, -7.0, 1.2), 90, 'ffffff', 7.0)     # 앞면 채움
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.18, 0.2, 0.22, 1); bg.inputs['Strength'].default_value = 0.8

scene.render.engine = 'CYCLES'
scene.cycles.samples = 24 if DRAFT else 160
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = (900, 500) if DRAFT else (1800, 1000)
scene.view_settings.view_transform = 'Standard'
OUT.mkdir(parents=True, exist_ok=True)
scene.render.filepath = str(OUT / 'raw.png')
bpy.ops.render.render(write_still=True)

# 투명한 여백만 잘라 낸다. 그림이 가장자리에 닿으면 잘린 것이므로 멈춘다.
im = Image.open(OUT / 'raw.png').convert('RGBA')
box = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
assert box[0] > 0 and box[1] > 0 and box[2] < im.width and box[3] < im.height, f'로고가 화면 밖으로 잘렸습니다: {box} / {im.size}'
im = im.crop((box[0] - 8, box[1] - 8, box[2] + 8, box[3] + 8))
for name, width in (('genesis.webp', 1200), ('genesis.png', 900)):
    im.resize((width, round(im.height * width / im.width)), Image.LANCZOS).save(OUT / name, quality=92)
(OUT / 'raw.png').unlink()
print('logo', im.size)

# 작전 자원 에너지 셀(켜짐/꺼짐): 로고와 같은 황동·유리 재질
for o in list(scene.collection.objects): bpy.data.objects.remove(o)
def tube_part(z, r, h, m, bevel=0.05):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=(0, 0, z), vertices=48)
    o = bpy.context.object; o.data.materials.append(m)
    md = o.modifiers.new('b', 'BEVEL'); md.width, md.segments = bevel, 3
    for p in o.data.polygons: p.use_smooth = True
    return o
for z, s in ((1.3, 1), (-1.3, -1)):
    tube_part(z, 0.56, 0.42, brass, 0.08)
    tube_part(z - s * 0.27, 0.5, 0.12, bronze, 0.03)
tube_part(1.6, 0.24, 0.2, brass)
core = tube_part(0, 0.43, 2.1, mat('core', 'ff7a1e', 0.25, 0.0, emit=1.5), 0.12)
for z in (-0.35, 0.35): tube_part(z, 0.445, 0.05, bronze, 0.01)
cam = bpy.data.objects.new('cell', bpy.data.cameras.new('cell')); scene.collection.objects.link(cam); scene.camera = cam
cam.data.type, cam.data.ortho_scale = 'ORTHO', 3.5
cam.location, cam.rotation_euler = (0, -8, 0), (math.radians(90), 0, 0)
target = Vector((0, 0, 0))
light((-3, -4, 1.5), 260, 'fff0d0', 0.8)
light((3, -3, -0.5), 120, '8fc4ff', 0.6)
scene.render.resolution_x, scene.render.resolution_y = 72, 192
scene.cycles.samples = 64
for name, body in (('cell-on', core.data.materials[0]), ('cell-off', mat('empty', '2b3430', 0.12, 0.8))):
    core.data.materials[0] = body
    scene.render.filepath = str(OUT / 'raw.png')
    bpy.ops.render.render(write_still=True)
    Image.open(OUT / 'raw.png').save(OUT / f'{name}.webp', quality=92)
(OUT / 'raw.png').unlink()

# 소리·일시정지·재생 버튼 아이콘: 로고와 같은 황동과 주황 불빛
for o in list(scene.collection.objects): bpy.data.objects.remove(o)
cam = bpy.data.objects.new('icon', bpy.data.cameras.new('icon')); scene.collection.objects.link(cam); scene.camera = cam
cam.data.type, cam.data.ortho_scale = 'ORTHO', 2.5
cam.location, cam.rotation_euler = (0, -8, 0), (math.radians(90), 0, 0)
light((-3, -4, 2.5), 300, 'fff0d0', 1.2)
light((3, -3, -1), 140, '8fc4ff', 1.0)
light((0, -6, 0), 60, 'ffffff', 4.0)
scene.render.resolution_x = scene.render.resolution_y = 128

def solid(points): return plate(points, -0.2, 0.4, brass, 0.09)
def stroke(points, r=0.11):  # 주황 불빛 선, 끝은 둥글게
    for a, b in zip(points, points[1:]): bar((a[0], 0, a[1]), (b[0], 0, b[1]), r, enamel)
    for x, z in points: ball((x, 0, z), r, enamel)
def speaker(): solid([(-1.0, 0.36), (-0.62, 0.36), (-0.05, 0.86), (-0.05, -0.86), (-0.62, -0.36), (-1.0, -0.36)])
def wave(r): stroke([(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for a in range(-45, 46, 15)])
def sound_on(): speaker(); wave(0.5); wave(0.98)
def sound_off(): speaker(); stroke([(0.3, 0.36), (1.02, -0.36)], 0.13); stroke([(0.3, -0.36), (1.02, 0.36)], 0.13)
def pause():
    for x in (-0.62, 0.18): solid([(x, 0.85), (x + 0.44, 0.85), (x + 0.44, -0.85), (x, -0.85)])
def play(): solid([(-0.58, 0.88), (0.9, 0.0), (-0.58, -0.88)])

for name, draw in (('sound-on', sound_on), ('sound-off', sound_off), ('pause', pause), ('play', play)):
    keep = set(scene.collection.objects)
    draw()
    scene.render.filepath = str(OUT / 'raw.png')
    bpy.ops.render.render(write_still=True)
    Image.open(OUT / 'raw.png').save(OUT / f'icon-{name}.webp', quality=92)
    for o in set(scene.collection.objects) - keep: bpy.data.objects.remove(o)
(OUT / 'raw.png').unlink()
