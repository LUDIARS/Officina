"""Puts the surfaces of map.json on the drawing and on the model. Needs numpy, scipy and Pillow; no Blender.
    texture.py sheet JOB/map/map.json [--zoom 2]
        sheet_textured.png next to the map: the drawing itself with every part in its material. The place to judge before anything is baked.
    texture.py bake JOB/map/map.json --glb IN.glb --out OUT.glb [--parts parts.npz] [--size 4096] [--strength 1] [--also IN2.glb OUT2.glb]
        multiplies the computed light and dark into the texture the model has, adds a normal map and a roughness and metal map, and writes them into the
        .glb. Shape, bones, weights, expressions and animation stay byte for byte. --also puts the same textures into a second file with the same UVs.
Ends with an error when a part of the model has no entry, an entry names parts the model doesn't have, or a colour moved."""
import argparse, fnmatch, io, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion, distance_transform_edt, gaussian_filter, gaussian_filter1d, label, find_objects, uniform_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from surfaces import KINDS, MATERIALS, colour
from regions import check, lab, laid, load

Image.MAX_IMAGE_PIXELS = None; CHUNK = 300000


def some(job):
    kind, numbers, q, P, px = job; r = KINDS[kind](q, P, px, **numbers); n = len(q)
    return [np.broadcast_to(np.asarray(r[k], float), n).astype('f4') for k in ('height', 'tone', 'rough', 'metal')] + [r['grown']]


def surfaces(pool, e, q, P, px, strength):
    """height, tone, rough, metal for all places of an entry, computed in pieces side by side. The mean of the tone is taken out."""
    kind, numbers, *_ = MATERIALS[e['material']]; more = dict(e.get('surface', {})); kind = more.pop('kind', kind); more.pop('along', None); numbers = {**(numbers if kind == MATERIALS[e['material']][0] else {}), **more}
    got = list(pool.map(some, [(kind, numbers, q[i:i + CHUNK], P[i:i + CHUNK], px) for i in range(0, len(q), CHUNK)])); h, t, r, m = (np.concatenate([g[k] for g in got]) for k in range(4)); return h * strength, (t - t.mean()) * strength, r, m, got[0][4]


def keep(rgb, tone):
    """The colour with light and dark on it, moved back so that its mean is the drawn one."""
    out = colour(rgb, tone)
    for _ in range(3): out = np.clip(out * (rgb.mean(0) + 1e-6) / (out.mean(0) + 1e-6), 0, 1)
    return out


def moved(a, b):
    """How far the mean colour went, as the eye counts it (CIE Lab). Below 1 nobody sees it."""
    return float(np.linalg.norm(lab([a.mean(0) * 255])[0] - lab([b.mean(0) * 255])[0]))


