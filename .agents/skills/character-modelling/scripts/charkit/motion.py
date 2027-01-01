"""Motion from key poses: first the poses alone, then the way between them, last what follows by itself.

A clip is a dictionary:
    name, fps, frames, loop: with loop the last frame is the first one again and is left out of a player's cycle
    keys: [(frame, pose, way)]. pose: {'bones': {...} in the language of pose.py, 'hips': (left, back, up) in metres, 'leftFoot': (left, back, up, toe, out)
          for feet that stand or step on their own, in metres and degrees (toes up, toes outward) from the resting place, 'knees': degrees both knees point outward (negative: inward), 'expressions': {name: 0..1}}.
          What a pose leaves out rests. way: how the motion leaves this pose, one of WAYS
    late: {bone: frames}: this bone reaches its poses later than the rest. Head after chest, hand after forearm, or everything stops at once
    follow: the rules of character.json for cloth that is pushed by a leg
    swing: {first bone of a chain: (stiff, damped, most degrees)} for hair, scarf, hem: no simulation of cloth, one light weight per bone that
           lags behind and swings out. stiff .05 very slow to .6 tight, damped .25 long swinging to .6 nearly none
    hang: {first bone of a chain: 0..1, or (0..1, seconds)}: weight. 0 goes along with the head for good, 1 ends hanging as at rest. It comes late: when the
          head tips the hair first flies along and then sinks within about the seconds given (default SINKS), later towards the tip
    touch: True, or [first bones] for some chains: what swings is laid around the body and, where it still sticks in visibly, turned out a little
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
        out += [f'key {f}: a pose has no "{w}"' for w in p if w not in ('bones', 'hips', 'leftFoot', 'rightFoot', 'knees', 'expressions', 'hands')]
        for b, r in p.get('bones', {}).items(): out += [f'key {f}: no bone "{x}"' for x in both(b) if x not in bones] + [f'key {f}: {x}' for x in refused({b: r})]
        out += [f'key {f}: no expression "{e}"' for e in p.get('expressions', {}) if e not in faces]
    for part in ('late', 'swing', 'follow', 'hang', 'breeze'): out += [f'{part}: no bone "{b}"' for b in clip.get(part, {}) if b not in bones]
    for part in ('hang', 'breeze'): out += [f'{part}: {b} has to be in swing too' for b in clip.get(part, {}) if b not in clip.get('swing', {})]
    if isinstance(clip.get('touch'), (list, tuple)): out += [f'touch: {b} has to be in swing too' for b in clip['touch'] if b not in clip.get('swing', {})]
    out += [f'hang: {b} needs a number from 0 to 1' for b, k in weight(clip)[0].items() if not 0 <= k <= 1] + [f'breeze: {b} needs whole waves, or the loop has a seam' for b, (_, n) in clip.get('breeze', {}).items() if clip.get('loop') and n != int(n)]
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
                x, y, z, toe, out = (*p.get(foot, (0, 0, 0, 0)), 0, 0)[:5]; side = 1 if foot == 'left' + 'Foot' else -1; k.rotation_mode = 'QUATERNION'; k.location = rest[foot].inverted() @ Vector((x, y, z)); k.rotation_quaternion = rest[foot].inverted() @ Quaternion((0, 0, 1), math.radians(out * side)) @ Quaternion((1, 0, 0), math.radians(-toe)) @ rest[foot]
                pole = arm.pose.bones[foot + 'Pole']; pole.location = rest_of(arm, pole).inverted() @ Vector((x + .5 * p.get('hips', (0, 0, 0))[0] + side * .33 * math.tan(math.radians(p.get('knees', 0))), .5 * (y + p.get('hips', (0, 0, 0))[1]), 0)); k.keyframe_insert('location', frame=f); k.keyframe_insert('rotation_quaternion', frame=f); pole.keyframe_insert('location', frame=f)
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


SINKS = 1.1                                                                   # seconds in which two thirds of a tip of the head have sunk out of the hair
AIR = .3                                                                      # share of a walk or a run that is felt as wind; with all of it hair stands out behind a stroll
FLIES = .55                                                                   # most it is carried along, radians: hair of a head that bows by 60 degrees doesn't stand out by 60
VISIBLE, LITTLE, AFTER = .008, math.radians(32), 2.                          # metres in the body that are left alone, most a bone is turned for it, frames over which that is evened out


def swing(arm, clip, scene, meshes=()):
    """Bakes what follows by itself: a key in every frame for hair, scarf and hem. Two rounds ahead, so that a loop closes.
    Three layers. Where each bone would rest in that pose, by its weight and around the body (`resting`), and how far the last movement of the head still
    carries it away from there (`flying`). Then a light weight on a spring runs after that and knows nothing of the body: a hit must not take its speed,
    or hair hangs like a wet cloth. Last, what sticks visibly in the body is turned out by a few degrees (`clear_of`). Returns the bones and, with `touch`, how deep they were in the body before and after that, in metres: (bones, {bone: (before, after)})."""
    S = chains(arm, clip); n = clip['frames']; loop = clip.get('loop'); state, out, depth, runs = {}, {}, {}, []; rest = {b.name: b.matrix_local for b in arm.data.bones}; how = clip.get('touch')
    solid = touch.measure(arm, meshes, list(how) if isinstance(how, (list, tuple)) else list(clip.get('swing', {}))) if how else None; poses = []
    for f in range(n + 1):
        scene.frame_set(f); poses.append({b.name: b.matrix.copy() for b in arm.pose.bones})
    still = resting(arm, clip, S, poses, solid); fly = flying(arm, clip, S, poses)
    def under(now, P, b): up = arm.data.bones[b].parent.name; return (now.get(up) or P[up]) @ rest[up].inverted() @ rest[b]
    beside = {b: [] for line, _ in S for b in line}; held = [line for line, _ in S if line[0] in clip.get('hang', {})]
    for a in held:
        for c in held:
            if a is not c and len(a) == len(c) and (rest[a[0]].translation - rest[c[0]].translation).length < touch.BY: [beside[x].append(y) for x, y in zip(a, c)]
    for r in range(3 if loop else 1):
        last = r == (2 if loop else 0)
        for f in range(n + 1 if last else n):
            P, now, went = poses[f], {}, {}; along = (P['hips'].to_translation() - poses[f - 1]['hips'].to_translation()) * (1 - AIR) if f and 'hips' in P else Vector()
            for line, (stiff, damped, most) in S:
                for b in line:
                    head = under(now, P, b).to_translation(); q = fly[f][b] @ still[f][b] if line[0] in clip.get('hang', {}) else led(arm, rest, P, clip, b, f) @ under(now, P, b).to_quaternion(); L = arm.data.bones[b].length
                    aim = head + q @ Vector((0, L, 0)); pos, vel = state.get(b, (aim.copy(), Vector()))
                    vel = along + (vel - along + (aim - pos) * stiff) * (1 - damped * .5); pos = pos + vel; d = (pos - head).normalized(); a = (aim - head).normalized(); angle = a.angle(d, 0.); limit = math.radians(most)
                    if angle > limit: d = a.slerp(d, limit / angle); vel *= .5
                    pos = head + d * L; state[b] = (pos, vel); went[b] = (aim, pos, a.rotation_difference(d)); now[b] = Matrix.LocRotScale(head, a.rotation_difference(d) @ q, None)
            if last: runs.append(facing_back(now, went, beside))
    if solid: runs, depth = clear_of(arm, clip, S, poses, runs, solid, rest, under)
    for f, now in enumerate(runs):
        for b in now: out.setdefault(b, []).append((f, under(now, poses[f], b).to_quaternion().inverted() @ now[b].to_quaternion()))
    for b, line in out.items():
        bone = arm.pose.bones[b]; bone.rotation_mode = 'QUATERNION'; old = None
        for f, q in line:
            q = -q if old and old.dot(q) < 0 else q; old = q; bone.rotation_quaternion = q; bone.keyframe_insert('rotation_quaternion', frame=f)
    return sorted(out), depth


def facing_back(now, went, beside):
    """A lock turns with the row of hair it belongs to. When the head turns quickly, the tips stay behind and the whole row still stands across the old
    direction, while the bones already face the new one: every strand would stand edgewise in the row and be pressed through itself, inside out.
    So each bone is turned about its own line until its neighbours are again where they are at rest, seen from it."""
    for b, others in beside.items():
        if b not in went: continue
        aim, pos, lean = went[b]; d = (pos - now[b].to_translation()).normalized(); x = y = 0.
        for o in others:
            was, has = (v - d * v.dot(d) for v in (lean @ (went[o][0] - aim), went[o][1] - pos))
            if was.length > .01 and has.length > .01: y += was.normalized().cross(has.normalized()).dot(d); x += was.normalized().dot(has.normalized())
        if x or y: q = Quaternion(d, math.atan2(y, x)); now[b] = Matrix.LocRotScale(now[b].to_translation(), q @ now[b].to_quaternion(), None)
    return now


def evened(line, loop, width):
    """Turns over time (quaternions), each mixed with its neighbours."""
    n = len(line) - 1; out = []
    for f in range(n + 1):
        s = Quaternion((0, 0, 0, 0))
        for k in range(-int(2 * width), int(2 * width) + 1):
            q = line[(f + k) % n if loop else min(n, max(0, f + k))]; s += q * (math.exp(-k * k / (2 * width * width)) * (1 if q.dot(line[f]) >= 0 else -1))
        out.append(s.normalized())
    return out


def clear_of(arm, clip, S, poses, runs, solid, rest, under):
    """The second layer: each bone keeps the direction its swing gave it and is turned on by LITTLE at most where it lies deeper than VISIBLE.
    The swing never hears of it, so it isn't damped; the turns are evened out over time, so nothing twitches."""
    n = clip['frames']; lines = [line for line, _ in S if line[0] in solid.swinging]; more = {b: [] for line in lines for b in line}; depth = {}
    def lay(f, now, line, b, q): return Matrix.LocRotScale(under(now, poses[f], b).to_translation(), q, None)
    for f in range(n + 1):
        now = dict(runs[f]); body = {b: np.array(poses[f][b]) for b in solid.tubes}
        for line in lines:
            for b in line:
                q = runs[f][b].to_quaternion(); m = lay(f, now, line, b, q); now[b] = Matrix(solid.free(b, np.array(m), body, VISIBLE, LITTLE).tolist()) if b in solid.feel else m; more[b].append(now[b].to_quaternion() @ q.inverted())
    more = {b: evened(v, clip.get('loop'), AFTER) for b, v in more.items()}; out = []
    for f in range(n + 1):
        now = dict(runs[f]); body = {b: np.array(poses[f][b]) for b in solid.tubes}
        for line in lines:
            for b in line:
                now[b] = lay(f, now, line, b, more[b][f] @ runs[f][b].to_quaternion())
                if b in solid.feel: depth.setdefault(b, []).append((solid.depth(b, np.array(runs[f][b]), body)[0], solid.depth(b, np.array(now[b]), body)[0]))
        out.append(now)
    return out, {b: tuple(max(x[i] for x in v) for i in (0, 1)) for b, v in depth.items()}


