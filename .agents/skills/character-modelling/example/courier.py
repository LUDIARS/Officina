"""A small courier, made up for this skill: 1.42 m with hair, a little over four heads. Large soft shapes on thin limbs: a bell of a coat,
balloon sleeves and shorts, heavy boots, a thick scarf, a letter bag on one side.
The drawing is made by courier_sheet.py; compare the two with scripts/views.py. The motion is in courier_clip.py."""
import numpy as np
from types import SimpleNamespace
from charkit.atlas import blend, rgb
from charkit.body import Folds, around, extend, hand, hand_weights, lathe, repeat, ring, split_legs
from charkit.hair import Guide, block, cap, layered, lock
from charkit.head import Head, scaled
from charkit.mesh import Net, Part, bump, curve, resample, sided, spread, step, unit, window
from charkit.rig import Rig, along, mix, ride, share, take

SKIN, BLUSH, LIPS, MOUTH = rgb('FBE1CC'), rgb('F29C8C'), rgb('A9564E'), rgb('7A2F3A')
HAIR, HAIR_TIP, HAIR_DARK, SHINE = rgb('D0704A'), rgb('F0B070'), rgb('8E3F38'), rgb('FFD9A0')
HAIR_WARM, HAIR_COOL = rgb('C9584F'), rgb('D58C48')
COAT, COAT_DARK, COAT_LIGHT, TRIM, LINING = rgb('34808A'), rgb('1F5563'), rgb('5CA5A6'), rgb('F2E6CE'), rgb('C98A3A')
SHORTS, SHORTS_DARK, BOOT, BOOT_DARK, SOLE, SCARF, SCARF2, BRASS = rgb('4A4E74'), rgb('2F3152'), rgb('96603C'), rgb('5E3826'), rgb('43302A'), rgb('EBB23E'), rgb('C9812B'), rgb('E2BE62')
BAG, BAG_DARK = rgb('A8643A'), rgb('6B3C28')
BROW, LASH = rgb('8A3F2E'), rgb('40222A')

SHOULDER, ELBOW, WRIST = np.array([.098, .006, .962]), np.array([.200, .013, .856]), np.array([.290, -.004, .764])
HIP, KNEE, ANKLE, BALL, TOE = np.array([.054, .004, .660]), np.array([.0585, -.005, .372]), np.array([.061, .012, .100]), np.array([.063, -.075, .040]), np.array([.065, -.125, .040])
SPINE = [(0, .006, .695), (0, .002, .760), (0, .006, .845), (0, .013, .995), (0, .011, 1.052)]                       # hips, spine, chest, neck, head
EYE, BIG = 1.187, 1.14                                                                                                # height of the eyes; the head against the kit's .275 m
up_to = lambda z: EYE + (z - 1.20) * BIG
HINGE = .775                                                                                                          # where the skirt of the coat begins to swing
FAN = {'CoatFront': 35, 'CoatSide': 90, 'CoatBack': 145}

# the coat from the neck down: z, half width, front, back. In front the breast, behind the hollow of the back, then the bell
COAT_ROWS = [(1.010, .046, .037, .045), (1.004, .063, .044, .052), (.992, .086, .055, .059), (.962, .101, .067, .064), (.928, .104, .0745, .065), (.890, .099, .075, .0615), (.848, .0915, .070, .058), (.812, .091, .0675, .0615),
             (.770, .104, .078, .078), (.720, .127, .099, .101), (.668, .152, .123, .125), (.618, .174, .144, .146), (.594, .183, .152, .154), (.588, .183, .152, .154), (.589, .176, .146, .148), (.640, .156, .126, .128)]
coat_at = curve(COAT_ROWS[:14])
fold_in = lambda z: step(.80, .62, z)


def on_coat(z, deg, lift=0.):
    """A place on the coat by height and angle (0 front, 90 her left), for folds, straps and buttons."""
    z, a = np.broadcast_arrays(np.asarray(z, float), np.radians(np.asarray(deg, float))); w, f, b = np.moveaxis(coat_at(z), -1, 0); s, c = np.sin(a), np.cos(a); p = 2 / 2.15; g = lambda q: np.sign(q) * np.abs(q) ** p
    k = 1 + .052 * fold_in(z) * np.cos(8 * a) * (1 - .8 * bump(np.sin(a / 2), .16)); x, y = w * g(s) * k, np.where(c > 0, f, b) * g(c) * k; n = unit(np.stack([x / w ** 2, -y / np.where(c > 0, f, b) ** 2, 0 * x], -1))
    return np.stack([x, .006 - y, z], -1) + n * np.asarray(lift)[..., None]


def arm_at(t):
    t = np.asarray(t, float)[..., None]
    return np.where(t < 1, SHOULDER + (ELBOW - SHOULDER) * t, ELBOW + (WRIST - ELBOW) * (t - 1))


SLEEVE = curve([(0, .046), (.16, .0445), (.34, .0410), (.55, .0385), (.78, .0385), (1.0, .0400), (1.25, .0480), (1.45, .0565), (1.62, .0590), (1.74, .0530), (1.83, .0385), (1.87, .0325)])      # narrow above, a balloon above the cuff


def on_sleeve(t, deg, side=1):
    """A place on the sleeve: t 0 shoulder, 1 elbow, 2 wrist; angle around the arm, 0 above, 90 in front."""
    t, a = np.broadcast_arrays(np.asarray(t, float), np.radians(np.asarray(deg, float))); d = unit(WRIST - SHOULDER); u = unit(np.array([0, 0, 1.]) - d * d[2]); v = np.array([0, -1., 0]); r = SLEEVE(t)[..., None]
    return (arm_at(t) + (u * np.cos(a)[..., None] + v * np.sin(a)[..., None]) * r) * [side, 1, 1]


def rig():
    r = Rig(); S = SPINE
    r.add('hips', None, S[0], S[1]); r.chain(['spine', 'chest'], 'hips', S[1:4]); r.add('neck', 'chest', S[3], S[4]); r.add('head', 'neck', S[4], (0, .011, 1.38))
    r.add('leftShoulder', 'chest', (.026, .010, .980), SHOULDER, True)
    r.chain(['leftUpperArm', 'leftLowerArm'], 'leftShoulder', [SHOULDER, ELBOW, WRIST], True)
    r.chain(['leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes'], 'hips', [HIP, KNEE, ANKLE, BALL, TOE], True)
    for name, deg in FAN.items():
        r.add('left' + name, 'hips', on_coat(HINGE, deg), on_coat(.600, deg), True)
    return r


