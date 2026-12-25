"""Do the checks notice what they are there for? Breaks things on purpose. Run after try.sh, on the same folder.

  python check_tools.py FOLDER_OF_TRY_SH
"""
import importlib.util
import json
import os
import subprocess
import sys
from pathlib import Path
TOOLS = Path(__file__).resolve().parents[1] / 'scripts'
sys.path.insert(0, str(TOOLS))
import bpy
import numpy as np
from mathutils import Matrix
from lodkit import blend as B, measure as M
from lodkit.kit import Kit
from lodkit.mesh import Source

job, wrong = Path(sys.argv[1]).resolve(), []


def expect(what, ok, got=''):
    print('ok  ' if ok else 'NOT OK', what, got if not ok else '', flush=True)
    if not ok:
        wrong.append(what)


# ---- measuring
B.new_file()
k = Kit('near')
k.box((0, 0, 0), (1, .5, .8), 'a', bevel=.02)
k.lathe([(0, .8), (.1, .82), (.1, 1), (0, 1.1)], 24, 'a')
k.tube([(0, 0, 1), (.3, .1, 1.2), (.7, 0, 1.2)], .03, 12, 'a')
k.sweep([(0, 0), (1, 0), (1, 1)], [(0, 0), (.05, 0), (.05, .1), (0, .1)], 'a')
k.sheet([[(x, y, .1 * np.sin(x * 3)) for y in (0, .5, 1)] for x in np.linspace(0, 1, 9)], .01, 'a')
V, T = B.tri_arrays(B.to_object(k.mesh(), 'good').data)
f = M.surface_faults(V, T)
expect('every kit shape is closed, faces outward and has no thin triangles', f['parts'] == f['closed_parts'] == 5 and not any(f[n] for n in ('open_edges', 't_junctions', 'hairline_gaps', 'inward_parts', 'zero_area', 'not_finite')), f)
expect('a part turned inside out is found', M.surface_faults(V, T[:, ::-1])['inward_parts'] == 5)
expect('a mirrored copy is not taken for the same shape', M.same_shape(V, V * [-1, 1, 1]) > .1)
expect('the same shape in another order is accepted', M.same_shape(V, V[::-1]) == 0)
wall = np.array([(0, 0, 0), (2, 0, 0), (2, 0, 1), (0, 0, 1), (1, 0, 1), (0, 0, 2), (1, 0, 2), (2, 0, 2)], float)
faces = np.array([(0, 1, 2), (0, 2, 3), (3, 4, 6), (3, 6, 5), (4, 2, 7), (4, 7, 6)])
expect('a corner resting on the middle of an edge is found', M.surface_faults(wall, faces)['t_junctions'] == 1, M.surface_faults(wall, faces))
apart = np.array([(0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1), (1.001, 0, 0), (2, 0, 0), (2, 0, 1), (1.001, 0, 1)], float)
expect('a 1 mm gap between two faces is found', M.surface_faults(apart, np.array([(0, 1, 2), (0, 2, 3), (4, 5, 6), (4, 6, 7)]))['hairline_gaps'] == 4)
ball = lambda r: M.weld(*B.tri_arrays(B.to_object((lambda q: (q.loft([[(r * np.sin(a) * np.cos(t), r * np.sin(a) * np.sin(t), -r * np.cos(a)) for t in np.arange(48) * np.pi / 24] for a in np.linspace(.2, 2.9, 24)], 'a'), q.mesh())[1])(Kit('near')), 'ball').data))
d = M.deviation(ball(1.), ball(1.05))
expect('a 50 mm size difference measures as 50 mm', abs(d['max'] - .05) < .003, d)
k = Kit('near')
k.lathe([(1, 0), (1, 1), (.9, 2), (0, 2.2)], 160, 'a')
k.loft([[(np.cos(t) * r, 3 + np.sin(t) * r, z) for t in np.arange(260) * np.pi / 130] for r, z in [(1, i / 90) for i in range(91)]], 'a')
dense = k.mesh()
k.box((-.005, -.005, 2.1), (.01, .01, .7), 'a')          # a thin antenna on a model of more than 20,000 corners
with_antenna = k.mesh()
d = M.deviation(B.tri_arrays(B.to_object(with_antenna, 'antenna').data), B.tri_arrays(B.to_object(dense, 'dense').data))
expect('a thin part is not missed on a dense model', d['max'] > .55, d)
k = Kit('near')
k.box((0, 0, 0), (1, 1, 1), 'a')
k.box((.2, 0, .2), (.5, .3, .5), 'b')                    # flush with the front of the first box
k.box((.4, .4, .4), (.1, .1, .1), 'c')                   # deep inside it
f = M.worth_a_look(*B.tri_arrays(B.to_object(k.mesh(), 'flush').data))
expect('faces in one place and a buried part are found', f['doubled_surface'] > .02 and f['buried_parts'] == 1, f)
k = Kit('near')
k.lathe([(.02, 0), (.02, .01)], 12, 'a', at=k.front(0, -1, .5))
v = k.mesh().v
expect('Kit.front points towards -Y', abs(v[:, 1].min() + 1.01) < 1e-9 and abs(v[:, 1].max() + 1) < 1e-9)
expect('one pixel at 1080 lines and 60 degrees is 1/935 of the distance', abs(M.pixels_per_metre_at_1m() - 935.3) < .1)

