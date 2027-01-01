"""One texture for all parts: packs the charts, then paints every texel from its place on the model."""
import numpy as np
from scipy.ndimage import distance_transform_edt
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from .mesh import unit

GAP = 6                                         # texels between charts, so neighbours don't bleed in at a distance


def islands(part):
    """Faces that hang together in the chart."""
    F, T = part.F, part.T
    key = np.c_[F.ravel(), np.round(T.reshape(-1, 2) * 1e6).astype('i8')]
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel().reshape(-1, 4); n = inv.max() + 1
    a = np.repeat(inv[:, 0], 3); b = inv[:, 1:].ravel()
    _, label = connected_components(coo_matrix((np.ones(len(a)), (a, b)), shape=(n, n)), directed=False)
    return label[inv[:, 0]]


def pack(parts, size):
    """Writes part.uv (0..1, origin at the top left) and returns texels per metre at density 1."""
    boxes = []
    for p in parts:
        label = islands(p)
        for k in np.unique(label):
            f = label == k
            t = p.T[f] * p.density
            lo = t.min((0, 1)); ext = t.max((0, 1)) - lo
            turn = ext[1] > ext[0]
            boxes.append([p, f, lo, ext[::-1] if turn else ext, turn])
    boxes.sort(key=lambda b: -b[3][1])

    def place(s):
        x = y = GAP; row = 0; out = []
        for b in boxes:
            w, h = b[3] * s + GAP
            if x + w > size:
                x, y, row = GAP, y + row, 0
            if w + GAP > size or y + h > size:
                return None
            out.append((x, y)); x += w; row = max(row, h)
        return out
    lo, hi = 1., size / max(b[3][0] for b in boxes)
    for _ in range(40):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if place(mid) else (lo, mid)
    spots = place(lo)
    for p in parts:
        p.uv = np.zeros_like(p.T)
    for (p, f, o, ext, turn), xy in zip(boxes, spots):
        t = (p.T[f] * p.density - o) * lo
        p.uv[f] = ((t[..., ::-1] if turn else t) + np.array(xy)) / size
    return lo


AMBIENT = dict(skin=(.90, .66, .62), face=(.90, .66, .62), hair=(.50, .42, .62), cloth=(.48, .46, .66), default=(.55, .52, .66))   # what a covered place turns into, as a factor: a colour, never grey
STILL = ('eye', 'line', 'mouth', 'glow')        # materials by the start of their name that get none: they move over the skin, or make their own light


def ambient(part, rgb, covered, N):
    """Soft light from all sides: places that are covered get darker and richer in colour, and the under sides a little. No direction, no cast
    shadow, so it stays true however the character moves."""
    if part.ambient <= 0 or part.material.lower().startswith(STILL):
        return rgb
    key = next((k for k in AMBIENT if part.material.lower().startswith(k)), 'default'); t = part.ambient * np.clip(.85 * covered + .10 * np.clip(-N[:, 2], 0, 1), 0, 1)
    return rgb * (1 - t[:, None] * (1 - np.array(AMBIENT[key])))


def paint(parts, size, shade=None, covered=None):
    """Calls part.paint(P, A, N) -> rgb (0..1, as on screen) for all texels of the part. covered: picture (size, size) from the ambient
    occlusion bake, 0 open to 1 closed in. Returns an image (size, size, 3)."""
    img = np.zeros((size, size, 3)); got = np.zeros((size, size), bool)
    for p in parts:
        if p.paint is None:
            continue
        tri = p.F[:, 2] == p.F[:, 3]
        F = np.vstack([p.F[:, [0, 1, 2]], p.F[~tri][:, [0, 2, 3]]]); U = np.concatenate([p.uv[:, [0, 1, 2]], p.uv[~tri][:, [0, 2, 3]]]) * size - .5
        px, tr, ba = [], [], []
        lo = np.floor(U.min(1)).astype(int); hi = np.ceil(U.max(1)).astype(int) + 1
        d = (U[:, 1, 0] - U[:, 0, 0]) * (U[:, 2, 1] - U[:, 0, 1]) - (U[:, 2, 0] - U[:, 0, 0]) * (U[:, 1, 1] - U[:, 0, 1])
        for i in np.flatnonzero(np.abs(d) > 1e-9):
            gx, gy = np.meshgrid(np.arange(lo[i, 0], hi[i, 0]), np.arange(lo[i, 1], hi[i, 1]))
            x, y = gx.ravel() - U[i, 0, 0], gy.ravel() - U[i, 0, 1]
            b = (x * (U[i, 2, 1] - U[i, 0, 1]) - (U[i, 2, 0] - U[i, 0, 0]) * y) / d[i]
            c = ((U[i, 1, 0] - U[i, 0, 0]) * y - x * (U[i, 1, 1] - U[i, 0, 1])) / d[i]
            k = (b > -.02) & (c > -.02) & (b + c < 1.02)
            px.append(np.c_[gy.ravel()[k], gx.ravel()[k]]); tr.append(np.full(k.sum(), i)); ba.append(np.c_[1 - b - c, b, c][k])
        px, tr, ba = np.vstack(px), np.concatenate(tr), np.vstack(ba)
        mix = lambda X: (X[F[tr]] * ba[..., None]).sum(1)
        rgb = np.asarray(p.paint(mix(p.V), mix(p.A), mix(p.N)), float)
        rgb = np.broadcast_to(rgb, (len(px), 3))
        if covered is not None:
            rgb = ambient(p, rgb, covered[px[:, 0], px[:, 1]], unit(mix(p.N)))
        if shade is not None:
            rgb = shade(p, rgb, mix)
        img[px[:, 0], px[:, 1]] = rgb; got[px[:, 0], px[:, 1]] = True
    near = distance_transform_edt(~got, return_distances=False, return_indices=True)
    return np.clip(img[near[0], near[1]], 0, 1)


def rgb(text):
    text = text.lstrip('#')
    return np.array([int(text[i:i + 2], 16) for i in (0, 2, 4)]) / 255.


def blend(a, b, t):
    t = np.clip(np.reshape(t, (-1, 1)), 0, 1)
    return np.asarray(a) * (1 - t) + np.asarray(b) * t
