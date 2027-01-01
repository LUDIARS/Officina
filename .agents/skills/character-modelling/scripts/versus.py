"""Before and after beside each other: the same camera, light and size for both, taken from the first file, so that only the work differs.
    versus.py --before r1/character.glb --after r2/character.glb --out versus.png [--want character.json] [--want-before old.json]
              [--poses "step,bow and look"] [--close]           --close: face and back of the head instead of the whole figure
    versus.py --before old/clip.glb --after new/clip.glb --out versus.png --frames 0,12,29 [--yaw 25]
Prints how much of the outline changed in every picture. After a change of colour or paint only it has to be 0: anything else moved by accident.
Give these pictures to the person and to the critic, never two pictures from two cameras."""
import argparse
import json
import os
import sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pictures as pc
from charkit import touch
from charkit.blend import leave
from charkit.pose import apply, clear, poses_for, prepare
import bpy
from mathutils import Vector

VIEWS = (('front', 0, 0), ('three quarters', 38, 0), ('side', 90, 0), ('back', 180, 0))
CLOSE = (('face', 0, 0), ('face 35', 35, 0), ('side', 90, 0), ('back, turned', 205, 12))


def take(glb, want, o, frame):
    s, arm, ms, cam = pc.setup(glb, o.samples); poses = poses_for(want); N, tmp = o.size, o.out + '.shot.png'; out = []
    if frame is None:
        P = np.vstack([np.array([m.matrix_world @ v.co for v in m.data.vertices]) for m in ms if 'Out' not in m.modifiers]); head = arm.matrix_world @ arm.data.bones[want.get('bone_names', {}).get('head', 'head')].head_local; frame = (P.min(0), P.max(0), head)
    lo, hi, head = frame; H = hi[2] - lo[2]; mid = (0, 0, (lo[2] + hi[2]) / 2)
    def shot(name, *a, **k):
        out.append((name, pc.shoot(s, cam, tmp, *a, **k), None))
    if o.frames:
        for f in o.frames: s.frame_set(f); shot(f'frame {f}', (mid[0], mid[1], mid[2] + .06 * H), H * 1.22, o.yaw, 6, size=(int(N * .8), N))
    else:
        prepare(arm, want, poses)
        if o.close:
            for n, y, p in CLOSE: shot(n, (0, 0, (hi[2] + head.z) / 2 - .015 * H), (hi[2] - head.z) * 1.16, y, p, size=(N, N))
        elif not o.poses:
            for n, y, p in VIEWS: shot(n, mid, H * 1.06, y, p, size=(int(N * max(.5, min(1, (hi[0] - lo[0]) / H * 1.06))), N))
        T = touch.measure(arm, [m for m in ms if 'Out' not in m.modifiers], want['touch']) if want.get('touch') and o.poses else None
        for n in o.poses:
            p = poses[n]; apply(arm, p, want.get('follow')); T and touch.settle(arm, T, want.get('hang'))
            for side in (0, 110): shot(n, (0, 0, mid[2] + p.get('up', 0)), H * p.get('zoom', 1.14), p.get('yaw', 25) + side, p.get('pitch', 5), size=(int(N * .9), N))
            clear(arm)
    pc.black(ms); shade = []                                                     # the same again as black shapes, to compare outlines
    if not o.frames and not o.poses:
        again, out = out, []; spots = CLOSE if o.close else VIEWS
        for (n, im, _), (_, y, p) in zip(again, spots): shade.append((n, im, pc.shoot(s, cam, tmp, *(((0, 0, (hi[2] + head.z) / 2 - .015 * H), (hi[2] - head.z) * 1.16) if o.close else (mid, H * 1.06)), y, p, size=im.size)))
        out = shade
    os.path.exists(tmp) and os.remove(tmp); return out, frame


def main():
    a = argparse.ArgumentParser(); a.add_argument('--before', required=True); a.add_argument('--after', required=True); a.add_argument('--out', required=True); a.add_argument('--want'); a.add_argument('--want-before'); a.add_argument('--poses', default=''); a.add_argument('--frames', default=''); a.add_argument('--close', action='store_true')
    a.add_argument('--yaw', type=float, default=25); a.add_argument('--size', type=int, default=560); a.add_argument('--samples', type=int, default=12); a.add_argument('--names', help='JSON file {label in English: label to print}'); o = a.parse_args()
    o.poses = [p.strip() for p in o.poses.split(',') if p.strip()]; o.frames = [int(f) for f in o.frames.split(',') if f.strip()]; load = lambda p: json.load(open(p, encoding='utf-8')) if p else {}; want = load(o.want); old = load(o.want_before) if o.want_before else want; say = load(o.names)
    lost = [p for p in o.poses if p not in poses_for(want)]
    if lost: a.error(f'no pose called {", ".join(lost)}, there are {", ".join(poses_for(want))}')
    first, frame = take(o.before, old, o, None); second, _ = take(o.after, want, o, frame); L = lambda k: say.get(k, k)
    for (n, _, x), (_, _, y) in zip(first, second):
        if x is not None:
            x, y = (np.asarray(q.convert('L')) < 110 for q in (x, y)); print(f'{n}: {100 * (x ^ y).sum() / max((x | y).sum(), 1):.2f} % of the outline changed')
    pc.sheet([(f'{L("before")}: {L(n)}', p) for n, p, _ in first] + [(f'{L("after")}: {L(n)}', p) for n, p, _ in second], len(first), o.out)


if __name__ == '__main__':
    main(); leave(0)
