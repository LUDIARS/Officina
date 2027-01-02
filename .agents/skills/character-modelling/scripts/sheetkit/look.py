"""The drawn look of faces and hair for character sheets. Places are shares of the head height H (top of the hair to the chin) from the middle
between the eyes: x to the right of the picture, z up. Measured proportions of present-day drawings: eyes .32 above the chin, half of their distance
.155-.165, an eye .19 wide and .08-.135 high, nose .115 and mouth .21 below them, lines .0026 thick, a dome .39 wide at its widest."""
import contextlib
import numpy as np
from ink import curve, ease, even, mix, normal, rgb

FACE = [(0, -.320), (.024, -.3155), (.060, -.2985), (.116, -.266), (.178, -.219), (.226, -.168), (.258, -.112), (.276, -.050), (.283, .02), (.284, .12), (.22, .36), (0, .45)]
DOME = [(0, .680), (.085, .673), (.165, .651), (.255, .608), (.328, .534), (.375, .445), (.397, .350), (.404, .240), (.400, .100)]


class Head:
    """Draws in shares of the head height. p: Ink; h: head height; z: height of the eyes."""
    def __init__(s, p, h, z): s.p, s.h, s.z = p, h, z; s.line = h * 2.6 / p.weight                                           # width of a line in the pen's units (pixels at 1000 per metre)

    def at(s, q): return [(v[0] * s.h, v[1] * s.h + s.z, *v[2:]) for v in q]

    def stroke(s, q, w=1., c=None, taper=(.3, .3), **k): s.p.stroke(s.at(q), w * s.line, c, taper, **k)

    def fill(s, q, c, closed=True, soft=0., to=None, ax=None, **k): P = curve(s.at(q), True) if closed else np.array(s.at(q)); s.p.fill(P, c, soft=soft * s.h, to=to, ax=None if ax is None else (ax[0] * s.h, ax[1] * s.h + s.z, ax[2] * s.h, ax[3] * s.h + s.z), **k); return P

    def dot(s, x, z, a, b=None, c='#ffffff', soft=0., **k): return s.p.dot(x * s.h, z * s.h + s.z, a * s.h, (a if b is None else b) * s.h, c, soft=soft * s.h, **k)


def contour(wide=1., chin=1., table=FACE): p = [(x * (wide if z > -.15 else 1 + (wide - 1) * .6), z * (chin if z < 0 else 1)) for x, z in table]; return p[::-1] + [(-x, z) for x, z in p[1:-1]]


class Eye:
    """w: width, tall: height of the opening (shares of H); tail: rise of the outer point; dark, mid, light: iris from above to below."""
    def __init__(s, w, tall, dark, mid, light, lash, lid, tail=0., heavy=1., fine=1., white='#fbfcff', star=False): s.w, s.k, s.tail, s.heavy, s.fine, s.star = w, tall / (.69 * w), tail, heavy, fine, star; s.dark, s.mid, s.light, s.lash, s.lid, s.white = map(rgb, (dark, mid, light, lash, lid, white))


