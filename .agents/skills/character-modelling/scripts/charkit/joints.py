"""Does every joint bend the way a body bends? Measured on the posed skeleton, not read from the numbers of the pose, so it holds for poses,
for clips, for handles (IK) and for skeletons from elsewhere.

An elbow and a knee are hinges: they fold to one side only and hardly tip across it. What carries that side along is the bone above, so a
forearm that has to go up needs an upper arm that is turned first. All angles are in degrees:
    elbow: fold towards the front of the resting arm (+)      knee: fold backwards (+)        across: out of the plane of the hinge
    wrist, fingers: towards the palm (+)                      foot: toes up (+)               roll: palm towards the inside of the elbow (+)
    The palm turns by the two bones of the forearm, not by the wrist: give most of a `twist` to the forearm, or the wrist is wrung like a cloth.
    upper arm roll: inside of the elbow turned up and out (+), from an arm held level to the side with its inside to the front
The limits are those of a supple person, wider than comfortable. They catch what is impossible, not what looks stiff."""
import math
from mathutils import Quaternion, Vector

LIMITS = {'LowerArm fold': (-6, 152), 'LowerArm across': (-12, 12), 'LowerLeg fold': (-6, 155), 'LowerLeg across': (-9, 9), 'Foot fold': (-60, 32), 'Foot across': (-32, 32),
          'Hand fold': (-78, 82), 'Hand across': (-36, 36), 'forearm roll': (-88, 95), 'wrist roll': (-50, 50), 'UpperArm roll': (-85, 105), 'UpperArm back': (-999, 62), 'UpperLeg fold': (-38, 135), 'UpperLeg across': (-55, 55),
          'Proximal fold': (-28, 98), 'Proximal across': (-24, 24), 'Intermediate fold': (-9, 118), 'Intermediate across': (-9, 9), 'Distal fold': (-9, 92), 'Distal across': (-9, 9)}
FINGERS = ('Index', 'Middle', 'Ring', 'Little')
FRONT, UP = Vector((0, -1, 0)), Vector((0, 0, 1))


def facing(arm):
    """How the object is turned, and a function for the resting direction of a bone in the world."""
    turn = arm.matrix_world.to_quaternion()                                   # other programs leave the skeleton lying on its back and turn the object
    def direction(b):                                                         # importers guess the ends of bones, so go by the next joint
        b = arm.data.bones[b]; c = [x for x in b.children if not x.name.startswith(('leftThumb', 'rightThumb'))]
        return turn @ ((sum((x.head_local for x in c), Vector()) / len(c) if c else b.tail_local) - b.head_local)
    return turn, direction


def flat(v, d):
    """What of v stands square on d."""
    return (v - d * v.dot(d)).normalized()


def roll_of(q, axis):
    a = math.degrees(2 * math.atan2(Vector((q.x, q.y, q.z)).dot(axis), q.w)); return (a + 180) % 360 - 180


def inside(side, hand, index, little):
    """The way the palm faces: square on the hand and on the row of the knuckles."""
    return flat(hand.cross(index - little) * (1 if side == 'left' else -1), hand)


def hinges(have, at, way):
    """{bone: (u, p)}: the joint at the head of the bone folds from u, the line it continues, towards p. Everything that bends, turns or is
    checked goes by this one table. have: names of the bones, at(bone): its joint, way(bone): its direction, all at rest."""
    out = {}
    for s in ('left', 'right'):
        d = {b: way(s + b).normalized() for b in ('UpperArm', 'LowerArm', 'UpperLeg', 'LowerLeg', 'Foot', 'Toes') if s + b in have}
        def put(b, u, p): out[s + b] = (u, flat(p, u))
        if 'UpperArm' in d and 'LowerArm' in d: put('LowerArm', d['UpperArm'], FRONT)
        if 'UpperLeg' in d: put('UpperLeg', -UP, FRONT)
        if 'UpperLeg' in d and 'LowerLeg' in d: put('LowerLeg', d['UpperLeg'], -FRONT)
        for b in ('Foot', 'Toes'):
            if b in d: put(b, d[b], UP)                                       # measured from its rest
        row = [s + f + 'Proximal' for f in FINGERS if s + f + 'Proximal' in have]
        if s + 'Hand' in have and 'LowerArm' in d and len(row) > 1:
            h = (sum((at(k) for k in row), Vector()) / len(row) - at(s + 'Hand')).normalized(); palm = inside(s, h, at(row[0]), at(row[-1])); put('Hand', d['LowerArm'], palm)
            for f in FINGERS + ('Thumb',):
                u = h; to = palm
                for j in ('Metacarpal', 'Proximal', 'Intermediate', 'Distal'):
                    if s + f + j not in have: continue
                    v = way(s + f + j).normalized()
                    if f == 'Thumb': to = palm + (at(row[-1]) - at(row[0])).normalized(); u = v if j == 'Metacarpal' else u        # across the palm
                    put(f + j, u, to); u = v
    return out


