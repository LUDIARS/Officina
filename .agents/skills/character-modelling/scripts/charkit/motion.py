"""Motion from key poses: first the poses alone, then the way between them, last what follows by itself.

A clip is a dictionary:
    name, fps, frames, loop: with loop the last frame is the first one again and is left out of a player's cycle
    keys: [(frame, pose, way)]. pose: {'bones': {...} in the language of pose.py, 'hips': (left, back, up) in metres, 'leftFoot': (left, back, up, toe)
          for feet that stand or step on their own, in metres and degrees from the resting place, 'expressions': {name: 0..1}}.
          What a pose leaves out rests. way: how the motion leaves this pose, one of WAYS
    late: {bone: frames}: this bone reaches its poses later than the rest. Head after chest, hand after forearm, or everything stops at once
    follow: the rules of character.json for cloth that is pushed by a leg
    swing: {first bone of a chain: (stiff, damped, most degrees)} for hair, scarf, hem: no simulation of cloth, one light weight per bone that
           lags behind and swings out. stiff .05 very slow to .6 tight, damped .25 long swinging to .6 nearly none
    hang: {first bone of a chain: 0..1}: weight. 0 stands off stiffly with the head, 1 always hangs as at rest
    touch: True, or how near in metres it may come: what swings is turned out of the body, see touch.py. Only: [first bones] for some chains
    breeze: {first bone of a chain: (degrees at the tip, waves in the clip)}: a light wind from her right, growing from root to tip
    look: [(frame, (left, up) in degrees)]: where the eyes go. They jump there and stay, as eyes do; never slide them with `bones`"""
import math
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from . import touch
from .joints import Joints
from .pose import facing, refused, rotations, table

WAYS = dict(hold=('CONSTANT', 'AUTO'), even=('LINEAR', 'AUTO'), soft=('SINE', 'EASE_IN_OUT'), slow=('CUBIC', 'EASE_IN_OUT'), burst=('CUBIC', 'EASE_OUT'), gather=('QUAD', 'EASE_IN'), over=('BACK', 'EASE_OUT'))
FEET = ('leftFoot', 'rightFoot')
EYES = ('leftEye', 'rightEye')


def wrong(clip, bones, faces):
    """Everything in a clip that means nothing, in plain words: a misspelt bone or word would only stand still."""
    out = [f'"{k}" is missing' for k in ('name', 'fps', 'frames', 'keys') if k not in clip]; both = lambda b: [b.replace('both', s, 1) for s in ('left', 'right')] if b.startswith('both') else [b]
    if out: return out
    if len(clip['keys']) < 2: out.append('there have to be two key poses at least')
    for k in clip['keys']:
        if len(k) != 3: out.append(f'key {k[0] if k else "?"}: a key is (frame, pose, way)'); continue
        f, p, way = k; out += [f'key {f}: no way "{way}", there are {", ".join(WAYS)}'] if way not in WAYS else []; out += [f'key {f}: lies outside 0 to {clip["frames"]}'] if not 0 <= f <= clip['frames'] else []
        out += [f'key {f}: a pose has no "{w}"' for w in p if w not in ('bones', 'hips', 'leftFoot', 'rightFoot', 'expressions', 'hands')]
        for b, r in p.get('bones', {}).items(): out += [f'key {f}: no bone "{x}"' for x in both(b) if x not in bones] + [f'key {f}: {x}' for x in refused({b: r})]
        out += [f'key {f}: no expression "{e}"' for e in p.get('expressions', {}) if e not in faces]
    for part in ('late', 'swing', 'follow', 'hang', 'breeze'): out += [f'{part}: no bone "{b}"' for b in clip.get(part, {}) if b not in bones]
    for part in ('hang', 'breeze'): out += [f'{part}: {b} has to be in swing too' for b in clip.get(part, {}) if b not in clip.get('swing', {})]
    if isinstance(clip.get('touch'), (list, tuple)): out += [f'touch: {b} has to be in swing too' for b in clip['touch'] if b not in clip.get('swing', {})]
    out += [f'hang: {b} needs a number from 0 to 1' for b, k in clip.get('hang', {}).items() if not 0 <= k <= 1] + [f'breeze: {b} needs whole waves, or the loop has a seam' for b, (_, n) in clip.get('breeze', {}).items() if clip.get('loop') and n != int(n)]
    if clip.get('look'):
        out += [f'look: no bone "{b}"' for b in EYES if b not in bones] + [f'look: {at} in frame {f} turns the iris out of sight, at most 20 to a side and 12 up or down' for f, at in clip['look'] if abs(at[0]) > 20 or abs(at[1]) > 12]
        if clip.get('loop') and tuple(clip['look'][0][1]) != tuple(clip['look'][-1][1]): out.append('look: in a loop the eyes have to end where they began')
    out += [f'faces: no expression "{e}"' for e in clip.get('faces', {}) if e not in faces]
    for b, r in clip.get('follow', {}).items(): out += [f'follow: {b} follows "{q[0]}", no such bone' for q in (r if isinstance(r[0], (list, tuple)) else [r]) if q[0] not in bones]
    return out