def eye(d, E, x, z, out, shift=0.):
    """One eye. out: +1 when its outer corner points to the right of the picture. The light comes from the upper left for both."""
    p, h, w = d.p, d.h, E.w * d.h; k = E.k; lw = d.line; tl = E.tail
    M = lambda q: [(v[0] * w, (v[1] * k + tl * max(0, v[0]) ** 1.5) * w, *v[2:]) for v in q]
    with p.shifted(x * h, z * h + d.z, out):
        under = curve(M([(-.365, .13), (-.30, .235), (-.17, .305), (0, .332), (.18, .300), (.34, .200), (.445, .060), (.490, -.085)])); low = curve(M([(.490, -.085), (.420, -.230), (.250, -.335), (.04, -.365), (-.16, -.345), (-.30, -.235), (-.365, -.06), (-.365, .13)])); white = np.vstack([under, low[1:]])
        p.fill(white, E.white, to=mix(E.white, '#cfe3f2', .55), ax=(0, -.05 * w, .48 * w, -.05 * w))
        with p.inside(white):
            p.fill(np.vstack([under + [0, .02 * w], (under - [0, .125 * w * k])[::-1]]), '#b4b4cf', alpha=.62, soft=.012 * w)
            cx = shift * w; rx, rz = (.262 if k < 1 else .305) * w, .352 * w * min(1.34, max(.86, k * 1.12 if k > 1 else k)) * (1 if k > .8 else .94); cz = (-.018 * k if k > .8 else -.065 * k) * w; I = lambda r, s_=1.: np.stack([cx + rx * r * np.cos(T), cz + rz * r * s_ * np.sin(T)], 1); T = np.linspace(0, 2 * np.pi, 72, endpoint=False)
            p.fill(I(1.), mix(E.dark, '#14101c', .55)); R = I(.915)
            p.fill(R, E.mid, to=E.light, ax=(cx, cz + rz * .05, cx, cz - rz * .80))
            with p.inside(R):
                top = [(-1.1, 1.1), (1.1, 1.1), (1.1, .02), (.72, .10), (.42, .02), (.12, .14), (-.20, .03), (-.55, .12), (-.86, .0), (-1.1, .06)]; U = curve([(cx + a * rx, cz + b * rz) for a, b in top], True); p.fill(U, E.dark, to=mix(E.dark, E.mid, .45), ax=(cx, cz + rz * .7, cx, cz + rz * .0), soft=rx * .05)
                for i in range(18): a = -np.pi / 2 + (i - 8.5) / 18 * 3.6; r0, r1 = .50, .80 + .10 * (i % 2); p.stroke([(cx + np.cos(a) * rx * r, cz + np.sin(a) * rz * r) for r in (r0, r1)], lw * .55, mix(E.light, '#ffffff', .4) if i % 2 else mix(E.mid, E.dark, .25), (.5, .5), alpha=.38)
                p.dot(cx, cz - rz * .62, rx * .60, rz * .22, mix(E.light, '#ffffff', .55), alpha=.60, soft=rx * .10); P = p.dot(cx, cz + rz * .02, rx * .335, rz * .36, mix(E.dark, '#120c18', .72)); p.dot(cx, cz - rz * .12, rx * .15, rz * .09, E.mid, alpha=.60, soft=rx * .04)
            s = out
            if E.star: from_ = np.arange(10) * np.pi / 5; r = np.where(np.arange(10) % 2, .46, 1.) * rx * .40; p.fill(np.stack([cx - s * rx * .34 + r * np.sin(from_), cz + rz * .46 + r * np.cos(from_)], 1), '#ffffff')
            else: p.dot(cx - s * rx * .36, cz + rz * .46, rx * .335, rz * .245, '#ffffff', turn=14 * s)
            p.dot(cx + s * rx * .30, cz + rz * .30, rx * .085, rz * .065, '#ffffff', alpha=.95)
            for q in (-1, 1): p.dot(cx + q * rx * .80, cz - rz * .33, rx * .15, rz * .055, '#ffffff', turn=-16 * q, alpha=.95)
        # lower lid: a short heavy piece under the iris, a few lashes, the rest only hinted at
        g = low[(low[:, 0] > -.17 * w) & (low[:, 0] < .20 * w)]; p.stroke(g - [0, .004 * w], lw * 1.25, E.lash, (.35, .35), raw=True)
        g = low[(low[:, 0] > .16 * w)]; p.stroke(g, lw * .55, mix(E.lash, '#c98d86', .55), (.45, .25), raw=True, alpha=.8)
        for u, l in ((-.08, .045), (.02, .055), (.12, .050)) if E.fine else (): j = np.argmin(abs(low[:, 0] - u * w) + 9 * (low[:, 1] > 0)); q = low[j]; p.stroke([q, q + [.012 * w, -l * w]], lw * .9, E.lash, (.0, .9))
        # upper lashes: one tapered form, thin inside, heavy outside, its point drawn out; its lower end turns back down the corner
        b = E.heavy; up = curve(M([(-.405, .150), (-.325, .268), (-.18, .300 + .058 * b), (0, .330 + .062 * b), (.20, .290 + .088 * b), (.385, .170 + .125 * b), (.52, .060 + .075 * b), (.650, .020)])); back = curve(M([(.650, .020), (.565, -.045), (.522, -.120), (.480, -.165), (.478, -.085)])); p.fill(np.vstack([up, back, under[::-1]]), E.lash, to=mix(E.lash, '#8a3f3c', .45), ax=(.38 * w, .05 * w, .60 * w, -.12 * w))
        for a, c_, e in (((-.34, .250), (-.400, .175), (-.425, .075)), ((-.29, .285), (-.395, .225), (-.455, .135)), ((-.24, .315), (-.37, .285), (-.450, .220))): p.stroke(M([a, c_, e]), lw * 1.25, E.lash, (.0, .9))
        if E.fine:
            for a, c_, e in (((.24, .340), (.345, .345), (.43, .385)), ((.38, .250), (.49, .235), (.585, .250)), ((.46, .175), (.58, .135), (.70, .130))): p.stroke(M([a, c_, e]), lw * 1.5, E.lash, (.0, .95))
        o = .075; p.stroke(M([(-.30, .375 + o), (-.14, .425 + o), (.06, .440 + o), (.26, .385 + o), (.44, .255 + o)]), lw * .75, E.lid, (.45, .35)); p.stroke(M([(.10, .540 + o), (.25, .520 + o), (.37, .465 + o)]), lw * .5, E.lid, (.5, .5), alpha=.7)


class Keen:
    """A narrow, long eye. w: width, tall: height of the opening, rise: how much higher the outer corner lies, hood: share of the iris that the upper lid covers, lash: weight of the upper line, iris: its half width as a share of w, lids: 1 for a fold close above."""
    def __init__(s, w, tall, dark, mid, light, line, lid, rise=.10, hood=.24, lash=1., iris=.19, peak=.06, white='#f7f8fc', brow=(.088, .050, .240, .020, 5.4, .010), cheek=.16): s.w, s.k, s.rise, s.hood, s.heavy, s.iris, s.peak, s.brow, s.cheek = w, tall / (.69 * w), rise, hood, lash, iris, peak, brow, cheek; s.tall = tall / w; s.dark, s.mid, s.light, s.lash, s.lid, s.white = map(rgb, (dark, mid, light, line, lid, white))


