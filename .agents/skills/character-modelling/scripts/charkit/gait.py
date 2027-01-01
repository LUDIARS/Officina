"""Walking: what makes a walk look the way it does, as a handful of numbers, and the key poses made from them.

A clip says `walk=dict(style='light', steps=8)` instead of `keys`. Every number of STYLES can stand beside it and wins over the style; `here=True`
walks on the spot, for a loop in an engine. Lengths are shares of the leg or of the distance between the hip joints, so one style fits every size.
`numbers` measures the same things on any clip, also on one made by hand: compare first, then change."""
import math
import numpy as np
from .mesh import curve

SIDES = ('left', 'right')
# step: length of a step / leg.  pace: steps a minute.  track: distance of the two lines the feet walk on / distance of the hip joints; 0 is one line
# toes: degrees outward.  knees: degrees the knees point outward, negative inward.  hips, shoulders: degrees each turns to one side.  tip: degrees the
# hips drop on the side of the free leg.  arms: degrees an arm swings to each way.  open: degrees the upper arm stands off the body.  fold: elbow
# sway: way of the hips to the standing leg / distance of the hip joints.  bounce: up and down / leg.  lift: how far the lowest edge of the passing foot is off the ground / leg.
# heel: degrees the toes are up when the foot lands.  push: degrees the heel is up when it leaves.  soft: how far the knee stays bent, share of the leg
STYLES = {
    'plain': dict(step=.42, pace=108, track=.60, toes=7, knees=5, hips=3.5, shoulders=3.5, tip=2.0, arms=14, open=15, fold=18, sway=.10, bounce=.022, lift=.032, heel=15, push=42, soft=.006),
    'light': dict(step=.37, pace=112, track=.28, toes=2, knees=2, hips=3.0, shoulders=1.5, tip=1.5, arms=8, open=13, fold=17, sway=.07, bounce=.014, lift=.022, heel=9, push=36, soft=.006),            # a girl, quiet: small steps close to one line, the trunk still
    'graceful': dict(step=.44, pace=106, track=.05, toes=3, knees=0, hips=5.0, shoulders=2.0, tip=3.0, arms=12, open=11, fold=16, sway=.10, bounce=.018, lift=.025, heel=13, push=42, soft=.004),       # a grown woman: long steps on one line
    'broad': dict(step=.46, pace=102, track=1.0, toes=14, knees=12, hips=2.0, shoulders=7.0, tip=1.0, arms=20, open=24, fold=24, sway=.20, bounce=.026, lift=.036, heel=18, push=40, soft=.008),          # a big man: feet and elbows wide, the shoulders swing
}
START = .40                                                                    # where in a step a clip begins: on one leg, so that the seam of a loop lies where nothing lands
STAND = 1.22                                                                   # how long a foot stays down, in steps


def edges(arm, ankle, ball):
    """How far the left shoe reaches behind the ankle and before the ball where it touches the ground: the edges it really rolls over. Without a mesh, a guess."""
    heel, tip = .30 * (ankle[1] - ball[1]), .55 * (ankle[1] - ball[1]); seen = []
    for o in getattr(arm, 'children', ()):
        if o.type != 'MESH' or not len(o.data.vertices): continue
        v = np.empty(3 * len(o.data.vertices), np.float32); o.data.vertices.foreach_get('co', v); M = np.array(arm.matrix_world.inverted() @ o.matrix_world); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; seen.append(v[(v[:, 0] > 0) & (v[:, 2] < .012)])
    seen = np.vstack(seen) if seen else np.empty((0, 3)); return (float(heel), float(tip)) if len(seen) < 8 else (max(float(heel), float(seen[:, 1].max() - ankle[1])), max(.01, float(ball[1] - seen[:, 1].min())))