def torso_weights(V):
    w = along(V, ['hips', 'spine', 'chest'], SPINE[:4], [.022, .028])
    n = step(.992, 1.020, V[:, 2]) * step(.072, .048, np.hypot(V[:, 0], V[:, 1]))
    return mix(w, {'neck': np.ones(len(V))}, n * .6)


def coat():
    """Body and sleeves in one net: the sleeve grows out of a hole in the side of the body, so the shoulder has loops and no seam."""
    net = Net(); n = 32; a = np.arange(n) * 2 * np.pi / n
    ids = np.array([net.add(ring(0, .006, z, w, f, b, n, 2.15), np.c_[np.full(n, i), np.full(n, z), np.zeros(n)]) for i, (z, w, f, b) in enumerate(COAT_ROWS)])
    for p, (z, *_) in zip(net.p, COAT_ROWS):
        k = 1 + .052 * fold_in(z) * np.cos(8 * a) * (1 - .8 * bump(np.sin(a / 2), .16)); p[:, 0] *= k; p[:, 1] = .006 + (p[:, 1] - .006) * k; p[:, 2] -= .0045 * np.cos(8 * a) * step(.66, .60, z)
    L, cl = window(ids, 2, 5, 5, 11); R, cr = window(ids, 2, 5, n - 11, n - 5); net.skin(ids, skip=cl | cr)
    t = np.array([.16, .34, .55, .78, .94, 1.0, 1.08, 1.25, 1.45, 1.62, 1.74, 1.83, 1.87, 1.93, 1.99, 2.0, 1.98, 1.89]); r = np.r_[SLEEVE(t[:13]), .0335, .0365, .0350, .0315, .0300]; arms = []
    for loop, m in ((L, 1), (R, -1)):
        C = arm_at(t); C[:, 2] -= .010 * bump(t - 1.58, .17); arms.append(extend(net, loop, C * [m, 1, 1], r, (ELBOW - SHOULDER) * [m, 1, 1], depth=r * (1 + .10 * bump(t - 1.55, .2)), marks=[(0, k, m) for k in t]))      # the balloon hangs a little
    ring_of = lambda z, w, *degs: [(on_coat(z[0], d), on_coat((z[0] + z[1]) / 2, d + s * .5), on_coat(z[1], d + s)) for d, s in degs]
    f = [(p, .0085, .0040) for p in ring_of((.940, .895), 0, (62, -22), (-62, 22), (124, 24), (-124, -24))] + [(p, .0075, .0036) for p in ring_of((.862, .806), 0, (74, -30), (-74, 26), (112, 30), (-118, -26))] \
        + [(p, .0070, .0030) for p in ring_of((.836, .826), 0, (24, 34), (160, -50))]
    for s in (1, -1):                                                                                 # across the bend of the elbow, and up from the gathered cuff
        f += [([on_sleeve(t0, d0, s), on_sleeve((t0 + t1) / 2, (d0 + d1) / 2, s), on_sleeve(t1, d1, s)], .0065, .0034) for t0, d0, t1, d1 in ((.86, 150, .98, 30), (1.02, 165, 1.10, 40), (.70, 200, .86, 100), (.20, 130, .42, 60), (.24, 230, .46, 290), (1.16, 170, 1.32, 70))]
        f += [([on_sleeve(1.80, d, s), on_sleeve(1.70, d + 8, s), on_sleeve(1.50 + .07 * (i % 2), d + 14, s)], .0062, .0042) for i, d in enumerate(range(0, 360, 40))]
    folds = Folds(f); folds.press(net, lambda P: step(.625, .66, P[:, 2]) * step(1.0, .985, P[:, 2]) + 0.)
    F = np.array(net.f); V = net.points(); N = len(V); W = torso_weights(V)
    for A, side, m in ((arms[0], 'left', 1), (arms[1], 'right', -1)):
        # how much arm a vertex gets: all of it from the third ring of the sleeve, nothing from two columns away, even in between
        arm = A[3:].ravel(); near = np.zeros(N, bool); near[A.ravel()] = True
        d = np.linalg.norm(V - SHOULDER * [m, 1, 1], axis=1); far = np.flatnonzero(~near & ((d > .084) | (V[:, 0] * m < .040)))
        k = np.clip(spread(N, F, np.r_[arm, far], np.r_[np.ones(len(arm)), np.zeros(len(far))])[:, 0], 0, 1)
        W = share(W, 'chest', side + 'Shoulder', .65 * step(.028, .076, V[:, 0] * m) * step(.918, .970, V[:, 2]) * (k < 1))
        W = mix(W, along(V, [side + 'UpperArm', side + 'LowerArm'], [p * [m, 1, 1] for p in (SHOULDER, ELBOW, WRIST)], .020), k)
    hip = W['hips'].copy(); low = step(HINGE + .020, HINGE - .045, V[:, 2]); deg = np.degrees(np.arctan2(V[:, 0], .006 - V[:, 1])); W['hips'] = hip * (1 - low)
    for side, m in (('left', 1), ('right', -1)):
        for i, (name, at) in enumerate(FAN.items()):
            q = deg * m - at; q = np.where(q < -180, q + 360, q); k = np.clip(1 - np.abs(q) / 55, 0, 1)                   # neighbours are 55 apart; across the middle front and back it is 70
            if i == 0: k = np.where(q < 0, np.clip(1 - np.abs(q) / 70, 0, 1), k)
            if i == 2: k = np.where(q > 0, np.clip(1 - np.abs(q) / 70, 0, 1), k)
            W[side + name] = hip * low * k * k * (3 - 2 * k)

    def paint(P, A, N_):
        x, y, z = P.T; sleeve = np.abs(A[:, 2]) > .5; t = A[:, 1]; ang = np.arctan2(x, .006 - y); o = np.tile(COAT, (len(P), 1)); hem = z + .0045 * np.cos(8 * ang) * step(.66, .60, z); tone = folds.tone(P, N_)
        deep = np.cos(8 * ang) * fold_in(z) * ~sleeve
        o = blend(o, COAT_DARK, .30 * step(.76, .60, z) * ~sleeve + .22 * step(1.30, 1.80, t) * sleeve)
        o = blend(o, COAT_DARK, .62 * step(-.10, -.85, deep) + .85 * step(-.12, -.65, tone)); o = blend(o, COAT_LIGHT, .42 * step(.35, .95, deep) + .50 * step(.25, .9, tone))
        o = blend(o, COAT_LIGHT, .25 * step(.955, .990, z) * ~sleeve + .18 * step(.5, .0, t) * sleeve * step(.3, .9, N_[:, 2]))
        front = ~sleeve & (y < 0); flap = x + .004
        o = blend(o, COAT_DARK, front * step(.0165, .0155, np.abs(flap)) * step(.0135, .0140, np.abs(flap)) * .9); o = blend(o, TRIM, front * step(.0138, .0130, np.abs(flap)))
        o = blend(o, TRIM * [.86, .80, .74], front * step(.0016, .0008, np.abs(flap - .0085)) * (np.sin(z * 900) > -.3))                                    # the stitches of the edge
        for h0, h1 in ((.580, .6085),):
            o = blend(o, TRIM, ~sleeve * step(h0, h0 + .001, hem) * step(h1, h1 - .001, hem))
        o = blend(o, COAT_DARK, ~sleeve * step(.6085, .6095, hem) * step(.6125, .6115, hem)); o = blend(o, LINING, ~sleeve * step(.6165, .6172, hem) * step(.6200, .6193, hem))
        o = blend(o, TRIM, sleeve * step(1.868, 1.878, t)); o = blend(o, COAT_DARK, sleeve * step(1.845, 1.850, t) * step(1.872, 1.868, t) * .8)
        return blend(o, LINING * .9, ~sleeve & (A[:, 0] > 13.4))
    return Part('coat', net, 'cloth', weights=W, paint=paint, sharp=[(ids[13, c], ids[13, (c + 1) % n]) for c in range(n)])


