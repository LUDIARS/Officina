"""Today's model becomes the far level; near and medium replace each flat painted window with a real opening."""
import numpy as np
from lodkit.kit import Kit

MATERIALS = {'painted steel': dict(rgb=(.12, .25, .30), rough=.4)}       # the original house has none; same look as in the rest of the scene


def windows(mesh, name):
    """Corner positions of every face that carries the window picture, read from the original."""
    start = np.r_[0, np.cumsum(mesh.sizes)[:-1]]
    for f in np.where(mesh.mat == mesh.mats.index(name))[0]:
        p = mesh.v[mesh.loops[start[f]:start[f] + mesh.sizes[f]]]
        yield p.min(0), p.max(0)


def build(source, level, params):
    if level == 'far':
        return source.mesh
    k = Kit(level)
    lo, hi = source.mesh.bounds()
    y = lo[1] + .002                                       # the wall itself is 2 mm behind the painted windows
    holes = sorted((tuple(a), tuple(b)) for a, b in windows(source.mesh, 'window picture'))
    xs = sorted({lo[0], hi[0], *(a[0] for a, _ in holes), *(b[0] for _, b in holes)})
    zs = sorted({lo[2], hi[2], *(a[2] for a, _ in holes), *(b[2] for _, b in holes)})
    d = params['depth']
    # the front wall is cut on one grid shared by all windows, so no corner rests on the middle of another edge
    V, F, at = [], [], {}

    def p(x, yy, z):
        key = (round(x, 5), round(yy, 5), round(z, 5))
        if key not in at:
            at[key] = len(V)
            V.append((x, yy, z))
        return at[key]

    is_hole = lambda x, z: any(a[0] < x < b[0] and a[2] < z < b[2] for a, b in holes)
    for x0, x1 in zip(xs, xs[1:]):
        for z0, z1 in zip(zs, zs[1:]):
            if not is_hole((x0 + x1) / 2, (z0 + z1) / 2):
                F.append((p(x0, y, z0), p(x1, y, z0), p(x1, y, z1), p(x0, y, z1)))
    for x0, x1 in zip(xs, xs[1:]):                         # back, top and bottom use the same cuts
        F += [(p(x1, hi[1], lo[2]), p(x0, hi[1], lo[2]), p(x0, hi[1], hi[2]), p(x1, hi[1], hi[2])), (p(x0, y, hi[2]), p(x1, y, hi[2]), p(x1, hi[1], hi[2]), p(x0, hi[1], hi[2])), (p(x0, hi[1], lo[2]), p(x1, hi[1], lo[2]), p(x1, y, lo[2]), p(x0, y, lo[2]))]
    for x, turn in ((lo[0], False), (hi[0], True)):        # sides: a fan from the back edge to every cut on the front edge
        b0, b1 = p(x, hi[1], lo[2]), p(x, hi[1], hi[2])
        front = [p(x, y, z) for z in zs]
        T = [(b0, front[i], front[i + 1]) for i in range(len(front) - 1)] + [(b0, front[-1], b1)]
        F += [t[::-1] for t in T] if turn else T
    for a, b in holes:                                     # reveal of each window
        c = [(a[0], a[2]), (b[0], a[2]), (b[0], b[2]), (a[0], b[2])]
        for (x0, z0), (x1, z1) in zip(c, c[1:] + c[:1]):
            F.append((p(x1, y, z1), p(x1, y + d, z1), p(x0, y + d, z0), p(x0, y, z0)))
    quads, tris = np.array([f for f in F if len(f) == 4]), np.array([f for f in F if len(f) == 3])
    k.add(np.array(V), [quads, tris], 'plaster')
    for a, b in holes:
        w, h = b[0] - a[0], b[2] - a[2]
        k.box((a[0], y + d, a[2]), (w, .02, h), 'window picture')
        s = .05
        for lo2, size in (((a[0], y + d - .04, a[2]), (w, .04, s)), ((a[0], y + d - .04, b[2] - s), (w, .04, s)), ((a[0], y + d - .04, a[2] + s), (s, .04, h - 2 * s)), ((b[0] - s, y + d - .04, a[2] + s), (s, .04, h - 2 * s))):
            k.box(lo2, size, 'painted steel', bevel=.004)
        if k.near:
            k.box((a[0] + w / 2 - .02, y + d - .03, a[2] + s), (.04, .03, h - 2 * s), 'painted steel', bevel=.004)
            k.box((a[0] - .06, y - .05, a[2] - .05), (w + .12, .05 + d * .5, .056), 'plaster', bevel=.006)       # 6 mm above the reveal: two faces in one place would flicker
    return k.mesh()
