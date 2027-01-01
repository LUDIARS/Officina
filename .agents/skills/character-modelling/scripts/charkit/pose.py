"""Test poses. Angles are in degrees from the resting pose, for each bone before its parents carry it along, and mean the same on every rig:
    fold: elbow, knee, wrist and the joints of the fingers, the way that joint folds (+): forearm to the front, shin to the back, fingers into the palm
    bend: forward (+) or back (-) for trunk, head, upper arm and thigh; toes up (+) for a foot
    lift: arms and legs away from the body (+) or to it (-)        forward: the upper arm level to the front
    side: towards the character's left (+) or right (-); for a hand towards its thumb (+)      turn: to the left (+)
    twist: around the limb's own axis, palm and inside of the elbow up and out (+)
Elbows, knees and fingers are hinges and take nothing but `fold` (a forearm also `twist`). Where a forearm points is decided above it: to fold
it upwards, twist the upper arm by 90 first. Older words still work: `curl` of a finger, `bend` of a forearm or (negative) of a shin.
Names: VRM 1.0 bones. `both` in front means left and right.

A hand that touches something is given by its place, since the same angles end elsewhere on every body:
    'hands': {'left': {'at': (left, back, up), 'fingers': (left, back, up), 'palm': (left, back, up)}, 'right': ...}
at: where the middle of the palm goes, counted from the hips bone in lengths of the arm (shoulder to wrist). fingers, palm: the ways they look.
apart: pairs of pieces that must not cut each other in this pose, for movement.py.
elbow: the way the elbow points, by itself out and back. Everything turns with the hips. The shoulder turns as needed, so the elbow stays a hinge."""
import math
from mathutils import Matrix, Quaternion, Vector
from .joints import FINGERS, facing, flat, hinges, inside, roll_of

FIST = {f'{f}{j}': {'fold': 70} for f in ('Index', 'Middle', 'Ring', 'Little') for j in ('Proximal', 'Intermediate', 'Distal')}
POSES = {
    'T pose': {'bones': {'bothUpperArm': {'lift': 'T'}}, 'yaw': 0},
    'arms up': {'bones': {'bothShoulder': {'lift': 12}, 'bothUpperArm': {'lift': 'up', 'twist': 45}}, 'yaw': 15, 'up': .08, 'zoom': 1.3},
    'arms down': {'bones': {'bothUpperArm': {'lift': 'down'}}, 'yaw': 20},
    'arms forward': {'bones': {'bothUpperArm': {'forward': 88}}, 'yaw': 50},
    'elbows': {'bones': {'bothUpperArm': {'forward': 40}, 'bothLowerArm': {'fold': 110}, **{'both' + k: v for k, v in FIST.items()}}, 'yaw': 30},
    'hands turned': {'bones': {'bothUpperArm': {'forward': 50}, 'bothLowerArm': {'twist': 45}, 'bothHand': {'twist': 35}}, 'yaw': 20},
    'sit': {'bones': {'bothUpperLeg': {'bend': 88}, 'bothLowerLeg': {'fold': 88}, 'bothUpperArm': {'lift': 'down'}}, 'yaw': 50},
    'step': {'bones': {'leftUpperLeg': {'bend': 42}, 'leftLowerLeg': {'fold': 28}, 'rightUpperLeg': {'bend': -24}, 'rightLowerLeg': {'fold': 34}, 'rightFoot': {'bend': 14}, 'leftUpperArm': {'lift': 'down', 'bend': -30}, 'rightUpperArm': {'lift': 'down', 'bend': 35}, 'spine': {'turn': -8}}, 'yaw': 55},
    'bow and look': {'bones': {'spine': {'bend': 28}, 'chest': {'bend': 18}, 'neck': {'bend': -14, 'turn': 20}, 'head': {'bend': -18, 'turn': 24, 'side': 8}, **{f'both{f}{j}': {'fold': 9} for f in FINGERS for j in ('Proximal', 'Intermediate')}}, 'yaw': 40,
                     'hands': {'left': {'at': (.05, -.58, -.26), 'fingers': (-.55, -.2, -.8), 'palm': (0, 1, -.28)}, 'right': {'at': (-.05, -.48, -.26), 'fingers': (.55, -.2, -.8), 'palm': (0, 1, -.28)}}},        # laid together in front of the thighs, the left one on top
}


WORDS = ('fold', 'bend', 'side', 'turn', 'twist', 'lift', 'forward', 'curl')
HINGES = {'LowerArm': ('fold', 'bend', 'twist'), 'LowerLeg': ('fold', 'bend'), 'Hand': ('fold', 'side', 'twist'), **{f: ('fold', 'curl') for f in (*FINGERS, 'Thumb')}}