def _key(target, path, frame, way):
    target.keyframe_insert(path, frame=frame); return (target.id_data if hasattr(target, 'id_data') else target), frame, way


def _curves(arm, meshes):
    for o in [arm] + [m.data.shape_keys for m in meshes if m.data.shape_keys]:
        if o.animation_data and o.animation_data.action:
            yield from o.animation_data.action.fcurves


def keys(arm, meshes, clip, blocking=False):
    """Writes the key poses onto the handles and bones. blocking: every pose stands still until the next one, to judge the poses alone."""
    turn, direction = facing(arm); K = sorted(clip['keys'], key=lambda k: k[0]); rest = {b.name: b.matrix_local.to_quaternion() for b in arm.data.bones}; have = set(rest); late = clip.get('late', {}); names, faces = set(), set()
    if clip.get('loop') and K[-1][0] != clip['frames']:
        K = K + [(clip['frames'], K[0][1], 'soft')]
    hinge = table(arm); poses = [(f, p, way, rotations(p, direction, hinge)) for f, p, way in K]
    for _, p, _, q in poses:
        names |= set(q); faces |= set(p.get('expressions', {}))
    lost = sorted(names - have)
    if lost: raise SystemExit(f'The clip moves bones that are not there: {", ".join(lost)}')
    marks = {}
    for f, p, way, q in poses:
        for b in names:
            bone = arm.pose.bones[b]; bone.rotation_mode = 'QUATERNION'; new = rest[b].inverted() @ q.get(b, Quaternion()) @ rest[b]; old = marks.get(('last', b)); new = -new if old and old.dot(new) < 0 else new; marks['last', b] = new.copy(); bone.rotation_quaternion = new
            at = f + (0 if blocking or f in (K[0][0], K[-1][0]) and not clip.get('loop') else late.get(b, 0)); bone.keyframe_insert('rotation_quaternion', frame=at); marks[f'pose.bones["{b}"].rotation_quaternion', at] = way
        h = arm.pose.bones['hips']; h.location = rest['hips'].inverted() @ Vector(p.get('hips', (0, 0, 0))); h.keyframe_insert('location', frame=f); marks['pose.bones["hips"].location', f] = way
        for foot in FEET:
            k = arm.pose.bones.get(foot + 'IK')
            if k:
                x, y, z, toe = (*p.get(foot, (0, 0, 0, 0)), 0)[:4]; k.rotation_mode = 'QUATERNION'; k.location = rest[foot].inverted() @ Vector((x, y, z)); k.rotation_quaternion = rest[foot].inverted() @ Quaternion((1, 0, 0), math.radians(-toe)) @ rest[foot]
                pole = arm.pose.bones[foot + 'Pole']; pole.location = rest_of(arm, pole).inverted() @ Vector((x + .5 * p.get('hips', (0, 0, 0))[0], .5 * y, 0)); k.keyframe_insert('location', frame=f); k.keyframe_insert('rotation_quaternion', frame=f); pole.keyframe_insert('location', frame=f)
                for w in (f'pose.bones["{foot}IK"].location', f'pose.bones["{foot}IK"].rotation_quaternion', f'pose.bones["{foot}Pole"].location'): marks[w, f] = way
        for m in meshes:
            for e in faces:
                if m.data.shape_keys and e in m.data.shape_keys.key_blocks:
                    m.data.shape_keys.key_blocks[e].value = p.get('expressions', {}).get(e, 0); m.data.shape_keys.key_blocks[e].keyframe_insert('value', frame=f); marks[f'key_blocks["{e}"].value', f] = way
    for m in meshes:                                                          # blinks and other short things that have their own time
        for e, line in clip.get('faces', {}).items():
            if m.data.shape_keys and e in m.data.shape_keys.key_blocks:
                for f, v in line: m.data.shape_keys.key_blocks[e].value = v; m.data.shape_keys.key_blocks[e].keyframe_insert('value', frame=f)
    eyes(arm, clip, direction, hinge, rest)
    for c in _curves(arm, meshes):
        for k in c.keyframe_points:
            if clip.get('look') and any(f'"{e}"' in c.data_path for e in EYES): k.interpolation = 'LINEAR'; continue
            k.interpolation, k.easing = WAYS['hold' if blocking else marks.get((c.data_path, round(k.co[0])), 'soft')]
    return [f for f, *_ in poses]