def keen_eye(d, E, x, z, out):
    p, h, w = d.p, d.h, E.w * d.h; t = E.tall; r = E.rise; lw = d.line; M = lambda q: [(v[0] * w, (v[1] + r * (v[0] + .44)) * w, *v[2:]) for v in q]
    with p.shifted(x * h, z * h + d.z - r * .44 * w, out):
        under = curve(M([(-.455, -t * .34), (-.375, t * .10), (-.22, t * .42), (E.peak, t * .54), (.28, t * .42), (.42, t * .18), (.500, -.040)])); low = curve(M([(.500, -.040), (.36, -t * .34), (.14, -t * .47), (-.10, -t * .47), (-.31, -t * .41), (-.455, -t * .34)])); white = np.vstack([under, low[1:]])
        p.fill(white, E.white, to=mix(E.white, '#cddbe8', .6), ax=(0, 0, .5 * w, 0))
        with p.inside(white):
            p.fill(np.vstack([under + [0, .02 * w], (under - [0, .22 * t * w])[::-1]]), '#a9a9c6', alpha=.70, soft=.010 * w); rx = E.iris * w; rz = rx * 1.20; base = np.interp(0, low[::-1, 0], low[::-1, 1]); topz = np.interp(0, under[:, 0], under[:, 1]); rz = max(rz, (topz - base) * .5 / (1 - E.hood)); cz = base + rz * .97; cx = -.005 * w; T = np.linspace(0, 2 * np.pi, 72, endpoint=False); I = lambda k: np.stack([cx + rx * k * np.cos(T), cz + rz * k * np.sin(T)], 1)
            p.fill(I(1.), mix(E.dark, '#14101c', .60)); R = I(.90); p.fill(R, E.mid, to=E.light, ax=(cx, cz + rz * .05, cx, cz - rz * .85))
            with p.inside(R):
                U = curve([(cx + a * rx, cz + b * rz) for a, b in ((-1.1, 1.1), (1.1, 1.1), (1.1, .04), (.5, .10), (.1, -.02), (-.4, .10), (-1.1, .02))], True); p.fill(U, E.dark, to=mix(E.dark, E.mid, .35), ax=(cx, cz + rz * .6, cx, cz), soft=rx * .06)
                for i in range(14): a = -np.pi / 2 + (i - 6.5) / 14 * 3.0; p.stroke([(cx + np.cos(a) * rx * q, cz + np.sin(a) * rz * q) for q in (.48, .84)], lw * .5, mix(E.light, '#ffffff', .35) if i % 2 else mix(E.mid, E.dark, .3), (.5, .5), alpha=.45)
                p.dot(cx, cz + rz * .02, rx * .30, rz * .33, mix(E.dark, '#120c18', .78)); p.dot(cx, cz - rz * .64, rx * .55, rz * .16, mix(E.light, '#ffffff', .5), alpha=.55, soft=rx * .10)
            p.fill(np.vstack([under + [0, .02 * w], (under - [0, .13 * t * w])[::-1]]), mix(E.lash, E.dark, .4), alpha=.55, soft=.006 * w)
            s = out; gz = min(cz + rz * .42, topz - rz * .24); p.dot(cx - s * rx * .40, gz, rx * .25, rz * .17, '#ffffff', turn=12 * s); p.dot(cx + s * rx * .48, cz - rz * .36, rx * .11, rz * .06, '#ffffff', alpha=.9)
        b = E.heavy; up = curve(M([(-.487, -t * .40), (-.395, t * .18), (-.22, t * .50 + .022 * b), (E.peak, t * .60 + .048 * b), (.28, t * .50 + .074 * b), (.44, t * .28 + .085 * b), (.56, .085 + .030 * b), (.690, .105)])); back = curve(M([(.690, .105), (.590, .020), (.535, -.055), (.500, -.075), (.492, -.035)])); p.fill(np.vstack([up, back, under[::-1]]), E.lash)
        p.stroke(M([(.42, .16 + .06 * b), (.54, .165 + .02 * b), (.660, .190)]), lw * 1.5, E.lash, (.0, .95))
        g = low[(low[:, 0] > -.12 * w) & (low[:, 0] < .49 * w)]; p.stroke(g, lw * 1.15, mix(E.lash, '#8a4f48', .25), (.12, .6), raw=True); p.stroke(M([(-.455, -t * .34), (-.40, -t * .43), (-.30, -t * .45)]), lw * .9, mix(E.lash, '#8a4f48', .35), (.1, .8))
        p.stroke(M([(-.34, t * .52 + .065), (-.14, t * .66 + .090), (.10, t * .72 + .110), (.32, t * .58 + .135), (.50, t * .30 + .150)]), lw * .85, E.lid, (.4, .3))