def hinge(b):
    """Which of HINGES a bone is, or None. Only the names of VRM count, not every bone with "Ring" in it."""
    b = b.removeprefix('left').removeprefix('right').removeprefix('both'); return next((k for k in HINGES if b == k or b.startswith(k) and b[len(k):] in ('Metacarpal', 'Proximal', 'Intermediate', 'Distal')), None)


def refused(bones):
    """What a pose asks of a joint that no body can do, in plain words."""
    out = []
    for b, r in bones.items():
        kind = hinge(b)
        for w in r:
            if w not in WORDS: out.append(f'{b} has no "{w}", there are {", ".join(WORDS)}')
            elif kind and w not in HINGES[kind]:
                out.append(f'{b} can\'t "{w}", only {", ".join(x for x in HINGES[kind] if x not in ("bend", "curl"))}' + ({'LowerArm': ': where the forearm points is decided by "twist" of the upper arm', 'LowerLeg': ': where the shin points is decided by "twist" of the thigh'}.get(kind, '')))
    return out


def basis(along, to):
    """A turn that takes x to the first direction and y as near as it can to the second."""
    a = Vector(along).normalized(); b = flat(Vector(to), a); return Matrix((a, b, a.cross(b))).transposed()


def reach(q, side, want, direction, table):
    """Shoulder, elbow and wrist for a hand that has to be somewhere: adds their turns to q. Returns by how many metres the arm is too short."""
    U, L, H = (side + b for b in ('UpperArm', 'LowerArm', 'Hand')); s = -1 if side == 'right' else 1
    def stands(b):                                                            # turn and place of a joint, carried along by all above it
        up = table.parent[b]
        if not up: return q.get(b, Quaternion()), table.at[b]
        r, p = stands(up); return r @ q.get(b, Quaternion()), p + r @ (table.at[b] - table.at[up])
    for b in (U, L, H): q.pop(b, None)
    hips, h0 = stands('hips'); above, S = stands(U); knuckles = [table.at[b] for b in (side + f + 'Proximal' for f in FINGERS) if b in table.at]; way = sum(knuckles, Vector()) / len(knuckles) - table.at[H]
    a, b = (table.at[L] - table.at[U]).length, (table.at[H] - table.at[L]).length; arm = a + b; palm = inside(side, way.normalized(), knuckles[0], knuckles[-1])
    hand = (hips.to_matrix() @ basis(want['fingers'], want['palm']) @ basis(way, palm).transposed()).to_quaternion(); W = h0 + hips @ (Vector(want['at']) * arm) - hand @ way * .6
    far = (W - S).length; d = min(far, .998 * arm); u = (W - S).normalized(); out = flat(hips @ Vector(want.get('elbow', (s, .5, -.1))), u); c = (a * a + d * d - b * b) / (2 * a * d); E = S + (u * c + out * math.sqrt(max(0, 1 - c * c))) * a; W = S + u * d
    fore = (W - E).normalized(); up = (E - S).normalized(); du, p = table[L]; q[U] = above.inverted() @ (basis(up, fore if fore.cross(up).length > .02 else -out) @ basis(du, p).transposed()).to_quaternion()
    dl = direction(L).normalized(); R = above @ q[U]; q[L] = dl.rotation_difference(R.inverted() @ fore); rest = (R @ q[L]).inverted() @ hand; q[L] = q[L] @ Quaternion(dl, math.radians(roll_of(rest, dl) * .6)); q[H] = (R @ q[L]).inverted() @ hand
    return max(0., far - .998 * arm)


def rotations(pose, direction, table):
    """{bone: world rotation} for a pose. direction(bone) gives the resting direction of a bone as a vector, table is that of joints.hinges."""
    out = {}
    for name, r in pose['bones'].items():
        for side in ('left', 'right') if name.startswith('both') else (None,):
            b = name.replace('both', side, 1) if side else name; s = -1 if b.startswith('right') else 1; d = Vector(direction(b)).normalized(); q = Quaternion()
            X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)); kind = hinge(b); axis = table[b][0].cross(table[b][1]) if b in table else X
            if r.get('twist'):
                q = Quaternion(d, math.radians(-r['twist'] * s)) @ q
            lift = r.get('lift', 0)
            if isinstance(lift, str):                                         # absolute aims: T = level, down = at the side, up = nearly vertical
                lift = {'T': 0, 'down': -78, 'up': 62}[lift] - math.degrees(math.atan2(d.z, abs(d.x)))
            if lift:
                q = Quaternion(Y, math.radians(-lift * s)) @ q
            if r.get('forward'):                                              # swing level to the front
                a = math.radians(r['forward']); q = d.rotation_difference(Vector((s * math.cos(a), -math.sin(a), 0))) @ q
            if kind:
                fold = r.get('fold', 0) + r.get('curl', 0) + r.get('bend', 0) * (-1 if kind == 'LowerLeg' else 1)
                if fold: q = Quaternion(axis, math.radians(fold)) @ q
                if r.get('side'): q = Quaternion(table[b][1], math.radians(r['side'] * s)) @ q
                out[b] = q; continue
            if r.get('bend'):                                                 # limbs swing from where they are to the front, whatever way they point; the trunk tips over
                limb = b.endswith(('UpperArm', 'UpperLeg')); k = (q @ d).cross(Vector((0, -1, 0))) if limb else -X if b.endswith(('Foot', 'Toes')) else X
                q = Quaternion(k.normalized(), math.radians(r['bend'])) @ q
            if r.get('side'):
                q = Quaternion(Y, math.radians(r['side'])) @ q
            if r.get('turn'):
                q = Quaternion(Z, math.radians(r['turn'])) @ q
            out[b] = q
    for side, want in pose.get('hands', {}).items():
        short = reach(out, side, want, direction, table)
        if short > .004: raise SystemExit(f'ERROR the {side} hand can\'t get there, the arm is {short * 1000:.0f} mm too short')
    return out


