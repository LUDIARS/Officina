"""Hair from locks that lie on a guide surface: the skull, pushed out, and below it a hanging curtain."""
import numpy as np
from .atlas import blend
from .mesh import Net, bump, curve, step, unit


class Guide:
    """Places on the hair: angle in degrees (0 front, positive to the character's left), height in metres, lift above the guide."""

    def __init__(self, head, puff=.014, hang=1.0, flare=0., back=None, front=None, part=72):
        """back, front: for hair longer than the neck, tables of (height, y) of what it lies on, back and breast with clothes. Without them
        it hangs straight down from the skull, through the shoulders. Hair up to `part` degrees from the front falls to the front."""
        self.h, self.puff, self.hang, self.flare, self.part = head, puff, hang, flare, part
        self.back, self.front = (curve(t) if t else None for t in (back, front)); self.start = [max(z for z, _ in t) if t else 0 for t in (back, front)]

    def falls(self, path):
        """Whether a strand with these control points falls to the front: where its lower half lies decides for all of it."""
        a = np.array([p[0] for p in path[len(path) // 2:]], float); return bool(np.median(np.abs((a + 180) % 360 - 180)) <= self.part)

    def run(self, z):
        """Height -> way along the hair from eye height, upwards positive. Equal steps of it are equal lengths of hair, also over the crown."""
        s = self.h.s; h = s['crown_z'] + self.puff - s['eye_z']; d = np.asarray(z, float) - s['eye_z']
        return np.where(d > 0, h * np.arcsin(np.clip(d / h, 0, 1)), d)

    def height(self, run):
        s = self.h.s; h = s['crown_z'] + self.puff - s['eye_z']
        return s['eye_z'] + np.where(np.asarray(run) > 0, h * np.sin(np.minimum(np.pi / 2, np.maximum(run, 0) / h)), run)

    def at(self, deg, z, lift=0., ahead=None):
        """ahead: True falls over the breast, False down the back, None: each place by its own angle, which is right for a surface around the head. A strand
        stays on one side of the shoulder from root to tip, or it runs straight across the shoulder from front to back."""
        deg, z, lift = np.broadcast_arrays(np.asarray(deg, float), np.asarray(z, float), np.asarray(lift, float)); s = self.h.s; ez = s['eye_z']
        top = s['crown_z'] + self.puff; r = np.arcsin(np.clip((z - ez) / (top - ez), 0, 1)) * 2 / np.pi
        mid = np.array([0, s['middle'], ez]); grow = 1 + self.puff / s['half']
        d = (self.h.base(np.radians(deg), np.maximum(r, 0)) - mid) * [grow, grow, (top - ez) / (s['crown_z'] - ez)]
        below = np.maximum(0, ez - z); k = np.where(below > 0, self.hang + self.flare * below, 1); d[..., 0] *= k; d[..., 1] *= k
        out = unit(d * [1, 1, .9]); out[..., 2] = np.where(below > 0, 0, out[..., 2]); out = unit(out)
        q = mid + d; q[..., 2] = np.where(below > 0, z, q[..., 2])
        q = q + out * lift[..., None]; ahead = np.abs((deg + 180) % 360 - 180) <= self.part if ahead is None else np.full(deg.shape, bool(ahead)); soft = lambda a, b: np.logaddexp(a / .01, b / .01) * .01
        for on, table, top, s in ((~ahead, self.back, self.start[0], 1), (ahead, self.front, self.start[1], -1)):
            if table is None:
                continue
            x, y, h = (q[..., i].copy() for i in range(3)); ground = s * table(h) * (1 - .10 * (x / .12) ** 2 * (s > 0)) + lift
            q[..., 1] = np.where(on & (h < top + .05), s * soft(s * y, ground), y); k = (on * step(top, top - .11, h))[..., None]
            out = unit(out * (1 - k) + unit(np.stack([.35 * x / .12, np.full(x.shape, float(s)), 0 * x], -1)) * k)
        return q, out


def lock(guide, path, width, thick, rows=9, hollow=.35, mark=0., blunt=False, ahead=None):
    """One lock. path: control points (degrees, height, lift) from root to tip. width, thick: tables over 0..1, half sizes in metres.
    The section is a lens with six corners, bent around the head by `hollow`. The tip closes in a point, or is cut off if blunt
    (then pass sharp=rim(net) to the part). ahead: falls over the breast or down the back, see `Guide.falls`. Returns the net and its centre line."""
    ahead = guide.falls(path) if ahead is None else ahead
    way = lambda t: curve([(i / (len(path) - 1), a, float(guide.run(z)), k) for i, (a, z, k) in enumerate(path)])(t)
    spot = lambda t: (lambda c: guide.at(c[:, 0], guide.height(c[:, 1]), c[:, 2], ahead))(way(t))
    fine = np.linspace(0, 1, 120); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(spot(fine)[0], axis=0), axis=1))]
    t = np.linspace(0, 1, rows); C, N = spot(np.interp(t, d / d[-1], fine))                   # rows at equal distances along the lock
    T = unit(np.gradient(C, axis=0)); S = unit(np.cross(N, T)); N = unit(np.cross(T, S))
    w, h = curve(width)(t)[:, None], curve(thick)(t)[:, None]; net = Net()
    X = ((-1, -.25), (-.52, .75), (.52, .75), (1, -.25), (.5, -.75), (-.5, -.75))
    ids = net.add(np.stack([C + S * w * x + N * (h * y - hollow * w * x * x) for x, y in X], 1),
                  np.stack([np.repeat(t[:, None], 6, 1), np.tile([x for x, _ in X], (rows, 1)), np.full((rows, 6), mark)], -1))
    net.skin(ids); net.cap(ids[0], attr=(0, 0, mark)); net.cap(ids[-1], point=C[-1] + T[-1] * (.001 if blunt else w[-1] * .9), attr=(1, 0, mark))
    return net, C


