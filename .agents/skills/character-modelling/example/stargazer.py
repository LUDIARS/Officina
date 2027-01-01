"""The stargazer, 1.50 m with hair, 5.5 heads. Made by an independent agent from the text of this skill and a few lines of description,
to try it out; later the helpers it had to write itself moved into the kit. The drawing is made by stargazer_sheet.py."""
import numpy as np
from types import SimpleNamespace
from charkit.atlas import blend, rgb
from charkit.body import extend, hand, hand_weights, ring, split_legs
from charkit.hair import Guide, cap, lock, rim
from charkit.head import DEFAULT, Head
from charkit.mesh import Net, Part, bump, curve, other_side, spread, step, unit, window
from charkit.rig import Rig, along, mix, share, take

SKIN, BLUSH, LIPS, MOUTH = rgb('FBE6DA'), rgb('F0A09C'), rgb('B5665E'), rgb('7A2F45')
HAIR, HAIR_TIP, HAIR_DARK, SHINE = rgb('2F4076'), rgb('4A62A6'), rgb('1D2850'), rgb('6C88CC')
DRESS, FOLD, BAND, LINING, CAPE, TRIM = rgb('D2C5EA'), rgb('B3A2D8'), rgb('7C68AC'), rgb('9787BE'), rgb('F8F6FB'), rgb('8F7FBE')
SOCK, SOCK_DARK, SHOE, SOLE, SHORTS = rgb('8E909C'), rgb('747682'), rgb('34323C'), rgb('1B1A20'), rgb('6F659A')
BROW, LASH = rgb('26305C'), rgb('1E1C38')

SHOULDER, ELBOW, WRIST = np.array([.114, .006, 1.115]), np.array([.268, .013, .963]), np.array([.405, -.002, .824])
HIP, KNEE, ANKLE, BALL, TOE = np.array([.064, .004, .765]), np.array([.067, .000, .430]), np.array([.066, .012, .085]), np.array([.066, -.072, .020]), np.array([.066, -.115, .020])
SPINE = [(0, .006, .795), (0, .004, .860), (0, .006, .965), (0, .012, 1.165), (0, .012, 1.2225)]          # hips, spine, chest, neck, head
K = .935                                                                                               # head of the sheet against the kit's 0.275 m
up_to = lambda z: 1.320 + (z - 1.20) * K
HINGE, HALF, HEM = .835, .525, .438
FAN = {'SkirtFront': 22.5, 'SkirtSideFront': 67.5, 'SkirtSideBack': 112.5, 'SkirtBack': 157.5}
flat = lambda c: (lambda P, A, N: np.tile(c, (len(P), 1)))
mirror = np.array([-1, 1, 1.])

# z, half width, front, back of the dress from shoulder to hem, as measured
DRESS_ROWS = [(1.162, .078, .043, .050), (1.152, .100, .053, .060), (1.128, .1165, .066, .069), (1.100, .1205, .0735, .072), (1.075, .1210, .0765, .072), (1.048, .1195, .0775, .071), (1.010, .1155, .0755, .069),
              (.975, .1085, .0715, .065), (.940, .1035, .067, .061), (.905, .1055, .071, .068), (.865, .1130, .079, .083), (.820, .1250, .087, .098), (.765, .1385, .100, .111), (.700, .1540, .116, .126), (.640, .1665, .129, .141),
              (.580, .1790, .142, .154), (.525, .1900, .153, .165), (.480, .1980, .163, .174), (.449, .2030, .1685, .180), (.439, .2040, .1700, .1815), (.438, .2025, .1685, .180), (.449, .2000, .166, .1775), (.490, .1930, .158, .169)]
skirt_at = curve([r for r in DRESS_ROWS[:20]])


def rig():
    r = Rig(); S = SPINE
    r.add('hips', None, S[0], S[1]); r.chain(['spine', 'chest'], 'hips', S[1:4]); r.add('neck', 'chest', S[3], S[4]); r.add('head', 'neck', S[4], (0, .012, 1.48))
    r.add('leftShoulder', 'chest', (.030, .010, 1.135), SHOULDER, True)
    r.chain(['leftUpperArm', 'leftLowerArm'], 'leftShoulder', [SHOULDER, ELBOW, WRIST], True)
    r.chain(['leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes'], 'hips', [HIP, KNEE, ANKLE, BALL, TOE], True)
    for name, deg in FAN.items():
        p = []
        for z in (HINGE, HALF, HEM):
            w, f, b = skirt_at(z); a = np.radians(deg); p.append((w * np.sin(a), .002 - (f if deg < 90 else b) * np.cos(a), z))
        r.chain([f'left{name}{k}' for k in (1, 2)], 'hips', p, True)
    for name, pts in HAIR_BONES.items():
        r.chain([f'{name}{k}' for k in (1, 2)], 'head', pts, name.startswith('left'))
    return r


