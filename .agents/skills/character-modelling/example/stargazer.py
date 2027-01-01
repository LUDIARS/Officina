"""The stargazer, 1.50 m with hair, five and a half heads: everything narrow above and wide below. A small waist under a cape, a wide bell of
a skirt, hair that waves and opens towards its ends, thin legs. Built a second time after the first version looked like a paper doll.
The drawing is made by stargazer_sheet.py, the motion is in stargazer_clip.py."""
import numpy as np
from types import SimpleNamespace
from charkit.atlas import blend, rgb
from charkit.body import Folds, around, extend, hand, hand_weights, lathe, repeat, ring, split_legs
from charkit.hair import Guide, block, cap, layered, lock
from charkit.head import Head, scaled, soft_mouth, wet_eye
from charkit.mesh import Net, Part, bump, curve, other_side, sided, spread, step, unit, window
from charkit.rig import Rig, along, mix, ride, share, take

SKIN, BLUSH, LIPS, MOUTH = rgb('FCE7DD'), rgb('EE9C9E'), rgb('B5606A'), rgb('7A2F45')
HAIR, HAIR_TIP, HAIR_DARK, SHINE = rgb('35498A'), rgb('8FB4E0'), rgb('1B2350'), rgb('B4D0F8')
HAIR_WARM, HAIR_COOL = rgb('5A4A9C'), rgb('2F6BA6')
DRESS, FOLD, LIGHT, BAND, LINING, CAPE, TRIM, GOLD = rgb('CDBDEC'), rgb('8B78C4'), rgb('E9E0FB'), rgb('55479A'), rgb('8676B8'), rgb('F7F4FC'), rgb('8674C4'), rgb('EBC766')
SOCK, SOCK_DARK, SHOE, SOLE, SHORTS = rgb('ECE8F4'), rgb('A9A2C6'), rgb('3A3358'), rgb('211D33'), rgb('6F659A')
BROW, LASH = rgb('2C3768'), rgb('1F1B3C')

SHOULDER, ELBOW, WRIST = np.array([.114, .006, 1.115]), np.array([.268, .013, .963]), np.array([.405, -.002, .824])
HIP, KNEE, ANKLE, BALL, TOE = np.array([.064, .004, .765]), np.array([.067, .000, .430]), np.array([.066, .012, .085]), np.array([.066, -.072, .020]), np.array([.066, -.115, .020])
SPINE = [(0, .006, .795), (0, .004, .860), (0, .006, .965), (0, .012, 1.165), (0, .012, 1.2225)]          # hips, spine, chest, neck, head
K = .950                                                                                               # head of the sheet against the kit's 0.275 m
up_to = lambda z: 1.320 + (z - 1.20) * K
HINGE, HALF, HEM = .835, .525, .438
FAN = {'SkirtFront': 22.5, 'SkirtSideFront': 67.5, 'SkirtSideBack': 112.5, 'SkirtBack': 157.5}
flat = lambda c: (lambda P, A, N: np.tile(c, (len(P), 1)))
mirror = np.array([-1, 1, 1.])

# z, half width, front, back of the dress from shoulder to hem: breast, small waist, then the bell
DRESS_ROWS = [(1.162, .076, .043, .050), (1.152, .097, .053, .059), (1.128, .1115, .067, .067), (1.100, .1140, .0785, .069), (1.075, .1125, .0840, .068), (1.048, .1085, .0835, .0655), (1.010, .1000, .0755, .0610),
              (.975, .0900, .0670, .0560), (.945, .0850, .0630, .0550), (.910, .0900, .0670, .0620), (.868, .1060, .0800, .0820), (.820, .1270, .0960, .1060), (.765, .1480, .1140, .1270), (.700, .1700, .1350, .1480), (.640, .1880, .1530, .1660),
              (.580, .2050, .1700, .1830), (.525, .2210, .1860, .1990), (.480, .2360, .2010, .2130), (.449, .2480, .2130, .2250), (.439, .2510, .2160, .2280), (.438, .2490, .2140, .2260), (.449, .2450, .2100, .2220), (.490, .2300, .1950, .2070)]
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
        r.chain([f'{name}{k + 1}' for k in range(len(pts) - 1)], 'head', pts, name.startswith('left'))
    return r


WAVES = 11
wave_in = lambda z: step(.900, .520, z)
hem_lift = lambda a, z: (.010 * np.cos(WAVES * a) + .010 * np.cos(2 * a)) * step(.62, .44, z)


def on_dress(z, deg, lift=0.):
    """A place on the dress by height and angle, 0 in front and 90 on her left."""
    z, a = np.broadcast_arrays(np.asarray(z, float), np.radians(np.asarray(deg, float))); w, f, b = np.moveaxis(skirt_at(z), -1, 0); k = 1 + .062 * wave_in(z) * np.cos(WAVES * a); s, c = np.sin(a), np.cos(a); q = np.where(c > 0, f, b); n = unit(np.stack([s / w, -c / q, 0 * s], -1))
    return np.stack([w * s * k, .002 - q * c * k, z], -1) + n * np.asarray(lift)[..., None]


