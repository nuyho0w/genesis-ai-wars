"""건물 모델의 공통 부품. stage.py(첫 화면)와 district.py(작전판)가 같은 건물을 쓴다.
창 안의 방과 가게 간판은 작은 그림으로 그려 창문과 간판 면에 붙이고, 벽은 벽돌과 타일 결에 빗물 자국을 얹는다."""
import math, pathlib, random, tempfile
import bpy, numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FLOOR, COLS, ROWS = .5, 8, 4
WORDS = ['약국', '김밥', '세탁', '커피', '꽃집', '문구', '빵집', '안경', '분식', '서점', '철물', '이발', '사진관', '노래방', '부동산', '미용실']

def rgb(h): return (*[(v / 255) ** 2.2 for v in bytes.fromhex(h)], 1)
def hexes(h): return tuple(bytes.fromhex(h))

def rooms():
    """불 켜진 방 32칸. 천장등, 커튼, 블라인드, 책장, 사람 그림자가 칸마다 다르다"""
    r, n = random.Random(4), 128; sheet = Image.new('RGB', (COLS * n, ROWS * n))
    for i in range(COLS * ROWS):
        tone = r.choice(['ffbe6e', 'ffcb85', 'ffd9a4', 'ffb25a', 'f3e6c8', 'd3e6ea', 'ffc678']); c = np.array(hexes(tone), float); yy, xx = np.mgrid[0:n, 0:n] / n
        lx, ly = r.uniform(.25, .75), r.uniform(.06, .2); g = .34 + .9 * np.exp(-((xx - lx) ** 2 * 3.2 + (yy - ly) ** 2 * 4.2)); g *= np.where(yy > .8, .62, 1); im = Image.fromarray(np.clip(c * g[..., None], 0, 255).astype('uint8')); d = ImageDraw.Draw(im)
        d.ellipse((lx * n - 9, ly * n - 4, lx * n + 9, ly * n + 4), fill=(255, 250, 232)); dark = tuple(int(v * .24) for v in c)
        for _ in range(r.randint(1, 3)):  # 가구
            x, w, h, q = r.uniform(0, .8) * n, r.uniform(.14, .34) * n, r.uniform(.14, .5) * n, r.uniform(.2, .5); d.rectangle((x, n - h, x + w, n), fill=tuple(int(v * q) for v in c))
        if r.random() < .3: x = r.uniform(.25, .75) * n; d.ellipse((x - 9, n * .42, x + 9, n * .42 + 20), fill=dark); d.rounded_rectangle((x - 19, n * .57, x + 19, n + 20, ), 12, fill=dark)
        k = r.random()
        if k < .42:  # 양옆으로 묶은 커튼
            cc = r.choice([(214, 178, 124), (176, 122, 82), (168, 160, 132), (226, 204, 160)])
            for side in (0, 1):
                w = r.uniform(.14, .44) * n
                for s in range(7): x = s * w / 7; v = .6 + .1 * (s % 2); x = x if not side else n - x - w / 7; d.rectangle((x, 0, x + w / 7 + 1, n), fill=tuple(int(q * v) for q in cc))
        elif k < .72:  # 반쯤 내린 블라인드
            for s in range(int(r.uniform(.25, .9) * 20)): d.rectangle((0, s * 6.4, n, s * 6.4 + 4.4), fill=tuple(int(v * .66) for v in c))
        sheet.paste(im.filter(ImageFilter.GaussianBlur(.7)), ((i % COLS) * n, (i // COLS) * n))
    return sheet

def boards():
    """가게 간판 16개(2×8). 실제 간판의 길쭉한 비율로 그려 글자가 눌리지 않게 한다"""
    f = ImageFont.truetype(str(ROOT / 'public/fonts/Pretendard-Bold.woff'), 98); sheet = Image.new('RGB', (2 * 840, 8 * 128))
    for i, t in enumerate(WORDS):
        back = ['1d6a43', 'b6301b', 'ecdfc0', '23549a', 'e2a51d', '5a2b20', 'e9e3d2', '12635f'][(i * 3) % 8]; im = Image.new('RGB', (840, 128), hexes(back)); d = ImageDraw.Draw(im); ink = (28, 24, 18) if sum(hexes(back)) > 420 else (255, 248, 230)
        gap = 128 if len(t) < 3 else 112; x0 = 420 - gap * (len(t) - 1) / 2
        for n, c in enumerate(t): d.text((x0 + n * gap, 64), c, font=f, anchor='mm', fill=ink)
        for e in (-1, 1): x = 420 + e * (gap * len(t) / 2 + 60); d.ellipse((x - 13, 51, x + 13, 77), fill=ink)
        sheet.paste(im, ((i % 2) * 840, (i // 2) * 128))
    return sheet

def columns():
    """세로 간판 8개. 흰 아크릴에 짙은 글자라 재질에서 색을 입힌다"""
    f = ImageFont.truetype(str(ROOT / 'public/fonts/Pretendard-Bold.woff'), 104); sheet = Image.new('RGB', (8 * 128, 768), (255, 255, 255)); d = ImageDraw.Draw(sheet)
    for i, t in enumerate(WORDS[-4:] + WORDS[:4]):
        d.rectangle((i * 128 + 5, 5, i * 128 + 121, 760), outline=(150, 150, 150), width=5)
        for n, c in enumerate(t): d.text((i * 128 + 64, 768 * (n + 1) / (len(t) + 1)), c, font=f, anchor='mm', fill=(26, 20, 16))
    return sheet

class Mats:
    """장면마다 새로 만드는 재질 모음 (장면을 비우면 재질도 사라진다)"""
    def __init__(s):
        tmp = pathlib.Path(tempfile.mkdtemp()); rooms().save(tmp / 'rooms.png'); boards().save(tmp / 'boards.png'); columns().save(tmp / 'columns.png'); s.rooms, s.boards, s.columns = [bpy.data.images.load(str(tmp / f'{n}.png')) for n in ('rooms', 'boards', 'columns')]; s.memo = {}
    def __call__(s, color, rough=.8, metal=0., emit=0., grime=0., bump=0., tile=None, scale=1.7):
        """tile=(폭, 높이, 어긋남): 벽돌이나 타일 줄눈. 면마다 붙인 UV(미터)를 쓴다"""
        key = (color, rough, metal, emit, grime, bump, tile, scale)
        if key in s.memo: return s.memo[key]
        m = s.memo[key] = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes.new, nt.links.new; p = nt.nodes['Principled BSDF']; c = rgb(color)
        p.inputs['Base Color'].default_value = c; p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
        if emit: p.inputs['Emission Color'].default_value = c; p.inputs['Emission Strength'].default_value = emit
        col = height = None
        if tile:
            uv = N('ShaderNodeUVMap'); b = N('ShaderNodeTexBrick'); b.offset = tile[2]; b.inputs['Scale'].default_value = 1; b.inputs['Brick Width'].default_value, b.inputs['Row Height'].default_value = tile[:2]; b.inputs['Mortar Size'].default_value = tile[1] * .09; b.inputs['Mortar Smooth'].default_value = .3
            b.inputs['Color1'].default_value = (*[v * .86 for v in c[:3]], 1); b.inputs['Color2'].default_value = (*[min(1, v * 1.12) for v in c[:3]], 1); b.inputs['Mortar'].default_value = (*[v * .6 for v in c[:3]], 1); L(uv.outputs[0], b.inputs['Vector']); col = b.outputs['Color']; height = b.outputs['Fac']
        co = N('ShaderNodeTexCoord')
        if grime:  # 큰 얼룩과 아래로 흐른 빗물 자국을 곱한다
            for size, stretch, amount in ((scale, 1, grime), (6.5, .09, grime * .8)):
                mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, stretch); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = size; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .66; r = N('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .34; r.inputs['From Max'].default_value = .66; r.inputs['To Min'].default_value = 1 - amount; r.inputs['To Max'].default_value = 1 + amount * .25
                mix = N('ShaderNodeVectorMath'); mix.operation = 'SCALE'; L(co.outputs['Object'], mp.inputs['Vector']); L(mp.outputs[0], n.inputs['Vector']); L(n.outputs['Fac'], r.inputs['Value']); L(r.outputs[0], mix.inputs['Scale'])
                if col: L(col, mix.inputs[0])
                else: mix.inputs[0].default_value = c[:3]
                col = mix.outputs[0]
        if col: L(col, p.inputs['Base Color'])
        if bump or tile:
            b = N('ShaderNodeBump'); b.inputs['Strength'].default_value = bump or .5; b.inputs['Distance'].default_value = .05 if bump else .012
            if height and not bump: b.invert = True; L(height, b.inputs['Height'])
            else: n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3.2; n.inputs['Detail'].default_value = 5; L(co.outputs['Object'], n.inputs['Vector']); L(n.outputs['Fac'], b.inputs['Height'])
            L(b.outputs[0], p.inputs['Normal'])
        return m
    def picture(s, image, emit, base=.0, rough=.12, tint=(1, 1, 1)):
        """그림이 붙은 빛나는 면. emit=0이면 꺼진 유리나 간판"""
        m = bpy.data.materials.new('p'); m.use_nodes = True; nt = m.node_tree; L = nt.links.new; p = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = image; mul = nt.nodes.new('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = tint; L(t.outputs['Color'], mul.inputs[0])
        dim = nt.nodes.new('ShaderNodeVectorMath'); dim.operation = 'SCALE'; dim.inputs['Scale'].default_value = base; L(mul.outputs[0], dim.inputs[0]); L(dim.outputs[0], p.inputs['Base Color']); L(mul.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = emit; p.inputs['Roughness'].default_value = rough; return m

CUBE = ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))
class Kit:
    """재질마다 면을 모아 메시 하나로 만든다. at으로 자리와 방향을 정한다."""
    def __init__(s): s.parts = {}; s.at = Matrix()
    def add(s, m, pts, faces, uvs): v, f, u = s.parts.setdefault(m, ([], [], [])); b = len(v); v += [tuple(s.at @ Vector(p)) for p in pts]; f += [tuple(b + i for i in q) for q in faces]; u += uvs
    def box(s, m, x0, x1, y0, y1, z0, z1):
        if x1 <= x0 or y1 <= y0 or z1 <= z0: return
        p = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        s.add(m, p, CUBE, [(p[i][0], p[i][1]) if n < 2 else (p[i][0] if n in (2, 4) else p[i][1], p[i][2]) for n, q in enumerate(CUBE) for i in q])
    def pane(s, m, x0, x1, y, z0, z1, cell, cols=COLS, rows=ROWS, turn=False):  # 앞(-y)을 보는 그림 한 칸
        u, v, a, b = (cell % cols) / cols, 1 - (cell // cols + 1) / rows, .97 / cols, .97 / rows; q = [(u, v), (u + a, v), (u + a, v + b), (u, v + b)]
        s.add(m, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], q[-1:] + q[:-1] if turn else q)
    def tube(s, m, x, y, z0, z1, r, sides=14, top=None):
        t = r if top is None else top; p = [(x + q * math.cos(math.tau * i / sides), y + q * math.sin(math.tau * i / sides), z) for z, q in ((z0, r), (z1, t)) for i in range(sides)]
        f = [(i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)] + [tuple(range(sides, 2 * sides))]; s.add(m, p, f, [(0, 0)] * (4 * sides + sides))
    def rod(s, m, a, b, r):  # 두 점을 잇는 가는 막대 (전선, 비스듬한 지지대)
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .95 else Vector((1, 0, 0))).normalized() * r; w = d.cross(u); p = [q + e for q in (a, b) for e in (u, w, -u, -w)]; s.add(m, p, [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], [(0, 0)] * 16)
    def build(s, world=None):
        out = []
        for m, (v, f, u) in s.parts.items():
            me = bpy.data.meshes.new('k'); me.from_pydata(v, [], f); me.materials.append(m); world and me.transform(world); me.polygons.foreach_set('use_smooth', [True] * len(f)); me.set_sharp_from_angle(angle=.7); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(u, dtype=np.float32).ravel())
            o = bpy.data.objects.new('k', me); bpy.context.collection.objects.link(o); out.append(o)
        return out

BRICK, TILE, PANEL = (.17, .062, .5), (.2, .1, .5), (1.02, .5, 0)
LOOKS = [  # 벽 색, 벽 결, 돌림띠 색, 창 배치
    ('b3a78c', TILE, 'd0c6ae', 'office'), ('8a4630', BRICK, 'b9a98c', 'brick'), ('5d7268', TILE, 'a9b5a8', 'ribbon'), ('b9ab8a', None, '8f826a', 'balcony'), ('5b5a57', PANEL, '85827a', 'fin'),
    ('a5694a', BRICK, 'd3c4a6', 'brick'), ('8f958f', PANEL, 'b5b8b0', 'office'), ('a08a6a', BRICK, 'cdbf9f', 'balcony'), ('6f7d86', TILE, 'a4aeb2', 'ribbon'), ('c3b899', None, '937f60', 'fin')]

def building(k, M, r, w, d, h, look, glass, shop=None, board=None, side_sign=None, fine=True, ground=True, flip=True):
    """glass() → 창 재질, shop 가게 유리, board 가게 간판, side_sign 세로로 튀어나온 간판"""
    color, tile, trim, kind = LOOKS[look % len(LOOKS)]; W = M(color, .86, grime=.42, tile=tile if fine else None); B = M(trim, .78, grime=.38); steel = M('6f7476', .42, .75); frame = M('25292b', .4, .5); unit = M('c4c0b3', .55, grime=.3); dark = M('101416', .2, .2); n = max(1, round(h / FLOOR)); h = n * FLOOR; deep = .075
    k.box(W, -w / 2 + deep, w / 2 - deep, -d / 2 + deep, d / 2 - deep, 0, h); base = k.at
    for side in range(4 if fine else 2):
        k.at = base @ Matrix.Rotation(side * math.pi / 2, 4, 'Z'); X, D = (w / 2, d / 2) if side % 2 == 0 else (d / 2, w / 2); X -= .004 * (side % 2); y = -D; stair = None if X < .7 else (1 if side == 0 else -1)
        cols = max(2, round(2 * X / {'office': .5, 'brick': .62, 'ribbon': .4, 'balcony': .9, 'fin': .36}[kind])); m0 = .1; cw = (2 * X - 2 * m0) / cols
        for f in range(n):
            z = f * FLOOR
            if f == 0 and ground and side in (0, 1):  # 1층 가게: 안쪽으로 들어간 유리문, 차양, 간판 두 개
                shops = 2 if X > .8 else 1; sw = (2 * X - .16) / shops; k.box(B, -X, X, y, y + deep, .47, .5)
                for c in range(shops + 1): a = -X + .0 + c * (2 * X - .1) / shops; k.box(W, a, a + .1, y, y + deep + .02, 0, .5)
                for c in range(shops):
                    a = -X + .1 + c * (2 * X - .1) / shops; b = a + (2 * X - .1) / shops - .1; k.pane(shop or dark, a, b, y + .05, .05, .345, r.randrange(32)); k.box(B, a, b, y + .03, y + .07, 0, .05)
                    for g in range(4): x = a + g * (b - a) / 3; k.box(frame, x - .01, x + .01, y + .03, y + .05, .05, .345)
                    if board: k.box(frame, a - .03, b + .03, y - .06, y, .34, .49); k.pane(board, a - .02, b + .02, y - .062, .348, .482, r.randrange(16), 2, 8)
                    if fine: p = k.at; k.at = p @ Matrix.Translation((0, y, .345)) @ Matrix.Rotation(.42, 4, 'X'); k.box(M(r.choice(('9c2f20', '28553f', '2c4b74', 'b08a2c', '7c7667')), .85, grime=.3), a - .02, b + .02, -.2, -.0, -.012, 0); k.at = p
                continue
            lo, hi = {'office': (.15, .44), 'brick': (.14, .42), 'ribbon': (.16, .43), 'balcony': (.05, .43), 'fin': (.07, .46)}[kind]
            k.box(W, -X, X, y, y + deep, z, z + lo); k.box(W, -X, X, y, y + deep, z + hi, z + FLOOR)
            k.box(W, -X, -X + m0, y, y + deep, z + lo, z + hi); k.box(W, X - m0, X, y, y + deep, z + lo, z + hi)
            pier = {'office': .07, 'brick': .17, 'ribbon': .018, 'balcony': .09, 'fin': .09}[kind]
            for c in range(cols):
                a = -X + m0 + c * cw + pier / 2; b = a + cw - pier; stairs = fine and kind != 'ribbon' and stair and c == (cols - 1 if stair > 0 else 0) and cols > 2
                k.box(W if pier > .05 else frame, max(a - pier, -X + m0), a, y + (0 if pier > .05 else .03), y + deep, z + lo, z + hi)
                if c == cols - 1: k.box(W if pier > .05 else frame, b, min(b + pier, X - m0), y + (0 if pier > .05 else .03), y + deep, z + lo, z + hi)
                if stairs:  # 계단실: 좁고 긴 창 하나
                    q = (b - a) * .3; k.box(W, a, a + q, y, y + deep, z + lo, z + hi); k.box(W, b - q, b, y, y + deep, z + lo, z + hi); k.pane(glass(), a + q, b - q, y + .055, z + lo, z + hi, r.randrange(32)); continue
                halves = 2 if b - a > .3 and fine else 1
                for g in range(halves): p0 = a + g * (b - a) / halves; k.pane(glass(), p0, p0 + (b - a) / halves, y + .055, z + lo, z + hi, r.randrange(32))
                if not fine: continue
                k.box(frame, a, b, y + .03, y + .056, z + hi - .016, z + hi); k.box(frame, a, b, y + .03, y + .056, z + lo, z + lo + .016)
                if halves == 2: k.box(frame, (a + b) / 2 - .011, (a + b) / 2 + .011, y + .032, y + .056, z + lo, z + hi)
                if kind in ('brick', 'office'): k.box(B, a - .025, b + .025, y - .03, y + .05, z + lo - .035, z + lo)
                if kind == 'brick': k.box(B, a - .02, b + .02, y - .012, y + .02, z + hi, z + hi + .04)
                if kind == 'brick' and f < 3 and r.random() < .5:
                    for g in range(6): x = a + .02 + g * (b - a - .04) / 5; k.box(steel, x - .004, x + .004, y - .02, y - .012, z + lo, z + hi)
                if kind != 'balcony' and r.random() < (.3 if kind == 'brick' else .12):  # 실외기와 받침
                    x = a + r.uniform(0, max(.001, b - a - .2)); k.box(unit, x, x + .19, y - .15, y - .03, z - .055, z + .085); k.pane(dark, x + .025, x + .125, y - .152, z - .035, z + .065, 0); k.box(steel, x, x + .012, y - .15, y, z - .07, z - .055); k.box(steel, x + .178, x + .19, y - .15, y, z - .07, z - .055)
            if kind == 'ribbon' and fine: k.box(B, -X - .015, X + .015, y - .045, y, z + .0, z + .1); k.box(frame, -X, X, y - .012, y, z + .1, z + .115)
            if kind == 'office' and fine: k.box(B, -X - .01, X + .01, y - .022, y, z + .455, z + .5)
            if kind == 'fin' and fine:
                for c in range(cols + 1): x = -X + m0 + c * cw; k.box(B, x - .032, x + .032, y - .1, y, z, z + FLOOR)
            if kind == 'balcony' and fine:
                k.box(B, -X + .02, X - .02, y - .2, y, z - .015, z + .025); k.box(W, -X + .02, X - .02, y - .2, y - .18, z + .025, z + .1); k.box(steel, -X + .02, X - .02, y - .196, y - .184, z + .165, z + .177)
                for g in range(cols * 4 + 1): x = -X + .03 + g * (2 * X - .06) / (cols * 4); k.box(steel, x - .005, x + .005, y - .194, y - .186, z + .1, z + .17)
                for c in range(1, cols): x = -X + m0 + c * cw; k.box(W, x - .02, x + .02, y - .18, y, z, z + FLOOR)
                if r.random() < .5: x = -X + .15 + r.random() * (2 * X - .5); k.box(unit, x, x + .19, y - .16, y - .04, z + .025, z + .17)
                if r.random() < .35:  # 빨래
                    x = -X + .15 + r.random() * (2 * X - .6)
                    for g in range(4): k.box(M(r.choice(('d9d2c0', '6c8aa0', 'b06a52', '8a927c')), .95), x + g * .08, x + g * .08 + .06, y - .1, y - .095, z + r.uniform(.16, .22), z + .36)
        if fine and side in (1, 3):  # 가스관과 홈통
            x = X - .05; k.box(M('c9a63a', .5, grime=.3), x - .012, x + .012, y - .035, y - .012, .3, h - .1); k.box(unit, -X + .03, -X + .065, y - .05, y - .01, 0, h)
        if fine and side_sign and side in (0, 1):
            top = min(h - .15, 2.7); k.box(frame, X - .1, X - .03, y - .4, y - .06, .62, top); q = k.at; word = r.randrange(8)
            for e in (-1, 1): k.at = q @ Matrix.Translation((X - .065, y - .23, 0)) @ Matrix.Rotation(e * math.pi / 2, 4, 'Z'); k.pane(side_sign, -.155, .155, -.04, .65, top - .03, word, 8, 1)
            k.at = q
            k.box(steel, X - .08, X - .05, y - .06, y, .8, .84); k.box(steel, X - .08, X - .05, y - .06, y, top - .2, top - .16)
        k.box(W, -X, X, y, y + .07, h, h + .15); k.box(B, -X - .02, X + .02, y - .02, y + .09, h + .15, h + .18)
    k.at = base
    # 옥상: 초록 방수 페인트, 계단실, 물탱크, 실외기, 배관, 화분
    k.box(M(('3a7a58', '43815f', '2f6b4d', '7d786b', '3f7a66')[look % 5], .62, grime=.5, scale=3), -w / 2 + .06, w / 2 - .06, -d / 2 + .06, d / 2 - .06, h, h + .02)
    if r.random() < .5 and flip: k.at = base @ Matrix.Scale(-1, 4, Vector((1, 0, 0)))
    hx0, hx1, hy0, hy1 = -w * .4, -w * .06, d * .04, d * .4; k.box(W, hx0, hx1, hy0, hy1, h, h + .44); k.box(B, hx0 - .05, hx1 + .05, hy0 - .05, hy1 + .05, h + .44, h + .48)
    if not fine: k.at = base; return h
    k.box(M('47605a', .5, .3, grime=.3), hx0 + .1, hx0 + .28, hy0 - .012, hy0, h + .02, h + .32); k.box(steel, hx0 + .08, hx0 + .3, hy0 - .09, hy0, h + .35, h + .365)
    for g in range(r.choice((1, 2))):
        x = w * (.14 + g * .2); t = M(r.choice(('d8a11e', 'd8a11e', '2f6f96', 'd6d1c2', 'c4c0b0')), .42, grime=.22); k.tube(t, x, d * .24, h + .14, h + .42, .155, 18); k.tube(t, x, d * .24, h + .42, h + .47, .155, 18, .07); k.box(steel, x - .15, x + .15, d * .24 - .15, d * .24 + .15, h + .11, h + .14)
        for a, b in ((-1, -1), (1, -1), (-1, 1), (1, 1)): k.box(steel, x + a * .13 - .01, x + a * .13 + .01, d * .24 + b * .13 - .01, d * .24 + b * .13 + .01, h, h + .12)
    for c in range(r.randint(2, 4)):
        x = -w * .38 + c * .3
        if x + .22 > w * .42: break
        k.box(unit, x, x + .22, -d * .36, -d * .22, h + .03, h + .22); k.pane(dark, x + .03, x + .15, -d * .36 - .002, h + .05, h + .2, 0); k.rod(unit, (x + .2, -d * .22, h + .1), (x + .24, d * .05, h + .03), .012)
    for c in range(r.randint(0, 3)): x = w * .1 + c * .15; k.box(M('8f4b32', .9), x, x + .12, -d * .02, d * .07, h + .02, h + .09); k.box(M('33502f', .95, grime=.5), x + .01, x + .11, -d * .01, d * .06, h + .09, h + .09 + r.uniform(.05, .13))
    mx = hx0 + .2; k.rod(steel, (mx, hy1 - .1, h + .48), (mx, hy1 - .1, h + 1.05), .011)
    for q, e in ((.92, .15), (.82, .12), (.72, .09)): k.rod(steel, (mx - e, hy1 - .1, h + q), (mx + e, hy1 - .1, h + q), .006)
    k.at = base; return h

def tree(k, M, r, x, y, z, s):
    """줄기와 잎 수백 장"""
    bark = M('3f3428', .95); leaves = [M(c, .8) for c in ('2c4a2e', '375a35', '23402a')]; k.tube(bark, x, y, z, z + .55 * s, .035 * s, 7, .022 * s); blobs = [(r.uniform(-.2, .2), r.uniform(-.2, .2), r.uniform(.62, 1.0), r.uniform(.17, .27)) for _ in range(6)]
    for bx, by, bz, br in blobs:
        k.rod(bark, (x, y, z + .45 * s), (x + bx * s, y + by * s, z + bz * s), .01 * s)
        for _ in range(85):
            v = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized() * br * r.uniform(.55, 1.05); c = Vector((x, y, z)) + Vector((bx, by, bz)) * s + v * s; a = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(); u = a.cross(v).normalized() * .05 * s; w = (v.normalized() + a * .5).cross(u).normalized() * .035 * s; k.add(r.choice(leaves), [c - u, c - w, c + u, c + w], [(0, 1, 2, 3)], [(0, 0)] * 4)

def car(k, M, r, x, y, z, rot, m, head=None, tail=None, taxi=False):
    """승용차나 승합차. 차체는 앞뒤로 이어 붙인 둥근 단면이다. head, tail은 켜진 전조등과 미등 재질"""
    dark, glass, chrome, grey = M('0c0e10', .7), M('10171b', .06, .3), M('c8cac6', .22, .9), M('b5b2a6', .4, grime=.2)
    at = k.at = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, 'Z'); van = not taxi and r.random() < .25
    def loft(mat, rings, n=14):  # rings: (x, 반폭, 아래, 위)
        pts = []
        for u, hw, lo, hi in rings:
            for i in range(n): a = math.tau * (i + .5) / n; c, q = math.cos(a), math.sin(a); pts.append((u, hw * math.copysign(abs(c) ** .45, c), (lo + hi) / 2 + (hi - lo) / 2 * math.copysign(abs(q) ** .6, q)))
        f = [(b * n + i, b * n + (i + 1) % n, (b + 1) * n + (i + 1) % n, (b + 1) * n + i) for b in range(len(rings) - 1) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(len(pts) - n, len(pts)))]
        k.add(mat, pts, [q[::-1] for q in f], [(0, 0)] * ((len(rings) - 1) * n * 4 + 2 * n))
    hood = .165 if van else .14; loft(m, [(-.395, .115, .07, .135), (-.385, .138, .05, .155), (-.33, .153, .042, .165), (-.1, .158, .04, .168), (.14, .158, .04, .168), (.3, .153, .042, hood + .01), (.37, .138, .05, hood - .012), (.392, .112, .068, hood - .035)])
    a0, b0, a1, b1, t = (-.375, .27, -.35, .17, .325) if van else (-.3, .17, -.19, .05, .255)  # 유리창: 아래 앞뒤, 위 앞뒤, 지붕 높이
    lo, w0, w1 = .158, .142, .112; q = [(a0, -w0, lo), (b0, -w0, lo), (b0, w0, lo), (a0, w0, lo), (a1, -w1, t), (b1, -w1, t), (b1, w1, t), (a1, w1, t)]
    k.add(glass, q, ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)), [(0, 0)] * 16); loft(m, [(a1 - .012, w1 * .86, t - .008, t + .006), (a1 + .03, w1 + .006, t - .01, t + .014), (b1 - .03, w1 + .006, t - .01, t + .014), (b1 + .012, w1 * .86, t - .008, t + .006)])
    for n in range(4): k.rod(m, q[n], q[n + 4], .011)
    for u in ((-.16, .03) if van else (-.06,)):  # 기둥과 문틈
        for e in (-1, 1): k.rod(m, (u, e * w0, lo), (u, e * w1, t), .009); k.box(dark, u - .002, u + .002, e * .158 - .002, e * .158 + .002, .06, .155)
    for e in (-1, 1): k.box(chrome, -.3, .22, e * .156 - .003, e * .156 + .003, .152, .157); k.box(m, b0 - .05, b0 - .02, e * .175 - .014, e * .175 + .014, .168, .19)
    for s in (-.235, .245):
        for e in (-1, 1): k.at = at @ Matrix.Translation((s, e * .15, .058)) @ Matrix.Rotation(-e * math.pi / 2, 4, 'X'); k.tube(dark, 0, 0, -.03, .0095, .07, 20); k.tube(M('1a1c1e', .8), 0, 0, -.03, .014, .057, 20); k.tube(chrome, 0, 0, .0, .017, .034, 12); k.tube(dark, 0, 0, .0, .019, .01, 8)
    k.at = at
    for e in (-1, 1): k.box(head or grey, .372, .39, e * .1 - .028, e * .1 + .028, hood - .05, hood - .024); k.box(tail or M('6a1610', .25), -.396, -.38, e * .105 - .026, e * .105 + .026, .105, .135)
    k.box(dark, .385, .3965, -.06, .06, .07, .092); k.box(grey, -.4, -.392, -.045, .045, .075, .1)
    if taxi: k.box(M('ffd98a', emit=5.), -.1, -.05, -.05, .05, t + .012, t + .045)
    k.at = Matrix()
