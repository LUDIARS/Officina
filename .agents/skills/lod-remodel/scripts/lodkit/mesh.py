"""Plain polygon mesh passed between recipes, measuring and export. Needs numpy only."""
import json
import numpy as np


class Mesh:
    """v (n,3) metres, Z up; loops: vertex index per corner; sizes: corners per face; mat: material index per face; mats: names."""

    def __init__(self, v, loops, sizes, mat=None, mats=('default',), smooth=None):
        self.v = np.asarray(v, 'f8').reshape(-1, 3)
        self.loops = np.asarray(loops, 'i4').ravel()
        self.sizes = np.asarray(sizes, 'i4').ravel()
        n = len(self.sizes)
        self.mat = np.zeros(n, 'i4') if mat is None else np.asarray(mat, 'i4').ravel()
        self.smooth = np.zeros(n, bool) if smooth is None else np.asarray(smooth, bool).ravel()
        self.mats = [str(m) for m in mats]
        if self.sizes.sum() != len(self.loops) or len(self.mat) != n or len(self.smooth) != n:
            raise ValueError('face arrays do not agree')
        if len(self.loops) and (self.loops.min() < 0 or self.loops.max() >= len(self.v)):
            raise ValueError('a face uses a vertex that does not exist')
        if n and (self.sizes.min() < 3 or self.mat.min() < 0 or self.mat.max() >= len(self.mats)):
            raise ValueError('a face has fewer than 3 corners or an unknown material')

    @property
    def tris(self):
        return int((self.sizes - 2).sum())

    def bounds(self):
        used = self.v[np.unique(self.loops)]
        return used.min(0), used.max(0)

    def triangles(self):
        """Fan triangles and the face each one came from. Concave faces: use quads or triangles in recipes."""
        start = np.r_[0, np.cumsum(self.sizes)[:-1]]
        face = np.repeat(np.arange(len(self.sizes)), self.sizes - 2)
        first = np.r_[0, np.cumsum(self.sizes - 2)[:-1]]
        k = np.arange(len(face)) - np.repeat(first, self.sizes - 2)
        s = start[face]
        return np.stack([self.loops[s], self.loops[s + k + 1], self.loops[s + k + 2]], 1), face


def save_source(path, mesh, meta, colors):
    np.savez_compressed(path, v=mesh.v.astype('f4'), loops=mesh.loops, sizes=mesh.sizes, mat=mesh.mat, smooth=mesh.smooth,
                        info=np.array(json.dumps(dict(mats=mesh.mats, meta=meta, colors=colors), ensure_ascii=False)))


class Source:
    """One extracted original: .mesh in the object's own space, .meta (name, matrix, modifiers ...), .colors {material: {rgb, rough, metal}}."""

    def __init__(self, path):
        with np.load(path, allow_pickle=False) as z:
            info = json.loads(str(z['info']))
            self.mesh = Mesh(z['v'], z['loops'], z['sizes'], z['mat'], info['mats'], z['smooth'])
        self.meta, self.colors = info['meta'], info['colors']
