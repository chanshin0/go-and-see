"""장면의 틀. 이 작품의 그림은 모두 이 한 벌의 카메라·빛·재질로 뽑는다. 쓰는 법은 art/README.md."""
import math, sys
import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

def lin(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in v] + [1]

_m = {}
def mat(color, rough=.6, sss=.0, coat=.0, metal=.0, glow=0, grain=0, scale=60, stretch=(1, 1, 1)):
    """재질. grain은 겉의 결(0~1), scale은 결의 촘촘함, stretch로 한쪽으로 늘이면 나무 결이 된다."""
    k = (color, rough, sss, coat, metal, glow, grain, scale, stretch)
    if k in _m: return _m[k]
    m = bpy.data.materials.new(color); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']; c = lin(color)
    for name, v in (('Base Color', c), ('Roughness', rough), ('Subsurface Weight', sss), ('Coat Weight', coat), ('Metallic', metal)): b.inputs[name].default_value = v
    if glow: b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = glow
    if grain:
        tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = scale; no.inputs['Detail'].default_value = 8
        l.new(tc.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], no.inputs['Vector'])
        bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = grain * .5; bu.inputs['Distance'].default_value = .02; l.new(no.outputs['Fac'], bu.inputs['Height']); l.new(bu.outputs[0], b.inputs['Normal'])
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['A'].default_value = [x * (1 - .28 * grain) for x in c[:3]] + [1]; mx.inputs['B'].default_value = [min(1, x * (1 + .12 * grain)) for x in c[:3]] + [1]; l.new(no.outputs['Fac'], mx.inputs['Factor']); l.new(mx.outputs['Result'], b.inputs['Base Color'])
    _m[k] = m; return m

def image_mat(path, rough=.7):
    """그림을 입힌 재질. 글씨가 적힌 종이처럼 읽혀야 하는 것은 SVG나 HTML을 PNG로 뽑아 이것으로 입힌다."""
    m = bpy.data.materials.new(path); m.use_nodes = True; n = m.node_tree.nodes; t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path); b = n['Principled BSDF']; b.inputs['Roughness'].default_value = rough; m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color']); return m

def _fin(o, m, smooth=True):
    o.data.materials.clear(); o.data.materials.append(m)
    if smooth and o.type == 'MESH': o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    return o

def box(p, s, m, bevel=.03, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=p, rotation=rot); o = bpy.context.object; o.scale = [v / 2 for v in s]; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new('b', 'BEVEL'); b.width = min(bevel, min(s) * .49); b.segments = 6; b.harden_normals = False; return _fin(o, m)

def sheet(p, w, h, m, rot=(0, 0, 0), curl=.04, thick=.006, seed=0):
    """살짝 휜 종이 한 장(가로 w, 세로 h, 바닥에 눕힘). 그림을 입힐 수 있게 UV가 있다."""
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=40, y_subdivisions=40, size=1, location=p, rotation=rot); o = bpy.context.object
    for v in o.data.vertices:
        x, y = v.co.x, v.co.y; v.co.z = curl * (abs(2 * x) ** 3 * .6 + abs(2 * y) ** 3 * .4 * math.sin(seed + 2 * x + 1)); v.co.x = x * w; v.co.y = y * h
    q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = thick; return _fin(o, m)

def ball(p, s, m, seg=96):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=p); o = bpy.context.object; o.scale = s if hasattr(s, '__len__') else (s,) * 3; return _fin(o, m)

def cyl(p, r, h, m, rot=(0, 0, 0), bevel=.02, r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=128, radius1=r, radius2=r if r2 is None else r2, depth=h, location=p, rotation=rot); o = bpy.context.object; b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 6; b.limit_method = 'ANGLE'; return _fin(o, m)

def tube(pts, r, m, sharp=False):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = 10; c.resolution_u = 24; c.use_fill_caps = True; s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for i, (b, q) in enumerate(zip(s.bezier_points, pts)): b.co = q; b.handle_left_type = b.handle_right_type = 'VECTOR' if sharp else 'AUTO'; b.radius = r[i] if hasattr(r, '__len__') else r
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); c.materials.append(m); return o

def area(loc, power, size, color=(1, .95, .86), to=(0, 0, 0)):
    d = bpy.data.lights.new('a', 'AREA'); d.energy = power; d.size = size; d.color = color; o = bpy.data.objects.new('a', d); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o

def sun(deg_up, deg_from, power, color=(1, .9, .74), soft=1.2):
    """해. deg_up은 높이, deg_from은 해가 있는 쪽(+y에서 시계 방향)."""
    a, b = math.radians(deg_up), math.radians(deg_from); d = bpy.data.lights.new('s', 'SUN'); d.energy = power; d.angle = math.radians(soft); d.color = color; o = bpy.data.objects.new('s', d); bpy.context.collection.objects.link(o)
    at = Vector((math.sin(b) * math.cos(a), math.cos(b) * math.cos(a), math.sin(a))); o.rotation_euler = at.to_track_quat('Z', 'Y').to_euler(); return o