def strap(coat_part, r):
    """The belt of the bag: from her left shoulder across breast and back to the right hip, a little above the cloth it lies on. The bag hangs
    at its lowest point on a bone of its own."""
    spots = [(1.000, 72), (.972, 48), (.930, 24), (.882, -4), (.832, -32), (.782, -58), (.738, -82), (.722, -94), (.738, -106), (.782, -130), (.832, -156), (.882, -183), (.930, -212), (.972, -240), (1.000, -262)]
    m = 44; way = curve([(i, *s) for i, s in enumerate(spots)])(np.linspace(0, len(spots) - 1, m, endpoint=False)); C = on_coat(way[:, 0], way[:, 1], .0035); C[:, 2] += .006 * step(.985, 1.0, way[:, 0]); out = unit(C * [1, 1, 0] - [0, .006, 0] + [0, 0, 1e-6])
    T = unit(np.roll(C, -1, 0) - np.roll(C, 1, 0)); S = unit(np.cross(T, out)); Q = np.cross(S, T); net = Net(); w, h = .0085, .0016
    ids = np.array([net.add([c + s * w * x + q * h * y for x, y in ((-1, -1), (-1, 1), (1, 1), (1, -1))], [(i / m, x, 0) for x in (-1, -1, 1, 1)]) for i, (c, s, q) in enumerate(zip(C, S, Q))]); net.skin(np.vstack([ids, ids[:1]]))
    W = take(coat_part.V, {b: coat_part.W[:, i] for i, b in enumerate(coat_part.bones)}); out = [Part('strap', net, 'cloth', weights=W, paint=lambda P, A, N: blend(blend(np.tile(BAG_DARK, (len(P), 1)), BAG, .55), BRASS, .8 * step(.62, .70, np.abs(A[:, 1])) * step(.86, .78, np.abs(A[:, 1]))))]
    # the bag: a soft box, its flap a second skin over the upper part
    top = on_coat(.735, -94, .006); c = np.array([top[0] - .021, top[1], 0]); r.add('bag', 'hips', top, [c[0], c[1], .640]); hang = lambda V: {'bag': np.ones(len(V))}; net = Net(); k = 20; rows = []
    for z, x, y in ((.643, .0125, .046), (.646, .0175, .0515), (.668, .0205, .0545), (.700, .0200, .0540), (.728, .0175, .0520), (.738, .0135, .0490)):
        q = ring(0, 0, z, x, y, y, k, 4.5); rows.append(net.add(q + c, np.c_[np.full(k, z), q[:, :2]]))
    net.skin(np.array(rows)); net.cap(rows[0]); net.cap(rows[-1]); leather = lambda P, A, N: blend(blend(np.tile(BAG, (len(P), 1)), BAG_DARK, .55 * step(.68, .645, P[:, 2])), BAG_DARK, .8 * step(.0015, .0005, np.abs(np.abs(P[:, 1] - c[1]) - .046)))
    out.append(Part('bag', net, 'cloth', weights=hang, paint=leather)); net = Net(); rows = []
    for z, y, x in ((.7385, .050, .004), (.7425, .0530, -.006), (.7405, .0555, -.0165), (.728, .0570, -.0228), (.705, .0575, -.0252), (.688, .0520, -.0250), (.680, .0400, -.0245), (.6775, .0200, -.0242)):
        g = np.linspace(-1, 1, 9); rows.append([net.add(np.c_[np.full(9, c[0] + x - d * (1 if x < -.01 else .0)), c[1] + y * g, np.full(9, z + (0 if x < -.01 else d)) - (.004 * g ** 2)], np.c_[np.full(9, z), g, np.full(9, d)]) for d in (.0, .0026)])
    up = np.array([q[1] for q in rows]); under = np.array([q[0] for q in rows]); loop = np.concatenate([up, under[:, ::-1]], 1); net.skin(loop); net.cap(loop[0]); net.cap(loop[-1])
    edge = lambda P, A, N: blend(blend(np.tile(BAG * 1.06, (len(P), 1)), BAG_DARK, .35 * step(.70, .68, P[:, 2])), TRIM, .75 * step(.055, .03, np.abs(np.abs(A[:, 1]) - .84)) * (np.sin(P[:, 2] * 1400) > -.2))
    out.append(Part('bag flap', net, 'cloth', weights=hang, paint=edge)); brass = lambda P, A, N: np.tile(BRASS, (len(P), 1))
    out.append(Part('bag clasp', lathe([(0, .004), (.0075, .0035), (.0085, .0015), (.0080, -.003), (0, -.003)], 12, (c[0] - .0275, c[1], .692), (-1, 0, 0)), 'cloth', weights=hang, paint=brass))
    return out


