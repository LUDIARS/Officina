"""Open the saved scene again and compare it with the scene before and with the receipts, then picture both.

  python check_scene.py --before city.blend --after city-r1.blend --job JOB [--cameras "one;two"] [--closeups 6] [--size 960x540] [--samples 24]

--after must be a file written by apply_scene.py (its .report.json is read). Camera names are separated by ";"; without any,
the scene's active camera is used. Close-ups show single replaced objects from their front quarter, spread over the list.
Compares place, face count and visibility of all other objects, not their materials.
"""
import argparse
import json
import sys
from hashlib import sha256
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import numpy as np
from mathutils import Matrix
from lodkit import blend as B

A = argparse.ArgumentParser()
for k in ('before', 'after', 'job'):
    A.add_argument('--' + k, required=True)
A.add_argument('--cameras', default='')
A.add_argument('--closeups', type=int, default=6)
A.add_argument('--size', default='960x540')
A.add_argument('--samples', type=int, default=24)
a = A.parse_args()
job, after = Path(a.job).resolve(), Path(a.after).resolve()
W, H = map(int, a.size.lower().split('x'))
plan = json.loads((job / 'plan.json').read_text('utf8'))
parts = json.loads((job / 'outputs' / f'parts-r{plan["revision"]}.json').read_text('utf8'))['units']
if not after.with_suffix('.report.json').exists():
    sys.exit(f'{after.with_suffix(".report.json").name} is missing: --after must be a file written by apply_scene.py. To look from other cameras, add them to a copy of the scene before and apply to that copy.')
applied = json.loads(after.with_suffix('.report.json').read_text('utf8'))
if sha256(Path(a.before).read_bytes()).hexdigest() != applied['scene_sha256']:
    sys.exit('--before is not the file the parts were applied to')
mine = {r['object']: r['unit'] for r in applied['replaced']}
retired = {n for r in applied['replaced'] for n in r['hidden']} - set(mine)
wrong, out, drawings = [], {}, []


def census():
    return {o.name: (np.array(B.frame(o) if o.name in mine else B.world(o)), len(o.data.polygons) if o.type == 'MESH' else 0, o.hide_render, o.type) for o in bpy.data.objects}


def apart(p, q):
    """mm-sized differences are left over from calculating; more than 2 mm, or a turn you could see, is a change"""
    return np.abs(p - q)[:3, 3].max() > .002 + 1e-6 * np.abs(p[:3, 3]).max() or np.abs(p - q)[:3, :3].max() > .001


def drawn():
    """{object: triangles drawn}, instances included"""
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    n = {}
    for i in dg.object_instances:
        if not i.show_self or i.object.type != 'MESH' or not i.object.data:
            continue
        host = (i.parent if i.is_instance and i.parent else i.object).original
        i.object.data.calc_loop_triangles()
        n[host.name] = n.get(host.name, 0) + len(i.object.data.loop_triangles)
    return n


def pictures(tag):
    s = bpy.context.scene
    s.render.engine, s.cycles.device, s.cycles.samples, s.cycles.use_denoising = 'CYCLES', 'CPU', a.samples, True
    s.render.resolution_percentage, s.render.use_compositing, s.render.use_sequencer = 100, False, False
    s.render.image_settings.file_format = 'PNG'
    file = lambda n: after.with_name(f'{after.stem}-{"".join(q if q.isalnum() else "_" for q in n)}-{tag}.png')
    names = [x.strip() for x in a.cameras.split(';') if x.strip()] or ([s.camera.name] if s.camera else [])
    for n in names:
        c = bpy.data.objects.get(n)
        if not c or c.type != 'CAMERA':
            if tag == 'before':
                wrong.append(f'no camera called {n}; there are: {"; ".join(o.name for o in bpy.data.objects if o.type == "CAMERA") or "none"}')
            continue
        s.camera = c
        B.render(s, file(n), W, H)
        drawings.append(file(n).name)
    some = applied['replaced']
    if len(some) > a.closeups > 0:
        some = [some[round(i)] for i in np.linspace(0, len(some) - 1, a.closeups)]
    if a.closeups and some:
        c = bpy.data.objects.new('close-up', bpy.data.cameras.new('close-up'))
        c.data.sensor_fit, c.data.clip_start, c.data.clip_end = 'VERTICAL', .01, 1e5
        s.collection.objects.link(c)
        s.camera = c
        for r in some:
            m = Matrix(r['frame'])
            corners = np.array([m @ B.Vector([r[('low', 'high')[i >> k & 1]][k] for k in range(3)]) for i in range(8)])
            front = m.to_3x3() @ B.Vector((-.64, -.77, 0))
            B.picture_object(s, c, corners.min(0), corners.max(0), float(np.arctan2(front.x, -front.y)), .25, file(f'close {r["unit"]}'), W, H)
            drawings.append(file(f'close {r["unit"]}').name)


B.open_scene(a.before)
B.as_rendered()
first, out['drawn_before'] = census(), sum(drawn().values())
pictures('before')
B.open_scene(after)
B.as_rendered()
second, now = census(), drawn()
out['drawn_after_from_active_camera'] = sum(now.values())
for n, x in first.items():
    if n in mine:
        if n not in second or apart(second[n][0], x[0]):
            wrong.append(f'{n}: the replacement is missing or does not stand where the original stood')
    elif n not in retired and (n not in second or second[n][1:] != x[1:] or apart(second[n][0], x[0])):
        wrong.append(f'{n}: was not part of this job but is {"gone" if n not in second else "changed or moved"}')
seen = [n for r in applied['replaced'] for n in r['hidden'].values() if now.get(n)]
if seen:
    wrong.append(f'originals that should be hidden are drawn: {seen}')
if not mine:
    wrong.append('nothing was replaced')
else:
    group = bpy.data.node_groups['LOD switch']
    key = next(i.identifier for i in group.interface.items_tree if i.item_type == 'SOCKET' and i.in_out == 'INPUT' and i.name.startswith('Level'))
    for step, level in enumerate(B.LEVELS, 1):
        for n in mine:
            bpy.data.objects[n].modifiers['LOD switch'][key] = step
            bpy.data.objects[n].update_tag()
        got = drawn()
        out[f'all_{level}'] = sum(got.get(n, 0) for n in mine)
        for n, uid in mine.items():
            if got.get(n, 0) != parts[uid]['tris'][level]:
                wrong.append(f'{n}: {got.get(n, 0)} triangles at {level}, receipt says {parts[uid]["tris"][level]}')
    for n in mine:
        bpy.data.objects[n].modifiers['LOD switch'][key] = 0
        bpy.data.objects[n].update_tag()
pictures('after')
out.update(replaced=len(mine), not_replaced=applied['not_replaced'], pictures=sorted(set(drawings)), wrong=wrong)
after.with_suffix('.check.json').write_text(json.dumps(out, ensure_ascii=False, indent=1), 'utf8')
print(json.dumps(out, ensure_ascii=False))
B.leave(1 if wrong else 0)
