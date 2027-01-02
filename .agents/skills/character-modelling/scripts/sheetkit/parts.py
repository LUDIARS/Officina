"""Parts of bodies and clothes for character sheets: limbs, hands, frills, bows, skirts, folds, buttons."""
import numpy as np
from ink import curve, ease, even, mix, normal, rgb


def limb(c, w, n=70):
    """Outline of a limb: way of its middle line, half widths [(share of the length, width), ...]."""
    q = even(curve(c), n); t = np.linspace(0, 1, n); W = curve([(a, b) for a, b in w]); h = np.interp(t, W[:, 0], W[:, 1]); m = normal(q); return np.vstack([q + m * h[:, None], (q - m * h[:, None])[::-1]]), q, m, h


def across(p, q, m, h, t, w, ink=None, bow=.0, a=-1., b=1., taper=(.3, .3)):
    """A line across a limb at the share t of its length; bow: how far it bends along the limb (metres)."""
    i = min(len(q) - 2, int(t * (len(q) - 1))); d = q[i + 1] - q[i]; d = d / np.hypot(*d); u = np.linspace(a, b, 9); r = q[i] + m[i] * (u * h[i])[:, None] + d * (bow * (1 - u ** 2))[:, None]; p.stroke(r, w, ink, taper, raw=True); return r


def star(x, z, r, k=.50, turn=0.):
    a = np.arange(10) * np.pi / 5 + np.radians(turn); f = np.where(np.arange(10) % 2, k, 1) * r; return np.stack([x + f * np.sin(a), z + f * np.cos(a)], 1)


def puffy_star(p, x, z, r, c, dark, light, ink, line=1.5, turn=0., k=.52):
    """A star with a raised middle: every ray has a light and a dark side."""
    q = star(x, z, r, k, turn); m = []
    for i in range(0, 10, 2):
        a, t, b = q[i - 1], q[i], q[(i + 1) % 10]; m += [a * .86 + t * .14, t * .97 + (a + b) * .015, b * .86 + t * .14]
    p.fill(np.array(m), c)
    if p.mode == 'manga':                                                                                        # one flat colour; the ridges are lines
        [p.stroke([(x, z), tuple(np.array([x, z]) * (1 - e) + q[i] * e)], line * (.8 if i % 2 == 0 else .5), ink, (.0, .5)) for i in range(10) for e in ((.80,) if i % 2 == 0 else (.9,))]; return p.edge(np.array(m), line, rgb(ink))
    for i in range(10):
        a, b = q[i], q[(i + 1) % 10]; n = (a + b) / 2 - [x, z]; l = (n[1] - n[0]) / (np.hypot(*n) + 1e-9); p.fill([(x, z), a * .985 + np.array([x, z]) * .015, b * .985 + np.array([x, z]) * .015], light if l > .45 else c if l > -.5 else dark)
    p.edge(np.array(m), line, rgb(ink))


def button(p, x, z, r, c, dark, light, ink, holes=True, line=1.2):
    if p.mode == 'manga':
        q = p.dot(x, z, r, None, c); p.edge(p.dot(x, z, r * .70, None, c), line * .5, rgb(ink)); [p.dot(x + a * r * .22, z + b * r * .22, r * .11, None, ink) for a in (1, -1) for b in (1, -1)] if holes else None; return p.edge(q, line, rgb(ink))
    p.dot(x + r * .18, z - r * .25, r * 1.04, None, '#9a8a98', alpha=.6, mul=True, soft=r * .15); q = p.dot(x, z, r, None, c, to=dark, ax=(x - r, z + r, x + r, z - r)); p.dot(x, z, r * .72, None, mix(c, light, .35)); p.stroke([(x - r * .62, z + r * .1), (x - r * .30, z + r * .58), (x + r * .25, z + r * .62)], 1000 * r * .18, light, (.4, .4))
    if holes: [p.dot(x + a * r * .22, z + b * r * .22, r * .10, None, ink) for a in (1, -1) for b in (1, -1)]
    p.edge(q, line, rgb(ink))