def star(at, out, size, points=5, up=(0, 0, 1)):
    """A small solid star, for the clasp and the hair."""
    n = unit(np.asarray(out, float)); u = unit(np.asarray(up) - n * (n @ np.asarray(up, float))); v = np.cross(n, u); a = np.arange(2 * points) * np.pi / points; r = size * np.where(np.arange(2 * points) % 2, .48, 1.); net = Net(); at = np.asarray(at, float)
    ring_ = (u * np.cos(a)[:, None] + v * np.sin(a)[:, None]) * r[:, None]; ids = np.array([net.add(at + ring_ * .96 - n * size * .12), net.add(at + ring_ + n * size * .10)]); net.skin(ids); net.cap(ids[1], point=at + n * size * .42); net.cap(ids[0], point=at - n * size * .12)
    return net


def torso_weights(V):
    w = along(V, ['hips', 'spine', 'chest'], SPINE[:4], [.022, .030])
    return mix(w, {'neck': np.ones(len(V))}, .6 * step(1.155, 1.180, V[:, 2]) * step(.085, .050, np.hypot(V[:, 0], V[:, 1])))


def body(r):
    """Shoulders, arms and hands in one net. The bare wrist has no cuff that hides a seam, so the hand is sewn to the arm."""
    net = Net(); n = 24
    rows = [(1.172, .043, .035, .039), (1.164, .064, .040, .046), (1.153, .090, .049, .055), (1.138, .1040, .057, .061), (1.120, .1080, .063, .063), (1.098, .1090, .071, .063), (1.072, .1060, .076, .062), (1.040, .1010, .0745, .060), (1.005, .0930, .067, .056), (.970, .0830, .060, .050)]
    ids = np.array([net.add(ring(0, .004, z, w, f, b, n, 2.1)) for z, w, f, b in rows])
    L, cl = window(ids, 2, 7, 4, 8); R, cr = window(ids, 2, 7, n - 8, n - 4); net.skin(ids, skip=cl | cr)                       # 18 vertices round the hole, as many as the hand has
    t = np.array([.17, .32, .52, .74, .90, 1.0, 1.10, 1.26, 1.48, 1.72, 1.88])
    rad = np.array([.0395, .0365, .0345, .0300, .0268, .0262, .0275, .0300, .0275, .0210, .0180]); dep = np.array([.0400, .0370, .0345, .0300, .0275, .0272, .0285, .0305, .0275, .0215, .0198])
    on = lambda m: np.where(t[:, None] < 1, SHOULDER + (ELBOW - SHOULDER) * t[:, None], ELBOW + (WRIST - ELBOW) * (t[:, None] - 1)) * [m, 1, 1] + np.stack([0 * t, .0045 * bump(t - .98, .10) - .0035 * bump(t - 1.3, .18), -.0035 * bump(t - .45, .2) - .0035 * bump(t - 1.3, .2)], 1)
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
        o = blend(o, BLUSH, .46 * step(.65, 1, A[:, 1]) * finger); o = blend(o, BLUSH, .30 * bump(A[:, 2] - 1.02, .07) * step(.1, .8, N_[:, 1]) * ~finger)
        o = blend(o, SKIN * [.93, .78, .78], .7 * step(.20, .9, -N_[:, 2]) * (A[:, 2] > .2)); d = np.abs(P[:, 2] - 1.156 + .10 * np.abs(P[:, 0]) - .006); o = blend(o, SKIN * [.93, .78, .78], .6 * step(.0035, .0015, d) * step(.012, .022, np.abs(P[:, 0])) * step(.075, .060, np.abs(P[:, 0])) * (P[:, 1] < -.02))
        return blend(o, SKIN * [.95, .84, .86], .8 * step(1.06, 1.09, P[:, 2]) * step(.125, .110, np.abs(P[:, 0])) * (A[:, 2] < .2) * (P[:, 2] < 1.14))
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
    net = Net(); n = 44; a = np.arange(n) * 2 * np.pi / n; rows = []
    for i, (z, w, f, b) in enumerate(DRESS_ROWS):
        p = ring(0, .002, z, w, f, b, n, 2. + .15 * step(.9, 1.0, z))
        k = 1 + .062 * wave_in(z) * np.cos(WAVES * a); p[:, 0] *= k; p[:, 1] = .002 + (p[:, 1] - .002) * k; p[:, 2] -= hem_lift(a, z)
        rows.append(net.add(p, np.c_[np.full(n, i), np.degrees(a), np.zeros(n)]))
    ids = np.array(rows); L, cl = window(ids, 1, 5, 7, 15); R, cr = window(ids, 1, 5, n - 15, n - 7); net.skin(ids, skip=cl | cr)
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
    f = [([on_dress(z0, d), on_dress((z0 + z1) / 2, d + t * .5), on_dress(z1, d + t)], w, h) for z0, z1, d, t, w, h in ((1.030, .985, 58, -24, .0070, .0026), (1.030, .985, -58, 24, .0070, .0026), (1.015, .970, 105, -16, .0070, .0026), (1.015, .970, -105, 16, .0070, .0026), (.990, .975, 20, 36, .0060, .0022), (.990, .975, -20, -36, .0060, .0022))]
    f += [([on_dress(.926, d), on_dress(.890, d + 3), on_dress(.850 - .012 * (i % 3), d + 5)], .0068, .0036) for i, d in enumerate(range(6, 366, 20))]                     # gathers under the sash
    folds = Folds(f); folds.press(net)
    def paint(P, A, N):
        ang = np.arctan2(P[:, 0], .002 - P[:, 1]); o = np.tile(DRESS, (len(P), 1)); inside = (A[:, 0] > 19.6) & (A[:, 0] < 29); z = P[:, 2] + hem_lift(ang, P[:, 2]); deep = np.cos(WAVES * ang) * wave_in(z); tone = folds.tone(P, N)
        o = blend(o, FOLD, .22 * step(.75, .45, z) + .62 * step(-.05, -.85, deep) + .75 * step(-.1, -.6, tone)); o = blend(o, LIGHT, .55 * step(.30, .95, deep) + .55 * step(.2, .9, tone) + .30 * step(1.03, 1.08, z) * step(.5, .95, -N[:, 1]))
        o = blend(o, BAND, step(.5055, .5045, z)); o = blend(o, FOLD, .5 * step(.5055, .5045, z) * step(.3, .95, deep)); o = blend(o, GOLD, step(.5085, .5095, z) * step(.5140, .5130, z)); o = blend(o, GOLD, .9 * step(.4495, .4505, z) * step(.4545, .4535, z))
        # small stars scattered over the dark border and, thinner, above it
        for r, (h, k, big) in enumerate(((.478, 22, .0052), (.560, 16, .0042), (.620, 13, .0032))):
            u = (ang * k / (2 * np.pi) + .5 * r) % 1 - .5; u = u * 2 * np.pi * .22 / k; v = z - h - .007 * np.sin(np.floor(ang * k / (2 * np.pi) + .5 * r) * 2.4); d = np.sqrt(np.abs(u) + 1e-9) + np.sqrt(np.abs(v) + 1e-9); o = blend(o, GOLD if r == 0 else CAPE, (.95 if r == 0 else .7) * step(np.sqrt(big) * 1.08, np.sqrt(big) * .95, d))
        return blend(o, LINING, inside)
    return Part('dress', net, 'cloth skirt', weights=W, paint=paint, sharp=[(ids[i, c], ids[i, (c + 1) % n]) for i in (19,) for c in range(n)])