# ---- on the drawing ----------------------------------------------------------------------------------------------------------------------
def sheet(o):
    job, m, r = load(o.map); N = laid(job, m, r); z = o.zoom; px = r['metres_per_pixel'] / z; im = Image.open(os.path.join(job, 'sheet.png')).convert('RGB'); big = np.asarray(im.resize((im.width * z, im.height * z), Image.BICUBIC)).astype(float) / 255; N = np.kron(N, np.ones((z, z), int)); flat = np.kron(np.load(os.path.join(job, 'regions.npz'))['line'], np.ones((z, z), bool)); out = big.copy(); height = np.zeros(N.shape); shine = np.zeros(N.shape)
    with ProcessPoolExecutor(o.jobs) as pool:
        for i, e in enumerate(m['entries'], 1):
            part, n = label(N == i); ys, xs, qs = [], [], []
            for k, sl in enumerate(find_objects(part)):
                a = part[sl] == k + 1
                if a.sum() < 12: continue
                y, x = np.nonzero(a); q = np.stack([x, y], 1) * px; c = q - q.mean(0); w, v = np.linalg.eigh(c.T @ c / len(c)); kind = e.get('surface', {}).get('kind') or MATERIALS[e['material']][0]; way = e.get('surface', {}).get('along') or ('down' if kind in ('hair', 'satin', 'weave', 'knit') else 'long'); d = v[:, 1] if w[1] > (5 if kind == 'hair' else 1.5) * w[0] and (way != 'down' or kind == 'hair') else np.array([0., 1.]); d = np.array([d[1], -d[0]]) if way == 'across' else d; d = d * np.sign(d[1] + 1e-9); q = np.stack([c @ [d[1], -d[0]], c @ d], 1)
                if (e.get('surface', {}).get('kind') or MATERIALS[e['material']][0]) == 'hair' and w[1] <= 5 * w[0]:      # strands follow the outline: every row is stretched to the same width
                    lo = np.where(a.any(1), a.argmax(1), 0).astype(float); hi = np.where(a.any(1), a.shape[1] - 1 - a[:, ::-1].argmax(1), 1).astype(float); s = max(1, a.shape[0] / 40); lo, hi = gaussian_filter1d(lo, s, mode='nearest'), gaussian_filter1d(hi, s, mode='nearest'); q[:, 0] = ((x - lo[y]) / np.maximum(hi[y] - lo[y], 4)) * a.shape[1] * px * .9
                ys.append(y + sl[0].start); xs.append(x + sl[1].start); qs.append(q + k * .37)
            if not ys: continue
            y, x, q = np.concatenate(ys), np.concatenate(xs), np.concatenate(qs); h, t, ro, me, g = surfaces(pool, e, q, np.c_[x * px, y * px, np.zeros(len(x))], px, o.strength)
            t = np.where(flat[y, x], t * .2, t); out[y, x] = keep(big[y, x], t); height[y, x] = h * ~flat[y, x]; shine[y, x] = (1 - ro) * (1 + me)
    gy, gx = np.gradient(height, px); same = (N > 0) & (uniform_filter((N != np.roll(N, 1, 1)).astype(float), 3) == 0) & (uniform_filter((N != np.roll(N, 1, 0)).astype(float), 3) == 0); light = np.where(same, np.clip(-(gx + gy) * .7, -1, 1), 0)[..., None] * (.35 + .6 * shine[..., None])   # low light from the upper left
    out = np.where(light > 0, out + (1 - out) * light * .5, out * (1 + light * .55)); p = os.path.join(job, 'sheet_textured.png'); Image.fromarray((out.clip(0, 1) * 255).round().astype('u1')).save(p); print(p); return 0


# ---- .glb --------------------------------------------------------------------------------------------------------------------------------
def unpack(path):
    try: b = open(path, 'rb').read()
    except OSError: sys.exit(f'There is no {path}.')
    if b[:4] != b'glTF': sys.exit(f'{path} is no .glb')
    n = int.from_bytes(b[12:16], 'little'); g = json.loads(b[20:20 + n]); raw = b[28 + n:]
    return g, [raw[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in g['bufferViews']]


def numbers(g, views, i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]; w = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; s = np.dtype(t).itemsize * w; stride = v.get('byteStride', s); raw = np.frombuffer(views[a['bufferView']], 'u1')[a.get('byteOffset', 0):]
    x = np.lib.stride_tricks.as_strided(raw, (a['count'], s), (stride, 1)).copy().view(t).reshape(a['count'], w); return x if w > 1 else x[:, 0]


def pack(g, views, path):
    out, at = [], 0
    for v, b in zip(g['bufferViews'], views): v['byteOffset'] = at; v['byteLength'] = len(b); b = b + b'\0' * (-len(b) % 4); out.append(b); at += len(b)
    g['buffers'] = [{'byteLength': at}]; j = json.dumps(g, separators=(',', ':'), ensure_ascii=False).encode(); j += b' ' * (-len(j) % 4); os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, 'wb') as f: f.write(b'glTF' + (2).to_bytes(4, 'little') + (28 + len(j) + at).to_bytes(4, 'little') + len(j).to_bytes(4, 'little') + b'JSON' + j + at.to_bytes(4, 'little') + b'BIN\0' + b''.join(out))