def surf(f, m, nx=48, ny=48, thick=0, smooth=True):
    """f(u, v) -> (x, y, z)로 그리는 면. u, v는 0~1이고 그대로 그림을 입히는 자리가 된다."""
    me = bpy.data.meshes.new('g'); vs = [f(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]
    fs = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    me.from_pydata(vs, [], fs); uv = me.uv_layers.new(name='uv')
    for p in me.polygons:
        for li, vi in zip(p.loop_indices, p.vertices): uv.data[li].uv = ((vi % (nx + 1)) / nx, (vi // (nx + 1)) / ny)
    o = bpy.data.objects.new('g', me); bpy.context.collection.objects.link(o)
    if thick: q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = thick
    return _fin(o, m, smooth)

def lathe(profile, m, p=(0, 0, 0), seg=128, soft=1):
    """옆모습 [(반지름, 높이), ...]을 한 바퀴 돌린다. 찻잔, 등갓."""
    n = len(profile)
    def at(i, k): r, z = profile[i]; a = 2 * math.pi * k / seg; return (p[0] + r * math.cos(a), p[1] + r * math.sin(a), p[2] + z)
    me = bpy.data.meshes.new('l'); me.from_pydata([at(i, k) for i in range(n) for k in range(seg)], [], [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(n - 1) for k in range(seg)])
    o = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(o)
    if soft: q = o.modifiers.new('u', 'SUBSURF'); q.levels = q.render_levels = soft
    return _fin(o, m)

def slab(p, w, h, t, r, m, rot=0, edge=.02):
    """모서리가 둥근 납작한 덩어리(휴대폰, 표지). p는 바닥 가운데."""
    c = [(x * (w / 2 - r) + r * math.cos(a), y * (h / 2 - r) + r * math.sin(a), 0) for x, y, s in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in [math.radians(s + i * 90 / 12) for i in range(13)]]
    me = bpy.data.meshes.new('b'); n = len(c); me.from_pydata(c + [(x, y, t) for x, y, _ in c], [], [list(range(n))[::-1], list(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    o = bpy.data.objects.new('b', me); bpy.context.collection.objects.link(o); o.location = p; o.rotation_euler = (0, 0, rot); b = o.modifiers.new('b', 'BEVEL'); b.width = min(edge, t * .49); b.segments = 5; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(50); _fin(o, m); o.data.polygons[0].use_smooth = o.data.polygons[1].use_smooth = False; return o

def lamp(loc, power, radius=.08, color=(1, .78, .45)):
    d = bpy.data.lights.new('p', 'POINT'); d.energy = power; d.shadow_soft_size = radius; d.color = color; o = bpy.data.objects.new('p', d); bpy.context.collection.objects.link(o); o.location = loc; return o

def camera(loc, to, lens=50, blur=0, ortho=0):
    """blur>0이면 그 조리개로 먼 것이 흐려진다(초점은 to). ortho>0이면 평행한 카메라."""
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    if blur: c.dof.use_dof = True; c.dof.focus_distance = (Vector(to) - Vector(loc)).length; c.dof.aperture_fstop = blur
    bpy.context.scene.camera = o; return o

def spot(point):
    """장면 속 자리가 그림의 어디(왼쪽 위에서 %)에 놓이는지. 글과 단추를 물건에 맞춰 놓을 때 쓴다."""
    from bpy_extras.object_utils import world_to_camera_view
    s = bpy.context.scene; bpy.context.view_layer.update(); v = world_to_camera_view(s, s.camera, Vector(point)); return round(v.x * 100, 2), round((1 - v.y) * 100, 2)

def start(sky=(1, .97, .9), strength=.5, clear=False):
    bpy.ops.wm.read_factory_settings(use_empty=True); _m.clear(); s = bpy.context.scene; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (*sky, 1); b.inputs[1].default_value = strength; s.render.film_transparent = clear; return s

def shoot(path, w, h, samples=None, look='AgX - Medium High Contrast', film='AgX'):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples or (int(ARGS[1]) if len(ARGS) > 1 else 32); s.cycles.use_denoising = True
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; s.cycles.device = 'GPU'
    except Exception as e: print('CPU로 뽑음', e)
    s.view_settings.view_transform = film; s.view_settings.look = look if film == 'AgX' else 'None'
    s.render.resolution_x = w; s.render.resolution_y = h; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if s.render.film_transparent else 'RGB'; s.render.filepath = path; bpy.ops.render.render(write_still=True); print('뽑음', path)