def cape(skin):
    """Round cape collar. It lies on the shoulders, so its edge is high at the sides and low in front and behind."""
    net = Net(); n = 40; a = np.arange(n) * 2 * np.pi / n; s2 = np.abs(np.sin(a)) ** 2.2; c = np.cos(a); rows = []
    #         half   front  back   z front  z side  z back
    for i, (w, f, b, zf, zs, zb) in enumerate(((.0385, .0375, .0385, 1.1750, 1.1830, 1.1830), (.0410, .0405, .0410, 1.1830, 1.1905, 1.1905), (.0430, .0425, .0430, 1.1825, 1.1900, 1.1900), (.0500, .0470, .0500, 1.1720, 1.1810, 1.1790), (.0850, .0600, .0620, 1.1560, 1.1765, 1.1610),
                                                (.1190, .0800, .0740, 1.1330, 1.1710, 1.1350), (.1400, .0925, .0830, 1.1030, 1.1590, 1.1050), (.1560, .1000, .0905, 1.0690, 1.1400, 1.0710), (.1550, .0990, .0895, 1.0680, 1.1385, 1.0700), (.1530, .0975, .0880, 1.0710, 1.1395, 1.0730), (.1380, .0900, .0805, 1.1030, 1.1565, 1.1050), (.1180, .0770, .0715, 1.1320, 1.1680, 1.1340))):
        k = 1 + .050 * step(4.2, 7, i if i < 9 else 15 - i * .9) * np.cos(8 * a + np.pi); p = ring(0, .006, 0, w, f, b, n, 2.1); p[:, :2] = [0, .006] + (p[:, :2] - [0, .006]) * k[:, None]; p[:, 2] = (np.where(c > 0, zf, zb) * (1 - s2) + zs * s2) - (k - 1) * .10; rows.append(net.add(p, np.c_[np.full(n, i), np.degrees(a), np.zeros(n)]))
    net.skin(np.array(rows))
    def W(V):
        w = skin(V); w = {k: np.array(v) for k, v in w.items()}; k = step(.10, .055, np.hypot(V[:, 0], V[:, 1]))
        return mix(w, torso_weights(V), k)
    def paint(P, A, N):
        o = np.tile(CAPE, (len(P), 1)); i = A[:, 0]; ang = np.arctan2(P[:, 0], .006 - P[:, 1]); deep = np.cos(8 * ang + np.pi) * step(3.5, 6.5, i) * (i < 8)
        o = blend(o, FOLD * 1.15, .50 * step(0, -.95, deep)); o = blend(o, BAND, step(6.30, 6.34, i) * step(6.80, 6.76, i)); o = blend(o, GOLD, step(6.02, 6.05, i) * step(6.16, 6.13, i))
        return blend(o, FOLD, .5 * step(8, 9, i))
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