def eyes(arm, clip, direction, hinge, rest):
    """Both eyes jump from place to place in about a twelfth of a second and stand still between, however softly the head moves."""
    quick = max(1, round(.08 * clip['fps'])); was = {}
    for f, (left, up) in sorted(clip.get('look', [])):
        for e, q in rotations({'bones': {e: {'turn': left, 'bend': -up} for e in EYES}}, direction, hinge).items():
            bone = arm.pose.bones[e]; bone.rotation_mode = 'QUATERNION'; new = rest[e].inverted() @ q @ rest[e]
            for at, r in ((f, was[e]), (f + quick, new)) if e in was else ((f, new),): bone.rotation_quaternion = r; bone.keyframe_insert('rotation_quaternion', frame=at)
            was[e] = new


def rest_of(arm, bone):
    return arm.data.bones[bone.name].matrix_local.to_quaternion()


def chains(arm, clip):
    """[(bones of the chain, settings)], each from its first bone down."""
    out = []
    for first, how in clip.get('swing', {}).items():
        if first not in arm.pose.bones: raise SystemExit(f'swing: no bone called {first}')
        line, b = [], arm.pose.bones[first]
        while b: line.append(b.name); b = b.children[0] if len(b.children) else None
        out.append((line, how))
    return out


def swing(arm, clip, scene, meshes=()):
    """Bakes what follows by itself: a key in every frame for hair, scarf and hem. Two rounds ahead, so that a loop closes.
    Returns the bones and, with `touch`, how deep they would have been in the body and how deep they still are, in metres: (bones, {bone: (without, with)})."""
    S = chains(arm, clip); n = clip['frames']; pushed = clip.get('follow', {}); state, out = {}, {}; rounds = 3 if clip.get('loop') else 1; rest = {b.name: b.matrix_local for b in arm.data.bones}
    how = clip.get('touch'); low = touch.shares(arm, clip.get('hang')); depth = {}; wind = {}
    solid = touch.measure(arm, meshes, list(how) if isinstance(how, (list, tuple)) else list(clip.get('swing', {})), how if isinstance(how, float) else .004) if how else None
    for i, (line, _) in enumerate(S):
        if line[0] in clip.get('breeze', {}): a, k = clip['breeze'][line[0]]; wind.update({b: (math.radians(a) * (j + 1) / (len(line) * (len(line) + 1) / 2), k, .7 * j + .25 * i) for j, b in enumerate(line)})
    poses = []
    for f in range(n + 1):
        scene.frame_set(f); poses.append({b.name: b.matrix.copy() for b in arm.pose.bones})
    for r in range(rounds):
        for f in range(n if clip.get('loop') and r < rounds - 1 else n + 1):
            P = poses[f]; now = {}; body = {b: np.array(P[b]) for b in solid.tubes} if solid else {}
            for line, (stiff, damped, most) in S:
                parent = arm.data.bones[line[0]].parent.name
                for b in line:
                    up = now.get(arm.data.bones[b].parent.name) or P[arm.data.bones[b].parent.name]; M = up @ rest[arm.data.bones[b].parent.name].inverted() @ rest[b]; push = Quaternion()
                    for leader, share, way in ([pushed[b]] if b in pushed and not isinstance(pushed[b][0], list) else pushed.get(b, [])):
                        lp = arm.data.bones[leader].parent.name; base = P[lp] @ rest[lp].inverted() @ rest[leader]; q = base.to_quaternion().inverted() @ P[leader].to_quaternion(); world = (base.to_quaternion() @ q @ base.to_quaternion().inverted()); ahead = (world @ Vector((0, 0, -1))).y < 0
                        if way == 'both' or (way == 'forward') == ahead: push = Quaternion().slerp(world, share); break
                    head = M.to_translation(); q = push @ M.to_quaternion()
                    if b in low: q = Matrix(touch.hanging(np.array(q.to_matrix()), np.array(rest[b].to_3x3()), np.array((P['head'] @ rest['head'].inverted()).to_3x3()), low[b]).tolist()).to_quaternion()
                    if b in wind: a, k, late = wind[b]; q = Quaternion((0, 1, 0), -a * (.5 + .5 * math.sin(2 * math.pi * k * f / n - late))) @ q
                    L = arm.data.bones[b].length; aim = head + q @ Vector((0, L, 0)); pos, vel = state.get(b, (aim.copy(), Vector()))
                    vel = (vel + (aim - pos) * stiff) * (1 - damped * .5); pos = pos + vel; d = (pos - head).normalized(); a = (aim - head).normalized(); angle = a.angle(d, 0.); limit = math.radians(most)
                    if angle > limit: d = a.slerp(d, limit / angle); vel *= .5
                    new = a.rotation_difference(d) @ q; now[b] = Matrix.LocRotScale(head, new, None)
                    if solid and b in solid.feel:
                        m = np.array(now[b]); out_ = solid.free(b, m, body); moved = Matrix(out_.tolist())
                        if r == rounds - 1: depth.setdefault(b, []).append((solid.depth(b, m, body)[0], solid.depth(b, out_, body)[0]))
                        go = (moved.to_quaternion() @ Vector((0, 1, 0))) * L - d * L
                        if go.length > 1e-5: vel -= go.normalized() * min(0., vel.dot(go.normalized()))          # what ran into the body stops there, what runs along it goes on
                        now[b] = moved; new = moved.to_quaternion(); d = (new @ Vector((0, 1, 0))).normalized()
                    pos = head + d * L; state[b] = (pos, vel)
                    if r == rounds - 1: out.setdefault(b, []).append((f, M.to_quaternion().inverted() @ new))
    for b, line in out.items():
        bone = arm.pose.bones[b]; bone.rotation_mode = 'QUATERNION'; old = None
        for f, q in line:
            q = -q if old and old.dot(q) < 0 else q; old = q; bone.rotation_quaternion = q; bone.keyframe_insert('rotation_quaternion', frame=f)
    return sorted(out), {b: tuple(max(x[i] for x in v) for i in (0, 1)) for b, v in depth.items()}


