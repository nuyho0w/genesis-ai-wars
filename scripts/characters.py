"""통신 화면 인물 3명을 Blender(bpy)로 렌더해 public/char에 넣는다. 사용: python scripts/characters.py [hq me foe] [--draft]"""
import math, pathlib, random, sys
import bpy, bmesh
from mathutils import Vector

OUT = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'char'
DRAFT = '--draft' in sys.argv

def mat(name, color, rough=0.5, metal=0.0, emit=0.0, coat=0.0, bump=0.0, scale=40, sss=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    c = (*[((v / 255) ** 2.2) for v in bytes.fromhex(color)], 1)
    p.inputs['Base Color'].default_value = c
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat
    if sss:
        p.inputs['Subsurface Weight'].default_value = sss
        p.inputs['Subsurface Scale'].default_value = 0.08
    if emit:
        p.inputs['Emission Color'].default_value = c
        p.inputs['Emission Strength'].default_value = emit
    if bump:  # 천, 가죽, 흠집 질감
        tex = nt.nodes.new('ShaderNodeTexNoise'); tex.inputs['Scale'].default_value = scale; tex.inputs['Detail'].default_value = 6
        co = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(co.outputs['Object'], tex.inputs['Vector'])
        b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = 0.03
        nt.links.new(tex.outputs['Fac'], b.inputs['Height']); nt.links.new(b.outputs['Normal'], p.inputs['Normal'])
    return m

def link(o, m=None, smooth=True, sub=0, bev=0.0, solid=0.0):
    if o.name not in bpy.context.collection.objects: bpy.context.collection.objects.link(o)
    if m: o.data.materials.append(m)
    if solid: md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = solid; md.offset = 1
    if bev: md = o.modifiers.new('b', 'BEVEL'); md.width = bev; md.segments = 3; md.limit_method = 'ANGLE'
    if sub: md = o.modifiers.new('u', 'SUBSURF'); md.levels = md.render_levels = sub
    if smooth and hasattr(o.data, 'polygons'):
        for f in o.data.polygons: f.use_smooth = True
    return o

def mesh(name, verts, faces, **kw):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    return link(bpy.data.objects.new(name, me), **kw)

# 높이별 타원 단면(z, 반폭, 앞, 뒤, 중심 y)을 이어 만든 곡면. arc로 일부 각도만 만들 수 있다.
def loft(name, rows, n=48, arc=(0, 360), cut=None, **kw):
    a0, a1 = map(math.radians, arc); closed = arc == (0, 360)
    steps = n if closed else n + 1
    verts = []
    for z, rx, front, back, cy in rows:
        for i in range(steps):
            t = a0 + (a1 - a0) * i / (n)
            x, c = math.sin(t), math.cos(t)  # t=0 이 정면(-y)
            y = cy - (front if c > 0 else back) * c
            verts.append((rx * x, y, z))
    faces = []
    for r in range(len(rows) - 1):
        for i in range(n if not closed else n):
            j = (i + 1) % steps
            f = (r * steps + i, r * steps + j, (r + 1) * steps + j, (r + 1) * steps + i)
            if not cut or not cut(sum((Vector(verts[k]) for k in f), Vector()) / 4): faces.append(f)
    return mesh(name, verts, faces, **kw)

def prim(kind, loc, scale=(1, 1, 1), rot=(0, 0, 0), m=None, bev=0.0, sub=0, smooth=True, **kw):
    getattr(bpy.ops.mesh, f'primitive_{kind}_add')(location=loc, rotation=[math.radians(v) for v in rot], **kw)
    o = bpy.context.object; o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return link(o, m, smooth=smooth, bev=bev, sub=sub)

def box(loc, size, m, rot=(0, 0, 0), bev=0.02): return prim('cube', loc, [s / 2 for s in size], rot, m, bev=bev, smooth=False, size=2)
def ball(loc, r, m, scale=(1, 1, 1)): return prim('uv_sphere', loc, scale, m=m, radius=r, segments=48, ring_count=24)
def cyl(loc, r, h, m, rot=(0, 0, 0), bev=0.01): return prim('cylinder', loc, rot=rot, m=m, bev=bev, radius=r, depth=h, vertices=48)
def ring(loc, R, r, m, rot=(0, 0, 0)): return prim('torus', loc, rot=rot, m=m, major_radius=R, minor_radius=r, major_segments=64, minor_segments=16)

def tube(points, r, m):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.use_fill_caps = True
    s = cu.splines.new('BEZIER'); s.bezier_points.add(len(points) - 1)
    for p, co in zip(s.bezier_points, points): p.co = co; p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o); cu.materials.append(m); return o