class Joints:
    """Takes the measures of a skeleton at rest once, then measures any pose of it."""
    def __init__(self, arm):
        self.arm = arm; self.turn, way = facing(arm); B = arm.data.bones; self.rest = {b.name: b.matrix_local.to_quaternion() for b in B}; at = lambda b: self.turn @ B[b].head_local
        self.table = hinges(self.rest, at, way); self.hinges = []; self.d = {s + b: way(s + b).normalized() for s in ('left', 'right') for b in ('UpperArm', 'LowerArm') if s + b in B}
        for b, (u, p) in self.table.items():
            s = 'left' if b.startswith('left') else 'right'; kind = next(k for k in ('LowerArm', 'UpperLeg', 'LowerLeg', 'Foot', 'Toes', 'Hand', 'Thumb', 'Proximal', 'Intermediate', 'Distal') if k in b)
            if kind in ('Toes', 'Thumb'): continue
            row = [at(s + f + 'Proximal') for f in FINGERS if s + f + 'Proximal' in B]; v = (sum(row, Vector()) / len(row) - at(b)).normalized() if kind == 'Hand' else way(b).normalized()
            self.hinges.append((b, 'hips' if kind == 'UpperLeg' else B[b].parent.name, u, p, v, kind))
            if kind == 'Hand': self.d[b] = v

    def turned(self, b):
        """How the bone is turned in the world against its rest."""
        q = self.arm.pose.bones[b].matrix.to_quaternion() @ self.rest[b].inverted(); return self.turn @ q @ self.turn.inverted()

    def measure(self):
        """{(bone, what): degrees} of the pose the skeleton is in."""
        out = {}; self.raised = {}; R = {b: self.turned(b) for b in {x for h in self.hinges for x in h[:2] if x in self.rest} | {x for x in ('chest', 'upperChest', 'hips') if x in self.rest}}
        for b, up, u, p, v, kind in self.hinges:
            q = R[up].inverted() @ R[b]; now = q @ v
            n = u.cross(p); across = lambda w: math.degrees(math.asin(max(-1., min(1., w.dot(n))))); out[b, kind + ' fold'] = math.degrees(math.atan2(now.dot(p), now.dot(u))); out[b, kind + ' across'] = across(now) - across(v)
        for s, k in (('left', -1), ('right', 1)):
            if s + 'UpperArm' not in self.d: continue
            trunk = R.get('chest') or Quaternion(); d = self.d[s + 'UpperArm']; q = trunk.inverted() @ R[s + 'UpperArm']; level = Vector((-k, 0, 0)); now = (q @ d).normalized()
            first = d.rotation_difference(level); inner = flat(first @ flat(FRONT, d), level); held = level.rotation_difference(now) @ inner; real = q @ flat(FRONT, d)
            out[s + 'UpperArm', 'UpperArm roll'] = math.degrees(math.atan2(held.cross(real).dot(now), held.dot(real))) * k if now.dot(level) > -.9 else 0.
            self.raised[s + 'UpperArm'] = math.degrees(math.asin(max(-1., min(1., now.z)))); out[s + 'UpperArm', 'UpperArm back'] = math.degrees(math.asin(max(-1., min(1., -now.dot(FRONT)))))
            if s + 'LowerArm' in self.d and s + 'Hand' in self.d:
                a = R[s + 'UpperArm'].inverted() @ R[s + 'LowerArm']; w = R[s + 'LowerArm'].inverted() @ R[s + 'Hand']; low, end = k * roll_of(a, self.d[s + 'LowerArm']), k * roll_of(w, self.d[s + 'Hand']); out[s + 'Hand', 'wrist roll'] = end; out[s + 'Hand', 'forearm roll'] = low + end
        return out

    def wrong(self, limits=None):
        """[(bone, what, degrees, lowest, highest)] of all that no body does."""
        L = {**LIMITS, **(limits or {})}; out = []
        for (b, what), a in self.measure().items():
            lo, hi = L[what]
            if what == 'UpperArm roll' and self.raised[b] > 45: lo = max(lo, round(min(40., (self.raised[b] - 45) * .9)))     # an arm goes up only if it turns out
            if not lo <= a <= hi: out.append((b, what, a, lo, hi))
        return out