def shorts():
    """Balloon shorts: wide at the hip, gathered above the knee."""
    net = Net(); n = 24; rows = []
    for z, w, f, b in ((.765, .083, .060, .057), (.735, .093, .068, .068), (.705, .105, .077, .080), (.672, .115, .084, .090), (.645, .119, .086, .093)):
        rows.append(net.add(ring(0, .004, z, w, f, b, n, 2.1)))
    ids = np.array(rows); net.skin(ids); L, R = split_legs(net, ids[-1], drop=.012, depth_points=2); legs = []
    for loop, m in ((L, 1), (R, -1)):
        C = np.array([(.0600, .002, .622), (.0625, .001, .592), (.0640, .000, .560), (.0640, .000, .532), (.0625, .000, .510), (.0610, .000, .497), (.0605, .000, .490), (.0605, .000, .480), (.0605, .000, .474), (.0605, .000, .476), (.0605, 0, .498)]) * [m, 1, 1]
        a = extend(net, loop, C, [.0590, .0625, .0650, .0640, .0575, .0500, .0480, .0500, .0485, .0455, .0450], (0, 0, -1), depth=[.0740, .0745, .0735, .0710, .0620, .0520, .0495, .0515, .0500, .0470, .0460], marks=[(1, z, m) for z in C[:, 2]]); legs.append(a)
    gather = lambda x, d, z0, z1: [[np.array([x, 0, z]) + [rr * np.sin(np.radians(d + t)), -rr * 1.12 * np.cos(np.radians(d + t)), 0] for z, rr, t in ((z0, .050, 0), ((z0 + z1) / 2, .062, 5), (z1, .064, 9))]]
    f = [(g, .0070, .0050) for m in (1, -1) for d in range(10, 370, 36) for g in gather(.062 * m, d, .505, .575 + .018 * (d % 3))] + [([(m * .035, -.082, .655), (m * .070, -.082, .640), (m * .112, -.040, .635)], .0070, .0030) for m in (1, -1)]
    folds = Folds(f); folds.press(net); V = net.points(); W = {'hips': np.ones(len(V))}; F = np.array(net.f); N = len(V)
    for a, side in ((legs[0], 'left'), (legs[1], 'right')):
        arm = a[3:].ravel(); own = np.zeros(N, bool); own[a.ravel()] = True; m = 1 if side == 'left' else -1
        far = np.flatnonzero(~own & ((V[:, 2] > .720) | (V[:, 0] * m < -.004)))
        W = mix(W, {side + 'UpperLeg': np.ones(N)}, np.clip(spread(N, F, np.r_[arm, far], np.r_[np.ones(len(arm)), np.zeros(len(far))])[:, 0], 0, 1))
    def paint(P, A, N_):
        t = folds.tone(P, N_); z = P[:, 2]; o = blend(np.tile(SHORTS, (len(P), 1)), SHORTS_DARK, .45 * step(.60, .51, z) + .85 * step(-.1, -.6, t)); o = blend(o, SHORTS * 1.35, .5 * step(.25, .9, t)); band = (A[:, 0] > .5) * step(.492, .491, z)
        return blend(blend(o, TRIM * .94, band), SHORTS_DARK, .8 * (A[:, 0] > .5) * step(.496, .4935, z) * step(.4895, .492, z))
    return Part('shorts', net, 'cloth', weights=W, paint=paint)


# the leg stands on a slight S: the thigh goes forward, the calf back, and the calf is fuller on the outside
LEG_C = curve([(.66, .056, .002), (.52, .0590, -.0040), (.44, .0575, -.0090), (.375, .0560, -.0070), (.335, .0590, .0015), (.29, .0630, .0100), (.23, .0620, .0120), (.15, .0610, .0120), (.10, .061, .012)])
LEG_W = curve([(.55, .0350), (.50, .0350), (.465, .0368), (.42, .0315), (.385, .0290), (.355, .0285), (.32, .0330), (.285, .0355), (.24, .0300), (.18, .0250)])
LEG_D = curve([(.55, .0340), (.50, .0345), (.465, .0385), (.42, .0355), (.385, .0330), (.355, .0310), (.32, .0360), (.285, .0385), (.24, .0320), (.18, .0270)])
leg_weights = lambda V: along(V, ['leftUpperLeg', 'leftLowerLeg'], [HIP, KNEE, ANKLE], .022)


def leg():
    """What shows between shorts and boots, plus a hand's width under each: nothing hidden that could come through."""
    z = np.array([.545, .510, .478, .448, .424, .404, .386, .368, .350, .330, .306, .280, .254, .232]); net = Net(); c = LEG_C(z)
    a = np.stack([c[:, :1] + LEG_W(z)[:, None] * np.sin(np.arange(16) * np.pi / 8), c[:, 1:] - LEG_D(z)[:, None] * np.cos(np.arange(16) * np.pi / 8), np.repeat(z[:, None], 16, 1)], -1)
    front = np.clip(-(a[..., 1] - c[:, 1:2]) / .035, 0, 1); a[..., 1] -= (.0042 * bump(z - .384, .015) - .0022 * bump(z - .352, .010))[:, None] * front ** 2                    # knee cap, and the dip under it
    net.skin(net.add(a))
    def paint(P, A, N):
        f = step(.3, .9, -N[:, 1]); z = P[:, 2]; x = P[:, 0] - .0585
        o = blend(np.tile(SKIN, (len(P), 1)), BLUSH, .42 * bump(z - .384, .015) * bump(x, .020) * f); o = blend(o, SKIN * [.92, .76, .72], .55 * bump(z - .360 - .10 * x ** 2 / .03, .0035) * bump(x, .016) * f)
        return blend(o, SKIN * [.93, .80, .76], .40 * bump(z - .382, .020) * step(.4, 1, N[:, 1]))
    return Part('leg', net, 'skin', weights=leg_weights, paint=sided(paint))


