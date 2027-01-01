"""Quad nets, smoothing and the one solver that is used for loops, expressions and weights. No Blender in here.

Axes are Blender's: metres, Z up, the character faces -Y, +X is the character's own LEFT.
"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.sparse import coo_matrix, csr_matrix, diags
from scipy.sparse.linalg import spsolve


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def step(a, b, x):
    """0 at a, 1 at b, smooth in between. a may be larger than b."""
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bump(x, width):
    return np.exp(-.5 * (np.asarray(x, float) / width) ** 2)


def curve(table):
    """Table of (position, value...) read off a drawing -> smooth function without overshoot."""
    a = np.array(sorted(table), float)
    f = PchipInterpolator(a[:, 0], a[:, 1:] if a.shape[1] > 2 else a[:, 1])
    return lambda x: f(np.clip(x, a[0, 0], a[-1, 0]))


def resample(points, n):
    p = np.asarray(points, float)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    return PchipInterpolator(d, p)(np.linspace(0, d[-1], n))


class Net:
    """One connected surface, collected row by row. Triangles are quads whose last corner repeats."""

    def __init__(self):
        self.p, self.a, self.f, self.t, self.n = [], [], [], [], 0

    def add(self, points, attr=None):
        """attr: up to three numbers per vertex that the painter can read later, such as (along, around, mark)."""
        p = np.asarray(points, float)
        shape = p.shape[:-1]
        p = p.reshape(-1, 3)
        a = np.zeros((len(p), 3))
        if attr is not None:
            attr = np.asarray(attr, float).reshape(len(p), -1)
            a[:, :attr.shape[1]] = attr
        ids = np.arange(self.n, self.n + len(p)).reshape(shape)
        self.p.append(p); self.a.append(a); self.n += len(p)
        return ids

    def points(self):
        return np.concatenate(self.p)

    def skin(self, ids, wrap=True, uv0=(0, 0), skip=()):
        """Quads between rows of vertices. Lays the chart out in metres, so texture density stays even."""
        ids = np.asarray(ids)
        q = np.c_[ids, ids[:, :1]] if wrap else ids
        P = self.points()[q]
        du = np.linalg.norm(np.diff(P, axis=1), axis=2).mean(0)
        dv = np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1)
        u, v = np.r_[0, np.cumsum(du)] + uv0[0], np.r_[0, np.cumsum(dv)] + uv0[1]
        for r in range(len(q) - 1):
            for c in range(q.shape[1] - 1):
                if (r, c) in skip:
                    continue
                f = [q[r, c], q[r + 1, c], q[r + 1, c + 1], q[r, c + 1]]
                t = [(u[c], v[r]), (u[c], v[r + 1]), (u[c + 1], v[r + 1]), (u[c + 1], v[r])]
                self.f.append(f); self.t.append(t)
        return u[-1], v[-1]

    def cap(self, loop, point=None, uv0=(0, 0), attr=None):
        """Closes a loop with a fan."""
        P = self.points()[loop]
        c = self.add([P.mean(0) if point is None else point], attr)[0]
        x = unit(P[0] - P.mean(0)); n = unit(np.cross(P - P.mean(0), np.roll(P, -1, 0) - P.mean(0)).sum(0)); y = np.cross(n, x)
        q = np.c_[(P - P.mean(0)) @ x, (P - P.mean(0)) @ y]
        q = q - q.min(0) + np.asarray(uv0)
        m = q.mean(0)
        for i in range(len(loop)):
            j = (i + 1) % len(loop)
            self.f.append([loop[i], loop[j], c, c]); self.t.append([q[i], q[j], m, m])
        return c


def window(ids, r0, r1, c0, c1):
    """Vertices around a rectangular hole in a wrapped grid, in order, and the cells to leave out."""
    n = ids.shape[1]
    ring = [ids[r0, c % n] for c in range(c0, c1)] + [ids[r, c1 % n] for r in range(r0, r1)] \
        + [ids[r1, c % n] for c in range(c1, c0, -1)] + [ids[r, c0 % n] for r in range(r1, r0, -1)]
    return np.array(ring), {(r, c % n) for r in range(r0, r1) for c in range(c0, c1)}


def edges_of(F):
    tri = F[:, 2] == F[:, 3]
    e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[~tri][:, [2, 3]], F[~tri][:, [3, 0]], F[tri][:, [2, 0]]])
    return e


def laplacian(n, F):
    e = np.unique(np.sort(edges_of(F), 1), axis=0)
    w = np.ones(len(e))
    A = coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
    d = np.asarray(A.sum(1)).ravel()
    return diags(1 / np.maximum(d, 1e-9)) @ (diags(d) - A)


def spread(n, F, known, values, smooth=False):
    """Fills in the values of all other vertices so that they pass evenly between the known ones.

    The same call makes face loops settle around the eyes, lets skin follow a moving lip, and blends weights across a shoulder."""
    L = laplacian(n, F)
    if smooth:
        L = L @ L
    known = np.asarray(known)
    values = np.asarray(values, float).reshape(len(known), -1)
    free = np.setdiff1d(np.arange(n), known)
    out = np.zeros((n, values.shape[1]))
    out[known] = values
    if len(free):
        A = L[free][:, free].tocsc() + 1e-9 * diags(np.ones(len(free))).tocsc()
        out[free] = spsolve(A, -(L[free][:, known] @ values)).reshape(len(free), -1)
    return out


def subdivide(n, F, T, sharp=()):
    """One Catmull-Clark step as a matrix: new = S @ old works for positions, weights, expressions and attributes alike.

    Open borders and `sharp` edges stay crisp. Returns S, faces, chart corners, sharp edges."""
    F = np.asarray(F); T = np.asarray(T, float); m = len(F)
    tri = F[:, 2] == F[:, 3]
    k = np.where(tri, 3, 4)
    fr = np.repeat(np.arange(m), 4); keep = np.tile(np.arange(4), m) < np.repeat(k, 4)
    Fp = csr_matrix((np.repeat(1 / k, 4)[keep], (fr[keep], F.ravel()[keep])), shape=(m, n))
    half, owner, slot = [], [], []
    for a, b, rows in ((0, 1, np.ones(m, bool)), (1, 2, np.ones(m, bool)), (2, 3, ~tri), (3, 0, ~tri), (2, 0, tri)):
        i = np.flatnonzero(rows)
        half.append(F[i][:, [a, b]]); owner.append(i); slot.append(np.full(len(i), 2 if (a, b) == (2, 0) else a))
    half, owner, slot = np.vstack(half), np.concatenate(owner), np.concatenate(slot)
    E, inv, count = np.unique(np.sort(half, 1), axis=0, return_inverse=True, return_counts=True)
    inv = inv.ravel(); ne = len(E)
    crisp = count != 2
    if len(sharp):
        wanted = {tuple(sorted(map(int, x))) for x in sharp}
        crisp |= np.array([tuple(x) in wanted for x in E.tolist()])
    mid = csr_matrix((np.full(2 * ne, .5), (np.repeat(np.arange(ne), 2), E.ravel())), shape=(ne, n))
    touch = csr_matrix((np.ones(len(inv)), (inv, owner)), shape=(ne, m))
    Ep = diags(crisp.astype(float)) @ mid + diags((~crisp).astype(float)) @ (.5 * mid + .25 * touch @ Fp)
    vf = csr_matrix((np.ones(keep.sum()), (F.ravel()[keep], fr[keep])), shape=(n, m))
    ve = csr_matrix((np.ones(2 * ne), (E.ravel(), np.repeat(np.arange(ne), 2))), shape=(n, ne))
    val = np.maximum(np.asarray(ve.sum(1)).ravel(), 1); fval = np.maximum(np.asarray(vf.sum(1)).ravel(), 1)
    vc = ve @ diags(crisp.astype(float)); nc = np.asarray(vc.sum(1)).ravel()
    I = diags(np.ones(n))
    soft = diags(1 / val) @ (diags(1 / fval) @ vf @ Fp + 2 * diags(1 / val) @ ve @ mid + diags(val - 3) @ I)
    line = .5 * I + .25 * (vc @ mid)
    Vp = diags((nc < 2).astype(float)) @ soft + diags((nc == 2).astype(float)) @ line + diags((nc > 2).astype(float)) @ I
    from scipy.sparse import vstack
    S = vstack([Vp, Ep, Fp]).tocsr()
    edge_at = np.full((m, 4), -1)
    edge_at[owner, slot] = inv
    nf, nt = [], []
    for i in range(m):
        kk = k[i]; c = T[i, :kk].mean(0)
        for j in range(kk):
            h = (j - 1) % kk
            nf.append((F[i, j], n + edge_at[i, j], n + ne + i, n + edge_at[i, h]))
            nt.append((T[i, j], (T[i, j] + T[i, (j + 1) % kk]) / 2, c, (T[i, j] + T[i, h]) / 2))
    kids = []
    if len(sharp):
        for q in np.flatnonzero(crisp & (count == 2)):
            kids += [(E[q, 0], n + q), (E[q, 1], n + q)]
    return S, np.array(nf), np.array(nt), kids


def triangles(F):
    tri = F[:, 2] == F[:, 3]
    return np.vstack([F[:, [0, 1, 2]], F[~tri][:, [0, 2, 3]]])


def normals(V, F):
    T = triangles(F)
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    N = np.zeros_like(V)
    for k in range(3):
        np.add.at(N, T[:, k], fn)
    return unit(N)


def orient(V, F, T, facing_in=False):
    """Turns all faces of every connected piece to the same side, and that side outwards, so that nobody has to think about it while building."""
    F, T = F.copy(), T.copy(); m = len(F); tri = F[:, 2] == F[:, 3]; where = {}
    for i, f in enumerate(F.tolist()):
        f = f[:3] if tri[i] else f
        for a, b in zip(f, f[1:] + f[:1]):
            where.setdefault((min(a, b), max(a, b)), []).append((i, a < b))
    near = [[] for _ in range(m)]
    for e in where.values():
        if len(e) > 2:
            raise ValueError(f'three faces meet at one edge (faces {[i for i, _ in e]})')
        if len(e) == 2:
            (i, x), (j, y) = e; near[i].append((j, x == y)); near[j].append((i, x == y))
    turn = np.full(m, -1)
    for s in range(m):
        if turn[s] >= 0:
            continue
        turn[s] = 0; piece = [s]
        for i in piece:
            for j, differs in near[i]:
                if turn[j] < 0:
                    turn[j] = turn[i] ^ differs; piece.append(j)
        piece = np.array(piece); q = F[piece]; c = V[np.unique(q)].mean(0); sign = np.where(turn[piece] == 1, -1, 1)
        a, b, d, e = (V[q[:, k]] - c for k in range(4)); size = ((np.einsum('ij,ij->i', a, np.cross(b, d)) + np.einsum('ij,ij->i', a, np.cross(d, e))) * sign).sum()
        if (size < 0) != facing_in:
            turn[piece] ^= 1
    k = np.flatnonzero((turn == 1) & ~tri); F[k], T[k] = F[k][:, [0, 3, 2, 1]], T[k][:, [0, 3, 2, 1]]
    k = np.flatnonzero((turn == 1) & tri); F[k], T[k] = F[k][:, [1, 0, 2, 3]], T[k][:, [1, 0, 2, 3]]
    return F, T


class Part:
    """A finished surface with everything that travels with it."""

    def __init__(self, name, net, material, group='Body', weights=None, paint=None, keys=None, levels=1, sharp=(), density=1., proxy=None, facing_in=False, ambient=1.):
        """ambient: how much of the baked soft shade the texture takes, 0 for none."""
        self.ambient = ambient
        self.name, self.material, self.group, self.paint, self.density = name, material, group, paint, density
        self.V = net.points(); self.A = np.concatenate(net.a); self.F = np.array(net.f); self.T = np.array(net.t, float)
        n = len(self.V)
        w = weights(self.V) if callable(weights) else weights
        if isinstance(w, str):
            w = {w: np.ones(n)}
        self.bones = list(w or {})
        self.W = np.stack([np.broadcast_to(w[b], n) for b in self.bones], 1).astype(float) if w else np.zeros((n, 0))
        self.K = {k: np.asarray(d, float).copy() for k, d in (keys or {}).items()}
        used = np.unique(self.F); new = np.full(n, -1); new[used] = np.arange(len(used))               # holes leave vertices that belong to nothing
        self.V, self.A, self.W, self.F, self.K = self.V[used], self.A[used], self.W[used], new[self.F], {k: d[used] for k, d in self.K.items()}
        sharp = [(new[a], new[b]) for a, b in sharp]
        self.F, self.T = orient(self.V, self.F, self.T, facing_in)
        for _ in range(levels):
            S, F, T, sharp = subdivide(len(self.V), self.F, self.T, sharp)
            self.V, self.A, self.W, self.F, self.T = S @ self.V, S @ self.A, S @ self.W, F, T
            self.K = {k: S @ d for k, d in self.K.items()}
        N = normals(self.V, self.F)
        if proxy is not None:                   # smooth light over hair and face: borrow part of the direction from a simple form
            form, share = proxy
            share = share(self.V) if callable(share) else share
            N = unit(N * (1 - np.reshape(share, (-1, 1)) * 1.) + unit(form(self.V)) * np.reshape(share, (-1, 1)))
        self.N = N

    def mirrored(self, name):
        """The same part on the other side: left and right bones and expressions change places."""
        import copy
        o = copy.copy(self)
        m = np.array([-1, 1, 1.])
        o.name, o.V, o.N, o.F, o.T, o.A = name, self.V * m, self.N * m, self.F[:, [0, 3, 2, 1]].copy(), self.T[:, [0, 3, 2, 1]].copy(), self.A.copy()
        t = self.F[:, 2] == self.F[:, 3]
        o.F[t] = self.F[t][:, [1, 0, 2, 3]]; o.T[t] = self.T[t][:, [1, 0, 2, 3]]
        o.bones = [other_side(b) for b in self.bones]; o.W = self.W.copy()
        o.K = {other_side(k): d * m for k, d in self.K.items()}
        return o


def sided(paint):
    """For the painter of a part that has a mirrored twin: it always sees the left one, so places can be written down once."""
    def both(P, A, N):
        m = np.where(P[:, :1] < 0, -1., 1.) * [1, 0, 0] + [0, 1, 1]
        return paint(P * m, A, N * m)
    return both


def other_side(name):
    for a, b in (('left', 'right'), ('Left', 'Right')):
        if name.startswith(a) or (a[0] == 'L' and a in name):
            return name.replace(a, b, 1)
        if name.startswith(b) or (b[0] == 'R' and b in name):
            return name.replace(b, a, 1)
    return name


