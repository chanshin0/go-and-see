"""밤의 식탁. 등불 하나, 펴 둔 수첩, 붉은 색연필, 엎어 둔 휴대폰, 식은 찻잔, 창.
  blender -b --factory-startup -P art/table.py -- <나갈 폴더> <표본 수> <그림 이름> [크기 배율]
그림 이름: 구도-때[-w], 예: phone-night, wide-morning, phone-night-w(붉은 글씨가 적힌 판)
길이의 단위는 10cm다.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from kit import *
from kit import _fin
PAPER = os.path.join(HERE, 'paper', 'out')

# ── 재질 ───────────────────────────────────────────────
def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; return m, t.nodes, t.links, t.nodes['Principled BSDF']

def ramp(n, stops):
    r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for x, (at, c) in zip(e, stops): x.position = at; x.color = lin(c)
    return r

def wood(a='#5B3A22', b='#8A5E38', c='#A97B4C', rough=.42, seed=0, along='X'):
    """결이 길게 흐르는 나무. 결은 색과 겉면의 높낮이에 함께 쓴다."""
    m, n, l, bs = nodes('wood'); tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (seed * 3.1, seed * 1.7, seed)
    mp.inputs['Scale'].default_value = (.16, 1, 1) if along == 'X' else (1, .16, 1) if along == 'Y' else (1, 1, .16); l.new(tc.outputs['Object'], mp.inputs[0])
    big = n.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 1.6; big.inputs['Detail'].default_value = 3; big.inputs['Distortion'].default_value = 1.1; l.new(mp.outputs[0], big.inputs['Vector'])
    fine = n.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 26; fine.inputs['Detail'].default_value = 9; fine.inputs['Roughness'].default_value = .7; l.new(mp.outputs[0], fine.inputs['Vector'])
    ring = n.new('ShaderNodeMath'); ring.operation = 'MULTIPLY'; ring.inputs[1].default_value = 9; l.new(big.outputs['Fac'], ring.inputs[0]); saw = n.new('ShaderNodeMath'); saw.operation = 'PINGPONG'; saw.inputs[1].default_value = 1; l.new(ring.outputs[0], saw.inputs[0])
    mix = n.new('ShaderNodeMix'); mix.inputs['Factor'].default_value = .55; l.new(saw.outputs[0], mix.inputs['A']); l.new(fine.outputs['Fac'], mix.inputs['B'])
    r = ramp(n, [(.2, a), (.5, b), (.82, c)]); l.new(mix.outputs['Result'], r.inputs[0]); l.new(r.outputs[0], bs.inputs['Base Color'])
    bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .22; bu.inputs['Distance'].default_value = .012; l.new(fine.outputs['Fac'], bu.inputs['Height']); l.new(bu.outputs[0], bs.inputs['Normal'])
    bs.inputs['Roughness'].default_value = rough; bs.inputs['Coat Weight'].default_value = .12; bs.inputs['Coat Roughness'].default_value = .35; return m

def paper(path):
    """글이 적힌 종이. 섬유 결만큼 살짝 울퉁불퉁하고 빛이 조금 스민다."""
    m, n, l, b = nodes(path); t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path, check_existing=True); t.extension = 'EXTEND'; l.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .85; b.inputs['Specular IOR Level'].default_value = .2
    no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 55; no.inputs['Detail'].default_value = 8; tc = n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'], no.inputs['Vector']); bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .16; bu.inputs['Distance'].default_value = .01; l.new(no.outputs['Fac'], bu.inputs['Height']); l.new(bu.outputs[0], b.inputs['Normal']); return m

def lit(path):
    m, n, l, b = nodes(path + 'lit'); t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path, check_existing=True); e = n.new('ShaderNodeEmission'); e.inputs[1].default_value = 1.1; l.new(t.outputs[0], e.inputs[0]); l.new(e.outputs[0], n['Material Output'].inputs['Surface']); return m

def edges():
    """겹친 종이의 옆면."""
    m, n, l, b = nodes('edges'); tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.6, .6, 260); no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1; no.inputs['Detail'].default_value = 2; l.new(tc.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], no.inputs['Vector'])
    r = ramp(n, [(.35, '#A99C82'), (.62, '#F4EDDA')]); l.new(no.outputs['Fac'], r.inputs[0]); l.new(r.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .9; return m

def hanji(on):
    """한지 등갓: 빛이 스며 나오고 닥나무 섬유가 비친다."""
    m, n, l, b = nodes('hanji'); o = n['Material Output']; tc = n.new('ShaderNodeTexCoord'); no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 24; no.inputs['Detail'].default_value = 12; no.inputs['Distortion'].default_value = .9; l.new(tc.outputs['Object'], no.inputs['Vector'])
    r = ramp(n, [(.3, '#77643F'), (.46, '#94825C'), (.7, '#A89873')] if on else [(.3, '#CDBB95'), (.46, '#E6DABB'), (.7, '#F2E9D2')]); l.new(no.outputs['Fac'], r.inputs[0]); tr = n.new('ShaderNodeBsdfTranslucent'); df = n.new('ShaderNodeBsdfDiffuse'); mx = n.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .68
    l.new(r.outputs[0], tr.inputs[0]); l.new(r.outputs[0], df.inputs[0]); l.new(tr.outputs[0], mx.inputs[1]); l.new(df.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], o.inputs['Surface']); return m

def linen():
    m, n, l, b = nodes('linen'); o = n['Material Output']; tr = n.new('ShaderNodeBsdfTranslucent'); df = n.new('ShaderNodeBsdfDiffuse'); tp = n.new('ShaderNodeBsdfTransparent'); a = n.new('ShaderNodeMixShader'); a.inputs[0].default_value = .5; c = n.new('ShaderNodeMixShader'); c.inputs[0].default_value = .8
    for x in (tr, df): x.inputs[0].default_value = lin('#E4DDCB')
    l.new(tr.outputs[0], a.inputs[1]); l.new(df.outputs[0], a.inputs[2]); l.new(tp.outputs[0], c.inputs[1]); l.new(a.outputs[0], c.inputs[2]); l.new(c.outputs[0], o.inputs['Surface']); return m

def glow(color, k=1):
    m, n, l, b = nodes('glow'); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = lin(color); e.inputs[1].default_value = k; l.new(e.outputs[0], n['Material Output'].inputs['Surface']); return m

def sky(stops, k):
    m, n, l, b = nodes('sky'); tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); r = ramp(n, stops); e = n.new('ShaderNodeEmission'); e.inputs[1].default_value = k
    l.new(tc.outputs['UV'], sp.inputs[0]); l.new(sp.outputs['Y'], r.inputs[0]); l.new(r.outputs[0], e.inputs[0]); l.new(e.outputs[0], n['Material Output'].inputs['Surface']); return m

# ── 물건 ───────────────────────────────────────────────
W, H, T = 1.5, 2.1, .15      # 한 쪽의 폭과 높이, 종이 뭉치의 두께
def top(x):
    """펴 둔 쪽의 옆모습: 가운데 골에서 솟았다가 바깥으로 눕는다."""
    return .012 + T * (1 - math.exp(-x / .085)) * (1 - .34 * (x / W) ** 2)

def notebook(p, rot, left='left1', right='right1'):
    """펴 둔 수첩. left와 right는 두 쪽에 입힐 그림의 이름(art/paper/out의 png) 또는 전체 경로."""
    before = set(bpy.data.objects); e = edges()
    slab((0, 0, -.035), 2 * W + .14, H + .12, .035, .07, mat('#28423F', .8, grain=.9, scale=150), edge=.012)
    for s, name in ((1, right), (-1, left)):
        lift = lambda u, v, s=s: .10 * max(0, u - .72) ** 2 / .0784 * max(0, .32 - v) / .32 if s > 0 else 0
        X = lambda u, s=s: s * u * W
        pic = paper(name if os.path.isabs(name) else os.path.join(PAPER, name + '.png'))
        o = surf(lambda u, v: (X(u if s > 0 else 1 - u), (v - .5) * H, top((u if s > 0 else 1 - u) * W) + .006 + lift(u, v)), pic, 80, 30)
        plain = mat('#EFE7D3', .9)
        for i in range(3): # 맨 위 몇 장은 낱장으로 조금씩 어긋난다
            d = .012 * (i + 1); surf(lambda u, v, d=d, i=i: (s * u * (W + d * .8), (v - .5) * (H - .01 * i), top(u * W) - .004 * i), plain, 60, 2)
        side = lambda x, y: (lambda u, v: (s * (x if x is not None else u * W), y if y is not None else (u - .5) * H, v * (top(W if x is not None else u * W) - .012)))
        surf(side(W, None), e, 40, 4); surf(side(None, -H / 2), e, 60, 4); surf(side(None, H / 2), e, 60, 4)
    tube([(0, H / 2 - .02, .03), (.05, H / 2 + .1, .02), (.09, H / 2 + .34, .012), (.05, H / 2 + .55, .01)], .012, mat('#C79A3E', .7))
    group(before, p, rot)

def group(before, p, rot, tilt=(0, 0)):
    e = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(e)
    for o in set(bpy.data.objects) - before - {e}:
        if o.parent is None: o.parent = e
    e.location = p; e.rotation_euler = (*tilt, rot); return e

def pencil(p, rot, tilt=0):
    before = set(bpy.data.objects); red = mat('#A8210F', .5, coat=.2); L = 1.62
    def hexa(r0, r1, x0, x1, m):
        surf(lambda u, v: (x0 + (x1 - x0) * v, (r0 + (r1 - r0) * v) * math.cos(u * 2 * math.pi), (r0 + (r1 - r0) * v) * math.sin(u * 2 * math.pi)), m, 6, 1, smooth=False)
    hexa(.042, .042, 0, L, red); hexa(.0001, .042, -.004, 0, mat('#8E2113', .4)); hexa(.0425, .0425, .1, .17, mat('#C9A24B', .3, metal=.9))
    lathe_x = lambda pr, m: surf(lambda u, v: (lambda i, t: (lambda r, x: (x, r * math.cos(u * 2 * math.pi), r * math.sin(u * 2 * math.pi)))(pr[i][0] * (1 - t) + pr[i + 1][0] * t, pr[i][1] * (1 - t) + pr[i + 1][1] * t))(min(int(v * (len(pr) - 1)), len(pr) - 2), v * (len(pr) - 1) - min(int(v * (len(pr) - 1)), len(pr) - 2)), m, 40, 24)
    lathe_x([(.041, L - .004), (.016, L + .2)], mat('#D8B27C', .7, grain=.6, scale=90)); lathe_x([(.017, L + .195), (.004, L + .262), (.0001, L + .264)], mat('#B5301B', .55))
    group(before, p, rot, (0, tilt))

def handset(p, rot, up=False):
    """휴대폰. 엎어 두면 뒷면이, 바로 두면 까만 화면이 보인다. 어느 회사 것도 아니다."""
    before = set(bpy.data.objects); slab((0, 0, 0), .76, 1.58, .085, .12, mat('#3A4746', .34, coat=.3, metal=.25), edge=.03)
    if up: slab((0, 0, .083), .71, 1.53, .004, .1, mat('#101A1B', .12, coat=1), edge=.001); surf(lambda u, v: ((u - .5) * .66, (v - .5) * 1.4, .0885), lit(os.path.join(PAPER, 'call.png')), 1, 1)
    else:
        slab((-.17, .55, .08), .3, .32, .03, .075, mat('#2E3938', .3, coat=.4), edge=.012)
        for x, y in ((-.235, .61), (-.105, .61), (-.17, .49)): cyl((x, y, .112), .047, .016, mat('#141A1B', .12, coat=1), bevel=.005); cyl((x, y, .121), .026, .004, mat('#26404A', .08, coat=1), bevel=.001)
    group(before, p, rot)

def cup(p, tea=.33):
    g = mat('#A9BCAB', .2, sss=.12, coat=.9, grain=.16, scale=9)
    lathe([(0, .03), (.2, .03), (.22, 0), (.245, 0), (.25, .05), (.33, .13), (.4, .3), (.425, .5), (.43, .56), (.418, .57), (.4, .555), (.39, .48), (.365, .3), (.29, .14), (.16, .09), (0, .085)], g, (p[0], p[1], p[2] + .055))
    lathe([(0, tea), (.36, tea), (.374, tea + .006)], mat('#7A4A1C', .05, coat=1), (p[0], p[1], p[2] + .055), soft=0)
    lathe([(0, .02), (.3, .02), (.32, 0), (.36, 0), (.4, .03), (.6, .055), (.625, .075), (.6, .08), (.38, .058), (0, .052)], wood('#4A2E1B', '#6B452A', '#875C39', .4, 7), p)

def lampstand(p, on, k=1.0):
    x, y, z = p; dark = wood('#2C1B11', '#432A1A', '#5B3B25', .35, 3, 'Z'); brass = mat('#B48A45', .3, metal=1)
    lathe([(0, 0), (.62, 0), (.66, .03), (.66, .1), (.6, .15), (.2, .18), (.12, .24), (0, .24)], dark, p)
    cyl((x, y, z + 1.45), .05, 2.6, dark, bevel=.01)
    R0, R1, z0, z1 = 1.04, .68, 2.1, 3.5; paper_m = hanji(on)
    lathe([(R0, z0), (R0 * .75 + R1 * .25, z0 * .75 + z1 * .25), ((R0 + R1) / 2, (z0 + z1) / 2), (R1, z1)], paper_m, p, soft=0)
    for r, h in ((R0, z0), (R1, z1)):
        bpy.ops.mesh.primitive_torus_add(location=(x, y, z + h), major_radius=r, minor_radius=.022, major_segments=128); _fin(bpy.context.object, dark)
    for i in range(10):
        a = i * math.pi / 5 + .2; tube([(x + R0 * math.cos(a), y + R0 * math.sin(a), z + z0), (x + R1 * math.cos(a), y + R1 * math.sin(a), z + z1)], .012, dark, True)
    for a in (0, 2.09, 4.19): tube([(x, y, z + 2.7), (x + .84 * math.cos(a), y + .84 * math.sin(a), z + 2.6)], .012, brass, True)
    ball((x, y, z + 2.8), .16, glow('#FFD9A0', 5 * k) if on else mat('#F2EDE0', .2))
    if on: lamp((x, y, z + 2.72), 1500 * k, .14, (1, .72, .42))

def window(cx, z0, w, h, y, time, drop=1.6):
    f = wood('#6B4A30', '#8A6444', '#A47E5A', .5, 5, 'Z'); wall = mat('#C9C2AE', .92, grain=.35, scale=5); D = .5
    for p, s in (((cx - w / 2 - 9, y + D / 2, 6), (18, D, 18)), ((cx + w / 2 + 9, y + D / 2, 6), (18, D, 18)), ((cx, y + D / 2, z0 / 2 - 2), (w, D, z0 + 4)), ((cx, y + D / 2, z0 + h + 4), (w, D, 8))): box(p, s, wall, .01)
    if z0 > 2: box((cx, y + D / 2 - .012, z0 / 2 - 2), (44, D, z0 + 4), wall, .01) # 창을 올렸을 때 벽의 이음매를 가린다
    t = .13
    for p, s in (((cx - w / 2, y - .02, z0 + h / 2), (t, .3, h + t)), ((cx + w / 2, y - .02, z0 + h / 2), (t, .3, h + t)), ((cx, y - .02, z0 + h), (w + t, .3, t)), ((cx, y + .12, z0 + h / 2), (t, .14, h)), ((cx, y - .1, z0), (w + .5, .62, .12))): box(p, s, f, .015)
    for i in (1, 2): box((cx, y + .14, z0 + h * i / 3), (w, .07, .06), f, .01)
    for i in (1, 3): box((cx - w / 2 + w * i / 4, y + .14, z0 + h / 2), (.06, .07, h), f, .01)
    S = {'night': ([(0, '#1B3440'), (.45, '#10232F'), (1, '#070F17')], .16, ('#0C1B22', '#09151B', '#060F14')),
         'dawn': ([(0, '#F0B48C'), (.3, '#E0A89A'), (.55, '#93A0B4'), (1, '#4E6480')], 1.0, ('#6F7F93', '#4C5F70', '#33454F')),
         'morning': ([(0, '#FFF3D6'), (.35, '#EAF0E4'), (1, '#A8CBD8')], 3.0, ('#C4D3C6', '#93B09A', '#5F8468')),
         'dusk': ([(0, '#FFC27A'), (.35, '#EFA077'), (.7, '#A88A96'), (1, '#61688A')], 1.3, ('#A9837E', '#77646B', '#4B4A55'))}[time]
    surf(lambda u, v: ((u - .5) * 80 + cx, 40, -8 + v * 34), sky(S[0], S[1]), 1, 1)
    random.seed(4)
    for i, (c, yy, hh) in enumerate(zip(S[2], (34, 28, 22), (1.6, -.6, -2.6))):
        ph = random.random() * 9; surf(lambda u, v, yy=yy, hh=hh, ph=ph: ((u - .5) * 70 + cx, yy, -9 + v * (9 + hh + 1.5 * math.sin(u * 11 + ph) + .7 * math.sin(u * 27 + ph * 2))), glow(c, S[1]), 160, 1)
    if time == 'night':
        dark = glow('#0A1319', .16); warm = [glow(c, .75) for c in ('#FFC77A', '#FFD9A0', '#F2B25E')] # 멀리 선 아파트 몇 채와 아직 켜진 창
        for bx, bw, top_z in ((cx - 7.6, 2.6, 2.4), (cx - 4.2, 3.0, 1.3), (cx - .2, 2.5, 2.9), (cx + 3.2, 3.2, 1.7)):
            surf(lambda u, v: (bx + (u - .5) * bw, 30, -9 + v * (9 + top_z)), dark, 1, 1)
            for i in range(4):
                for j in range(9):
                    if random.random() < .24: surf(lambda u, v: (bx + (i - 1.5) * bw / 4.6 + (u - .5) * .26, 29.9, top_z - .55 - j * .62 + (v - .5) * .22), random.choice(warm), 1, 1)
    cu = linen(); x0 = cx - w / 2 - .5
    surf(lambda u, v: (x0 + u * 1.5 * (1 - .22 * math.sin(v * 3.1)), y - .28 + .1 * math.sin(u * 30 + .4 * math.sin(v * 4)) + .03 * math.sin(u * 71), z0 - drop + v * (h + .7 + drop)), cu, 200, 30)

def table(y0=-6, y1=3.9, x0=-20, x1=14):
    n = 6; d = (y1 - y0) / n
    for i in range(n): box(((x0 + x1) / 2, y0 + d * (i + .5), -.2), (x1 - x0, d - .014, .4), wood(seed=i * 2 + 1), .02)

# 때마다의 빛: 하늘빛, 그 세기, 등불(꺼짐은 0), 노출, 나머지 빛
TIMES = {
    'night': dict(sky=(.42, .55, .66), dim=.15, lamp=1, exposure=.4, lights=lambda: (area((-3, 5.2, 6), 130, 4, (.5, .68, .9), (0, -1, 0)), area((3, -8, 7), 80, 6, (1, .76, .54), (0, 0, 0)), pool((1.75, 1.75, 1.98), (.15, -.45, 0), 300))),
    'dawn': dict(sky=(.75, .72, .8), dim=.22, lamp=.3, exposure=.2, lights=lambda: (area((-1.5, 5.6, 5), 260, 5, (1, .74, .62), (0, -1, 0)), area((4, -6, 7), 60, 7, (.72, .8, 1), (0, 0, 0)))),
    'morning': dict(sky=(.9, .95, 1), dim=.55, lamp=0, exposure=.3, sun=(31, -34, 5.2), lights=lambda: (area((-1.5, 5.6, 5.4), 240, 5, (.9, .96, 1), (0, -1, 0)), area((4, -7, 8), 260, 8, (1, .95, .86), (0, 1, 0)))),
    'dusk': dict(sky=(1, .8, .68), dim=.25, lamp=0, exposure=.25, sun=(25, -36, 8, (1, .62, .34)), lights=lambda: (area((-1.5, 5.6, 5.4), 160, 5, (1, .72, .5), (0, -1, 0)), area((4, -7, 8), 230, 8, (1, .84, .74), (0, 1, 0)))),
}
def pool(at, to, power, color=(1, .77, .5)):
    """등갓 아래로 떨어지는 빛 웅덩이. 수첩이 가장 먼저 보이게 한다."""
    d = bpy.data.lights.new('pool', 'SPOT'); d.energy = power; d.spot_size = math.radians(118); d.spot_blend = 1; d.shadow_soft_size = .3; d.color = color; o = bpy.data.objects.new('pool', d); bpy.context.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); return o

def leaflet(p, rot):
    """세 번 접은 이름 없는 안내지. 전화로 들은 시각을 붉은 색연필로 적어 두었다."""
    before = set(bpy.data.objects); w, h = 1.0, 2.1; m = paper(os.path.join(PAPER, 'leaflet.png')); back = mat('#EDE6D3', .85)
    surf(lambda u, v: ((u - .5) * w, (v - .5) * h, .012), back, 1, 1, .008)
    surf(lambda u, v: ((u - .5) * w * .985, (v - .5) * h, .022 + .06 * math.sin(u * math.pi * .5)), back, 24, 1, .008)
    surf(lambda u, v: ((u - .5) * w, (v - .5) * h, .034 + .17 * u ** 1.6), m, 30, 1, .008); group(before, p, rot)

def room(time='night', left='left1', right='right1', window_x=-3.4, lights=None, window_z=1.9):
    """식탁 장면을 처음부터 짓는다. 카메라는 놓지 않는다(view로 놓는다).
    time은 TIMES의 이름, left와 right는 수첩 두 쪽의 그림, window_z는 창턱의 높이(올리면 벽만 보이고 해는 그만큼 높은 데서 든다),
    lights를 주면 그 때의 빛 대신 쓴다."""
    t = TIMES[time]; start(t['sky'], t['dim'])
    table(); window(window_x, window_z, 4.6, 6.2, 6, time, 1.6 if window_z < 2 else .2); notebook((.25, -.35, .035), math.radians(-7), left, right); lampstand((1.98, 2.0, 0), t['lamp'] > 0, t['lamp'])
    pencil((1.86, -1.75, .043), math.radians(66)); cup((-.95, 1.75, 0)); handset((-2.2, -1.0, 0), math.radians(12)); leaflet((-2.35, .95, 0), math.radians(9))
    if lights: lights()
    else:
        t['lights']()
        if 'sun' in t: up, *rest = t['sun']; sun(math.degrees(math.atan(math.tan(math.radians(up)) + (window_z - 1.9) / 7.6)), *rest)
    bpy.context.scene.view_settings.exposure = t['exposure']

def view(at, to, lens=50, blur=3.2, focus=(.6, -.4, .15)):
    """카메라 하나. 초점은 수첩 오른쪽 쪽에 맞춘다."""
    c = camera(at, to, lens, blur)
    if blur: c.data.dof.focus_distance = (Vector(focus) - Vector(at)).length
    return c

def leaf(p, w, h, name, rot=0, curl=.05, thick=.008):
    """낱장. 한쪽 모서리가 살짝 들린다."""
    before = set(bpy.data.objects); m = paper(os.path.join(PAPER, name + '.png')) if name else mat('#EFE8D6', .9)
    surf(lambda u, v: ((u - .5) * w, (v - .5) * h, thick + curl * (max(0, u - .55) / .45) ** 2 * (max(0, .5 - v) / .5) + curl * .4 * (max(0, .3 - u) / .3) ** 2 * (max(0, v - .6) / .4)), m, 40, 40, thick); return group(before, p, rot)

def closed(p, rot, tabs=False):
    """덮은 수첩. 천 표지 두 장 사이에 종이 뭉치, 고무줄, 이름표."""
    before = set(bpy.data.objects); c = mat('#28423F', .8, grain=.9, scale=150); w, h, t = 1.56, 2.18, .22
    slab((0, 0, 0), w, h, .035, .08, c, edge=.012); slab((0, 0, t + .035), w, h, .035, .08, c, edge=.012); box((-w / 2 + .03, 0, t / 2 + .035), (.06, h - .03, t + .06), c, .028)
    slab((.02, 0, .035), w - .1, h - .09, t, .05, edges(), edge=.004)
    slab((.05, .45, t + .069), .86, .5, .006, .02, mat('#EFE7D3', .9), edge=.002); box((.05, .4, t + .076), (.6, .012, .002), mat('#8D9A92', .9), .001)
    k = mat('#1B2C2A', .7); box((w / 2 - .2, 0, t + .075), (.05, h + .012, .012), k, .005); box((w / 2 - .2, -h / 2 - .003, t / 2 + .035), (.05, .012, t + .08), k, .005)
    if tabs:
        for i, col in enumerate(('#E6C274', '#DDE3D3', '#C9D6D2')): slab((-.38 + i * .4, h / 2 + .06, t - .03 - i * .045), .28, .36, .008, .04, mat(col, .9), edge=.002)
    group(before, p, rot)

def steam(p):
    m, n, l, b = nodes('steam'); o = n['Material Output']; tp = n.new('ShaderNodeBsdfTransparent'); em = n.new('ShaderNodeEmission'); em.inputs[0].default_value = lin('#FFF6E8'); mx = n.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .1; l.new(tp.outputs[0], mx.inputs[1]); l.new(em.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], o.inputs['Surface'])
    for i, (dx, h) in enumerate(((-.08, 1.0), (.09, .8))): tube([(p[0] + dx + .07 * math.sin(k * 1.3 + i), p[1], p[2] + .62 + h * k / 6) for k in range(7)], [.012, .03, .042, .045, .04, .025, .004], m)

LIGHT = { # 오려 낸 물건에 드는 빛: 하늘색, 세기, 등(자리, 세기, 크기, 색), 되비치는 빛
    'day': ((1, .97, .92), .8, ((-5, 4, 8), 760, 2.4, (1, .94, .84)), ((6, -6, 6), 170, 8, (.92, .96, 1))),
}
STILL = {'call': 'day', 'visit': 'day', 'after': 'day', 'sum': 'day', 'pick': 'day', 'stack': 'day', 'off': 'day', 'offline': 'day', 'empty': 'day', 'pair': 'day'}
def still(kind):
    """오려 낸 물건: 종이빛 바탕에 물건과 그림자만 놓는다. 물건은 식탁에 있던 것들이다."""
    c, k, (a, ap, az, ac), (b, bp_, bz, bc) = LIGHT[STILL[kind]]; start(c, k, clear=True); area(a, ap, az, ac, (0, 0, 0)); area(b, bp_, bz, bc, (0, 0, 0))
    bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.is_shadow_catcher = True; r = math.radians
    if kind == 'call': closed((-.5, .1, 0), r(12)); handset((.98, -.45, 0), r(-14), True)
    if kind == 'visit':
        closed((-.35, .1, 0), r(10)); leaf((.95, -.75, .01), 1.05, .7, 'pass', r(-14), .02, .02); pencil((-.95, -.55, .372), r(38))
        tube([(.98, -.45, .03), (.9, .15, .02), (1.35, .75, .02), (1.9, .55, .02), (1.75, -.1, .02), (1.12, -.43, .03)], .022, mat('#C79A3E', .7))
    if kind == 'after': notebook((-.35, -.1, .035), r(-8)); cup((1.95, .75, 0)); steam((1.95, .75, 0))
    if kind == 'sum':
        for i, (x, y, a) in enumerate(((-1.25, .12, 9), (0, .25, 1), (1.25, .1, -8))): leaf((x, y, .02 + i * .012), 1.36, 1.9, f'slip{i + 1}', r(a), .09)
        pencil((.2, -1.25, .043), r(8))
    if kind == 'pick': closed((0, 0, 0), r(12), True); pencil((-.75, -.6, .372), r(40))
    if kind == 'stack':
        random.seed(2)
        for i in range(16): leaf((random.uniform(-.05, .05), random.uniform(-.05, .05), .02 * i), 1.5, 2.1, None, r(8 + random.uniform(-5, 5)), .02)
        leaf((.02, -.02, .335), 1.5, 2.1, 'answer', r(6), .1); pencil((1.15, -.95, .043), r(74))
    if kind == 'off': lampstand((0, 0, 0), False)
    if kind == 'offline': notebook((.1, .1, .035), r(-8), 'left0', 'right0'); handset((-1.95, -.25, 0), r(14))
    if kind == 'empty': notebook((0, 0, .035), r(-8), 'left0', 'right0'); pencil((1.75, -1.2, .043), r(66))
    if kind == 'pair': leaf((-.85, .05, .01), 1.4, 1.96, 'pair1', r(6)); leaf((.85, -.05, .02), 1.4, 1.96, 'pair2', r(-6))

# 오려 낸 물건의 가운데(x, y, z)와 담을 폭, 그림의 가로와 세로. 카메라의 각도는 모두 같다
FRAME = {'call': (.2, -.1, .1, 3.5, 720, 520), 'visit': (.25, -.05, .1, 3.7, 760, 520), 'after': (.45, .1, .3, 5.5, 760, 460), 'sum': (0, -.1, .1, 4.5, 760, 460), 'pick': (0, 0, .15, 2.9, 640, 560), 'stack': (.25, -.05, .2, 3.0, 640, 560), 'off': (.35, 0, 1.55, 5.0, 640, 760), 'offline': (-.2, 0, .1, 4.9, 760, 460), 'empty': (.3, -.05, .1, 4.9, 760, 460), 'pair': (0, 0, .1, 3.7, 720, 480)}
CAM = {
    # 자리, 보는 곳, 렌즈, 조리개, 가로, 세로. 렌즈는 짧은 변이 아니라 가로에 맞춘다
    'phone': ((.9, -9.0, 6.3), (-.1, .45, 1.5), 60, 3.2, 1000, 1150),
    'wide': ((-1.2, -11.6, 5.9), (-3.3, .5, 1.62), 30, 3.2, 2200, 880),
    'low': ((2.6, -5.6, 2.3), (.1, .9, 1.35), 46, 2.0, 1000, 1150),
}
# 휴대폰 구도는 제목 뒤가 조용한 벽이 되도록 창을 화면 위로 올린다
ROOM = {'phone': dict(window_z=4.6), 'wide': dict(window_x=-2.3), 'low': {}}
if __name__ == '__main__':
    out, samples, names = ARGS[0], int(ARGS[1]), ARGS[2].split(','); k = float(ARGS[3]) if len(ARGS) > 3 else 1
    for name in names:
        cam, time, *w = name.split('-')
        if cam == 'still':
            still(time); x0, y0, z0, wide, x, y = FRAME[time]; d = 15; e = math.radians(37); camera((x0 + d * math.cos(e) * .09, y0 - d * math.cos(e), z0 + d * math.sin(e)), (x0, y0, z0), 36 * d / wide)
            bpy.context.scene.view_settings.exposure = -.62; shoot(os.path.join(out, f'{name}.png'), int(x * k), int(y * k), samples, film='Standard'); continue
        at, to, lens, blur, x, y = CAM[cam]; pages = ('left1', 'right1') if w else ('left0', 'right0')
        room(time, *pages, **ROOM[cam]); view(at, to, lens, blur); shoot(os.path.join(out, f'{name}.png'), int(x * k), int(y * k), samples)
