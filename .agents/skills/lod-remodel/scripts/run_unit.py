"""Build, measure, export, reopen and picture one unit. Writes only inside --out.

  python run_unit.py --job JOB --unit ID --out DIR [--threads 2]

Normally started by `units.mjs work`. Exit code 0: finished (read "verdict" in unit.json, it may be "fail"). Other: it broke.
"""
import argparse
import importlib.util
import json
import shutil
import sys
import time
import zlib
from hashlib import sha256
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import numpy as np
from lodkit import blend as B, measure as M
from lodkit.mesh import Mesh, Source

A = argparse.ArgumentParser()
for k in ('job', 'unit', 'out'):
    A.add_argument('--' + k, required=True)
A.add_argument('--threads', type=int, default=2)
a = A.parse_args()
T0, job, out = time.time(), Path(a.job), Path(a.out)
out.mkdir(parents=True, exist_ok=True)
plan = json.loads((job / 'plan.json').read_text('utf8'))
unit = next(u for u in plan['units'] if u['id'] == a.unit)
accept, view = unit.get('accept') or plan['accept'], plan['view']
if not bpy.app.version_string.startswith(plan['blender']):
    sys.exit(f'The plan is for Blender {plan["blender"]}, this is {bpy.app.version_string}. Run setup.sh with that version.')
seed = zlib.crc32(a.unit.encode())


def checked(entry):
    p = job / entry['path']
    if sha256(p.read_bytes()).hexdigest() != entry['sha256']:
        sys.exit(f'{entry["path"]} is not the file named in plan.json')
    return p


# ---- build
source = Source(checked(unit['input'])) if unit.get('input') else None
alone = out.resolve() / 'made_from'                  # only files named in the plan are there to import, so nothing unlisted can slip in
for e in (*plan['shared'], unit['recipe']):
    (alone / e['path']).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(checked(e), alone / e['path'])
    if str((alone / e['path']).parent) not in sys.path:
        sys.path.insert(1, str((alone / e['path']).parent))
spec = importlib.util.spec_from_file_location('recipe', alone / unit['recipe']['path'])
recipe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(recipe)
files = []                                           # data that belongs to this unit alone, such as levels made elsewhere
for e in unit.get('files') or ():
    (alone / e['path']).parent.mkdir(parents=True, exist_ok=True)
    files.append(str(shutil.copy(checked(e), alone / e['path'])))
params = dict(unit.get('params') or {}, seed=seed, files=files)
meshes = {}
for level in B.LEVELS:
    m = recipe.build(source, level, dict(params))
    if not isinstance(m, Mesh):
        sys.exit(f'recipe returned {type(m).__name__} for {level}; return kit.mesh() or source.mesh')
    m.v = np.round(m.v * 8192) / 8192                # one shared grid: the same point is the same number at every level
    meshes[level] = m
colors = {**(source.colors if source else {}), **getattr(recipe, 'MATERIALS', {})}      # read last: a recipe may learn them from its files

no_look = sorted({n for m in meshes.values() for i, n in enumerate(m.mats) if n not in colors and (m.mat == i).any()})

# ---- measure
scene = B.new_file()
objects, arrays, made, res = {}, {}, {}, {}
everything = dict(meshes, **({'source': source.mesh} if source else {}))
for name, m in everything.items():
    o = B.to_object(m, f'{a.unit} {name}', colors)
    V, T = B.tri_arrays(o.data)
    objects[name], arrays[name], made[name] = o, (V, T), (B.tris_by_material(o.data), M.volume(V, T))
    lo, hi = m.bounds()
    res[name] = dict(tris=len(T), low=lo.round(4).tolist(), high=hi.round(4).tolist(), materials=made[name][0], **M.surface_faults(V, T), **M.worth_a_look(V, T, seed=seed))