def keen_brow(d, E, c, x0, x1, out):
    """A strong brow that comes in low at the nose, goes up straight and bends down near its end."""
    z, _, _, up, w, _ = E.brow; X = lambda u: out * (x0 + (x1 - x0) * u); top = curve(d.at([(X(0), z + .010, 1), (X(.04), z + .019), (X(.38), z + up + .014), (X(.70), z + up * 1.45 + .008), (X(1.), z + up * .55, 1)])); low = curve(d.at([(X(1.), z + up * .55, 1), (X(.70), z + up * 1.45 - .0015 * w), (X(.38), z + up * .85 - .0022 * w), (X(.03), z - .0016 * w, 1)])); d.p.fill(np.vstack([top, low]), c)


PROFILE = [(-.16, .52), (-.290, .385), (-.337, .24), (-.341, .13), (-.331, .045), (-.3215, -.015), (-.3265, -.060), (-.3480, -.1000), (-.3620, -.1180), (-.3570, -.1275), (-.3370, -.1390), (-.3310, -.1560), (-.3345, -.1790), (-.3320, -.1900), (-.3225, -.1975), (-.3265, -.2090), (-.3215, -.2250), (-.3110, -.2430), (-.3080, -.2720), (-.2940, -.3060), (-.262, -.3200), (-.190, -.292), (-.070, -.225), (.020, -.140), (.06, .0), (.12, .3), (.0, .5)]


def profile(d, E, skin, shade, ink, chin=1., cheek='#f59a90', at=-.232, brow_=None, z=.178, w=2.4, mouth=None, adult=0.):
    """A head that looks to the left of the picture: the line of the face, the eye, the brow, the mouth."""
    p, h = d.p, d.h; q = [(x - adult * (.016 if -.10 < v < .0 else 0), v * (chin if v < -.1 else 1) if v < 0 else v) for x, v in PROFILE]; c = curve(d.at(q), True); p.fill(c, skin); p.edge(c, d.line, rgb(ink))
    with p.inside(c): blush(d, -.215, -.108, .050, .032, cheek)
    a, t = E.w * .60, E.k * .69 * E.w / 2; X = lambda q: [(at + x * a, v * t, *r) for x, v, *r in q]; up = curve(d.at(X([(-.50, .74), (-.30, .98), (.0, .88), (.32, .46), (.60, -.12)]))); low = curve(d.at(X([(.60, -.12), (.30, -.66), (-.05, -.98), (-.36, -.94)]))); fr = curve(d.at(X([(-.36, -.94), (-.47, -.45), (-.53, .15), (-.50, .74)]))); P = np.vstack([up, low[1:], fr[1:]]); p.fill(P, E.white, to=mix(E.white, '#cfe3f2', .5), ax=((at - .2 * a) * h, d.z, (at + .5 * a) * h, d.z))
    with p.inside(P):
        p.fill(np.vstack([up + [0, .02 * h], (up - [0, .20 * t * h])[::-1]]), '#b4b4cf', alpha=.6, soft=.003 * h); ix, rx, rz = at - .27 * a, .245 * a, 1.02 * t; d.dot(ix, -.02 * t, rx, rz, mix(E.dark, '#14101c', .55)); R = d.dot(ix - .004, -.02 * t, rx * .88, rz * .92, E.mid, to=E.light, ax=(ix * h, d.z, ix * h, d.z - rz * .8 * h))
        with p.inside(R):
            d.fill([(ix - rx * 1.1, rz * 1.1), (ix + rx * 1.1, rz * 1.1), (ix + rx * 1.1, rz * .05), (ix + .3 * rx, rz * .14), (ix - .3 * rx, rz * .02), (ix - rx * 1.1, rz * .10)], E.dark, soft=.003); d.dot(ix - rx * .2, .0, rx * .34, rz * .34, mix(E.dark, '#120c18', .72)); d.dot(ix, -rz * .66, rx * .6, rz * .2, mix(E.light, '#ffffff', .5), alpha=.6, soft=.003)
        d.dot(ix - rx * .10, rz * .46, rx * .42, rz * .22, '#ffffff'); d.dot(ix + rx * .62, -rz * .34, rx * .22, rz * .07, '#ffffff')
    top = curve(d.at(X([(-.74, .60), (-.58, .92), (-.30, 1.18), (.02, 1.12), (.38, .70), (.68, .22), (.98, .06)]))); back = curve(d.at(X([(.98, .06), (.76, -.10), (.66, -.42), (.58, -.10)]))); p.fill(np.vstack([top, back, up[::-1]]), E.lash)
    for u, v, r, s_ in ((-.52, .90, -.96, .98), (-.40, 1.04, -.80, 1.28), (.40, .62, .78, .66), (.60, .30, 1.10, .28)): d.stroke(X([(u, v), ((u + r) / 2, (v + s_) / 2 + .03), (r, s_)]), 1.3, E.lash, (.0, .9))
    d.stroke(X([(-.34, -.97), (-.06, -1.0), (.14, -.84)]), 1.2, E.lash, (.3, .4)); d.stroke(X([(-.30, 1.42), (.02, 1.40), (.34, 1.04), (.56, .66)]), .75, E.lid, (.4, .4))
    if mouth == 'open': d.fill([(-.334, -.195, 1), (-.262, -.186, 1), (-.272, -.216), (-.300, -.236), (-.326, -.222)], '#a8453f'); d.stroke([(-.334, -.196), (-.30, -.194), (-.258, -.183)], 1.1, '#8f3a34', (.1, .3)); d.stroke([(-.264, -.190), (-.274, -.217), (-.300, -.237), (-.325, -.224)], .9, '#8f3a34', (.2, .2))
    else: d.stroke([(-.326, -.1965 * chin), (-.300, -.1985 * chin), (-.272, -.190 * chin)], 1.05, '#8f3f40', (.1, .4))
    return c