def block(guide, strands, width, thick, rows=12, split=.55, hollow=.35, mark=0., ahead=None):
    """Several strands in one piece: joined from the root to `split`, free from there to their tips. First think of every strand as a bent,
    tapering tube that follows the flow from the crown; this joins neighbours, so that no lines and holes show where they would overlap.
    strands: list of (path, share of the width) from one side to the other, paths as for `lock`. width, thick: tables over 0..1.
    ahead: all strands fall over the breast (True) or down the back (False). None: each on the side where its lower half lies.
    The painter's second number counts on across the block: strand i lies between 2i - 1 and 2i + 1. Returns the net and the centre lines."""
    k = len(strands); t = np.linspace(0, 1, rows); cut = int(np.clip(round(split * (rows - 1)), 1, rows - 2)); fine = np.linspace(0, 1, 120); Q = []
    for path, wide in strands:
        way = curve([(i / (len(path) - 1), a, float(guide.run(z)), b) for i, (a, z, b) in enumerate(path)]); on = guide.falls(path) if ahead is None else ahead; spot = lambda u: (lambda c: guide.at(c[:, 0], guide.height(c[:, 1]), c[:, 2], on))(way(u))
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(spot(fine)[0], axis=0), axis=1))]; C, N = spot(np.interp(t, d / d[-1], fine)); T = unit(np.gradient(C, axis=0)); S = unit(np.cross(N, T)); Q.append((C, S, unit(np.cross(T, S)), T, curve(width)(t) * wide, curve(thick)(t)))
    if k > 1 and (Q[1][0][0] - Q[0][0][0]) @ Q[0][1][0] < 0 and (Q[1][0][cut] - Q[0][0][cut]) @ Q[0][1][cut] < 0:
        return block(guide, strands[::-1], width, thick, rows, split, hollow, mark, ahead)
    def at(i, r, x, y):
        C, S, N, _, w, h = Q[i]; return C[r] + S[r] * w[r] * x + N[r] * (h[r] * y - hollow * w[r] * x * x)
    def seam(i, r, y):                                                          # between strand i and i + 1, a little lower than the backs of both
        return (at(i, r, 1, y) + at(i + 1, r, -1, y)) / 2
    net = Net(); rowsets = []; A = lambda r, xs: np.stack([np.full(len(xs), t[r]), np.array(xs, float), np.full(len(xs), mark)], -1)
    for r in range(cut + 1):
        p, x = [at(0, r, -1, -.25)], [-1.]
        for i in range(k):
            p += [at(i, r, -.52, .75), at(i, r, .52, .75)]; x += [2 * i - .52, 2 * i + .52]
            p.append(seam(i, r, .10) if i < k - 1 else at(i, r, 1, -.25)); x.append(2 * i + 1.)
        for i in range(k - 1, -1, -1):
            p += [at(i, r, .5, -.75), at(i, r, -.5, -.75)]; x += [2 * i + .5, 2 * i - .5]
            if i:
                p.append(seam(i - 1, r, -.55)); x.append(2 * i - 1.)
        rowsets.append(net.add(p, A(r, x)))
    net.skin(np.array(rowsets)); net.cap(rowsets[0], attr=(0, k - 1., mark)); last = rowsets[-1]
    for i in range(k):
        low = 3 * k + 1 + 3 * (k - 1 - i)                                       # where the under side of this strand begins in the ring
        loop = [last[3 * i], last[3 * i + 1], last[3 * i + 2], last[3 * i + 3]]; X = [(-1, -.05 if i else -.25), (-.52, .75), (.52, .75), (1, -.05 if i < k - 1 else -.25)]
        if i < k - 1:
            loop.append(last[low - 1]); X.append((1, -.45))
        loop += [last[low], last[low + 1]]; X += [(.5, -.75), (-.5, -.75)]
        if i:
            loop.append(last[low + 2]); X.append((-1, -.45))
        ids = [np.array(loop)] + [net.add([at(i, r, x, y) for x, y in X], A(r, [2 * i + x for x, _ in X])) for r in range(cut + 1, rows)]
        net.skin(np.array(ids), uv0=(0, 1.)); C, _, _, T, w, _ = Q[i]; net.cap(ids[-1], point=C[-1] + T[-1] * w[-1] * .9, attr=(1, 2. * i, mark))
    return net, [q[0] for q in Q]