def dress(g, views, pictures, only=None):
    """New textures into an opened .glb: every material that had a colour texture gets all three."""
    used = sorted({t['source'] for t in g.get('textures', []) if 'source' in t}); put = {}
    for name, (data, kind) in pictures.items(): g['bufferViews'].append({'buffer': 0, 'byteLength': len(data)}); views.append(data); g['images'].append({'bufferView': len(views) - 1, 'mimeType': kind, 'name': name}); g['textures'].append({'source': len(g['images']) - 1, **({'sampler': 0} if g.get('samplers') else {})}); put[name] = len(g['textures']) - 1
    for m in g['materials']:
        p = m.get('pbrMetallicRoughness', {})
        if 'baseColorTexture' not in p: continue
        p['baseColorTexture']['index'] = put['colour']; p['metallicRoughnessTexture'] = {'index': put['roughness and metal']}; p['metallicFactor'] = p['roughnessFactor'] = 1.; m['normalTexture'] = {'index': put['normal'], 'scale': 1.}
        for k in ('KHR_materials_specular', 'KHR_materials_ior'): m.get('extensions', {}).pop(k, None)
        if not m.get('extensions', 1): m.pop('extensions')
    # the old pictures go
    left = sorted({g['textures'][t]['source'] for t in put.values()} | {g['textures'][v['index']]['source'] for m in g['materials'] for k, v in m.items() if isinstance(v, dict) and 'index' in v}); drop = {g['images'][i]['bufferView'] for i in range(len(g['images'])) if i not in left}
    for i in drop: views[i] = b''
    gone = sorted(drop); shift = lambda i: i - sum(k < i for k in gone); order = {old: new for new, old in enumerate(left)}; tex = [i for i, t in enumerate(g['textures']) if t['source'] in order]; at = {old: new for new, old in enumerate(tex)}
    for m in g['materials']:
        for v in [*m.values(), *m.get('pbrMetallicRoughness', {}).values()]:
            if isinstance(v, dict) and 'index' in v: v['index'] = at[v['index']]
    g['textures'] = [{**g['textures'][i], 'source': order[g['textures'][i]['source']]} for i in tex]; g['images'] = [g['images'][i] for i in left]
    for a in g['accessors']:
        if 'bufferView' in a: a['bufferView'] = shift(a['bufferView'])
        for k in ('indices', 'values'):
            if k in a.get('sparse', {}): a['sparse'][k]['bufferView'] = shift(a['sparse'][k]['bufferView'])
    for i in g['images']: i['bufferView'] = shift(i['bufferView'])
    g['bufferViews'] = [v for i, v in enumerate(g['bufferViews']) if i not in drop]; views[:] = [v for i, v in enumerate(views) if i not in drop]


def triangles(g, views, parts):
    """All textured triangles at rest: places, normals, uv, and the name of the part each belongs to."""
    V, N, U, F, who, names = [], [], [], [], [], []; n = 0; base = set(); owner = {nd['mesh']: nd.get('name', '') for nd in g['nodes'] if 'mesh' in nd}
    for k, mesh in enumerate(g['meshes']):
        for p in mesh['primitives']:
            mat = g['materials'][p['material']] if 'material' in p else {}; t = mat.get('pbrMetallicRoughness', {}).get('baseColorTexture')
            if t is None or 'TEXCOORD_0' not in p['attributes']: continue
            base.add(g['textures'][t['index']]['source']); v = numbers(g, views, p['attributes']['POSITION']).astype(float); V.append(v); N.append(numbers(g, views, p['attributes']['NORMAL']).astype(float)); U.append(numbers(g, views, p['attributes']['TEXCOORD_0']).astype(float)); f = (numbers(g, views, p['indices']) if 'indices' in p else np.arange(len(v))).astype(int).reshape(-1, 3); F.append(f + n); n += len(v); name = f'{owner.get(k, mesh.get("name", ""))}/{mat.get("name", "")}'; names.append(name); who.append(np.full(len(f), len(names) - 1))
    if not V: sys.exit('No part of this model has both a colour texture and UVs. Unwrap it and give it a flat texture first.')
    if len(base) > 1: sys.exit('This model has more than one colour texture. Put them on one first; several are not supported.')
    V, N, U, F, who = np.vstack(V), np.vstack(N), np.vstack(U), np.vstack(F), np.concatenate(who)
    if parts:
        z = np.load(parts, allow_pickle=True)
        if not {'names', 'part', 'place'} <= set(z.files): sys.exit(f'{parts} is no parts.npz of a build.')
        P = z['place']; names = [str(s) for s in z['names']]; d, i = cKDTree(np.c_[P[:, 0], P[:, 2], -P[:, 1]]).query(V); q = np.sort(z['part'][i][F], 1); who = np.where(q[:, 0] == q[:, 1], q[:, 0], q[:, 1])
        if np.quantile(d, .99) > 1e-3: sys.exit(f'{parts} does not belong to this model: its places are up to {d.max() * 1000:.0f} mm away.')
    return V, N, U, F, who, names, base.pop()


