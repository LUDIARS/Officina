"""A small courier, made up for this skill: 1.42 m with hair, about five heads, short coat with a wide hem, scarf, shorts, boots.
The drawing is made by courier_sheet.py; compare the two with scripts/views.py."""
import numpy as np
from types import SimpleNamespace
from charkit.atlas import blend, rgb
from charkit.body import extend, hand, hand_weights, ring, split_legs, around
from charkit.hair import Guide, cap, lock
from charkit.head import Head
from charkit.mesh import Net, Part, bump, curve, resample, spread, step, unit, window
from charkit.rig import Rig, along, mix, ride, share

SKIN, BLUSH, LIPS, MOUTH = rgb('FBE3D0'), rgb('F2A79A'), rgb('B5665E'), rgb('7A2F3A')
HAIR, HAIR_TIP, HAIR_DARK = rgb('C9694A'), rgb('E8A56F'), rgb('A04C3C')
COAT, COAT_DARK, TRIM, LINING = rgb('2F6F78'), rgb('245761'), rgb('F0E4CC'), rgb('D9A441')
SHORTS, BOOT, SOLE, SCARF, SCARF2, BRASS = rgb('3B3F5C'), rgb('8A5A3C'), rgb('4A342C'), rgb('E0A93B'), rgb('C98A2B'), rgb('D8B45A')
BROW, LASH = rgb('7E3A30'), rgb('3A2026')

SHOULDER, ELBOW, WRIST = np.array([.112, .004, 1.012]), np.array([.224, .010, .895]), np.array([.326, -.004, .792])
HIP, KNEE, ANKLE, BALL, TOE = np.array([.056, .004, .700]), np.array([.060, .000, .405]), np.array([.062, .012, .085]), np.array([.064, -.062, .022]), np.array([.066, -.105, .022])
SPINE = [(0, .006, .735), (0, .004, .800), (0, .008, .890), (0, .012, 1.045), (0, .010, 1.098)]                       # hips, spine, chest, neck, head


def rig():
    r = Rig(); S = SPINE
    r.add('hips', None, S[0], S[1]); r.chain(['spine', 'chest'], 'hips', S[1:4]); r.add('neck', 'chest', S[3], S[4]); r.add('head', 'neck', S[4], (0, .010, 1.38))
    r.add('leftShoulder', 'chest', (.030, .008, 1.030), SHOULDER, True)
    r.chain(['leftUpperArm', 'leftLowerArm'], 'leftShoulder', [SHOULDER, ELBOW, WRIST], True)
    r.chain(['leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes'], 'hips', [HIP, KNEE, ANKLE, BALL, TOE], True)
    for name, y0, y1 in (('leftCoatFront', -.090, -.112), ('leftCoatBack', .084, .104)):           # the hem has its own bones, hinged at the belt line: with the
        r.add(name, 'hips', (.058, y0, .785), (.078, y1, .645), True)                                  # thigh's weights alone it would turn up like a board when she sits
    return r


def torso_weights(V):
    w = along(V, ['hips', 'spine', 'chest'], SPINE[:4], [.022, .028])
    n = step(1.040, 1.068, V[:, 2]) * step(.075, .050, np.hypot(V[:, 0], V[:, 1]))
    return mix(w, {'neck': np.ones(len(V))}, n * .6)


