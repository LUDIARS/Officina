"""Clothes, legs, hands, boots: nets with loops where a body bends."""
import numpy as np
from .mesh import curve, step, unit


def ring(cx, cy, z, half, front, back, n, power=2.):
    """Horizontal ring. Vertex 0 is the middle of the front, the count runs towards the character's left."""
    a = np.arange(n) * 2 * np.pi / n
    s, c = np.sin(a), np.cos(a)
    f = lambda q: np.sign(q) * np.abs(q) ** (2 / power)
    return np.c_[cx + half * f(s), cy - np.where(c > 0, front, back) * f(c), np.full(n, z)]


def around(centres, radii, n, up=(0, 1, 0), depth=None, power=2.):
    """Rings across a path. radii: one per centre. depth: second radius if the section isn't round."""
    C = np.asarray(centres, float); r = np.broadcast_to(radii, len(C)); d = r if depth is None else np.broadcast_to(depth, len(C))
    t = unit(np.gradient(C, axis=0)); u = unit(np.cross(np.broadcast_to(np.asarray(up, float), C.shape), t)); v = np.cross(t, u)
    a = np.arange(n) * 2 * np.pi / n; f = lambda q: np.sign(q) * np.abs(q) ** (2 / power)
    return C[:, None] + u[:, None] * (r[:, None] * f(np.cos(a)))[..., None] + v[:, None] * (d[:, None] * f(np.sin(a)))[..., None]


def extend(net, loop, centres, radii, axis0, even=3, depth=None, marks=None, uv0=(0, 0)):
    """Goes on from an existing loop (an armhole, a leg opening) along a path. The first rings keep the angles of the loop, so
    nothing twists; after `even` rings the spacing is regular. Returns the ids, loop included."""
    C = np.asarray(centres, float); n = len(loop); L = net.points()[loop]
    t = unit(np.gradient(C, axis=0)); t[0] = unit(axis0)
    ref = unit(np.cross(t[0], [0, 1, 0]))
    if np.linalg.norm(np.cross(t[0], [0, 1, 0])) < 1e-3:
        ref = np.array([1., 0, 0])
    q = L - L.mean(0); v0 = np.cross(t[0], ref)
    ang = np.unwrap(np.arctan2(q @ v0, q @ ref)); turn = np.sign(ang[-1] - ang[0])
    flat = ang.mean() + turn * (np.arange(n) - (n - 1) / 2) * 2 * np.pi / n
    rows = [np.asarray(loop)]
    r = np.broadcast_to(radii, len(C)); d = r if depth is None else np.broadcast_to(depth, len(C))
    for i in range(len(C)):
        u = unit(ref - t[i] * (ref @ t[i])); v = np.cross(t[i], u)
        a = ang + (flat - ang) * min(1, (i + 1) / even)
        m = (i / max(1, len(C) - 1), 0, 0) if marks is None else marks[i]
        rows.append(net.add(C[i] + u * (r[i] * np.cos(a))[:, None] + v * (d[i] * np.sin(a))[:, None], np.broadcast_to(m, (n, 3))))
    ids = np.array(rows)
    net.skin(ids, uv0=uv0)
    return ids


def split_legs(net, last, drop=.02, depth_points=1):
    """Turns the lowest ring of trousers into two leg openings with a strip between them. Returns (left loop, right loop)."""
    n = len(last); h = n // 2
    P = net.points()[last]
    a, b = P[0], P[h]
    mids = [net.add([a * (1 - t) + b * t - [0, 0, drop * np.sin(np.pi * t)]])[0] for t in np.arange(1, depth_points + 1) / (depth_points + 1)]
    left = np.r_[last[:h + 1], mids[::-1]]
    right = np.r_[last[h:], last[0], mids]
    return left, right