def brow_side(d, c, z=.178, w=2.2, x0=-.322, x1=-.185): q = even(curve(d.at([(x0, z - .004), (x0 * .55 + x1 * .45, z + .016), (x1, z - .014)])), 40); t = np.linspace(0, 1, 40); d.p.stroke(q, d.line * w * (1 - .55 * t) * np.minimum(1, t / .10 + .35), c, (.04, .5), raw=True, alpha=.95)


SCAP = [(-.400, .16), (-.395, .30), (-.350, .445), (-.262, .565), (-.140, .645), (-.005, .679), (.120, .672), (.245, .625), (.350, .545), (.425, .430), (.462, .290), (.468, .140), (.450, .0)]


@contextlib.contextmanager
def shell(d, right, left, hue, w=1.25, to=-.25):
    """Keeps the hair drawn in the with block inside one smooth outer line, and draws that line at the end down to the height `to`. right, left: from the top down; below their ends nothing is cut."""
    R, Q = curve([(x * 1., v) for x, v in right]), curve(left); far = [(2.5, right[-1][1]), (2.5, -4), (-2.5, -4), (-2.5, left[-1][1])]; P = np.vstack([R, far, Q[::-1]])
    with d.p.inside(d.at(P)): yield
    for q, e in ((R, to), (Q, max(to, left[-1][1] + .10))): q = q[q[:, 1] > e]; d.p.stroke(np.array(d.at(q)), d.line * w * (1.55 if d.p.mode == 'manga' else 1.) * np.clip((q[:, 1] - e) / .2, 0, 1), hue.ink * (.6 if d.p.mode == 'manga' else 1), None, raw=True, keep=True, alpha=.45 if d.p.mode == 'real' else 1.)


SIDES = [(0, .681), (.085, .674), (.165, .652), (.255, .608), (.328, .534), (.375, .445), (.400, .350), (.413, .240), (.418, .100)]


def crown(d, hue, P, whorl, rim, n=150):
    """Single hairs that run from the whorl over the cap to its rim."""
    r = d.p.rnd; R_ = even(np.array(rim, float)[:, :2], 200); o = np.array(whorl, float)
    with d.p.inside(P):
        for i in range(n): e = R_[int(r.integers(0, 200))] * r.uniform(.80, 1.0); s = o + (e - o) * r.uniform(.02, .35); m = (s + e) / 2 + [(e - o)[0] * .10, .055 * abs((e - o)[0]) / .4 + .02]; d.stroke([tuple(s), tuple(m), tuple(e)], r.uniform(.45, 1.1), hue.root * r.uniform(.45, .75) if r.random() < .5 else mix(hue.root, hue.light, r.uniform(.15, .45)), (.4, .5), alpha=r.uniform(.25, .6), keep=True)


def cap(d, hue, out, inner, z0, z1, line=1.25, edge=True):
    """A closed form of hair from its outer line and its inner one, in flat colour; its outer line comes back for the pen."""
    P = curve(d.at([(*out[0][:2], 1)] + list(out[1:-1]) + [(*out[-1][:2], 1)] + list(inner)), True); real = d.p.mode == 'real'; d.p.fill(P, hue.root * (.90 if real else 1), to=hue.tip * (.98 if real else 1), ax=(0, d.z + z0 * d.h, 0, d.z + z1 * d.h))
    if real: crown(d, hue, P, (0, .62), out)
    return out


def brow(d, c, x0, x1, z, rise=.018, w=2.2, sx=1, alpha=.95, tilt=0.): q = even(curve(d.at([(sx * x0, z - .004), (sx * (x0 * .55 + x1 * .45), z + rise), (sx * x1, z - .016 + tilt)])), 40); t = np.linspace(0, 1, 40); d.p.stroke(q, d.line * w * (1 - .55 * t) * np.minimum(1, t / .10 + .35), c, (.04, .5), raw=True, alpha=alpha)


def nose(d, ink, y=-.118, pink='#f6bdb2'): d.dot(0, y + .012, .017, .016, pink, soft=.010, alpha=.45); d.dot(-.001, y + .020, .0062, .0070, '#ffffff', soft=.002, alpha=.85); d.stroke([(.0010, y + .004), (.0022, y - .001), (.0004, y - .0045)], 1.15, ink, (.4, .4))


def smile(d, ink, w=.052, curl=.013, z=-.213, lip='#eeb0a6'): d.stroke([(-w, z + curl), (-w * .55, z + curl * .25), (0, z), (w * .55, z + curl * .25), (w, z + curl)], 1.05, ink, (.22, .22), least=.35); d.stroke([(-.016, z - .0165), (0, z - .0185), (.016, z - .0165)], .8, lip, (.5, .5), alpha=.8)