def boot():
    """Rings go down the shaft, over the ankle and to the toe. A wide turned-down cuff, a narrow ankle, a big round toe on a thick sole."""
    path = [  # centre y, z, half width, half depth (along the ring), tilt in degrees
        (.0110, .228, .0385, .0410, 0), (.0110, .262, .0425, .0450, 0), (.0110, .2690, .0485, .0515, 0), (.0115, .2640, .0540, .0575, 0), (.0120, .2350, .0570, .0605, 0), (.0120, .2160, .0565, .0600, 0), (.0120, .2115, .0515, .0545, 0),
        (.0120, .2150, .0430, .0460, 0), (.0120, .1900, .0405, .0435, 0), (.0118, .1600, .0375, .0415, 0), (.0110, .1330, .0365, .0420, 4), (.0060, .1120, .0385, .0515, 15), (-.0040, .0950, .0425, .0620, 33), (-.0250, .0840, .0480, .0560, 55),
        (-.0540, .0770, .0535, .0475, 74), (-.0880, .0715, .0575, .0430, 85), (-.1180, .0650, .0560, .0370, 91), (-.1400, .0570, .0450, .0275, 97)]
    net = Net(); n = 18; a = np.arange(n) * 2 * np.pi / n; rows = []
    for y, z, w, d, t in path:
        t = np.radians(t); f = np.array([0, -np.cos(t), np.sin(t)]); q = np.array([0, y, z]) + np.array([1, 0, 0]) * (w * np.sin(a))[:, None] + f * (d * np.cos(a))[:, None]
        q[:, 2] = np.maximum(q[:, 2], .030); q[:, 0] += .062 + .004 * step(-.03, -.13, q[:, 1]); rows.append(net.add(q, np.c_[np.full(n, z), np.full(n, np.degrees(t)), np.cos(a)]))
    net.skin(np.array(rows)); net.cap(rows[-1], attr=(.05, 100, 0))
    folds = Folds([([(.062 + .040 * np.sin(np.radians(d)) * k, .010 - .046 * np.cos(np.radians(d)), z + s * (d / 90)) for d in (-85, -45, 0, 45, 85)], .0060, h) for z, s, k, h in ((.178, .004, 1, .0026), (.156, -.005, 1, .0036), (.136, .004, 1, .0036), (.119, -.003, 1.05, .0030))]
                  + [([(.062 + .043 * np.sin(np.radians(d)), .013 - .046 * np.cos(np.radians(d)), z) for d in (110, 150, 190, 230, 260)], .0060, .0028) for z in (.150, .128)]); folds.press(net)
    W = lambda V: along(V, ['leftLowerLeg', 'leftFoot', 'leftToes'], [KNEE, ANKLE + [0, 0, .022], BALL, TOE], [.022, .014])
    def paint(P, A, N):
        o = np.tile(BOOT, (len(P), 1)); x, y, z = P.T; t = folds.tone(P, N); o = blend(o, BOOT_DARK, .45 * step(.12, .035, z) + .85 * step(-.1, -.6, t)); o = blend(o, BOOT * 1.28, .55 * step(.2, .9, t) + .30 * step(.5, .95, N[:, 2]) * (z < .14))
        toe = -.086 + 14 * (x - .064) ** 2; o = blend(o, BOOT_DARK, .55 * step(toe + .002, toe - .002, y) * (z < .13)); o = blend(o, TRIM, .8 * step(.0016, .0009, np.abs(y - toe - .005)) * (np.sin(x * 1500) > -.2) * (z < .13))
        o = blend(o, BOOT_DARK, .7 * step(.0022, .0012, np.abs(x - .062)) * step(.0, -.02, y) * (z < .212) * (z > .105)); cuff = (A[:, 0] > .2105) * (z > .2105) | (z > .232)
        return blend(blend(o, TRIM, cuff), TRIM * [.82, .74, .66], .8 * cuff * step(.2235, .2215, z) * step(.2185, .2200, z))
    up = Part('boot', net, 'cloth', weights=W, paint=sided(paint)); deg = np.degrees(np.minimum(a, 2 * np.pi - a)); net = Net(); y0 = -.038; c, s = np.cos(a), np.sin(a)
    out = np.c_[s * np.where(c > 0, .0605, .0480 + .006 * np.abs(s)), y0 - np.where(c > 0, .1155, .1010) * np.sign(c) * np.abs(c) ** .88]; rows = []
    for k, z in ((.90, .040), (.99, .0385), (1.015, .033), (1.0, .024), (1.02, .016), (1.0, .002), (.95, 0), (.45, 0)):
        q = np.c_[out[:, 0] * k + .064, y0 + (out[:, 1] - y0) * k, np.full(n, z)]; q[:, 2] += (.013 * bump(q[:, 1] + .002, .017) + .006 * step(-.10, -.155, q[:, 1])) * (z < .012); rows.append(net.add(q, np.c_[np.full(n, z), np.zeros((n, 2))]))
    net.skin(np.array(rows)); net.cap(rows[-1]); parts = [up, Part('sole', net, 'cloth', weights=W, paint=lambda P, A, N: blend(np.tile(SOLE, (len(P), 1)), TRIM * .8, .85 * step(.0265, .0275, P[:, 2]) * step(.0325, .0315, P[:, 2])))]
    # a strap with a buckle round the ankle
    d = np.linspace(0, 2 * np.pi, 20, endpoint=False); C = np.c_[.062 + .0430 * np.sin(d), .006 - .0500 * np.cos(d), .1260 + .014 * np.cos(d)]; o = unit(np.c_[np.sin(d), -np.cos(d), 0 * d]); net = Net()
    ids = np.array([net.add([p + q * x + np.array([0, 0, 1.]) * y for x, y in ((-.004, -.0065), (.0026, -.0065), (.0030, 0), (.0026, .0065), (-.004, .0065))]) for p, q in zip(C, o)]); net.skin(np.vstack([ids, ids[:1]])); w = lambda V: {'leftFoot': np.full(len(V), .5), 'leftLowerLeg': np.full(len(V), .5)}
    parts.append(Part('boot strap', net, 'cloth', weights=w, paint=lambda P, A, N: np.tile(BOOT_DARK, (len(P), 1)))); i = 4
    parts.append(Part('boot buckle', lathe([(.0050, .0015), (.0095, .0015), (.0100, .0035), (.0090, .0055), (.0055, .0055), (.0050, .0035)], 10, C[i] + o[i] * .001, o[i]), 'cloth', weights=w, paint=lambda P, A, N: np.tile(BRASS, (len(P), 1))))
    return parts


def hands(r):
    net = Net(); d = unit(WRIST - ELBOW); down = unit(np.array([-.72, .0, -.70])); J, _ = hand(net, WRIST + d * .014, d, down, 1.0)
    for f, j in J.items():
        names = ['leftThumb' + s for s in ('Metacarpal', 'Proximal', 'Distal')] if f == 'Thumb' else ['left' + f + s for s in ('Proximal', 'Intermediate', 'Distal')]
        r.chain(names, 'leftHand', j, True)
    V = net.points(); A = np.concatenate(net.a); W = hand_weights(V, A, J, (ELBOW, WRIST + d * .006)); joints = np.array([q for j in J.values() for q in j[:2]])
    def paint(P, A, N):
        o = blend(np.tile(SKIN, (len(P), 1)), BLUSH, .48 * step(.70, 1, A[:, 1]) * (A[:, 0] > .9) + .10); near = np.linalg.norm(P[:, None] * np.array([1, 1, 1]) - joints[None], axis=2).min(1); return blend(o, BLUSH, .30 * bump(near - .008, .004) * step(.2, .8, N @ -down))
    return Part('hand', net, 'skin', weights=W, paint=sided(paint))


