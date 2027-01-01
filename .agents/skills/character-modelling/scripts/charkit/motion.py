"""Motion from key poses: first the poses alone, then the way between them, last what follows by itself.

A clip is a dictionary:
    name, fps, frames, loop: with loop the last frame is the first one again and is left out of a player's cycle
    keys: [(frame, pose, way)]. pose: {'bones': {...} in the language of pose.py, 'hips': (left, back, up) in metres, 'leftFoot': (left, back, up, toe)
          for feet that stand or step on their own, in metres and degrees from the resting place, 'expressions': {name: 0..1}}.
          What a pose leaves out rests. way: how the motion leaves this pose, one of WAYS
    late: {bone: frames}: this bone reaches its poses later than the rest. Head after chest, hand after forearm, or everything stops at once
    follow: the rules of character.json for cloth that is pushed by a leg
    swing: {first bone of a chain: (stiff, damped, most degrees)} for hair, scarf, hem: no simulation of cloth, one light weight per bone that
           lags behind and swings out. stiff .05 very slow to .6 tight, damped .25 long swinging to .6 nearly none"""
import math
import bpy
from mathutils import Matrix, Quaternion, Vector
from .joints import Joints
from .pose import facing, refused, rotations, table

WAYS = dict(hold=('CONSTANT', 'AUTO'), even=('LINEAR', 'AUTO'), soft=('SINE', 'EASE_IN_OUT'), slow=('CUBIC', 'EASE_IN_OUT'), burst=('CUBIC', 'EASE_OUT'), gather=('QUAD', 'EASE_IN'), over=('BACK', 'EASE_OUT'))
FEET = ('leftFoot', 'rightFoot')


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
    for part in ('late', 'swing', 'follow'): out += [f'{part}: no bone "{b}"' for b in clip.get(part, {}) if b not in bones]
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
    for c in _curves(arm, meshes):
        for k in c.keyframe_points:
            k.interpolation, k.easing = WAYS['hold' if blocking else marks.get((c.data_path, round(k.co[0])), 'soft')]
    return [f for f, *_ in poses]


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


def swing(arm, clip, scene):
    """Bakes what follows by itself: a key in every frame for hair, scarf and hem. Two rounds ahead, so that a loop closes."""
    S = chains(arm, clip); n = clip['frames']; pushed = clip.get('follow', {}); state, out = {}, {}; rounds = 3 if clip.get('loop') else 1; rest = {b.name: b.matrix_local for b in arm.data.bones}
    poses = []
    for f in range(n + 1):
        scene.frame_set(f); poses.append({b.name: b.matrix.copy() for b in arm.pose.bones})
    for r in range(rounds):
        for f in range(n if clip.get('loop') and r < rounds - 1 else n + 1):
            P = poses[f]; now = {}
            for line, (stiff, damped, most) in S:
                parent = arm.data.bones[line[0]].parent.name
                for b in line:
                    up = now.get(arm.data.bones[b].parent.name) or P[arm.data.bones[b].parent.name]; M = up @ rest[arm.data.bones[b].parent.name].inverted() @ rest[b]; push = Quaternion()
                    for leader, share, way in ([pushed[b]] if b in pushed and not isinstance(pushed[b][0], list) else pushed.get(b, [])):
                        lp = arm.data.bones[leader].parent.name; base = P[lp] @ rest[lp].inverted() @ rest[leader]; q = base.to_quaternion().inverted() @ P[leader].to_quaternion(); world = (base.to_quaternion() @ q @ base.to_quaternion().inverted()); ahead = (world @ Vector((0, 0, -1))).y < 0
                        if way == 'both' or (way == 'forward') == ahead: push = Quaternion().slerp(world, share); break
                    head = M.to_translation(); q = push @ M.to_quaternion(); L = arm.data.bones[b].length; aim = head + q @ Vector((0, L, 0)); pos, vel = state.get(b, (aim.copy(), Vector()))
                    vel = (vel + (aim - pos) * stiff) * (1 - damped * .5); pos = pos + vel; d = (pos - head).normalized(); a = (aim - head).normalized(); angle = a.angle(d, 0.); limit = math.radians(most)
                    if angle > limit: d = a.slerp(d, limit / angle); vel *= .5
                    pos = head + d * L; state[b] = (pos, vel); new = a.rotation_difference(d) @ q; now[b] = Matrix.LocRotScale(head, new, None)
                    if r == rounds - 1: out.setdefault(b, []).append((f, M.to_quaternion().inverted() @ new))
    for b, line in out.items():
        bone = arm.pose.bones[b]; bone.rotation_mode = 'QUATERNION'; old = None
        for f, q in line:
            q = -q if old and old.dot(q) < 0 else q; old = q; bone.rotation_quaternion = q; bone.keyframe_insert('rotation_quaternion', frame=f)
    return sorted(out)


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