def coat():
    """Body and sleeves in one net: the sleeve grows out of a hole in the side of the body, so the shoulder has loops and no seam."""
    net = Net(); n = 24
    fold = lambda z: step(.86, .66, z)                                                            # the coat hangs in soft folds from the waist down
    rows = [(1.056, .052, .040, .050), (1.050, .072, .047, .056), (1.038, .100, .060, .062), (1.008, .116, .071, .066), (.972, .118, .078, .068), (.934, .113, .080, .067),     # z, half width, front, back
            (.890, .106, .077, .066), (.845, .104, .075, .067), (.795, .113, .080, .074), (.742, .129, .092, .086), (.690, .147, .106, .099), (.645, .163, .118, .110),
            (.639, .164, .119, .111), (.640, .158, .113, .105), (.690, .140, .100, .093)]
    ids = np.array([net.add(ring(0, .006, z, w, f, b, n, 2.15), np.c_[np.full(n, i), np.full(n, z), np.zeros(n)]) for i, (z, w, f, b) in enumerate(rows)])
    a = np.arange(n) * 2 * np.pi / n
    for p, (z, *_) in zip(net.p, rows):
        k = 1 + .030 * fold(z) * np.cos(6 * a) * (1 - .8 * bump(np.sin(a / 2), .18)); p[:, 0] *= k; p[:, 1] = .006 + (p[:, 1] - .006) * k         # flat in front, for the buttons
    L, cl = window(ids, 2, 5, 4, 8); R, cr = window(ids, 2, 5, n - 8, n - 4); net.skin(ids, skip=cl | cr)
    t = np.array([.16, .34, .55, .78, .92, 1.0, 1.08, 1.24, 1.50, 1.76, 1.90, 1.92, 1.90, 1.72])                                                   # 0 shoulder, 1 elbow, 2 wrist
    r = np.array([.050, .0455, .042, .0395, .0385, .0380, .0380, .0385, .0405, .0440, .0465, .0462, .0425, .0400])
    on = lambda t, m: np.where(t[:, None] < 1, (SHOULDER + (ELBOW - SHOULDER) * t[:, None]), ELBOW + (WRIST - ELBOW) * (t[:, None] - 1)) * [m, 1, 1]
    arms = []
    for loop, m in ((L, 1), (R, -1)):
        arms.append(extend(net, loop, on(t, m), r, (ELBOW - SHOULDER) * [m, 1, 1], marks=[(0, k, m) for k in t]))
    F = np.array(net.f); V = net.points(); N = len(V); W = torso_weights(V)
    for a, side, m in ((arms[0], 'left', 1), (arms[1], 'right', -1)):
        # how much arm a vertex gets: all of it from the third ring of the sleeve, nothing from two columns away, even in between
        arm = a[3:].ravel(); near = np.zeros(N, bool); near[a.ravel()] = True
        d = np.linalg.norm(V - SHOULDER * [m, 1, 1], axis=1); far = np.flatnonzero(~near & ((d > .092) | (V[:, 0] * m < .045)))
        k = np.clip(spread(N, F, np.r_[arm, far], np.r_[np.ones(len(arm)), np.zeros(len(far))])[:, 0], 0, 1)
        sh = step(.03, .085, V[:, 0] * m) * step(.965, 1.02, V[:, 2])
        W = share(W, 'chest', side + 'Shoulder', .65 * sh * (k < 1))
        W = mix(W, along(V, [side + 'UpperArm', side + 'LowerArm'], [p * [m, 1, 1] for p in (SHOULDER, ELBOW, WRIST)], .020), k)
    hip = W['hips'].copy(); low = step(.805, .745, V[:, 2]); f = step(.055, -.045, V[:, 1]); l = step(-.045, .045, V[:, 0]); W['hips'] = hip * (1 - low)
    for side, own in (('left', l), ('right', 1 - l)):
        W[side + 'CoatFront'], W[side + 'CoatBack'] = hip * low * own * f, hip * low * own * (1 - f)

    def paint(P, A, N_):
        x, y, z = P.T; out = np.tile(COAT, (len(P), 1)); sleeve = np.abs(A[:, 2]) > .5
        ang = np.arctan2(x, .006 - y); out = blend(out, COAT_DARK, .35 * step(.80, .64, z) * ~sleeve)
        out = blend(out, COAT_DARK, .75 * step(-.2, -.9, np.cos(6 * ang)) * fold(z) * ~sleeve * (1 - bump(np.sin(ang / 2), .12)))
        front = ~sleeve & (y < 0)
        out = blend(out, TRIM, front * step(.0105, .0095, np.abs(x)) * (z > .6420))
        out = blend(out, COAT_DARK, front * step(.0135, .0130, np.abs(x)) * step(.0105, .0110, np.abs(x)))
        out = blend(out, TRIM, ~sleeve * step(.6435, .6445, z) * step(.6605, .6595, z))
        out = blend(out, COAT_DARK, ~sleeve * step(.6590, .6600, z) * step(.6635, .6625, z))
        out = blend(out, TRIM, sleeve * step(1.72, 1.73, A[:, 1]))
        out = blend(out, COAT_DARK, sleeve * step(1.695, 1.70, A[:, 1]) * step(1.735, 1.73, A[:, 1]))
        out = blend(out, LINING, ~sleeve & (A[:, 0] > 12.5))
        pocket = front * (np.abs(np.abs(x) - .070) < .026) * (np.abs(z - .742 + .10 * (np.abs(x) - .07)) < .0032)
        return blend(out, COAT_DARK, pocket)
    return Part('coat', net, 'cloth', weights=W, paint=paint, sharp=[(ids[12, c], ids[12, (c + 1) % n]) for c in range(n)])


