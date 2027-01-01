"""Test poses. Angles are in degrees from the resting pose, for each bone before its parents carry it along, and mean the same on every rig:
    fold: elbow, knee, wrist and the joints of the fingers, the way that joint folds (+): forearm to the front, shin to the back, fingers into the palm
    bend: forward (+) or back (-) for trunk, head, upper arm and thigh; toes up (+) for a foot
    lift: arms and legs away from the body (+) or to it (-)        forward: the upper arm level to the front
    side: towards the character's left (+) or right (-); for a hand towards its thumb (+)      turn: to the left (+)
    twist: around the limb's own axis, palm and inside of the elbow up and out (+)
Elbows, knees and fingers are hinges and take nothing but `fold` (a forearm also `twist`). Where a forearm points is decided above it: to fold
it upwards, twist the upper arm by 90 first. Older words still work: `curl` of a finger, `bend` of a forearm or (negative) of a shin.
Names: VRM 1.0 bones. `both` in front means left and right."""
import math
from mathutils import Quaternion, Vector
from .joints import FINGERS, facing, hinges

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
    'bow and look': {'bones': {'spine': {'bend': 28}, 'chest': {'bend': 18}, 'neck': {'bend': -14, 'turn': 20}, 'head': {'bend': -18, 'turn': 24, 'side': 8}, 'bothUpperArm': {'lift': 'down', 'bend': 40}}, 'yaw': 40},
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
    return out


def table(arm):
    """The hinges of a skeleton at rest."""
    turn, way = facing(arm); return hinges({b.name for b in arm.data.bones}, lambda b: turn @ arm.data.bones[b].head_local, way)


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
    for b, rules in want.get('follow', {}).items():
        rules = rules if isinstance(rules[0], list) else [rules]; lost = [x for x in [b, *(r[0] for r in rules)] if x not in have]
        if lost or any(not 0 <= r[1] <= 1 or r[2] not in ('forward', 'back', 'both') for r in rules):
            raise SystemExit(f'"follow" for {b} can\'t be used: ' + (f'no bone called {lost[0]}' if lost else 'it needs [leader, share from 0 to 1, "forward", "back" or "both"]'))


def clear(arm):
    for p in arm.pose.bones:
        p.rotation_mode = 'QUATERNION'; p.rotation_quaternion = (1, 0, 0, 0)
