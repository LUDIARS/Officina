"""Slatted bench. At far the slats become one board of the same outer size."""
from lodkit.kit import Kit


def build(source, level, params):
    k, L, D, H = Kit(level), params['length'], params['depth'], .46
    if k.far:
        k.box((-L / 2, -D / 2, H - .06), (L, D, .06), 'wood')
    else:
        n, gap = params['slats'], .012
        w = (D - gap * (n - 1)) / n
        for i in range(n):
            k.box((-L / 2, -D / 2 + i * (w + gap), H - .035), (L, w, .035), 'wood', bevel=.006)
    for x in (-L / 2 + .1, L / 2 - .18):
        if k.far:
            k.box((x, -D / 2 + .05, 0), (.08, D - .1, H - .06), 'painted steel')
            continue
        k.box((x, -D / 2 + .03, H - .06), (.08, D - .06, .025), 'painted steel', bevel=.004)
        for y in (-D / 2 + .09, D / 2 - .09):
            k.tube([(x + .04, y, H - .06), (x + .04, y, .02)], .022, 16, 'painted steel', least=6)
            k.box((x, y - .04, 0), (.08, .08, .02), 'painted steel', bevel=.004)
    return k.mesh()
