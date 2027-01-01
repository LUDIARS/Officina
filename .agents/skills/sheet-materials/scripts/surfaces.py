"""Surfaces by calculation: what cloth, leather, hair, metal, wood or skin adds to a flat colour. Needs numpy only.

Every surface is a function of places in metres, so it has a true size and no picture behind it. It returns
    height   metres, up is towards the eye; becomes the normal map
    tone     around 0; becomes light and dark of the drawn colour, never another colour
    rough    0 mirror to 1 chalk          metal   0 or 1
q: places on the unrolled piece, (across, along) in metres; the thread or strand runs along. P: places in space, for what has no direction.
px: size of a pixel in metres. A pattern needs four pixels to be seen; if it has fewer it is drawn larger, and `grown` says by how much."""
import numpy as np


def noise(P, size, seed=0):
    """Soft random numbers from -1 to 1 in space, the same for the same place."""
    p = np.asarray(P, float) / size + 1000.; i = np.floor(p).astype(np.int64); f = p - i; f = f * f * f * (f * (f * 6 - 15) + 10); out = 0.
    for c in range(1 << p.shape[1]):
        k = [(c >> d) & 1 for d in range(p.shape[1])]; h = np.full(len(p), 2166136261 + seed * 7919, np.uint64)
        for d, on in enumerate(k):
            h = (h ^ (i[:, d] + on).astype(np.uint64)) * np.uint64(0x9E3779B97F4A7C15); h = (h ^ (h >> np.uint64(30))) * np.uint64(0xBF58476D1CE4E5B9); h = h ^ (h >> np.uint64(27))
        w = np.prod([f[:, d] if on else 1 - f[:, d] for d, on in enumerate(k)], 0); out = out + w * ((h >> np.uint64(11)) % np.uint64(65536)).astype(float) / 32767.5 - w
    return out


def turned(P, k):
    """Places turned a little in every layer, or the lattice behind the noise shows as small squares."""
    P = np.asarray(P, float); a = .7 + 1.9 * k; c, s = np.cos(a), np.sin(a); R = np.eye(P.shape[1]); R[:2, :2] = [[c, -s], [s, c]]
    if P.shape[1] > 2: Q = np.eye(3); Q[1:, 1:] = [[np.cos(1.1 * a), -np.sin(1.1 * a)], [np.sin(1.1 * a), np.cos(1.1 * a)]]; R = R @ Q
    return P @ R


def layers(P, size, n=3, seed=0):
    return sum(noise(turned(P, k), size / 2 ** k, seed + k) * .5 ** k for k in range(n)) / (2 - .5 ** (n - 1))