class Table(dict):
    """The hinges of a skeleton at rest, with the places of its joints and what they hang on."""


def table(arm):
    turn, way = facing(arm); B = arm.data.bones; at = {b.name: turn @ b.head_local for b in B}; t = Table(hinges(set(at), at.get, way)); t.at, t.parent = at, {b.name: b.parent and b.parent.name for b in B}; return t


def poses_for(want, poses=None):
    """The test poses for one character: what `poses` in its character.json says about a pose replaces that part, new names are added."""
    out = {n: dict(p) for n, p in (POSES if poses is None else poses).items()}
    for n, p in want.get('poses', {}).items(): out[n] = {'bones': {}, **out.get(n, {}), **p}
    return out


def apply(arm, pose, follow=None):
    """Each rotation is given for the resting pose of the bone and carried along by its parents.

    follow: {bone: [leader, share, 'forward' | 'back' | 'both']} for bones that a game moves by rule or physics, such as the front of a skirt
    that is pushed up by the thigh. Without it such bones would stay still here and the picture would be worse than the game. Several rules
    for one bone: [[leader, share, way], ...], the first that fits counts."""
    turn, direction = facing(arm)
    q = rotations(pose, direction, table(arm))
    posed = set(q)
    for b, rules in (follow or {}).items():
        for leader, amount, way in rules if isinstance(rules[0], list) else [rules]:
            if leader in posed and b not in posed:
                forward = (q[leader] @ Vector((0, 0, -1))).y < 0
                if way == 'both' or (way == 'forward') == forward:
                    q[b] = Quaternion().slerp(q[leader], amount); break
    for b, r in q.items():
        r = turn.inverted() @ r @ turn
        rest = arm.data.bones[b].matrix_local.to_quaternion(); p = arm.pose.bones[b]; p.rotation_mode = 'QUATERNION'; p.rotation_quaternion = rest.inverted() @ r @ rest


def prepare(arm, want, poses=None):
    """Gives the bones the names used here, if the file has others, and refuses early and in words what would fail later."""
    for ours, theirs in want.get('bone_names', {}).items():
        if theirs in arm.data.bones:
            arm.data.bones[theirs].name = ours                                # takes the vertex groups along
    have = {b.name for b in arm.data.bones}; need = {n.replace('both', s, 1) for p in POSES.values() for n in p['bones'] for s in ('left', 'right') if not any(n.endswith(f) for f in FIST)}
    lost = sorted(need - have); bad = [f'{n}: {x}' for n, p in (poses or {}).items() for x in refused(p['bones'])]
    if bad: raise SystemExit('\n'.join('ERROR ' + x for x in bad))
    if lost:
        raise SystemExit(f'Bones not found: {", ".join(lost)}. If they have other names, give them in "bone_names" of character.json.')
    lost = [b for k in ('touch', 'hang') for b in want.get(k, []) if b not in have]; free = [b for b in want.get('hang', {}) if b not in want.get('touch', [])]
    if lost or free: raise SystemExit(f'"touch" and "hang": ' + (f'no bone called {lost[0]}' if lost else f'{free[0]} hangs and has to be in "touch" too'))
    for b, rules in want.get('follow', {}).items():
        rules = rules if isinstance(rules[0], list) else [rules]; lost = [x for x in [b, *(r[0] for r in rules)] if x not in have]
        if lost or any(not 0 <= r[1] <= 1 or r[2] not in ('forward', 'back', 'both') for r in rules):
            raise SystemExit(f'"follow" for {b} can\'t be used: ' + (f'no bone called {lost[0]}' if lost else 'it needs [leader, share from 0 to 1, "forward", "back" or "both"]'))


def clear(arm):
    for p in arm.pose.bones:
        p.rotation_mode = 'QUATERNION'; p.rotation_quaternion = (1, 0, 0, 0)