def collar():
    """A standing collar that leans outward; thickness comes from a second row inside."""
    net = Net(); n = 24; rows = []
    for z, w, f, b in ((1.050, .060, .046, .054), (1.062, .054, .046, .050), (1.076, .056, .050, .050), (1.0785, .0545, .0485, .0485), (1.074, .051, .045, .046), (1.060, .047, .040, .046)):
        rows.append(net.add(ring(0, .008, z, w, f, b, n), np.c_[np.full(n, z), np.zeros((n, 2))]))
    net.skin(np.array(rows))
    return Part('collar', net, 'cloth', weights=torso_weights, paint=lambda P, A, N: np.tile(TRIM, (len(P), 1)))


def shorts():
    net = Net(); n = 20; rows = []
    for z, w, f, b in ((.780, .096, .068, .062), (.745, .106, .075, .074), (.710, .114, .080, .082), (.680, .117, .083, .087), (.655, .117, .082, .085)):
        rows.append(net.add(ring(0, .006, z, w, f, b, n, 2.1)))
    ids = np.array(rows); net.skin(ids); L, R = split_legs(net, ids[-1], drop=.010, depth_points=2); legs = []
    for loop, m in ((L, 1), (R, -1)):
        C = np.array([(.058 + .003 * k, .004, z) for k, z in enumerate((.632, .600, .560, .525, .508, .505, .508, .540))]) * [m, 1, 1]
        a = extend(net, loop, C, [.0580, .0585, .0605, .0625, .0632, .0625, .0600, .0555], (0, 0, -1), depth=[.0760, .0755, .0740, .0725, .0715, .0705, .0680, .0620], marks=[(1, z, 0) for z in C[:, 2]]); legs.append(a)
    V = net.points(); W = {'hips': np.ones(len(V))}; F = np.array(net.f); N = len(V)
    for a, side in ((legs[0], 'left'), (legs[1], 'right')):
        arm = a[3:].ravel(); own = np.zeros(N, bool); own[a.ravel()] = True; m = 1 if side == 'left' else -1
        far = np.flatnonzero(~own & ((V[:, 2] > .735) | (V[:, 0] * m < -.004)))
        k = np.clip(spread(N, F, np.r_[arm, far], np.r_[np.ones(len(arm)), np.zeros(len(far))])[:, 0], 0, 1)
        W = mix(W, {side + 'UpperLeg': np.ones(N)}, k)
    return Part('shorts', net, 'cloth', weights=W, paint=lambda P, A, N: blend(np.tile(SHORTS, (len(P), 1)), TRIM * .9, (A[:, 0] > .5) * step(.5185, .5175, P[:, 2]) * step(.512, .5125, P[:, 2])))


def leg():
    """Only what shows between shorts and boots, plus a hand's width under each: nothing hidden that could come through."""
    z = np.array([.575, .530, .490, .455, .432, .410, .388, .365, .335, .300, .262, .230]); net = Net()
    c = curve([(.70, .056, .004), (.405, .0605, -.002), (.085, .062, .012)])(z); r = curve([(.60, .0500), (.50, .0455), (.44, .0400), (.405, .0385), (.37, .0370), (.31, .0395), (.23, .036)])(z)
    a = around(np.c_[c, z], r, 14, up=(0, 1, 0)); a[..., 1] -= .0035 * bump(z - .412, .020)[:, None] * np.clip(-(a[..., 1] - c[:, 1:2]) / .03, 0, 1)            # knee cap
    ids = net.add(a); net.skin(ids)
    return Part('leg', net, 'skin', weights=lambda V: along(V, ['leftUpperLeg', 'leftLowerLeg'], [HIP, KNEE, ANKLE], .022), paint=lambda P, A, N: blend(np.tile(SKIN, (len(P), 1)), BLUSH, .35 * bump(P[:, 2] - .408, .018) * (P[:, 1] < 0)))


