"""Opens a finished .glb, puts it into the test poses and measures what goes wrong: one piece coming through another, loose ends, skin that
tears or folds over, layers so close that they flicker.
    movement.py --glb character.glb [--parts parts.npz] [--want character.json] [--poses poses.json] [--json movement.json]
parts.npz comes from build.py and gives the pieces their names; without it they are called by material and place.
The numbers are for comparing two versions and for knowing where to look. Skin that stretches more than max_stretch (6 unless
character.json says otherwise), loose pieces and what character.json limits make it fail."""
import argparse
import json
import os
import sys
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from charkit.blend import leave
from charkit.joints import Joints
from charkit import touch
from charkit.pose import apply, clear, poses_for, prepare


class Figure:
    def __init__(self, glb, parts=None):
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.abspath(glb))
        self.arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); self.ms = [o for o in bpy.data.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers)]
        V, T, mat, n = [], [], [], 0
        for o in self.ms:
            o.data.calc_loop_triangles(); k = len(o.data.vertices)
            T.append(np.array([t.vertices[:] for t in o.data.loop_triangles]) + n); mat += [o.data.materials[t.material_index].name if len(o.data.materials) and o.data.materials[t.material_index] else 'no material' for t in o.data.loop_triangles]; n += k
        raw = self.places(); self.T0 = np.vstack(T); mat = np.array(mat)
        _, self.first, inv = np.unique(np.round(raw * 1e6).astype('i8'), axis=0, return_index=True, return_inverse=True); self.T = inv.ravel()[self.T0]; self.rest = raw[self.first]
        ok = (self.T[:, 0] != self.T[:, 1]) & (self.T[:, 1] != self.T[:, 2]) & (self.T[:, 2] != self.T[:, 0]); self.T, mat = self.T[ok], mat[ok]
        e = np.vstack([self.T[:, [0, 1]], self.T[:, [1, 2]]]); _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(self.rest),) * 2), directed=False)
        self.names = {}
        if parts:
            z = np.load(parts); d, i = cKDTree(z['place']).query(self.rest); part = z['part'][i]; lab = part; self.names = dict(enumerate(z['names'].tolist())); self.strange = float(d.max())
            if self.strange > 5e-4:
                print(f'note: {int((d > 5e-4).sum())} vertices are up to {self.strange * 1000:.1f} mm away from those in {os.path.basename(parts)}: another build, or something was moved afterwards')
        used = np.unique(lab[self.T[:, 0]]); self.face = np.searchsorted(used, lab[self.T[:, 0]]); self.vert = lab; self.used = used
        for i, k in enumerate(used):
            f = self.face == i; c = self.rest[self.T[f]].mean((0, 1)); self.names.setdefault(k, f'{mat[f][0]} at {c[0]:+.2f} {c[1]:+.2f} {c[2]:.2f}')
        self.name = [self.names[k] for k in used]

    def show(self, name, v):
        for o in self.ms:
            if o.data.shape_keys and name in o.data.shape_keys.key_blocks:
                o.data.shape_keys.key_blocks[name].value = v

    def places(self):
        d = bpy.context.evaluated_depsgraph_get(); out = []
        for o in self.ms:
            e = o.evaluated_get(d); m = e.to_mesh(); v = np.empty(len(m.vertices) * 3, 'f4'); m.vertices.foreach_get('co', v); w = np.array(e.matrix_world); out.append(v.reshape(-1, 3) @ w[:3, :3].T + w[:3, 3]); e.to_mesh_clear()
        return np.vstack(out).astype(float)

    def now(self):
        bpy.context.view_layer.update()
        return self.places()[self.first]


def crossings(f, V):
    """{(piece, piece): number of triangle pairs that cut each other}"""
    t = BVHTree.FromPolygons(V.tolist(), f.T.tolist(), all_triangles=True, epsilon=0); q = np.array(t.overlap(t)); out = {}
    if len(q):
        a, b = f.face[q[:, 0]], f.face[q[:, 1]]; near = (f.T[q[:, 0]][:, :, None] == f.T[q[:, 1]][:, None]).any((1, 2)); k = (a < b) | ((a == b) & (q[:, 0] < q[:, 1]) & ~near)
        for x, y in zip(a[k], b[k]):
            out[(x, y)] = out.get((x, y), 0) + 1
    return out


