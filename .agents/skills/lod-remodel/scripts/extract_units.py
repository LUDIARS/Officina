"""Take the original objects out of a scene, one small file per unit. Run once, by the coordinator, on the machine that has the scene.

  python extract_units.py --scene city.blend --list [TEXT]             of all that a render draws: names, sizes, triangles, materials; and the cameras
  python extract_units.py --scene city.blend --job JOB [--pictures]    reads job.json, writes inputs/<unit>.npz (and .png)

Workers then need only their own .npz files, not the scene. The same files later prove that the scene has not changed.
"""
import argparse
import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import numpy as np
from lodkit import blend as B
from lodkit.mesh import Source, save_source

A = argparse.ArgumentParser()
A.add_argument('--scene', required=True)
A.add_argument('--job')
A.add_argument('--pictures', action='store_true', help='draw every original, 2 to 3 seconds each')
A.add_argument('--list', nargs='?', const='', default=None)
a = A.parse_args()
if (a.list is None) == (a.job is None):
    A.error('give either --list or --job')
B.open_scene(a.scene)


def by_material(m):
    return {n: int((m.sizes[m.mat == i] - 2).sum()) for i, n in enumerate(m.mats) if (m.mat == i).any()}


if a.list is not None:
    for o in sorted(bpy.data.objects, key=lambda o: o.name):
        if a.list not in o.name:
            continue
        if o.type == 'CAMERA':
            print(json.dumps(dict(camera=o.name), ensure_ascii=False))
        elif o.type in ('MESH', 'EMPTY'):
            m = B.from_object(o)
            if m:
                lo, hi = m.bounds()
                print(json.dumps(dict(name=o.name, type=o.type, tris=m.tris, size_m=np.round(hi - lo, 3).tolist(), parent=o.parent.name if o.parent else None, tris_by_material=by_material(m)), ensure_ascii=False))
    B.leave()

job = Path(a.job)
units = [u for u in json.loads((job / 'job.json').read_text('utf8'))['units'] if u.get('target')]      # without a target the recipe works from its parameters alone
names, trouble = {u['target']: u['id'] for u in units}, []
if len(names) != len(units):
    trouble.append('two units have the same target')
for u in units:
    o = bpy.data.objects.get(u['target'])
    if o is None:
        trouble.append(f'{u["id"]}: the scene has no object called {u["target"]}')
        continue
    above = o.parent
    while above:
        if above.name in names:
            trouble.append(f'{u["id"]}: {o.name} is part of {above.name}, which is a unit of its own ({names[above.name]}). Remodel them as one unit, or name only the parts')
        above = above.parent
    if o.as_pointer() not in B.DRAWN or o.hide_render:
        trouble.append(f'{u["id"]}: {o.name} is hidden, or only shown through a collection that something else places')
    elif B.from_object(o) is None:
        trouble.append(f'{u["id"]}: {o.name} shows no faces')
if trouble:
    print('Nothing was written.\n' + '\n'.join(trouble))
    B.leave(1)
(job / 'inputs').mkdir(parents=True, exist_ok=True)
old = [u for u in units if (job / 'inputs' / f'{u["id"]}.npz').exists()]
if old:
    print(f'kept as they are, already extracted: {[u["id"] for u in old]}. To take one from this scene again, remove its .npz first.')
units = [u for u in units if u not in old]
for u in units:
    o = bpy.data.objects[u['target']]
    mesh, parts, rest = B.from_object(o), B.gather(o), B.left_out(o)
    scale = [round(x, 5) for x in B.world(o).to_scale()]
    meta = dict(name=o.name, type=o.type, frame=[list(r) for r in B.frame(o)], scale=scale, blender=bpy.app.version_string, parent=o.parent.name if o.parent else None,
                modifiers=sorted({f'{q.name}: {m.name}' for q, _ in parts for m in q.modifiers}), left_out=[f'{q.name} ({q.type})' for q in rest],
                library=sorted({q.library.filepath for q in (o, *(q for q, _ in parts)) if q.library}))
    colors = {s.material.name: B.base_look(s.material) for q, _ in parts for s in q.material_slots if s.material}
    colors.setdefault(B.NO_MATERIAL, dict(rgb=[.8, .8, .8]))
    save_source(job / 'inputs' / f'{u["id"]}.npz', mesh, meta, colors)
    print(json.dumps(dict(unit=u['id'], target=o.name, tris=mesh.tris, tris_by_material=by_material(mesh)), ensure_ascii=False))
    for text, x in (('modifiers NOT applied', meta['modifiers']), ('not part of the shape, stays in the scene', meta['left_out']), ('linked from another file, cannot be put back', meta['library']), ('scale is applied, the unit is in real metres', scale if max(abs(q - 1) for q in scale) > 1e-4 else None)):
        if x:
            print(f'  note: {text}: {x}')
if a.pictures:
    for u in units:
        src = Source(job / 'inputs' / f'{u["id"]}.npz')
        s = B.new_file()
        cam = B.studio(s, 0, 12, denoise=False)
        s.collection.objects.link(B.to_object(src.mesh, 'original', src.colors))
        B.picture_object(s, cam, *src.mesh.bounds(), -.7, .3, job / 'inputs' / f'{u["id"]}.png', 640, 480)
    print('pictures: inputs/<unit>.png')
B.leave()