def boot():
    """Rings go down the shaft, tilt at the ankle and run to the toe; the heel lies on the outside of the bend."""
    path = [  # centre y, z, half width, half depth (along the ring), tilt in degrees
        (.004, .262, .0500, .0520, 0), (.005, .282, .0520, .0540, 0), (.006, .285, .0560, .0580, 0), (.006, .276, .0565, .0585, 0), (.008, .225, .0500, .0520, 0), (.010, .170, .0440, .0470, 0), (.010, .125, .0420, .0475, 3),
        (.004, .095, .0425, .0555, 14), (-.004, .072, .0435, .0630, 32), (-.022, .058, .0450, .0540, 54), (-.048, .048, .0480, .0420, 72), (-.076, .040, .0500, .0330, 83), (-.103, .033, .0465, .0260, 90), (-.123, .029, .0350, .0190, 94)]
    net = Net(); n = 16; a = np.arange(n) * 2 * np.pi / n; rows = []
    for y, z, w, d, t in path:
        t = np.radians(t); f = np.array([0, -np.cos(t), np.sin(t)]); q = np.array([0, y, z]) + np.array([1, 0, 0]) * (w * np.sin(a))[:, None] + f * (d * np.cos(a))[:, None]
        q[:, 2] = np.maximum(q[:, 2], .014); rows.append(net.add(q + [.062, 0, 0], np.c_[np.full(n, z), np.zeros((n, 2))]))
    net.skin(np.array(rows)); net.cap(rows[-1])
    W = lambda V: along(V, ['leftLowerLeg', 'leftFoot', 'leftToes'], [KNEE, ANKLE + [0, 0, .02], BALL, TOE], [.022, .012])
    def paint(P, A, N):
        o = np.tile(BOOT, (len(P), 1)); z = P[:, 2]
        o = blend(o, BOOT * .72, step(.20, .03, z) * .55); o = blend(o, TRIM, step(.2585, .2595, z))
        strap = np.abs(z - .118 - .35 * (P[:, 1] + .01)) < .0085
        return blend(o, SOLE * 1.15, strap * (P[:, 1] < .2))
    up = Part('boot', net, 'cloth', weights=W, paint=paint)
    net = Net(); c = curve([(0, .0385), (35, .0420), (70, .0440), (100, .0430), (140, .0380), (180, .0330)]); deg = np.degrees(np.minimum(a, 2 * np.pi - a))
    y0 = -.036; front, back = .100, .092
    out = np.c_[np.sin(a) * np.where(np.cos(a) > 0, .0535, .0455), y0 - np.where(np.cos(a) > 0, front, back) * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .9]; rows = []
    for k, z in ((.90, .026), (1, .0245), (1.015, .018), (1.0, .0015), (.95, 0), (.45, 0)):
        rows.append(net.add(np.c_[out[:, 0] * k + .062, y0 + (out[:, 1] - y0) * k, np.full(n, z)]))
    net.skin(np.array(rows)); net.cap(rows[-1])
    return [up, Part('sole', net, 'cloth', weights=W, paint=lambda P, A, N: np.tile(SOLE, (len(P), 1)))]