def texels(V, N, U, F, size):
    """Which triangle every texel lies in, and where in it."""
    T = U[F] * size - .5; lo = np.floor(T.min(1)).astype(int); hi = np.ceil(T.max(1)).astype(int) + 1; a, b = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; d = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]; yy, xx, tr, w = [], [], [], []
    for i in np.flatnonzero(np.abs(d) > 1e-9):
        gx, gy = np.meshgrid(np.arange(lo[i, 0], hi[i, 0]), np.arange(lo[i, 1], hi[i, 1])); gx, gy = gx.ravel(), gy.ravel(); x, y = gx - T[i, 0, 0], gy - T[i, 0, 1]; s, t = (x * b[i, 1] - b[i, 0] * y) / d[i], (a[i, 0] * y - x * a[i, 1]) / d[i]; k = (s > -.02) & (t > -.02) & (s + t < 1.02); yy.append(gy[k]); xx.append(gx[k]); tr.append(np.full(k.sum(), i, 'i4')); w.append(np.c_[s[k], t[k]].astype('f4'))
    y, x, tr, w = np.concatenate(yy), np.concatenate(xx), np.concatenate(tr), np.vstack(w); ok = (y >= 0) & (x >= 0) & (y < size) & (x < size); y, x, tr, w = y[ok], x[ok], tr[ok], w[ok]; _, i = np.unique(y * size + x, return_index=True); y, x, tr, w = y[i], x[i], tr[i], w[i]; f = F[tr]; c = np.c_[1 - w.sum(1), w]
    return y, x, tr, sum(V[f[:, k]] * c[:, k:k + 1] for k in range(3)), sum(N[f[:, k]] * c[:, k:k + 1] for k in range(3))


def charts(U, F):
    """Triangles that hang together on the texture."""
    _, i = np.unique(np.round(U * 1e6).astype('i8'), axis=0, return_inverse=True); f = i.ravel()[F]; n = f.max() + 1; _, c = connected_components(coo_matrix((np.ones(2 * len(f)), (np.repeat(f[:, 0], 2), f[:, 1:].ravel())), shape=(n, n)), directed=False); return np.unique(c[f[:, 0]], return_inverse=True)[1]


def unrolled(V, U, F, chart, size):
    """For every chart: metres per texel, whether `down` the body and whether `long`, the longer side, is the upright direction of the texture."""
    T = U[F] * size; A, B = V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]; a, b = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; d = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]; d = np.where(np.abs(d) < 1e-9, 1e-9, d); n = chart.max() + 1; real = np.linalg.norm(np.cross(A, B), axis=1); px = np.sqrt(np.bincount(chart, real, n) / np.maximum(np.bincount(chart, np.abs(d), n), 1e-9)); up = np.stack([(A[:, 1] * b[:, 1] - B[:, 1] * a[:, 1]) / d, (B[:, 1] * a[:, 0] - A[:, 1] * b[:, 0]) / d], 1)
    fall = np.stack([np.bincount(chart, np.abs(up[:, k]) * real, n) for k in (0, 1)], 1); lo = np.full((n, 2), 1e9); hi = -lo
    for k in range(3): np.minimum.at(lo, chart, T[:, k]); np.maximum.at(hi, chart, T[:, k])
    e = hi - lo; return px, dict(down=fall[:, 1] >= fall[:, 0], long=e[:, 1] >= e[:, 0]), lo


def fit(y, x, weight):
    """(s, o) with x = s * y + o for as many points as possible; s near 1 or -1."""
    best = (-1,)
    for s in [t * k for t in (1., -1.) for k in (1., .9, 1.1, .8, 1.25)]:
        o = x - s * y; n = (np.abs(o[:, None] - o) < .0035) @ weight; k = n.argmax()
        if n[k] > best[0] + .5: best = (n[k], s, o[k])
    _, s, o = best
    return s, o


