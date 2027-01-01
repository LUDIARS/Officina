"""Reads a front/side/back drawing and compares a model with it. Needs numpy, scipy and Pillow, not Blender.
    views.py read SHEET.png --height 1.40 [--boxes boxes.json] [--json read.json] [--out picture.png]
    views.py compare SHEET.png --glb character.glb --height 1.40 [--boxes boxes.json] [--out picture.png] [--json compare.json]
boxes.json: {"front": [x0, y0, x1, y1], "side": [...], "back": [...], "side_looks": "left" or "right", "tolerance": 24}, all fields optional.
Without boxes the three tallest figures are taken; the two of nearly the same width are front (the left one) and back. Which way the side view
looks is seen from the feet. What was assumed is printed. --height is the height of the whole figure on the sheet in metres, hair included; the
lowest painted point is the ground. Exit code 1: the views contradict each other, or the picture was read doubtfully, see the notes marked !."""
import argparse
import json
import struct
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation, binary_fill_holes, find_objects, label

VIEWS = ('front', 'side', 'back')


def whole(mask):
    """A figure is what hangs together over gaps of 1 % of the picture's drawn height; lettering and specks further off are not part of it."""
    r = np.flatnonzero(mask.any(1))
    if not len(r):
        return []
    k = max(1, round(.005 * (r[-1] - r[0] + 1))); lab, _ = label(binary_dilation(binary_dilation(mask, np.ones((2 * k + 1, 1))), np.ones((1, 2 * k + 1))))
    return sorted(((p, mask[p] & (lab[p] == i + 1)) for i, p in enumerate(find_objects(lab))), key=tall)


def tall(piece):
    return int(np.ptp(np.flatnonzero(piece[1].any(1)))) + 1


def trim(piece, x=0, y=0):
    """Box in the picture, and the filled figure inside it."""
    p, m = piece; r, c = np.flatnonzero(m.any(1)), np.flatnonzero(m.any(0)); x, y = x + p[1].start, y + p[0].start
    return [int(x + c[0]), int(y + r[0]), int(x + c[-1] + 1), int(y + r[-1] + 1)], binary_fill_holes(m[r[0]:r[-1] + 1, c[0]:c[-1] + 1])


def figures(path, boxes=None):
    """The three views as masks, their boxes, the picture, and what has to be said about the reading."""
    im = Image.open(path)
    if 'A' in im.getbands() or 'transparency' in im.info:
        im = im.convert('RGBA'); im = Image.alpha_composite(Image.new('RGBA', im.size, (128, 255, 255, 255)), im)          # a ground that no drawing has
    im = np.asarray(im.convert('RGB')).astype(int); b = dict(boxes or {}); said = []; near = b.get('tolerance', 24)
    edge = np.concatenate([im[0], im[-1], im[:, 0], im[:, -1]]); ground = np.median(edge, 0); mask = np.abs(im - ground).max(2) > near
    if np.mean(np.abs(edge - ground).max(1) > near) > .05:
        said.append('! The background is not even. Remove it, or raise "tolerance" in boxes.json.')
    lone, _ = label(mask, np.ones((3, 3))); mask &= (np.bincount(lone.ravel()) > 12)[lone]                                  # noise of a scan or JPEG
    if all(v in b for v in VIEWS):
        found = {}
        for v in VIEWS:
            x0, y0, x1, y1 = b[v]; every = whole(mask[y0:y1, x0:x1])
            if not every:
                sys.exit(f'Nothing is drawn in the box for "{v}".')
            found[v] = trim(every[-1], x0, y0); rest = sum(m.sum() for _, m in every[:-1]) / every[-1][1].sum()
            if rest > .03:
                said.append(f'! {v}: pieces that touch nothing were left out ({rest * 100:.0f} % of the figure): lettering, or clothes in the colour of the background?')
    else:
        every = whole(mask); big = [x for x in every if tall(x) > .6 * tall(every[-1])]
        if len(big) != 3:
            sys.exit(f'{len(big)} figures of about the same height were found, not three: they touch each other or a line, a part has the colour of the background, or there are more. Give their places with --boxes.')
        rest = sum(m.sum() for _, m in every[:-3]) / sum(m.sum() for _, m in big); big.sort(key=lambda x: x[0][1].start); f = [trim(x) for x in big]; w = [m.shape[1] / len(m) for _, m in f]
        i, j = min(((0, 2), (0, 1), (1, 2)), key=lambda q: round(abs(w[q[0]] - w[q[1]]), 2)); k = 3 - i - j; found = dict(front=f[i], side=f[k], back=f[j]); order = {i: 'front', k: 'side', j: 'back'}
        said.append(f'{"" if k == 1 else "! "}Taken from left to right as {", ".join(order[q] for q in range(3))}; front and back can\'t be told apart here. If it is wrong, give the places with --boxes.')
        if rest > .05:
            said.append('! Much is drawn that belongs to none of the three figures and was left out. Look at the picture from --out.')
    out = {v: m for v, (_, m) in found.items()}; b.update({v: q for v, (q, _) in found.items()}); m = out['side']; h = len(m)
    foot, leg = (np.flatnonzero(m[int(h * q):int(h * (q + .04))].any(0)) for q in (.955, .86))
    if len(foot) and len(leg):
        c = (leg[0] + leg[-1]) / 2; ahead, behind = c - foot[0], foot[-1] - c; seen = 'left' if ahead > behind else 'right'; sure = abs(ahead - behind) > .012 * h
        if 'side_looks' not in b:
            b['side_looks'] = seen; said.append(f'{"" if sure else "! "}The side view looks to the {seen} of the picture, going by the feet{"" if sure else ", but hardly: give side_looks in boxes.json"}.')
        elif sure and b['side_looks'] != seen:
            said.append(f'! The feet of the side view point to the {seen}, side_looks says {b["side_looks"]}.')
    if b.get('side_looks') == 'right':
        out['side'] = m[:, ::-1]
    return out, b, im, said


