"""From a three-view drawing to a map of materials and skills. Needs numpy, scipy and Pillow, no 3D program.
    regions.py read SHEET --height 1.42 --out JOB [--boxes boxes.json] [--views front,side,back]
        finds the views, splits them into areas of one colour, puts areas of the same piece together across the views, numbers the pieces.
        Writes JOB/regions.json, regions.npz, sheet.png and pieces.png
    regions.py check JOB/map.json         is every piece given a material, a reason and a skill, once, and the same in every view?
    regions.py draw JOB/map.json          materials.png and skills.png: the drawing with the map laid over it; callouts.png and details.png: every
                                          part written onto it, small ones enlarged; map.md: the same as a table
What a piece is made of is decided by whoever looks at the drawing, not here: this finds the pieces and keeps the books.
--painted: for sheets with shading. --height: the tallest view in metres, or --width for things that lie. boxes.json: {"front": [x0, y0, x1, y1],
...} if the views are not found. Views called detail, detail2 ... are enlarged parts of the same thing."""
import argparse
import inspect
import json
import os
import re
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import median_filter, uniform_filter, binary_dilation, binary_fill_holes, binary_opening, distance_transform_edt, find_objects, label
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from surfaces import KINDS, MATERIALS

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))                 # where the skills are
SURE = .6                                         # below this a person has to be asked


