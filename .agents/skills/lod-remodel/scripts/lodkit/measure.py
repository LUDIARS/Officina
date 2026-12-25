"""Numbers that decide whether a level is good enough. Inputs are triangle meshes: V (n,3), T (m,3)."""
from math import pi, radians, sqrt, tan
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def pixels_per_metre_at_1m(height_px=1080, fov_deg=60):
    """How many pixels one metre covers at a distance of one metre (vertical field of view)."""
    return height_px / (2 * tan(radians(fov_deg) / 2))


def weld(V, T, tol=1e-5):
    """Join points that share a position, so seams between materials do not look like holes."""
    _, first, inv = np.unique(np.round(V / tol).astype('i8'), axis=0, return_index=True, return_inverse=True)
    T = inv.ravel()[T]
    return V[first], T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 2] != T[:, 0])]


def _edges(T):
    e = np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1)
    return np.unique(e, axis=0, return_inverse=True, return_counts=True)


def surface_faults(V, T, touch=2e-4, gap=3e-3):
    """Degenerate triangles, open edges, T-junctions (a loose corner resting on the middle of a loose edge),
    hairline gaps, and closed parts that face inward."""
    cross = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    out = dict(not_finite=int((~np.isfinite(V)).sum()), zero_area=int((np.linalg.norm(cross, axis=1) < 1e-10).sum()))
    W, F = weld(V, T)
    if not len(F):
        return dict(out, open_edges=0, t_junctions=0, hairline_gaps=0, inward_parts=0, closed_parts=0, parts=0)
    E, inv, count = _edges(F)
    loose = E[count == 1]
    n_parts, label = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), shape=(len(W), len(W))), directed=False)
    face_part = label[F[:, 0]]
    uneven = np.zeros(n_parts, bool)
    uneven[label[E[count % 2 == 1][:, 0]]] = True
    origin = np.zeros((n_parts, 3))
    np.maximum.at(origin, label, W)
    a, b, c = (W[F[:, k]] - origin[face_part] for k in range(3))
    volume = np.bincount(face_part, np.einsum('ij,ij->i', a, np.cross(b, c)) / 6, n_parts)
    used = np.bincount(face_part, minlength=n_parts) > 0
    out.update(open_edges=int(len(loose)), parts=int(used.sum()), closed_parts=int((used & ~uneven).sum()), inward_parts=int((used & ~uneven & (volume < -1e-12)).sum()))
    tj = hair = 0
    if len(loose):
        P0, P1 = W[loose[:, 0]], W[loose[:, 1]]
        mid, half = cKDTree((P0 + P1) / 2), np.linalg.norm(P1 - P0, axis=1).max() / 2
        for vi in np.unique(loose):
            near = np.array([e for e in mid.query_ball_point(W[vi], half + gap) if vi not in loose[e]], int)
            if not len(near):
                continue
            ab = P1[near] - P0[near]
            t = np.clip(((W[vi] - P0[near]) * ab).sum(1) / np.maximum(1e-18, (ab * ab).sum(1)), 0, 1)
            d = np.linalg.norm(P0[near] + t[:, None] * ab - W[vi], axis=1)
            k = int(d.argmin())
            if d[k] < touch:
                tj += int(min(t[k], 1 - t[k]) * np.linalg.norm(ab[k]) > touch)
            elif d[k] < gap:
                hair += 1
    return dict(out, t_junctions=tj, hairline_gaps=hair)


def _tree(V, T):
    return BVHTree.FromPolygons(V.tolist(), T.tolist(), all_triangles=True)


def _directions(n=40):
    """Even directions, leaving out views from far below."""
    z = 1 - (np.arange(n) + .5) * 1.25 / n
    a = np.arange(n) * pi * (3 - sqrt(5))
    r = np.sqrt(1 - z * z)
    return [Vector(q) for q in np.c_[r * np.cos(a), r * np.sin(a), z]]