# 곡면에 짧은 털을 한 올씩 심는다
def fur(o, m, count, length, down, seed=3, r=.0045):
    rnd = random.Random(seed)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    me.calc_loop_triangles()
    tris = me.loop_triangles; area = [t.area for t in tris]
    cu = bpy.data.curves.new('fur', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 1
    for t in rnd.choices(tris, weights=area, k=count):
        a, b, c = (me.vertices[i].co for i in t.vertices)
        u, v = rnd.random(), rnd.random()
        if u + v > 1: u, v = 1 - u, 1 - v
        p = a + (b - a) * u + (c - a) * v
        d = (t.normal * .55 + Vector((rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), down + rnd.uniform(-.3, .3)))).normalized()
        sp = cu.splines.new('POLY'); sp.points.add(1)
        for i, (q, w) in enumerate(((p, 1.0), (p + d * length * rnd.uniform(.5, 1.2), .1))):
            sp.points[i].co = (*q, 1); sp.points[i].radius = w
    cu.materials.append(m)
    bpy.context.collection.objects.link(bpy.data.objects.new('fur', cu))

def torso(cloth, trim, z=0.0):  # 화면 아래까지 이어지는 어깨선
    loft('torso', [(-3.5, 1.72, .76, .76, .1), (-2.2, 1.78, .77, .74, .1), (-1.68, 1.66, .73, .7, .1), (-1.36, 1.32, .65, .63, .09), (-1.1, .82, .5, .52, .07), (-.9, .5, .4, .42, .05)], m=cloth, sub=2)
    for s in (-1, 1):
        box((s * 1.1, -.04, -1.27), (.6, .5, .08), trim, rot=(0, s * 28, 0), bev=.035)  # 견장

def neck(skin, z0=-1.15, z1=-.45, r=.33):
    loft('neck', [(z0, r * 1.15, r, r, .05), ((z0 + z1) / 2, r, r * .92, r, .05), (z1, r * 1.05, r, r, .02)], m=skin, sub=1)

# 사람 머리: 턱, 광대, 눈두덩, 코, 입술
def head(skin, lip, brow_m, eyes=True):
    h = loft('head', [(-.80, .17, .50, .10, -.04), (-.70, .34, .66, .26, -.02), (-.52, .50, .68, .45, 0), (-.32, .60, .70, .62, 0), (-.08, .67, .71, .74, .02),
                      (.14, .68, .68, .80, .04), (.30, .69, .73, .83, .04), (.55, .70, .70, .86, .06), (.80, .62, .60, .78, .08), (1.00, .44, .42, .58, .08), (1.10, .16, .16, .24, .08)], m=skin, sub=2)
    me = h.data
    for v in me.vertices:  # 눈 자리를 파고 광대를 세운다
        for s in (-1, 1):
            d = math.hypot(v.co.x - s * .27, (v.co.z - .09) * 1.5)
            if v.co.y < 0 and d < .2: v.co.y += .09 * (1 - d / .2) ** 1.5
    # 코
    loft('nose', [(-.22, .12, .05, .04, -.70), (-.17, .135, .14, .04, -.70), (-.08, .085, .15, .04, -.68), (.08, .06, .07, .04, -.67), (.22, .075, .03, .04, -.66)], m=skin, sub=2)
    for s in (-1, 1):
        ball((s * .085, -.74, -.185), .055, skin, (1, 1, .8))
        ball((s * .69, .08, .0), .13, skin, (.45, .8, 1.25)); ring((s * .735, .08, .0), .07, .022, skin, rot=(0, 90, 0))  # 귀
        tube([(s * .10, -.70, .24), (s * .27, -.735, .28), (s * .47, -.64, .23)], .030, brow_m)
        if eyes:
            white = mat('w', 'cfc8c2', .3); iris = mat('i', '2a1c14', .15, coat=1)
            ball((s * .265, -.55, .085), .115, white)
            ball((s * .262, -.652, .085), .048, iris, (1, .5, 1))
            ball((s * .248, -.678, .105), .012, mat('g', 'ffffff', .1, emit=2))
            tube([(s * .14, -.665, .10), (s * .27, -.70, .152), (s * .40, -.645, .105)], .022, skin)
            tube([(s * .14, -.662, .105), (s * .27, -.695, .145), (s * .405, -.64, .108)], .008, brow_m)
            tube([(s * .15, -.66, .045), (s * .27, -.68, .018), (s * .39, -.645, .055)], .018, skin)
    tube([(-.19, -.66, -.385), (-.07, -.715, -.355), (0, -.71, -.368), (.07, -.715, -.355), (.19, -.66, -.385)], .030, lip)
    tube([(-.19, -.66, -.388), (0, -.712, -.435), (.19, -.66, -.388)], .038, lip)