def hands(r):
    net = Net(); d = unit(WRIST - ELBOW); down = unit(np.array([-.72, .0, -.70])); J, _ = hand(net, WRIST + d * .012, d, down, 1.0)
    for f, j in J.items():
        names = ['leftThumb' + s for s in ('Metacarpal', 'Proximal', 'Distal')] if f == 'Thumb' else ['left' + f + s for s in ('Proximal', 'Intermediate', 'Distal')]
        r.chain(names, 'leftHand', j, True)
    V = net.points(); A = np.concatenate(net.a)
    W = hand_weights(V, A, J, (ELBOW, WRIST + d * .004))
    tip = lambda P, A, N: blend(np.tile(SKIN, (len(P), 1)), BLUSH, .45 * step(.70, 1, A[:, 1]) * (A[:, 0] > .9) + .12)
    return Part('hand', net, 'skin', weights=W, paint=tip)


def face():
    h = Head(); net = h.build(); K = h.expressions(); parts = []
    w = lambda V: (lambda k: {'head': 1 - k, 'neck': k})(step(1.110, 1.080, V[:, 2]) * step(-.075, -.030, V[:, 1]))
    ex, ez, rx, up, dn = h.s['eye']; mz, mw, _ = h.s['mouth']
    def paint(P, A, N):
        x, y, z = P.T; o = np.tile(SKIN, (len(P), 1)); f = (y < .02)
        o = blend(o, BLUSH, f * .55 * bump(np.abs(x) - .058, .014) * bump(z - 1.155, .0085))
        o = blend(o, BLUSH, .35 * bump(x, .005) * bump(z - h.s['nose'][0], .005) * f)
        o = blend(o, SKIN * [.96, .87, .86], step(1.100, 1.090, z) * step(-.080, -.055, y))
        lid = step(.70, .92, A[:, 2]) * (A[:, 2] < 1.5) * f
        o = blend(o, blend(SKIN * [.96, .86, .88], LASH, step(-.25, .15, A[:, 0] - .25 * np.maximum(0, A[:, 1]) - .70 * np.maximum(0, -A[:, 1]))), lid * (z > 1.165)); o = blend(o, LIPS, lid * (z < 1.16))
        return blend(o, MOUTH, step(1.2, 1.9, A[:, 2]))
    form = lambda V: np.c_[V[:, 0] / .104 ** 2, (V[:, 1] - .01) / .110 ** 2, (V[:, 2] - 1.19) / .15 ** 2]
    keep = lambda V: .80 * step(1.078, 1.094, V[:, 2])
    parts.append(Part('face', net, 'face', 'Face', w, paint, K, proxy=(form, keep), density=2.2))
    white, iris = h.eyeballs(); eye = dict(group='Face', weights='leftEye', density=2.2)
    parts.append(Part('eye white', white, 'eye white', paint=lambda P, A, N: blend(np.tile(rgb('FBF6F2'), (len(P), 1)), rgb('B9A4B6'), step(.15, .80, A[:, 1]) * .8), **eye))
    def iris_paint(P, A, N):
        u, v = A[:, 0] * np.sign(P[:, 0]), A[:, 1]; r = np.hypot(u, v); o = blend(rgb('2E8C86'), rgb('8FD9B8'), step(.35, -.85, v)[:, None] * np.ones((1, 1)))
        o = blend(o, rgb('174B55'), step(.10, .95, v) * .9); o = blend(o, rgb('123A44'), step(.86, .93, r)); o = blend(o, rgb('102F3A'), step(.44, .40, np.hypot(u, (v - .02) * .92)))
        o = blend(o, rgb('D8F7E4'), .75 * step(.20, .12, np.abs(np.hypot(u, v + .05) - .66)) * step(-.30, -.55, v))
        o = blend(o, np.ones(3), step(.26, .22, np.hypot(u + .34, (v - .42) * .85))); return blend(o, np.ones(3), .9 * step(.13, .10, np.hypot(u - .36, v + .42)))
    parts.append(Part('iris', iris, 'eye iris', paint=iris_paint, **{**eye, 'density': 6}))
    ink = lambda c: (lambda P, A, N: np.tile(c, (len(P), 1)))
    left = {k: v for k, v in K.items() if k not in ('blinkRight',)}
    n, k = h.lash(left); parts.append(Part('lash', n, 'line', 'Face', 'head', ink(LASH), k))
    n, k = h.brow(); parts.append(Part('brow', n, 'line', 'Face', 'head', ink(BROW), k))
    parts.append(Part('ear', h.ear(), 'face', 'Face', 'head', lambda P, A, N: blend(np.tile(SKIN, (len(P), 1)), BLUSH, .5 * A[:, 2])))
    both = parts + [p.mirrored(p.name + ' right') for p in parts[1:]]
    n, k = h.teeth(); both.append(Part('teeth', n, 'mouth teeth', 'Face', 'head', ink(rgb('FFF9F0')), k)); both.append(Part('tongue', h.tongue(), 'mouth tongue', 'Face', 'head', ink(rgb('D9727A'))))
    return h, both


