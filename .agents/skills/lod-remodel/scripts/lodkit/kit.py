"""Shape kit for recipes: one definition, three levels. Everything is built from four ideas (revolve, sweep, loft, thick sheet)
plus bevelled boxes, so near, medium and far share the same key points and only the number of divisions changes.

    from lodkit.kit import Kit
    def build(source, level, params):
        k = Kit(level)
        k.box((0, 0, 0), (1, .4, .9), 'paint', bevel=.01)
        if k.near: k.lathe([(0, .9), (.02, .9), (.02, .93), (0, .93)], 24, 'steel', at=k.move(.5, .2, 0))
        return k.mesh()
"""
from math import cos, pi, sin
import numpy as np
from .mesh import Mesh

SHARE = {'near': 1.0, 'medium': .45, 'far': .22}      # share of the near divisions kept at each level


def _a(x):
    return np.asarray(x, float)


class Kit:
    def __init__(self, level):
        if level not in SHARE:
            raise ValueError(f'level must be near, medium or far, not {level!r}')
        self.level, self.near, self.medium, self.far = level, level == 'near', level == 'medium', level == 'far'
        self.parts = []

    # ---- divisions and placement
    def n(self, near_count, least=3):
        """Divisions for this level. Pass the near count; use a `least` that keeps the shape recognisable."""
        return max(int(least), int(round(near_count * SHARE[self.level])))

    @staticmethod
    def move(x=0, y=0, z=0, turn=0, scale=1):
        """4x4 placement: scale, turn about Z (radians), then move."""
        c, s = cos(turn), sin(turn)
        m = np.eye(4)
        m[:3, :3] = _a([[c, -s, 0], [s, c, 0], [0, 0, 1]]) * scale
        m[:3, 3] = x, y, z
        return m

    @classmethod
    def front(cls, x=0, y=0, z=0, turn=0, scale=1):
        """Placement for something round on the front: what `lathe` builds upwards then points towards -Y. For bolts, locks, knobs, dials."""
        m = cls.move(x, y, z, turn, scale)
        m[:3, :3] = m[:3, :3] @ _a([[1, 0, 0], [0, 0, -1], [0, 1, 0]])
        return m

    # ---- raw faces
    def add(self, v, faces, mat, smooth=False, at=None):
        """faces: list of (m,3) or (m,4) index arrays"""
        v = _a(v).reshape(-1, 3)
        faces = [np.asarray(f, 'i4') for f in (faces if isinstance(faces, list) else [faces]) if len(f)]
        if at is not None:
            v = v @ at[:3, :3].T + at[:3, 3]
            if np.linalg.det(at[:3, :3]) < 0:
                faces = [f[:, ::-1] for f in faces]
        self.parts.append((v, faces, str(mat), bool(smooth)))

    @staticmethod
    def _grid(m, k, wrap):
        i = np.arange(m * k).reshape(m, k)
        if wrap:
            i = np.hstack([i, i[:, :1]])
        return np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)

    # ---- the shapes
    def loft(self, rings, mat, caps=(True, True), smooth=True, at=None):
        """rings (m,k,3): closed loops with the same number of points, joined in order. Each end is closed with a fan
        to its middle; give a point instead of True to pull that end out to a tip."""
        r = _a(rings)
        m, k, _ = r.shape
        v, faces, n = [r.reshape(-1, 3)], [self._grid(m, k, True)], m * k
        for end, on in ((0, caps[0]), (m - 1, caps[1])):
            if on is not False:
                v.append((r[end].mean(0) if on is True else _a(on))[None])
                j = np.arange(k) + end * k
                f = np.stack([np.roll(j, -1), j, np.full(k, n)], 1)
                faces.append(f if end == 0 else f[:, ::-1])
                n += 1
        self.add(np.vstack(v), faces, mat, smooth, at)

    def lathe(self, profile, divisions, mat, least=6, smooth=True, at=None):
        """profile [(radius, height), ...] from bottom to top, revolved about Z. `divisions` is the near count.
        Radius 0 is allowed at the two ends only and makes a tip."""
        t = np.arange(self.n(divisions, least)) * 2 * pi / self.n(divisions, least)
        p, caps = list(profile), [True, True]
        for end, i in ((0, 0), (1, -1)):
            if p[i][0] == 0:
                caps[end] = (0, 0, p.pop(i)[1])
        self.loft([np.c_[r * np.cos(t), r * np.sin(t), np.full(len(t), z)] for r, z in p], mat, tuple(caps), smooth, at)

    def tube(self, path, radius, divisions, mat, least=3, at=None):
        """round bar along a 3D path; radius is one number or one per point"""
        p = _a(path)
        r = np.broadcast_to(_a(radius), (len(p),))
        t = np.gradient(p, axis=0)
        t /= np.linalg.norm(t, axis=1)[:, None]
        u = np.cross(t[0], [0, 0, 1] if abs(t[0][2]) < .9 else [0, 1, 0])
        ang = np.arange(self.n(divisions, least)) * 2 * pi / self.n(divisions, least)
        rings = []
        for i in range(len(p)):
            u = u - t[i] * (u @ t[i])
            u /= np.linalg.norm(u)
            w = np.cross(t[i], u)
            rings.append(p[i] + r[i] * (np.cos(ang)[:, None] * u + np.sin(ang)[:, None] * w))
        self.loft(rings, mat, at=at)

    def sweep(self, path_xy, profile, mat, smooth=False, at=None):
        """closed profile [(outward, height), ...] pushed along a flat path with mitred corners; outward = right of travel"""
        p, q = _a(path_xy), _a(profile)
        d = np.diff(p, axis=0)
        d /= np.linalg.norm(d, axis=1)[:, None]
        side = np.c_[d[:, 1], -d[:, 0]]
        nrm = np.vstack([side[:1], side[:-1] + side[1:], side[-1:]])
        nrm /= np.linalg.norm(nrm, axis=1)[:, None]
        nrm /= np.r_[1, (nrm[1:-1] * side[1:]).sum(1), 1][:, None]
        self.loft([np.c_[p[i] + nrm[i] * q[:, :1], q[:, 1]] for i in range(len(p))], mat, smooth=smooth, at=at)

    def sheet(self, points, thickness, mat, smooth=True, at=None):
        """(nu,nv,3) surface given a real thickness, half to each side of the points, so it has two sides and closed edges"""
        p = _a(points)
        nu, nv, _ = p.shape
        nrm = np.cross(np.gradient(p, axis=0), np.gradient(p, axis=1))
        nrm /= np.linalg.norm(nrm, axis=2)[..., None] + 1e-12
        i = np.arange(nu * nv).reshape(nu, nv)
        f = self._grid(nu, nv, False)
        edge = np.r_[i[0, :-1], i[:-1, -1], i[-1, :0:-1], i[:0:-1, 0]]
        nxt = np.roll(edge, -1)
        self.add(np.vstack([(p + nrm * thickness / 2).reshape(-1, 3), (p - nrm * thickness / 2).reshape(-1, 3)]),
                 [f, f[:, ::-1] + nu * nv, np.stack([nxt, edge, edge + nu * nv, nxt + nu * nv], 1)], mat, smooth, at)

    def box(self, low, size, mat, bevel=0, at=None):
        """bevel only at near: it catches light up close and is under a pixel further away"""
        lo, d = _a(low), _a(size)
        b = min(bevel, .45 * d.min()) if self.near else 0
        if b < 5e-4:
            v = lo + d * _a([[i & 1, i >> 1 & 1, i >> 2 & 1] for i in range(8)])
            return self.add(v, _a([[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]).astype('i4'), mat, False, at)
        v, index = [], {}
        for c in range(8):                           # each corner becomes 3 points, one on each of its faces
            s = _a([c & 1, c >> 1 & 1, c >> 2 & 1])
            for axis in range(3):
                inset = np.where(np.arange(3) == axis, 0, b) * (1 - 2 * s)
                index[c, axis] = len(v)
                v.append(lo + d * s + inset)
        quads, tris = [], [[index[c, k] for k in range(3)] for c in range(8)]
        for axis in range(3):
            o = [k for k in range(3) if k != axis]
            for side in (0, 1):
                cs = [side << axis | x << o[0] | y << o[1] for x, y in ((0, 0), (1, 0), (1, 1), (0, 1))]
                quads.append([index[c, axis] for c in cs])
            for x in (0, 1):
                for y in (0, 1):
                    c0 = x << o[0] | y << o[1]
                    c1 = c0 | 1 << axis
                    quads.append([index[c0, o[0]], index[c1, o[0]], index[c1, o[1]], index[c0, o[1]]])
        self.add(np.array(v), [np.array(quads), np.array(tris)], mat, False, at)

    # ---- finish
    def mesh(self):
        """Join the parts. Each closed part is turned to face outward; parts that are not closed are left as written."""
        mats, V, L, S, M, SM, base = [], [], [], [], [], [], 0
        for v, faces, mat, smooth in self.parts:
            if mat not in mats:
                mats.append(mat)
            faces = _outward(v, faces)
            for f in faces:
                L.append((f + base).ravel())
                S.append(np.full(len(f), f.shape[1]))
                M.append(np.full(len(f), mats.index(mat)))
                SM.append(np.full(len(f), smooth))
            V.append(v)
            base += len(v)
        if not V:
            raise ValueError('the recipe made no geometry')
        return Mesh(np.vstack(V), np.concatenate(L), np.concatenate(S), np.concatenate(M), mats, np.concatenate(SM))


def _outward(v, faces):
    """Make windings agree across shared edges, then turn a closed part so that its volume is positive."""
    polys = [list(p) for f in faces for p in f]
    owner = {}
    for i, p in enumerate(polys):
        for a, b in zip(p, p[1:] + p[:1]):
            owner.setdefault((min(a, b), max(a, b)), []).append((i, a < b))
    if any(len(o) != 2 for o in owner.values()):
        return faces                                 # open or non-manifold: outward has no meaning, keep the recipe's order
    links = {}
    for (i, x), (j, y) in owner.values():
        links.setdefault(i, []).append((j, x == y))
        links.setdefault(j, []).append((i, x == y))
    flip, volume = {}, {}
    centre = v.mean(0)
    for seed in range(len(polys)):
        if seed in flip:
            continue
        flip[seed], stack, group = False, [seed], [seed]
        while stack:
            i = stack.pop()
            for j, same in links.get(i, []):
                if j not in flip:
                    flip[j] = flip[i] ^ same
                    stack.append(j)
                    group.append(j)
        vol = 0.
        for i in group:
            p = polys[i][::-1] if flip[i] else polys[i]
            q = v[p] - centre
            vol += sum(float(q[0] @ np.cross(q[k], q[k + 1])) for k in range(1, len(p) - 1))
        if vol < 0:
            for i in group:
                flip[i] = not flip[i]
    out, k = [], 0
    for f in faces:
        g = f.copy()
        for r in range(len(f)):
            if flip[k]:
                g[r] = f[r][::-1]
            k += 1
        out.append(g)
    return out