def laugh(d, ink, w=.050, h=.046, z=-.198, inn='#a8453f', tongue='#f39a92', teeth=True):
    """A small open smile."""
    q = [(-w, z + .008, 1), (-w * .5, z + .002), (0, z), (w * .5, z + .002), (w, z + .008, 1), (w * .72, z - h * .55), (w * .30, z - h * .95), (0, z - h), (-w * .30, z - h * .95), (-w * .72, z - h * .55)]; P = d.fill(q, inn)
    with d.p.inside(P): d.dot(0, z - h * 1.02, w * .66, h * .50, tongue); d.fill([(-w * .74, z + .02), (w * .74, z + .02), (w * .60, z - h * .17), (0, z - h * .22), (-w * .60, z - h * .17)], '#ffffff') if teeth else None
    d.p.edge(P, .9 * d.line, rgb(ink)); d.stroke([(-w * 1.03, z + .011), (-w * .5, z + .0035), (0, z + .0015), (w * .5, z + .0035), (w * 1.03, z + .011)], 1.15, ink, (.2, .2)); d.stroke([(-.014, z - h - .014), (.014, z - h - .014)], .7, '#eeb0a6', (.5, .5), alpha=.8)


def blush(d, x, z, a, b, c, alpha=.42):
    if d.p.mode == 'manga':
        for i, k in enumerate((.55, .9, 1., .85, .5)): d.stroke([(x + (i - 2) * .0135 - .006 * k, z - .013 * k), (x + (i - 2) * .0135 + .006 * k, z + .013 * k)], .95, mix(c, '#b8443e', .55), (.2, .4))
        return
    d.dot(x, z, a, b, c, soft=a * .42, alpha=alpha)


def ear(d, x, z, out, k, skin, shade, ink):
    with d.p.shifted(x * d.h, z * d.h + d.z, out):
        h = d.h * k
        with d.p.form([(0, .055 * h), (.028 * h, .078 * h), (.054 * h, .056 * h), (.050 * h, -.006 * h), (.026 * h, -.060 * h), (.002 * h, -.062 * h)], skin, d.line, ink): d.p.fill(curve([(.008 * h, .045 * h), (.036 * h, .050 * h), (.034 * h, .0), (.012 * h, -.034 * h)], True), shade, mul=True, soft=.004 * h, alpha=.8); d.p.stroke([(.008 * h, .050 * h), (.034 * h, .058 * h), (.038 * h, .012 * h)], d.line * .7, ink)


def strand(d, pts, w, hue, sp=.42, pw=1.3, r0=.55, full=.4, tone=0., edge=(.10, .45), lines=(), cast=None, shade=.30, line=1., blunt=0., ax=None, turn=None):
    """A lock in flat colour. w: half width. edge: where the line along its left and right side begins (None: no line); lines: places across (-1..1) of fine lines inside."""
    p = d.p; c = even(curve(d.at(pts)), 90); n = normal(c); t = np.linspace(0, 1, 90); W = w * d.h; e = np.clip((t - sp) / (1 - sp), 0, 1); h = W * (r0 + (1 - r0) * ease(0, full, t)) * (1 - e ** pw * (1 - blunt * (1 - e ** 6))); A, B = c + n * h[:, None], c - n * h[:, None]; P = np.vstack([A, B[::-1]])
    turn = turn or (1 if (c[45] - c[0]) @ [0, 1] < 0 else -1)                                                  # the side that looks away from the light
    if cast: i = t > .30; p.fill(np.vstack([A[i], B[i][::-1]]) + np.array(cast[:2]) * d.h, cast[2], mul=True, soft=.006 * d.h, alpha=cast[3] if len(cast) > 3 else .75)
    if p.mode == 'real': return hairs(d, c, n, h, t, P, W, hue, tone, ax, edge, turn)
    if p.mode == 'manga': return flat_lock(d, c, n, h, t, P, W, w, hue, tone, ax, edge, line, sp, lines)
    a, b = hue.at(tone); g = hue.along; p.fill(P, a, to=b, ax=ax or ((0, hue.ax[1] * d.h + d.z, 0, hue.ax[3] * d.h + d.z) if g is None else (*c[int(g[0] * 89)], *c[int(g[1] * 89)]))); 
    i = t >= max(.34, sp * .7); q = np.vstack([(c + n * (h * 1.02)[:, None] * turn)[i], (c + n * (h * np.linspace(1., .15, 90) * 1.)[:, None] * turn)[i][::-1]])
    with p.inside(P):
        if shade: p.fill(q, hue.dark, mul=True, soft=W * .10 if p.mode == 'anime' else 0., alpha=shade)
        for u in lines:
            i = (t > .10 + .25 * abs(u)) & (t < .90); p.stroke((c + n * (h * u)[:, None])[i], d.line * .55 * line * (2.1 if p.mode == 'manga' else 1), hue.line if p.mode == 'anime' else hue.ink * .8, (.45, .5), raw=True, alpha=.75 if p.mode == 'anime' else .9)
    for q, k in ((A, edge[0]), (B, edge[1])):
        if k is not None: i = t >= k; p.stroke(q[i], d.line * line * (1. if p.mode == 'anime' else 1.25), hue.ink * (1 if p.mode == 'anime' else .6), (.45 if k > 0 else .1, .03), raw=True, keep=True)
    return P