def hq():  # 관제관: 정모, 조종사 선글라스, 회색 콧수염, 헤드셋, 높은 깃의 코트
    skin = mat('skin', 'b98a6e', .48, sss=.3, bump=.35, scale=34)
    hair = mat('hair', '8f8a82', .55)
    coat = mat('coat', '222b27', .72, bump=.55, scale=55)
    black = mat('blk', '101213', .38, coat=.3, bump=.15, scale=70)
    gold = mat('gold', 'b08a3e', .32, 1)
    orange = mat('or', 'e8692c', .35, coat=.5)
    glass = mat('lens', '14181c', .03, .85, coat=1)
    torso(coat, black); neck(skin)
    head(skin, mat('lip', '8c5a50', .4, sss=.2), hair, eyes=False)
    # 옆머리와 짧게 다듬은 콧수염
    side = loft('hair', [(-.12, .66, .1, .76, .06), (.14, .69, .1, .82, .05), (.55, .72, .1, .88, .06)], n=40, arc=(92, 268), m=hair, sub=2)
    fur(side, hair, 2600, .06, -.5)
    fur(tube([(-.23, -.665, -.335), (-.09, -.735, -.295), (0, -.74, -.29), (.09, -.735, -.295), (.23, -.665, -.335)], .028, hair), hair, 900, .055, -.7, r=.004)
    # 조종사 선글라스: 물방울 모양 렌즈, 금테, 다리
    shade = lambda x: -.765 + .3 * x * x
    for s in (-1, 1):
        edge = [(s * x, shade(x), z) for x, z in ((.08, .21), (.28, .235), (.50, .215), (.56, .11), (.47, -.05), (.30, -.11), (.15, -.06), (.07, .07))]
        mid = (s * .30, shade(.30) - .012, .07)
        mesh('lens', edge + [mid], [(i, (i + 1) % 8, 8) if s > 0 else ((i + 1) % 8, i, 8) for i in range(8)], m=glass, smooth=False, solid=.012)
        tube(edge, .016, gold).data.splines[0].use_cyclic_u = True
        tube([(s * .55, shade(.55), .17), (s * .70, -.36, .17), (s * .745, .05, .11)], .016, gold)
    tube([(-.08, shade(.08), .20), (0, -.79, .23), (.08, shade(.08), .20)], .014, gold)
    tube([(-.43, shade(.43) - .016, .17), (-.33, shade(.33) - .022, .19), (-.20, shade(.2) - .022, .19)], .006, mat('glint', 'ffe2b0', .1, emit=3))
    # 정모
    loft('band', [(.46, .76, .80, .90, .06), (.70, .75, .79, .89, .06)], m=black, sub=1, solid=.04)
    loft('crown', [(.68, .77, .81, .91, .06), (.90, .93, 1.0, 1.02, .08), (1.10, .96, 1.02, 1.02, .1), (1.20, .7, .76, .8, .12), (1.24, .1, .1, .1, .12)], m=coat, sub=2)
    loft('visor', [(.52, .73, .80, .2, .03), (.42, .80, 1.13, .2, .03)], n=32, arc=(-68, 68), m=black, sub=2, solid=.045)
    loft('cord', [(.50, .775, .815, .905, .06), (.545, .775, .815, .905, .06)], m=gold, solid=.02)
    cyl((0, -.80, .87), .12, .06, gold, rot=(78, 0, 0)); ball((0, -.84, .875), .055, orange)
    for s in (-1, 1):
        box((s * .2, -.79, .83), (.2, .03, .05), gold, rot=(0, s * -16, 0))
        # 깃과 옷깃 표장
        tube([(s * .08, -.50, -1.32), (s * .36, -.36, -.96), (s * .46, .0, -.80), (s * .2, .42, -.84)], .11, coat)
        box((s * .30, -.52, -1.13), (.17, .04, .11), gold, rot=(20, s * 38, s * 22))
        for k in range(3): cyl((s * .24, -.62, -1.5 - k * .27), .055, .05, gold, rot=(90, 0, 0))
    box((0, -.62, -1.75), (.04, .05, 1.0), black)
    for k in range(3): box((-.82 + k * .02, -.66, -1.55 - k * .085), (.34, .04, .05), orange if k == 0 else gold)  # 약장
    # 헤드셋
    tube([(-.80, .12, .05), (-.83, .28, .55), (-.6, .72, .62), (0, .98, .62), (.6, .72, .62), (.83, .28, .55), (.80, .12, .05)], .045, black)
    for s in (-1, 1):
        cyl((s * .79, .08, .0), .24, .15, black, rot=(0, 90, 0), bev=.05); cyl((s * .875, .08, .0), .15, .05, orange, rot=(0, 90, 0))
        ring((s * .875, .08, 0), .19, .012, gold, rot=(0, 90, 0))
    tube([(.82, -.02, -.08), (.78, -.55, -.36), (.45, -.86, -.45), (.24, -.86, -.44)], .028, black)
    ball((.2, -.86, -.44), .07, black, (1.3, 1, 1))