# ---- levels made elsewhere: what the recipe `given` reads from a .glb is what was in it, look included
given = importlib.util.spec_from_file_location('given', Path(__file__).parent / 'recipes' / 'given.py')
recipe = importlib.util.module_from_spec(given)
given.loader.exec_module(recipe)
k = Kit('near')
k.box((-.5, -1, 0), (1, .5, 2), 'sign', bevel=.02)
k.box((.6, -1, 0), (.02, 1, 1), 'glass')
sent = B.to_object(k.mesh(), 'sent', {'sign': dict(rgb=(.1, .1, .1), glow=3, glow_rgb=(1, .2, .6)), 'glass': dict(rgb=(.5, .6, .6), alpha=.3)})
V, count = B.tri_arrays(sent.data)[0], B.tris_by_material(sent.data)
bpy.context.scene.collection.objects.link(sent)
bpy.ops.export_scene.gltf(filepath=str(job / 'sent_near.glb'), export_yup=True)
m = recipe.build(None, 'near', dict(files=[str(job / 'sent_near.glb')]))
expect('levels made elsewhere arrive whole, in place and not mirrored', M.same_shape(V, m.v) < .001 and {n: int((m.mat == i).sum()) for i, n in enumerate(m.mats)} == count, (M.same_shape(V, m.v), count))
look = recipe.MATERIALS
expect('their glow and transparency arrive too', abs(look['sign'].get('glow', 0) - 3) < .01 and np.allclose(look['sign']['glow_rgb'], (1, .2, .6), atol=.01) and abs(look['glass'].get('alpha', 1) - .3) < .01, look)
m = recipe.build(None, 'near', dict(files=[str(job / 'sent_near.glb')], turn=90, move=[10, 0, 0]))
expect('turn and move put them where the original stands', np.allclose(m.bounds()[0], (10, -.5, 0), atol=.001), m.bounds())

# ---- a scene that was edited after the units were taken out of it
B.open_scene(job / 'street.blend')
O = bpy.data.objects
O['Bench'].data.vertices[0].co.x += .05
O['Post A'].hide_render = True
O['Post B'].location.x += 2
O.remove(O['House'])
bpy.ops.wm.save_as_mainfile(filepath=str(job / 'edited.blend'), copy=True)


def apply(name, *more):
    out = job / 'outputs' / f'{name}.blend'
    if out.exists():
        sys.exit(f'Use a fresh folder: {out} is already there')
    subprocess.run([sys.executable, '-I', str(TOOLS / 'apply_scene.py'), '--scene', str(job / 'edited.blend'), '--job', str(job), '--out', str(out), *more], check=True, stdout=subprocess.DEVNULL)
    return json.loads(out.with_suffix('.report.json').read_text('utf8'))


r = apply('edited-1')
why = {x['unit']: x['reason'] for x in r['not_replaced']}
expect('an edited, a hidden and a deleted original are left alone, each with its reason', 'moved up to 50 mm' in why.get('bench', '') and 'hidden' in why.get('post-a', '') and 'no object' in why.get('house', '') and len(why) == 3, why)
expect('a moved original is replaced where it stands now', any('Post B: it moved' in n for n in r['notes']), r['notes'])
r = apply('edited-2', '--force', 'bench')
expect('--force replaces only the unit it names', {x['unit'] for x in r['not_replaced']} == {'post-a', 'house'})
again = subprocess.run([sys.executable, '-I', str(TOOLS / 'apply_scene.py'), '--scene', str(job / 'edited.blend'), '--job', str(job), '--out', str(job / 'edited.blend')], capture_output=True, text=True)
expect('the scene itself is never written', again.returncode != 0 and 'choose a new name' in again.stderr)