LEG_C = curve([(.765, .064, .004), (.60, .0650, -.0030), (.50, .0630, -.0085), (.43, .0610, -.0065), (.385, .0625, .0005), (.32, .0665, .0095), (.24, .0670, .0120), (.10, .0660, .0115)])
LEG_W = curve([(.68, .0540), (.60, .0485), (.50, .0395), (.45, .0325), (.42, .0305), (.395, .0300), (.35, .0345), (.31, .0365), (.25, .0320), (.18, .0245), (.12, .0215), (.08, .0230)])
LEG_D = curve([(.68, .0570), (.60, .0520), (.50, .0430), (.45, .0365), (.42, .0340), (.395, .0325), (.35, .0375), (.31, .0395), (.25, .0345), (.18, .0265), (.12, .0240), (.08, .0260)])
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
    net = Net(); p = tube([.660, .610, .560, .515, .482, .458, .438, .420, .402, .384, .365, .335], 0)
    front = np.clip(-(p[..., 1] - .0) / .04, 0, 1) ** 2; p[..., 1] -= (.0040 * bump(p[..., 2] - .438, .015) - .0022 * bump(p[..., 2] - .404, .010)) * front; net.skin(net.add(p))
    def bare(P, A, N):
        f = step(.3, .9, -N[:, 1]); z, x = P[:, 2], P[:, 0] - .061; o = blend(np.tile(SKIN, (len(P), 1)), BLUSH, .34 * bump(z - .438, .016) * bump(x, .018) * f); o = blend(o, SKIN * [.93, .78, .78], .5 * bump(z - .412 - 3 * x ** 2, .0032) * bump(x, .014) * f); return blend(o, SKIN * [.95, .84, .84], .5 * bump(z - .430, .022) * step(.4, 1, N[:, 1]))
    skin = Part('leg', net, 'skin', weights=leg_weights, paint=sided(bare)); net = Net(); up = np.concatenate([tube([.320, .340, .3520], .0008), tube([.3540], .0022), tube([.3535, .3440, .334, .331, .322, .300, .275, .245, .205, .165], .0030)]); up[8] *= 1
    low = tilt([((-.0180, .128), (.0365, .122), .0252), ((-.0225, .104), (.0400, .094), .0262), ((-.0370, .084), (.0430, .072), .0300), ((-.0560, .068), (.0430, .050), .0345), ((-.0750, .056), (.0340, .034), .0365)])
    ids = net.add(np.concatenate([up, low])); net.skin(ids); folds = Folds([([(.066 + .028 * np.sin(np.radians(d)), .010 - .030 * np.cos(np.radians(d)), z + t * d / 90) for d in (-80, -40, 0, 40, 80)], .0055, .0022) for z, t in ((.150, .004), (.128, -.005), (.112, .003))]); folds.press(net)
    def knit(P, A, N):
        z = P[:, 2]; o = np.tile(SOCK, (len(P), 1)); rib = np.sin(np.arctan2(P[:, 0] - .0655, .006 - P[:, 1]) * 26); o = blend(o, SOCK_DARK, .55 * step(.3315, .3325, z) * step(-.1, .5, rib) + .8 * bump(z - .3312, .0011)); o = blend(o, TRIM, step(.3400, .3408, z) * step(.3455, .3447, z))
        return blend(o, SOCK_DARK, .45 * step(.15, .07, z) + .6 * step(-.1, -.6, folds.tone(P, N)) + .12 * step(.1, .8, rib) * (z < .33))
    sock = Part('sock', net, 'cloth', weights=leg_weights, paint=sided(knit))
    # the shoe: cut low over the instep, round and high at the toe, with a strap and a small heel
    net = Net(); ids = net.add(tilt([((-.0660, .0560), (.0460, .0700), .0360), ((-.0690, .0665), (.0500, .0840), .0392), ((-.0715, .0672), (.0522, .0848), .0410), ((-.0745, .0660), (.0550, .0790), .0424), ((-.0860, .0625), (.0585, .0540), .0440), ((-.0985, .0580), (.0575, .0290), .0455),
                                     ((-.1120, .0510), (.0280, .0170), .0462), ((-.1230, .0425), (-.0350, .0140), .0445), ((-.1300, .0320), (-.0800, .0130), .0370), ((-.1290, .0220), (-.0820, .0130), .0340)])); net.skin(ids); net.cap(ids[-1])
    def polish(P, A, N):
        o = np.tile(SHOE, (len(P), 1)); o = blend(o, SHOE * .55, step(.045, .015, P[:, 2]) * .7); o = blend(o, rgb('9C92CC'), .75 * bump(np.hypot(P[:, 0] - .052, (P[:, 1] + .104) * .8), .0085) * (P[:, 2] > .035)); return blend(o, rgb('6A6098'), .55 * bump(np.hypot((P[:, 0] - .0665) * .5, P[:, 1] + .100), .018) * step(.3, .9, N[:, 2]))
    shoe = Part('shoe', net, 'cloth', weights=leg_weights, paint=sided(polish), sharp=[(ids[i, c], ids[i, (c + 1) % 16]) for i in (1, 2) for c in range(16)]); net = Net(); t = np.radians(np.linspace(-100, 100, 15)); C = np.c_[.0665 + .0400 * np.sin(t), -.0300 - .0080 * np.cos(t), .0560 + .0335 * np.cos(t)]; q = unit(np.c_[np.sin(t), -.45 * np.cos(t), np.cos(t)]); net2 = Net()
    ids = np.array([net.add([p + o * x + np.array([0, .9, .44]) * y for x, y in ((-.003, -.0062), (.0022, -.0062), (.0026, 0), (.0022, .0062), (-.003, .0062))]) for p, o in zip(C, q)]); net.skin(ids); net.cap(ids[0]); net.cap(ids[-1]); hold = lambda V: {'leftFoot': np.ones(len(V))}
    strap = Part('shoe strap', net, 'cloth', weights=hold, paint=flat(SHOE)); pin = Part('shoe pin', lathe([(.0052, -.001), (.0058, .0015), (.0035, .0032), (0, .0036)], 10, C[12] + q[12] * .002, q[12]), 'cloth', weights=hold, paint=flat(GOLD)); net = Net(); a = np.arange(18) * 2 * np.pi / 18; y0 = -.036; c = np.cos(a); rows = []
    out = np.c_[np.sin(a) * np.where(c > 0, .0470, .0395), -np.where(c > 0, .0985, .0950) * np.sign(c) * np.abs(c) ** .9]
    for k, z in ((.90, .024), (1, .0225), (1.01, .018), (.99, .0015), (.94, 0), (.45, 0)):
        o = np.c_[out[:, 0] * k + .0665, y0 + out[:, 1] * k, np.full(18, z)]; o[:, 2] += (.014 * bump(o[:, 1] + .006, .016) + .006 * step(-.10, -.135, o[:, 1])) * (z < .01); rows.append(net.add(o))
    net.skin(np.array(rows)); net.cap(rows[-1])
    return [skin, sock, shoe, strap, pin, Part('sole', net, 'cloth', weights=leg_weights, paint=flat(SOLE))]