def led(arm, rest, P, clip, b, f):
    """What a leg gives to a hem, and the breeze."""
    rules = clip.get('follow', {}); q = Quaternion()
    for leader, share, way in ([rules[b]] if b in rules and not isinstance(rules[b][0], (list, tuple)) else rules.get(b, [])):
        lp = arm.data.bones[leader].parent.name; base = (P[lp] @ rest[lp].inverted() @ rest[leader]).to_quaternion(); world = P[leader].to_quaternion() @ base.inverted()
        if way == 'both' or (way == 'forward') == ((world @ Vector((0, 0, -1))).y < 0): q = Quaternion().slerp(world, share); break
    for i, (first, (a, k)) in enumerate(clip.get('breeze', {}).items()):
        line = [first]
        while len(arm.data.bones[line[-1]].children): line.append(arm.data.bones[line[-1]].children[0].name)
        if b in line: j, m = line.index(b), len(line); q = Quaternion((0, 1, 0), -math.radians(a) * (j + 1) / (m * (m + 1) / 2) * (.5 + .5 * math.sin(2 * math.pi * k * f / clip['frames'] - .7 * j - .25 * i))) @ q
    return q


def weight(clip):
    """{first bone: share}, {first bone: seconds}"""
    both = {b: tuple(v) if isinstance(v, (list, tuple)) else (v, SINKS) for b, v in clip.get('hang', {}).items()}; return {b: v[0] for b, v in both.items()}, {b: v[1] for b, v in both.items()}