def flat_lock(d, c, n, h, t, P, W, w, hue, tone, ax, edge, line, sp, lines):
    """A lock of a print: one flat colour, its tip in another one that begins with a ragged edge, a few lines of the pen."""
    p = d.p; a, b = hue.at(tone * .5); p.fill(P, a); black = float(a @ np.array([.3, .59, .11])) < .165; pen = mix(hue.light, '#c9c6d4', .6) if black else hue.ink; thin = .62 if black else 1.; g = hue.along; z = c[:, 1]; far = float(np.abs(a - b).sum())
    if g is None: k = z < (hue.ax[1] * .30 + hue.ax[3] * .70) * d.h + d.z; i0 = int(np.argmax(k)) if k[-1] and far > .25 else 90
    else: i0 = int((g[0] * .35 + g[1] * .65) * 89) if far > .25 else 90
    if 2 < i0 < 86:
        m = 2 * max(1, int(round(w / .022))) + 1; u = np.linspace(1, -1, m + 1); r = p.rnd; teeth = []
        for j, v in enumerate(u): i = int(np.clip(i0 + (-1 if j % 2 else 1) * (4 + 5 * r.random()) * min(1.6, .03 / max(w, .012) + .7), 1, 88)); teeth.append(c[i] + n[i] * h[i] * v)
        j0, j1 = int(np.argmin(np.hypot(*(c + n * h[:, None] - teeth[0]).T))), int(np.argmin(np.hypot(*(c - n * h[:, None] - teeth[-1]).T))); p.fill(np.vstack([(c + n * h[:, None])[j0:], (c - n * h[:, None])[j1:][::-1], teeth[::-1]]), b)
    with p.inside(P):
        for v in ((-.30, .34) if w > .07 else (.1,) if w > .045 else ()): i = (t > .16 + .2 * abs(v)) & (t < .86); p.stroke((c + n * (h * v)[:, None])[i], d.line * .9 * line * thin, pen, (.55, .6), raw=True, alpha=.9)
    if black and i0 < 86: i = t >= i0 / 89. - .03; [p.stroke(q[i], d.line * line * 1.1, hue.ink, (.3, .03), raw=True, keep=True) for q in (c + n * h[:, None], c - n * h[:, None])]
    if not black and w > .042:                                                                                   # the pen works the far side of a broad lock
        i = (t > .30) & (t < .80); s_ = 1 if (n[45] @ [1, -.3]) > 0 else -1; e = np.sin(np.pi * np.linspace(0, 1, int(i.sum()))) ** .7; q = np.vstack([(c + n * (h * 1.)[:, None] * s_)[i], ((c + n * (h * s_)[:, None])[i] - n[i] * (h[i] * s_ * .62 * e)[:, None])[::-1]]); v = p.at(q); b = p.box(v)
        if b:
            with p.inside(P): p.hatch(p._poly(v, b), b, gap=1.05, w=.95)
    for q, k in ((c + n * h[:, None], edge[0]), (c - n * h[:, None], edge[1])):
        if k is not None and not (black and p.rnd.random() < .45): i = (t >= k) & ((t < i0 / 89.) | (not black)); p.stroke(q[i], d.line * line * 1.15 * thin * (.55 + .75 * np.sin(np.pi * np.linspace(0, 1, int(i.sum())) ** .7)), pen, (.5 if k > 0 else .1, .03), raw=True, keep=True)
    return P


def hairs(d, c, n, h, t, P, W, hue, tone, ax, edge, turn):
    """A lock as many fine hairs: a soft body, darker under its neighbour, and single hairs of their own tone."""
    p = d.p; a, b = hue.at(tone); g = hue.along; A = ax or ((0, hue.ax[1] * d.h + d.z, 0, hue.ax[3] * d.h + d.z) if g is None else (*c[int(g[0] * 89)], *c[int(g[1] * 89)])); p.fill(P, a * .90, to=b * .98, ax=A); r = p.rnd; z = c[:, 1]; span = A[1] - A[3] if g is None else 1.
    with p.inside(P):
        p.fill(np.vstack([(c + n * (h * 1.1)[:, None] * turn), (c + n * (h * .25)[:, None] * turn)[::-1]]), hue.dark * .92, mul=True, soft=W * .30, alpha=.55); p.fill(np.vstack([(c - n * (h * 1.1)[:, None] * turn), (c - n * (h * .72)[:, None] * turn)[::-1]]), hue.dark, mul=True, soft=W * .16, alpha=.40)
        m = int(np.clip(W * p.px * .30, 7, 46))
        for i in range(m):
            u = r.uniform(-1, 1); v = u + r.uniform(-.25, .25); i0, i1 = sorted(r.integers(0, 90, 2)); i1 = min(89, max(i1, i0 + 30)); i0 = max(0, i1 - int(r.uniform(30, 75))); k = slice(i0, i1 + 1); f = np.linspace(0, 1, i1 + 1 - i0); q = c[k] + n[k] * (h[k] * (u * (1 - f) + v * f))[:, None]; mid = (i0 + i1) // 2; s = np.clip((A[1] - z[mid]) / span, 0, 1) if g is None else np.clip((t[mid] - g[0]) / (g[1] - g[0]), 0, 1); col = a * (1 - s) + b * s; w = r.random(); p.stroke(q, r.uniform(.45, 1.15), col * r.uniform(.52, .78) if w < .52 else mix(col, hue.light, r.uniform(.18, .55)), (.4, .5), raw=True, alpha=r.uniform(.25, .60), keep=True)
    for q, k in (((c + n * h[:, None]), edge[0]), ((c - n * h[:, None]), edge[1])):
        if k is not None: i = t >= k; p.stroke(q[i], .9, a * .40, (.5, .04), raw=True, alpha=.55, keep=True)
    return P