def me():  # 요원: 전술 헬멧과 반사 바이저, 마스크
    skin = mat('skin', 'c99a80', .45, sss=.3, bump=.2, scale=38)
    suit = mat('suit', '1b2b38', .65, bump=.6, scale=60)
    shell = mat('shell', '31495a', .34, .35, coat=.6, bump=.12, scale=18)
    black = mat('blk', '0e1114', .42, bump=.2, scale=80)
    steel = mat('steel', '8a949c', .3, 1)
    cyan = mat('cy', '57d4ff', .3, emit=5)
    orange = mat('or', 'e8692c', .4, coat=.4)
    glass = mat('visor', '2f6d8c', .05, .9, coat=1)
    torso(suit, shell); neck(skin)
    head(skin, mat('lip', '9a5a55', .35, sss=.2), mat('brow', '1d1614', .6), eyes=False)
    # 하관 마스크
    loft('mask', [(-.90, .2, .62, .2, -.04), (-.72, .42, .80, .3, -.02), (-.45, .60, .84, .4, 0), (-.20, .68, .80, .5, 0)], n=40, arc=(-105, 105), m=black, sub=2, solid=.03)
    for s in (-1, 1):
        cyl((s * .33, -.72, -.56), .13, .12, shell, rot=(90, 0, s * 26), bev=.025); cyl((s * .345, -.785, -.565), .07, .03, steel, rot=(90, 0, s * 26))
    for k in range(3): box((0, -.865 + k * .004, -.50 - k * .075), (.2, .03, .022), steel)
    # 헬멧
    loft('helm', [(-.45, .80, .55, .96, .08), (-.1, .88, .7, 1.04, .08), (.35, .90, .80, 1.06, .08), (.75, .83, .80, .98, .08), (1.08, .62, .62, .76, .08), (1.27, .34, .34, .44, .08), (1.33, .05, .05, .06, .08)],
         n=56, m=shell, sub=2, solid=.05, cut=lambda c: c.y < -.30 and c.z < .40)
    loft('visor', [(-.24, .72, .84, .3, .0), (.0, .81, .93, .3, .02), (.22, .84, .95, .3, .02), (.44, .83, .90, .3, .03)], n=48, arc=(-96, 96), m=glass, sub=2, solid=.022)
    loft('rimT', [(.43, .85, .93, .3, .03), (.53, .86, .93, .3, .03)], n=48, arc=(-100, 100), m=black, sub=1, solid=.05)
    loft('rimB', [(-.31, .72, .86, .3, .0), (-.23, .73, .87, .3, .0)], n=48, arc=(-96, 96), m=black, sub=1, solid=.04)
    tube([(-.44, -.90, .30), (-.2, -.985, .33), (.1, -.995, .33)], .007, cyan)
    for k, w in enumerate((.2, .13, .17)): box((-.34 + w / 2 - .1, -.985 + k * .002, .20 - k * .055), (w, .008, .014), cyan, bev=0)
    for s in (-1, 1):
        cyl((s * .89, .06, .06), .27, .17, black, rot=(0, 90, 0), bev=.05); cyl((s * .985, .06, .06), .17, .06, shell, rot=(0, 90, 0))
        ring((s * 1.015, .06, .06), .11, .016, cyan, rot=(0, 90, 0))
        for k in range(4): ball((s * (.90 - k * .02), .06 - .1 * k, .50 + .02 * k), .028, steel)
        tube([(s * .62, -.45, -.82), (s * .50, -.42, -.90), (s * .28, .2, -.96)], .09, black)
    tube([(.90, -.1, -.05), (.86, -.55, -.42), (.55, -.86, -.62)], .03, black)
    box((0, -.06, 1.34), (.2, .9, .07), black, rot=(3, 0, 0), bev=.03)
    box((0, -.82, .80), (.34, .08, .2), black, rot=(-30, 0, 0), bev=.03); ball((.09, -.885, .80), .035, orange); ball((-.07, -.885, .80), .05, glass)
    # 가슴 장비
    for s in (-1, 1): box((s * .52, -.64, -1.55), (.2, .1, 1.3), black, rot=(0, s * 15, 0), bev=.04)
    box((0, -.70, -1.82), (.95, .2, .62), shell, bev=.07); box((.22, -.815, -1.72), (.26, .05, .09), orange); box((-.2, -.815, -1.76), (.3, .04, .025), cyan)
    for k in range(3): cyl((-.3 + k * .14, -.82, -1.96), .035, .04, steel, rot=(90, 0, 0))
    tube([(.42, -.78, -1.62), (.85, -.62, -1.2), (.95, -.1, -.7), (.9, .06, -.1)], .035, black)