ppm = M.pixels_per_metre_at_1m(view['height_px'], view['fov_deg'])
pairs, switch = {}, {}
for i, (p, q) in enumerate((('near', 'medium'), ('medium', 'far'))):
    d = M.deviation(arrays[p], arrays[q], seed=seed)
    fixed = unit['switch_m'][i]
    at = float(fixed) if fixed else max(1., round(d['max'] * ppm, 1))
    pairs[f'{p}-{q}'] = dict(deviation_m={k: round(v, 5) for k, v in d.items()}, one_pixel_at_m=round(d['max'] * ppm, 1), switch_m=at)
    switch[f'{p}_to_{q}_m'], switch[f'{q}_to_{p}_m'] = round(at * 1.05, 2), round(at * .95, 2)
if source:
    res['source']['deviation_from_near'] = {k: round(v, 5) for k, v in M.deviation(arrays['source'], arrays['near'], seed=seed).items()}

# ---- export: one GLB per level (some importers read only the first scene of a file) and one .blend
for level in B.LEVELS:
    o = objects[level]
    scene.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.export_scene.gltf(filepath=str(out.resolve() / f'{a.unit}_{level}.glb'), use_selection=True, export_yup=True, export_apply=False)
    scene.collection.objects.unlink(o)
    c = bpy.data.collections.new(level)
    scene.collection.children.link(c)
    c.objects.link(o)
    c.hide_render = c.hide_viewport = level != 'near'
    o['lod_unit'], o['lod_level'], o['lod_tris'] = a.unit, level, res[level]['tris']
scene['lod_switch_m'] = json.dumps(switch)
if source:
    d = objects['source'].data
    bpy.data.objects.remove(objects['source'])
    bpy.data.meshes.remove(d)
    for m in [m for m in bpy.data.materials if not m.users]:
        bpy.data.materials.remove(m)
bpy.ops.wm.save_as_mainfile(filepath=str(out.resolve() / f'{a.unit}.blend'), compress=True)

# ---- reopen what was written
again = {}
B.open_scene(out / f'{a.unit}.blend')
for level in B.LEVELS:
    V, T = B.tri_arrays(bpy.data.objects[f'{a.unit} {level}'].data)
    again[f'blend {level}'] = dict(tris=B.tris_by_material(bpy.data.objects[f'{a.unit} {level}'].data), shift_m=M.same_shape(arrays[level][0], V), volume=M.volume(V, T))
for level in B.LEVELS:
    B.new_file()
    bpy.ops.import_scene.gltf(filepath=str(out / f'{a.unit}_{level}.glb'))
    got, count = [], {}
    for o in (o for o in bpy.data.objects if o.type == 'MESH'):
        got.append(B.tri_arrays(o.data, o.matrix_world))
        for n, k in B.tris_by_material(o.data).items():
            count[n] = count.get(n, 0) + k
    again[f'glb {level}'] = dict(tris=count, volume=sum(M.volume(v, t) for v, t in got), shift_m=M.same_shape(arrays[level][0][np.unique(arrays[level][1])], np.vstack([v for v, _ in got])))

# ---- pictures: the change at the switch distance in real pixels, and a sheet for eyes
scene = B.new_file()
cam = B.studio(scene, a.threads, 16, denoise=False)      # smoothing took longer than drawing and moved the numbers by 0.1 points
O = {}
for name, m in everything.items():
    O[name] = B.to_object(m, name, colors)
    scene.collection.objects.link(O[name])
lo, hi = np.min([m.bounds()[0] for m in everything.values()], 0), np.max([m.bounds()[1] for m in everything.values()], 0)
centre, size = (lo + hi) / 2, float(np.linalg.norm(hi - lo))
ELEV, front = np.radians(view.get('elevation_deg', 4)), np.radians(view.get('front_deg', 0))
work = out / 'frames'
work.mkdir(exist_ok=True)


def shot(name, tag, az, el, dist, w, h, fov):
    for k, o in O.items():
        o.hide_render = k != name
    cam.data.angle_y = fov
    B.aim(cam, centre, az, el, dist)
    return B.render(scene, str(work / f'{tag}-{name or "empty"}.png'), w, h)