def face():
    z = lambda t: float(up_to(t))
    h = Head(**scaled(K, 1.320, 'slim', neck=(0, .0170, .0315, .0310), neck_z=(z(1.085), 1.155), eye=(.0425, 1.3165, .0268, .0165, .0168), tilt=.16, lids=(.95, .58, .92), peak=.10, iris=(.0182, .0222), iris_shift=(-.0010, .0030), nose=(z(1.161), .0145, .0066), mouth=(z(1.1310), .0118, .0006),
                      brow=(.0425, 1.3500, .0250, .0042, .0016), brow_form=(.55, .95, .85, .25), cheekbone=.0026, chin_out=.0038, temple=.0042))
    net = h.build(); E = h.expressions(); parts = []; mz = h.s['mouth'][0]; w = lambda V: (lambda k: {'head': 1 - k, 'neck': k})(step(z(1.105), z(1.076), V[:, 2]) * step(-.072, -.028, V[:, 1]))
    def paint(P, A, N):
        x, y, q = P.T; o = np.tile(SKIN, (len(P), 1)); f = y < .02; m = h.masks(P, A)
        o = blend(o, BLUSH, f * .40 * bump(np.abs(x) - .056, .0145) * bump(q - z(1.158), .0075)); o = blend(o, BLUSH, .26 * bump(x, .0045) * bump(q - h.s['nose'][0] - .001, .0045) * f)
        o = blend(o, SKIN * [.93, .76, .76], f * (.60 * bump(x, .0035) * bump(q - h.s['nose'][0] + .0062, .0016) + .40 * bump(x, .0065) * bump(q - mz + .0082, .0018))); o = blend(o, rgb('C9A2C4'), .34 * f * bump(np.abs(x) - h.s['eye'][0] - .004, .024) * bump(q - h.s['eye'][1] - .0225, .0050))
        o = blend(o, SKIN * [.94, .80, .82], step(z(1.099), z(1.088), q) * step(-.082, -.052, y)); o = blend(o, LASH, .9 * step(.00145, .0009, np.hypot(x - .0600, q - 1.2905)) * f)                     # a mole under her left eye
        o = blend(o, LASH, m['edge'] * step(-.8, .5, A[:, 0] + .5 * np.maximum(0, A[:, 1]) - .2)); o = blend(o, rgb('EFDCE6'), m['wall'] * step(.25, -.1, A[:, 0])); o = blend(o, LASH, m['wall'] * step(-.1, .25, A[:, 0]))
        o = soft_mouth(o, x, q - mz, h.s['mouth'][1], rgb('EC8F96'), LIPS, f * (q < mz + .01)); o = blend(o, LIPS, .8 * m['lip'] * step(1., .4, np.abs(x) / h.s['mouth'][1])); return blend(o, MOUTH, m['inside'])
    form = lambda V: np.c_[V[:, 0] / .098 ** 2, (V[:, 1] - .009) / .104 ** 2, (V[:, 2] - 1.308) / .142 ** 2]
    parts.append(Part('face', net, 'face', 'Face', w, paint, E, proxy=(form, lambda V: .74 * step(z(1.082), z(1.096), V[:, 2])), density=2.4))
    white, iris = h.eyeballs(); parts.append(Part('eye white', white, 'eye white', 'Face', 'head', lambda P, A, N: blend(np.tile(rgb('FBF8FD'), (len(P), 1)), rgb('AE9FC6'), step(.05, .72, A[:, 1]) * .85), density=2.2))
    def iris_paint(P, A, N):
        u, v = A[:, 0] * np.sign(P[:, 0]), A[:, 1]; r = np.hypot(u, v); a = np.arctan2(v, u); o = blend(rgb('6A4AC8'), rgb('E3B6F6'), step(.25, -.85, v)[:, None] * np.ones((1, 1)))
        o = blend(o, rgb('B892F0'), .5 * (np.sin(a * 23) > .3) * step(.50, .62, r) * step(.90, .80, r)); o = blend(o, rgb('2A1A60'), step(-.02, .80, v) * .94); o = blend(o, rgb('251550'), step(.85, .92, r)); o = blend(o, rgb('1B103A'), step(.34, .29, np.hypot(u * 1.15, (v - .03) * .80)))
        o = wet_eye(o, u, v, rgb('B9CCFA'), rgb('F6C6F4')); q = np.sqrt(np.abs(u + .02) + 1e-9) + np.sqrt(np.abs(v + .50) * .9 + 1e-9); o = blend(o, rgb('FFF0C0'), .9 * step(.50, .44, q)); o = blend(o, np.ones(3), step(.23, .20, np.hypot(u + .36, (v - .36) * .9))); return blend(o, np.ones(3), .9 * step(.09, .07, np.hypot(u - .42, v + .20)))
    parts.append(Part('iris', iris, 'eye iris', 'Face', 'leftEye', iris_paint, density=6)); left = {k: v for k, v in E.items() if k != 'blinkRight'}
    q, k = h.lash(left, half=.0027, wing=.0085); parts.append(Part('lash', q, 'line', 'Face', 'head', flat(LASH), k))
    for i, (q, k) in enumerate(h.flicks(left, (.66, .80, .93), .0125, .0014, .10)): parts.append(Part(f'lash tip {i}', q, 'line', 'Face', 'head', flat(LASH), k))
    q, k = h.crease(left, 1.34, (22, 150), .0008); parts.append(Part('lid line', q, 'line', 'Face', 'head', flat(rgb('8C6A9A')), k)); q, k = h.lower_lash(left); parts.append(Part('lower lash', q, 'line', 'Face', 'head', flat(LASH), k))
    h.BROWS = {**Head.BROWS, 'sad': (-.0010, -.40, .3), 'angry': (-.0055, .38, .2)}; q, k = h.brow(); parts.append(Part('brow', q, 'line brow', 'Face', 'leftBrow', flat(BROW), k))
    both = parts + [p.mirrored(p.name + ' right') for p in parts[1:]]
    n, k = h.teeth(); return h, both + [Part('teeth', n, 'mouth teeth', 'Face', 'head', flat(rgb('FFF9F0')), k), Part('tongue', h.tongue(), 'mouth tongue', 'Face', 'head', flat(rgb('D9727A')))]


