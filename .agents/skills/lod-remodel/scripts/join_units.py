"""Join the collected units into one parts file. Run after `units.mjs collect`; one Blender only.

  python join_units.py --job JOB [--partial]     reads outputs/collected-r<revision>.json, writes outputs/parts-r<revision>.blend and .json
"""
import argparse
import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
from lodkit import blend as B

A = argparse.ArgumentParser()
A.add_argument('--job', required=True)
A.add_argument('--partial', action='store_true', help='join what is there although units are missing')
a = A.parse_args()
job = Path(a.job).resolve()
plan = json.loads((job / 'plan.json').read_text('utf8'))
got = json.loads((job / 'outputs' / f'collected-r{plan["revision"]}.json').read_text('utf8'))
if not got['complete'] and not a.partial:
    sys.exit('Units are missing: ' + ', '.join(m['unit'] for m in got['missing']) + '. Finish them, or pass --partial and say so in the report.')
if not bpy.app.version_string.startswith(plan['blender']):
    sys.exit(f'The plan is for Blender {plan["blender"]}, this is {bpy.app.version_string}')
out = job / 'outputs' / f'parts-r{plan["revision"]}.blend'
note = out.with_suffix('.json')                      # written last: a .blend without it is left over from a run that was cut off
if note.exists():
    sys.exit(f'Already there: {note}')


def look(m):
    return json.dumps(B.base_look(m), sort_keys=True)


scene = B.new_file()
groups = {}
for level in B.LEVELS:
    groups[level] = bpy.data.collections.new(f'LOD {level}')
    scene.collection.children.link(groups[level])
mats, clash, parts, wrong = {}, set(), {}, []
for c in got['chosen']:
    names = [f'{c["unit"]} {n}' for n in B.LEVELS]
    file = str(job / c['path'] / f'{c["unit"]}.blend')
    with bpy.data.libraries.load(file) as (has, take):
        missing = [n for n in names if n not in has.objects]
        if missing:
            sys.exit(f'{file} has no {missing}')
        material_names = list(has.materials)
        take.objects, take.materials = list(names), list(material_names)
    same = dict(zip((m.name for m in take.materials), material_names))
    for level, o in zip(B.LEVELS, take.objects):
        groups[level].objects.link(o)
        for i, m in enumerate(o.data.materials):         # a material with the same name is the same material, once
            name = same.get(m.name, m.name)
            if name not in mats:
                mats[name] = m
            elif mats[name] is not m:
                if look(mats[name]) != look(m):
                    clash.add(name)
                o.data.materials[i] = mats[name]
        o.data.calc_loop_triangles()
        if len(o.data.loop_triangles) != c['tris'][level]:
            wrong.append(o.name)
    unit = json.loads((job / c['path'] / 'unit.json').read_text('utf8'))
    parts[c['unit']] = dict(target=c['target'], tris=c['tris'], objects=dict(zip(B.LEVELS, names)), switch_m=unit['switch_m'], use_m=[unit['pairs'][k]['switch_m'] for k in ('near-medium', 'medium-far')], accepted_because=c.get('accepted_because'))
if wrong:
    sys.exit(f'Triangle counts differ from the receipts: {wrong}')
keep = set(mats.values())
for m in [m for m in bpy.data.materials if m not in keep]:
    bpy.data.materials.remove(m)
for name, m in mats.items():
    m.name = name
for level in ('medium', 'far'):
    groups[level].hide_render = groups[level].hide_viewport = True
bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True)
total = {n: sum(p['tris'][n] for p in parts.values()) for n in B.LEVELS}
note.write_text(json.dumps(dict(job_id=plan['job_id'], revision=plan['revision'], blender=bpy.app.version_string, complete=got['complete'], missing=got['missing'], total_tris=total, same_name_different_look=sorted(clash), units=parts), ensure_ascii=False, indent=1), 'utf8')
print('joined', len(parts), 'units', total)
if clash:
    print('note: these materials have one name but different looks in different units; the first was kept:', sorted(clash))
B.leave()