def torso_weights(V):
    w = along(V, ['hips', 'spine', 'chest'], SPINE[:4], [.022, .030])
    return mix(w, {'neck': np.ones(len(V))}, .6 * step(1.155, 1.180, V[:, 2]) * step(.085, .050, np.hypot(V[:, 0], V[:, 1])))


def body(r):
    """Shoulders, arms and hands in one net. The bare wrist has no cuff that hides a seam, so the hand is sewn to the arm."""
    net = Net(); n = 24
    rows = [(1.172, .044, .036, .040), (1.164, .066, .041, .047), (1.153, .094, .050, .056), (1.138, .1075, .058, .062), (1.120, .1125, .064, .065), (1.098, .1150, .068, .066), (1.072, .1150, .071, .066), (1.040, .1125, .0715, .065), (1.005, .1080, .069, .063), (.970, .1030, .065, .059)]
    ids = np.array([net.add(ring(0, .004, z, w, f, b, n, 2.1)) for z, w, f, b in rows])
    L, cl = window(ids, 2, 7, 4, 8); R, cr = window(ids, 2, 7, n - 8, n - 4); net.skin(ids, skip=cl | cr)                       # 18 vertices round the hole, as many as the hand has
    t = np.array([.17, .32, .52, .74, .90, 1.0, 1.10, 1.26, 1.48, 1.72, 1.88])
    rad = np.array([.0425, .0390, .0355, .0325, .0305, .0300, .0308, .0328, .0308, .0245, .0198]); dep = np.array([.0420, .0385, .0350, .0325, .0310, .0308, .0315, .0325, .0300, .0245, .0212])
    on = lambda m: np.where(t[:, None] < 1, SHOULDER + (ELBOW - SHOULDER) * t[:, None], ELBOW + (WRIST - ELBOW) * (t[:, None] - 1)) * [m, 1, 1]
    arms = [extend(net, loop, on(m), rad, (ELBOW - SHOULDER) * [m, 1, 1], depth=dep, marks=[(0, 0, k) for k in t]) for loop, m in ((L, 1), (R, -1))]
    d = unit(WRIST - ELBOW); r.add('leftHand', 'leftLowerArm', WRIST, WRIST + d * .07, True)
    one = Net(); J, palm = hand(one, WRIST + d * .012, d, np.array([-.72, 0, -.70]), 1.0); Vh, Ah = one.points(), np.concatenate(one.a)
    for f, j in J.items():
        r.chain([f'left{f}{s}' for s in (('Metacarpal', 'Proximal', 'Distal') if f == 'Thumb' else ('Proximal', 'Intermediate', 'Distal'))], 'leftHand', j, True)
    hands = []
    for (a, m) in zip(arms, (1, -1)):
        at = net.add(Vh * [m, 1, 1], Ah); net.f += [[int(x + at[0]) for x in f] for f in one.f]; net.t += [[(u + (m > 0) * 2 + 3, v) for u, v in q] for q in one.t]; hands.append(at)
        e = a[-1]; P = net.points(); best = min((np.linalg.norm(P[at[palm[0]]][(np.arange(18) * s + k) % 18] - P[e], axis=1).sum(), s, k) for s in (1, -1) for k in range(18))
        net.skin(np.array([e, at[palm[0]][(np.arange(18) * best[1] + best[2]) % 18]]))
    V = net.points(); N = len(V); F = np.array(net.f); W = torso_weights(V); Wh = hand_weights(Vh, Ah, J, (ELBOW, WRIST + d * .004))
    for a, h, side, m in ((arms[0], hands[0], 'left', 1), (arms[1], hands[1], 'right', -1)):
        arm = np.r_[a[3:].ravel(), h]; near = np.zeros(N, bool); near[a.ravel()] = near[h] = True
        q = np.linalg.norm(V - SHOULDER * [m, 1, 1], axis=1); far = np.flatnonzero(~near & ((q > .082) | (V[:, 0] * m < .050)))
        k = np.clip(spread(N, F, np.r_[arm, far], np.r_[np.ones(len(arm)), np.zeros(len(far))])[:, 0], 0, 1)
        sh = step(.03, .085, V[:, 0] * m) * step(1.060, 1.125, V[:, 2]); W = share(W, 'chest', side + 'Shoulder', .65 * sh * (k < 1))
        W = mix(W, along(V, [side + b for b in ('UpperArm', 'LowerArm', 'Hand')], [p * np.array([m, 1, 1]) for p in (SHOULDER, ELBOW, WRIST - d * .002, WRIST + d * .07)], [.017, .010]), k)
        W = {b: np.array(np.broadcast_to(w, N), float) for b, w in W.items()}
        for b in W: W[b][h] = 0
        for b, w in Wh.items():
            b = b if m > 0 else other_side(b); W.setdefault(b, np.zeros(N)); W[b][h] = w
    def paint(P, A, N_):
        o = np.tile(SKIN, (len(P), 1)); finger = A[:, 0] > .9
        o = blend(o, BLUSH, .42 * step(.65, 1, A[:, 1]) * finger); o = blend(o, BLUSH, .13 * bump(A[:, 2] - 1.02, .09) * step(.0, .025, P[:, 1]) * ~finger)
        return blend(o, SKIN * [.96, .87, .88], .8 * step(1.06, 1.09, P[:, 2]) * step(.125, .110, np.abs(P[:, 0])) * (A[:, 2] < .2))
    return Part('body', net, 'skin', weights=W, paint=paint), take(V, W)