def flying(arm, clip, S, poses):
    """For every frame {bone: turn in the world} by which a chain with weight is still carried along. A tip of the head goes into the hair at once and
    sinks out of it again, slower towards the tip. Turning the head without tipping it moves the root, and the spring does the rest."""
    n = clip['frames']; share, slow = weight(clip); low = touch.shares(arm, share); rest = arm.data.bones['head'].matrix_local.inverted() if 'head' in arm.data.bones else None; tips = []
    for P in poses:
        R = np.array((P['head'] @ rest).to_3x3()) if rest else np.eye(3); q = Matrix((R @ touch.turn((0, 0, 1), touch.yaw(R)).T).tolist()).to_quaternion(); q = -q if q.w < 0 else q; a = 2 * math.acos(min(1., q.w)); v = Vector((q.x, q.y, q.z)); tips.append(v.normalized() * a if v.length > 1e-9 else Vector())
    out = [{} for _ in range(n + 1)]
    for line, _ in S:
        if line[0] not in share: continue
        for j, b in enumerate(line):
            keep = math.exp(-1 / (clip['fps'] * slow[line[0]] * (.7 + .3 * j))); e = Vector()
            for f in ([*range(n)] if clip.get('loop') else []) + [*range(n + 1)]:
                e = (e + tips[f] - (tips[f - 1] if f else tips[n - 1] if clip.get('loop') else tips[0])) * keep; v = e * (FLIES * math.tanh(e.length / FLIES) / max(e.length, 1e-9) * low[b]); out[f][b] = Quaternion(v.normalized(), v.length) if v.length > 1e-9 else Quaternion()
    return out


