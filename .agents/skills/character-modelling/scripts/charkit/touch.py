"""Keeps hair, hem and scarf out of the body: a distance to the body, and a turn of the bone until nothing lies deeper than it did at rest.

Each bone of the body (SOLID) carries a tube measured from the vertices that hang on it, clothes included: how thick it is at every height and in
every direction, closed by round ends. The tube moves with its bone, so nothing has to be measured again in a pose. Divided by its own slope, the
height over the tube is a distance: above 0 outside, below 0 inside.
Each swinging bone carries some vertices of its inner side as feelers. Where one comes nearer to a tube than `gap`, or than it was at rest if that
was nearer (cloth that lies close stays close), the bone is turned about its own head, straight away from the tube.
What it doesn't do: hair against hair, cloth against cloth, the floor, hands. It pushes whole bones and never bends a surface."""
import math
import numpy as np

SOLID = ('hips', 'spine', 'chest', 'upperChest', 'neck', 'head', *(s + b for s in ('left', 'right') for b in ('Shoulder', 'UpperArm', 'LowerArm', 'UpperLeg', 'LowerLeg')))
LOOSE = ('hair', 'line', 'eye', 'mouth')                                       # materials that are no part of the body's outside


class Tube:
    """A closed form around a line, of its own thickness at each of `tall` heights and `round_` directions."""
    def __init__(self, at, along, P, tall=9, round_=16):
        self.at = np.asarray(at, float); z = np.asarray(along, float) / np.linalg.norm(along); x = np.cross(z, [0, 1, 0] if abs(z[1]) < .8 else [1, 0, 0]); x /= np.linalg.norm(x); self.axes = np.array([x, np.cross(z, x), z])
        s, r, a = self._split(P, 0, 1e9); self.lo, self.hi = np.percentile(s, [1, 99]); self.tall, self.round = tall, round_
        h = (s - self.lo) / max(self.hi - self.lo, 1e-6) * (tall - 1); w = a / (2 * np.pi) * round_; fine = {}                                          # the outermost vertex of every small field, or a shirt would be averaged with the skin under it
        for i, k in enumerate(zip(np.round(h * 2).astype(int), np.floor(w * 2).astype(int))):
            if k not in fine or r[i] > r[fine[k]]: fine[k] = i
        i = np.array(list(fine.values())); H, W = np.meshgrid(np.arange(tall), np.arange(round_), indexing='ij'); dw = np.abs(W[..., None] - w[i]); dw = np.minimum(dw, round_ - dw); k = np.exp(-(H[..., None] - h[i]) ** 2 / .5 - dw ** 2 / .7) + 1e-9 * np.exp(-.05 * ((H[..., None] - h[i]) ** 2 + dw ** 2))
        self.r = (k * r[i]).sum(-1) / k.sum(-1); self.r = np.hstack([self.r, self.r[:, :1]]); self.centre = self.at + self.axes[2] * (self.lo + self.hi) / 2; self.reach = float(np.hypot((self.hi - self.lo) / 2, self.r.max()) + self.r.max())

    def _split(self, P, lo, hi):
        q = (np.atleast_2d(P) - self.at) @ self.axes.T; over = 0 if hi > 1e8 else q[:, 2] - np.clip(q[:, 2], lo, hi); return q[:, 2], np.sqrt(q[:, 0] ** 2 + q[:, 1] ** 2 + over ** 2), np.arctan2(q[:, 1], q[:, 0]) % (2 * np.pi)

    def height(self, P):
        s, r, a = self._split(P, self.lo, self.hi); h = np.clip((s - self.lo) / max(self.hi - self.lo, 1e-6), 0, 1) * (self.tall - 1); w = a / (2 * np.pi) * self.round; i, j = np.minimum(h.astype(int), self.tall - 2), np.minimum(w.astype(int), self.round - 1); u, v = h - i, w - j; R = self.r
        return r - ((R[i, j] * (1 - v) + R[i, j + 1] * v) * (1 - u) + (R[i + 1, j] * (1 - v) + R[i + 1, j + 1] * v) * u)

    def slope(self, P, e=1e-3):
        P = np.atleast_2d(P); return np.stack([self.height(P + d) - self.height(P - d) for d in np.eye(3) * e], -1) / (2 * e)

    def distance(self, P):
        """Distances of points, and the directions that lead away."""
        P = np.atleast_2d(np.asarray(P, float)); g = self.slope(P); n = np.maximum(np.linalg.norm(g, axis=1), .3); return self.height(P) / n, g / n[:, None]


def turn(axis, angle):
    x, y, z = axis; K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + math.sin(angle) * K + (1 - math.cos(angle)) * K @ K