def lab(rgb):
    """sRGB 0..255 -> CIE Lab, where a distance of 2 is just visible."""
    c = np.asarray(rgb, float) / 255; c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); x = c @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]]) / [.9505, 1, 1.089]; f = np.where(x > .008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def opened(path):
    """A picture on white paper; transparent sheets would turn black."""
    try: p = Image.open(path)
    except (OSError, ValueError): sys.exit(f'{path} is no picture that can be read.')
    if 'A' in p.getbands() or 'transparency' in p.info: p = p.convert('RGBA'); q = Image.new('RGBA', p.size, 'white'); q.alpha_composite(p); p = q
    return p.convert('RGB')


def views(im, names, boxes=None):
    """{name: (x0, y0, x1, y1)} and the mask of what is drawn. Without boxes: the largest separate figures, from left to right."""
    edge = np.concatenate([im[0], im[-1], im[:, 0], im[:, -1]]); L = lab(im); mask = np.linalg.norm(L - lab(np.median(edge, 0)), axis=-1) > 2.5
    left, right = (lab(np.median(im[:, q], 1)) for q in (slice(0, 4), slice(-4, None))); even = np.linalg.norm(left - right, axis=-1) < 6       # a background that changes from top to bottom, and lines for the height across the whole sheet
    if np.linalg.norm(left - np.median(left, 0), axis=-1).max() > 2.5:
        mask &= ~(even[:, None] & (np.minimum(np.linalg.norm(L - left[:, None], axis=-1), np.linalg.norm(L - right[:, None], axis=-1)) < 3.5)); calm = median_filter(left, (25, 1)); rule = np.flatnonzero(even & (np.linalg.norm(left - calm, axis=-1) > 2))
        for y in rule: a = [k for k in range(y, max(-1, y - 9), -1) if k not in rule]; b = [k for k in range(y, min(len(L), y + 9)) if k not in rule]; mask[y] = mask[a[0]] & mask[b[0]] if a and b else mask[y]; im[y] = im[a[0]] if a else im[y]      # a line that runs over the figure is taken out of it
    long = max(25, im.shape[1] // 40); flat = binary_opening(mask, np.ones((1, long))) & ~binary_opening(mask, np.ones((8, 1))); tall = binary_opening(mask, np.ones((long, 1))) & ~binary_opening(mask, np.ones((1, 8)))
    for thin, axis in ((flat, 0), (tall, 1)):                                  # rules, frames and height lines, also those that end half way; where one crosses the figure it is taken out of it
        part, n = label(binary_dilation(thin, np.ones((3, 3))) & mask)
        for k, sl in enumerate(find_objects(part), 1):
            on = part[sl] == k; y, x = np.nonzero(on); y, x = y + sl[0].start, x + sl[1].start; bare = [~mask[np.clip(y + d * (axis == 0), 0, mask.shape[0] - 1), np.clip(x + d * (axis == 1), 0, mask.shape[1] - 1)] for d in (-9, 9)]
            thick = on.sum(axis); thick = thick[thick > 0]
            if (bare[0] & bare[1]).mean() < .6 or np.ptp(np.quantile(thick, [.15, .85])) > 1: continue      # the edge or the tip of something thick, not a line by itself
            c = np.median(L[sl][on], 0); mask[sl] &= ~on; a, b = sl[axis].start, sl[axis].stop
            if b - a > 9 or a < 3: continue
            row = (slice(a, b), slice(None)) if axis == 0 else (slice(None), slice(a, b)); same = (np.linalg.norm(L[row] - c, axis=-1) < 12) & mask[row]; before = im[(slice(a - 2, a - 1), slice(None)) if axis == 0 else (slice(None), slice(a - 2, a - 1))]; im[row] = np.where(same[..., None], before, im[row])
    if boxes:
        found = {n: boxes[n] for n in names if n in boxes}
    else:
        k = max(1, im.shape[0] // 200); big, _ = label(binary_dilation(mask, np.ones((2 * k + 1, 2 * k + 1)))); at = find_objects(big); size = np.bincount(big[mask], minlength=len(at) + 1)[1:]; pick = np.argsort(-size)[:len(names)]
        if len(pick) < len(names) or size[pick[-1]] < .15 * size[pick[0]]: sys.exit(f'{len(names)} separate views were not found: they touch, or the background is not even. Give their places with --boxes.')
        found = {n: [at[i][1].start, at[i][0].start, at[i][1].stop, at[i][0].stop] for n, i in zip(names, sorted(pick, key=lambda i: at[i][1].start))}
        for n, i in zip(names, sorted(pick, key=lambda i: at[i][1].start)): mask[at[i]] &= True
    for n, (x0, y0, x1, y1) in found.items():
        m = mask[y0:y1, x0:x1]; mask[y0:y1, x0:x1] = binary_fill_holes(m) & (m | (np.linalg.norm(lab(im[y0:y1, x0:x1]) - lab(np.median(edge, 0)), axis=-1) > 1.0)); r, c = np.flatnonzero(m.any(1)), np.flatnonzero(m.any(0)); found[n] = [int(x0 + c[0]), int(y0 + r[0]), int(x0 + c[-1] + 1), int(y0 + r[-1] + 1)]
    return found, mask


def palette(L, least, near=7.):
    """The flat colours of a drawing: peaks of the colour count, strongest first, none closer than `near`."""
    key = np.round(L / 3).astype(int); u, n = np.unique(key, axis=0, return_counts=True); order = np.argsort(-n); out = []
    for i in order:
        if n[i] < least: break
        c = u[i] * 3.
        if all(np.linalg.norm(c - q) > near for q in out): out.append(c)
    return np.array(out) if out else L[:1]


def flattened(im, mask, colours):
    """A painted or shaded drawing reduced to flat colours: smoothed inside its lines, then the same colour whatever light falls on it. Brightness counts for a third."""
    L = lab(im); soft = L.copy()
    for _ in range(4):
        total = np.zeros(L.shape[:2] + (1,)); add = np.zeros_like(L)
        for dy in (-3, -1, 0, 1, 3):
            for dx in (-3, -1, 0, 1, 3): q = np.roll(soft, (dy, dx), (0, 1)); w = np.exp(-((q - soft) ** 2).sum(-1, keepdims=True) / 60.); add += q * w; total += w
        soft = add / total
    X = soft[mask] * [.34, 1., 1.]; some = X[np.random.default_rng(1).choice(len(X), min(len(X), 60000), replace=False)]; C = some[:1]
    far = np.full(len(some), np.inf)
    for _ in range(colours - 1): far = np.minimum(far, np.linalg.norm(some - C[-1], axis=1)); k = np.argsort(far)[-max(1, len(far) // 400)]; C = np.vstack([C, some[k]])      # the farthest that is not a stray pixel
    nearest = lambda X: np.concatenate([((X[i:i + 200000, None] - C) ** 2).sum(-1).argmin(1) for i in range(0, len(X), 200000)])
    for _ in range(12): k = nearest(some); C = np.array([some[k == i].mean(0) if (k == i).any() else C[i] for i in range(len(C))])
    alike = list(range(len(C)))
    for i in range(len(C)):
        for j in range(i):
            if np.linalg.norm(C[i] - C[j]) < 7: alike[i] = alike[j]; break
    k = np.array(alike)[nearest(X)]; tone = np.full(mask.shape, -1); tone[mask] = k
    vote = np.stack([uniform_filter((tone == i).astype('f4'), 5) for i in range(len(C))]); tone = np.where(mask, vote.argmax(0), -1); out = im.copy()
    for i in range(len(C)):
        m = tone == i
        if m.any(): out[m] = np.median(im[m], 0)
    return out


def read(o):
    paper = opened(o.sheet); im = np.array(paper).astype(float); names = o.views.split(','); boxes = json.load(open(o.boxes)) if o.boxes else None; at, mask = views(im, names, boxes); tall = max(b[3] - b[1] for b in at.values()); wide = max(b[2] - b[0] for b in at.values()); names = [n for n in names if n in at]; details = [n for n in names if n.startswith('detail')]; tall = max(b[3] - b[1] for n, b in at.items() if n not in details); wide = max(b[2] - b[0] for n, b in at.items() if n not in details); scale = o.height / tall if o.height else o.width / wide
    drawn = np.zeros_like(mask)
    for x0, y0, x1, y1 in at.values(): drawn[y0:y1, x0:x1] = mask[y0:y1, x0:x1]
    if not o.all:                                                              # lettering and arrows beside the figure
        part, n = label(binary_dilation(drawn, np.ones((3, 3)))); size = np.bincount(part[drawn], minlength=n + 1); small = [k for k in range(1, n + 1) if size[k] < .004 * size[1:].max()]
        if small: drawn &= ~np.isin(part, small); print(f'{len(small)} small loose marks were taken for lettering and left out; --all keeps them.')
    if o.flat:
        im = np.asarray(opened(o.flat)).astype(float)
        if im.shape[:2] != (paper.height, paper.width): sys.exit(f'{o.flat} is not as large as the sheet')
    elif o.painted: im = flattened(im, drawn, o.painted)
    L = lab(im)
    # only places where the colour stands still are trusted; the soft pixels along every edge are mixtures and would become pieces of their own
    still = drawn.copy(); still[[0, -1]] = False; still[:, [0, -1]] = False
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): still[1:-1, 1:-1] &= np.linalg.norm(L[1:-1, 1:-1] - L[1 + dy:L.shape[0] - 1 + dy, 1 + dx:L.shape[1] - 1 + dx], axis=-1) < o.soft
    C = palette(L[still], max(8, 6e-6 / scale ** 2)); d = np.stack([np.linalg.norm(L - c, axis=-1) for c in C]); tone = d.argmin(0); tone[d.min(0) > 9] = -1; tone[~still] = -1
    # lines: dark and thin. They belong to what they surround, so the areas grow over them
    thick = max(1, round(.0045 / scale / 2)); line = np.zeros_like(mask)
    for i, c in enumerate(C):
        if c[0] < 32: m = tone == i; line |= m & ~binary_opening(m, np.ones((2 * thick + 1,) * 2))
    tone[line] = -1; known = tone >= 0
    for i in range(len(C)):                                                    # the rim of soft pixels around a shape is no colour of its own
        m = tone == i; part, n = label(m); size = np.bincount(part.ravel())
        if n: tone[m & (size < max(5, 4e-6 / scale ** 2))[part]] = -1
    ids = np.zeros(mask.shape, int); areas = []
    for n, (x0, y0, x1, y1) in at.items():
        t, m = tone[y0:y1, x0:x1], drawn[y0:y1, x0:x1]; i, j = distance_transform_edt(t < 0, return_distances=False, return_indices=True); full = np.where(m, t[i, j], -1)
        for c in range(len(C)):
            part, k = label(full == c)
            for q, sl in enumerate(find_objects(part)):
                a = part[sl] == q + 1; size = a.sum() * scale ** 2
                if size < (4e-5 if o.painted else 6e-6): continue
                areas.append(dict(view=n, tone=c, size=float(size), low=float((y1 - y0 - sl[0].stop) * scale), high=float((y1 - y0 - sl[0].start) * scale), left=float((sl[1].start - (x1 - x0) / 2) * scale), right=float((sl[1].stop - (x1 - x0) / 2) * scale))); ids[y0:y1, x0:x1][sl][a] = len(areas)
        blank = drawn[y0:y1, x0:x1] & (ids[y0:y1, x0:x1] == 0); i, j = distance_transform_edt(ids[y0:y1, x0:x1] == 0, return_distances=False, return_indices=True); ids[y0:y1, x0:x1][blank] = ids[y0:y1, x0:x1][i, j][blank]
    # one piece: the same colour at the same height, in another view or on the other side of the body
    up = list(range(len(areas))); root = lambda i: i if up[i] == i else root(up[i])
    for i, a in enumerate(areas):
        for j in range(i):
            b = areas[j]
            if a['view'] != b['view'] and (a['view'] in details or b['view'] in details): continue      # an enlarged view has heights of its own
            both = min(a['high'], b['high']) - max(a['low'], b['low']); less = min(a['high'] - a['low'], b['high'] - b['low'])
            twin = a['view'] != b['view'] or abs((a['left'] + a['right']) + (b['left'] + b['right'])) < .25 * (a['right'] - a['left'] + b['right'] - b['left']) + .012
            if a['tone'] == b['tone'] and both > .55 * less and (twin or both > .8 * less) and max(a['size'], b['size']) < 400 * min(a['size'], b['size']): up[root(i)] = root(j)
    group = {}
    for i in range(len(areas)): group.setdefault(root(i), []).append(i)
    order = sorted(group.values(), key=lambda g: -max(areas[i]['high'] for i in g)); whole = sum(a['size'] for a in areas); pieces, number = [], np.zeros(len(areas) + 1, int)
    for k, g in enumerate(order, 1):
        for i in g: number[i + 1] = k
        q = [areas[i] for i in g]; m = np.isin(ids, [i + 1 for i in g]) & known & (tone == q[0]['tone']); rgb = np.median(im[m if m.any() else np.isin(ids, [i + 1 for i in g])], 0)
        pieces.append(dict(piece=f'p{k}', colour='#%02X%02X%02X' % tuple(int(round(v)) for v in rgb), views=sorted({a['view'] for a in q}, key=names.index), areas=len(q), share=round(sum(a['size'] for a in q) / whole, 4), low=round(min(a['low'] for a in q), 3), high=round(max(a['high'] for a in q), 3)))
    N = number[ids]; gap = (N == 0) & mask; i = distance_transform_edt(N == 0, return_distances=False, return_indices=True); N[gap] = N[tuple(i[:, gap])]; near = {p['piece']: set() for p in pieces}
    for a, b in ((N[:, :-3], N[:, 3:]), (N[:-3], N[3:])):
        for x, y in np.unique(np.stack([a.ravel(), b.ravel()], 1)[(a != b).ravel() & (a > 0).ravel() & (b > 0).ravel()], axis=0): near[f'p{x}'].add(f'p{y}'); near[f'p{y}'].add(f'p{x}')
    for p in pieces: p['touches'] = sorted(near[p['piece']], key=lambda s: int(s[1:]))
    os.makedirs(o.out, exist_ok=True); np.savez_compressed(os.path.join(o.out, 'regions.npz'), pieces=N.astype('u2'), line=line); json.dump(dict(sheet=os.path.basename(o.sheet), metres_per_pixel=scale, views=at, pieces=pieces), open(os.path.join(o.out, 'regions.json'), 'w'), indent=1); paper.save(os.path.join(o.out, 'sheet.png')); im = np.asarray(paper).astype(float)
    numbered(im, N, pieces, at, os.path.join(o.out, 'pieces.png'))
    for p in pieces: print(f"{p['piece']:>4} {p['colour']} {p['share'] * 100:5.1f} %  {p['low']:.2f} to {p['high']:.2f} m  {','.join(p['views'])}  next to {' '.join(p['touches'])}")
    small = sum(a['size'] for i, a in enumerate(areas) if number[i + 1] == 0); print(f'{len(pieces)} pieces in {len(at)} views, {scale * 1000:.2f} mm per pixel. Look at {os.path.join(o.out, "pieces.png")} and write map.json.'); return 0


def font(size):
    for p in ('/usr/share/fonts/truetype/fonts-japanese-gothic.ttf', '/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'C:/Windows/Fonts/meiryo.ttc'):
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default(size)


def spots(N, k, at):
    """In every view the place of a piece that is furthest from its border, for its number."""
    for n, (x0, y0, x1, y1) in at.items():
        m = N[y0:y1, x0:x1] == k
        if m.sum() > 12: d = distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1]; y, x = np.unravel_index(d.argmax(), d.shape); yield n, x0 + x, y0 + y, d.max()


def numbered(im, N, pieces, at, path):
    pale = Image.fromarray((im * .45 + 255 * .55).astype('u1')); d = ImageDraw.Draw(pale); f = font(max(13, im.shape[0] // 80)); e = np.zeros(N.shape, bool); e[:, 1:] |= N[:, 1:] != N[:, :-1]; e[1:] |= N[1:] != N[:-1]; a = np.array(pale); a[binary_dilation(e)] = (60, 60, 70); pale = Image.fromarray(a); d = ImageDraw.Draw(pale)
    for p in pieces:
        for _, x, y, r in spots(N, int(p['piece'][1:]), at): d.text((x, y), p['piece'][1:], font=f, fill=(200, 20, 40), anchor='mm', stroke_width=3, stroke_fill='white')
    pale.save(path)


# ---- the map -----------------------------------------------------------------------------------------------------------------------------
def load(path):
    job = os.path.dirname(os.path.abspath(path)); 
    try: m = json.load(open(path, encoding='utf-8'))
    except FileNotFoundError: sys.exit(f'There is no {path}. Write it next to regions.json.')
    except json.JSONDecodeError as e: sys.exit(f'{path} is no valid JSON: {e}')
    if not os.path.exists(os.path.join(job, 'regions.json')): sys.exit(f'{job} has no regions.json. Run regions.py read with --out {job} first.')
    r = json.load(open(os.path.join(job, 'regions.json'))); return job, m, r


def laid(job, m, r):
    """The numbered drawing with every pixel given to an entry (1, 2, ...; 0 is nobody's). Areas drawn by hand lie on top of the pieces found by colour."""
    N = np.load(os.path.join(job, 'regions.npz'))['pieces']; give = np.zeros(len(r['pieces']) + 1, int); skip = [int(p[1:]) for p in m.get('ignore', []) if re.fullmatch(r'p\d+', p)]
    for i, e in enumerate(m['entries'], 1):
        for p in e.get('pieces', []):
            if re.fullmatch(r'p\d+', p) and int(p[1:]) < len(give): give[int(p[1:])] = i
    out = give[N].astype('i4')
    for i, e in enumerate(m['entries'], 1):
        for a in e.get('areas', []):
            on = Image.new('L', N.shape[::-1]); d = ImageDraw.Draw(on)
            if 'polygon' in a: d.polygon([tuple(q) for q in a['polygon']], fill=1)
            elif 'line' in a: d.line([tuple(q) for q in a['line']], fill=1, width=int(a.get('width', 4)))
            elif 'box' in a: d.rectangle(tuple(a['box']), fill=1)
            elif 'circle' in a: x, y, k = a['circle']; d.ellipse((x - k, y - k, x + k, y + k), fill=1)
            on = np.array(on) > 0
            if 'within' in a: on &= np.isin(N, [int(p[1:]) for p in a['within']])
            out[on & ~np.isin(N, skip)] = i
    return np.where(N > 0, out, 0)


def heading(text):
    return re.sub(r'[^\w\- ]', '', text.strip().lower()).replace(' ', '-')


def place(target):
    """'skill' or 'skill/references/file.md#heading' -> what is wrong with it, or nothing."""
    path, _, anchor = target.partition('#'); skill, _, rest = path.partition('/'); folder = os.path.join(ROOT, skill)
    if not os.path.exists(os.path.join(folder, 'SKILL.md')): return f'there is no skill "{skill}"'
    f = os.path.join(folder, rest) if rest else os.path.join(folder, 'SKILL.md')
    if os.path.relpath(f, folder).startswith('..') or not os.path.exists(f): return f'"{skill}" has no {rest}'
    if anchor and anchor not in [heading(h[1]) for h in re.finditer(r'^#+ (.+)$', open(f, encoding='utf-8').read(), re.M)]: return f'{path} has no heading "{anchor}"'


FIELDS = ('name', 'say', 'pieces', 'areas', 'material', 'why', 'sure', 'ask', 'form', 'also', 'surface', 'model', 'unseen', 'colours')


def shape(a, r):
    """What is wrong with an area, or nothing."""
    k = next((k for k in ('polygon', 'line', 'box', 'circle') if k in a), None)
    if not k: return 'an area needs a polygon, line, box or circle, in pixels of sheet.png'
    v = a[k]; flat = [q for p in v for q in (p if isinstance(p, list) else [p])] if isinstance(v, list) else []
    if not all(isinstance(q, (int, float)) for q in flat) or dict(box=len(flat) != 4, circle=len(flat) != 3, polygon=len(v) < 3 or any(not isinstance(p, list) or len(p) != 2 for p in v), line=len(v) < 2 or any(not isinstance(p, list) or len(p) != 2 for p in v))[k]: return f'this {k} is not complete: ' + dict(polygon='[[x, y], ...] with three places at least', line='[[x, y], ...] with two places at least', box='[x0, y0, x1, y1]', circle='[x, y, radius]')[k]
    spot = [(v[0], v[1])] if k == 'circle' else [((v[0] + v[2]) / 2, (v[1] + v[3]) / 2)] if k == 'box' else v
    if not any(x0 - 2 <= x <= x1 + 2 and y0 - 2 <= y <= y1 + 2 for x, y in spot for x0, y0, x1, y1 in r['views'].values()): return f'the {k} at {[round(q) for q in spot[0]]} lies in no view'


def check(path, quiet=False):
    """Errors, what a person should be asked, and what was noticed."""
    job, m, r = load(path); top = [f'there is no field "{k}" at the top' for k in m if k not in ('language', 'height', 'steps', 'entries', 'ignore')]; have = {p['piece']: p for p in r['pieces']}; said, errors, ask, notes = {}, [], [], []; names, half = {}, []; said.update({p: 'ignore' for p in m.get('ignore', [])}); errors += top; errors += [f'ignore: the drawing has no piece {p}' for p in said if p not in have]
    for e in m.get('entries', []):
        n = e.get('name', '?'); lost = [k for k in ('name', 'material', 'why', 'sure', 'form') if k not in e] + ([] if e.get('pieces') or e.get('areas') or e.get('model') and e.get('unseen') else ['pieces or areas'])
        if lost: errors.append(f'{n}: {", ".join(lost)} missing'); continue
        if n in names: errors.append(f'{n}: two entries of this name')
        names[n] = e
        if e['material'] not in MATERIALS: errors.append(f'{n}: no material "{e["material"]}", there are {", ".join(MATERIALS)}')
        errors += [f'{n}: there is no field "{k}"' for k in e if k not in FIELDS]; extra = e.get('surface', {}); kind = extra.get('kind') or (MATERIALS[e['material']][0] if e['material'] in MATERIALS else 'none')
        if kind in KINDS: takes = [k for k in inspect.signature(KINDS[kind]).parameters if k not in ('q', 'P', 'px')]; errors += [f'{n}: the surface {kind} has no "{k}", it has {", ".join(takes)}' for k in extra if k not in ('kind', 'along') and k not in takes]
        if extra.get('along', 'down') not in ('down', 'long', 'across'): errors.append(f'{n}: along is down, long or across')
        if 'kind' in e.get('surface', {}) and e['surface']['kind'] not in KINDS: errors.append(f'{n}: no surface "{e["surface"]["kind"]}"')
        if sum(2 if ord(c) > 255 else 1 for c in str(e['why'])) < 12: errors.append(f'{n}: the reason is too short to be one')
        if not 0 <= e['sure'] <= 1: errors.append(f'{n}: sure is from 0 to 1')
        elif e['sure'] < SURE: ask.append(f'{n}: {e.get("ask") or "what is it made of? Taken as " + e["material"] + " because: " + str(e["why"])}')
        for t in [e['form'], *e.get('also', [])]:
            w = place(t)
            if w: errors.append(f'{n}: {w}')
        for p in e.get('pieces', []):
            if p not in have: errors.append(f'{n}: the drawing has no piece {p}')
            elif p in said: errors.append(f'{p} is in "{said[p]}" and in "{n}"')
            else: said[p] = n
        for a in e.get('areas', []):
            w = shape(a, r)
            if w: errors.append(f'{n}: {w}')
        seen = {v for p in e.get('pieces', []) if p in have for v in have[p]['views']} | {v for a in e.get('areas', []) for v, (x0, y0, x1, y1) in r['views'].items() for x, y in [(a.get('polygon') or a.get('line') or [a['box'][:2] if 'box' in a else a.get('circle', [-1, -1])[:2]])[0]] if x0 <= x < x1 and y0 <= y < y1}; away = [v for v in r['views'] if v not in seen and not v.startswith('detail')]
        if away and 'unseen' not in e: half.append(f'{n} ({", ".join(away)})')
        if away and 'unseen' not in e: ask.append(f'{n}: nothing is drawn of it in {", ".join(away)}') if e['sure'] < .75 else None
        L = lab([[int(have[p]['colour'][i:i + 2], 16) for i in (1, 3, 5)] for p in e.get('pieces', []) if p in have] or [[0, 0, 0]])
        if len(L) > 1 and np.ptp(L[:, 1:], axis=0).max() > 45 and 'colours' not in e: notes.append(f'{n}: its pieces differ much in colour')
    open_ = [p for p in r['pieces'] if p['piece'] not in said]
    for p in open_: errors.append(f'{p["piece"]} ({p["colour"]}, {p["share"] * 100:.1f} % of the drawing, {"/".join(p["views"])}) has no entry')
    if half: notes.append(f'{len(half)} entries are not drawn in every view and have no "unseen". Hidden, or is a piece missing from the entry? ' + ', '.join(half))
    if not errors:                                                             # areas lie on top of pieces, later ones on earlier ones
        N = laid(job, m, r); raw = np.load(os.path.join(job, 'regions.npz'))['pieces']
        for i, e in enumerate(m['entries'], 1):
            own = np.isin(raw, [int(p[1:]) for p in e.get('pieces', [])]); kept = int((N == i).sum()); over = np.bincount(N[own & (N != i)], minlength=len(m['entries']) + 1)[1:] if own.any() else []; by = ', '.join(m['entries'][k]['name'] for k in np.argsort(-np.asarray(over))[:2] if over[k]) if len(over) else 'something outside the drawn parts or an area further down'
            if (e.get('pieces') or e.get('areas')) and kept < 4: errors.append(f'{e["name"]}: nothing of it is left to see, {by} covers it. What lies on top comes later in the list')
            elif own.any() and (N == i)[own].sum() < .4 * own.sum(): notes.append(f'{e["name"]}: more than half of it is covered by {by}. Meant?')
    by = {}
    for p, n in said.items():
        if n in names: by.setdefault(have[p]['colour'], {}).setdefault(names[n]['material'], []).append(n)
    for c, q in by.items():
        if len(q) > 1:
            each = ' and '.join(k + ' (' + ', '.join(sorted(set(v))) + ')' for k, v in q.items()); notes.append(f'{c} stands for {each}: the same colour twice, different materials on purpose?')
    if not quiet:
        for w, x in (('ERROR', errors), ('ask', ask), ('note', notes)):
            for t in x: print(w, t)
        print(f'{len(names)} entries for {len(said)} of {len(have)} pieces, {len({e.get("material") for e in names.values()})} materials, {len(ask)} to ask about.')
    return errors, ask, notes


SKILLS = ['E4572E', '2E86AB', '76B041', 'F2A541', '8E5EA2', '17BEBB', 'C44569', '5C6BC0', '8D6E63', '9CCC65', '26A69A', 'FF8A65']


def washed(job, N, tint):
    """The drawing with a colour laid over every entry; its lines stay."""
    im = np.asarray(Image.open(os.path.join(job, 'sheet.png')).convert('RGB')).astype(float); line = np.load(os.path.join(job, 'regions.npz'))['line']; grey = im.mean(-1, keepdims=True); a = np.where((N > 0)[..., None], np.vstack([[255.] * 3, tint])[N] * (.50 + .50 * grey / 255) * .60 + im * .40, im * .3 + 255 * .7); a[line & (grey[..., 0] < 60)] *= .5; return Image.fromarray(a.clip(0, 255).astype('u1'))


def overlay(job, m, r, N, paint, legend, path, title):
    """The washed drawing with the numbers of the parts on it and the legend below, in letters that can be read on a phone."""
    pic = washed(job, N, np.array([paint(e) for e in m['entries']])); H, W = N.shape; f = font(max(13, W // 105)); d = ImageDraw.Draw(pic); taken = []
    for i in range(1, len(m['entries']) + 1):
        for _, x, y, _ in spots(N, i, r['views']):
            w, h = f.getlength(str(i)) / 2 + 4, f.size * .5 + 3; free = lambda a, b: all(abs(a - p) > w + u or abs(b - q) > h + v for p, q, u, v in taken); a, b = next(((x + k * w * .7 * np.cos(t), y + k * h * .7 * np.sin(t)) for k in range(14) for t in np.arange(0, 6.28, .52) if free(x + k * w * .7 * np.cos(t), y + k * h * .7 * np.sin(t))), (x, y)); taken.append((a, b, w, h))
            if np.hypot(a - x, b - y) > w: d.line([(a, b), (x, y)], fill=(25, 20, 35), width=2); d.ellipse((x - 3, y - 3, x + 3, y + 3), fill=(25, 20, 35))
            d.text((a, b), str(i), font=f, fill='white', anchor='mm', stroke_width=3, stroke_fill=(25, 20, 35))
    columns = 3 if W > H else 2; wide = W / columns; big, small = font(int(wide / 24)), font(int(wide / 31)); rows = [[] for _ in range(columns)]; long = [0] * columns
    for colour, head, lines in legend: c = int(np.argmin(long)); rows[c].append((colour, head, lines)); long[c] += big.size * 1.5 + small.size * 1.35 * len(lines) + big.size * .4
    out = Image.new('RGB', (W, int(H + max(long) + big.size * 3)), 'white'); out.paste(pic, (0, 0)); d = ImageDraw.Draw(out); d.text((big.size, H + big.size * .5), title, font=big, fill=(30, 30, 40))
    for c, q in enumerate(rows):
        y = H + big.size * 2.2; x = c * wide + big.size
        for colour, head, lines in q:
            d.rectangle((x, y, x + big.size, y + big.size), fill=tuple(int(v) for v in colour), outline=(40, 40, 50)); d.text((x + big.size * 1.4, y), head, font=big, fill=(20, 20, 30)); y += big.size * 1.5
            for t in lines: d.text((x + big.size * 1.4, y), t, font=small, fill=(70, 70, 85)); y += small.size * 1.35
            y += big.size * .4
    out.save(path); print(path)


def callouts(job, m, r, N, words):
    """Every entry written onto the drawing with a line to its place: callouts.png once each, large and small, and again in every enlarged view the
    sheet has; details.png with pieces of the drawing enlarged for what is small or crowded. words(i, entry) -> (name, second line)."""
    pic = washed(job, N, np.array([rgb_of(MATERIALS[e['material']][3]) for e in m['entries']])); H, W = N.shape; best, every = {}, {}
    for i in range(1, len(m['entries']) + 1):
        for v, x, y, k in spots(N, i, r['views']): every.setdefault(i, []).append((v, x, y, k))
        q = [t for t in every.get(i, []) if not t[0].startswith('detail')] or every.get(i, [])
        for t in q:
            if t[3] > best.get(i, (0,) * 4)[3] * (1.25 if i in best else 1): best[i] = t
    small = H * .0115; fs = max(15, H // 66); f, g = font(fs), font(int(fs * .78)); wide = lambda i: max(f.getlength(words(i, m['entries'][i - 1])[0]), g.getlength(words(i, m['entries'][i - 1])[1])) + fs * 1.6
    def page(crop, zoom, who, side):
        """One picture with its labels left and right, lines that do not cross."""
        x0, y0, x1, y1 = crop; p = pic.crop(crop).resize((int((x1 - x0) * zoom), int((y1 - y0) * zoom)), Image.LANCZOS if zoom < 1.01 else Image.BICUBIC); step = fs * 2.35; left = sorted((i for i in who if (best_in[i][0] - x0) / (x1 - x0) < .5), key=lambda i: best_in[i][1]); right = sorted((i for i in who if i not in left), key=lambda i: best_in[i][1])
        most = max(3, int(p.height // step)) if zoom > 1.01 else len(who)
        for a, b in ((left, right), (right, left)):
            while len(a) > len(b) + 2 and len(a) > 3: k = (max if a is left else min)(a, key=lambda i: best_in[i][0]); a.remove(k); b.append(k); b.sort(key=lambda i: best_in[i][1])
        need = max(p.height, int(step * (max(len(left), len(right)) + .6))); wl = int(max([wide(i) for i in left] or [0]) + fs); wr = int(max([wide(i) for i in right] or [0]) + fs); gap = int(fs * 2.2); out = Image.new('RGB', (wl + gap + p.width + gap + wr, need), 'white'); oy = (need - p.height) // 2; ox = wl + gap; out.paste(p, (ox, oy)); d = ImageDraw.Draw(out); d.rectangle((ox, oy, ox + p.width - 1, oy + p.height - 1), outline=(190, 195, 205))
        for q, isleft in ((left, True), (right, False)):
            ys = np.array([oy + (best_in[i][1] - y0) * zoom for i in q], float)
            if len(q): z = ys - step / 2; z[0] = max(z[0], 2)
            for k in range(1, len(q)): z[k] = max(z[k], z[k - 1] + step)
            if len(q) and z[-1] > need - step: z[-1] = need - step
            for k in range(len(q) - 2, -1, -1): z[k] = min(z[k], z[k + 1] - step)
            for i, t in zip(q, z if len(q) else []):
                name, more = words(i, m['entries'][i - 1]); c = tuple(int(v) for v in rgb_of(MATERIALS[m['entries'][i - 1]['material']][3])); w = wide(i); lx = wl - w if isleft else ox + p.width + gap; ax, ay = ox + (best_in[i][0] - x0) * zoom, oy + (best_in[i][1] - y0) * zoom; ex = lx + w if isleft else lx; my = t + step * .44
                d.line([(ax, ay), (ox - gap * .35 if isleft else ox + p.width + gap * .35, my), (ex, my)], fill='white', width=5); d.line([(ax, ay), (ox - gap * .35 if isleft else ox + p.width + gap * .35, my), (ex, my)], fill=(40, 40, 55), width=2); d.ellipse((ax - 5, ay - 5, ax + 5, ay + 5), fill=c, outline='white', width=2)
                d.rounded_rectangle((lx, t, lx + w, t + step * .90), 5, fill=(250, 251, 253), outline=(150, 155, 170)); d.rectangle((lx + 3, t + 4, lx + fs * .55, t + step * .90 - 4), fill=c); d.text((lx + fs * .9, t + fs * .10), name, font=f, fill=(20, 20, 30)); d.text((lx + fs * .9, t + fs * 1.20), more, font=g, fill=(95, 95, 115))
        return out
    best_in = {i: (b[1], b[2]) for i, b in best.items()}; large = [i for i, b in best.items() if b[3] >= small]; tiny = [i for i, b in best.items() if b[3] < small]; lost = [e['name'] for i, e in enumerate(m['entries'], 1) if i not in best and (e.get('pieces') or e.get('areas'))]; rows = []; home, load_of = {}, {v: 0 for v in r['views']}
    for i in sorted(best, key=lambda i: -best[i][3]):                          # a part that shows as well in two views goes to the one with fewer labels
        t = min((t for t in every[i] if t[3] >= .6 * best[i][3] and t[0].startswith('detail') == best[i][0].startswith('detail')), key=lambda t: load_of[t[0]]); home[i] = t; load_of[t[0]] += 1
    for v, (x0, y0, x1, y1) in r['views'].items():
        mine = {i: t for i in every for t in every[i] if t[0] == v and (v.startswith('detail') or home[i] == t)}; best_in = {i: (t[1], t[2]) for i, t in mine.items()}; who = list(mine); k = int(H * .012); rows.append(page((max(0, x0 - k), max(0, y0 - k), min(W, x1 + k), min(H, y1 + k)), 1., who, v))
    out = Image.new('RGB', (sum(p.width for p in rows) + fs * (len(rows) + 1), max(p.height for p in rows) + 2 * fs), 'white'); x = fs
    for p in rows: out.paste(p, (x, (out.height - p.height) // 2)); x += p.width + fs
    out.save(os.path.join(job, 'callouts.png')); print(os.path.join(job, 'callouts.png'))
    best_in = {i: (b[1], b[2]) for i, b in best.items()}
    # enlarged places: start where most small things lie together
    left, crops = set(tiny), []; size = H * .115
    while left:
        def near(i): return [j for j in left if best[j][0] == best[i][0] and max(abs(best[j][1] - best[i][1]), abs(best[j][2] - best[i][2])) < size * .8]
        i = max(left, key=lambda i: (len(near(i)), -best[i][2])); q = near(i); b = np.array([best[j][1:3] for j in q]); c = (b.min(0) + b.max(0)) / 2; h = max(size * .5, np.ptp(b, axis=0).max() / 2 + size * .16); cx, cy = np.clip(c, h, [W - h, H - h]); crop = tuple(int(v) for v in (cx - h, cy - h, cx + h, cy + h)); inside = q + [j for j in large if best[j][0] == best[i][0] and crop[0] + 4 < best[j][1] < crop[2] - 4 and crop[1] + 4 < best[j][2] < crop[3] - 4]
        crops.append(page(crop, H * .30 / (2 * h), inside, '')); left -= set(q)
    if crops:
        columns = min(3, max(1, round(len(crops) ** .5 * .9))); ws = [max(p.width for p in crops[c::columns]) for c in range(min(columns, len(crops)))]; hs = [max(p.height for p in crops[k:k + columns]) for k in range(0, len(crops), columns)]; out = Image.new('RGB', (sum(ws) + fs * 2 * (len(ws) + 1), sum(hs) + fs * 2 * (len(hs) + 1)), 'white')
        for n, p in enumerate(crops): c, k = n % columns, n // columns; out.paste(p, (fs * 2 + sum(ws[:c]) + fs * 2 * c + (ws[c] - p.width) // 2, fs * 2 + sum(hs[:k]) + fs * 2 * k))
        out.save(os.path.join(job, 'details.png')); print(os.path.join(job, 'details.png'))
    if lost: print('note: nothing to be seen of ' + ', '.join(lost))


def phone(job, m, r, N, words):
    """The same for a narrow screen: page_01.png, page_02.png ... with one place of the drawing each, enlarged, and at most eight parts beside it in letters that stay readable when 1240 pixels become 390."""
    for f in os.listdir(job):
        if re.fullmatch(r'page_\d+\.png', f): os.remove(os.path.join(job, f))
    pic = washed(job, N, np.array([rgb_of(MATERIALS[e['material']][3]) for e in m['entries']])); H, W = N.shape; big, small = font(31), font(25); wide, left = 1240, 720; every = {}
    for i in range(1, len(m['entries']) + 1):
        for t in spots(N, i, r['views']): every.setdefault(i, []).append(t)
    load_of, home, pages = {v: 0 for v in r['views']}, {}, []
    for i in sorted(every, key=lambda i: -max(t[3] for t in every[i])):
        most = max(t[3] for t in every[i]); t = min((t for t in every[i] if t[3] >= .7 * most), key=lambda t: load_of[t[0]]); home[i] = t; load_of[t[0]] += 1
    for v, (x0, y0, x1, y1) in r['views'].items():
        q = sorted((i for i in every if home[i][0] == v), key=lambda i: home[i][2]); tall = y1 - y0
        while q:
            k = 1
            while k < min(8, len(q)) and home[q[k]][2] - home[q[0]][2] < .34 * tall: k += 1
            if len(q) - k == 1 and k == 8: k = 7
            pages.append((v, q[:k])); q = q[k:]
    for n, (v, q) in enumerate(pages, 1):
        x0, y0, x1, y1 = r['views'][v]; at = np.array([home[i][1:3] for i in q], float); lo, hi = at.min(0), at.max(0); pad = max(.05 * (y1 - y0), 16); w, h = (hi - lo) + 2 * pad; w = max(w, h * .62); h = max(h, w * .8); c = (lo + hi) / 2; a, b = np.clip(c - [w / 2, h / 2], 0, [max(0, W - w), max(0, H - h)]); crop = [int(v) for v in (a, b, min(W, a + w), min(H, b + h))]; zoom = left / (crop[2] - crop[0]); p = pic.crop(crop); p = p.resize((left, int(p.height * zoom)), Image.LANCZOS)
        rows = []
        for i in q:
            name, more = words(i, m['entries'][i - 1]); lines = ['']
            for ch in more:
                if small.getlength(lines[-1] + ch) > wide - left - 120: lines.append('')
                lines[-1] += ch
            rows.append((i, name, lines[:3], 52 + 32 * len(lines[:3]) + 20))
        top, need = 64, sum(t[3] for t in rows); tall = max(p.height, need) + top + 16; out = Image.new('RGB', (wide, tall), 'white'); oy = top + (tall - top - 16 - p.height) // 2; out.paste(p, (0, oy)); d = ImageDraw.Draw(out); d.text((16, 14), f'{dict(front="正面", side="横", back="後ろ").get(v, v) if m.get("language") == "ja" else v}   {n} / {len(pages)}', font=big, fill=(40, 40, 55)); free = (tall - top - 16 - need) / len(rows); y = top
        ys = []
        for t in rows: ys.append(y + free / 2); y += t[3] + free
        for (i, name, lines, tall_), y in zip(rows, ys):
            tint = tuple(int(c) for c in rgb_of(MATERIALS[m['entries'][i - 1]['material']][3])); px, py = (home[i][1] - crop[0]) * zoom, oy + (home[i][2] - crop[1]) * zoom; path = [(px, py), (left + 14, y + 30), (left + 44, y + 30)]; d.line(path, fill='white', width=8); d.line(path, fill=(40, 40, 55), width=3); d.ellipse((px - 9, py - 9, px + 9, py + 9), fill=tint, outline='white', width=3)
            d.rounded_rectangle((left + 44, y, wide - 10, y + tall_ - 14), 8, fill=(248, 249, 252), outline=(150, 155, 170), width=2); d.rectangle((left + 50, y + 6, left + 62, y + tall_ - 20), fill=tint); d.text((left + 76, y + 8), f'{name}', font=big, fill=(20, 20, 30))
            for k, t in enumerate(lines): d.text((left + 76, y + 50 + 32 * k), t, font=small, fill=(85, 85, 105))
        out.save(os.path.join(job, f'page_{n:02d}.png'))
    print(f'{len(pages)} pages for a phone: {os.path.join(job, "page_01.png")} and on')


def rgb_of(h):
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)


def draw(path):
    job, m, r = load(path); N = laid(job, m, r); ja = m.get('language') == 'ja'; say = lambda e: e.get('say', e['name']); made = lambda e: MATERIALS[e['material']][2] if ja else e['material']; kind = lambda e: e.get('surface', {}).get('kind') or MATERIALS[e['material']][0]; by, skills = {}, {}
    short = lambda t: m.get('steps', {}).get(t) or t.split('/')[0].split('#')[0] + (' › ' + (t.partition('#')[2] or os.path.splitext(os.path.basename(t))[0]).replace('-', ' ') if '/' in t or '#' in t else '')
    for i, e in enumerate(m['entries'], 1): by.setdefault(e['material'], []).append((i, e)); skills.setdefault(e['form'], []).append((i, e))
    def fold(q, most=40):
        out = ['']
        for t in q: out = out[:-1] + [out[-1] + ('  ' if out[-1] else '') + t] if sum(2 if ord(c) > 255 else 1 for c in out[-1] + t) < most else out + [t]
        return [t for t in out if t]
    use = {k: rgb_of(SKILLS[i % len(SKILLS)]) for i, k in enumerate(skills)}
    overlay(job, m, r, N, lambda e: rgb_of(MATERIALS[e['material']][3]), [(rgb_of(MATERIALS[k][3]), made(q[0][1]), fold([f'{i} {say(e)} {e["sure"] * 100:.0f}%' + ('?' if e['sure'] < SURE else '') for i, e in q])) for k, q in by.items()], os.path.join(job, 'materials.png'), '材質と確信の度合い' if ja else 'Materials, and how sure')
    overlay(job, m, r, N, lambda e: use[e['form']], [(use[k], short(k), fold([f'{i} {say(e)}' for i, e in q])) for k, q in skills.items()], os.path.join(job, 'skills.png'), '形を作るスキルと手順' if ja else 'Skill and step for the form')
    words = lambda i, e: (f'{i} {say(e)}', f'{made(e)} / {short(e["form"])}'); callouts(job, m, r, N, words); phone(job, m, r, N, words)
    head = ('番号', '部品', '場所', '材質', '確信', '根拠', '形の手順', '質感の計算', '人に聞くこと') if ja else ('no.', 'part', 'pieces', 'material', 'sure', 'why', 'form', 'surface', 'to ask'); cell = lambda t: str(t).replace('|', '/').replace('\n', ' ')
    with open(os.path.join(job, 'map.md'), 'w', encoding='utf-8') as f:
        f.write('| ' + ' | '.join(head) + ' |\n|' + '---|' * len(head) + '\n')
        for i, e in enumerate(m['entries'], 1): f.write('| ' + ' | '.join(cell(t) for t in (i, say(e), ' '.join(e.get('pieces', [])) + (f' +{len(e["areas"])}' if e.get('areas') else ''), made(e), f'{e["sure"]:.2f}', e['why'], e['form'], kind(e), e.get('ask', '') if e['sure'] < SURE or 'ask' in e else '')) + ' |\n')
    print(os.path.join(job, 'map.md'))


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); b = a.add_subparsers(dest='do', required=True); q = b.add_parser('read'); q.add_argument('sheet'); g = q.add_mutually_exclusive_group(required=True); g.add_argument('--height', type=float); g.add_argument('--width', type=float); q.add_argument('--out', required=True); q.add_argument('--boxes'); q.add_argument('--views', default='front,side,back'); q.add_argument('--soft', type=float, default=4., help='how much a colour may drift from pixel to pixel within one area; higher for painted sheets')
    q.add_argument('--all', action='store_true', help='keep small loose marks beside the figure'); q.add_argument('--painted', type=int, nargs='?', const=16, metavar='COLOURS', help='for shaded and painted sheets: reduce to this many flat colours first; the pictures are still drawn over the original'); q.add_argument('--flat', metavar='PICTURE', help='the same sheet in flat colours, made elsewhere; only the split is taken from it')
    for k in ('check', 'draw'): b.add_parser(k).add_argument('map')
    o = a.parse_args()
    if o.do == 'read': return read(o)
    if o.do == 'check': return bool(check(o.map)[0])
    if check(o.map, True)[0]: sys.exit('The map has errors, run check first.')
    draw(o.map); return 0


if __name__ == '__main__':
    sys.exit(main())