def gap(f, V, piece, host):
    """Largest distance from the vertices of a piece to the surface of its host, least distance too."""
    t = BVHTree.FromPolygons(V.tolist(), f.T[f.face == host].tolist(), all_triangles=True); v = V[np.unique(f.T[f.face == piece])]
    d = [t.find_nearest(p)[3] for p in v.tolist()]
    return min(d), max(d)


def main():
    a = argparse.ArgumentParser(); a.add_argument('--glb', required=True); a.add_argument('--parts'); a.add_argument('--want'); a.add_argument('--poses'); a.add_argument('--json'); o = a.parse_args()
    f = Figure(o.glb, o.parts); want = json.load(open(o.want, encoding='utf-8')) if o.want else {}; poses = poses_for(want, json.load(open(o.poses, encoding='utf-8')) if o.poses else None)
    prepare(f.arm, want, poses); J = Joints(f.arm); T = touch.measure(f.arm, f.ms, want['touch']) if want.get('touch') else None; R = f.now(); base = crossings(f, R); E = np.unique(np.sort(np.vstack([f.T[:, [0, 1]], f.T[:, [1, 2]], f.T[:, [2, 0]]]), 1), axis=0); long = np.linalg.norm(R[E[:, 0]] - R[E[:, 1]], axis=1)
    nr = np.cross(R[f.T[:, 1]] - R[f.T[:, 0]], R[f.T[:, 2]] - R[f.T[:, 0]]); area = np.linalg.norm(nr, axis=1); idx = {n: i for i, n in enumerate(f.name)}; errors = []; report = dict(poses={}, attached={}, close=[])
    hold = []
    for p, h in want.get('attached', {}).items():
        if p not in idx or h not in idx:
            errors.append(f'attached: no piece called "{p if p not in idx else h}"'); continue
        mine, host = (np.unique(f.T[f.face == idx[q]]) for q in (p, h)); hold.append((p, h, gap(f, R, idx[p], idx[h]), mine, host[cKDTree(R[host]).query(R[mine])[1]]))
        if hold[-1][2][0] * 1000 > want.get('attached_mm', 1.):
            errors.append(f'at rest "{p}" is {hold[-1][2][0] * 1000:.1f} mm away from "{h}"')
    for p, h in want.get('apart', []):
        if p not in idx or h not in idx: errors.append(f'apart: no piece called "{p if p not in idx else h}"'); continue
        k = tuple(sorted((idx[p], idx[h])))
        if base.get(k): errors.append(f'at rest "{h}" comes through "{p}" in {base[k]} places')
    pair = lambda x, y: f'{f.name[x]} / {"itself" if x == y else f.name[y]}'; alike = lambda x, y: x != y and f.name[x].split()[0] == f.name[y].split()[0]
    report['at_rest'] = [[f.name[x], f.name[y], int(v)] for (x, y), v in sorted(base.items(), key=lambda x: -x[1])]
    print(f'{len(f.name)} pieces, {len(f.T)} triangles. At rest {sum(base.values())} triangle pairs cut each other: ' + '; '.join(f'{pair(*k)} {v}' for k, v in [(k, v) for k, v in sorted(base.items(), key=lambda x: -x[1]) if not alike(*k)][:8]) + '. Counted below is what is added.')
    faces = dict.fromkeys(k.name for m in f.ms if m.data.shape_keys for k in m.data.shape_keys.key_blocks[1:])
    for n, p in {**poses, **{f'expression {k}': dict(bones={}, expressions={k: 1}) for k in faces}}.items():
        apply(f.arm, p, want.get('follow')); T and p['bones'] and touch.settle(f.arm, T, want.get('hang')); [f.show(k, v) for k, v in p.get('expressions', {}).items()]; V = f.now(); odd = J.wrong(want.get('joints')); clear(f.arm); [f.show(k, 0) for k in p.get('expressions', {})]; c = crossings(f, V); new = sorted(((k, v - base.get(k, 0)) for k, v in c.items() if v > base.get(k, 0) + 2), key=lambda x: -x[1])
        r = np.linalg.norm(V[E[:, 0]] - V[E[:, 1]], axis=1) / np.maximum(long, 1e-9); big = long > .002; worst = np.argsort(np.where(big, r, 0))[-1]
        A = np.linalg.norm(np.cross(V[f.T[:, 1]] - V[f.T[:, 0]], V[f.T[:, 2]] - V[f.T[:, 0]]), axis=1) / np.maximum(area, 1e-12); thin = int((A < .08).sum())
        for p_, h in p.get('apart', []):
            if p_ not in idx or h not in idx: errors.append(f'{n}: apart: no piece called "{p_ if p_ not in idx else h}"'); continue
            k = tuple(sorted((idx[p_], idx[h]))); more = c.get(k, 0) - base.get(k, 0)
            if more > 2: errors.append(f'{n}: "{h}" comes through "{p_ if p_ != h else "itself"}" in {more} places')
        errors += [f'{n}: {b}: {what} is {x:.0f} degrees, a body does {lo} to {hi}' for b, what, x, lo, hi in odd]; loose = {}
        for a_, h, (lo, hi), mine, its in hold:
            g = gap(f, V, idx[a_], idx[h]); go, ground = np.linalg.norm((V - R)[mine].mean(0)), np.linalg.norm((V - R)[its].mean(0))
            if ground > .010 and go < .3 * ground:
                errors.append(f'{n}: "{a_}" stays behind, "{h}" under it moves {ground * 1000:.0f} mm')
            loose[a_] = round(max(g[1] - hi, 0) * 1000, 2)
            if loose[a_] > want.get('attached_mm', 1.):
                errors.append(f'{n}: "{a_}" comes {loose[a_]} mm off "{h}"')
        report['poses'][n] = dict(new_crossings=sum(v for _, v in new), pairs=[[f.name[x], f.name[y], int(v)] for (x, y), v in new[:6]], longest_stretch=round(float(r[big].max()), 2), stretched_in=f.names[f.vert[E[worst, 0]]],
                                  squashed_triangles=thin, lowest_mm=round(float(V[:, 2].min()) * 1000, 1), loose_mm=loose)
        if r[big].max() > want.get('max_stretch', 6):
            errors.append(f'{n}: "{f.names[f.vert[E[worst, 0]]]}" is stretched to {r[big].max():.1f} times its length at {np.round(R[E[worst, 0]], 2).tolist()}: wrong weights?')
        q = report['poses'][n]; lim = want.get('max_new_crossings', {}).get(n)
        if lim is not None and q['new_crossings'] > lim:
            errors.append(f'{n}: {q["new_crossings"]} new crossings, allowed are {lim}')
        print(f'{n}: {q["new_crossings"]} new ({"; ".join(f"{pair(*k)} {v}" for k, v in new[:3]) or "-"}), longest stretch x{q["longest_stretch"]} in {q["stretched_in"]}, {thin} squashed' + (f', loose {max(loose.values())} mm' if loose else ''))
    # two surfaces that look the same way with less than 0.3 mm between them flicker in a game
    t = BVHTree.FromPolygons(R.tolist(), f.T.tolist(), all_triangles=True); m = R[f.T].mean(1); u = nr / np.maximum(area, 1e-12)[:, None]; seen = {}
    for i in range(len(f.T)):
        for _, _, j, d in t.find_nearest_range(m[i].tolist(), 3e-4):
            if f.face[j] != f.face[i] and u[i] @ u[j] > .9:
                k = tuple(sorted((f.face[i], f.face[j]))); seen[k] = seen.get(k, 0) + 1; break
    report['close'] = [[f.name[a_], f.name[b], int(c)] for (a_, b), c in sorted(seen.items(), key=lambda x: -x[1])]
    print('layers closer than 0.3 mm: ' + ('; '.join(f'{x} / {y} {c}' for x, y, c in report['close'][:8]) or 'none'))
    report['errors'] = errors
    if o.json:
        json.dump(report, open(o.json, 'w'), indent=1)
    for e in errors:
        print('ERROR', e)
    return bool(errors)


if __name__ == '__main__':
    leave(main())