def joined(V, N, U, F, chart, who, ways, px, lo, size):
    """Turn and shift of every chart so that a pattern runs on across a cut: charts that touch on the model get the same numbers along their common edge. A lock is a tube and touches twice, in front and behind; the outer side counts more."""
    n = chart.max() + 1; turn, move = np.ones((n, 2)), np.full((n, 2), np.nan); c = np.repeat(chart, 3); v = F.ravel(); _, place = np.unique(np.round(V[v] * 2e4).astype('i8'), axis=0, return_inverse=True); place = place.ravel(); q = U[v] * size - .5 - lo[c]; q = np.where(ways['down'][c][:, None], q, q[:, ::-1]) * px[c][:, None]; part = np.zeros(n, int); part[chart] = who
    middle = np.array([V[F[who == w]].reshape(-1, 3).mean(0) for w in range(who.max() + 1)] if len(np.unique(who)) == who.max() + 1 else [V.mean(0)] * (who.max() + 1)); out = 1 + 3. * ((N[v] * (V[v] - middle[np.repeat(who, 3)])).sum(1) > 0); _, k = np.unique(np.c_[place, c], axis=0, return_index=True); place, c, q, out = place[k], c[k], q[k], out[k]; cut = np.flatnonzero(np.diff(place)) + 1; near, rest = {}, {}
    for g in np.split(np.arange(len(place)), cut):
        if len(g) > 1:
            for a in g:
                for b in g:
                    if c[a] != c[b] and part[c[a]] == part[c[b]]: near.setdefault(c[a], {}).setdefault(c[b], []).append((a, b))
    for start in np.argsort(-np.bincount(chart)):
        if not np.isnan(move[start, 0]): continue
        move[start] = start * .371 % 5, start * .517 % 5; todo = [start]
        while todo:
            a = todo.pop(0)
            for b, pairs in sorted(near.get(a, {}).items(), key=lambda t: -len(t[1])):
                if len(pairs) < 2 or not np.isnan(move[b, 0]): continue
                i, j = np.array(pairs).T; x, y = q[i] * turn[a] + move[a], q[j]
                for d in (0, 1):
                    turn[b, d], move[b, d] = fit(y[:, d], x[:, d], out[j])
                left = x[:, 0] - turn[b, 0] * y[:, 0] - move[b, 0]; on = np.abs(left) < .02; k = np.argsort(y[on, 0]); rest[b] = (y[on, 0][k], left[on][k], np.median(y[on, 1])) if on.sum() > 1 else None
                todo.append(b)
    return turn, move, rest


def bent(q, c, base, turn, move, rest):
    """Places of all texels in the common numbers. What one turn and shift can't match along a cut is made up for close to it and fades out over 5 cm."""
    out = np.where(base[:, None], q * turn[c] + move[c], q + move[c][:, ::-1]); order = np.argsort(c, kind='stable'); ends = np.searchsorted(c[order], np.arange(len(turn) + 1))
    for k, v in rest.items():
        if v is None: continue
        on = order[ends[k]:ends[k + 1]]; on = on[base[on]]; out[on, 0] += np.interp(q[on, 0], v[0], v[1]) * np.exp(-np.abs(q[on, 1] - v[2]) / .05)
    return out


def along(e, ways):
    """Which way the thread or strand of an entry runs: hair and cloth down the body, everything else along its length. "along": "down", "long" or "across" in the entry's surface says otherwise."""
    kind = e.get('surface', {}).get('kind') or MATERIALS[e['material']][0]; a = e.get('surface', {}).get('along') or ('down' if kind in ('hair', 'satin', 'weave', 'knit') else 'long')
    if a not in ('down', 'long', 'across'): sys.exit(f'{e["name"]}: along is down, long or across')
    return ~ways['down'] if a == 'across' else ways[a]


