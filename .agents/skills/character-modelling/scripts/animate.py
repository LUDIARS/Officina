"""Gives a built character a clip of motion, from key poses. Writes clip.blend, with the keys on the handles, and clip.glb for an engine.
    animate.py --blend out/character.blend --clip clip.py --out out/motion [--blocking]
clip.py holds CLIP, a dictionary (see charkit/motion.py). --blocking stops after the key poses: each stands still until the next. Judge those
first, with pictures.py --only film, before spending time on what lies between them. --gait measures a walk that was made by hand."""
import argparse
import importlib.util
import json
import os
import sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from charkit import blend, gait, motion

a = argparse.ArgumentParser(); a.add_argument('--blend', required=True); a.add_argument('--clip', required=True); a.add_argument('--out', required=True); a.add_argument('--blocking', action='store_true'); a.add_argument('--gait', action='store_true'); o = a.parse_args()
s = importlib.util.spec_from_file_location('clip', o.clip); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); clip = m.CLIP; os.makedirs(o.out, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(o.blend)); scene = bpy.context.scene; arm = next(x for x in bpy.data.objects if x.type == 'ARMATURE'); meshes = [x for x in bpy.data.objects if x.type == 'MESH' and x.parent == arm]
if 'leftFootIK' not in arm.pose.bones: sys.exit('This .blend has no handles. Build it again with build.py.')
bad = gait.wrong(clip['walk']) if 'walk' in clip else []
if bad: sys.exit('\n'.join('ERROR ' + t for t in bad))
if 'walk' in clip: clip = gait.walk(clip, arm)
bad = motion.wrong(clip, {b.name for b in arm.data.bones}, {k.name for q in meshes if q.data.shape_keys for k in q.data.shape_keys.key_blocks[1:]})
if bad: sys.exit('\n'.join('ERROR ' + t for t in bad))
scene.render.fps = clip['fps']; scene.frame_start, scene.frame_end = 0, clip['frames']; frames = motion.keys(arm, meshes, clip, o.blocking); late, deep = ([], {}) if o.blocking else motion.swing(arm, clip, scene, meshes)
bad = motion.impossible(arm, clip, scene)
if bad: sys.exit('\n'.join('ERROR ' + t for t in bad) + '\nNothing was written. What the words mean stands at the top of charkit/joints.py.')
notes = [] if o.blocking else motion.rough(arm, clip, scene)
for t in notes: print('note', t)
if ('walk' in clip or o.gait) and not o.blocking: print('walk', ', '.join(f'{k} {v:.2f}' if abs(v) < 2 else f'{k} {v:.0f}' for k, v in gait.numbers(arm, scene, clip['frames'], clip['fps'], clip.get('ground', 0.)).items()))
for b, (x, y) in sorted(deep.items(), key=lambda q: -q[1][0])[:6]:
    if x > .002: print(f'{b}: {x * 1000:.0f} mm too near to the body without touch, {y * 1000:.0f} mm with it')
for x, n in [(arm, clip['name'])] + [(q.data.shape_keys, clip['name'] + ' face') for q in meshes if q.data.shape_keys and q.data.shape_keys.animation_data]: x.animation_data.action.name = n
scene.frame_set(0); stem = os.path.join(o.out, 'blocking' if o.blocking else 'clip'); blend.export(stem + '.glb', clip=True); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(stem + '.blend'), compress=True)
json.dump(dict(name=clip['name'], fps=clip['fps'], frames=clip['frames'], loop=bool(clip.get('loop')), ground=clip.get('ground', 0.), keys=frames, swinging=late, notes=notes, body_mm={b: [round(x * 1000, 1), round(y * 1000, 1)] for b, (x, y) in deep.items()}), open(stem + '.json', 'w'), indent=1); print(json.dumps(dict(clip=clip['name'], seconds=round(clip['frames'] / clip['fps'], 2), key_poses=len(frames), swinging=len(late))))
blend.leave(0)