def sizes(arm):
    """What a walk has to know of a figure, in metres, from its joints at rest and the soles of its shoes."""
    B = arm.data.bones; at = lambda b: np.array(B[b].head_local); hip, knee, ankle, ball = (at('left' + b) for b in ('UpperLeg', 'LowerLeg', 'Foot', 'Toes')); up = at('leftLowerArm') - at('leftUpperArm'); way = ankle - hip; bent = knee - hip - way * ((knee - hip) @ way) / (way @ way)
    out, ahead = bent[0], -bent[1]; far = math.hypot(out, ahead); heel, tip = edges(arm, ankle, ball)
    return dict(leg=float(np.linalg.norm(hip - knee) + np.linalg.norm(knee - ankle)), hips=2 * abs(float(hip[0])), hip=hip, ankle=ankle, ball=ball, long=float(ankle[1] - ball[1]), heel=heel, tip=tip, high=float(ankle[2]), open=math.degrees(math.atan2(abs(up[0]), -up[2])),
        knee=math.degrees(math.atan2(out, ahead) - math.atan2(.35 * out / far, 1 + .35 * ahead / far)) if far > .002 else 0.)          # how far outward the knees of this body bend by themselves, seen from their handles


def wrong(walk):
    """Everything in `walk` that means nothing, in plain words."""
    given = walk if isinstance(walk, dict) else {'style': walk}; style = given.get('style', 'plain')
    if style not in STYLES: return [f'walk: no style "{style}", there are {", ".join(STYLES)}']
    return [f'walk: no "{k}", there are {", ".join(STYLES["plain"])}' for k in given if k not in (*STYLES['plain'], 'style', 'steps', 'here', 'face', 'hands')]