def decide(m, r, N, names, part, P, Nn, rgb):
    """The entry of every texel. Where several entries share a part of the model, its colour decides, and the place on the drawing between equals."""
    who = [[i for i, e in enumerate(m['entries'], 1) if any(fnmatch.fnmatchcase(n, k) for k in e.get('model', []))] for n in names]; out = np.array([w[0] if w else 0 for w in who])[part]; lo, hi = P.min(0), P.max(0); colours = {p['piece']: lab([[int(p['colour'][i:i + 2], 16) for i in (1, 3, 5)]])[0] for p in r['pieces']}
    def seen(k, flip):
        v, (x0, y0, x1, y1) = k, r['views'][k]; t = (P[:, 2] - lo[2]) / (hi[2] - lo[2]) if v == 'side' else (P[:, 0] - lo[0]) / (hi[0] - lo[0]); t = 1 - t if flip else t; return N[(y1 - 1 - (P[:, 1] - lo[1]) / (hi[1] - lo[1]) * (y1 - 1 - y0)).round().astype(int).clip(0, N.shape[0] - 1), (x0 + t * (x1 - 1 - x0)).round().astype(int).clip(0, N.shape[1] - 1)]
    there = np.zeros(len(P), int); side = np.abs(Nn[:, 0]) > np.abs(Nn[:, 2])
    if 'front' in r['views']: k = ~side & (Nn[:, 2] > 0); there[k] = seen('front', False)[k]
    if 'back' in r['views']: k = ~side & (Nn[:, 2] <= 0); there[k] = seen('back', True)[k]
    if 'side' in r['views']: a, b = (seen('side', f) for f in (True, False)); there[side] = (a if (a[side] == out[side]).mean() >= (b[side] == out[side]).mean() else b)[side]
    for k, w in enumerate(who):
        on = np.flatnonzero(part == k)
        if len(w) < 2 or not len(on): continue
        L = lab(rgb[on] * 255); cost = []
        for i in w:
            e = m['entries'][i - 1]; c = [colours[p] for p in e.get('pieces', []) if p in colours] + [lab([[int(h.lstrip('#')[j:j + 2], 16) for j in (0, 2, 4)]])[0] for h in e.get('colours', [])]
            cost.append((np.min([np.linalg.norm((L - q) * [.5, 1, 1], axis=1) for q in c], 0) if c else np.full(len(on), 30.)) - 9. * (there[on] == i))
        out[on] = np.array(w)[np.argmin(cost, 0)]
    return out, who


def picture(a, kind, quality=92):
    f = io.BytesIO(); Image.fromarray(a).save(f, 'JPEG', quality=quality, subsampling=0) if kind == 'jpeg' else Image.fromarray(a).save(f, 'PNG'); return f.getvalue(), 'image/' + kind