def frill(p, line, depth, n, c, shade, ink, w=1.4, flare=.12, seed=0, edge=None, pts=None):
    """Gathered cloth along a line; it hangs to the right of the way it is drawn. n: number of folds."""
    q = even(curve(line) if pts is None else pts, n * 12 + 1); m = -normal(q); u = np.linspace(0, n, len(q)); r = np.random.default_rng(seed); ph = np.interp(u, np.arange(n + 1), np.arange(n + 1) + r.uniform(-.13, .13, n + 1)); d = np.gradient(q, axis=0); d /= np.hypot(*d.T)[:, None]
    wave = np.cos(2 * np.pi * ph); side = np.sin(2 * np.pi * ph); dep = depth * np.interp(u, np.arange(n + 1), r.uniform(.94, 1.06, n + 1)); step = np.hypot(*np.diff(q, axis=0).T).sum() / n
    low = q + m * (dep * (1 + .09 * wave))[:, None] + d * (side * step * (.16 + flare))[:, None]; P = np.vstack([q, low[::-1]]); p.fill(P, c)
    with p.inside(P):
        for i in range(n + 1):
            k = min(len(q) - 1, int((i + .25) * 12)); a = q[k]; b = low[min(len(q) - 1, k + 1)]; e = d[k] * step; p.fill([a, a + e * .10, b + e * .36 + m[k] * depth * .2, b - e * .02 + m[k] * depth * .2], shade, mul=True); p.stroke([a, a * .45 + b * .55 - e * .03, b], w * .8, ink, (.05, .5))
            k = min(len(q) - 1, int((i + .72) * 12)); p.stroke([q[k], q[k] * .5 + low[k] * .5], w * .55, ink, (.05, .9))
        if edge is not None: p.stroke(low - m * depth * .16, w * 1.5, edge, None, raw=True)
    p.stroke(low, w, ink, None, raw=True); p.stroke([low[0], q[0]], w, ink, None); p.stroke([low[-1], q[-1]], w, ink, None); return low


def bell(w0, w1, z0, hem, z1, n, amp, sag=.012, cx=0., c1=0., phase=0., swell=.0, m=181):
    """A skirt from the front: half widths w0 (waist) and hem, heights. Returns (hem line, outline, f): f(u, t): place at the angle u (-1..1) and the share t from waist to hem."""
    u = np.linspace(-1, 1, m); S = lambda u: np.sin(u * np.pi / 2); C = lambda u: np.cos(u * np.pi / 2); wave = lambda u: np.cos(n * np.pi * (u + phase))
    def f(u, t):
        u = np.asarray(u, float); t = np.asarray(t, float); half = w0 + (hem - w0) * (t ** .82 if swell == 0 else t ** .82 + swell * np.sin(np.pi * t)); k = ease(.15, 1, t); return np.stack([cx + (c1 - cx) * t + S(u) * half + amp * .9 * k * np.sin(n * np.pi * (u + phase)) * C(u), z0 + (z1 - z0) * t - sag * (.25 + .75 * t) * C(u) - amp * k * wave(u) * (.35 + .65 * C(u))], -1)
    hemline = f(u, np.ones(m)); t = np.linspace(0, 1, 40); return hemline, np.vstack([f(-np.ones(40), t), hemline, f(np.ones(40), t)[::-1], f(u[::-1], np.zeros(m))]), f


def folds(p, f, n, phase, shade, ink, w=1.5, top=.10, rows=(0, 1), seed=1, deep=1.):
    """Folds of a bell: a wedge of shade beside every crest and a line that runs out towards the waist."""
    r = np.random.default_rng(seed); k0 = int(np.ceil((-1 + phase) * n / 2)) - 1
    for k in range(k0, k0 + n + 3):
        u = 2 * k / n - phase
        if not -1.02 < u < 1.02: continue
        a = max(top, r.uniform(top, top + .22)); t = np.linspace(a, 1, 24); g = ease(a, 1, t); L = f(np.full(24, u) - .01, t); R = f(u + (.62 / n) * g * deep, t); p.fill(np.vstack([L, R[::-1]]), shade, mul=True); p.stroke(L, w, ink, (.75, .0), raw=True)
        b = r.uniform(.45, .7); t = np.linspace(b, .985, 14); p.stroke(f(np.full(14, u + 1.05 / n), t), w * .6, ink, (.7, .3), raw=True)


def band(f, t0, t1, m=121):
    u = np.linspace(-1, 1, m); return np.vstack([f(u, np.full(m, t0)), f(u[::-1], np.full(m, t1))])


def loop(p, x, z, out, w, h, c, shade, ink, line=1.6, droop=.0, inner=None, edge=None):
    """One half of a bow."""
    with p.shifted(x, z, out):
        q = [(0, .10 * h), (.22 * w, .36 * h - droop * h * .1), (.62 * w, .56 * h - droop * h * .4), (.94 * w, .42 * h - droop * h * .8), (1.0 * w, -.02 * h - droop * h), (.90 * w, -.46 * h - droop * h), (.55 * w, -.48 * h - droop * h * .5), (.20 * w, -.26 * h), (0, -.12 * h)]
        with p.form(q, c, line, ink, shade, (-.10 * w, .12 * h)):
            p.fill(curve([(.0, .0), (.35 * w, .16 * h - droop * h * .2), (.80 * w, .22 * h - droop * h * .7), (.93 * w, .02 * h - droop * h * .9), (.78 * w, -.20 * h - droop * h * .9), (.35 * w, -.12 * h - droop * h * .2)], True), inner if inner is not None else shade, mul=inner is None, alpha=.9)
            for a, b in ((.32, .45), (.10, .62), (-.16, .55)): p.stroke([(0, a * h * .25), (b * .5 * w, a * h * .72 - droop * h * .15), (b * w, a * h * 1.02 - droop * h * .4)], line * .8, ink, (.05, .9))
            if edge is not None: e = curve(q, True); k = (e[:, 0] > .30 * w); p.stroke(e[k] * [.94, .90] - [0, droop * h * .05], line * 1.5, edge, None, raw=True)
        p.stroke([(.35 * w, .16 * h - droop * h * .2), (.80 * w, .22 * h - droop * h * .7), (.93 * w, .02 * h - droop * h * .9), (.78 * w, -.20 * h - droop * h * .9), (.35 * w, -.12 * h - droop * h * .2)], line * .7, ink, (.5, .5))


