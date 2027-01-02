"""Faces nearer to people: smooth skin, lids with thickness, bridge of the nose, lips, brows and hair in single hairs. Places in shares of the head height, from the middle between the eyes."""
import numpy as np
from ink import curve, ease, even, mix, normal, rgb

FACE = [(0, -.326), (.030, -.3235), (.068, -.311), (.126, -.276), (.188, -.220), (.232, -.155), (.257, -.085), (.265, -.015), (.265, .06), (.256, .16), (.19, .34), (0, .43)]
MAN = [(0, -.384), (.034, -.381), (.070, -.366), (.112, -.328), (.162, -.268), (.202, -.192), (.226, -.112), (.235, -.03), (.237, .06), (.232, .16), (.18, .34), (0, .43)]


class Eye:
    def __init__(s, w, tall, rise, dark, mid, light, lash, hood=.12, lashes=1., iris=.215, line=1.): s.w, s.tall, s.rise, s.hood, s.lashes, s.iris, s.line = w, tall / w, rise, hood, lashes, iris, line; s.dark, s.mid, s.light, s.lash = map(rgb, (dark, mid, light, lash))


def eye(d, E, x, z, out, skin):
    p, h = d.p, d.h; w = E.w * h; t = E.tall; r = E.rise; skin = rgb(skin); deep = skin * rgb('#c98a7c'); M = lambda q: [(v[0] * w, (v[1] + r * (v[0] + .5)) * w, *v[2:]) for v in q]
    with p.shifted(x * h, z * h + d.z - r * .5 * w, out):
        under = curve(M([(-.500, -.060), (-.425, .020), (-.28, t * .40), (-.06, t * .58), (.16, t * .56), (.35, t * .34), (.500, .015)])); low = curve(M([(.500, .015), (.36, -t * .26), (.12, -t * .44), (-.14, -t * .42), (-.34, -t * .27), (-.430, -.085), (-.500, -.060)])); P = np.vstack([under, low[1:]]); bb = .16 * w
        p.fill(curve(M([(-.60, .0), (-.30, t * .95), (.10, t * 1.15), (.50, t * .80), (.66, .12), (.3, .0), (-.2, .0)]), True), mix(deep, '#ffffff', .30), mul=True, soft=.055 * w, alpha=.30 * E.line ** 2)                               # the lid and its hollow
        p.fill(curve(M([(-.50, -.10), (-.2, -t * .66), (.2, -t * .70), (.50, -.06), (.2, -t * .42), (-.2, -t * .42)]), True), mix(deep, '#ffffff', .50), mul=True, soft=.045 * w, alpha=.32)
        p.fill(P, '#f1edec', to='#d5d6de', ax=(.05 * w, 0, .52 * w, 0))
        with p.inside(P):
            p.fill(curve(M([(-.50, -.03), (-.43, .03), (-.385, -.03), (-.43, -.10)]), True), '#dd9a92', soft=.012 * w, alpha=.9); rx = E.iris * w; c = np.array([.0, low[np.argmin(abs(low[:, 0]))][1] + rx * .93]); T = np.linspace(0, 2 * np.pi, 80, endpoint=False); I = lambda k, o=0.: np.stack([c[0] + rx * k * np.cos(T), c[1] + o + rx * k * np.sin(T)], 1)
            p.fill(I(1.03), mix(E.dark, '#17131a', .45), soft=.010 * w); p.fill(I(.90), E.dark, to=E.mid, ax=(c[0], c[1] + rx, c[0], c[1] - rx * .5), soft=.012 * w)
            g = np.random.default_rng(4)
            for i in range(64): a = g.uniform(0, 2 * np.pi); k0, k1 = g.uniform(.38, .50), g.uniform(.66, .92); low_ = .5 - .5 * np.sin(a); p.stroke([c + rx * k0 * np.array([np.cos(a), np.sin(a)]), c + rx * k1 * np.array([np.cos(a + .05), np.sin(a + .05)])], g.uniform(.5, 1.1), mix(E.mid, E.light, g.uniform(.2, 1.) * low_ + .15) if i % 4 else E.dark, (.3, .5), alpha=.35 + .45 * low_)
            p.fill(curve([(c[0] - rx * .7, c[1] - rx * .30), (c[0], c[1] - rx * .52), (c[0] + rx * .7, c[1] - rx * .30), (c[0] + rx * .42, c[1] - rx * .78), (c[0] - rx * .42, c[1] - rx * .78)], True), E.light, soft=rx * .13, alpha=.60); p.fill(I(.34), '#1c1420', soft=.012 * w)
            p.fill(np.vstack([under + [0, .03 * w], (under - [0, .30 * t * w])[::-1]]), '#8d8694', mul=True, soft=.035 * w, alpha=.85); s = out; p.dot(c[0] - s * rx * .34, c[1] + rx * .38, rx * .20, rx * .17, '#ffffff', soft=.004 * w); p.dot(c[0] + s * rx * .40, c[1] - rx * .42, rx * .10, rx * .07, '#ffffff', alpha=.55, soft=.006 * w)
        p.stroke(low - [0, .012 * w], .020 * w / p.lw * p.k, mix(skin, '#ffffff', .35), (.2, .2), raw=True, alpha=.75, keep=True); L = .034 * w * p.k / p.lw * E.line; u = np.linspace(0, 1, len(under)); p.stroke(under + [0, .006 * w], L * (.16 + 1.05 * u ** .8), E.lash, (.20, .10), raw=True, keep=True, alpha=.95); p.stroke(low[:int(len(low) * .62)], L * .30, mix(E.lash, deep, .45), (.1, .5), raw=True, keep=True, alpha=.75)
        g = np.random.default_rng(7); q = even(under, 60); n = int(26 * E.lashes)
        for i in range(n):
            v = ((i // 2) * 2 + 1 + .35 * (i % 2)) / n; k = min(59, int((.22 + .78 * v) * 59)); a = np.radians(100 - 74 * v + g.uniform(-5, 5)); l = w * (.030 + .095 * v ** 1.3) * g.uniform(.85, 1.1) * (1 if E.lashes > .8 else .72); b = q[k]; e = b + l * np.array([np.cos(a), np.sin(a) * .85]); p.stroke([b, (b + e) / 2 + [0, -.16 * l], e], .013 * w * p.k / p.lw, E.lash, (.0, .95), keep=True, alpha=.85)
        q = even(low, 60)
        for i in range(int(9 * E.lashes)): v = (i + .5) / 9; k = int((.06 + .56 * v) * 59); b = q[k]; l = w * .030 * g.uniform(.7, 1.1); a = np.radians(-50 - 55 * v); p.stroke([b, b + l * np.array([np.cos(a), np.sin(a)])], .009 * w * p.k / p.lw, E.lash, (.0, .9), keep=True, alpha=.55)
        f = curve(M([(-.44, .075), (-.27, t * .44 + .105), (-.04, t * .60 + .120), (.20, t * .58 + .125), (.42, t * .34 + .115), (.60, .055)])); p.stroke(f, .018 * w * p.k / p.lw, deep * .80, (.45, .35), raw=True, keep=True, alpha=.60); p.stroke(f + [0, .012 * w], .050 * w * p.k / p.lw, mix(deep, '#ffffff', .3), (.4, .35), raw=True, keep=True, alpha=.30, mul=True)


def brow(d, c, x0, x1, z, rise, w, out, n=70, seed=3):
    """Single hairs that lie outwards along the brow."""
    g = np.random.default_rng(seed); q = even(curve(d.at([(out * x0, z), (out * (x0 * .62 + x1 * .38), z + rise * .62), (out * (x0 * .30 + x1 * .70), z + rise), (out * x1, z + rise * .25)])), 100); t = np.linspace(0, 1, 100); H = w * d.h * (np.minimum(1, t / .10 + .55)) * (1 - ease(.45, 1., t) * .82); m = normal(q); m = m * np.where(m[:, 1:] < 0, -1, 1); d.p.fill(np.vstack([q + m * H[:, None], (q - m * H[:, None])[::-1]]), c, soft=w * d.h * .35, alpha=.75)
    for i in range(n): k = int(g.uniform(0, 92)); b = q[k] + m[k] * H[k] * g.uniform(-1, .55); e = q[min(99, k + int(g.uniform(7, 13)))] + m[min(99, k + 9)] * H[min(99, k + 9)] * g.uniform(.1, 1.); d.p.stroke([b, (b + e) / 2 + m[k] * H[k] * .12, e], .0030 * d.h * d.p.k / d.p.lw, mix(c, '#000000', g.uniform(0, .25)), (.1, .8), alpha=.70, keep=True)


def face(d, table, skin, shade, ink, E, ex, brow_, lip='#d98078', cheek='#ee8f80', mouth=(.060, .006, 0.), man=False, neck=.100, low=-.60, mole=None, hairline=None):
    """mouth: half width, rise of its corners, how far it is open."""
    p, h = d.p, d.h; S = rgb(shade); chin = table[0][1]; yn, ym = chin * (.405 if not man else .430), chin * (.632 if not man else .645); dk = rgb(skin) * rgb('#b56a5c')
    N = d.at([(-neck, -.2, 1), (-neck * .97, chin - .05), (-neck * 1.22, low, 1), (neck * 1.22, low, 1), (neck * .97, chin - .05), (neck, -.2, 1)]); P = curve(N, True); p.fill(P, skin); p.side(P, S, 0, 0); d.fill([(-neck * 1.1, -.2, 1), (-neck * 1.05, chin - .075), (0, chin - .120), (neck * 1.05, chin - .065), (neck * 1.1, -.2, 1)], S, mul=True, soft=.018, alpha=.80); p.edge(P, d.line, rgb(ink))
    for s in (1, -1): d.stroke([(s * neck * .62, chin - .06), (s * neck * .42, chin - .13), (s * neck * .16, low + .02)], 1.6, dk, (.5, .4), alpha=.5)
    c = curve(d.at(table[::-1] + [(-x, z) for x, z in table[1:-1]]), True); p.fill(c, skin)
    with p.inside(c):
        a = dict(mul=True)
        d.fill([(.10, .36), (.30, .3), (.30, -.25), (.10, chin - .02), (.16, -.24), (.185, -.08), (.19, .1)], S, soft=.040, alpha=.62, **a); d.fill([(-.11, .36), (-.30, .3), (-.30, -.22), (-.11, chin - .02), (-.175, -.24), (-.205, -.08), (-.21, .1)], S, soft=.034, alpha=.28, **a); d.fill([(-.16, chin + .035), (0, chin + .012), (.16, chin + .035), (.1, chin - .05), (-.1, chin - .05)], S, soft=.016, alpha=.50, **a)
        for s in (1, -1): d.dot(s * .132, yn * .78, .070, .050, cheek, soft=.034, alpha=.40 if not man else .13); d.dot(s * ex, .030, .085, .034, S, soft=.022, alpha=.38, **a); d.dot(s * .050, .010, .020, .045, S, soft=.020, alpha=.60 if man else .25, **a)
        d.dot(-.150, yn * .62, .040, .018, '#fff8f0', soft=.016, alpha=.55); d.dot(0, .20, .11, .06, '#fff8f0', soft=.05, alpha=.35)
        if hairline is not None: d.fill(hairline, S, soft=.014, alpha=.62, **a)
        # nose
        d.fill([(.010, .0), (.022, yn * .5), (.036, yn * .88), (.030, yn * 1.06), (.008, yn * 1.02), (.014, yn * .6)], S, soft=.010, alpha=.80 if man else .42, **a); d.fill([(-.034, yn * .98), (-.016, yn * 1.09), (0, yn * 1.13), (.018, yn * 1.09), (.036, yn * .98), (.02, yn * 1.24), (-.02, yn * 1.24)], S * .95, soft=.008, alpha=.55, **a)
        d.dot(-.003, yn * .84, .0095, .0095, '#ffffff', soft=.006, alpha=.75); d.fill([(-.008, .0), (.003, .0), (.002, yn * .7), (-.007, yn * .7)], '#fff9f2', soft=.006, alpha=.45)
        for s in (1, -1): d.stroke([(s * .009, yn * 1.010), (s * .0155, yn * .990), (s * .0220, yn * 1.010)], 2.3 if man else 1.1, dk * .80, (.35, .35), keep=True, alpha=.55); d.stroke([(s * .0330, yn * .87), (s * .0385, yn * .955), (s * .0325, yn * 1.015)], 1.1, dk * .9, (.5, .3), keep=True, alpha=.55 if man else .22)
        # mouth
        w, up, o = mouth; L = rgb(lip); d.fill([(-.010, yn * 1.14), (.010, yn * 1.14), (.010, ym + .020), (-.010, ym + .020)], S, soft=.006, alpha=.16, **a)
        top = [(-w, ym + up, 1), (-w * .55, ym + .0085 + up * .25), (-w * .18, ym + .0135), (0, ym + .0108), (w * .18, ym + .0135), (w * .55, ym + .0085 + up * .25), (w, ym + up, 1), (w * .5, ym - .0005 + up * .3), (0, ym - .0030), (-w * .5, ym - .0005 + up * .3)]; y2 = ym - o; bot = [(-w * .92, ym + up * .85, 1), (-w * .5, y2 + up * .2), (0, y2 - .0025), (w * .5, y2 + up * .2), (w * .92, ym + up * .85, 1), (w * .56, y2 - .0160), (0, y2 - .0255), (-w * .56, y2 - .0160)]
        if o: q = [(-w * .96, ym + up * .95, 1), (-w * .5, ym + .001), (0, ym - .004), (w * .5, ym + .001), (w * .96, ym + up * .95, 1), (w * .56, y2 + .003), (0, y2 - .004), (-w * .56, y2 + .003)]; P = d.fill(q, '#6b2a2a'); 
        if o:
            with p.inside(P): d.fill([(-w * .74, ym + .01), (w * .74, ym + .01), (w * .70, ym - o * .22), (0, ym - o * .46), (-w * .70, ym - o * .22)], '#fbf7f2', soft=.0015); d.dot(0, y2, w * .5, o * .40, '#c9666a', soft=.006)
        d.fill(top, L * .92, soft=.0035, alpha=.34 if not man else .30); d.fill(bot, L, to=mix(L, skin, .55), ax=(0, y2, 0, y2 - .027), soft=.0045, alpha=.36 if not man else .24); d.dot(-.006, y2 - .0105, w * .30, .0042, '#ffffff', soft=.004, alpha=.28 if not man else .12)
        if not o: d.stroke([(-w * 1.03, ym + up * 1.05), (-w * .5, ym - .0003 + up * .3), (-w * .2, ym - .0022), (0, ym - .0030), (w * .2, ym - .0022), (w * .5, ym - .0003 + up * .3), (w * 1.03, ym + up * 1.05)], 1.5, dk * .55, (.25, .25), keep=True, alpha=.90)
        for s in (1, -1): d.dot(s * w * 1.06, ym + up, .010, .010, S, soft=.007, alpha=.45, **a)
        d.fill([(-w * .6, y2 - .030), (0, y2 - .036), (w * .6, y2 - .030), (w * .4, y2 - .052), (-w * .4, y2 - .052)], S, soft=.011, alpha=.50, **a); d.dot(0, chin * .90, .030, .016, '#fff8f0', soft=.014, alpha=.35)
    if o: d.stroke([(-w * 1.0, ym + up), (-w * .5, ym + .002), (0, ym - .003), (w * .5, ym + .002), (w * 1.0, ym + up)], 1.3, dk * .5, (.2, .2), keep=True, alpha=.8)
    for s in (1, -1): eye(d, E, s * ex, 0, s, skin)
    p.edge(c, d.line, rgb(ink))
    if mole: d.dot(*mole, .0034, c='#6a4034', soft=.001)
    return c


PROFILE = [(-.16, .52), (-.285, .385), (-.325, .24), (-.327, .12), (-.318, .05), (-.308, .005), (-.314, -.045), (-.335, -.095), (-.3460, -.117), (-.3400, -.129), (-.3220, -.138), (-.3150, -.155), (-.3215, -.180), (-.3195, -.189), (-.3100, -.1965), (-.3160, -.209), (-.3110, -.224), (-.2990, -.240), (-.2980, -.268), (-.2850, -.303), (-.256, -.3200), (-.18, -.294), (-.06, -.225), (.03, -.13), (.07, .0), (.12, .3), (.0, .5)]


def profile(d, E, skin, shade, ink, chin, brow_, cheek='#ee8f80', lip='#d98078', man=False, open_=False, at=-.222):
    """A head that looks to the left of the picture."""
    p, h = d.p, d.h; S = rgb(shade); k = chin / .320; q = [(x - (.010 if man and -.14 < z < -.06 else 0) + (.006 if man and -.02 < z < .08 else 0), z * k if z < -.02 else z) for x, z in PROFILE]; c = curve(d.at(q), True); p.fill(c, skin); dk = rgb(skin) * rgb('#b56a5c'); Z = lambda v: v * k
    with p.inside(c):
        a = dict(mul=True); d.fill([(-.30, Z(-.335)), (-.18, Z(-.27)), (-.05, Z(-.19)), (.04, -.10), (.10, -.2), (-.1, Z(-.36))], S, soft=.030, alpha=.75, **a); d.dot(at - .01, .035, .060, .032, S, soft=.022, alpha=.45, **a); d.dot(-.170, Z(-.105), .060, .045, cheek, soft=.030, alpha=.36 if not man else .12); d.fill([(-.335, Z(-.128)), (-.305, Z(-.122)), (-.290, Z(-.150)), (-.315, Z(-.160))], S, soft=.008, alpha=.55, **a); d.fill([(-.30, Z(-.228)), (-.27, Z(-.226)), (-.262, Z(-.250)), (-.30, Z(-.252))], S, soft=.009, alpha=.45, **a); d.dot(-.20, Z(-.045), .035, .015, '#fffaf4', soft=.014, alpha=.5)
        d.stroke([(-.312, Z(-.108)), (-.302, Z(-.118)), (-.306, Z(-.130))], 1.1, dk * .9, (.4, .3), keep=True, alpha=.55); d.fill([(-.325, Z(-.180)), (-.300, Z(-.186)), (-.272, Z(-.192)), (-.300, Z(-.208)), (-.320, Z(-.214))], rgb(lip), soft=.005, alpha=.34)
        if open_: d.fill([(-.322, Z(-.196), 1), (-.258, Z(-.184), 1), (-.272, Z(-.212)), (-.312, Z(-.222))], '#6b2a2a'); d.fill([(-.320, Z(-.194)), (-.264, Z(-.185)), (-.270, Z(-.198)), (-.316, Z(-.203))], '#fbf7f2')
        d.stroke([(-.318, Z(-.1965)), (-.288, Z(-.196)), (-.258, Z(-.184))], 1.5, dk * .55, (.1, .4), keep=True, alpha=.85)
    w, t = E.w * .60, E.tall * E.w / 2; M = lambda q: [(at + x * w, z * t, *r) for x, z, *r in q]; up = curve(d.at(M([(-.46, .55), (-.28, .96), (.02, .90), (.34, .45), (.60, -.10)]))); low = curve(d.at(M([(.60, -.10), (.28, -.62), (-.08, -.95), (-.34, -.92)]))); fr = curve(d.at(M([(-.34, -.92), (-.47, -.40), (-.50, .10), (-.46, .55)]))); P = np.vstack([up, low[1:], fr[1:]]); p.fill(P, '#f3efee', to='#d5d6de', ax=((at - .1 * w) * h, d.z, (at + .5 * w) * h, d.z))
    with p.inside(P):
        ix, rx, rz = at - .29 * w, .20 * w, 1.02 * t; d.dot(ix, -.04 * t, rx, rz, mix(E.dark, '#17131a', .4), soft=.002); d.dot(ix - .003, -.04 * t, rx * .84, rz * .88, E.dark, to=E.light, ax=(ix * h, d.z + rz * .5 * h, ix * h, d.z - rz * .8 * h)); d.dot(ix - rx * .25, -.02 * t, rx * .32, rz * .38, '#120d14'); d.dot(ix - rx * .05, rz * .40, rx * .34, rz * .17, '#ffffff', soft=.001); p.fill(np.vstack([up + [0, .01 * h], (up - [0, .30 * t * h])[::-1]]), '#8d8694', mul=True, soft=.006 * h, alpha=.7)
    u = np.linspace(0, 1, len(up)); L = .0062 * h * p.k / p.lw * E.line; p.stroke(up, L * (.9 - .1 * u), E.lash, (.05, .12), raw=True, keep=True); p.stroke(low, L * .32, mix(E.lash, dk, .5), (.2, .5), raw=True, keep=True, alpha=.7); g = np.random.default_rng(5); U = even(up, 50)
    for i in range(int(13 * E.lashes)): v = i / 13; b = U[int(v * 44)]; l = E.w * h * (.17 - .08 * v) * g.uniform(.85, 1.1); a = np.radians(158 - 110 * v); p.stroke([b, b + l * np.array([np.cos(a), np.sin(a)]) * .55 - [0, .1 * l], b + l * np.array([np.cos(a), np.sin(a)])], .0028 * h * p.k / p.lw, E.lash, (.0, .9), keep=True, alpha=.85)
    p.stroke(up + [.004 * h, .016 * h], .0026 * h * p.k / p.lw, dk * .8, (.4, .35), raw=True, keep=True, alpha=.8); p.edge(c, d.line, rgb(ink)); z, rise, bw, col = brow_; g = np.random.default_rng(3); q = even(curve(d.at([(-.312, z), (-.26, z + rise), (-.175, z + rise * .2)])), 100); t_ = np.linspace(0, 1, 100); H = bw * h * np.minimum(1, t_ / .1 + .5) * (1 - ease(.45, 1, t_) * .8); m = normal(q); m = m * np.where(m[:, 1:] < 0, -1, 1); p.fill(np.vstack([q + m * H[:, None], (q - m * H[:, None])[::-1]]), col, soft=bw * h * .35, alpha=.75)
    return c
