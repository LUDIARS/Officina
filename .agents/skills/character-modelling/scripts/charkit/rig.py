"""Bones by place, and weights by place along them. Names are those of VRM 1.0 humanoids, so other programs can map them."""
import numpy as np
from .mesh import other_side, step

REQUIRED = ['hips', 'spine', 'chest', 'neck', 'head'] + [s + b for s in ('left', 'right') for b in
            ('Shoulder', 'UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot')]


class Rig:
    def __init__(self):
        self.bones = []                         # (name, parent, head, tail)

    def add(self, name, parent, head, tail, mirror=False):
        self.bones.append((name, parent, np.array(head, float), np.array(tail, float)))
        if mirror:
            m = np.array([-1, 1, 1.])
            self.bones.append((other_side(name), other_side(parent) if parent else None, np.array(head) * m, np.array(tail) * m))

    def chain(self, names, parent, points, mirror=False):
        """Bones one after another through the points (one more point than names)."""
        for i, n in enumerate(names):
            self.add(n, parent if i == 0 else names[i - 1], points[i], points[i + 1], mirror)

    def head_of(self, name):
        return next(h for n, _, h, _ in self.bones if n == name)

    def tail_of(self, name):
        return next(t for n, _, _, t in self.bones if n == name)


def along(V, names, points, blend):
    """Weights for things that wrap a chain of bones: a sleeve, a leg, a strand.

    points: the joints, one more than names. blend: half width of the soft zone at each inner joint, in metres (one number or one per
    inner joint). Every vertex is shared by at most the two bones that meet at its joint, and the zone lies evenly around the joint."""
    P = np.asarray(points, float); V = np.asarray(V, float)
    blend = np.broadcast_to(blend, len(names) - 1)
    out = {n: np.ones(len(V)) for n in names}
    for i in range(len(names) - 1):
        a = P[i + 1] - P[i]; b = P[i + 2] - P[i + 1]
        d = a / np.linalg.norm(a) + b / np.linalg.norm(b); d /= np.linalg.norm(d)          # the plane that halves the joint
        t = step(-blend[i], blend[i], (V - P[i + 1]) @ d)
        for j, n in enumerate(names):
            out[n] = out[n] * (1 - t if j <= i else t)
    return out


def ride(part, point, nearest=3):
    """One set of weights for a hard thing (button, ring, buckle): those of the spot of the finished part it sits on. It stays stiff and stays put."""
    d = np.linalg.norm(part.V - np.asarray(point, float), axis=1); i = np.argsort(d)[:nearest]; k = 1 / (d[i] + 1e-5); W = limit((part.W[i] * k[:, None]).sum(0, keepdims=True) / k.sum())[0]
    return {b: float(w) for b, w in zip(part.bones, W) if w > 0}


def take(V, W, nearest=6):
    """Cloth on skin: a function that gives every vertex the weights of the skin below it. V, W: vertices and weights of the skin."""
    from scipy.spatial import cKDTree
    tree = cKDTree(V)
    def weights(P):
        d, i = tree.query(P, nearest); k = 1 / (d + .004) ** 2; k /= k.sum(1, keepdims=True)
        return {b: (np.broadcast_to(w, len(V))[i] * k).sum(1) for b, w in W.items()}
    return weights


def share(w, name, into, amount):
    """Moves part of one bone's weight to another."""
    w = dict(w); part = w[name] * amount
    w[name] = w[name] - part
    w[into] = w.get(into, 0) + part
    return w


def mix(a, b, t):
    """t = 0 gives a, t = 1 gives b."""
    return {k: np.asarray(a.get(k, 0)) * (1 - t) + np.asarray(b.get(k, 0)) * t for k in {**a, **b}}


def limit(W, most=4):
    """The strongest four, adding up to one. Engines drop the rest themselves, and not always the smallest."""
    W = np.maximum(W, 0)
    if W.shape[1] > most:
        cut = np.sort(W, 1)[:, -most][:, None]
        W = np.where(W >= np.maximum(cut, 1e-3), W, 0)
        extra = (W > 0).sum(1) > most
        for i in np.flatnonzero(extra):
            keep = np.argsort(-W[i])[:most]; x = W[i, keep]; W[i] = 0; W[i, keep] = x
    W = np.where(W > 1e-3, W, 0)
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)