def skirt_weights(V):
    """Hips down to the hinge, then eight chains of two bones, shared by the angle around the body."""
    a = np.degrees(np.arctan2(V[:, 0], -(V[:, 1] - .002))) % 360; out = {'hips': step(HINGE - .035, HINGE + .035, V[:, 2])}; down = 1 - out['hips']; low = step(HALF + .045, HALF - .045, V[:, 2])
    for name, deg in FAN.items():
        for side, c in (('left', deg), ('right', 360 - deg)):
            k = np.clip(1 - np.abs((a - c + 180) % 360 - 180) / 45, 0, 1); k = k * k * (3 - 2 * k)
            out[f'{side}{name}1'] = down * k * (1 - low); out[f'{side}{name}2'] = down * k * low
    return out


def dress(skin):
    net = Net(); n = 40; a = np.arange(n) * 2 * np.pi / n; rows = []
    for i, (z, w, f, b) in enumerate(DRESS_ROWS):
        p = ring(0, .002, z, w, f, b, n, 2. + .15 * step(.9, 1.0, z)); fold = step(.90, .50, z)
        k = 1 + fold * .040 * np.cos(10 * a) * .8; p[:, 0] *= k; p[:, 1] = .002 + (p[:, 1] - .002) * k
        p[:, 2] -= .004 * np.cos(2 * a) * step(.60, .45, z)
        rows.append(net.add(p, np.c_[np.full(n, i), np.degrees(a), np.zeros(n)]))
    ids = np.array(rows); L, cl = window(ids, 1, 5, 6, 14); R, cr = window(ids, 1, 5, n - 14, n - 6); net.skin(ids, skip=cl | cr)
    # the window is a rectangle; an armhole is an oval. Its corners go onto the oval, at even angles, and stay on the surface of the dress
    V = net.points(); top = curve([q for q in DRESS_ROWS[:8]])
    for loop, m in ((L, 1), (R, -1)):
        q = V[loop] - [0, .002, 1.100]; ang = np.unwrap(np.arctan2(q[:, 2], q[:, 1])); k = np.linspace(0, 2 * np.pi, len(loop), endpoint=False) * np.sign(ang[-1] - ang[0]); k += (ang - k).mean()
        y, z = .0470 * np.cos(k), 1.100 + np.where(np.sin(k) > 0, .050, .060) * np.sin(k); w = top(z)
        x = w[:, 0] * (1 - np.abs(y / np.where(y < 0, w[:, 1], w[:, 2])) ** 2.15) ** (1 / 2.15); new = np.c_[x * m, y + .002, z]
        for i, p in zip(loop, new): net.p[i // n][i % n] = p
    for loop, m in ((L, 1), (R, -1)):                                                                   # the edge of the armhole, folded in
        P = net.points()[loop]; c = P.mean(0); q = [loop]
        for k, dx in ((.97, .0015), (.93, .0005), (.92, -.010)):
            q.append(net.add(c + (P - c) * [1, k, k] + [dx * m, 0, 0], np.tile((30, 0, 0), (len(P), 1))))
        net.skin(np.array(q))
    V = net.points(); low = step(.990, .940, V[:, 2]); W = mix(skin(V), torso_weights(V), low); W = mix(W, skirt_weights(V), step(HINGE + .036, HINGE + .034, V[:, 2]))
    def paint(P, A, N):
        ang = np.arctan2(P[:, 0], .002 - P[:, 1]); z = P[:, 2]; o = np.tile(DRESS, (len(P), 1)); inside = (A[:, 0] > 19.6) & (A[:, 0] < 29); z = z + .004 * np.cos(2 * ang) * step(.60, .45, P[:, 2])
        o = blend(o, FOLD, .75 * step(-.35, -.95, np.cos(10 * ang)) * step(.90, .70, z))
        o = blend(o, FOLD, .35 * step(.60, .48, z)); o = blend(o, TRIM, step(.9355, .9365, z) * step(.9445, .9435, z))
        o = blend(o, BAND, step(.4855, .4845, z)); o = blend(o, TRIM, step(.4905, .4915, z) * step(.4950, .4940, z))
        return blend(o, LINING, inside)
    return Part('dress', net, 'cloth skirt', weights=W, paint=paint, sharp=[(ids[i, c], ids[i, (c + 1) % n]) for i in (19,) for c in range(n)])


def cape(skin):
    """Round cape collar. It lies on the shoulders, so its edge is high at the sides and low in front and behind."""
    net = Net(); n = 32; a = np.arange(n) * 2 * np.pi / n; s2 = np.abs(np.sin(a)) ** 2.2; c = np.cos(a); rows = []
    #         half   front  back   z front  z side  z back
    for i, (w, f, b, zf, zs, zb) in enumerate(((.0385, .0375, .0385, 1.1750, 1.1830, 1.1830), (.0410, .0405, .0410, 1.1830, 1.1905, 1.1905), (.0430, .0425, .0430, 1.1825, 1.1900, 1.1900), (.0500, .0470, .0500, 1.1720, 1.1810, 1.1790), (.0850, .0560, .0600, 1.1560, 1.1765, 1.1610),
                                                (.1190, .0680, .0720, 1.1330, 1.1710, 1.1350), (.1430, .0780, .0810, 1.1030, 1.1590, 1.1050), (.1610, .0875, .0890, 1.0690, 1.1400, 1.0710), (.1600, .0865, .0880, 1.0680, 1.1385, 1.0700), (.1580, .0850, .0865, 1.0710, 1.1395, 1.0730), (.1410, .0755, .0785, 1.1030, 1.1565, 1.1050), (.1180, .0655, .0695, 1.1320, 1.1680, 1.1340))):
        p = ring(0, .006, 0, w, f, b, n, 2.1); p[:, 2] = np.where(c > 0, zf, zb) * (1 - s2) + zs * s2; rows.append(net.add(p, np.c_[np.full(n, i), np.degrees(a), np.zeros(n)]))
    net.skin(np.array(rows))
    def W(V):
        w = skin(V); w = {k: np.array(v) for k, v in w.items()}; k = step(.10, .055, np.hypot(V[:, 0], V[:, 1]))
        return mix(w, torso_weights(V), k)
    def paint(P, A, N):
        o = np.tile(CAPE, (len(P), 1)); i = A[:, 0]
        return blend(blend(o, TRIM, step(6.50, 6.54, i) * step(6.70, 6.66, i)), FOLD, .5 * step(8, 9, i))
    return Part('cape', net, 'cloth', weights=W, paint=paint)


def shorts():
    net = Net(); n = 20; rows = []
    for z, w, f, b in ((.850, .100, .066, .064), (.810, .110, .073, .080), (.775, .118, .078, .088), (.745, .121, .080, .089), (.720, .121, .079, .086)):
        rows.append(net.add(ring(0, .004, z, w, f, b, n, 2.1)))
    ids = np.array(rows); net.skin(ids); L, R = split_legs(net, ids[-1], drop=.010, depth_points=2); legs = []
    for loop, m in ((L, 1), (R, -1)):
        C = np.array([(.061 + .0015 * k, .003, z) for k, z in enumerate((.698, .670, .640, .622, .620, .626, .650))]) * [m, 1, 1]
        legs.append(extend(net, loop, C, [.0580, .0565, .0555, .0550, .0535, .0515, .0515], (0, 0, -1)))
    V = net.points(); W = {'hips': np.ones(len(V))}; F = np.array(net.f); N = len(V)
    for a, side, m in ((legs[0], 'left', 1), (legs[1], 'right', -1)):
        arm = a[3:].ravel(); own = np.zeros(N, bool); own[a.ravel()] = True; far = np.flatnonzero(~own & ((V[:, 2] > .800) | (V[:, 0] * m < -.004)))
        W = mix(W, {side + 'UpperLeg': np.ones(N)}, np.clip(spread(N, F, np.r_[arm, far], np.r_[np.ones(len(arm)), np.zeros(len(far))])[:, 0], 0, 1))
    return Part('shorts', net, 'cloth', weights=W, paint=flat(SHORTS), levels=0)


LEG_C = curve([(.765, .064, .004), (.60, .0665, .002), (.43, .067, .0005), (.28, .0665, .0065), (.10, .066, .0105)])
LEG_W = curve([(.68, .0520), (.60, .0495), (.50, .0440), (.46, .0415), (.43, .0405), (.40, .0392), (.36, .0392), (.30, .0405), (.24, .0375), (.18, .0320), (.12, .0275), (.08, .0270)])
LEG_D = curve([(.68, .0560), (.60, .0520), (.50, .0450), (.46, .0420), (.43, .0415), (.40, .0398), (.36, .0405), (.30, .0420), (.24, .0395), (.18, .0335), (.12, .0290), (.08, .0290)])
leg_weights = lambda V: along(V, ['leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes'], [HIP, KNEE, ANKLE + [0, 0, .005], BALL, TOE], [.022, .018, .012])


def tube(z, more, n=16):
    z = np.asarray(z, float); a = np.arange(n) * 2 * np.pi / n; c = LEG_C(z); w, d = LEG_W(z) + more, LEG_D(z) + more
    return np.stack([c[:, :1] + w[:, None] * np.sin(a), c[:, 1:] - d[:, None] * np.cos(a), np.repeat(z[:, None], n, 1)], -1)


def tilt(rows, n=16):
    """Rings given by their top front point and bottom back point (y, z) and the half width."""
    a = np.arange(n) * 2 * np.pi / n; out = []
    for (y0, z0), (y1, z1), w in rows:
        c, h = np.array([.0665, (y0 + y1) / 2, (z0 + z1) / 2]), np.array([0, (y0 - y1) / 2, (z0 - z1) / 2]); q = c + h * np.cos(a)[:, None] + np.array([w, 0, 0]) * np.sin(a)[:, None]; q[:, 2] = np.maximum(q[:, 2], .007); out.append(q)
    return np.array(out)


def legs():
    net = Net(); p = tube([.660, .610, .560, .515, .482, .458, .436, .414, .392, .365, .335], 0)
    p[..., 1] -= .0030 * bump(p[..., 2] - .442, .018) * np.clip(-(p[..., 1] - .0005) / .04, 0, 1); net.skin(net.add(p))
    skin = Part('leg', net, 'skin', weights=leg_weights, paint=lambda P, A, N: blend(np.tile(SKIN, (len(P), 1)), BLUSH, .22 * bump(P[:, 2] - .440, .022) * (P[:, 1] < .01)))
    net = Net(); up = np.concatenate([tube([.350, .366, .379], .0008), tube([.3805], .0016), tube([.380, .372, .362, .340, .310, .280, .245, .205, .165], .0022)])
    low = tilt([((-.0200, .128), (.0400, .122), .0290), ((-.0230, .104), (.0420, .094), .0290), ((-.0360, .082), (.0440, .072), .0315), ((-.0560, .066), (.0430, .050), .0350), ((-.0750, .054), (.0340, .034), .0370)])
    ids = net.add(np.concatenate([up, low])); net.skin(ids)
    sock = Part('sock', net, 'cloth', weights=leg_weights, paint=lambda P, A, N: blend(np.tile(SOCK, (len(P), 1)), SOCK_DARK, .9 * step(.3655, .3665, P[:, 2]) * (.5 + .5 * np.sign(np.sin(np.arctan2(P[:, 0] - .067, -P[:, 1]) * 22))) + .7 * step(.3655, .3645, P[:, 2]) * step(.3620, .3630, P[:, 2]) + .35 * step(.13, .07, P[:, 2])))
    net = Net(); ids = net.add(tilt([((-.0540, .0580), (.0440, .0640), .0365), ((-.0575, .0685), (.0485, .0815), .0392), ((-.0600, .0690), (.0505, .0820), .0408), ((-.0640, .0675), (.0530, .0760), .0425), ((-.0780, .0625), (.0560, .0480), .0440), ((-.0930, .0550), (.0545, .0200), .0452),
                                     ((-.1070, .0455), (.0250, .0070), .0448), ((-.1190, .0340), (-.0350, .0070), .0425), ((-.1255, .0225), (-.0800, .0070), .0345), ((-.1235, .0150), (-.0820, .0070), .0325)])); net.skin(ids); net.cap(ids[-1])
    shoe = Part('shoe', net, 'cloth', weights=leg_weights, paint=flat(SHOE), sharp=[(ids[i, c], ids[i, (c + 1) % 16]) for i in (1, 2) for c in range(16)])
    net = Net(); a = np.arange(16) * 2 * np.pi / 16; y0 = -.036; c = np.cos(a); rows = []
    out = np.c_[np.sin(a) * np.where(c > 0, .0455, .0410), -np.where(c > 0, .0945, .0910) * np.sign(c) * np.abs(c) ** .9]
    for k, z in ((.90, .017), (1, .0155), (1.01, .012), (1.0, .0015), (.95, 0), (.45, 0)): rows.append(net.add(np.c_[out[:, 0] * k + .0665, y0 + out[:, 1] * k, np.full(16, z)]))
    net.skin(np.array(rows)); net.cap(rows[-1])
    return [skin, sock, shoe, Part('sole', net, 'cloth', weights=leg_weights, paint=flat(SOLE))]


def face():
    D = DEFAULT; z = lambda t: float(up_to(t))
    h = Head(eye_z=1.320, crown_z=z(1.375) - .004, neck=(0, .0168, .0345, .0335), neck_z=(z(1.085), 1.155), half=.104 * K, front=.098 * K, back=.118 * K, middle=.010 * K, jaw=[(a, w * K, y * K, z(q)) for a, w, y, q in D['jaw']],
             nose=(z(1.163), .0105, .0060), nose_w=.0052, eye=(.0430, 1.3180, .0240, .0205, .0190), tilt=.13, socket=.0033, eye_radius=.047, eye_depth=.0036, iris=(.0172, .0220), iris_shift=(-.0010, .0022), mouth=(z(1.1345), .0135, .0011), lip=.0015,
             brow=(.0430, 1.3495, .0230, .0030, .0018), ear=(z(1.185), .0220, .0130))
    net = h.build(); E = h.expressions(); parts = []; mz = h.s['mouth'][0]
    w = lambda V: (lambda k: {'head': 1 - k, 'neck': k})(step(z(1.110), z(1.080), V[:, 2]) * step(-.070, -.028, V[:, 1]))
    def paint(P, A, N):
        x, y, q = P.T; o = np.tile(SKIN, (len(P), 1)); f = y < .02
        o = blend(o, BLUSH, f * .36 * bump(np.abs(x) - .055, .013) * bump(q - z(1.155), .0080)); o = blend(o, BLUSH, .25 * bump(x, .005) * bump(q - h.s['nose'][0], .005) * f)
        o = blend(o, SKIN * [.96, .87, .88], step(z(1.100), z(1.090), q) * step(-.075, -.050, y))
        lid = step(.70, .92, A[:, 2]) * (A[:, 2] < 1.5) * f; mid = (z(1.155) + .005)
        o = blend(o, blend(SKIN * [.97, .89, .91], LASH, step(-.25, .15, A[:, 0] - .25 * np.maximum(0, A[:, 1]) - .45 * np.maximum(0, -A[:, 1]))), lid * (q > mid)); o = blend(o, LIPS, lid * (q < mid)); return blend(o, MOUTH, step(1.2, 1.9, A[:, 2]))
    form = lambda V: np.c_[V[:, 0] / .097 ** 2, (V[:, 1] - .009) / .103 ** 2, (V[:, 2] - 1.311) / .14 ** 2]
    parts.append(Part('face', net, 'face', 'Face', w, paint, E, proxy=(form, lambda V: .80 * step(z(1.082), z(1.096), V[:, 2])), density=2.2))
    white, iris = h.eyeballs(); eye = dict(group='Face', weights='leftEye', density=2.2)
    parts.append(Part('eye white', white, 'eye white', paint=lambda P, A, N: blend(np.tile(rgb('FAF7FB'), (len(P), 1)), rgb('B2A6C4'), step(.15, .80, A[:, 1]) * .8), **eye))
    def iris_paint(P, A, N):
        u, v = A[:, 0] * np.sign(P[:, 0]), A[:, 1]; r = np.hypot(u, v); o = blend(rgb('7448C4'), rgb('CFA4F2'), step(.35, -.85, v)[:, None] * np.ones((1, 1)))
        o = blend(o, rgb('35206E'), step(.10, .95, v) * .9); o = blend(o, rgb('2C1A5C'), step(.86, .93, r)); o = blend(o, rgb('221444'), step(.42, .36, np.hypot(u, (v - .02) * .92)))
        o = blend(o, rgb('F0DCFF'), .75 * step(.20, .12, np.abs(np.hypot(u, v + .05) - .66)) * step(-.30, -.55, v))
        o = blend(o, np.ones(3), step(.26, .22, np.hypot(u + .34, (v - .42) * .85))); return blend(o, np.ones(3), .9 * step(.13, .10, np.hypot(u - .36, v + .42)))
    parts.append(Part('iris', iris, 'eye iris', paint=iris_paint, **{**eye, 'density': 6}))
    q, k = h.lash({k: v for k, v in E.items() if k != 'blinkRight'}, half=.0025, wing=.0065); parts.append(Part('lash', q, 'line', 'Face', 'head', flat(LASH), k))
    h.BROWS = {**Head.BROWS, 'sad': (-.0010, -.40, .3), 'angry': (-.0055, .38, .2)}                     # the fringe hides half of them, so they have to say more
    q, k = h.brow(); parts.append(Part('brow', q, 'line', 'Face', 'head', flat(BROW), k))
    both = parts + [p.mirrored(p.name + ' right') for p in parts[1:]]
    n, k = h.teeth(); return h, both + [Part('teeth', n, 'mouth teeth', 'Face', 'head', flat(rgb('FFF9F0')), k), Part('tongue', h.tongue(), 'mouth tongue', 'Face', 'head', flat(rgb('D9727A')))]


BACK = [(1.245, -.04), (1.205, .030), (1.180, .072), (1.14, .097), (1.07, .106), (.94, .102)]                                 # height, y of what the hair lies on
BREAST = [(1.24, .05), (1.20, -.040), (1.16, -.070), (1.10, -.087), (1.04, -.096)]
HAIR_BONES = {'hairBack': [(0, .118, 1.215), (0, .116, 1.085), (0, .112, .950)], 'leftHairBack': [(.072, .100, 1.215), (.076, .104, 1.085), (.074, .104, .955)], 'leftHairFront': [(.098, -.052, 1.265), (.100, -.072, 1.165), (.098, -.092, 1.055)]}


def hair(h):
    g = Guide(h, puff=.0155, hang=1.0, flare=.10, back=BACK, front=BREAST); parts = []; form = lambda V: np.c_[V[:, 0], V[:, 1] - .01, np.maximum(V[:, 2] - 1.32, 0) * .8]
    def paint(P, A, N):
        z = P[:, 2]; o = blend(np.tile(HAIR, (len(P), 1)), HAIR_TIP, step(.55, 1, A[:, 0]) * .55); o = blend(o, HAIR_DARK, step(.20, 0, A[:, 0]) * .35); o = blend(o, HAIR_DARK, .45 * step(.55, .95, np.abs(A[:, 1])))
        # light on straight hair: thin strands of uneven height, strong on some locks, nearly gone on others; one clean shape per lock reads as a string of beads
        u, m = A[:, 1], A[:, 2] * 40; n = .5 + .28 * np.sin(u * 9 + m * 3) + .22 * np.sin(u * 17 - m * 5); tall = (.0035 + .0125 * n) * (.45 + .55 * np.sin(m * 2.3 + 1) ** 2) * np.maximum(0, 1 - np.abs(u) ** 3)
        d = z - 1.424 - .003 * np.sin(m) + .006 * (1 - n)
        return blend(o, SHINE, .62 * step(1.5, .5, np.abs(d) / (tall + 1e-5)) * (tall > .0012) * (A[:, 2] < .5))
    hw = lambda V: {'head': np.ones(len(V))}
    parts.append(Part('undercoat', cap(g, [(0, 1.385), (35, 1.380), (55, 1.370), (75, 1.335), (100, 1.300), (130, 1.270), (180, 1.255)], columns=24, rows=6), 'hair', 'Hair', hw, lambda P, A, N: blend(np.tile(HAIR * .80, (len(P), 1)), HAIR * .72, A[:, 2] * 2), proxy=(form, .9)))
    J = HAIR_BONES
    def back(V):
        w = along(V, ['head', 'a', 'b'], [(0, .05, 1.33), *[np.array(p) for p in J['hairBack']]], [.030, .035]); s = step(.018, .062, np.abs(V[:, 0])); m = V[:, 0] > 0; o = {'head': w['head']}
        for k, i in (('a', 1), ('b', 2)):
            o[f'hairBack{i}'] = w[k] * (1 - s); o[f'leftHairBack{i}'] = w[k] * s * m; o[f'rightHairBack{i}'] = w[k] * s * ~m
        return o
    def front(side):
        m = 1 if side == 'left' else -1; return lambda V: along(V, ['head', f'{side}HairFront1', f'{side}HairFront2'], [np.array((.09, -.04, 1.38)) * [m, 1, 1]] + [np.array(p) * [m, 1, 1] for p in J['leftHairFront']], [.025, .025])
    def add(name, path, w, thick=None, weights=hw, rows=9, blunt=False, **k):
        n, C = lock(g, path, w, thick or [(0, .003), (.3, .0060), (.8, .0055), (1, .0012)], rows, blunt=blunt, **k); parts.append(Part(name, n, 'hair', 'Hair', weights, paint, proxy=(form, .75), sharp=rim(n) if blunt else ()))
    W = lambda w, e=.45: [(0, w * .45), (.18, w * .95), (.45, w), (.85, w * .92), (.96, w * .7), (1, w * e)]; top = h.s['crown_z'] + .0155
    for i, a in enumerate(np.linspace(-78, 78, 7)):                                                      # lower layer, shorter, seen from the front beside the neck
        add(f'under {i}', [(180 + a * .6 + .1, 1.420, -.004), (180 + a * .85, 1.320, -.004), (180 + a * .90, 1.200, -.004), (180 + a * .88, 1.090, -.005), (180 + a * .80, .956 + .002 * (i % 2), -.005)], W(.027, .8), weights=back, rows=8, blunt=True)
    rnd = np.random.default_rng(5)
    for i, a in enumerate((-93, -72, -48, -24, 0, 24, 48, 72, 93)):
        j = abs(i - 4); add(f'back {i}', [(180 + a * .76 + .1, top - .0002, .001 + .0013 * (i % 3)), (180 + a * .90, 1.420, .006), (180 + a * .98, 1.300, .007 + .002 * (i % 2)), (180 + a * .95, 1.180, .008 + .002 * (i % 2)), (180 + a * .78, 1.070, .009 + .002 * (i % 2)), (180 + a * .68, .945 + (.0035, .0005, .0025, .000, .002)[j], .006 + .002 * (i % 2))], W(.0262 - .002 * (i % 2), .82), weights=back, rows=13, blunt=True, mark=.45 * rnd.random())
    for s, side in ((1, 'left'), (-1, 'right')):
        add(f'side {side}', [(s * 84, top - .0002, .003), (s * 84, 1.420, .0065), (s * 86, 1.320, .0070), (s * 91, 1.230, .0085), (s * 110, 1.120, .008), (s * 128, .951, .004)], W(.0245, .8), weights=back, rows=13, blunt=True, mark=.3)
        add(f'front {side}', [(s * 52, top - .0002, .0045), (s * 64, 1.420, .0095), (s * 69, 1.320, .0105), (s * 66, 1.220, .0085), (s * 62, 1.130, .0060), (s * 57, 1.050, .0030)], [(0, .010), (.2, .022), (.5, .0225), (.8, .017), (1, .0014)], weights=front(side), rows=12, mark=.1)
        add(f'cheek {side}', [(s * 66, top - .0002, .002), (s * 74, 1.420, .0050), (s * 78, 1.320, .0050), (s * 77, 1.240, .0050), (s * 74, 1.172 + .004 * s, .0060)], [(0, .010), (.3, .018), (.7, .017), (1, .0012)], rows=9, mark=.2)
    for i, (a, w, l, z) in enumerate(((-50, .0185, .0072, 1.351), (50, .0185, .0075, 1.353), (-31, .0205, .0098, 1.3525), (30, .0210, .0100, 1.350), (-11, .0215, .0078, 1.3515), (9, .0215, .0104, 1.354))):
        add(f'fringe {i}', [(a * .6, top - .0002, .0045 + .0012 * (i % 3)), (a * .85, 1.452, l), (a, 1.400, l), (a * 1.02, z, l * .55)], [(0, w * .55), (.3, w * 1.0), (.75, w), (1, w * .90)], [(0, .003), (.3, .0055), (.85, .0045), (1, .0032)], rows=8, blunt=True, hollow=.6, mark=.07 * i)
    return parts


def make():
    r = rig(); skin, take_ = body(r); h, parts = face(); c, R, out = h.eye_centre(); r.add('leftEye', 'head', c, c + np.array([0, -.03, 0]), True)
    parts += hair(h) + [skin, dress(take_), cape(take_), shorts()]
    for p in legs(): parts += [p, p.mirrored(p.name + ' right')]
    return SimpleNamespace(parts=parts, rig=r, expressions=['blink', 'blinkLeft', 'blinkRight', 'aa', 'ih', 'ou', 'ee', 'oh', 'happy', 'angry', 'sad', 'relaxed', 'surprised'],
                           materials={'face': False, 'skin': False, 'hair': False, 'cloth': False, 'cloth skirt': True, 'line': False, 'eye white': True, 'eye iris': True, 'mouth teeth': True, 'mouth tongue': True})