def foe():  # 노이즈: 깨진 화면을 머리로 쓰는 존재
    case = mat('case', '74392a', .42, .35, bump=.5, scale=14)
    black = mat('blk', '12060a', .25, coat=1)
    cloth = mat('cloth', '4a4344', .8, bump=1, scale=26)
    wire = mat('wire', '9c6650', .38, .4)
    red = mat('red', 'ff2a1c', .4, emit=9)
    dim = mat('dim', 'a8140e', .5, emit=2.2)
    steel = mat('steel', '6d6466', .35, 1, bump=.3, scale=9)
    torso(cloth, case)
    rnd = random.Random(8)
    box((0, .1, .14), (1.72, 1.35, 1.46), case, rot=(0, -5, 0), bev=.16)
    box((0, -.55, .15), (1.46, .12, 1.18), steel, rot=(0, -5, 0), bev=.08)
    box((0, -.605, .15), (1.32, .07, 1.04), black, rot=(0, -5, 0), bev=.05)
    Y = -.66
    # 눈 하나
    ring((.28, Y, .30), .21, .022, red, rot=(90, 0, 0)); ball((.28, Y, .30), .085, red, (1, .4, 1)); ring((.28, Y + .005, .30), .31, .007, dim, rot=(90, 0, 0))
    for a in range(0, 360, 30): box((.28 + .37 * math.cos(math.radians(a)), Y, .30 + .37 * math.sin(math.radians(a))), (.07, .006, .012), dim, rot=(0, -a, 0), bev=0)
    # 깨진 금
    def crack(p, ang, n):
        pts = [p]
        for _ in range(n):
            ang += rnd.uniform(-.7, .7); x, z = pts[-1]; l = rnd.uniform(.1, .22)
            pts.append((max(-.62, min(.62, x + l * math.cos(ang))), max(-.34, min(.64, z + l * math.sin(ang)))))
        for a, b in zip(pts, pts[1:]):
            mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            box((mx, Y, mz), (math.dist(a, b), .006, .007), steel, rot=(0, -math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])), 0), bev=0)
    for ang in (2.6, 3.4, 4.3, 1.9, 5.6): crack((-.22, .26), ang, 5)
    # 파형 입
    for i in range(21):
        h = .03 + abs(math.sin(i * 1.7)) * rnd.uniform(.06, .24) * math.sin(math.pi * (i + .5) / 21)
        box((-.46 + i * .046, Y, -.17), (.02, .008, h), red if i % 4 else dim, bev=0)
    for _ in range(26):
        box((rnd.uniform(-.55, .55), Y + .004, rnd.uniform(-.3, .62)), (rnd.uniform(.03, .2), .004, rnd.uniform(.006, .02)), dim, bev=0)
    for k in range(6): box((-.87, -.2 + k * .12, .52), (.05, .05, .5), black, rot=(0, -5, 0))
    for k, x in enumerate((-.45, -.27, -.09)): cyl((x, -.64 , -.49 + k * .016), .05, .06, red if k == 2 else steel, rot=(90, 0, 0))
    for s in (-1, 1):
        for i in range(5):  # 케이블 다발
            x = s * (.2 + i * .14)
            tube([(x * .7, .2 + i * .05, -.55), (x * 1.25 + s * .15, -.25 + rnd.uniform(-.2, .2), -.95 - i * .03), (x * 1.5, -.55, -1.55 - rnd.random() * .3), (x * 1.1, -.7, -2.2)], .03 + rnd.random() * .025, wire)
        for i in range(3):  # 솟은 파편
            prim('cone', (s * (1.05 + i * .2), .2, -1.0 - i * .24), rot=(0, s * (28 + i * 15), 0), m=case, smooth=False, radius1=.2 - i * .03, depth=.9 - i * .12, vertices=4, bev=.01)
    tube([(-.3, .3, .85), (-.55, .4, 1.3), (-.85, .2, 1.5)], .022, steel); ball((-.85, .2, 1.5), .06, red)
    tube([(.45, .35, .85), (.55, .4, 1.15), (.5, .3, 1.42)], .022, steel)
    for _ in range(34):  # 흩어진 잡음 조각
        a = rnd.uniform(0, 6.28); r = rnd.uniform(1.15, 1.75)
        box((r * math.cos(a), rnd.uniform(-.3, .8), .15 + r * .8 * math.sin(a)), (rnd.uniform(.03, .13), .02, rnd.uniform(.012, .05)), dim if rnd.random() < .7 else case, bev=0)