def face():
    h = Head(**scaled(BIG, EYE, 'round', nose=(up_to(1.1600), .0150, .0064), iris=(.0222, .0285), iris_shift=(-.0016, .0026), eye=(.0560, EYE - .0115, .0285, .0270, .0235), tilt=-.03, lids=(.90, .78, .92), brow=(.0570, up_to(1.2415), .0235, .0060, .0036),
                      brow_form=(.75, 1.05, .85, .35), mouth=(up_to(1.1345), .0160, .0022), cheekbone=.0048, neck=(0, .018, .0345, .0335), neck_z=(up_to(1.085), 1.000)))
    net = h.build(); K = h.expressions(); parts = []; z = lambda v: float(up_to(v)); mz = h.s['mouth'][0]; mouth = np.array([0, mz])
    w = lambda V: (lambda k: {'head': 1 - k, 'neck': k})(step(z(1.105), z(1.078), V[:, 2]) * step(-.080, -.030, V[:, 1]))
    rnd = np.random.default_rng(11); spots = np.c_[np.r_[rnd.uniform(.030, .072, 7), -rnd.uniform(.030, .072, 7)], rnd.uniform(-.008, .009, 14) + z(1.1655)]
    def paint(P, A, N):
        x, y, q = P.T; o = np.tile(SKIN, (len(P), 1)); f = y < .02; m = h.masks(P, A)
        o = blend(o, BLUSH, f * .62 * bump(np.abs(x) - .064, .0165) * bump(q - z(1.1560), .0105)); o = blend(o, BLUSH, .42 * bump(x, .0055) * bump(q - h.s['nose'][0] - .001, .0050) * f)
        o = blend(o, SKIN * [.93, .74, .69], f * (.55 * bump(x, .0042) * bump(q - h.s['nose'][0] + .0065, .0020) + .40 * bump(x, .0085) * bump(q - mz + .0095, .0022)))                                  # under the nose, under the lip
        o = blend(o, SKIN * [.96, .84, .80], .55 * f * bump(np.abs(x) - h.s['eye'][0], .030) * bump(q - h.s['eye'][1] - .034, .0060)); o = blend(o, SKIN * [.93, .76, .72], step(z(1.099), z(1.088), q) * step(-.090, -.060, y))
        d = np.hypot(x[:, None] - spots[:, 0], q[:, None] - spots[:, 1]).min(1); o = blend(o, rgb('C97B5A'), .55 * step(.0019, .0011, d) * f)
        o = blend(o, LASH, m['edge'] * step(-.9, .5, A[:, 0] + .55 * np.maximum(0, A[:, 1]) - .25) * .9); o = blend(o, rgb('F3DCD6'), m['wall'] * step(.25, -.1, A[:, 0])); o = blend(o, LASH, m['wall'] * step(-.1, .25, A[:, 0]))
        o = blend(o, LIPS, m['lip']); o = blend(o, LIPS, .8 * bump(np.abs(x) - h.s['mouth'][1], .0016) * bump(q - mz - .0024, .0013) * f); return blend(o, MOUTH, m['inside'])
    form = lambda V: np.c_[V[:, 0] / .116 ** 2, (V[:, 1] - .01) / .120 ** 2, (V[:, 2] - z(1.19)) / .165 ** 2]
    parts.append(Part('face', net, 'face', 'Face', w, paint, K, proxy=(form, lambda V: .74 * step(z(1.080), z(1.096), V[:, 2])), density=2.4))
    white, iris = h.eyeballs(); parts.append(Part('eye white', white, 'eye white', 'Face', 'head', lambda P, A, N: blend(np.tile(rgb('FDF9F4'), (len(P), 1)), rgb('B7A0B2'), step(.10, .72, A[:, 1]) * .85), density=2.2))
    def iris_paint(P, A, N):
        u, v = A[:, 0] * np.sign(P[:, 0]), A[:, 1]; r = np.hypot(u, v); a = np.arctan2(v, u); o = blend(rgb('2A8F86'), rgb('9CE6BE'), step(.25, -.85, v)[:, None] * np.ones((1, 1)))
        o = blend(o, rgb('6FD0AE'), .55 * (np.sin(a * 17) > .15) * step(.45, .60, r) * step(.90, .78, r) * step(.25, -.15, v)); o = blend(o, rgb('12424E'), step(.05, .90, v) * .92); o = blend(o, rgb('0F3440'), step(.84, .92, r)); o = blend(o, rgb('0D2733'), step(.45, .40, np.hypot(u, (v - .03) * .90)))
        o = blend(o, rgb('5FB9C0'), .55 * step(.30, .10, np.abs(np.hypot(u * .9, v + .1) - .28)) * step(.05, -.25, v))
        o = blend(o, np.ones(3), step(.27, .24, np.hypot(u + .36, (v - .42) * .85))); return blend(o, np.ones(3), .95 * step(.12, .10, np.hypot(u - .40, v + .36)))
    parts.append(Part('iris', iris, 'eye iris', 'Face', 'leftEye', iris_paint, density=6)); ink = lambda c: (lambda P, A, N: np.tile(c, (len(P), 1))); left = {k: v for k, v in K.items() if k != 'blinkRight'}
    n, k = h.lash(left, half=.0029, wing=.0055); parts.append(Part('lash', n, 'line', 'Face', 'head', ink(LASH), k))
    for i, (n, k) in enumerate(h.flicks(left, (.80, .93), .0080, .0016, .20)): parts.append(Part(f'lash tip {i}', n, 'line', 'Face', 'head', ink(LASH), k))
    n, k = h.crease(left, 1.30, (30, 140), .0008); parts.append(Part('lid line', n, 'line', 'Face', 'head', ink(rgb('A8604F')), k)); n, k = h.brow(); parts.append(Part('brow', n, 'line brow', 'Face', 'leftBrow', ink(BROW), k))
    parts.append(Part('ear', h.ear(), 'face', 'Face', 'head', lambda P, A, N: blend(np.tile(SKIN, (len(P), 1)), BLUSH, .55 * A[:, 2])))
    both = parts + [p.mirrored(p.name + ' right') for p in parts[1:]]
    n, k = h.teeth(); both.append(Part('teeth', n, 'mouth teeth', 'Face', 'head', ink(rgb('FFF9F0')), k)); both.append(Part('tongue', h.tongue(), 'mouth tongue', 'Face', 'head', ink(rgb('DE7A78'))))
    return h, both


HAIR_BONES = {'leftHair': [(.112, .010, 1.165), (.150, .018, 1.040)], 'hairBack': [(0, .140, 1.165), (0, .165, 1.040)]}