for key, pr in pairs.items():
    p, q = key.split('-')
    dist = max(pr['switch_m'], size * .75)
    px = int(np.clip(size * ppm / dist * 1.15 + 12, 24, 640))      # a larger object is judged by its middle, still at real pixel size
    fov = 2 * np.arctan(px / 2 / ppm)
    share, mean, seen = [], [], 0
    for i, az in enumerate((front - .75, front, front + .75)):
        E, P, Q = (shot(n, f'{key}-{i}', az, ELEV, dist, px, px, fov) for n in (None, p, q))
        on = (np.abs(P - E).max(2) > 8) | (np.abs(Q - E).max(2) > 8)
        diff = np.abs(P - Q).max(2)[on]
        seen += int(on.sum())
        share.append(float((diff > 24).mean()) if len(diff) else 0.)
        mean.append(float(diff.mean()) if len(diff) else 0.)
    pr.update(pictured_at_m=round(dist, 2), changed_pixels=round(float(np.mean(share)), 4), changed_pixels_worst_view=round(max(share), 4), mean_change_of_255=round(float(np.mean(mean)), 2), object_pixels=seen // 3)

from PIL import Image, ImageDraw, ImageFont
names = (['source'] if source else []) + list(B.LEVELS)
VIEWS = (('quarter', front - .7, .30), ('front', front, .06), ('side', front - np.pi / 2, .06), ('back quarter', front + np.pi - .7, .30))
W, H, TOP, LEFT = 460, 345, 34, 150
sheet = Image.new('RGB', (LEFT + W * len(VIEWS), TOP + H * len(names) + 150), '#f7f6f1')
dr, font = ImageDraw.Draw(sheet), ImageFont.load_default(17)
scene.cycles.samples = 12
for j, (v, az, el) in enumerate(VIEWS):
    dr.text((LEFT + j * W + 8, 8), v, fill='#213438', font=font)
    for i, n in enumerate(names):
        shot(n, v.replace(' ', '_'), az, el, size * 1.55, W, H, np.radians(38))
        with Image.open(work / f'{v.replace(" ", "_")}-{n}.png') as im:
            sheet.paste(im, (LEFT + j * W, TOP + i * H))
for i, n in enumerate(names):
    dr.text((10, TOP + i * H + 12), f'{n}\n{res[n]["tris"]:,} tris', fill='#213438', font=font)
x = LEFT
for key, pr in pairs.items():
    for n in key.split('-'):
        with Image.open(work / f'{key}-0-{n}.png') as im:
            cx, cy, cropped = im.width // 2, im.height // 2, im.width > 220 or im.height > 110
            im = im.crop((max(0, cx - 110), max(0, cy - 55), min(im.width, cx + 110), min(im.height, cy + 55)))
            sheet.paste(im, (x, TOP + H * len(names) + 34))
            x += im.width + 6
    dr.text((x - 2 * im.width - 12, TOP + H * len(names) + 8), f'{key} at {pr["pictured_at_m"]} m, real pixels{", middle part" if cropped else ""}: {pr["changed_pixels"]:.1%} change', fill='#213438', font=font)
    x = max(x + 40, LEFT + 760)
sheet.save(out / 'sheet.png')
for f in work.iterdir():
    f.unlink()
work.rmdir()

# ---- verdict: what is always wrong, then what this job asked for
bad, unset = [], []
for n in B.LEVELS:
    r = res[n]
    for k in ('not_finite', 'zero_area', 'inward_parts'):
        if r[k]:
            bad.append(f'{n}: {k} = {r[k]}')
if no_look:
    bad.append(f'no colour is known for {no_look}: use a material name of the original, or add it to MATERIALS in the recipe')
s1, s2 = (pairs[k]['switch_m'] for k in ('near-medium', 'medium-far'))
if s1 >= s2:
    bad.append(f'medium would never be used: near ends at {s1} m, far starts at {s2} m. Bring medium closer to near, or fix the distances in switch_m')
if not res['near']['tris'] >= res['medium']['tris'] >= res['far']['tris']:
    bad.append('triangles do not fall from near to far')
for k, r in again.items():
    tris, volume = made[k.split()[1]]
    if r['tris'] != tris or r['shift_m'] > .002 or abs(r['volume'] - volume) > 1e-3 * abs(volume) + 1e-6:
        bad.append(f'{k}: the reopened file differs in triangles per material, place or facing ({r}, made: {tris}, volume {volume:.6g})')


def rule(key, test):
    if accept.get(key) is None:
        unset.append(key)
    else:
        bad.extend(test(accept[key]))


rule('max_tris', lambda lim: [f'{n}: {res[n]["tris"]:,} triangles, limit {lim[n]:,}' for n in B.LEVELS if lim.get(n) is not None and res[n]['tris'] > lim[n]])
if accept.get('max_tris') is not None:
    unset += [f'max_tris.{n}' for n in B.LEVELS if accept['max_tris'].get(n) is None]
if accept.get('max_changed_pixels') is not None:
    unset += [f'max_changed_pixels.{k}' for k in pairs if accept['max_changed_pixels'].get(k) is None]
rule('max_doubled_surface', lambda lim: [f'{n}: {res[n]["doubled_surface"]:.1%} of the surface has another face in the same place, limit {lim:.1%}' for n in B.LEVELS if res[n]['doubled_surface'] > lim])
rule('max_t_junctions', lambda lim: [f'{n}: {res[n]["t_junctions"]} T-junctions, limit {lim}' for n in B.LEVELS if res[n]['t_junctions'] > lim])
rule('max_hairline_gaps', lambda lim: [f'{n}: {res[n]["hairline_gaps"]} hairline gaps, limit {lim}' for n in B.LEVELS if res[n]['hairline_gaps'] > lim])
rule('max_changed_pixels', lambda lim: [f'{k}: {pairs[k]["changed_pixels"]:.1%} of pixels change at {pairs[k]["pictured_at_m"]} m, limit {v:.0%}' for k, v in lim.items() if v is not None and pairs[k]['changed_pixels'] > v])
box = lambda x, y: float(np.abs(np.array([res[x]['low'], res[x]['high']]) - [res[y]['low'], res[y]['high']]).max())
rule('max_box_change_between_levels_m', lambda lim: [f'{n}: outer size differs from near by {box(n, "near"):.3f} m, limit {lim}' for n in ('medium', 'far') if box(n, 'near') > lim])
if source:
    rule('max_box_change_from_source_m', lambda lim: [f'near: outer size differs from the original by {box("near", "source"):.3f} m, limit {lim}'] if box('near', 'source') > lim else [])
look_at = [f'{n}: {res[n]["buried_parts"]} closed parts ({res[n]["buried_tris"]} triangles) cannot be seen from any side' for n in B.LEVELS if res[n]['buried_parts']]
look_at += [f'{n}: {res[n]["doubled_surface"]:.1%} of the surface has another face in the same place and may flicker' for n in B.LEVELS if res[n]['doubled_surface'] > .001]
try:
    import resource
    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // (2 ** 20 if sys.platform == 'darwin' else 1024)
except ImportError:                                  # Windows
    peak = 0
report = dict(unit=a.unit, verdict='fail' if bad else 'pass', failed=bad, look_at=look_at, not_checked=unset, levels=res, pairs=pairs, switch_m=switch, reopened=again, recipe=unit['recipe'], input=unit.get('input'),
              blender=bpy.app.version_string, seconds=round(time.time() - T0, 1), peak_mb=peak)
(out / 'unit.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), 'utf8')
print(a.unit, report['verdict'], {n: res[n]['tris'] for n in B.LEVELS}, bad, look_at, f'{report["seconds"]} s, {report["peak_mb"]} MB', flush=True)
B.leave()