DIRECTIONS = _directions()


def _seen(tree, p):
    """Can this surface point be seen from outside?"""
    p = Vector(p)
    return any(tree.ray_cast(p + d * 1e-4, d)[0] is None for d in DIRECTIONS)


def _samples(V, T, n, seed):
    rng = np.random.default_rng(seed)
    area = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
    f = rng.choice(len(T), n, p=area / area.sum())
    s, r = np.sqrt(rng.random(n))[:, None], rng.random(n)[:, None]
    return V[T[f, 0]] * (1 - s) + V[T[f, 1]] * s * (1 - r) + V[T[f, 2]] * s * r, f


def deviation(A, B, n=3000, seed=1):
    """Distance between two levels, both ways, over visible surface only; hidden inner faces must not decide a switch distance.
    Every corner is looked at, from the furthest down to the first one that can be seen, so `max` doesn't miss a thin part."""
    tA, tB = _tree(*A), _tree(*B)
    d, top = [], 0.
    for (V, T), own, other in ((A, tA, tB), (B, tB, tA)):
        d += [other.find_nearest(Vector(p))[3] for p in _samples(V, T, n, seed)[0] if _seen(own, p)]
        P = V[np.unique(T)]
        far = np.array([other.find_nearest(Vector(p))[3] for p in P])
        for i in np.argsort(-far):
            if far[i] <= top:
                break
            if _seen(own, P[i]):
                top = float(far[i])
                break
    d = np.array(d) if d else np.zeros(1)
    return dict(p50=float(np.median(d)), p99=float(np.percentile(d, 99)), max=max(top, float(d.max())), samples=len(d))


def worth_a_look(V, T, n=4000, seed=1):
    """Not always wrong, but usually: surfaces lying in one another (they flicker), and closed parts nobody can see."""
    tree = _tree(V, T)
    normal = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    normal /= np.maximum(1e-18, np.linalg.norm(normal, axis=1))[:, None]
    P, own = _samples(V, T, n, seed)
    seen = double = 0
    for p, f in zip(P, own):
        if not _seen(tree, p):
            continue
        seen += 1
        for q, _, g, dist in tree.find_nearest_range(Vector(p), 5e-4):
            # another face of the same direction, in the same place; a neighbour in the same plane touches only at its edge
            if g != f and normal[g] @ normal[f] > .999 and _inside(V[T[g]], p) and _inside(V[T[f]], p):
                double += 1
                break
    W, F = weld(V, T)
    E = _edges(F)[0]
    count, label = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), shape=(len(W), len(W))), directed=False)
    order = np.argsort(label, kind='stable')
    groups = np.split(order, np.cumsum(np.bincount(label, minlength=count))[:-1])
    tris = np.bincount(label[F[:, 0]], minlength=count)
    buried = [k for k, g in enumerate(groups) if tris[k] and not any(_seen(tree, p) for p in W[g[::max(1, len(g) // 12)]])]
    return dict(doubled_surface=round(double / max(1, seen), 4), buried_parts=len(buried), buried_tris=int(tris[buried].sum()) if buried else 0)


def _inside(tri, p, margin=2e-4):
    """Is p over the triangle, at least `margin` from its edges?"""
    a, b, c = tri
    n = np.cross(b - a, c - a)
    n /= np.linalg.norm(n) + 1e-18
    return all(np.cross(y - x, p - x) @ n > margin * np.linalg.norm(y - x) for x, y in ((a, b), (b, c), (c, a)))


def volume(V, T):
    return float(np.einsum('ij,ij->i', V[T[:, 0]], np.cross(V[T[:, 1]], V[T[:, 2]])).sum() / 6)


def same_shape(V, W):
    """Largest distance from any point of one set to the other, both ways: catches lost, moved and mirrored geometry."""
    return float(max(cKDTree(W).query(V)[0].max(), cKDTree(V).query(W)[0].max()))
