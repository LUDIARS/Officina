"""Faces for character sheets: contour, eyes in layers, nose, mouth, ears; from the front and from the side."""
import numpy as np
from ink import curve, ease, even, mix, rgb

# Right half of a face from the front, in shares of the head height (top of the hair to the chin), from the middle between the eyes
FACE = [(0, -.345), (.030, -.339), (.072, -.322), (.134, -.290), (.190, -.246), (.233, -.196), (.266, -.128), (.288, -.050), (.298, .03), (.298, .16), (.22, .36), (0, .45)]
SIDE = [(-.262, .30), (-.300, .18), (-.302, .08), (-.288, .015), (-.290, -.030), (-.303, -.076), (-.3235, -.112), (-.3225, -.121), (-.303, -.134), (-.296, -.160), (-.302, -.186), (-.298, -.198, 1), (-.300, -.210), (-.298, -.226), (-.285, -.246), (-.290, -.278), (-.284, -.312), (-.256, -.338), (-.205, -.332), (-.130, -.290), (-.050, -.235), (.015, -.175), (.045, -.10), (.060, .10), (.05, .30)]


def chin_of(H, d):
    """Stretch of the lower face so that the chin lies d below the eyes."""
    return (d / H - .1) / .245


def contour(H, wide=1., chin=1.):
    p = [(x * (wide if z > -.2 else 1 + (wide - 1) * .7) * H, (z if z > -.1 else -.1 + (z + .1) * chin) * H) for x, z in FACE]; return p[::-1] + [(-x, z) for x, z in p[1:-1]]


class Eye:
    """Colours and form of an eye. w, h: width and height in metres; round: 0 calm .. 1 round; tail: rise of the outer corner."""
    def __init__(s, w, h, dark, mid, light, lash, lid, tail=.10, round=.3, iris=.70, wing=1., lashes=3): s.__dict__.update(w=w, h=h, dark=rgb(dark), mid=rgb(mid), light=rgb(light), lash=rgb(lash), lid=rgb(lid), tail=tail, round=round, iris=iris, wing=wing, lashes=lashes)

    def lids(s):
        r, t = s.round, s.tail; up = [(-.50, -.16 - t * .2), (-.43, .16 + .06 * r), (-.28, .38 + .06 * r), (-.04, .50), (.22, .43 + .03 * r), (.40, .22 + .5 * t + .05 * r), (.50, -.02 + t)]
        lo = [(.50, -.02 + t), (.45, -.24 + .5 * t), (.28, -.44), (.02, -.50), (-.24, -.46 - .02 * r), (-.42, -.33), (-.50, -.16 - t * .2)]; f = lambda p: [(x * s.w, z * s.h) for x, z in p]; return f(up), f(lo)


