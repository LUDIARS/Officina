"""Put the joined parts back into the scene they came from and save it under a new name. The scene file itself is never written.

  python apply_scene.py --scene city.blend --job JOB --out city-r1.blend [--scale 1.0] [--force "unit;unit"]

An original is replaced only when it still has the shape that was extracted. Everything else is listed, with the reason, in
<out>.report.json. Replaced originals stay in the new file, hidden, named "before | <name>". Lights, texts, curves, cameras and
hidden objects that belonged to an original stay in the scene, attached to the new object.
Each replacement switches level by the distance to the active camera; one node group scales every distance at once.
"""
import argparse
import json
import sys
from hashlib import sha256
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import numpy as np
from mathutils import Matrix, Vector
from lodkit import blend as B
from lodkit.mesh import Source

A = argparse.ArgumentParser()
for k in ('scene', 'job', 'out'):
    A.add_argument('--' + k, required=True)
A.add_argument('--scale', type=float, default=1.)
A.add_argument('--force', default='')
a = A.parse_args()
job, city, out = Path(a.job).resolve(), Path(a.scene).resolve(), Path(a.out).resolve()
if out.exists() or out == city:
    sys.exit(f'Already there, choose a new name: {out}')
plan = json.loads((job / 'plan.json').read_text('utf8'))
file = job / 'outputs' / f'parts-r{plan["revision"]}.blend'
parts = json.loads(file.with_suffix('.json').read_text('utf8'))['units']
force = {x.strip() for x in a.force.split(';') if x.strip()}
if force - set(parts):
    sys.exit(f'--force: not in the parts file: {sorted(force - set(parts))}')
file_sha = lambda p: sha256(p.read_bytes()).hexdigest()
before_sha = file_sha(city)
scene = B.open_scene(city)
SCENE_MATERIALS = {m.name: m for m in bpy.data.materials}
done, kept, notes = [], [], []

# ---- 1. may this original be replaced?
def reason(uid, p):
    o = bpy.data.objects.get(p['target'])
    if o is None:
        return 'the scene has no object with this name'
    if o.library or any(q.library for q, _ in B.gather(o)):
        return 'it is linked from another file'
    if o.name not in scene.objects:
        return 'it is not in the scene itself, only in a collection that another object places'
    if o.hide_render or o.as_pointer() not in B.DRAWN:
        return 'it is hidden in the scene, or its collection is'
    src, now = Source(job / 'inputs' / f'{uid}.npz').mesh, B.from_object(o)
    if now is None or (len(now.v), len(now.loops), len(now.sizes)) != (len(src.v), len(src.loops), len(src.sizes)):
        why = f'its shape changed since it was extracted ({len(src.sizes)} faces then, {0 if now is None else len(now.sizes)} now)'
    else:
        d = float(np.abs(now.v - src.v).max())
        why = f'its shape changed since it was extracted (points moved up to {d * 1000:.0f} mm)' if d > .001 or (now.loops != src.loops).any() else ''
    if why and uid in force:
        notes.append(f'{p["target"]}: {why}; replaced because of --force')
        return ''
    return why


ready = []
for uid, p in parts.items():
    if not p['target']:
        kept.append(dict(unit=uid, object=None, reason='this unit was made without an original; place it by hand from the parts file'))
        continue
    why = reason(uid, p)
    if why:
        kept.append(dict(unit=uid, object=p['target'], reason=why))
    else:
        ready.append(uid)

# ---- 2. bring in the parts; a material the scene already has is used instead of the copy
names = [n for uid in ready for n in parts[uid]['objects'].values()]
with bpy.data.libraries.load(str(file)) as (has, take):
    material_names = list(has.materials)
    take.objects, take.materials = list(names), list(material_names)
copies = dict(zip((m.name for m in take.materials), material_names))
new_materials = []
for o in take.objects:
    for i, m in enumerate(o.data.materials):
        own = SCENE_MATERIALS.get(copies.get(m.name, m.name))
        if own:
            o.data.materials[i] = own
for m in list(take.materials):
    if m.users == 0:
        bpy.data.materials.remove(m)
    elif not m.name.startswith('.'):
        new_materials.append(m.name)