BACK = [(1.245, -.02), (1.205, .046), (1.180, .084), (1.14, .101), (1.07, .104), (.98, .094), (.90, .098), (.82, .124), (.72, .150)]          # height, y of what the hair lies on: cape, small of the back, skirt
BREAST = [(1.24, .05), (1.20, -.040), (1.16, -.070), (1.10, -.094), (1.04, -.100), (.97, -.086)]
HAIR_BONES = {'hairBack': [(0, .122, 1.215), (0, .128, 1.060), (0, .124, .910), (0, .170, .760)], 'leftHairBack': [(.088, .104, 1.215), (.108, .108, 1.060), (.122, .104, .910), (.140, .140, .770)], 'leftHairFront': [(.098, -.052, 1.265), (.102, -.078, 1.150), (.096, -.098, 1.030)]}


def hair(h):
    """Parted on her right. From the crown it lies close, below the shoulders it opens in slow waves, every strand with a wave of its own."""
    g = Guide(h, puff=.0150, hang=1.0, flare=.95, back=BACK, front=BREAST); parts = []; form = lambda V: np.c_[V[:, 0], V[:, 1] - .01, np.maximum(V[:, 2] - 1.32, 0) * .8]; paint, calm = (layered(HAIR, HAIR_TIP, HAIR_DARK, SHINE, HAIR_WARM, HAIR_COOL, b, tips=(.52, 1.02)) for b in ((1.436, .017), None)); still = lambda V: {'head': np.ones(len(V))}; top = h.s['crown_z'] + .0147
    parts.append(Part('undercoat', cap(g, [(0, 1.428), (35, 1.416), (55, 1.380), (75, 1.335), (100, 1.300), (130, 1.270), (180, 1.255)], columns=24, rows=6, lift=-.008), 'hair', 'Hair', still, lambda P, A, N: blend(np.tile(HAIR * .55, (len(P), 1)), HAIR * .5, A[:, 2] * 2), proxy=(form, .9))); J = HAIR_BONES
    def back(V):
        w = along(V, ['head', 'a', 'b', 'c'], [(0, .05, 1.33), *[np.array(p) for p in J['hairBack']]], [.030, .040, .040]); s = step(.018, .080, np.abs(V[:, 0])); m = V[:, 0] > 0; o = {'head': w['head']}
        for k, i in (('a', 1), ('b', 2), ('c', 3)):
            o[f'hairBack{i}'] = w[k] * (1 - s); o[f'leftHairBack{i}'] = w[k] * s * m; o[f'rightHairBack{i}'] = w[k] * s * ~m
        return o
    def front(side):
        m = 1 if side == 'left' else -1; return lambda V: along(V, ['head', f'{side}HairFront1', f'{side}HairFront2'], [np.array((.09, -.04, 1.38)) * [m, 1, 1]] + [np.array(p) * [m, 1, 1] for p in J['leftHairFront']], [.025, .025])
    T = [(0, .004), (.2, .0095), (.6, .0115), (.88, .0070), (1, .0008)]
    def add(name, strands, w, weights, rows, split, mark=0., thick=T, paint=paint, share=.68, **k):
        n, C = block(g, strands, [(0, w * .35), (.16, w * .85), (.45, w), (.74, w * 1.05), (.92, w * .55), (1, .0010)], thick, rows, split, mark=mark, **k); parts.append(Part(name, n, 'hair', 'Hair', weights, paint, proxy=(form, share)))
    def fall(d, i, lift, end, open_):                                          # one strand down the back; the wave runs sideways and a little in and out
        s = np.sin(i * 2.1); k = np.clip(np.abs(d) / 92, 0, 1); d = d * (1 - .10 * k); return [(180 + d * .80, top, .001), (180 + d * .93, 1.430, .006 + lift), (180 + d * .98, 1.310, .008 + lift), (180 + d * .96, 1.190, .010 + lift), (180 + d * (.90 + .06 * open_) + 3.5 * s, 1.080, .014 + lift), (180 + d * (.90 + .11 * open_) - 4.0 * s, .975, .010 + lift), (180 + d * (.92 + .12 * open_) + 3.5 * s, .870, .016 + lift), (180 + d * (.92 + .14 * open_) - 2.5 * s, end, .022 + lift)]
    add('under', [(fall(d, i + .5, -.008, .815 + .018 * (i % 2), .7), 1) for i, d in enumerate((-62, -37, -12, 12, 37, 62))], .0300, back, 12, .62, .2, paint=calm)
    ends = (.800, .752, .790, .738, .776, .742, .784, .748, .806); add('back', [(fall(d, i, .0015 * (i % 2), ends[i], 1.), 1 + .10 * (i % 2)) for i, d in enumerate((-92, -69, -46, -23, .1, 23, 46, 69, 92))], .0275, back, 19, .60, .1, paint=calm)
    for s, side in ((1, 'left'), (-1, 'right')):
        add(f'front {side}', [([(s * (30 + 24 * i), top, .004), (s * (54 + 16 * i), 1.430, .0110), (s * (66 + 12 * i), 1.325, .0125), (s * (66 + 11 * i), 1.225, .0095), (s * (58 + 12 * i), 1.130, .0110), (s * (62 + 10 * i), 1.060 + .03 * i, .0070), (s * (52 + 12 * i), .985 + .050 * i + .012 * s, .0100)], 1 - .15 * i) for i in (0, 1, 2)], .0190, front(side), 15, .50, .32 + .02 * s, ahead=True)
    add('fringe left', [([(-22 + 12 * i, top, .0045), (-16 + 15 * i, 1.448, .0140), (-2 + 15 * i, 1.395, .0150), (12 + 13.5 * i, 1.358 - .002 * i, .0110), (20 + 13 * i, z, .0070)], w) for i, (z, w) in enumerate(((1.347, .9), (1.338, 1.0), (1.332, .95), (1.300, .85)))], .0205, still, 11, .52, .05, hollow=.5, share=.6)
    add('fringe right', [([(-30 - 13 * i, top, .0045), (-33 - 12 * i, 1.448, .0120), (-42 - 11 * i, 1.395, .0135), (-50 - 11 * i, 1.350, .0100), (-55 - 10 * i, z, .0060)], w) for i, (z, w) in enumerate(((1.336, .9), (1.296, .95)))], .0200, still, 11, .52, .15, hollow=.5, share=.6)
    parts.append(Part('whorl', lathe([(.0185, -.0050), (.0150, .0012), (.0070, .0030), (0, .0024)], 12, (0, h.s['middle'], top)), 'hair', 'Hair', still, lambda P, A, N: np.tile(HAIR * .9, (len(P), 1)), proxy=(form, .9)))
    p, out = (q[0] for q in g.at(np.array([47.]), np.array([1.405]), np.array([.0235]))); parts.append(Part('hair star', star(p, out, .0150, up=(.2, 0, 1)), 'cloth', 'Hair', still, flat(GOLD), levels=0)); p, out = (q[0] for q in g.at(np.array([57.]), np.array([1.378]), np.array([.0225]))); parts.append(Part('hair star small', star(p, out, .0090, up=(-.3, 0, 1)), 'cloth', 'Hair', still, flat(GOLD), levels=0))
    return parts


