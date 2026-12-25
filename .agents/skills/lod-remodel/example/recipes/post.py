"""Round street post, plain or with a lamp on top. One definition; the level only changes how finely it is divided and what is left out."""
from lodkit.kit import Kit

MATERIALS = {'cap steel': dict(rgb=(.55, .57, .58), rough=.3, metal=1), 'stripe': dict(rgb=(.85, .75, .2))}


def build(source, level, params):
    k, r, h = Kit(level), params['radius'], params['height']
    foot = [(r * 1.45, 0), (r * 1.45, .02), (r * 1.1, .05)] if not k.far else [(r, 0)]
    top = [(r, h - .02), (r * .8, h - .004), (0, h)] if not k.far else [(r, h)]
    k.lathe([*foot, (r, .08), *top] if not k.far else [*foot, *top], 40, 'painted steel', least=6)
    if not k.far:
        for z in params.get('bands', []):
            k.lathe([(r + .001, z), (r + .004, z + .005), (r + .004, z + .055), (r + .001, z + .06)], 40, 'stripe', least=12)
    if k.near:
        for i in range(4):                                 # bolts on the foot: gone before they are a pixel wide
            a = k.move(turn=i * 1.5708 + .785) @ k.move(r * 1.28, 0, .03)      # sunk a little into the sloping foot
            k.lathe([(.007, 0), (.007, .014), (.004, .017), (0, .017)], 6, 'cap steel', at=a)
    if params.get('lamp'):
        s = .24
        k.box((-s / 2, -s / 2, h), (s, s, .30), 'lamp glass', bevel=.012)
        if not k.far:
            k.box((-s / 2 - .015, -s / 2 - .015, h + .30), (s + .03, s + .03, .025), 'painted steel', bevel=.006)
    return k.mesh()