def eye(p, E, x, z, out, look=(0, 0)):
    """Front view. out: +1 when the outer corner points to the right of the picture."""
    up, lo = E.lids(); U, D = curve(up), curve(lo); w, h = E.w, E.h
    with p.shifted(x, z, out):
        white = np.vstack([U, D]); p.fill(white, '#fdfbfb'); rx, rz = w * E.iris / 2, h * .56; cx, cz = (-.015 * w + look[0] * w) * 1., -.030 * h + look[1] * h
        with p.inside(white):
            p.fill(np.vstack([U, D]) + [0, .0], '#e9dfe8', to='#fdfbfb', ax=(0, .42 * h, 0, -.05 * h), mul=True)
            R = p.dot(cx, cz, rx, rz, E.mid * .52)                                                                     # rim
            R2 = p.dot(cx, cz, rx * .93, rz * .945, mix(E.dark, E.mid, .15), to=E.light, ax=(cx, cz + rz * .55, cx, cz - rz * .85))
            with p.inside(R2):
                for i in range(30):                                                                                    # fibres
                    a = -np.pi / 2 + (i - 14.5) / 30 * 4.6 + p.rnd.normal(0, .03); r0, r1 = .44, p.rnd.uniform(.66, .92); q = [(cx + np.cos(a) * rx * r, cz + np.sin(a) * rz * r) for r in (r0, (r0 + r1) / 2, r1)]; p.stroke(q, .0085 * w * 1000 * .9, mix(E.light, '#ffffff', .35) if i % 2 else E.mid * .8, (.5, .5), alpha=.55)
                p.dot(cx, cz - rz * .70, rx * .62, rz * .24, mix(E.light, '#ffffff', .45), alpha=.55, soft=rx * .10)
                p.dot(cx, cz + .02 * rz, rx * .47, rz * .47, E.dark * .80, alpha=.55, soft=rx * .05); p.dot(cx, cz + .02 * rz, rx * .36, rz * .385, E.dark * .42)                       # pupil
                p.dot(cx, cz - rz * .20, rx * .20, rz * .10, E.mid, alpha=.55, soft=rx * .05)
                p.fill([(-w, h), (w, h), (w, cz + rz * .30), (cx, cz + rz * .52), (-w, cz + rz * .30)], mix(E.dark, E.mid, .1), to=E.mid, ax=(0, cz + rz * .9, 0, cz + rz * .2), alpha=.60, soft=rx * .10)
            p.fill(np.vstack([U + [0, .02 * h], (U - [0, .15 * h])[::-1]]), mix(E.lash, '#b9a7cf', .55), mul=True, alpha=.85, soft=.012 * w)                # shade of the lashes
            s = out                                                                                                    # the light comes from one side for both eyes
            p.dot(cx - s * rx * .34, cz + rz * .42, rx * .27, rz * .235, '#ffffff', turn=18 * s); p.dot(cx + s * rx * .46, cz - rz * .40, rx * .125, rz * .115, '#ffffff', alpha=.95); p.dot(cx + s * rx * .05, cz + rz * .47, rx * .07, rz * .06, '#ffffff', alpha=.9)
            q = [(cx - s * rx * .62, cz - rz * .36), (cx - s * rx * .46, cz - rz * .60), (cx - s * rx * .18, cz - rz * .74)]; p.stroke(q, .030 * w * 1000, '#ffffff', (.5, .5), alpha=.6)
        # lower edge: only the outer part, with a few lashes
        lw = 1000 * w / p.lw * p.ss * (p.px / 1000) / 1.; k = lambda f: f * 1000 * w * (p.px / 1000) ** .38
        L = D[(D[:, 0] > -.16 * w)]; p.stroke(L, k(.014), mix(E.lash, '#8a4a48', .35), (.12, .75), raw=True)
        for u, l in ((.40, .055), (.28, .050)) if E.lashes > 1 else (): i = np.argmin(abs(D[:, 0] - u * w) + 9 * (D[:, 1] > 0)); q = D[i]; p.stroke([q, q + [.030 * w, -l * .6 * w], q + [.075 * w, -l * w]], k(.016), E.lash, (.02, .9))
        p.stroke(D[D[:, 0] < -.30 * w], k(.016), E.lash, (.6, .2), raw=True, alpha=.8)
        # upper lashes: one form, thin inside, heavy outside, drawn out to a wing
        n = len(U); t = np.linspace(0, 1, n); g = normal_up(U); th = h * (.022 + .100 * ease(.0, .66, t)) + (h * sum(a * np.clip(1 - (u - t) / q, 0, 1) ** 1.6 * (t <= u) for u, a, q in ((.60, .055, .16), (.76, .085, .15), (.90, .110, .13))) if E.lashes > 1 else 0); T = U + g * th[:, None]; e = U[-1]; W = E.wing; tip = e + [.185 * w * W, (.17 + .5 * E.tail) * h]
        lash = np.vstack([U - [0, .012 * h], curve([tuple(e), (e[0] + .07 * w, e[1] + .02 * h), tuple(tip)]), curve([tuple(tip), (e[0] + .050 * w, e[1] + .155 * h), tuple(T[-5])]), T[:-5][::-1]]); p.fill(lash, E.lash, to=mix(E.lash, '#7a3a44', .30), ax=(0, 0, .55 * w, -.1 * h))
        p.stroke([tuple(U[0] + [-.02 * w, -.03 * h]), tuple(U[0]), tuple(U[6])], k(.020), E.lash, (.7, .1))
        c = curve([(-.36 * w, .50 * h), (-.18 * w, .685 * h), (.06 * w, .735 * h), (.30 * w, .64 * h), (.47 * w, .44 * h)]); p.stroke(c, k(.017), E.lid, (.45, .35), raw=True)


def normal_up(U):
    d = np.gradient(U, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-9)[:, None]; n = np.stack([-d[:, 1], d[:, 0]], 1); return n * np.where(n[:, 1:] < 0, -1, 1)


