"""Test poses. Angles are in degrees around the character's own axes, so they mean the same on every rig:
    bend: forward (+) or back (-), around the left-right axis      side: towards the character's left (+) or right (-)      turn: to the left (+)
    twist: around the limb's own axis, palm forwards (+)
    lift: arms and legs away from the body (+) or to it (-)        For limbs "bend" swings the limb forward; a knee bends with a negative value.
Names: VRM 1.0 bones. `both` in front means left and right."""
import math
from mathutils import Quaternion, Vector

FIST = {f'{f}{j}': {'curl': 70} for f in ('Index', 'Middle', 'Ring', 'Little') for j in ('Proximal', 'Intermediate', 'Distal')}
POSES = {
    'T pose': {'bones': {'bothUpperArm': {'lift': 'T'}}, 'yaw': 0},
    'arms up': {'bones': {'bothShoulder': {'lift': 12}, 'bothUpperArm': {'lift': 'up'}}, 'yaw': 15, 'up': .08, 'zoom': 1.3},
    'arms down': {'bones': {'bothUpperArm': {'lift': 'down'}}, 'yaw': 20},
    'arms forward': {'bones': {'bothUpperArm': {'forward': 88}}, 'yaw': 50},
    'elbows': {'bones': {'bothUpperArm': {'forward': 40}, 'bothLowerArm': {'bend': 110}, **{'both' + k: v for k, v in FIST.items()}}, 'yaw': 30},
    'hands turned': {'bones': {'bothUpperArm': {'forward': 50}, 'bothHand': {'twist': 80}}, 'yaw': 20},
    'sit': {'bones': {'bothUpperLeg': {'bend': 88}, 'bothLowerLeg': {'bend': -88}, 'bothUpperArm': {'lift': 'down'}}, 'yaw': 50},
    'step': {'bones': {'leftUpperLeg': {'bend': 42}, 'leftLowerLeg': {'bend': -28}, 'rightUpperLeg': {'bend': -24}, 'rightLowerLeg': {'bend': -34}, 'rightFoot': {'bend': -18}, 'leftUpperArm': {'lift': 'down', 'bend': -30}, 'rightUpperArm': {'lift': 'down', 'bend': 35}, 'spine': {'turn': -8}}, 'yaw': 55},
    'bow and look': {'bones': {'spine': {'bend': 28}, 'chest': {'bend': 18}, 'neck': {'bend': -14, 'turn': 20}, 'head': {'bend': -18, 'turn': 24, 'side': 8}, 'bothUpperArm': {'lift': 'down'}}, 'yaw': 40},
}


def rotations(pose, direction):
    """{bone: world rotation} for a pose. direction(bone) gives the resting direction of a bone as a vector."""
    out = {}
    for name, r in pose['bones'].items():
        for side in ('left', 'right') if name.startswith('both') else (None,):
            b = name.replace('both', side, 1) if side else name; s = -1 if b.startswith('right') else 1; d = Vector(direction(b)).normalized(); q = Quaternion()
            X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
            if r.get('twist'):
                q = Quaternion(d, math.radians(-r['twist'] * s)) @ q
            lift = r.get('lift', 0)
            if isinstance(lift, str):                                         # absolute aims: T = level, down = at the side, up = nearly vertical
                lift = {'T': 0, 'down': -78, 'up': 62}[lift] - math.degrees(math.atan2(d.z, abs(d.x)))
            if lift:
                q = Quaternion(Y, math.radians(-lift * s)) @ q
            if r.get('forward'):                                              # swing level to the front
                a = math.radians(r['forward']); q = d.rotation_difference(Vector((s * math.cos(a), -math.sin(a), 0))) @ q
            if r.get('curl'):                                                 # fingers: around the axis across the palm
                q = Quaternion(Z.cross(d).normalized(), math.radians(r['curl'])) @ q
            if r.get('bend'):
                elbow = b.endswith('LowerArm'); axis = d.cross(Vector((0, -1, 0))).normalized() if elbow else X
                q = Quaternion(axis, math.radians(r['bend'] * (-1 if (q @ d).z < -.6 and not elbow else 1))) @ q
            if r.get('side'):
                q = Quaternion(Y, math.radians(r['side'])) @ q
            if r.get('turn'):
                q = Quaternion(Z, math.radians(r['turn'])) @ q
            out[b] = q
    return out


def facing(arm):
    """How the object is turned, and a function for the resting direction of a bone in the world."""
    turn = arm.matrix_world.to_quaternion()                                   # other programs leave the skeleton lying on its back and turn the object
    def direction(b):                                                         # importers guess the ends of bones, so go by the next joint
        b = arm.data.bones[b]; c = [x for x in b.children if not x.name.startswith(('leftThumb', 'rightThumb'))]
        return turn @ ((sum((x.head_local for x in c), Vector()) / len(c) if c else b.tail_local) - b.head_local)
    return turn, direction


def apply(arm, pose, follow=None):
    """Each rotation is given for the resting pose of the bone and carried along by its parents.

    follow: {bone: [leader, share, 'forward' | 'back' | 'both']} for bones that a game moves by rule or physics, such as the front of a skirt
    that is pushed up by the thigh. Without it such bones would stay still here and the picture would be worse than the game. Several rules
    for one bone: [[leader, share, way], ...], the first that fits counts."""
    turn, direction = facing(arm)
    q = rotations(pose, direction)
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


def prepare(arm, want):
    """Gives the bones the names used here, if the file has others, and refuses early and in words what would fail later."""
    for ours, theirs in want.get('bone_names', {}).items():
        if theirs in arm.data.bones:
            arm.data.bones[theirs].name = ours                                # takes the vertex groups along
    have = {b.name for b in arm.data.bones}; need = {n.replace('both', s, 1) for p in POSES.values() for n in p['bones'] for s in ('left', 'right') if not any(n.endswith(f) for f in FIST)}
    lost = sorted(need - have)
    if lost:
        raise SystemExit(f'Bones not found: {", ".join(lost)}. If they have other names, give them in "bone_names" of character.json.')
    for b, rules in want.get('follow', {}).items():
        rules = rules if isinstance(rules[0], list) else [rules]; lost = [x for x in [b, *(r[0] for r in rules)] if x not in have]
        if lost or any(not 0 <= r[1] <= 1 or r[2] not in ('forward', 'back', 'both') for r in rules):
            raise SystemExit(f'"follow" for {b} can\'t be used: ' + (f'no bone called {lost[0]}' if lost else 'it needs [leader, share from 0 to 1, "forward", "back" or "both"]'))


def clear(arm):
    for p in arm.pose.bones:
        p.rotation_mode = 'QUATERNION'; p.rotation_quaternion = (1, 0, 0, 0)