def hair(h, r):
    g = Guide(h, puff=.016, hang=1.0, flare=.25); parts = []
    form = lambda V: np.c_[V[:, 0], V[:, 1] - .01, (V[:, 2] - 1.20) * .8]
    def paint(P, A, N):
        o = blend(np.tile(HAIR, (len(P), 1)), HAIR_TIP, step(.55, 1, A[:, 0]) * .75); o = blend(o, HAIR_DARK, step(.20, 0, A[:, 0]) * .25)
        q = np.abs(A[:, 1] - .2) / .8; m = A[:, 2] * 40; d = P[:, 2] - 1.318 - .010 * q ** 2 - .0050 * np.sin(m); tall = (.0012 + .0150 * np.maximum(0, 1 - q)) * (.40 + .60 * np.sin(m * 2.3) ** 2)            # one patch of light per lock; height and size differ, or it looks like a crown
        return blend(o, rgb('F6C796'), .85 * step(1.12, .88, np.abs(d) / tall) * (tall > .0022) * (A[:, 2] < .5))
    base = lambda P, A, N: blend(np.tile(HAIR * .86, (len(P), 1)), HAIR * [.52, .46, .55], A[:, 2] * 2)
    hw = lambda V: {'head': np.ones(len(V))}
    parts.append(Part('undercoat', cap(g, [(0, 1.318), (35, 1.300), (62, 1.255), (80, 1.215), (100, 1.170), (130, 1.120), (180, 1.100)]), 'hair', 'Hair', hw, base, proxy=(form, .9)))
    W = lambda w0, w1: [(0, w0 * .55), (.25, w0), (.60, w1), (.88, w1 * .55), (1, .0012)]; H = [(0, .003), (.3, .0060), (.7, .0050), (1, .0008)]
    rnd = np.random.default_rng(3)
    def add(name, path, w, thick=H, weights=hw, rows=9, **k):
        mark = .45 * rnd.random(); n, C = lock(g, path, w, thick, rows, mark=mark, **k); parts.append(Part(name, n, 'hair', 'Hair', weights, paint, proxy=(form, .72))); return C
    # back: two layers, the lower one first
    for i, a in enumerate(np.linspace(-150, 150, 8)):
        d = a if a else .1; add(f'nape {i}', [(180 + d * .55, 1.300, -.004), (180 + d * .62, 1.200, -.001), (180 + d * .66, 1.130, .001), (180 + d * .66, 1.080 + .004 * (i % 2), -.004)], W(.026, .024))
    for i, a in enumerate((-102, -68, -34, 0, 34, 68, 102)):
        add(f'back {i}', [(180 + a * .5, 1.3908, .001 + .0013 * (i % 3)), (180 + a * .9, 1.300, .006), (180 + a * .95, 1.190, .0085), (180 + a * .93, 1.098 + .006 * (i % 2), .003)], W(.030, .031))
    # sides: over the ear and in front of it
    for s in (1, -1):
        add(f'side a {s}', [(s * 60, 1.3908, .003), (s * 92, 1.290, .0075), (s * 97, 1.190, .008), (s * 92, 1.088, .004)], W(.026, .027))
        add(f'side b {s}', [(s * 40, 1.3908, .004), (s * 70, 1.290, .0090), (s * 76, 1.200, .0070), (s * 70, 1.112, .001)], W(.021, .018))
    # fringe: parted on the character's right, tips above the eyes, gaps so that the brows can be read
    for i, (root, mid, tip, z, w, lift) in enumerate(((-30, -62, -70, 1.190, .021, .0075), (-22, -40, -50, 1.216, .025, .0095), (-14, -20, -31, 1.231, .020, .0080), (-6, -3, -12, 1.222, .024, .0105),
                                                      (4, 13, 6, 1.237, .016, .0080), (12, 30, 24, 1.219, .025, .0100), (24, 50, 48, 1.203, .022, .0080))):
        add(f'fringe {i}', [(root, 1.3908, .0045 + .0012 * (i % 3)), (root * .4 + mid * .6, 1.338, lift), (mid, 1.280, lift), (mid * .6 + tip * .4, 1.246, lift * .8), (tip, z, lift * .4)],
            [(0, w * .6), (.3, w), (.62, w * .92), (.86, w * .55), (1, .0010)], hollow=.6)
    # one short strand that stands up from the crown
    p = resample([(.006, .020, 1.380), (.010, .016, 1.402), (.024, .002, 1.418), (.044, -.012, 1.415)], 8); net = Net(); q = around(p, [.007, .0075, .0078, .0072, .006, .0045, .0028, .0010], 6, depth=[.004, .004, .004, .0035, .003, .0025, .002, .001])
    ids = net.add(q, np.stack([np.repeat(np.linspace(0, 1, 8)[:, None], 6, 1), np.ones((8, 6)), np.ones((8, 6))], -1)); net.skin(ids); net.cap(ids[0]); net.cap(ids[-1], attr=(1, 1, 1)); parts.append(Part('crown strand', net, 'hair', 'Hair', hw, paint))
    return g, parts