def hair(h, r):
    """A thick bob that opens towards the ends. Every strand leaves the crown along the flow; neighbours are joined into blocks."""
    g = Guide(h, puff=.022, hang=1.0, flare=1.7); parts = []; top = h.s['crown_z'] + .022 - .0003; form = lambda V: np.c_[V[:, 0], V[:, 1] - .01, (V[:, 2] - 1.19) * .8]; paint, calm = (layered(HAIR, HAIR_TIP, HAIR_DARK, SHINE, HAIR_WARM, HAIR_COOL, band, tips=(.50, .98)) for band in ((1.318, .020), None))
    r.add('leftHair', 'head', *HAIR_BONES['leftHair'], True); r.add('hairBack', 'head', *HAIR_BONES['hairBack'])
    def hw(V):
        low = step(1.185, 1.095, V[:, 2]); a = np.abs(np.degrees(np.arctan2(V[:, 0], .01 - V[:, 1]))); b = step(110, 165, a); f = step(52, 80, a) * low; m = V[:, 0] > 0
        return {'head': 1 - f, 'hairBack': f * b, 'leftHair': f * (1 - b) * m, 'rightHair': f * (1 - b) * ~m}
    still = lambda V: {'head': np.ones(len(V))}
    parts.append(Part('undercoat', cap(g, [(0, 1.352), (35, 1.335), (62, 1.255), (80, 1.205), (100, 1.190), (130, 1.155), (180, 1.140)], lift=-.012), 'hair', 'Hair', still, lambda P, A, N: blend(np.tile(HAIR * .62, (len(P), 1)), HAIR * [.40, .33, .42], A[:, 2] * 2), proxy=(form, .9)))
    T = [(0, .004), (.25, .0105), (.65, .0100), (.9, .0050), (1, .0008)]; W = lambda w: [(0, w * .35), (.22, w * .92), (.50, w), (.78, w * .80), (.92, w * .42), (1, .0010)]
    def add(name, strands, w, thick=T, rows=13, split=.55, mark=0., weights=hw, share=.66, paint=paint, **k):
        n, C = block(g, strands, W(w), thick, rows, split, mark=mark, **k); parts.append(Part(name, n, 'hair', 'Hair', weights, paint, proxy=(form, share))); return C
    # behind: a lower layer with tips that turn in, over it a full one whose tips kick out
    add('nape', [([(180 + d * .5, 1.290, -.006), (180 + d * .95, 1.170, -.003), (180 + d * .95, 1.090, -.004), (180 + d * .90, 1.022 + .008 * (i % 2), -.016)], 1) for i, d in enumerate((-78, -52, -26, .1, 26, 52, 78))], .030, mark=.21, rows=9, split=.45)
    D = (-112, -88, -64, -42, -20, .1, 20, 42, 64, 88, 112); kick = (.030, .012, .034, .014, .036, .020, .032, .012, .036, .014, .030); end = (1.052, 1.030, 1.062, 1.036, 1.058, 1.030, 1.056, 1.034, 1.064, 1.028, 1.050)
    add('back', [([(180 + d * .86, top, .002), (180 + d * .97, 1.335, .013 + .003 * (i % 2)), (180 + d, 1.225, .020), (180 + d * .985, 1.125, .010), (180 + d * (1.01 + .03 * (i % 2)), end[i], kick[i])], .92 + .16 * (i % 2)) for i, d in enumerate(D)], .0300, mark=.10, rows=13, split=.60, paint=calm)
    # the fringe falls from a parting on her right: one big sweep to her left, two strands the other way, one thin strand that got loose
    add('fringe left', [([(-26 + 18 * i, top, .004), (-18 + 19 * i, 1.345, .019), (2 + 17 * i, 1.270 - .002 * i, .020), (20 + 14 * i, z, .012)], w) for i, (z, w) in enumerate(((1.206, .95), (1.194, 1.05), (1.204, .9), (1.186, .9), (1.110, .9)))], .0285, mark=.05, rows=12, split=.50, weights=still, share=.60, hollow=.5)
    add('fringe right', [([(-34 - 18 * i, top, .004), (-36 - 14 * i, 1.345, .016), (-44 - 13 * i, 1.270, .018), (-50 - 12 * i, z, .010)], w) for i, (z, w) in enumerate(((1.212, .95), (1.166, 1.0), (1.098, .9)))], .0250, mark=.15, rows=12, split=.50, weights=still, share=.60, hollow=.5)
    parts.append(Part('whorl', lathe([(.0230, -.0050), (.0190, .0020), (.0090, .0042), (0, .0036)], 12, (0, h.s['middle'], top)), 'hair', 'Hair', still, lambda P, A, N: np.tile(HAIR * .9, (len(P), 1)), proxy=(form, .9)))
    n, _ = lock(g, [(-28, 1.372, .016), (-26, 1.310, .027), (-16, 1.255, .025), (-6, 1.212, .015)], [(0, .003), (.3, .0085), (.7, .0060), (1, .0006)], [(0, .002), (.4, .0045), (1, .0006)], 9, mark=.4); parts.append(Part('loose strand', n, 'hair', 'Hair', still, paint, proxy=(form, .6)))
    return g, parts, paint


def side_lock(g, r, paint):
    """A long thin plait in front of her left ear, closed with a brass ring: its own bones, so that it can swing. Made of beads of hair along a path."""
    path = np.vstack([g.at(a, z, k)[0] for a, z, k in ((58, 1.250, .020), (63, 1.180, .026), (62, 1.100, .024), (58, 1.030, .020), (54, .965, .018), (52, .925, .016))]); net = Net(); m = 46; C = resample(path, m); T = unit(np.gradient(C, axis=0)); S = unit(np.cross(T, [0, -1, 0])); Q = np.cross(S, T); t = np.linspace(0, 1, m); b = np.arange(8) * np.pi / 4; rows = []
    w = np.interp(t, [0, .1, .70, .74, .78, .88, 1], [.006, .0125, .0095, .0060, .0085, .0100, .0010]); plait = (t < .74)
    for i in range(m):
        k = 1 + .16 * np.sin(i * 1.05) * plait[i]; shift = .0026 * np.sin(i * .525) * plait[i]; rows.append(net.add(C[i] + S[i] * shift + S[i] * (w[i] * k * np.cos(b))[:, None] + Q[i] * (w[i] * .72 * k * np.sin(b))[:, None], np.c_[np.full(8, t[i]), np.cos(b) * .8, np.full(8, .5)]))
    net.skin(np.array(rows)); net.cap(rows[0], attr=(0, 0, .5)); net.cap(rows[-1], attr=(1, 0, .5)); cut = [8, 20, 32, 45]; J = C[cut]; names = ['hairSide1', 'hairSide2', 'hairSide3']; r.chain(names, 'head', J)
    form = lambda V: np.c_[V[:, 0], V[:, 1] - .01, (V[:, 2] - 1.20) * .8]
    def braid(P, A, N):
        o = paint(P, A, N); i = A[:, 0] * (m - 1); return blend(o, HAIR_DARK, .8 * step(.25, .0, np.abs(np.sin(i * .525 + A[:, 1] * 1.3 * np.sign(N[:, 1])))) * (A[:, 0] < .72))
    plaitp = Part('side lock', net, 'hair', 'Hair', lambda V: along(V, ['head', *names], [C[2], *J], [.014, .014, .012]), braid, proxy=(form, .25)); i = int(.755 * m); c, d = C[i], T[i]
    return [plaitp, Part('hair ring', lathe([(.0070, -.0065), (.0102, -.0060), (.0108, 0), (.0102, .0060), (.0070, .0065)], 12, c, d), 'cloth', 'Hair', ride(plaitp, c), lambda P, A, N: np.tile(BRASS, (len(P), 1)))]