# ---- the switch follows the camera, with the scale applied
B.open_scene(job / 'outputs' / 'street-r1.blend')
units = json.loads((job / 'outputs' / 'parts-r1.json').read_text('utf8'))['units']
o, cam = bpy.data.objects['Post A'], bpy.data.objects['Street view']


def tris_at(distance, scale=1.):
    bpy.data.node_groups['LOD distance scale'].nodes['Value'].outputs[0].default_value = scale
    cam.matrix_world.translation = o.matrix_world.translation + B.Vector((0, -distance, .45))
    bpy.context.view_layer.update()
    o.update_tag()
    dg = bpy.context.evaluated_depsgraph_get()
    n = 0
    for i in dg.object_instances:
        if i.is_instance and i.parent and i.parent.original == o:
            i.object.data.calc_loop_triangles()
            n += len(i.object.data.loop_triangles)
    return n


t = units['post-a']['tris']
got = [tris_at(29), tris_at(31), tris_at(139), tris_at(141), tris_at(31, 2.), tris_at(281, 2.)]
expect('levels change at 30 m and 140 m, and at twice that with scale 2', got == [t['near'], t['medium'], t['medium'], t['far'], t['near'], t['far']], got)
# ---- a scene with everything that went wrong once: children that are no mesh, scale, switched-off collections, nested targets
odd = job / 'odd'
odd.mkdir()
(odd / 'recipes').mkdir()
(odd / 'recipes' / 'same.py').write_text('def build(source, level, params):\n    from helper import same\n    return same(source)\n')
(odd / 'recipes' / 'lib').mkdir()
(odd / 'recipes' / 'lib' / 'helper.py').write_text('def same(source):\n    return source.mesh\n')
s = B.new_file()
D = bpy.data


def cube(name, at, parent=None, home=None, scale=1.):
    k = Kit('far')
    k.box((-.5, -.5, 0), (1, 1, 1), 'grey')
    o = B.to_object(k.mesh(), name, {'grey': dict(rgb=(.5, .5, .5))})
    (home or s.collection).objects.link(o)
    o.parent, o.location, o.scale = parent, at, (scale,) * 3
    return o


post = cube('Post', (1, 2, 0), scale=2)
bulb = D.objects.new('Bulb', D.lights.new('Bulb', 'POINT'))
wire = D.objects.new('Wire', D.curves.new('Wire', 'CURVE'))
for o in (bulb, wire):
    s.collection.objects.link(o)
    o.parent, o.location = post, (0, 0, 1.5)
off = D.collections.new('viewport off')
s.collection.children.link(off)
cube('Unseen', (10, 0, 0), home=off)
off.hide_viewport = True
cube('Centimetres', (5, 0, 0), scale=.01).data.transform(Matrix.Scale(100, 4))
asset = D.collections.new('asset')
cube('Asset', (0, 0, 0), home=asset)
placer = D.objects.new('Placer', None)
s.collection.objects.link(placer)
placer.instance_type, placer.instance_collection, placer.location = 'COLLECTION', asset, (15, 0, 0)
cube('Sign', (0, 0, 1), parent=post, scale=.5)
mirrored = cube('Mirrored', (20, 0, 0))
mirrored.scale = (-1, 1, 1)
mirrored.data.vertices[0].co.x -= .5
held = cube('Held', (1, 1, 1), home=off)                 # its place comes from a constraint, and the viewport doesn't show it
held.constraints.new('COPY_LOCATION').target = D.objects.new('Holder', None)
held.constraints[0].target.location = (25, 5, 0)
s.collection.objects.link(held.constraints[0].target)
for i in range(30):                                      # many untouched lights far from the origin, where numbers are rounded
    x = cube(f'Far {i}', (400 + i * 7.123, 333.3333, 0))
    x.rotation_euler.z = i * .37
    q = D.objects.new(f'Far light {i}', D.lights.new('q', 'POINT'))
    s.collection.objects.link(q)
    q.parent, q.location = x, (.1234567, .7654321, 1.5)