def eye_side(p, E, x, z):
    """Side view, looking to the left of the picture: the eye lies on the turning face, so it is a narrow wedge."""
    w, h = E.w * .56, E.h; U = curve([(-.42 * w, .30 * h), (-.10 * w, .47 * h), (.26 * w, .34 * h), (.56 * w, .02 * h)]); D = curve([(.56 * w, .02 * h), (.34 * w, -.30 * h), (.02 * w, -.47 * h), (-.34 * w, -.42 * h)]); B = curve([(-.34 * w, -.42 * h), (-.50 * w, -.10 * h), (-.42 * w, .30 * h)]); k = lambda f: f * 1000 * E.w * (p.px / 1000) ** .38
    with p.shifted(x, z):
        W = np.vstack([U, D, B]); p.fill(W, '#fdfbfb')
        with p.inside(W):
            rx, rz = E.w * E.iris * .235, h * .55; cx, cz = -.26 * w, -.02 * h; p.dot(cx, cz, rx, rz, E.mid * .52); R = p.dot(cx - .02 * w, cz, rx * .90, rz * .94, mix(E.dark, E.mid, .15), to=E.light, ax=(0, cz + rz * .55, 0, cz - rz * .85))
            with p.inside(R): p.dot(cx - .06 * w, cz, rx * .36, rz * .38, E.dark * .42); p.dot(cx, cz - rz * .66, rx * .6, rz * .22, mix(E.light, '#ffffff', .45), alpha=.5, soft=rx * .1); p.fill([(-w, h), (w, h), (w, cz + rz * .3), (-w, cz + rz * .3)], E.dark, alpha=.55, soft=rx * .15)
            p.fill(np.vstack([U + [0, .02 * h], (U - [0, .15 * h])[::-1]]), mix(E.lash, '#b9a7cf', .55), mul=True, alpha=.8, soft=.012 * w); p.dot(cx - rx * .15, cz + rz * .42, rx * .30, rz * .22, '#ffffff'); p.dot(cx + rx * .35, cz - rz * .42, rx * .14, rz * .11, '#ffffff')
        p.stroke(D[2:], k(.014), mix(E.lash, '#8a4a48', .35), (.1, .6), raw=True); n = len(U); t = np.linspace(0, 1, n); g = normal_up(U); th = h * (.09 + .09 * ease(.0, .7, t)); T = U + g * th[:, None]; e = U[-1]
        tip = e + [.20 * w, .02 * h]; p.fill(np.vstack([[U[0] + [-.20 * w, -.03 * h]], U - [0, .01 * h], curve([tuple(e), tuple(tip), ]), T[::-1], [U[0] + [-.10 * w, .10 * h]]]), E.lash)
        for a, l, j in ((2.5, .20, 2), (2.2, .16, 8)) if E.lashes > 1 else (): q = T[j]; p.stroke([q, q + np.array([np.cos(a), np.sin(a)]) * l * .55 * w, q + np.array([np.cos(a) * 1.05, np.sin(a) * 1.25]) * l * w], k(.045), E.lash, (0, .95))
        p.stroke([(-.38 * w, .58 * h), (.0, .72 * h), (.34 * w, .56 * h), (.54 * w, .36 * h)], k(.017), E.lid, (.3, .4))


def nose_mouth(p, H, ink, mouth, curl=.010, width=.040, low=1., lip='#eeb3aa'):
    """low: how far below the eyes nose and mouth lie (1: the contour as it is in the table)."""
    k = H * 1000 * (p.px / 1000) ** .38; y = -.112 * low * H; p.dot(0, y, .017 * H, .016 * H, '#f5bfb3', alpha=.50, soft=.008 * H); p.dot(-.002 * H, y + .010 * H, .0042 * H, .0050 * H, '#ffffff', alpha=.8, soft=.0012 * H); p.stroke([(.0005 * H, y - .010 * H), (.0030 * H, y - .0145 * H), (-.0005 * H, y - .0175 * H)], .0042 * k, ink, (.5, .4), alpha=.9)
    z = -.212 * low * H; w = width * H; q = [(-w, z + curl * H), (-w * .55, z + curl * H * .22), (0, z), (w * .55, z + curl * H * .22), (w, z + curl * H)]; p.stroke(q, .0052 * k, mouth, (.30, .30), least=.25); p.stroke([(-.014 * H, z - .021 * H), (0, z - .0225 * H), (.014 * H, z - .021 * H)], .0045 * k, lip, (.5, .5), alpha=.75)


def blush(p, x, z, a, b, c): p.dot(x, z, a * 1.05, b * .95, c, alpha=.42, soft=a * .38)


def ear(p, H, x, z, out, skin, shade, ink):
    with p.shifted(x, z, out):
        with p.form([(0, .055 * H), (.030 * H, .075 * H), (.052 * H, .050 * H), (.046 * H, -.010 * H), (.022 * H, -.062 * H), (.002 * H, -.060 * H)], skin, 1.5, ink): p.fill(curve([(.010 * H, .045 * H), (.036 * H, .048 * H), (.032 * H, -.01 * H), (.012 * H, -.035 * H)], True), shade, mul=True, soft=.003 * H); p.stroke([(.008 * H, .050 * H), (.034 * H, .055 * H), (.036 * H, .010 * H)], 1.1, ink)