OBJ = dict(zip(names, take.objects))


def hidden_collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    c.hide_render = c.hide_viewport = True
    return c


old, store = hidden_collection('LOD originals (hidden)'), hidden_collection('LOD parts (hidden)')
for o in take.objects:
    store.objects.link(o)

# ---- 3. the switch: distance from the active camera to the middle of the object
SCALE = bpy.data.node_groups.new('LOD distance scale', 'GeometryNodeTree')
SCALE.interface.new_socket('Scale', in_out='OUTPUT', socket_type='NodeSocketFloat')
v, g = SCALE.nodes.new('ShaderNodeValue'), SCALE.nodes.new('NodeGroupOutput')
v.outputs[0].default_value = a.scale
SCALE.links.new(v.outputs[0], g.inputs[0])
SCALE.use_fake_user = True
SW = bpy.data.node_groups.new('LOD switch', 'GeometryNodeTree')
SW.is_modifier = True
face = SW.interface
face.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
face.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
s = face.new_socket('Level (0 auto, 1 near, 2 medium, 3 far)', in_out='INPUT', socket_type='NodeSocketInt')
s.min_value, s.max_value = 0, 3
for n in ('Near to medium', 'Medium to far'):
    face.new_socket(n, in_out='INPUT', socket_type='NodeSocketFloat')
face.new_socket('Middle', in_out='INPUT', socket_type='NodeSocketVector')
for n in B.LEVELS:
    face.new_socket(n, in_out='INPUT', socket_type='NodeSocketObject')
link, made = SW.links.new, []