box = D.collections.new('old version')                   # a child that renders never show
s.collection.children.link(box)
box.hide_render = True
cube('Old post', (0, 0, 5), parent=post, home=box)
cam = D.objects.new('Cam', D.cameras.new('Cam'))
s.collection.objects.link(cam)
cam.location, cam.rotation_euler, s.camera = (5, -60, 2), (1.5708, 0, 0), cam
bpy.ops.wm.save_as_mainfile(filepath=str(odd / 'odd.blend'))
UNITS = {'post': 'Post', 'unseen': 'Unseen', 'cm': 'Centimetres', 'placer': 'Placer', 'mirrored': 'Mirrored', 'held': 'Held', **{f'far{i}': f'Far {i}' for i in range(30)}}
spec = dict(job_id='odd', revision=1, blender='.'.join(bpy.app.version_string.split('.')[:2]), view=dict(height_px=1080, fov_deg=60), switch_m=[30, 140], accept={}, recipe='recipes/same.py', shared=['recipes/lib/helper.py'])
write = lambda units: (odd / 'job.json').write_text(json.dumps(dict(spec, units=[dict(id=k, target=v) for k, v in units.items()])))
tool = lambda name, *more: subprocess.run([sys.executable, '-I', str(TOOLS / name), *map(str, more)], capture_output=True, text=True)
units_tool = lambda *more: subprocess.run(['node', str(TOOLS / 'units.mjs'), *map(str, more), '--job', str(odd)], capture_output=True, text=True, env=dict(os.environ, LOD_PYTHON=sys.executable))
write(dict(UNITS, sign='Sign', asset='Asset'))
r = tool('extract_units.py', '--scene', odd / 'odd.blend', '--job', odd)
expect('a target inside another target, or shown only through a placed collection, is refused before anything is written', r.returncode == 1 and 'is part of Post' in r.stdout and 'Asset is hidden, or only shown' in r.stdout and not (odd / 'inputs').exists(), r.stdout[-800:])
write({k: v for k, v in UNITS.items() if not k.startswith('far') or k in ('far0', 'far1', 'far29')})
r = tool('extract_units.py', '--scene', odd / 'odd.blend', '--job', odd)
expect('light and curve are named as staying behind', 'Bulb (LIGHT)' in r.stdout and 'Wire (CURVE)' in r.stdout, r.stdout[-800:] + r.stderr[-800:])
units_tool('plan')
r = units_tool('work', '--jobs', 2)
expect('all units of the odd scene are made', '"left":{}' in r.stdout, r.stdout[-1500:] + r.stderr[-500:])
units_tool('collect')
tool('join_units.py', '--job', odd)
size = json.loads(next((odd / 'results' / 'cm').glob('*/unit.json')).read_text('utf8'))['levels']['near']
expect('a model in centimetres is measured in metres', abs(size['high'][2] - 1) < .001, size)
r = tool('apply_scene.py', '--scene', odd / 'odd.blend', '--job', odd, '--out', odd / 'odd-1.blend')
why = json.loads((odd / 'odd-1.report.json').read_text('utf8'))['not_replaced']
expect('everything that is drawn is replaced, the placer of a collection too', not why, why)
r = tool('check_scene.py', '--before', odd / 'odd.blend', '--after', odd / 'odd-1.blend', '--job', odd, '--closeups', 0, '--samples', 4, '--size', '320x180')
expect('the check of the odd scene finds nothing wrong', r.returncode == 0, r.stdout[-1500:] + r.stderr[-1500:])
B.open_scene(odd / 'odd-1.blend')
at = lambda n: [round(x, 3) for x in B.world(D.objects[n]).translation]
expect('light and curve still stand where they stood, on the new object', at('Bulb') == [1, 2, 3] and at('Wire') == [1, 2, 3] and D.objects['Bulb'].parent.name == 'Post' and D.objects['Bulb'].name in bpy.context.view_layer.objects and not D.objects['Bulb'].users_collection[0].hide_render, (at('Bulb'), D.objects['Bulb'].parent))
expect('objects switched off in the viewport are replaced at their own places, also one held by a constraint', at('Unseen') == [10, 0, 0] and at('Held') == [25, 5, 0], (at('Unseen'), at('Held')))
source = lambda n: Source(odd / 'inputs' / f'{n}.npz').mesh.bounds()
expect('a mirrored original keeps its up and is mirrored left to right', np.allclose(source('mirrored'), [[-.5, -.5, 0], [1, .5, 1]], atol=1e-5) and at('Mirrored') == [20, 0, 0], source('mirrored'))
expect('a child in a collection hidden from renders is not part of the shape', abs(source('post')[1][2] - 3) < 1e-5 and 'Old post' in D.objects, source('post'))
B.open_scene(odd / 'odd.blend')
D.objects.remove(D.objects['Unseen'])
bpy.ops.wm.save_as_mainfile(filepath=str(odd / 'less.blend'), copy=True)
r = tool('check_scene.py', '--before', odd / 'less.blend', '--after', odd / 'odd-1.blend', '--job', odd)
expect('a check against the wrong scene is refused', r.returncode != 0 and 'not the file' in r.stderr, r.stderr[-300:])
print('all noticed' if not wrong else f'{len(wrong)} not noticed: {wrong}')
B.leave(1 if wrong else 0)