def bake(o):
    if check(o.map, True)[0]: sys.exit('The map has errors, run regions.py check first.')
    job, m, r = load(o.map); N = laid(job, m, r); g, views = unpack(o.glb); V, Nn, U, F, who, names, src = triangles(g, views, o.parts); size = o.size; old = Image.open(io.BytesIO(views[g['images'][src]['bufferView']])).convert('RGB'); flat = np.asarray(old if old.width == size else old.resize((size, size), Image.BICUBIC)).astype('f4') / 255
    y, x, tr, P, Q = texels(V, Nn, U, F, size); chart = charts(U, F); px, ways, lo = unrolled(V, U, F, chart, size); part, c = who[tr], chart[tr]; rgb = flat[y, x].astype(float); entry, covered = decide(m, r, N, names, part, P, Q, rgb); errors = []; seen = np.unique(part)
    lost = [names[k] for k in seen if not covered[k]]
    if lost: errors.append('no entry names these parts of the model: ' + ', '.join(lost))
    for e in m['entries']:
        bad = [k for k in e.get('model', []) if not any(fnmatch.fnmatchcase(names[i], k) for i in seen)]
        if bad: errors.append(f'{e["name"]}: the model has no part called {", ".join(bad)}')
    if errors:
        for t in errors: print('ERROR', t)
        print('Nothing was written.'); return 1
    if any('normalTexture' in t for t in g['materials']) and not o.again: sys.exit(f'{o.glb} has a normal map already. Start from the file without surfaces, or say --again if that map is another one and may go.')
    way = np.array([ways['down']] + [along(e, ways) for e in m['entries']])[entry, c]; q = np.stack([x, y], 1) - lo[c]; turn, move, rest = joined(V, Nn, U, F, chart, who, ways, px, lo, size); base = way == ways['down'][c]; q = np.where(way[:, None], q, q[:, ::-1]) * px[c][:, None]; q = bent(q, c, base, turn, move, rest); height = np.zeros((size, size), 'f4'); orm = np.zeros((size, size, 3), 'f4'); orm[..., 1] = .8; out = flat.copy(); scale = np.zeros((size, size), 'f4'); scale[y, x] = px[c]; print(f'{"part of the drawing":<22}{"material":<10}{"texels":>9}{"mm each":>9}{"enlarged":>9}{"colour moved":>13}')
    with ProcessPoolExecutor(o.jobs) as pool:
        for i, e in enumerate(m['entries'], 1):
            on = np.flatnonzero(entry == i)
            if not len(on): continue
            size_of = float(np.median(px[c[on]])); h, t, ro, me, grown = surfaces(pool, e, q[on], P[on], size_of, o.strength); new = keep(rgb[on], t); far = moved(rgb[on], new); out[y[on], x[on]] = new; height[y[on], x[on]] = h; orm[y[on], x[on]] = np.c_[np.ones(len(on)), ro, me]; print(f'{e["name"][:21]:<22}{e["material"]:<10}{len(on):>9}{size_of * 1000:>9.2f}{grown:>8.1f}x{far:>13.2f}')
            if far > 1.5: errors.append(f'{e["name"]}: its mean colour moved by {far:.1f}, more than 1.5')
    got = np.zeros((size, size), bool); got[y, x] = True; near = tuple(distance_transform_edt(~got, return_distances=False, return_indices=True)); height, scale, out, orm = height[near], scale[near], out[near], orm[near]; owner = np.zeros((size, size), 'i4'); owner[y, x] = entry + 1000 * (c + 1); owner = owner[near]
    gy, gx = np.gradient(height); gx, gy = (np.where((np.roll(owner, 1, k) == owner) & (np.roll(owner, -1, k) == owner), v, 0) / scale for v, k in ((gx, 1), (gy, 0))); n = np.dstack([-gx, gy, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=-1, keepdims=True); byte = lambda a: (np.clip(a, 0, 1) * 255).round().astype('u1')
    pictures = {'colour': picture(byte(out), o.format), 'normal': picture(byte(n * .5 + .5), o.format, 95), 'roughness and metal': picture(byte(orm), o.format, 90)}
    for a, b in [(o.glb, o.out), *(o.also or [])]:
        gg, vv = unpack(a)
        if a != o.glb:
            other = triangles(gg, vv, None)[2]
            if other.shape != U.shape or np.abs(other - U).max() > 1e-4: errors.append(f'{a} has other UVs than {o.glb}; the textures don\'t fit and it was not written'); continue
        dress(gg, vv, pictures); pack(gg, vv, b); print(f'{b}  {os.path.getsize(b) / 1e6:.1f} MB')
    if o.keep:
        os.makedirs(o.keep, exist_ok=True)
        for k, (d, kind) in pictures.items(): open(os.path.join(o.keep, k.replace(' ', '_') + '.' + kind[6:].replace('jpeg', 'jpg')), 'wb').write(d)
    for t in errors: print('ERROR', t)
    return 1 if errors else 0


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); b = a.add_subparsers(dest='do', required=True); s = b.add_parser('sheet'); s.add_argument('map'); s.add_argument('--zoom', type=int, default=2); k = b.add_parser('bake'); k.add_argument('map'); k.add_argument('--glb', required=True); k.add_argument('--out', required=True); k.add_argument('--parts'); k.add_argument('--size', type=int, default=4096); k.add_argument('--also', nargs=2, action='append', metavar=('IN', 'OUT')); k.add_argument('--format', choices=('jpeg', 'png'), default='jpeg'); k.add_argument('--again', action='store_true', help='bake onto a file that has a normal map, and replace it'); k.add_argument('--keep', metavar='FOLDER', help='also write the three pictures there')
    for q in (s, k): q.add_argument('--strength', type=float, default=1., help='relief and light and dark of all surfaces; 0.5 for a flat, drawn look'); q.add_argument('--jobs', type=int, default=min(4, os.cpu_count() or 1))
    o = a.parse_args(); return sheet(o) if o.do == 'sheet' else bake(o)


if __name__ == '__main__':
    sys.exit(main())
