"""Hair from locks that lie on a guide surface: the skull, pushed out, and below it a hanging curtain."""
import numpy as np
from .mesh import Net, curve, step, unit


class Guide:
    """Places on the hair: angle in degrees (0 front, positive to the character's left), height in metres, lift above the guide."""

    def __init__(self, head, puff=.014, hang=1.0, flare=0., back=None, front=None, part=72):
        """back, front: for hair longer than the neck, tables of (height, y) of what it lies on, back and breast with clothes. Without them
        it hangs straight down from the skull, through the shoulders. Hair up to `part` degrees from the front falls to the front."""
        self.h, self.puff, self.hang, self.flare, self.part = head, puff, hang, flare, part
        self.back, self.front = (curve(t) if t else None for t in (back, front)); self.start = [max(z for z, _ in t) if t else 0 for t in (back, front)]

    def run(self, z):
        """Height -> way along the hair from eye height, upwards positive. Equal steps of it are equal lengths of hair, also over the crown."""
        s = self.h.s; h = s['crown_z'] + self.puff - s['eye_z']; d = np.asarray(z, float) - s['eye_z']
        return np.where(d > 0, h * np.arcsin(np.clip(d / h, 0, 1)), d)

    def height(self, run):
        s = self.h.s; h = s['crown_z'] + self.puff - s['eye_z']
        return s['eye_z'] + np.where(np.asarray(run) > 0, h * np.sin(np.minimum(np.pi / 2, np.maximum(run, 0) / h)), run)

    def at(self, deg, z, lift=0.):
        deg, z, lift = np.broadcast_arrays(np.asarray(deg, float), np.asarray(z, float), np.asarray(lift, float)); s = self.h.s; ez = s['eye_z']
        top = s['crown_z'] + self.puff; r = np.arcsin(np.clip((z - ez) / (top - ez), 0, 1)) * 2 / np.pi
        mid = np.array([0, s['middle'], ez]); grow = 1 + self.puff / s['half']
        d = (self.h.base(np.radians(deg), np.maximum(r, 0)) - mid) * [grow, grow, (top - ez) / (s['crown_z'] - ez)]
        below = np.maximum(0, ez - z); k = np.where(below > 0, self.hang + self.flare * below, 1); d[..., 0] *= k; d[..., 1] *= k
        out = unit(d * [1, 1, .9]); out[..., 2] = np.where(below > 0, 0, out[..., 2]); out = unit(out)
        q = mid + d; q[..., 2] = np.where(below > 0, z, q[..., 2])
        q = q + out * lift[..., None]; ahead = np.abs((deg + 180) % 360 - 180) <= self.part; soft = lambda a, b: np.logaddexp(a / .01, b / .01) * .01
        for on, table, top, s in ((~ahead, self.back, self.start[0], 1), (ahead, self.front, self.start[1], -1)):
            if table is None:
                continue
            x, y, h = (q[..., i].copy() for i in range(3)); ground = s * table(h) * (1 - .10 * (x / .12) ** 2 * (s > 0)) + lift
            q[..., 1] = np.where(on & (h < top + .05), s * soft(s * y, ground), y); k = (on * step(top, top - .11, h))[..., None]
            out = unit(out * (1 - k) + unit(np.stack([.35 * x / .12, np.full(x.shape, float(s)), 0 * x], -1)) * k)
        return q, out


def lock(guide, path, width, thick, rows=9, hollow=.35, mark=0., blunt=False):
    """One lock. path: control points (degrees, height, lift) from root to tip. width, thick: tables over 0..1, half sizes in metres.
    The section is a lens with six corners, bent around the head by `hollow`. The tip closes in a point, or is cut off if blunt
    (then pass sharp=rim(net) to the part). Returns the net and its centre line."""
    way = lambda t: curve([(i / (len(path) - 1), a, float(guide.run(z)), k) for i, (a, z, k) in enumerate(path)])(t)
    spot = lambda t: (lambda c: guide.at(c[:, 0], guide.height(c[:, 1]), c[:, 2]))(way(t))
    fine = np.linspace(0, 1, 120); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(spot(fine)[0], axis=0), axis=1))]
    t = np.linspace(0, 1, rows); C, N = spot(np.interp(t, d / d[-1], fine))                   # rows at equal distances along the lock
    T = unit(np.gradient(C, axis=0)); S = unit(np.cross(N, T)); N = unit(np.cross(T, S))
    w, h = curve(width)(t)[:, None], curve(thick)(t)[:, None]; net = Net()
    X = ((-1, -.25), (-.52, .75), (.52, .75), (1, -.25), (.5, -.75), (-.5, -.75))
    ids = net.add(np.stack([C + S * w * x + N * (h * y - hollow * w * x * x) for x, y in X], 1),
                  np.stack([np.repeat(t[:, None], 6, 1), np.tile([x for x, _ in X], (rows, 1)), np.full((rows, 6), mark)], -1))
    net.skin(ids); net.cap(ids[0], attr=(0, 0, mark)); net.cap(ids[-1], point=C[-1] + T[-1] * (.001 if blunt else w[-1] * .9), attr=(1, 0, mark))
    return net, C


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