def strands_of(u):
    """The painter's second number -> (number of the strand, place across it from -1 to 1)."""
    i = np.floor((np.asarray(u) + 1) / 2); return i, u - 2 * i


def colour(base, tip, dark, shine, band=None, guide=None, tips=(.55, 1.), strength=1.):
    """Painter for hair: soft streaks along every strand, darker in the valleys and at the root, another tone at the tips, and light on the
    backs of the strands instead of one ring around the head. band: (height, half height) of that light, in metres."""
    def paint(P, A, N):
        t, (i, x), m = A[:, 0], strands_of(A[:, 1]), A[:, 2] * 40; m = m + i * 2.7; n = len(P)
        fine = .5 + .30 * np.sin(x * 7.3 + m * 3 + t * 1.5) + .20 * np.sin(x * 15.1 - m * 5 - t * 2.3); o = np.tile(np.asarray(base, float), (n, 1))
        o = blend(o, tip, step(tips[0], tips[1], t + .10 * (fine - .5)) * .9)
        o = blend(o, np.asarray(dark), strength * (.50 * step(.50, 1.0, np.abs(x)) + .30 * step(.22, 0, t) + .26 * step(.45, .05, fine) * step(1., .6, np.abs(x))))
        o = blend(o, np.asarray(o) * .4 + np.asarray(shine) * .6, strength * .30 * step(.62, .95, fine) * step(.95, .55, np.abs(x)))
        if band is not None:
            z, half = band; d = (P[:, 2] - z - half * .8 * np.sin(m * 1.7 + 1)) / (half * (.35 + .65 * np.sin(m * 2.3) ** 2) * (1.05 - np.minimum(1, np.abs(x)) ** 2) * (.55 + .7 * fine) + 1e-6)
            o = blend(o, shine, .55 * strength * step(1.25, .45, np.abs(d)) * step(.35, .55, fine))
        return o
    return paint


def chance(cell, seed):
    """A number from 0 to 1 that looks random and is always the same for the same cell."""
    v = np.sin(np.asarray(cell, float) * 91.17 + np.asarray(seed, float) * 47.53) * 9137.31; return v - np.floor(v)


def drift(cell, t, seed):
    """The same, but changing softly along t, about once per step of 1."""
    i = np.floor(t); k = t - i; k = k * k * (3 - 2 * k); return chance(cell + 13.7 * i, seed) * (1 - k) + chance(cell + 13.7 * (i + 1), seed) * k