def sheen(d, hue, blocks, z, whorl=(0, .62), alpha=.80, seed=5, soft=.0035, col=None):
    """Broken band of light: blocks that follow the way of the hair, combed at both ends. blocks: (x, width, height); z: height of the band at a place x."""
    r = np.random.default_rng(seed); o = np.array(whorl); col = hue.light if col is None else rgb(col)
    way = lambda c: (lambda v: v / np.hypot(*v))(np.array([(c - o)[0] * .55, -abs((c - o)[1]) - .45]) * [1, 1])
    if d.p.mode == 'real':                                                                                       # light on single hairs
        for x in np.arange(blocks[0][0] - .03, blocks[-1][0] + .03, .0042 if d.p.px > 1500 else .009):
            k = .45 + .55 * np.sin(x * 47 + 1.3) * np.sin(x * 19); c = np.array([x + r.uniform(-.003, .003), z(x) + r.uniform(-.018, .018)]); v = way(c); T = .075 * r.uniform(.5, 1.25); d.stroke([tuple(c - v * T), tuple(c), tuple(c + v * T * 1.1)], r.uniform(.6, 1.5), mix(col, '#ffffff', .15), (.5, .5), alpha=.42 * max(.15, k), keep=True)
        return
    if d.p.mode == 'manga':                                                                                      # a few dry strokes of a light brush
        for x, W, T in blocks:
            if W < .055: continue
            for i in range(2): u = x + (i - .5) * .020 + r.uniform(-.003, .003); c = np.array([u, z(u) + r.uniform(-.018, .018)]); v = way(c); k = T * (1.05 - .45 * i); d.stroke([tuple(c - v * k * .8), tuple(c), tuple(c + v * k * 1.1)], (1.5, .9)[i], col, (.45, .6), alpha=1.)
        return
    for x, W, T in blocks:                                                                                       # a comb of pointed lights, one for every few hairs
        m = max(2, int(round(W / .0135)))
        for i in range(m):
            u = x + ((i + .5) / m - .5) * W; c = np.array([u, z(u) + r.uniform(-.006, .006)]); v = way(c); q = np.array([-v[1], v[0]]); e = .55 + .45 * np.sin(np.pi * (i + .5) / m); t0, t1 = T * .62 * e * r.uniform(.7, 1.15), T * .80 * e * r.uniform(.6, 1.35); w = W / m * .62
            d.fill([(*(c - v * t0), 1), tuple(c - v * t0 * .35 + q * w), tuple(c + v * t1 * .25 + q * w * .95), (*(c + v * t1), 1), tuple(c + v * t1 * .25 - q * w * .95), tuple(c - v * t0 * .35 - q * w)], col, soft=soft * .55, alpha=alpha * .82)
    return
    for x, W, T in blocks:
        c = np.array([x, z(x)]); v = c - o; v = v / np.hypot(*v); v = np.array([v[0] * .55, -abs(v[1]) - .45]); v /= np.hypot(*v); u = np.array([-v[1], v[0]]); m = max(1, int(round(W / .022))); up, lo = [], []
        for i in range(m):
            a, b = [(2 * (i + k) / m - 1) * W / 2 for k in (0, 1)]; j = (b - a) * .12; t0, t1 = T * r.uniform(.36, .60), T * r.uniform(.40, .72); w = v * T * .10; up += [c + u * (a + j) - v * t0 + w, c + u * (b - j) - v * t0 * r.uniform(.8, 1.1)]; lo += [c + u * (a + j) * .97 + v * t1 * r.uniform(.8, 1.1), c + u * (b - j) * .97 + v * t1]
        d.fill([tuple(k) for k in up + lo[::-1]], col, closed=False, soft=soft, alpha=alpha)


def mirror(q): return [(-v[0], *v[1:]) for v in q]


def comb(d, hue, whorl, tips, cast=None, top=.60, sp=.46, **k):
    """A fringe. tips: (x, z, half width, sway, tone, where its left and right line begin, lines inside), the lowest lock first."""
    wx, wz = whorl
    for x, z, w, sway, tone, e, lines in tips:
        u = x - wx; a = abs(u); hi = top - .30 * a ** 1.6; strand(d, [(wx + u * .10, wz), (wx + u * .55, hi - .055), (wx + u * .90, .5 * (hi + z) + .030), (x + sway, z + .100), (x, z)], w, hue, sp=sp, pw=1.45, r0=.30, full=.55, tone=tone, edge=e, lines=lines, cast=cast, **k)