def knot(p, x, z, w, h, c, shade, ink, line=1.6):
    with p.shifted(x, z):
        with p.form([(-.5 * w, .38 * h), (0, .5 * h), (.5 * w, .38 * h), (.56 * w, 0), (.5 * w, -.40 * h), (0, -.5 * h), (-.5 * w, -.40 * h), (-.56 * w, 0)], c, line, ink, shade, (-.18 * w, .14 * h)):
            for a in (-.24, .06, .30): p.stroke([(a * w, .45 * h), (a * w * .6, .05 * h), (a * w * 1.1, -.42 * h)], line * .7, ink, (.3, .6))


def tail(p, pts, w0, w1, c, shade, ink, line=1.6, notch=.35, edge=None, folds_=2):
    """End of a ribbon: widens, ends in a notch."""
    q = even(curve(pts), 50); n = normal(q); t = np.linspace(0, 1, 50); h = (w0 + (w1 - w0) * ease(0, .8, t)) / 2; A, B = q + n * h[:, None], q - n * h[:, None]; d = q[-1] - q[-4]; d /= np.hypot(*d); P = np.vstack([A, [A[-1] + d * w1 * .15], [q[-1] - d * w1 * notch], [B[-1] + d * w1 * .15], B[::-1]])
    with p.form(P, c, line, ink, shade, (-w1 * .28, 0.), raw=True):
        for i in range(folds_): u = (i + 1) / (folds_ + 1) * 2 - 1; p.stroke((q + n * (h * u * .8)[:, None])[2:int(50 * p.rnd.uniform(.45, .8))], line * .75, ink, (.05, .9), raw=True)
        if edge is not None:
            for a in (.16, .24): i = int(50 * (1 - a * .8)); p.stroke([A[i], q[i] - d * w1 * notch * .55, B[i]], line * 1.5, edge, None)
    return q


def hand(p, x, z, turn, size, skin, shade, ink, flip=1, line=1.6, spread=1., bend=0.):
    """A relaxed hand, seen on its back with the thumb on the near side. turn: degrees the fingers point to (0 down, + to the right). size: length of the hand."""
    line *= .5 if p.mode == 'manga' else 1
    a = np.radians(turn); R = np.array([[np.cos(a), np.sin(a)], [np.sin(a), -np.cos(a)]]); s = size; M = lambda q: [tuple(np.array([x, z]) + R @ (np.array(v[:2]) * [flip * s, s])) + tuple(v[2:]) for v in q]
    def digit(b, t, w, k=.0):
        b, t = np.array(b), np.array(t); d = t - b; n = np.array([d[1], -d[0]]); m = (b + t) / 2 + n * k; P, q, nn, h = limb(M([tuple(b), tuple(m), tuple(t)]), [(0, w * s * .96), (.45, w * s), (.78, w * s * .90), (.93, w * s * .62), (1, w * s * .22)], 40); p.form_(P, skin, line, ink, shade, (-w * s * .5, w * s * .2), raw=True)
    for b, t, w, k in (((.155, .46), (.215 * spread, .86), .058, -.08), ((.070, .50), (.10 * spread, .985), .064, -.06), ((-.020, .50), (-.015 * spread, 1.0), .066, -.03), ((-.110, .47), (-.13 * spread, .93), .064, .0)): digit(b, t, w, k + bend)
    with p.form(M([(-.105, -.06, 1), (-.150, .10), (-.185, .26), (-.185, .40), (-.165, .52), (-.05, .565), (.08, .555), (.195, .50), (.205, .36), (.160, .14), (.110, -.06, 1)]), skin, line, ink, shade, (-.05 * s, .02 * s)):
        pass
    p.fill(curve(M([(-.15, .36), (-.15, .56), (-.02, .60), (.10, .59), (.19, .53), (.19, .36), (0, .33)]), True), skin); digit((-.145, .16), (-.265, .55), .070, .10); p.fill(curve(M([(-.10, .04), (-.15, .14), (-.17, .24), (-.10, .32), (-.02, .2)]), True), skin)
    for u in (-.065, .025, .112): p.stroke(M([(u, .56), (u + .004, .49)]), line * .8, ink, (.1, .8))


def seam(p, pts, gap, c, w=1.0):
    """Stitches along a line."""
    q = curve(pts); L = np.hypot(*np.diff(q, axis=0).T).sum(); q = even(q, max(3, int(L / gap) * 2)); [p.stroke(q[i:i + 2], w, c, None, raw=True) for i in range(0, len(q) - 1, 2)]