def light(loc, color, power, size):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = power; l.color = color; l.size = size
    o = bpy.data.objects.new('l', l); o.location = loc; bpy.context.collection.objects.link(o)
    o.rotation_euler = (Vector((0, 0, -.3)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

def render(name, build, key, rim_a, rim_b, gain=1):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build()
    light((-2.6, -3.4, 2.1), key, 170 * gain, 1.6)
    light((3.6, -2.2, .2), (.55, .65, 1), 35 * gain, 3)
    light((-3.2, 2.0, 1.0), rim_a, 260 * gain, 1.0)
    light((3.0, 2.2, 1.4), rim_b, 320 * gain, 1.0)
    sc = bpy.context.scene
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.02, .03, .04, 1); bg.inputs['Strength'].default_value = 1
    cam = bpy.data.cameras.new('c'); cam.lens = 70
    co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    co.location = (-2.5, -8.4, .1)
    co.rotation_euler = (Vector((0, 0, -.28)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 16 if DRAFT else 110; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = (360, 420) if DRAFT else (720, 840)
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.render.filepath = f'/tmp/render/{name}.png'
    bpy.ops.render.render(write_still=True)

CAST = {'hq': (hq, (1, .93, .84), (.35, .75, 1), (1, .48, .18)),
        'me': (me, (.95, .97, 1), (.2, .8, 1), (1, .5, .2)),
        'foe': (foe, (.9, .75, .75), (1, .16, .07), (1, .5, .2), 2.4)}  # 밤 동네 뒤에 서도 보이게 밝게 비춘다
if __name__ == '__main__':
    for n in [a for a in sys.argv[1:] if a in CAST] or CAST:
        render(n, *CAST[n])
        if not DRAFT:
            from PIL import Image
            OUT.mkdir(parents=True, exist_ok=True)
            Image.open(f'/tmp/render/{n}.png').save(OUT / f'{n}.webp', quality=86, method=6)