def resting(arm, clip, S, poses, solid):
    """For every frame, how the chains with `hang` would lie if nothing moved: {bone: turn in the world}. Pulled down by their weight and, with
    `touch`, laid around the body (touch.drape). Evened out, so that a chain that changes sides glides."""
    n = clip['frames']; S = [line for line, _ in S if line[0] in clip.get('hang', {})]; low = touch.shares(arm, weight(clip)[0]); rest = {b.name: b.matrix_local for b in arm.data.bones}; was, rows = {}, []
    if not S: return [{}] * (n + 1)
    for f in ([*range(max(0, n - 12), n)] if clip.get('loop') else []) + [*range(n + 1)]:
        P = poses[f]; M = {b: np.array(m) for b, m in P.items()}; root = np.array((P['head'] @ rest['head'].inverted()).to_3x3()) if 'head' in P else np.eye(3); done = []
        def place(b):
            up = arm.data.bones[b].parent.name; m = Matrix(M[up].tolist()) @ rest[up].inverted() @ rest[b]; q = led(arm, rest, P, clip, b, f) @ m.to_quaternion()
            return np.array(Matrix.LocRotScale(m.to_translation(), Matrix(touch.hanging(np.array(q.to_matrix()), np.array(rest[b].to_3x3()), root, low[b]).tolist()).to_quaternion(), None))
        for line in S:
            for b in line: M[b] = place(b)
            if not solid or line[0] not in solid.swinging: continue
            at = solid.rest[line[0]][:3, 3]; was[line[0]] = touch.drape(solid, line, M, place, [q for p, q in done if np.linalg.norm(p - at) < touch.BY], was.get(line[0])); done.append((at, was[line[0]]))
        rows.append({b: Matrix(M[b].tolist()).to_quaternion() for line in S for b in line})
    rows = rows[-(n + 1):]; even = {b: evened([r[b] for r in rows], clip.get('loop'), 1.7) for b in rows[0]}; return [{b: v[f] for b, v in even.items()} for f in range(n + 1)]


def rough(arm, clip, scene):
    """What a viewer stumbles over, measured: feet that slide while they stand, joints that jump in one frame, a loop that doesn't close.
    Notes and no errors: a jump can be meant, a skater slides."""
    n = clip['frames']; names = [b.name for b in arm.pose.bones if not b.name.endswith(('IK', 'Pole'))]; at, turn = [], []; out = []
    for f in range(n + 1):
        scene.frame_set(f); bpy.context.view_layer.update(); at.append([arm.pose.bones[b].head[:] for b in names]); turn.append([arm.pose.bones[b].matrix_basis.to_quaternion() for b in names])
    at = np.array(at); rest = np.array([arm.data.bones[b].head_local for b in names]); still = at - np.arange(n + 1)[:, None, None] * np.array([0, clip.get('ground', 0.), 0])          # on the spot the ground runs back
    for b in ('leftToes', 'rightToes'):
        if b not in names: continue
        i = names.index(b); low = (at[:, i, 2] < rest[i, 2] + .004) & (np.abs(np.gradient(at[:, i, 2])) < .002); start = None
        for f in range(n + 2):
            if f <= n and low[f]: start = f if start is None else start; continue
            if start is not None:
                way = np.linalg.norm(still[start:f, i, :2] - still[start, i, :2], axis=1)
                if way.max() > .012: out.append(f'{b[:-4]}Foot slides {way.max() * 1000:.0f} mm while it stands, frames {start} to {f - 1}')
            start = None
        v = np.diff(still[:, i, :2], axis=0); v = np.linalg.norm(v, axis=1); aside = np.abs(np.diff(still[:, i, 0]))          # a foot slows down before it lands. One that is still quick, and sideways, is thrown onto its place
        for f in range(1, n - 1):
            if v[f + 1] < .25 * v[f] and aside[f] > .012 and aside[f] > .9 * aside[f - 1]: out.append(f'{b[:-4]}Foot jumps {aside[f] * 1000:.0f} mm sideways as it lands, frames {f} and {f + 1}')
    for i, b in enumerate(names):
        if b in EYES: continue
        a = np.degrees([2 * math.acos(min(1, abs(turn[f][i].dot(turn[f + 1][i])))) for f in range(n)])
        for f in range(1, n - 1):
            if a[f] > 20 and a[f] > 4 * max(a[f - 1], a[f + 1]): out.append(f'{b} jumps by {a[f]:.0f} degrees between frames {f} and {f + 1}')
    if clip.get('loop'):
        gap = np.linalg.norm(at[-1] - at[0], axis=1); v = np.linalg.norm((at[-1] - at[-2]) - (at[1] - at[0]), axis=1); v = np.where(v > 1.3 * np.linalg.norm(np.diff(at, 2, axis=0), axis=2).max(0), v, 0)          # a leg in mid stride changes its speed as much elsewhere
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