def between(a, b):
    return math.acos(np.clip((np.trace(a[:3, :3] @ b[:3, :3].T) - 1) / 2, -1, 1))


def some(P, n):
    """n points that lie far from each other."""
    if len(P) <= n: return np.arange(len(P))
    out = [0]; d = np.linalg.norm(P - P[0], axis=1)
    while len(out) < n: out.append(int(d.argmax())); d = np.minimum(d, np.linalg.norm(P - P[out[-1]], axis=1))
    return np.array(out)


class Touch:
    """Measures a character at rest. All places are in the space of the skeleton.

    rest: {bone: 4x4 matrix at rest}, ends: {bone: direction it points}, parent: {bone: bone above}, V: places of the vertices, top: bone each of them
    hangs on most, loose: those that don't belong to the body, swinging: bones that may be turned, upper ones first."""
    def __init__(self, rest, ends, parent, V, top, loose, swinging, gap=.004, feelers=40, most=40.):
        top = np.asarray(top); self.rest = {b: np.array(m, float) for b, m in rest.items()}; self.back = {b: np.linalg.inv(m) for b, m in self.rest.items()}; self.parent = parent; self.swinging = list(swinging); self.most = math.radians(most); self.tubes = {}; self.feel = {}
        for b in SOLID:
            k = (top == b) & ~np.asarray(loose, bool)
            if b in rest and k.sum() > 30: self.tubes[b] = Tube(self.rest[b][:3, 3], ends[b], V[k])
        for b in self.swinging:
            P = V[top == b]
            if not len(P) or not self.tubes: continue
            D = np.array([t.distance(P)[0] for t in self.tubes.values()]); near = np.argsort(D.min(0))[:max(feelers, len(P) // 2)]; i = near[some(P[near], feelers)]; self.feel[b] = (P[i], np.minimum(D[:, i], gap))
        self.below = {b: [] for b in self.feel}                                # an upper bone also answers for what hangs on it, or the last one would have to bend like a hook
        for b in self.feel:
            up = parent.get(b)
            while up in self.feel: self.below[up].append(b); up = parent.get(up)
        self.whole = {b: tuple(np.concatenate([self.feel[q][k] for q in [b, *w]], k) for k in (0, 1)) for b, w in self.below.items() if w}

    def depth(self, b, M, pose, feel=None):
        """How much too near the feelers of a bone are in a pose. pose: {bone: 4x4 matrix}, M: that of b. Returns (metres, place, direction away) of the worst."""
        P, need = feel or self.feel[b]; X = (P - self.rest[b][:3, 3]) @ (M[:3, :3] @ self.rest[b][:3, :3].T).T + M[:3, 3]; mid = X.mean(0); far = np.linalg.norm(X - mid, axis=1).max(); worst = (0., None, None)
        for (c, t), n in zip(self.tubes.items(), need):
            T = self.rest[c] @ np.linalg.inv(pose[c])
            if np.linalg.norm(T[:3, :3] @ mid + T[:3, 3] - t.centre) > far + t.reach + .02: continue
            Y = X @ T[:3, :3].T + T[:3, 3]; h = t.height(Y); k = np.flatnonzero(h < n + .01)
            if not len(k): continue
            d, g = t.distance(Y[k]); lack = n[k] - d; i = int(lack.argmax())
            if lack[i] > worst[0]: worst = (float(lack[i]), X[k[i]], T[:3, :3].T @ g[i])
        return worst

    def free(self, b, M, pose, search=False):
        """The matrix of a bone, turned about its head until it is out. Between two tubes, where it can't get out, the best place found.
        search: begin from eight more directions when it stays stuck. For single poses; in motion the bone would jump from one side to the other."""
        if b not in self.feel: return M
        out = self._free(b, M, pose)
        if search and self.depth(b, out, pose, self.whole.get(b))[0] > .003:
            cost = lambda q: self.depth(b, q, pose, self.whole.get(b))[0] + .01 * between(q, M); found = [out]; d = self.rest[b][:3, 1]; d = M[:3, :3] @ self.rest[b][:3, :3].T @ d
            x = np.cross(d, [.3, .9, .2]); x /= np.linalg.norm(x); y = np.cross(d, x)
            for a in (.2, .45):
                for k in (x, -x, y, -y): q = M.copy(); q[:3, :3] = turn(k / np.linalg.norm(k), a) @ M[:3, :3]; found.append(self._free(b, q, pose, M))
            out = min(found, key=cost)
        return out

    def _free(self, b, M, pose, first=None):
        first = (M if first is None else first)[:3, :3]
        if b in self.whole: M = self._turn(b, M, pose, self.whole[b], first, .7)
        return self._turn(b, M, pose, self.feel[b], first, 1.)

    def _turn(self, b, M, pose, feel, first, share, rounds=8, near=3e-4):
        best, M = (1e9, M), M.copy()
        for k in range(rounds + 1):
            lack, p, n = self.depth(b, M, pose, feel); angle = between(M, first); cost = lack + .01 * angle          # a turn by 57 degrees has to be worth a centimetre
            if cost < best[0]: best = (cost, M.copy())
            if lack < near or k == rounds: break
            arm = p - M[:3, 3]; axis = np.cross(arm, n); lever = np.linalg.norm(axis)
            if lever < .01: break
            new = turn(axis / lever, min(lack / lever * 1.05, .25) * share) @ M[:3, :3]
            if between(new, first) > self.most: break
            M[:3, :3] = new
        return best[1]


def measure(arm, meshes, first, gap=.004):
    """Touch for a skeleton and its meshes in Blender. first: the upper bone of every chain that may be turned."""
    from .pose import facing
    B = arm.data.bones; lost = [b for b in first if b not in B]
    if lost: raise SystemExit(f'touch: no bone called {", ".join(lost)}')
    line = []
    for b in first:
        b = B[b]
        while b: line.append(b.name); b = b.children[0] if len(b.children) else None
    V, top, loose = [], [], []; to = arm.matrix_world.inverted()
    for m in meshes:
        T = np.array(to @ m.matrix_world); v = np.empty(len(m.data.vertices) * 3, 'f4'); m.data.vertices.foreach_get('co', v); V.append(v.reshape(-1, 3) @ T[:3, :3].T + T[:3, 3]); names = {g.index: g.name for g in m.vertex_groups}
        top += [max(((g.weight, names[g.group]) for g in x.groups if names[g.group] in B), default=(0, ''))[1] for x in m.data.vertices]; l = np.zeros(len(m.data.vertices), bool); off = [bool(q) and q.name.lower().startswith(LOOSE) for q in m.data.materials]
        for p in m.data.polygons:
            if off and off[p.material_index]: l[list(p.vertices)] = True
        loose.append(l)
    q, way = facing(arm); q = q.inverted(); return Touch({b.name: b.matrix_local for b in B}, {b: q @ way(b) for b in SOLID if b in B}, {b.name: b.parent and b.parent.name for b in B}, np.vstack(V), top, np.concatenate(loose), line, gap)


def hanging(carried, rest, head, share):
    """How a bone is turned whose hair or cloth has weight: part of the way from `carried`, stiff along with what it hangs on, to how it hung at
    rest, turned only about the vertical with the head. All 3x3 matrices, head: how far the head is turned from rest. z is up."""
    yaw = math.atan2(head[1, 0] - head[0, 1], head[0, 0] + head[1, 1]); q = turn((0, 0, 1), yaw) @ rest; d = q @ carried.T; a = math.acos(np.clip((np.trace(d) - 1) / 2, -1, 1))
    if a < 1e-4 or a > 3.1: return carried
    return turn(np.array([d[2, 1] - d[1, 2], d[0, 2] - d[2, 0], d[1, 0] - d[0, 1]]) / (2 * math.sin(a)), a * share) @ carried


def shares(arm, hang):
    """{bone: share} for whole chains from {first bone: share}. The first bone is half held by the scalp or the seam."""
    out = {}
    for b, k in (hang or {}).items():
        b = arm.data.bones[b]; out[b.name] = k / 2
        while len(b.children): b = b.children[0]; out[b.name] = k
    return out


def settle(arm, touch, hang=None):
    """Lets the swinging bones of the pose the skeleton is in hang and turns them out of the body, from the top down. hang: see `shares`.
    Returns {bone: degrees} of what the body pushed away."""
    import bpy
    from mathutils import Matrix
    bpy.context.view_layer.update(); pose = {b.name: np.array(b.matrix) for b in arm.pose.bones}; low = shares(arm, hang); out = {}
    for b in touch.swinging:
        bone = arm.pose.bones[b]; up = touch.parent[b]; local = np.array(bone.matrix_basis); frame = pose[up] @ touch.back[up] @ touch.rest[b]; M = frame @ local
        if b in low: M = M.copy(); root = pose['head'] @ touch.back['head'] if 'head' in pose else np.eye(4); M[:3, :3] = hanging(M[:3, :3], touch.rest[b][:3, :3], root[:3, :3], low[b])
        new = touch.free(b, M, pose, True); pose[b] = new
        a = math.degrees(between(new, M))
        if a > .5: out[b] = round(a, 1)
        if a > .05 or b in low: bone.rotation_mode = 'QUATERNION'; bone.rotation_quaternion = Matrix((np.linalg.inv(frame) @ new).tolist()).to_quaternion()
    bpy.context.view_layer.update(); return out
