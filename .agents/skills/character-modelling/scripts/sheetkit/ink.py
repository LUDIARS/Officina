"""A pen for character sheets: filled forms with a drawn shade, lines that swell and taper, hair in locks. Places are metres
(x to the right of the picture, z up from the ground), so the same drawing serves the three views and, larger, the close-ups."""
import contextlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def rgb(c):
    if isinstance(c, str): return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
    return np.asarray(c, np.float32)


def mix(a, b, t): return rgb(a) * (1 - t) + rgb(b) * t


def ease(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def curve(p, closed=False, n=14):
    """Through all points (centripetal Catmull-Rom: no overshoot). A point with a third value is a corner."""
    p = [tuple(q) + (0,) * (3 - len(q)) for q in p]
    if closed:
        cut = [i for i, q in enumerate(p) if q[2]]
        if not cut:
            m = len(p); return np.vstack([_span(*[np.array(p[(i + k) % m][:2], float) for k in (-1, 0, 1, 2)], n) for i in range(m)])
        p = p[cut[0]:] + p[:cut[0] + 1]
    cut = sorted({0, len(p) - 1, *[i for i, q in enumerate(p) if q[2]]}); out = []
    for a, b in zip(cut, cut[1:]):
        q = [np.array(x[:2], float) for x in p[a:b + 1]]; m = len(q)
        if m == 2: out.append(np.linspace(q[0], q[1], n, endpoint=False)); continue
        g = [2 * q[0] - q[1]] + q + [2 * q[-1] - q[-2]]; out += [_span(*g[i:i + 4], n) for i in range(m - 1)]
    out.append(np.array([p[-1][:2]], float)); return np.vstack(out)


def _span(a, b, c, d, n):
    k = lambda u, v: max(np.hypot(*(v - u)) ** .5, 1e-6); t0 = 0.; t1 = t0 + k(a, b); t2 = t1 + k(b, c); t3 = t2 + k(c, d); t = np.linspace(t1, t2, n, endpoint=False)[:, None]
    A = (t1 - t) / (t1 - t0) * a + (t - t0) / (t1 - t0) * b; B = (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * c; C = (t3 - t) / (t3 - t2) * c + (t - t2) / (t3 - t2) * d
    D = (t2 - t) / (t2 - t0) * A + (t - t0) / (t2 - t0) * B; E = (t3 - t) / (t3 - t1) * B + (t - t1) / (t3 - t1) * C; return (t2 - t) / (t2 - t1) * D + (t - t1) / (t2 - t1) * E


def even(q, n):
    """The same line with n places at even distances."""
    q = np.asarray(q, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; t = np.linspace(0, s[-1], n); return np.stack([np.interp(t, s, q[:, i]) for i in (0, 1)], 1)


def normal(q):
    d = np.gradient(q, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-9)[:, None]; return np.stack([-d[:, 1], d[:, 0]], 1)


def mirror(p): return [(-q[0], *q[1:]) for q in p]


def solid(c):
    """What is nearly black becomes black: one dark form instead of a dark colour."""
    c = rgb(c); g = float(c @ np.array([.3, .59, .11], np.float32)); return mix(c, '#14121a', .55) if g < .165 else c


def printed(c):
    """Inks on paper: a little duller and warmer than light."""
    c = np.asarray(c, np.float32); g = (c @ np.array([.3, .59, .11], np.float32))[..., None]; return .018 + (g + (c - g) * .84) * np.array([.985, .972, .938], np.float32) * .975


class Ink:
    """One picture. px: pixels per metre, (ox, oz): pixels of the place (0, 0). ss: how much larger it is drawn before it is reduced."""
    def __init__(s, w, h, px, ox, oz, ss=2, line=1., seed=3, mode='anime', warp=None):
        s.size = (w, h); s.ss = ss; s.k = px * ss; s.o = np.array([ox, oz], float) * ss; s.W, s.H = w * ss, h * ss; s.px = px; s.weight = line; s.lw = line * ss * (px / 1000) ** .62
        s.rgb = np.ones((s.H, s.W, 3), np.float32); s.a = np.zeros((s.H, s.W), np.float32); s.clips = []; s.rnd = np.random.default_rng(seed); s.inkc = rgb('#4a2c34'); s.move = np.zeros(2); s.flip = 1; s.mode = mode; s.warp = warp; s.shade = .55 if mode == 'manga' else 1.  # how much of the shade a print keeps

    # -- places
    def at(s, p):
        p = np.asarray(p, float)[:, :2] * [s.flip, 1] + s.move; p = p if s.warp is None else s.warp(p); return np.stack([s.o[0] + p[:, 0] * s.k, s.o[1] - p[:, 1] * s.k], 1)

    @contextlib.contextmanager
    def shifted(s, x=0., z=0., flip=1):
        a, b = s.move, s.flip; s.move = a + np.array([x * b, z]); s.flip = b * flip
        try: yield s
        finally: s.move, s.flip = a, b

    @contextlib.contextmanager
    def free(s):
        """Without the change of proportions: what is drawn in the with block stands where its metres say."""
        w, s.warp = s.warp, None
        try: yield s
        finally: s.warp = w

    def box(s, q, pad=2):
        x0, y0 = np.floor(q.min(0) - pad).astype(int); x1, y1 = np.ceil(q.max(0) + pad).astype(int) + 1; x0, y0, x1, y1 = max(0, x0), max(0, y0), min(s.W, x1), min(s.H, y1); return None if x1 <= x0 or y1 <= y0 else (x0, y0, x1, y1)

    def _poly(s, q, b):
        im = Image.new('L', (b[2] - b[0], b[3] - b[1])); ImageDraw.Draw(im).polygon([tuple(v) for v in (q - [b[0], b[1]])], fill=255); return np.asarray(im, np.float32) / 255

    def _clip(s, m, b):
        for c, cb in s.clips:
            o = np.zeros_like(m); x0, y0, x1, y1 = max(b[0], cb[0]), max(b[1], cb[1]), min(b[2], cb[2]), min(b[3], cb[3])
            if x1 > x0 and y1 > y0: o[y0 - b[1]:y1 - b[1], x0 - b[0]:x1 - b[0]] = c[y0 - cb[1]:y1 - cb[1], x0 - cb[0]:x1 - cb[0]]
            m = m * o
        return m

    def put(s, m, b, c, alpha=1., mul=False):
        """Colour c (one, or one per pixel) through the mask."""
        m = (s._clip(m, b) * alpha)[..., None]; R = s.rgb[b[1]:b[3], b[0]:b[2]]
        if mul: R *= 1 - m + m * c; return
        A = s.a[b[1]:b[3], b[0]:b[2], None]; o = m + A * (1 - m); R[:] = np.where(o > 1e-4, (c * m + R * A * (1 - m)) / np.maximum(o, 1e-4), R); A[:] = o

    # -- forms
    def fill(s, p, c, alpha=1., mul=False, soft=0., to=None, ax=None):
        """c: colour; with to and ax=(x0, z0, x1, z1) it runs from c to `to` along that way. soft: blur of the edge in metres."""
        if s.mode == 'real' and mul: soft = max(soft * 1.6, .0030)
        if s.mode == 'manga':                                                                                     # a print: flat colours with hard edges, hardly any shade
            if alpha < .97 and not mul: return                                                                       # no glow, no gloss, no blush
            to = None; soft = 0.; c = c if mul else solid(c)
        q = s.at(p); r = soft * s.k; b = s.box(q, 2 + 3 * r)
        if not b: return
        m = s._poly(q, b)
        if r > .3: m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
        if mul and s.mode == 'manga': return s.hatch(m, b, alpha)                                                  # shade is drawn by the pen
        s.put(m, b, s.ramp(b, c, to, ax), alpha, mul)

    def ramp(s, b, c, to, ax):
        if to is None: return rgb(c)
        y, x = np.mgrid[b[1]:b[3], b[0]:b[2]]; e = s.at([ax[:2], ax[2:]]); d = e[1] - e[0]; t = np.clip(((x - e[0, 0]) * d[0] + (y - e[0, 1]) * d[1]) / max(d @ d, 1e-9), 0, 1)[..., None]; t = np.clip((t - .34) / .42, 0, 1) if s.mode == 'manga' else t; t = t * t * (3 - 2 * t); return (rgb(c) * (1 - t) + rgb(to) * t).astype(np.float32)

    def side(s, p, c, dx, dz, soft=.0012, alpha=1.):
        """Shade (multiplied) along the sides that look away from the light: what the form leaves when it is moved by (dx, dz)."""
        q = s.at(p); b = s.box(q)
        if not b: return
        m = s._poly(q, b)
        if s.mode == 'real': return s.volume(m, b, rgb(c), alpha)
        d = np.array([dx * s.k, -dz * s.k]); h = s._poly(q + d, b); k = np.clip(m - h, 0, 1); r = soft * s.k
        if s.mode == 'manga': return s.hatch(k, b, alpha, side=True) if np.hypot(*d) > 1.5 * s.lw and k.sum() > (7.5 * s.lw) ** 2 else None
        if r > .3: k = np.asarray(Image.fromarray((k * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255 * m
        s.put(k, b, rgb(c), alpha, True)

    def hatch(s, m, b, alpha=1., side=False, turn=None, gap=1., w=1., ink=None):
        """Slanting strokes of a pen over the places of the mask: pressed where they begin, lifted where they end, with the small unevenness of a hand.
        They cross a long form; otherwise they run from the upper right to the lower left. Neighbours share one grid, so shades that meet go on."""
        m = m * (s.a[b[1]:b[3], b[0]:b[2]] > .5); st = max(1, int(min(m.shape) / 60)); Y, X = np.nonzero(m[::st, ::st] > .5)
        if len(Y) < 6: return
        Y, X = Y * st + b[1], X * st + b[0]; cx, cy = X.mean(), Y.mean(); under = s.rgb[Y, X].mean(0); tone = float(under @ np.array([.3, .59, .11], np.float32)); skin = under[0] > .84 and under[1] > .68 and under[0] - under[2] > .05
        if tone < .17 or (side and skin): return                                                                    # black stays black; a limb keeps its plain colour
        if turn is None:
            C = np.cov(np.stack([X - cx, Y - cy])) + np.eye(2) * 1e-6; e, v = np.linalg.eigh(C); a = np.degrees(np.arctan2(-v[1, 1], v[0, 1])) % 180; turn = (a - 48 if 62 < a <= 152 else a + 48) % 180 if e[1] > 4.5 * e[0] else 52
        turn = round(turn / 12) * 12 + 2; r = np.radians(turn); D = np.array([np.cos(r), -np.sin(r)]); N = np.array([np.sin(r), np.cos(r)]); D = D if D[1] > 0 else -D; lw = s.lw; sp = lw * 5.0 * gap; c = ink if ink is not None else mix(under * .5, '#6e3326', .8) if skin else mix(under * .25, '#15111a', .82)
        u = (X * N[0] + Y * N[1]); v = X * D[0] + Y * D[1]; im = Image.new('L', (b[2] - b[0], b[3] - b[1])); d = ImageDraw.Draw(im); v0, v1 = v.min() - 2, v.max() + 2; T = np.arange(v0, v1, max(1., lw * .5))
        for k in range(int(np.floor(u.min() / sp)), int(np.ceil(u.max() / sp)) + 1):
            z = np.random.default_rng((k * 7919 + int(turn) * 31) & 0xffffff); o = (k + z.uniform(-.17, .17)) * sp; tilt = z.uniform(-.035, .035); q = np.outer(T, D) + np.outer(o + (T - (v0 + v1) / 2) * tilt, N); xi, yi = (q[:, 0] - b[0]).astype(int), (q[:, 1] - b[1]).astype(int); ok = (xi >= 0) & (yi >= 0) & (xi < m.shape[1]) & (yi < m.shape[0]); on = np.zeros(len(T), bool); on[ok] = m[yi[ok], xi[ok]] > .5
            g = np.flatnonzero(np.diff(np.r_[0, on.astype(int), 0]))
            for i, j in zip(g[::2], g[1::2]):
                L = (j - i) * (T[1] - T[0]) if len(T) > 1 else 0
                if L < (6. if skin else 2.6) * lw: continue
                e = j - int((j - i) * z.uniform(0, .16)); f = q[i:max(e, i + 2)]; t = np.linspace(0, 1, len(f)); h = lw * 1.62 * w * (.85 if skin else 1.) * z.uniform(.78, 1.18) * np.minimum(1, t / .10 + .35) * (1 - .88 * t ** 1.7) / 2; A, B = f + N * h[:, None] - b[:2], f - N * h[:, None] - b[:2]; d.polygon([tuple(x) for x in np.vstack([A, B[::-1]])], fill=255)
        s.put(np.asarray(im, np.float32) / 255, b, c, 1.)

    def volume(s, m, b, c, alpha=1.):
        """Smooth shade of a rounded form with the light from the upper left."""
        from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as blur, zoom
        f = max(1, int(min(m.shape) / 110)); n = np.pad(m[::f, ::f], 2); D = edt(n > .5); R = max(D.max(), 1.); R = min(R, 1.6 * max(np.median(D[n > .5]) if (n > .5).any() else 1., 1.)); z = np.sqrt(np.clip(2 * R * np.minimum(D, R) - np.minimum(D, R) ** 2, 0, None)); z = blur(z, max(.8, R * .22)); gy, gx = np.gradient(z); w = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); l = (.46 * gx + .50 * gy + .73) * w; k = np.clip((.80 - l) / .75, 0, 1.15); g = np.clip((l - .90) / .10, 0, 1)
        k, g = [np.asarray(Image.fromarray(v[2:-2, 2:-2].astype(np.float32)).resize((m.shape[1], m.shape[0]), Image.BICUBIC)) for v in (k, g)]; s.put(np.clip(m * k, 0, 1), b, c * .96, alpha, True); s.put(np.clip(m * g, 0, 1), b, rgb('#fffaf0'), .13 * alpha)

    @contextlib.contextmanager
    def inside(s, p):
        q = s.at(p); b = s.box(q) or (0, 0, 1, 1); s.clips.append((s._poly(q, b), b))
        try: yield s
        finally: s.clips.pop()

    @contextlib.contextmanager
    def form(s, pts, c, line=1.9, ink=None, shade=None, by=(-.010, .006), to=None, ax=None, soft=.0012, alpha=1., raw=False, cast=None, sides=None):
        """A filled form; what is drawn in the with block stays inside it, its outline comes last. shade: colour multiplied on the far
        sides, by: how far. cast=(dx, dz, colour): shadow it throws on what is there already."""
        p = np.asarray(pts, float) if raw else curve(pts, True)
        if cast: s.fill(p + np.array(cast[:2]), cast[2], mul=True, soft=cast[3] if len(cast) > 3 else .0015)
        s.fill(p, c, alpha, to=to, ax=ax)
        if shade is not None: s.side(p, shade, *by, soft=soft)
        with s.inside(p): yield p
        if line: s.edge(p, line, ink if ink is not None else s.inkc, sides)

    def edge(s, p, w, ink, sides=None):
        """Outline: a little heavier below and on the right, where the light doesn't reach."""
        q = np.vstack([p, p[:1]]); q = even(q, max(24, min(900, int(np.hypot(*np.diff(s.at(q), axis=0).T).sum() / (2.2 * s.ss))))); n = normal(q); a = np.sum((q - np.roll(q, 1, 0)) * 0, 1); area = np.sum(q[:-1, 0] * q[1:, 1] - q[1:, 0] * q[:-1, 1]); o = -n if area > 0 else n
        k = .78 + .42 * np.clip(o[:, 0] * .55 - o[:, 1] * .75, -.4, 1) + a
        if s.mode == 'manga': u = np.linspace(0, 1, len(q)); k = .62 + 1.75 * np.clip(o[:, 0] * .55 - o[:, 1] * .75, -.28, 1) + .30 * np.sin(u * 19 + 1) + .20 * np.sin(u * 43 + 2) + .06 * np.sin(u * 173)
        if s.mode == 'real': s.stroke(q, w * k * .62, mix(ink, '#6b4a44', .30), raw=True, taper=None, alpha=.50, keep=True); return
        s.stroke(q, w * k, ink, raw=True, taper=None, keep=True)

    def form_(s, *a, **k):
        with s.form(*a, **k) as p: return p

    def stroke(s, p, w, ink=None, taper=(.35, .35), raw=False, alpha=1., least=.0, mul=False, keep=False):
        """A line. w: width in pixels at 1000 per metre, one or per place; taper: share of the length over which it thins at the two ends."""
        q = np.asarray(p, float) if raw else curve(p); ink = s.inkc if ink is None else rgb(ink)
        if not raw: L = np.hypot(*np.diff(s.at(q), axis=0).T).sum(); q = even(q, max(6, min(400, int(L / (2.5 * s.ss)) + 4)))
        if s.mode == 'manga' and alpha < .9 and ink.sum() > 1.5: return                                                # gloss
        ink = mix(ink, '#17121a', .62) if s.mode == 'manga' and ink.sum() < 1.5 else ink; n = len(q); w = np.broadcast_to(np.asarray(w, float), (n,)) * s.lw
        if s.mode == 'manga': w = w * (1.95 if keep else 1.35); w = w if keep or not taper else w * (.55 + .75 * np.sin(np.pi * np.linspace(0, 1, n) ** .8))
        fold = s.mode == 'real' and not keep and taper and float(np.max(w)) < 2.3 * s.lw and not mul and ink.sum() < 1.5
        if taper: t = np.linspace(0, 1, n); w = w * (least + (1 - least) * np.minimum(1, t / taper[0] if taper[0] else 1.) ** .8 * np.minimum(1, (1 - t) / taper[1] if taper[1] else 1.) ** .8)
        P = s.at(q); b = s.box(P, 2 + w.max())
        if not b: return
        N = np.gradient(P, axis=0); N /= np.maximum(np.hypot(*N.T), 1e-9)[:, None]; N = np.stack([-N[:, 1], N[:, 0]], 1); z = 4; A = ((P + N * w[:, None] / 2) - [b[0], b[1]]) * 1.; B = ((P - N * w[:, None] / 2) - [b[0], b[1]]) * 1.; im = Image.new('L', (b[2] - b[0], b[3] - b[1])); d = ImageDraw.Draw(im); thin = float(np.median(w)) < 1.4; C = P - [b[0], b[1]]
        for i in range(n - 1):
            if w[i] + w[i + 1] < .25: continue
            d.polygon([tuple(A[i]), tuple(A[i + 1]), tuple(B[i + 1]), tuple(B[i])], fill=255)
            if w[i] > 3: r = w[i] / 2 - .5; d.ellipse((C[i, 0] - r, C[i, 1] - r, C[i, 0] + r, C[i, 1] + r), fill=255)
        if fold:                                                                                                # a fold: a soft valley, hardly a line
            r = 2.2 * s.lw * max(.6, float(np.median(w)) / s.lw); e = s.box(P, 2 + 5 * r); im2 = Image.new('L', (e[2] - e[0], e[3] - e[1])); ImageDraw.Draw(im2).line([tuple(v) for v in P - [e[0], e[1]]], fill=255, width=max(1, int(r * 1.7)), joint='curve'); v = np.asarray(im2.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255; s.put(np.clip(v * 1.25, 0, 1), e, mix(ink, '#ffffff', .42), alpha * .62, True); alpha = alpha * .42
        s.put(np.asarray(im, np.float32) / 255, b, ink, alpha * (min(1., max(.35, float(np.median(w)) / 1.2)) if thin else 1.), mul)

    def dot(s, x, z, a, b=None, c='#ffffff', turn=0., alpha=1., soft=0., mul=False, to=None, ax=None):
        t = np.linspace(0, 2 * np.pi, 64, endpoint=False); b = a if b is None else b; u, v = a * np.cos(t), b * np.sin(t); r = np.radians(turn); q = np.stack([x + u * np.cos(r) - v * np.sin(r), z + u * np.sin(r) + v * np.cos(r)], 1); s.fill(q, c, alpha, mul, soft, to, ax); return q

    # -- a lock of hair
    def lock(s, pts, w, hue, sp=.45, r0=.45, pw=1.35, full=.35, line=1.5, strands=3, shade=.55, glow=None, tone=0., seam=(.25, .0), cast=None, ends=None):
        """pts: way from root to tip; w: half width. hue: Hue. glow: height of the band of light, a number or a function of x."""
        c = even(curve(pts), 90); n = normal(c); t = np.linspace(0, 1, 90); h = w * (r0 + (1 - r0) * ease(0, full, t)) * np.where(t < sp, 1, 1 - np.clip((t - sp) / (1 - sp), 0, 1) ** pw); A, B = c + n * h[:, None], c - n * h[:, None]; p = np.vstack([A, B[::-1]]); r = s.rnd
        if cast: s.fill(p + np.array(cast[:2]), cast[2], mul=True, soft=.0015)
        a, b = hue.at(tone); g = hue.along; s.fill(p, a, to=b, ax=hue.ax if g is None else (*c[int(g[0] * 89)], *c[int(g[1] * 89)])); s.side(p, hue.dark, -.55 * w, .0, soft=w * .10, alpha=shade)
        with s.inside(p):
            for k in range(strands):
                u = (k + .5 + .5 * (r.random() - .5)) / strands * 2 - 1; t0 = r.uniform(.02, .45); t1 = t0 + r.uniform(.25, .55); i = (t >= t0) & (t <= min(t1, .97))
                if i.sum() > 4: s.stroke((c + n * (h * u)[:, None])[i], line * r.uniform(.40, .72), hue.line, (.4, .5), raw=True, alpha=.62)
            if glow is not None: s.glow(c, n, h, t, glow, hue, w)
        o = ends or (1., 1.)
        for q in (A, B): s.stroke(q, line, hue.ink, seam if seam[1] else (seam[0], .06), raw=True)
        return p

    def glow(s, c, n, h, t, at, hue, w):
        """Band of light across a lock: one soft form with an uneven upper edge and teeth that run down along the strands."""
        y = at(c[:, 0]) if callable(at) else at; d = c[:, 1] - y; i = np.where(np.sign(d[:-1]) != np.sign(d[1:]))[0]
        if not len(i) or w < .006: return
        i = i[0]; L = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]; r = s.rnd; m = max(2, int(round(w / .0045))); U, D = [], []; P = lambda u, l: np.array([np.interp(L[i] + l, L, c[:, k] + n[:, k] * h * u) for k in (0, 1)]); e = .86
        for k in range(m):
            u0, u1 = (2 * k / m - 1) * e, (2 * (k + 1) / m - 1) * e; top, low = r.uniform(.002, .008), r.uniform(.006, .020) * (1 - .35 * abs(u0 + u1) / 2); um = u0 + (u1 - u0) * r.uniform(.4, .7); U += [P(u0, -top * .3), P(um, -top)]; D += [P(u0, r.uniform(.0, .003)), P(u0 * .6 + um * .4, low * .55), P(um, low), P(u1 * .5 + um * .5, low * .5)]
        U.append(P(e, 0)); q = np.vstack([np.array(U), np.array(D + [P(e, .001)])[::-1]]); s.fill(q, hue.light, .42, soft=.0011); g = q.mean(0); s.fill(g + (q - g) * [.92, .62], hue.light, .50, soft=.0004)

    def image(s, back='#ffffff'):
        o = s.rgb * s.a[..., None] + rgb(back) * (1 - s.a[..., None])
        if s.mode == 'real': g = o @ np.array([.3, .59, .11], np.float32); o = o * .93 + g[..., None] * .07; o = np.where(s.a[..., None] > .01, o * (1 + (.012) * np.random.default_rng(1).standard_normal(o.shape[:2], np.float32)[..., None]), rgb(back) * (1 - s.a[..., None]) + o * s.a[..., None])
        if s.mode == 'manga': o = np.where(s.a[..., None] > .01, printed(o) * s.a[..., None] + rgb(back) * (1 - s.a[..., None]), o)
        im = Image.fromarray((np.clip(o, 0, 1) * 255 + .5).astype(np.uint8)); return im.resize(s.size, Image.LANCZOS)


class Hue:
    """Colours of a head of hair: from root to tip between two heights, and what the pen takes for shade, strands, edge and light."""
    def __init__(s, root, tip, dark, line, ink, light, z0=0, z1=1, along=None): s.along = along; s.root, s.tip, s.dark, s.line, s.ink, s.light = map(rgb, (root, tip, dark, line, ink, light)); s.ax = (0, z0, 0, z1)

    def at(s, tone): f = lambda c: np.clip(c * (1 + tone), 0, 1); return f(s.root), f(s.tip)

    def deep(s, k, tip=None): o = Hue(s.root * k, s.tip * k if tip is None else tip, s.dark, s.line * k, s.ink, s.light * k, s.ax[1], s.ax[3], s.along); return o