def middle(m):
    """Centre line of a front or back view: halfway between the outer edges of both feet."""
    c = np.flatnonzero(m[int(len(m) * .97):].any(0)); return (c[0] + c[-1] + 1) / 2


def heel_axis(m):
    """Side view: a fixed point that both drawing and model have, the back edge of the heel."""
    c = np.flatnonzero(m[int(len(m) * .97):].any(0)); return c[-1] + 1


def spans(m, axis, scale, heights, total):
    """Outermost points of the figure at each height, in metres from the axis."""
    rows = np.clip(((1 - heights / total) * len(m)).astype(int), 0, len(m) - 1); out = []
    for r in rows:
        c = np.flatnonzero(m[max(0, r - 1):r + 2].any(0)); out.append(((c[0] - axis) * scale, (c[-1] + 1 - axis) * scale) if len(c) else (np.nan, np.nan))
    return np.array(out)


def read(a):
    f, b, im, notes = figures(a.sheet, a.boxes); H = a.height; size = {v: len(m) for v, m in f.items()}; bang = lambda q: '! ' if q else ''
    spread = max(size.values()) / min(size.values()) - 1
    if spread > .01:
        notes.append(f'{bang(spread > .04)}The figures are not equally tall ({size}): {spread * 100:.1f} % apart. Settle which one counts before measuring.')
    w = {v: m.shape[1] * H / size[v] for v, m in f.items()}; d = abs(w['front'] - w['back'])
    if d > .02 * H:
        notes.append(f'{bang(d > .05 * H)}Front and back differ in width by {d * 100:.1f} cm.')
    z = np.round(np.linspace(.99, .01, 50) * H, 4); F, B, S = (spans(f[v], axis(f[v]), H / size[v], z, H) for v, axis in (('front', middle), ('back', middle), ('side', heel_axis)))
    far = np.nan_to_num(np.nanmax(np.abs(F + B[:, ::-1]), 1)); i = int(np.argmax(far))
    if far[i] > .012 * H:
        notes.append(f'{bang(far[i] > .08 * H)}Seen from behind the outline is not the mirror image of the front: {far[i] * 1000:.0f} mm apart at height {z[i]:.3f} m. Is something one-sided drawn in one view only, or on the same side of the picture in both?')
    table = [dict(z=float(h), right=round(-float(p[0]), 4), left=round(float(p[1]), 4), side_front=round(-float(s[0]), 4), side_back=round(-float(s[1]), 4)) for h, p, s in zip(z, F, S)]
    r = dict(usable=not any(n.startswith('!') for n in notes), height_m=H, pixels_per_metre={v: round(t / H, 1) for v, t in size.items()}, boxes={v: b[v] for v in VIEWS}, side_looks=b.get('side_looks'), mm_per_pixel=round(H / min(size.values()) * 1000, 2), notes=notes, outline=table)
    print(json.dumps({k: r[k] for k in ('pixels_per_metre', 'mm_per_pixel', 'boxes')}))
    print('metres from the middle between the feet; in the side view metres in front of the back edge of the heel, less than 0 is behind it')
    print(' height   right    left | front edge, back edge')
    for t in table[::2]:
        print(f'{t["z"]:7.3f} {t["right"]:7.3f} {t["left"]:7.3f} | {t["side_front"]:7.3f} {t["side_back"]:7.3f}')
    for n in notes:
        print('note', n)
    if a.out:
        d = Image.fromarray(im.astype('u1')); p = ImageDraw.Draw(d)
        for v in VIEWS:
            x0, y0, x1, y1 = b[v]; p.rectangle((x0, y0, x1, y1), outline=(220, 40, 60)); p.text((x0 + 4, y0 - 12), v, fill=(220, 40, 60))
            for k in range(1, 20):
                y = y1 - (y1 - y0) * k / 20; p.line((x0, y, x1, y), fill=(120, 150, 210)); p.text((x0 + 2, y - 10), f'{H * k / 20:.3f}', fill=(60, 80, 140))
        d.save(a.out); print(a.out)
    if not r['usable']:
        print('Settle the notes marked ! before using these numbers.')
    return r