def walk(clip, arm):
    """The clip with its key poses, one in every frame, in full walk from the first to the last. With `here` it stays on the spot and loops, and
    `ground` says how far the ground runs back under her in a frame: an engine has to move her by that much."""
    w = clip['walk']; w = w if isinstance(w, dict) else {'style': w}; v = {**STYLES[w.get('style', 'plain')], **{k: x for k, x in w.items() if k in STYLES['plain']}}; z = sizes(arm); fps = clip['fps']
    T = max(4, round(60 * fps / v['pace'])); steps = int(w.get('steps', 8)); steps += steps % 2; here = w.get('here'); S = v['step'] * z['leg']; n = T * steps; L, H, E = z['long'], z['high'], z['heel']
    pitch = curve([(0, v['heel']), (.10, v['heel'] * .55), (.24, 0), (.62, 0), (.90, -v['push'] * .34), (STAND, -v['push']), (1.34, -v['push'] * .92), (1.62, -6), (1.84, v['heel'] * .8), (2, v['heel'])])
    half = v['track'] * z['hips'] / 2; past = max(0., .116 * z['leg'] + 1.3 * (L + E) * math.sin(math.radians(abs(v['toes']))) - 2 * half); bow = curve([(0, 0), (.24, 1), (.52, 1), (.94, 0), (1, 0)])        # two shoes side by side are about that wide: on a narrow line the free foot goes around the other, and is back on its line before it lands
    Z = z['ball'][2]
    def arm_of(a): r = math.radians(-a); return L * math.cos(r) - (H - Z) * math.sin(r), (H - Z) * math.cos(r) + L * math.sin(r)          # from the ball to the ankle: (back, up)
    def planted(a):
        """Where the ball is while the foot stands: still, or lifted by a foot that has only its heel down."""
        if a <= 0: return 0., Z
        r = math.radians(a); b, u = arm_of(a); return L + E - E * math.cos(r) + H * math.sin(r) - b, H * math.cos(r) + E * math.sin(r) - u
    on = planted(v['heel']); high = v['lift'] * z['leg']; clear = curve([(0, 0), (.10, .40), (.25, .85), (.45, 1), (.70, .74), (.88, .40), (.96, .15), (1, 0)]); go = curve([(0, 0), (.12, .05), (.5, .52), (.88, .975), (1, 1)])
    def foot(t):
        """A foot that landed t steps ago, the ball at 0: ankle (way out, back along the foot, up), degrees, degrees of bent toes, way ahead through the air. That
        last one runs along the walk and not along the foot, or toes that point outward throw the foot aside, and it jumps back when it lands."""
        a = float(pitch(t)); b, u = arm_of(a)
        if t <= STAND: y, h = planted(a); return 0., y + b, h + u, a, max(0., -a), 0.
        k = (t - STAND) / (2 - STAND); toe = max(0., -a) * max(0., 1 - 2.2 * k); edge = planted(a)[1] if a > 0 else Z + z['tip'] * math.sin(math.radians(max(0., -a - toe)))          # the ball's height with the lowest edge on the ground
        return past * float(bow(k)), on[0] * float(go(k)) + b, edge + high * float(clear(k)) + u, a, toe, 2 * S * float(go(k))
    out = math.radians(v['toes']); rows = []
    for f in range(n + 1):
        t = f / T + START; feet = {}
        for i, s in enumerate(SIDES):
            m = 1 - 2 * i; since = (t + i) % 2; landed = t - since; x, b, u, a, toe, way = foot(since); ball = np.array([m * half, -S * (landed + .5) - L])
            d = np.array([m * (x - math.sin(out) * b), math.cos(out) * b - way]) + ball + [0, S * (t if here else START)]; feet[s] = (d[0] - m * z['ankle'][0], d[1] - z['ankle'][1], u - H, a, v['toes'], toe)
        c, q = math.cos(math.pi * t), math.sin(math.pi * t)                       # c = 1: left foot lands. q = 1: stands on the left
        rows.append(dict(t=t, feet=feet, c=c, q=q, x=v['sway'] * z['hips'] / 2 * q, y=0. if here else -S * (t - START), up=-v['bounce'] * z['leg'] / 2 * math.cos(2 * math.pi * t)))
    # as high as the longer leg lets the hips be, then the same bounce for every step
    top = []
    for r in rows:
        for s, m in (('left', 1), ('right', -1)):
            x, y, u = (r['feet'][s][k] + z['ankle'][k] * (m if k == 0 else 1) for k in range(3)); dx, dy = x - (m * z['hip'][0] + r['x']), y - (z['hip'][1] + r['y'])
            turned = math.radians(v['hips']) * r['c'] * m * z['hips'] / 2; top.append(math.sqrt(max(1e-6, ((1 - v['soft']) * z['leg']) ** 2 - dx * dx - (dy + turned) ** 2)) + u - z['hip'][2] - r['up'])
    base = min(0., min(top)); keys = []; lag = .10
    for f, r in enumerate(rows):
        c, q, d = r['c'], r['q'], math.cos(math.pi * (r['t'] - lag)); hips, sh = -v['hips'] * c, v['shoulders'] * c; bones = {
            'hips': {'turn': hips, 'side': v['tip'] * q}, 'spine': {'turn': .4 * (sh - hips), 'side': -.6 * v['tip'] * q}, 'chest': {'turn': .6 * (sh - hips), 'side': -.6 * v['tip'] * q, 'bend': .5}, 'neck': {'turn': -.5 * sh}, 'head': {'turn': -.5 * sh, 'side': .2 * v['tip'] * q}}
        for s, m in (('left', 1), ('right', -1)):
            g = -m * d; bones[s + 'UpperArm'] = {'lift': v['open'] - z['open'], 'bend': v['arms'] * g - .12 * v['arms'], 'twist': -20}; bones[s + 'LowerArm'] = {'fold': v['fold'] + .45 * v['arms'] * max(0, g)}; bones[s + 'Toes'] = {'bend': r['feet'][s][5]}
        for b, e in w.get('hands', {}).items(): bones[b] = e
        keys.append((f, dict(hips=(r['x'], r['y'], base + r['up']), leftFoot=r['feet']['left'][:5], rightFoot=r['feet']['right'][:5], knees=v['knees'] - z['knee'], expressions=w.get('face', {}), bones=bones), 'even'))
    return {**clip, 'keys': keys, 'frames': n, 'loop': bool(here), 'limits': {'LowerLeg across': (-12, 12), **clip.get('limits', {})}, 'ground': S / T if here else 0.}