def layered(base, tip, dark, shine, warm, cool, band=None, tips=(.55, 1.), strength=1., bundles=(3, 7, 15), patches=.42):
    """Painter for hair in the order a hand works: ground, patches of two neighbour colours, valleys, then lines in three sizes inside each
    other (tress, bundle, hair), last the light as short strokes. No line runs the whole way, and none is as strong as its neighbour.
    warm, cool: the two neighbour colours, a little redder and a little greener than the base and as bright. bundles: lines per strand, from coarse to
    fine; the finest has to be wider than two texels. band: (height, half height) of the light in metres."""
    def paint(P, A, N):
        t, (i, x) = A[:, 0], strands_of(A[:, 1]); own = i * 3.1 + np.round(A[:, 2] * 40, 3) * 7.7; n = len(P); edge = np.abs(x); o = np.tile(np.asarray(base, float), (n, 1))
        o = blend(o, tip, .92 * step(tips[0], tips[1], t + .16 * (drift(np.floor(x * 2.5), t * 3, own) - .5)))
        side = drift(np.floor((x + 1) * 1.2), t * 4.5 + chance(own, 1) * 5, own + 2) - .5                        # soft patches, longer than wide
        o = blend(o, o * .45 + np.asarray(warm) * .55, 2 * patches * np.clip(side, 0, 1)); o = blend(o, o * .45 + np.asarray(cool) * .55, 2 * patches * np.clip(-side, 0, 1))
        o = blend(o, dark, strength * (.46 * step(.58, 1., edge) + .30 * step(.20, 0, t)))
        calm = step(0, .12, t) * step(1., .80, t)                                                                 # at the whorl and at the tip the lines would run together
        light = np.zeros(n)
        for k, (many, weight, width) in enumerate(zip(bundles, (.34, .26, .17), (.20, .22, .30))):
            u = (x + 1) / 2 * many + .22 * np.sin(t * (3 + 2 * k) + own); c = np.floor(u); d = np.abs(u - c - .5) * 2                                      # 1 on the line between two bundles, 0 on the back of one
            there = step(.30, .70, drift(c, t * (3.5 + 3 * k) + 5 * chance(c, own), own + k)); soft = (1 - .6 * edge ** 2) * (calm if k else step(0, .05, t))
            o = blend(o, dark, strength * weight * soft * there * step(1 - width * (.6 + chance(c, own + 4)), 1., d))
            o = blend(o, o * .55 + np.asarray(shine) * .45, strength * weight * .7 * soft * (1 - there) * step(.45, .0, d) * (chance(c, own + 8) > .45)); light = np.maximum(light, (1 - d) * (k == 1))
        if band is not None:
            z, half = band; u = (x + 1) / 2 * bundles[-1] * .8; c = np.floor(u); d = np.abs(u - c - .5) * 2; r = chance(c, own + 11)
            mid = z + half * (1.1 * (chance(own, 6) - .5) + .9 * (r - .5)) - half * .5 * edge ** 2; long = half * (.25 + .95 * chance(c, own + 12)) * (1.1 - .6 * edge ** 2)
            o = blend(o, shine, .62 * strength * (r > .22) * step(1., .35, np.abs(P[:, 2] - mid) / long) * step(.95, .35, d) * step(1., .7, edge))
            o = blend(o, o * .6 + np.asarray(shine) * .4, .35 * strength * step(1.7, .2, np.abs(P[:, 2] - z) / half) * step(.9, .3, edge))                       # a breath of light around the strokes
        return o
    return paint


def rim(net, n=6):
    """Edges of the cut end of a blunt lock."""
    e = net.n - 2 - n
    return [(e + i, e + (i + 1) % n) for i in range(n)]


def cap(guide, edge, columns=28, rows=7, lift=-.006, thick=.006):
    """Undercoat: covers the scalp between the locks. edge: table (degrees 0..180, height of the rim)."""
    a = np.linspace(-180, 180, columns, endpoint=False); z = curve(edge)(np.abs(a)); top = guide.h.s['crown_z'] + guide.puff
    net = Net(); ids = []; low, high = guide.run(z), float(guide.run(top))
    for k in np.linspace(.94, 0, rows):
        ids.append(net.add(guide.at(a, guide.height(low + (high - low) * k), lift)[0], np.c_[np.full(columns, 1 - k), a / 180]))
    for k in np.linspace(.01, .8, 4):                                                   # and back up inside, or one looks into nothing below the rim
        ids.append(net.add(guide.at(a, guide.height(low + (high - low) * k), lift - thick)[0], np.c_[np.ones(columns), a / 180, np.ones(columns)]))
    net.skin(np.array(ids)); net.cap(ids[0], point=[0, guide.h.s['middle'], top + lift])
    return net