def cells(P, size, seed=0):
    """Distance to the border between irregular cells, 0 on the border to about 1 in the middle: the grain of leather, cracks, pebbles."""
    p = np.asarray(P, float) / size + 500.; i = np.floor(p).astype(np.int64); dim = p.shape[1]; best = np.full((2, len(p)), 9.)
    for c in range(3 ** dim):
        o = np.array([(c // 3 ** d) % 3 - 1 for d in range(dim)]); j = i + o; r = np.stack([.5 + .42 * noise(j * 1. + .5, 1.0001, seed + 11 * d) * 1.6 for d in range(dim)], 1); d2 = np.linalg.norm(j + np.clip(r, .05, .95) - p, axis=1); best[1] = np.minimum(best[1], np.maximum(best[0], d2)); best[0] = np.minimum(best[0], d2)
    return np.clip((best[1] - best[0]) * 1.6, 0, 1)


def seen(size, px, least=4.):
    """(size that can be drawn, how much larger than true)."""
    g = max(1., least * px / size); return size * g, g


def weave(q, P, px, thread=.0016, depth=.00018, tone=.13, rough=.88, metal=0., twill=0):
    """Threads over and under each other. thread: distance between threads. twill: 2 or 3 makes the slanting ribs of denim and serge."""
    t, g = seen(thread * 2, px, 5.); t /= 2; w = q + .18 * t * np.stack([noise(q, t * 9, 3), noise(q, t * 9, 4)], 1); u, v = w[:, 0] / t, w[:, 1] / t; i, j = np.floor(u), np.floor(v); a, b = np.sin(np.pi * (u - i)), np.sin(np.pi * (v - j))
    up = ((i + j) % 2 < 1) if not twill else ((i + j) % (twill + 1) >= 1); h = np.where(up, a ** .6 * (.45 + .55 * b), b ** .6 * (.45 + .55 * a) * (.72 if twill else 1)); each = .5 * noise(np.stack([i * up, j * ~up], 1) + .5, 1.0001, 9)
    return dict(height=depth * g ** .5 * h, tone=tone * (h - .62) * 1.3 + tone * .35 * each + tone * .5 * layers(P, .05), rough=rough, metal=metal, grown=g)


def knit(q, P, px, stitch=.0050, depth=.0009, tone=.26, rough=.95):
    """Rows of V-shaped loops, the way a scarf or a sock looks."""
    s, g = seen(stitch, px, 8.); u, v = q[:, 0] / s, q[:, 1] / (s * .78); c = np.abs(u - np.floor(u) - .5) * 2; k = v + .85 * c; k = k - np.floor(k); across = np.clip(1 - np.abs(c - .52) / .50, 0, 1) ** .6; h = across * np.sin(np.pi * k) ** .7
    hairs = noise(np.stack([q[:, 0], q[:, 1]], 1), max(.0009, 2.2 * px), 5); return dict(height=depth * h, tone=tone * (h - .5) + tone * .25 * hairs, rough=rough, metal=0., grown=g)


def felt(q, P, px, fibre=.0022, depth=.00016, tone=.11, rough=.96):
    """Fulled wool: no threads to be seen, short hairs in all directions, a little cloudy."""
    f, g = seen(fibre, px, 2.6); a = noise(np.stack([q @ [.94, .34] / 3.2, q @ [-.34, .94]], 1), f, 1); b = noise(np.stack([q @ [.80, -.60] / 3.2, q @ [.60, .80]], 1), f, 2); h = .5 * np.maximum(a, b) + .5 * layers(P, .012, 3)
    return dict(height=depth * h * 2, tone=tone * (1.1 * np.maximum(a, b) + .9 * layers(P, .030)) - tone * .22, rough=rough, metal=0., grown=g)


def fur(q, P, px, hair=.0030, depth=.0011, tone=.22, rough=.97):
    """Short pile, fleece: curly tufts."""
    f, g = seen(hair, px, 3.); w = P + .9 * f * np.stack([noise(P, f * 2.2, s) for s in (1, 2, 3)], 1); h = .6 * layers(w, f * 2.2, 2, 4) + .4 * np.abs(noise(w, f, 6)); return dict(height=depth * h, tone=tone * h, rough=rough, metal=0., grown=g)


def satin(q, P, px, thread=.0007, depth=.00003, tone=.08, rough=.42):
    """Smooth cloth with a sheen: threads only as the finest stripes along the piece, long soft clouds of light."""
    t, g = seen(thread, px, 3.); s = noise(np.stack([q[:, 0], q[:, 1] / 26], 1), t, 1); return dict(height=depth * s, tone=tone * .55 * s + tone * .6 * noise(np.stack([q[:, 0], q[:, 1] / 6], 1), .016, 2), rough=rough, metal=0., grown=g)


def leather(q, P, px, grain=.0024, depth=.00022, tone=.20, rough=.52, worn=.5):
    """Grain of irregular pebbles with fine valleys, and lighter places where hands and weather have been."""
    s, g = seen(grain, px, 4.5); c = cells(P, s); h = np.clip(c * 2.2, 0, 1) ** .6; old = layers(P, .035, 3, 7); return dict(height=depth * h + .00025 * old, tone=tone * (h - .72) * 1.2 + tone * worn * old, rough=rough + .10 * (1 - h) - .10 * worn * old, metal=0., grown=g)


def polished(q, P, px, tone=.05, rough=.22):
    """Patent leather, lacquer, enamel: no grain, slow unevenness."""
    c = layers(P, .03, 2); return dict(height=.00008 * c, tone=tone * c, rough=rough, metal=0., grown=1.)


def metal(q, P, px, scratch=.0006, depth=.00002, tone=.10, rough=.30):
    """Brushed and used: fine lines along the piece, small knocks, darker in the low places."""
    t, g = seen(scratch, px, 2.5); s = noise(np.stack([q[:, 0], q[:, 1] / 30], 1), t, 1); k = layers(P, .006, 2, 4); return dict(height=depth * s + .00006 * k, tone=tone * (.5 * s + .8 * k), rough=rough + .10 * k, metal=1., grown=g)


def hair(q, P, px, strand=.0011, depth=.00010, tone=.20, rough=.38):
    """Single hairs in bundles of uneven width, all running along the lock, with a slow wave."""
    t, g = seen(strand, px, 2.6); x = q[:, 0] + .0012 * noise(np.stack([q[:, 0] * .5, q[:, 1]], 1), .03, 8); f = noise(np.stack([x, q[:, 1] / 60], 1), t, 1); m = noise(np.stack([x, q[:, 1] / 25], 1), t * 3.7, 2); return dict(height=depth * (f + 1.5 * m), tone=tone * (.55 * f + .65 * m), rough=rough - .08 * m, metal=0., grown=g)


def skin(q, P, px, pore=.0011, depth=.00002, tone=.022, rough=.58):
    """Nearly nothing, on purpose: a hint of unevenness, so that it does not look like plastic. Stronger looks ill."""
    s, g = seen(pore, px, 3.); return dict(height=depth * noise(P, s, 1), tone=tone * (.35 * noise(P, s, 1) + layers(P, .018, 3, 4)), rough=rough + .03 * layers(P, .01, 2), metal=0., grown=g)


def rubber(q, P, px, grain=.0018, depth=.00012, tone=.10, rough=.86):
    s, g = seen(grain, px, 2.6); n = noise(P, s, 1); return dict(height=depth * n, tone=tone * (.6 * n + .8 * layers(P, .025, 3, 3)), rough=rough, metal=0., grown=g)


def wood(q, P, px, ring=.0060, depth=.00018, tone=.28, rough=.62):
    """Years as long stretched rings along the piece, pores as short dark strokes."""
    r, g = seen(ring, px, 6.); d = q[:, 0] + .018 * layers(np.stack([q[:, 0], q[:, 1] / 7], 1), .05, 3, 2); s = d / r - np.floor(d / r); y = np.where(s < .8, s / .8, (1 - s) / .2); p = np.clip(noise(np.stack([q[:, 0], q[:, 1] / 18], 1), max(.0009, 2.5 * px), 5) - .45, 0, 1)
    return dict(height=-depth * (y * .6 + 2 * p), tone=-tone * (.75 * (y - .5) + 1.1 * p) + tone * .3 * layers(P, .08, 2, 7), rough=rough + .1 * y, metal=0., grown=g)


def stone(q, P, px, grain=.0040, depth=.0010, tone=.24, rough=.93):
    s, g = seen(grain, px, 3.); n = layers(P, s * 9, 4, 1); k = noise(P, s, 6); return dict(height=depth * (n + .3 * k), tone=tone * (.8 * n + .5 * k), rough=rough, metal=0., grown=g)


def paper(q, P, px, fibre=.0016, depth=.00005, tone=.05, rough=.9):
    f, g = seen(fibre, px, 2.6); n = noise(np.stack([q[:, 0] / 2.5, q[:, 1]], 1), f, 1); return dict(height=depth * n, tone=tone * (n + .6 * layers(P, .02, 2, 3)), rough=rough, metal=0., grown=g)


def none(q, P, px, rough=.5, metal=0.):
    """Eyes, ink lines, glow: painted or calculated elsewhere. Only its shine is given."""
    return dict(height=np.zeros(len(P)), tone=np.zeros(len(P)), rough=rough, metal=metal, grown=1.)


KINDS = dict(weave=weave, knit=knit, felt=felt, fur=fur, satin=satin, leather=leather, polished=polished, metal=metal, hair=hair, skin=skin, rubber=rubber, wood=wood, stone=stone, paper=paper, none=none)
# material: (surface, its numbers, Japanese name, colour on the map)
MATERIALS = dict(
    skin=('skin', {}, '肌', 'F2A98E'), hair=('hair', {}, '髪', 'C2543C'), wool=('felt', {}, 'ウール(厚手の布)', '2E8B8B'), cotton=('weave', {}, '綿の布', '6C8EBF'), linen=('weave', dict(thread=.0022, depth=.00026, tone=.17), '麻', 'B8A070'), denim=('weave', dict(thread=.0016, twill=2, tone=.20), 'デニム、綾織り', '3E4A86'),
    knit=('knit', {}, 'ニット', 'E0A030'), fleece=('fur', {}, 'ボア、起毛', 'D9C9A0'), silk=('satin', {}, 'サテン、絹', '9B6FD0'), leather=('leather', {}, '革', '8A4B2A'), suede=('felt', dict(fibre=.0016, depth=.00008, tone=.10), 'スエード', 'A9805A'), patent=('polished', {}, 'エナメル革', '5A3A78'), rubber=('rubber', {}, 'ゴム', '3A3A3A'),
    serge=('weave', dict(thread=.0011, twill=2, depth=.00012, tone=.13), 'サージ、綾織り', '4F6D8F'), plastic=('polished', dict(tone=.03, rough=.30), '樹脂', '4FB7A0'), lens=('none', dict(rough=.04), 'レンズ、ガラス', 'A8E0F0'),
    brass=('metal', {}, '真鍮、金', 'E8C030'), iron=('metal', dict(tone=.14, rough=.48), '鉄、鋼', '7A8894'), wood=('wood', {}, '木', 'A66A35'), stone=('stone', {}, '石', '8C8C80'), paper=('paper', {}, '紙', 'E8E4D0'), plaster=('stone', dict(grain=.0025, depth=.0003, tone=.08), '漆喰、陶', 'D8D0C4'), paint=('polished', dict(rough=.35), '塗装、樹脂', '40A060'),
    eye=('none', dict(rough=.08), '目', '30B0E0'), ink=('none', dict(rough=.9), '線、まつ毛', '202028'), glow=('none', dict(rough=.9), '光るもの', 'FFF080'))


def surface(material, q, P, px, **change):
    """The surface of a material, tone with its mean taken out, so that the drawn colour stays what it was."""
    kind, numbers = MATERIALS[material][:2]; kind = change.pop('kind', kind); out = KINDS[kind](np.asarray(q, float), np.asarray(P, float), px, **{**numbers, **change}); out['tone'] = out['tone'] - np.mean(out['tone']) if len(P) else out['tone']
    for k in ('rough', 'metal'): out[k] = np.clip(np.broadcast_to(np.asarray(out[k], float), len(P)), 0, 1)
    return out


def colour(rgb, tone):
    """Light and dark on a colour (0..1, as on screen). Dark places get richer in colour, light ones paler; never grey."""
    t = np.asarray(tone)[:, None]; rgb = np.clip(np.asarray(rgb, float), 1e-4, 1); return np.clip(np.where(t < 0, rgb ** (1 - 1.5 * np.minimum(t, 0)) * (1 + .6 * t), rgb + (1 - rgb) * t * .45 + rgb * t * .25), 0, 1)