def hand(net, wrist, forward, down, size=1., curl=(.18, .22, .26, .32), fan=(.10, .02, -.07, -.17), palm=(.034, .0125), lengths=(.040, .045, .041, .032)):
    """Left hand with four fingers and a thumb. Joints have three loops each. `forward` runs along the fingers, `down` out of the palm.
    Returns the joints of every finger, for bones and `hand_weights`, and the rows of the palm."""
    f, n = unit(forward), np.asarray(down, float); n = unit(n - f * (n @ f)); side = np.cross(n, f)          # side: towards the thumb
    at = lambda a, b, c: np.asarray(wrist) + (f * a + side * b + n * c) * size
    half, thick = palm
    if at(0, 1, 0)[1] > at(0, 0, 0)[1]:
        side = -side
    K = .062                                                                                             # wrist to knuckles
    rows = np.array([-.022, -.006, .012, .026, .042, K]); wide = curve([(-.022, .0195), (-.006, .0200), (.012, .029), (.026, .0345), (.042, .0345), (K, .0335)])
    deep = curve([(-.022, .0150), (-.006, .0145), (.012, .0155), (.026, .0145), (.042, .0125), (K, .0100)])
    k = np.linspace(1, -1, 9)                                                                            # thumb side to little finger, two cells each
    ids = []
    for a in rows:
        w, d = wide(a), deep(a); arch = np.sqrt(np.maximum(0, 1 - (.93 * k) ** 2)) * .62 + .38
        slant = np.where(a > .04, -.004 * np.abs(k + .25) ** 1.5 * (a - .04) / .022, 0)
        top = [at(a + s, w * x, -d * h) for x, h, s in zip(k, arch, slant)]; bot = [at(a + s, w * x, d * h * (.9 + .25 * np.exp(-((x - .6) / .35) ** 2) * (a < .04))) for x, h, s in zip(k, arch, slant)]
        ids.append(net.add(top + bot[::-1], np.broadcast_to((a, 0, 0), (18, 3))))
    ids = np.array(ids)
    # thumb: a hole in the thumb-side strip (between the last and the first vertex of the ring), two cells long
    hole = {(1, 17), (2, 17)}
    net.skin(ids, skip=hole)
    joints = {}

    def finger(loop, path, radii, marks):
        P = np.asarray(path, float); m = len(loop); Lp = net.points()[loop]
        t = unit(np.gradient(P, axis=0)); t[0] = unit(P[1] - Lp.mean(0))
        u0 = unit(Lp[0] - Lp.mean(0)); ids = [np.asarray(loop)]
        q = Lp - Lp.mean(0); u = unit(u0 - t[0] * (u0 @ t[0])); v = np.cross(t[0], u); ang = np.unwrap(np.arctan2(q @ v, q @ u))
        flat = ang.mean() + np.sign(ang[-1] - ang[0]) * (np.arange(m) - (m - 1) / 2) * 2 * np.pi / m
        for i in range(len(P)):
            u = unit(u - t[i] * (u @ t[i])); v = np.cross(t[i], u); a = ang + (flat - ang) * min(1, (i + 1) / 2)
            ids.append(net.add(P[i] + (u * np.cos(a)[:, None] + v * np.sin(a)[:, None]) * radii[i] * size, np.broadcast_to(marks[i], (m, 3))))
        net.skin(np.array(ids))
        net.cap(ids[-1], point=P[-1] + t[-1] * radii[-1] * .55 * size, attr=marks[-1])
    for i, (ln, c, s, name) in enumerate(zip(lengths, curl, fan, ('Index', 'Middle', 'Ring', 'Little'))):
        e = ids[-1]; loop = np.array([e[2 * i], e[2 * i + 1], e[2 * i + 2], e[15 - 2 * i], e[16 - 2 * i], e[17 - 2 * i]])
        base = net.points()[loop].mean(0)
        d1 = unit(f + side * s + n * c * .5); d2 = unit(f + side * s * .8 + n * c * 1.6); d3 = unit(f + side * s * .6 + n * c * 2.6)
        l1, l2, l3 = (np.array([.46, .30, .24]) * ln * size)
        j0, j1 = base, base + d1 * l1; j2 = j1 + d2 * l2; tip = j2 + d3 * l3; r = (.0079 - .0007 * (i == 3)) * np.array([1, .98, 1., .97, .93, .95, .90, .78])
        path = [base + d1 * l1 * .3, base + d1 * l1 * .78, j1, j1 + d2 * l2 * .25, j1 + d2 * l2 * .75, j2, j2 + d3 * l3 * .3, j2 + d3 * l3 * .85]
        finger(loop, path, r, [(1 + i, t, 0) for t in np.linspace(.1, 1, 8)])
        joints[name] = (j0, j1, j2, tip)
    loop = np.array([ids[1, 17], ids[1, 0], ids[2, 0], ids[3, 0], ids[3, 17], ids[2, 17]])
    b = at(.006, .016, .004); t1 = at(.026, .038, .010); t2 = at(.043, .049, .013); tip = at(.060, .056, .014)
    path = [b * .45 + t1 * .55, b * .2 + t1 * .8, t1, t1 * .7 + t2 * .3, t1 * .25 + t2 * .75, t2, t2 * .65 + tip * .35, t2 * .12 + tip * .88]
    finger(loop, path, np.array([.0112, .0102, .0096, .0090, .0087, .0088, .0084, .0070]), [(5, t, 0) for t in np.linspace(.1, 1, 8)])
    joints['Thumb'] = (b, t1, t2, tip)
    return joints, ids


def hand_weights(V, A, joints, fore=None, side='left'):
    """Uses the painter's numbers of `hand` (which finger, where), so fingers that lie close together never pull at each other."""
    from .rig import along
    w = {}; which = np.round(A[:, 0]).astype(int); which[A[:, 0] < .9] = 0
    W = {side + 'Hand': np.ones(len(V))}
    for i, name in enumerate(('Index', 'Middle', 'Ring', 'Little', 'Thumb')):
        on = which == i + 1; j = joints[name]
        names = [side + 'Hand'] + [side + name + s for s in (('Metacarpal', 'Proximal', 'Distal') if name == 'Thumb' else ('Proximal', 'Intermediate', 'Distal'))]
        start = j[0] - (j[1] - j[0])
        c = along(V, names, [start, *j], [.008 if name == 'Thumb' else .006, .0045, .004])
        for b in names:
            W[b] = W.get(b, np.zeros(len(V))) * 1.
            W[b] = np.where(on, c[b], W[b])
    if fore is not None:
        t = step(.004, -.016, (V - fore[1]) @ unit(fore[1] - fore[0]))
        for b in list(W):
            W[b] = W[b] * (1 - np.where(which == 0, t, 0))
        W[side + 'LowerArm'] = np.where(which == 0, t, 0)
    return W