def side_lock(g, r, paint_from):
    """The long lock in front of the left ear with a brass ring: its own bones, so that it can swing."""
    path = [(40, 1.380, .006), (70, 1.290, .014), (74, 1.190, .0135), (66, 1.080, .012), (60, 1.000, .010)]
    n, C = lock(g, path, [(0, .008), (.25, .014), (.62, .012), (.74, .0085), (.80, .012), (.92, .010), (1, .0012)], [(0, .004), (.3, .008), (.74, .0065), (.85, .008), (1, .0010)], rows=14, mark=1.)
    P = resample(C, 41); cut = [14, 22, 30, 40]; J = P[cut]; names = ['hairSide1', 'hairSide2', 'hairSide3']; r.chain(names, 'head', J)
    w = lambda V: along(V, ['head', *names], [P[4], *J], [.014, .014, .012])
    lockp = Part('side lock', n, 'hair', 'Hair', w, paint_from, proxy=((lambda V: np.c_[V[:, 0], V[:, 1] - .01, (V[:, 2] - 1.20) * .8]), .35))
    i = int(.755 * 40); c, t = P[i], unit(P[i + 1] - P[i - 1]); net = Net(); rows = []
    for k, q in ((-.007, .0100), (-.006, .0122), (.006, .0122), (.007, .0100)):
        rows.append(around([c + t * (k - .001), c + t * k, c + t * (k + .001)], q, 12, up=(0, 1, 0), depth=q * .86)[1])
    rows.append(rows[0]); ids = np.array([net.add(x) for x in rows[:-1]]); net.skin(np.vstack([ids, ids[:1]]))
    return [lockp, Part('hair ring', net, 'cloth', 'Hair', ride(lockp, c), lambda P, A, N: np.tile(BRASS, (len(P), 1)))]