def node(kind, **props):
    n = SW.nodes.new(kind)
    n.location = len(made) % 6 * 210, -(len(made) // 6) * 260
    made.append(n)
    for k, x in props.items():
        setattr(n, k, x)
    return n


def math(op, p, q):
    n = node('ShaderNodeMath', operation=op)
    for i, x in enumerate((p, q)):
        if isinstance(x, (int, float)):
            n.inputs[i].default_value = x
        else:
            link(x, n.inputs[i])
    return n.outputs[0]


gin, gout = node('NodeGroupInput'), node('NodeGroupOutput')
camera = node('GeometryNodeObjectInfo', transform_space='RELATIVE')
link(node('GeometryNodeInputActiveCamera').outputs[0], camera.inputs[0])
far_off = node('ShaderNodeVectorMath', operation='DISTANCE')
link(camera.outputs['Location'], far_off.inputs[0])
link(gin.outputs['Middle'], far_off.inputs[1])
scale = node('GeometryNodeGroup')
scale.node_tree = SCALE
dist, mode = far_off.outputs['Value'], gin.outputs[1]
auto = math('ADD', math('GREATER_THAN', dist, math('MULTIPLY', gin.outputs[2], scale.outputs[0])), math('GREATER_THAN', dist, math('MULTIPLY', gin.outputs[3], scale.outputs[0])))
is_auto = math('LESS_THAN', mode, .5)
level = math('ADD', math('MULTIPLY', is_auto, auto), math('MULTIPLY', math('SUBTRACT', 1., is_auto), math('SUBTRACT', mode, 1.)))
shapes = []
for n in B.LEVELS:
    q = node('GeometryNodeObjectInfo', transform_space='ORIGINAL')
    link(gin.outputs[n], q.inputs[0])
    q.inputs['As Instance'].default_value = True
    shapes.append(q.outputs['Geometry'])


def pick(test, no, yes):
    q = node('GeometryNodeSwitch', input_type='GEOMETRY')
    for x, i in zip((test, no, yes), q.inputs):
        link(x, i)
    return q.outputs[0]


link(pick(math('GREATER_THAN', level, .5), shapes[0], pick(math('GREATER_THAN', level, 1.5), shapes[1], shapes[2])), gout.inputs[0])
IDS = {i.name: i.identifier for i in face.items_tree if i.item_type == 'SOCKET' and i.in_out == 'INPUT'}

# ---- 4. replace
for uid in ready:
    p = parts[uid]
    o = bpy.data.objects[p['target']]
    src = Source(job / 'inputs' / f'{uid}.npz')
    if float(np.abs(np.array(B.frame(o)) - src.meta['frame']).max()) > .001:
        notes.append(f'{o.name}: it moved since it was extracted; the new object follows it')
    if o.parent:
        notes.append(f'{o.name}: its parent {o.parent.name} was not carried over; the position is right')
    if o.constraints or (o.animation_data and (o.animation_data.action or o.animation_data.drivers)):
        notes.append(f'{o.name}: constraints or animation were not carried over')
    copies = sorted({e.name for e in bpy.data.objects if B.placed(e) and o.name in B.placed(e).all_objects})
    if copies:
        notes.append(f'{o.name}: also shown elsewhere through {", ".join(copies[:5])}{" and more" if len(copies) > 5 else ""}. Those copies change level by the distance to this one, not to themselves')
    lost = [f'{q.name}: {m.name}' for q, _ in B.gather(o) for m in q.modifiers]
    if lost:
        notes.append(f'{o.name}: these modifiers were not carried over: {", ".join(lost)}')
    name, place, homes = o.name, B.frame(o), list(o.users_collection)
    family, stay = [o, *(q for q in o.children_recursive if B.shows(q))], [(q, B.world(q), q.parent) for q in B.left_out(o)]
    new = bpy.data.objects.new('new', bpy.data.meshes.new(f'{name} LOD'))
    for k, x in o.items():
        try:
            new[k] = x
        except TypeError:
            notes.append(f'{name}: custom property {k} could not be copied')
    new.pass_index, new.color = o.pass_index, o.color
    before = {q.name: None for q in family}
    for q in family:
        was = q.name
        for c in list(q.users_collection):
            c.objects.unlink(q)
        old.objects.link(q)
        q.name = f'before | {was}'
        before[was] = q.name                         # Blender cuts long names, so the real one is recorded
    for c in homes:
        c.objects.link(new)
    new.name, new.matrix_world, new['lod_unit'] = name, place, uid
    for q, m, parent in stay:
        if parent not in family:                     # it hangs on something that stays as well
            continue
        # own position, animation and constraints stay as they are; only the link to the parent is worked out anew
        link_was = B.world(parent) @ q.matrix_parent_inverse if q.parent_type == 'OBJECT' else m @ q.matrix_basis.inverted_safe()
        if q.parent_type != 'OBJECT' and q.constraints:
            notes.append(f'{name}: {q.name} hung on a corner or bone and has constraints; check where it stands')
        q.parent_type, q.parent = 'OBJECT', new
        q.matrix_parent_inverse = place.inverted() @ link_was
    if stay:
        notes.append(f'{name}: now attached to the new object, unchanged: {", ".join(q.name for q, *_ in stay)}')
    lo, hi = np.array(OBJ[p['objects']['near']].bound_box).min(0), np.array(OBJ[p['objects']['near']].bound_box).max(0)
    m = new.modifiers.new('LOD switch', 'NODES')
    m.node_group = SW
    m[IDS['Near to medium']], m[IDS['Medium to far']] = p['use_m']
    m[IDS['Middle']] = [float(x) for x in (lo + hi) / 2]
    for n in B.LEVELS:
        m[IDS[n]] = OBJ[p['objects'][n]]
    done.append(dict(unit=uid, object=name, hidden=before, frame=[list(r) for r in place], low=lo.tolist(), high=hi.tolist()))

bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True, copy=True)
report = dict(scene=city.name, scene_sha256=before_sha, scene_untouched=file_sha(city) == before_sha, out=out.name, blender=bpy.app.version_string, scale=a.scale, planned=len(parts), total_replaced=len(done), replaced=done, not_replaced=kept, notes=notes, new_materials=sorted(new_materials))
out.with_suffix('.report.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), 'utf8')
print(f'replaced {len(done)} of {len(parts)}')
for k in kept:
    print('not replaced:', k['unit'], '-', k['object'], '-', k['reason'])
for n in notes:
    print('note:', n)
B.leave(0 if done else 1)