def scarf(r):
    """Two turns of thick wool, higher behind than in front, and a long tail over her left shoulder blade."""
    parts = []; stripe = lambda P, A, N: blend(blend(np.tile(SCARF, (len(P), 1)), SCARF2, .75 * step(.10, .75, np.sin(np.arctan2(A[:, 1], A[:, 0]) * 2 + .6 * np.sin(np.arctan2(P[:, 0], .010 - P[:, 1]) * 5)) * (A[:, 2] < .5))), SCARF2, (A[:, 2] > .5) * (step(.74, .75, A[:, 0]) * step(.82, .81, A[:, 0]) + step(.87, .88, A[:, 0]) * step(.94, .93, A[:, 0])))
    for j, (rx, ry, z0, tilt, thick, tall, turn) in enumerate(((.073, .070, .996, .014, .0235, .0210, 0.), (.066, .063, 1.024, .020, .0205, .0190, 1.3))):
        net = Net(); q = 28; a = np.linspace(0, 2 * np.pi, q, endpoint=False); m = 12; b = np.arange(m) * 2 * np.pi / m; c = np.c_[rx * np.sin(a), .010 - ry * np.cos(a), z0 - tilt * np.cos(a) + .003 * np.sin(2 * a + turn)]; out = unit(np.c_[np.sin(a), -np.cos(a), np.zeros(q)])
        k = (1 + .10 * np.sin(4 * a + turn))[:, None] * (1 + .10 * np.sin(3 * b + 2.2 * np.sin(a * 2 + turn)[:, None])); ids = net.add(c[:, None] + out[:, None] * (thick * np.cos(b) * k)[..., None] + np.array([0, 0, 1.]) * (tall * np.sin(b) * k)[..., None], np.stack([np.tile(np.cos(b), (q, 1)), np.tile(np.sin(b), (q, 1)), np.zeros((q, m))], -1))
        net.skin(np.vstack([ids, ids[:1]])); parts.append(Part(('scarf', 'scarf upper')[j], net, 'cloth', weights=lambda V, j=j: mix(torso_weights(np.c_[V[:, :2], np.minimum(V[:, 2], .99)]), {'neck': np.ones(len(V))}, (.30, .60)[j]), paint=stripe))
    path = resample([(.028, .075, 1.010), (.046, .102, .990), (.054, .104, .930), (.058, .098, .850), (.062, .112, .770), (.066, .140, .690)], 15); net = Net(); rows = []; t = unit(np.gradient(path, axis=0)); s = unit(np.cross(t, [0, 1, 0])); nn = np.cross(s, t); u = np.linspace(0, 1, 15)
    w = np.interp(u, [0, .12, .5, .93, 1], [.014, .022, .027, .034, .032]); d = np.interp(u, [0, .2, 1], [.014, .0075, .0050])
    for i in range(15):
        q = [(-1, 0), (-.9, .7), (-.35, 1.25), (.35, .8), (.9, .9), (1, 0), (.9, -.7), (0, -1), (-.9, -.7)]; rows.append(net.add([path[i] + s[i] * w[i] * x + nn[i] * (d[i] * y + .004 * np.sin(x * 3 + i * .5)) for x, y in q], np.tile((i / 14, 0, 1), (9, 1))))
    net.skin(np.array(rows)); net.cap(rows[0], attr=(0, 0, 1)); net.cap(rows[-1], attr=(1, 0, 1)); J = path[[1, 5, 9, 14]]; names = ['scarfTail1', 'scarfTail2', 'scarfTail3']; r.chain(names, 'chest', J)
    parts.append(Part('scarf tail', net, 'cloth', weights=lambda V: along(V, ['chest', *names], [path[0] + [0, -.01, .03], *J], [.010, .016, .016]), paint=stripe)); parts.append(fringe_of(path[-1], t[-1], s[-1], .030, names[-1]))
    return parts


def fringe_of(at, t, s, half, bone):
    net = Net()
    for i, x in enumerate(np.linspace(-1, 1, 6)):
        p = [at + s * half * x * (1 + .12 * k) + t * (-.004 + .022 * k) for k in (0, .5, 1)]; ids = net.add(around(p, [.0042, .0040, .0018], 5)); net.skin(ids); net.cap(ids[0]); net.cap(ids[-1])
    return Part('scarf fringe', net, 'cloth', weights=bone, paint=lambda P, A, N: np.tile(SCARF, (len(P), 1)))


def buttons(cloth):
    out = []; brass = lambda P, A, N: blend(np.tile(BRASS, (len(P), 1)), BRASS * .6, .7 * step(.0016, .0008, np.abs(A[:, 1] - .0024)))
    for i, z in enumerate((.948, .888, .828, .768)):
        p = on_coat(z, -3, -.0005); out.append(Part(f'button {i}', lathe([(.0092, -.003), (.0100, .0005), (.0095, .0028), (.0070, .0030), (.0040, .0042), (0, .0045)], 12, p, unit(on_coat(z, -3, 1) - on_coat(z, -3))), 'cloth', weights=ride(cloth, p), paint=brass))
    return out


def make():
    r = rig(); d = unit(WRIST - ELBOW); r.add('leftHand', 'leftLowerArm', WRIST, WRIST + d * .07, True)
    hp = hands(r); h, parts = face(); c, R, out = h.eye_centre(); r.add('leftEye', 'head', c, c + np.array([0, -.03, 0]), True); b = h.at(h.s['brow'][0], h.s['brow'][1], -.010); r.add('leftBrow', 'head', b, b + np.array([0, -.02, 0]), True)
    g, hp2, paint = hair(h, r); parts += hp2 + side_lock(g, r, paint); c = coat(); parts += [c, shorts(), *buttons(c), *strap(c, r), *scarf(r)]
    for p in [leg(), hp, *boot()]:
        parts += [p, p.mirrored(p.name + ' right')]
    return SimpleNamespace(parts=parts, rig=r, expressions=['blink', 'blinkLeft', 'blinkRight', 'aa', 'ih', 'ou', 'ee', 'oh', 'happy', 'angry', 'sad', 'relaxed', 'surprised'],
                           materials={'face': False, 'skin': False, 'hair': False, 'cloth': False, 'line': False, 'line brow': False, 'eye white': True, 'eye iris': True, 'mouth teeth': True, 'mouth tongue': True})