def scarf(r):
    net = Net(); a = np.linspace(0, 2 * np.pi, 20, endpoint=False); c = np.c_[.066 * np.sin(a), .006 - .060 * np.cos(a), 1.054 - .010 * np.cos(a) + .003 * np.sin(3 * a)]; m = 10; b = np.arange(m) * 2 * np.pi / m
    out = unit(np.c_[np.sin(a), -np.cos(a), np.zeros(20)]); fold = 1 + .10 * np.sin(5 * a)
    ids = net.add(c[:, None] + out[:, None] * (.0170 * np.cos(b) * fold[:, None])[..., None] + np.array([0, 0, 1.]) * (.0185 * np.sin(b) * fold[:, None])[..., None], np.stack([np.repeat(a[:, None], m, 1), np.tile(b, (20, 1)), np.zeros((20, m))], -1))
    net.skin(np.vstack([ids, ids[:1]]))
    stripe = lambda P, A, N: blend(np.tile(SCARF, (len(P), 1)), SCARF2, .7 * step(.15, .35, np.sin(A[:, 1] + .5)) * (A[:, 2] < .5) + (A[:, 2] > .5) * (step(.80, .81, A[:, 0]) * step(.88, .87, A[:, 0]) + step(.91, .92, A[:, 0])))
    loop = Part('scarf', net, 'cloth', weights=lambda V: mix(torso_weights(V), {'neck': np.ones(len(V))}, .35), paint=stripe)
    # the tail hangs over the back on the character's left
    path = resample([(.030, .070, 1.066), (.040, .092, 1.045), (.045, .098, .990), (.048, .098, .920), (.050, .103, .840)], 13); net = Net(); rows = []; t = unit(np.gradient(path, axis=0)); s = unit(np.cross(t, [0, 1, 0])); nn = np.cross(s, t)
    w = np.interp(np.linspace(0, 1, 13), [0, .15, .5, 1], [.013, .019, .023, .027]); d = np.interp(np.linspace(0, 1, 13), [0, .2, 1], [.012, .006, .0045])
    for i in range(13):
        q = [(-1, 0), (-.9, .7), (0, 1), (.9, .7), (1, 0), (.9, -.7), (0, -1), (-.9, -.7)]
        rows.append(net.add([path[i] + s[i] * w[i] * x + nn[i] * d[i] * y for x, y in q], np.tile((i / 12, 0, 1), (8, 1))))
    net.skin(np.array(rows)); net.cap(rows[0], attr=(0, 0, 1)); net.cap(rows[-1], attr=(1, 0, 1)); J = path[[1, 5, 9, 12]]; names = ['scarfTail1', 'scarfTail2', 'scarfTail3']; r.chain(names, 'chest', J)
    return [loop, Part('scarf tail', net, 'cloth', weights=lambda V: along(V, ['chest', *names], [path[0] + [0, -.01, .03], *J], [.010, .014, .014]), paint=stripe)]


def buttons(cloth):
    out = []
    for i, z in enumerate((1.010, .940, .870, .800)):
        y = float(curve([(1.058, -.041), (1.038, -.054), (1.008, -.065), (.972, -.072), (.934, -.074), (.890, -.071), (.845, -.069), (.795, -.074)])(z)); net = Net(); a = np.arange(10) * 2 * np.pi / 10; rows = []
        for k, d in ((1, -.002), (1, .0022), (.8, .0036)):
            rows.append(net.add(np.c_[.0085 * k * np.cos(a), np.full(10, y - d), z + .0085 * k * np.sin(a)]))
        net.skin(np.array(rows)); net.cap(rows[-1]); w = ride(cloth, (0, y, z))
        out.append(Part(f'button {i}', net, 'cloth', weights=w, paint=lambda P, A, N: np.tile(BRASS, (len(P), 1))))
    return out


def make():
    r = rig(); d = unit(WRIST - ELBOW); r.add('leftHand', 'leftLowerArm', WRIST, WRIST + d * .07, True)
    hp = hands(r); h, parts = face(); c, R, out = h.eye_centre(); r.add('leftEye', 'head', c, c + np.array([0, -.03, 0]), True)
    g, hp2 = hair(h, r); parts += hp2 + side_lock(g, r, hp2[1].paint)
    c = coat(); parts += [c, collar(), shorts(), *buttons(c), *scarf(r)]
    for p in [leg(), hp, *boot()]:
        parts += [p, p.mirrored(p.name + ' right')]
    return SimpleNamespace(parts=parts, rig=r, expressions=['blink', 'blinkLeft', 'blinkRight', 'aa', 'ih', 'ou', 'ee', 'oh', 'happy', 'angry', 'sad', 'relaxed', 'surprised'],
                           materials={'face': False, 'skin': False, 'hair': False, 'cloth': False, 'line': False, 'eye white': True, 'eye iris': True, 'mouth teeth': True, 'mouth tongue': True})