def trimmings(dress_part, cape_part):
    """Sash with a knot and two tails on her left, the clasp of the cape, beads along its edge."""
    out = []; net = Net(); a = np.arange(28) * 2 * np.pi / 28; C = on_dress(.938, np.degrees(a), .0030); o = unit((C - [0, .002, 0]) * [1, 1, 0]); C[:, 2] = .938 + .004 * np.cos(a)
    ids = np.array([net.add([p + q * x + np.array([0, 0, 1.]) * y for x, y in ((-.004, -.0150), (.0030, -.0150), (.0045, -.0050), (.0030, .0020), (.0045, .0090), (.0030, .0150), (-.004, .0150))], [(0, y, 0) for y in (-1, -1, -.3, .1, .6, 1, 1)]) for p, q in zip(C, o)]); net.skin(np.vstack([ids, ids[:1]]))
    sash = lambda P, A, N: blend(blend(np.tile(BAND, (len(P), 1)), FOLD * .8, .8 * bump(A[:, 1] - .6, .2) + .6 * bump(A[:, 1] + .35, .2)), BAND * .65, .7 * bump(A[:, 1] - .1, .15)); take_ = take(dress_part.V, {b: dress_part.W[:, i] for i, b in enumerate(dress_part.bones)}); out.append(Part('sash', net, 'cloth', weights=take_, paint=sash)); at = on_dress(.936, 62, .010); n = unit(on_dress(.936, 62, 1) - on_dress(.936, 62))
    side = unit(np.cross([0, 0, 1.], n))
    for i, (t, l, w) in enumerate(((-.35, .175, .017), (.30, .135, .015))):                                                            # tails
        u = np.linspace(0, 1, 9); q = np.array([on_dress(.930 - l * k, 62 + 24 * t * k, .0065 + .007 * np.sin(k * 5 + i)) for k in u]); net = Net(); W_ = np.interp(u, [0, .2, 1], [.006, w * .8, w]); ids = np.array([net.add([p + side * b * x + n * y for x, y in ((-1, -.0012), (-1, .0012), (0, .0042), (1, .0012), (1, -.0012), (0, .0016))], [(k, x, 0) for x in (-1, -1, 0, 1, 1, 0)]) for p, b, k in zip(q, W_, u)]); ids2 = net.skin(ids); net.cap(ids[0]); net.cap(ids[-1]); out.append(Part(f'sash tail {i}', net, 'cloth', weights=take_, paint=lambda P, A, N: blend(blend(np.tile(BAND, (len(P), 1)), FOLD * .8, .7 * bump(A[:, 1], .3)), GOLD, step(.90, .905, A[:, 0]) * step(.95, .945, A[:, 0]))))
    knot = lathe([(0, -.006), (.0100, -.004), (.0135, .002), (.0100, .008), (0, .0095)], 10, at - n * .002, n); out.append(Part('sash knot', knot, 'cloth', weights=ride(dress_part, at), paint=flat(BAND)))
    for m in (1, -1):                                                                                                                       # loops of the bow
        q = np.array([at + side * m * x + np.array([0, 0, 1.]) * y + n * k for x, y, k in ((.004, .000, .004), (.020, .014, .010), (.040, .015, .010), (.046, .002, .007), (.036, -.008, .003), (.018, -.005, .001), (.004, .000, .002))]); q = resample_closed(q, 14); net = Net(); ids = net.add(np.stack([q + unit(np.cross(np.gradient(q, axis=0), n)) * 0 + n * 0 + np.array([0, 0, 0]), q + n * .016], 1)); net = Net(); t = unit(np.gradient(q, axis=0)); u = unit(np.cross(t, n)); ids = np.array([net.add([p + n * x + v * y for x, y in ((-.009, -.0012), (.009, -.0012), (.009, .0012), (-.009, .0012))]) for p, v in zip(q, u)]); net.skin(ids); net.cap(ids[0]); net.cap(ids[-1]); out.append(Part(f'sash bow {m}', net, 'cloth', weights=ride(dress_part, at), paint=flat(BAND * 1.12)))
    V = cape_part.V; f = V[(np.abs(V[:, 0]) < .012) & (V[:, 1] < 0) & (V[:, 2] > 1.140)]; p = f[np.argmin(np.abs(f[:, 2] - 1.158))] * [0, 1, 1] + [0, -.0020, 0]; out.append(Part('clasp', star(p, (0, -1, .35), .0165), 'cloth', weights=ride(cape_part, p), paint=flat(GOLD), levels=0))
    return out


def resample_closed(q, n):
    from charkit.mesh import resample
    return resample(q, n)


def make():
    r = rig(); skin, take_ = body(r); h, parts = face(); c, R, out = h.eye_centre(); r.add('leftEye', 'head', c, c + np.array([0, -.03, 0]), True)
    b = h.at(h.s['brow'][0], h.s['brow'][1], -.010); r.add('leftBrow', 'head', b, b + np.array([0, -.02, 0]), True); d, k = dress(take_), cape(take_); parts += hair(h) + [skin, d, k, shorts(), *trimmings(d, k)]
    for p in legs(): parts += [p, p.mirrored(p.name + ' right')]
    return SimpleNamespace(parts=parts, rig=r, expressions=['blink', 'blinkLeft', 'blinkRight', 'aa', 'ih', 'ou', 'ee', 'oh', 'happy', 'angry', 'sad', 'relaxed', 'surprised'],
                           materials={'face': False, 'skin': False, 'hair': False, 'cloth': False, 'cloth skirt': True, 'line': False, 'line brow': False, 'eye white': True, 'eye iris': True, 'mouth teeth': True, 'mouth tongue': True})