def rough(arm, clip, scene):
    """What a viewer stumbles over, measured: feet that slide while they stand, joints that jump in one frame, a loop that doesn't close.
    Notes and no errors: a jump can be meant, a skater slides."""
    n = clip['frames']; names = [b.name for b in arm.pose.bones if not b.name.endswith(('IK', 'Pole'))]; at, turn = [], []; out = []
    for f in range(n + 1):
        scene.frame_set(f); bpy.context.view_layer.update(); at.append([arm.pose.bones[b].head[:] for b in names]); turn.append([arm.pose.bones[b].matrix_basis.to_quaternion() for b in names])
    at = np.array(at); rest = np.array([arm.data.bones[b].head_local for b in names])
    for b in ('leftToes', 'rightToes'):
        if b not in names: continue
        i = names.index(b); low = at[:, i, 2] < rest[i, 2] + .004; start = None
        for f in range(n + 2):
            if f <= n and low[f]: start = f if start is None else start; continue
            if start is not None:
                way = np.linalg.norm(at[start:f, i, :2] - at[start, i, :2], axis=1)
                if way.max() > .012: out.append(f'{b[:-4]}Foot slides {way.max() * 1000:.0f} mm while it stands, frames {start} to {f - 1}')
            start = None
    for i, b in enumerate(names):
        if b in EYES: continue
        a = np.degrees([2 * math.acos(min(1, abs(turn[f][i].dot(turn[f + 1][i])))) for f in range(n)])
        for f in range(1, n - 1):
            if a[f] > 20 and a[f] > 4 * max(a[f - 1], a[f + 1]): out.append(f'{b} jumps by {a[f]:.0f} degrees between frames {f} and {f + 1}')
    if clip.get('loop'):
        gap = np.linalg.norm(at[-1] - at[0], axis=1); v = np.linalg.norm((at[-1] - at[-2]) - (at[1] - at[0]), axis=1)
        if gap.max() > .005: out.append(f'the loop has a seam: {names[int(gap.argmax())]} ends {gap.max() * 1000:.0f} mm from where it starts')
        elif v.max() > .008: out.append(f'the loop has a kink: {names[int(v.argmax())]} changes its speed by {v.max() * 1000:.0f} mm per frame at the seam')
    return out


def impossible(arm, clip, scene):
    """Every joint in every frame, as it ends up with handles, lateness and swing: what no body does, in plain words, one line per joint."""
    J, bad = Joints(arm), {}
    for f in range(clip['frames'] + 1):
        scene.frame_set(f); bpy.context.view_layer.update()
        for b, what, a, lo, hi in J.wrong(clip.get('limits')): bad.setdefault((b, what), []).append((f, a, lo, hi))
    out = []
    for (b, what), line in bad.items():
        f, a, lo, hi = max(line, key=lambda x: max(x[2] - x[1], x[1] - x[3])); out.append(f'{b}: {what} is {a:.0f} degrees in frame {f}, a body does {lo} to {hi} ({len(line)} of {clip["frames"] + 1} frames)')
    return out