def load(path):
    """Positions and triangles of all meshes of a .glb at rest, in the character's axes (x left, y back, z up)."""
    b = open(path, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; g = json.loads(b[20:20 + n]); start = 20 + n + 8; V, T, k = [], [], 0
    if g.get('extensionsRequired'):
        sys.exit(f'This file needs {", ".join(g["extensionsRequired"])}. Export it without compression.')
    def numbers(i):
        q = g['accessors'][i]; v = g['bufferViews'][q['bufferView']]; t = np.dtype({5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[q['componentType']]); w = {'SCALAR': 1, 'VEC3': 3, 'MAT4': 16}[q['type']]
        return np.ndarray((q['count'], w), t, b, start + v.get('byteOffset', 0) + q.get('byteOffset', 0), (v.get('byteStride') or w * t.itemsize, t.itemsize)).astype(float)
    def own(n):
        if 'matrix' in n:
            return np.array(n['matrix'], float).reshape(4, 4).T
        x, y, z, w = n.get('rotation', (0, 0, 0, 1)); m = np.eye(4); m[:3, 3] = n.get('translation', (0, 0, 0))
        m[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * n.get('scale', (1, 1, 1))
        return m
    world = {}
    def walk(i, m):
        world[i] = m @ own(g['nodes'][i])
        for c in g['nodes'][i].get('children', ()):
            walk(c, world[i])
    for i in g['scenes'][g.get('scene', 0)]['nodes']:
        walk(i, np.eye(4))
    for i, n in enumerate(g['nodes']):
        if 'mesh' not in n or i not in world:
            continue
        m = world[i]
        if 'skin' in n:                                                                # a bound mesh goes with its bones, not with its node
            s = g['skins'][n['skin']]; m = world[s['joints'][0]] @ (numbers(s['inverseBindMatrices'])[0].reshape(4, 4).T if 'inverseBindMatrices' in s else np.eye(4))
        for p in g['meshes'][n['mesh']]['primitives']:
            v = numbers(p['attributes']['POSITION']) @ m[:3, :3].T + m[:3, 3]; t = numbers(p['indices'])[:, 0] if 'indices' in p else np.arange(len(v))
            V.append(np.c_[v[:, 0], -v[:, 2], v[:, 1]]); T.append(t.reshape(-1, 3).astype(int) + k); k += len(v)
    V = np.vstack(V)
    if not .2 < np.ptp(V[:, 2]) < 10:
        sys.exit(f'The model is {np.ptp(V[:, 2]):.3f} m tall: glTF counts in metres.')
    return V, np.vstack(T)


def shadow(V, T, axis, px):
    """Outline of the model as a picture: front, side (looking left) or back."""
    h = {'front': V[:, 0], 'side': V[:, 1], 'back': -V[:, 0]}[axis]; q = np.c_[(h - h.min()) * px, (V[:, 2].max() - V[:, 2]) * px]; w, t = (q.max(0) + 2).astype(int)
    im = Image.new('1', (int(w), int(t))); d = ImageDraw.Draw(im); q -= .5                              # from edges of pixels to their centres
    for a, b, c in q[T]:
        d.polygon((*a, *b, *c), fill=1)
    m = np.asarray(im); r = np.flatnonzero(m.any(1)); c = np.flatnonzero(m.any(0)); return binary_fill_holes(m[r[0]:r[-1] + 1, c[0]:c[-1] + 1])


def compare(a):
    f, _, _, said = figures(a.sheet, a.boxes); V, T = load(a.glb); H = a.height; N = 1200; px = N / H; out = {}; pics = []
    for n in said:
        print('note', n)
    print(f'model {np.ptp(V[:, 2]):.3f} m, sheet {H:.3f} m')
    for v in VIEWS:
        m = f[v]; d = np.asarray(Image.fromarray(m).resize((max(1, round(m.shape[1] * N / len(m))), N))); g = shadow(V, T, v, px); axis = heel_axis if v == 'side' else middle
        ad, ag = axis(d), axis(g); L = int(max(ad, ag)) + 8; W = L + int(max(d.shape[1] - ad, g.shape[1] - ag)) + 9; high = max(len(d), len(g)); bands = {}
        def lay(q, c):
            o = np.zeros((high, W), bool); x = int(round(L - c)); o[high - len(q):, x:x + q.shape[1]] = q; return o
        A = lay(d, ad); B = max((lay(g, ag + k) for k in range(-6, 7)), key=lambda q: (A & q).sum())      # the axis is only known to a few pixels
        for name, lo, hi in (('head', .72, 1.), ('trunk', .45, .72), ('legs', .0, .45)):
            k = slice(max(0, int(high - hi * N)), int(high - lo * N)); bands[name] = round(float((A[k] & B[k]).sum() / max((A[k] | B[k]).sum(), 1)), 3)
        z = np.linspace(.02, .98, 49) * H; e = np.nanmax(np.abs(spans(A, L, 1 / px, z, high / px) - spans(B, L, 1 / px, z, high / px)), 1); i = np.argsort(-np.nan_to_num(e))[:3]
        out[v] = dict(overlap=round(float((A & B).sum() / (A | B).sum()), 3), bands=bands, widest_gaps=[dict(height_m=round(float(z[j]), 3), mm=round(float(e[j]) * 1000, 1)) for j in i])
        print(v, json.dumps(out[v])); im = np.full((high, W, 3), 246, 'u1'); im[A & B] = (196, 202, 210); im[A & ~B] = (214, 74, 84); im[B & ~A] = (64, 120, 210); pics.append(Image.fromarray(im).reduce(2))
    if a.out:
        s = Image.new('RGB', (sum(p.width for p in pics) + 40, max(p.height for p in pics) + 30), (246, 246, 246)); x = 10; d = ImageDraw.Draw(s); d.text((10, 4), 'grey: both   red: only the drawing   blue: only the model', fill=(40, 40, 40))
        for p in pics:
            s.paste(p, (x, 24)); x += p.width + 10
        s.save(a.out); print(a.out)
    return out


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('what', choices=('read', 'compare')); a.add_argument('sheet'); a.add_argument('--height', type=float, required=True); a.add_argument('--boxes'); a.add_argument('--glb'); a.add_argument('--out'); a.add_argument('--json'); o = a.parse_args()
    if o.what == 'compare' and not o.glb:
        a.error('compare needs --glb')
    o.boxes = json.load(open(o.boxes, encoding='utf-8')) if o.boxes else None
    r = read(o) if o.what == 'read' else compare(o)
    if o.json:
        json.dump(r, open(o.json, 'w'), indent=1)
    sys.exit(0 if r.get('usable', True) else 1)