def numbers(arm, scene, frames, fps, ground=0.):
    """A walk measured from the joints, over whole steps. Lengths in mm, angles in degrees: {name: value}."""
    import bpy
    names = ['hips', 'head', *(s + b for s in SIDES for b in ('UpperLeg', 'LowerLeg', 'Foot', 'Toes', 'UpperArm', 'LowerArm', 'Hand'))]; P = {b: [] for b in names}
    for f in range(frames + 1):
        scene.frame_set(f); bpy.context.view_layer.update()
        for b in names: P[b].append((arm.matrix_world @ arm.pose.bones[b].head)[:])
    P = {b: np.array(v) - np.outer(np.arange(frames + 1), (0, ground, 0)) for b, v in P.items()}; deg = np.degrees; leg = float(np.linalg.norm(np.subtract(arm.data.bones['leftUpperLeg'].head_local, arm.data.bones['leftLowerLeg'].head_local)) + np.linalg.norm(np.subtract(arm.data.bones['leftLowerLeg'].head_local, arm.data.bones['leftFoot'].head_local)))
    apart = (P['leftFoot'] - P['rightFoot']); stride = np.flatnonzero(np.diff(np.sign(apart[:, 1] - apart[:, 1].mean())) != 0); a, b = (stride[0], stride[-1]) if len(stride) > 2 else (0, frames); per = (b - a) / max(1, len(stride) - 1)
    cut = slice(a, b + 1); stand = {s: np.flatnonzero(np.abs(np.gradient(P[s + 'Toes'][:, 1])) < .003) for s in SIDES}; stand = {s: v[(v >= a) & (v <= b)] for s, v in stand.items()}
    line = lambda u, v: P[u] - P[v]; wide = lambda d: float(d[cut].max() - d[cut].min()); yaw = lambda d: deg(np.arctan2(d[:, 1], d[:, 0])); roll = lambda d: deg(np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])))
    sh, pe = line('leftUpperArm', 'rightUpperArm'), line('leftUpperLeg', 'rightUpperLeg'); up = {s: line(s + 'LowerArm', s + 'UpperArm') for s in SIDES}; m = {'left': 1, 'right': -1}; mean = lambda f: float(np.mean([f(s) for s in SIDES]))
    side = [0.]                                                                 # sideways in the frame in which a foot comes to rest: it has to be back on its line before
    for s in SIDES:
        q = P[s + 'Toes']; on = np.abs(np.diff(q[:, 1])) < .003; side += [abs(float(q[i + 1, 0] - q[i, 0])) for i in range(1, len(on) - 1) if on[i + 1] and not on[i]]
    foot = {s: line(s + 'Toes', s + 'Foot') for s in SIDES}; ok = all(len(v) for v in stand.values())
    return dict(step=1000 * float(np.ptp(apart[cut][:, 1])) / 2, step_of_leg=float(np.ptp(apart[cut][:, 1])) / 2 / leg, per_minute=60 * fps / per,
        track=1000 * (float(np.mean(P['leftFoot'][stand['left'], 0])) - float(np.mean(P['rightFoot'][stand['right'], 0]))) if ok else float('nan'), toes_out=mean(lambda s: float(np.mean(deg(np.arctan2(m[s] * foot[s][stand[s], 0], -foot[s][stand[s], 1]))))) if ok else float('nan'),
        knees=1000 * float((P['leftLowerLeg'] - P['rightLowerLeg'])[cut][:, 0].min()), shoulders_turn=wide(yaw(sh)), hips_turn=wide(yaw(pe)), shoulders_tip=wide(roll(sh)), hips_tip=wide(roll(pe)), arms_swing=mean(lambda s: wide(deg(np.arctan2(-up[s][:, 1], -up[s][:, 2])))),
        arms_open=mean(lambda s: float(np.mean(deg(np.arctan2(m[s] * up[s][cut, 0], -up[s][cut, 2]))))), elbows_wide=1000 * float((P['leftLowerArm'] - P['rightLowerArm'])[cut][:, 0].mean()), bounce=1000 * wide(P['hips'][:, 2]), sway=1000 * wide(P['hips'][:, 0]), lands_aside=1000 * max(side), foot_lift=1000 * mean(lambda s: wide(P[s + 'Foot'][:, 2])))
