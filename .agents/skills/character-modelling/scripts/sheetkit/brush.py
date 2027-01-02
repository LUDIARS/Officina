"""The eye and the brow of the brush drawing: bold lines that swell and thin like those of a brush, flat colours, an iris with a dark ring and a
pattern of its own. Places as in look.py: shares of the head height from the middle between the eyes."""
import numpy as np
from ink import curve, ease, even, mix, normal, rgb


class Eye:
    """w: width; tall: height of the opening; rise: how much higher the outer corner lies; iris: half width of the iris, high: its height to its width;
    pattern: 'rays' (long and short rays), 'plume' (fine curved strokes), 'rings' (two rings with cuts between them); weight: of the upper line."""
    def __init__(s, w, tall, dark, mid, light, lash, lid, rise=.05, iris=.27, high=1.22, pattern='rays', weight=1., white='#fffdf8', sit=-.02, hood=.1): s.k = tall / (.69 * w); s.w, s.t, s.rise, s.iris, s.high, s.pattern, s.weight, s.sit, s.hood = w, tall / w, rise, iris, high, pattern, weight, sit, hood; s.dark, s.mid, s.light, s.lash, s.lid, s.white = map(rgb, (dark, mid, light, lash, lid, white))


def swell(p, q, w, ink, a=.25, b=.35, peak=.5, least=.06, **k):
    """A stroke of the brush: pressed in the middle, lifted at the ends."""
    q = even(curve(q) if not isinstance(q, np.ndarray) else q, 70); t = np.linspace(0, 1, 70); v = least + (1 - least) * ease(0, peak, t) * (1 - ease(peak, 1, t) ** 1.15); v = v * (1 + .07 * np.sin(t * 23 + len(q)) + .05 * np.sin(t * 51)); p.stroke(q, w * v / 1.35, ink, None, raw=True, keep=False, **k)


def eye(d, E, x, z, out):
    p, h, w = d.p, d.h, E.w * d.h; t = E.t; lw = d.line; M = lambda q: [(v[0] * w, (v[1] + E.rise * (v[0] + .45)) * w, *v[2:]) for v in q]; T = np.linspace(0, 2 * np.pi, 80, endpoint=False)
    with p.shifted(x * h, z * h + d.z - E.rise * .45 * w, out):
        up = curve(M([(-.44, -t * .10), (-.36, t * .24), (-.20, t * .45), (.02, t * .52), (.24, t * .44), (.40, t * .22), (.485, -t * .06)])); low = curve(M([(.485, -t * .06), (.38, -t * .36), (.18, -t * .47), (-.06, -t * .48), (-.28, -t * .38), (-.44, -t * .10)])); white = np.vstack([up, low[1:]]); p.fill(white, E.white)
        with p.inside(white):
            p.fill(np.vstack([up + [0, .03 * w], (up - [0, .17 * t * w])[::-1]]), '#c3bccb')
            rx = E.iris * w; rz = rx * E.high; cx = -.01 * w; cz = (E.sit + E.rise * .44) * w; I = lambda r, k=1.: np.stack([cx + rx * r * np.cos(T), cz + rz * r * k * np.sin(T)], 1)
            p.fill(I(1.), E.dark * .55); R = I(.875); p.fill(R, E.mid)
            with p.inside(R):
                p.fill([(cx - rx, cz - rz * .12), (cx + rx, cz - rz * .12), (cx + rx, cz - rz), (cx - rx, cz - rz)], E.light) if E.pattern != 'rings' else None
                if E.pattern == 'rays':
                    a = np.linspace(0, 2 * np.pi, 33)[:-1]; r = np.where(np.arange(32) % 4 == 0, .84, np.where(np.arange(32) % 2 == 0, .66, .43)); p.fill(np.stack([cx + rx * r * np.sin(a), cz + rz * r * np.cos(a)], 1), mix(E.mid, E.dark, .55))
                elif E.pattern == 'plume':
                    for i in range(20): a = i / 20 * 2 * np.pi; r = np.linspace(.40, .84 if i % 2 else .68, 12); b = a + .55 * (r - .40); q = np.stack([cx + rx * r * np.sin(b), cz + rz * r * np.cos(b)], 1); swell(p, q, lw * 2.0, mix(E.mid, E.dark, .62), peak=.25)
                else:
                    for r0, r1, k in ((.74, .66, .5), (.56, .48, .62)): p.fill(np.vstack([I(r0), I(r0)[:1], I(r1)[:1], I(r1)[::-1]]), mix(E.mid, E.dark, k))
                    for i in range(12): a = (i + .5) / 12 * 2 * np.pi; p.stroke([(cx + rx * r * np.sin(a), cz + rz * r * np.cos(a)) for r in (.70, .86)], lw * 1.1, mix(E.mid, E.dark, .55), None)
                    p.fill(np.vstack([I(.86)[40:], I(.60)[40:][::-1]]), E.light, alpha=.55)
                p.fill(np.vstack([up + [0, .03 * w], (up - [0, .24 * t * w])[::-1]]), E.dark, alpha=.60)
                p.fill(I(.36, 1.05), E.dark * .32)
            p.edge(np.array(I(.94)), lw * .95, E.dark * .40); s = out; p.dot(cx - s * rx * .36, cz + rz * .36, rx * .27, rz * .20, '#ffffff', turn=24 * s); p.dot(cx + s * rx * .40, cz - rz * .48, rx * .12, rz * .085, '#ffffff')
        # the upper line: laid on in one stroke, two hairs leave it at the outer end
        b = E.weight; top = curve(M([(-.50, -t * .16), (-.40, t * .32), (-.21, t * .53 + .030 * b), (.03, t * .60 + .062 * b), (.26, t * .50 + .088 * b), (.43, t * .27 + .085 * b), (.56, t * .05 + .070 * b), (.66, t * .02 + .065)])); back = curve(M([(.66, t * .02 + .065), (.575, -t * .04 + .012), (.525, -t * .20), (.487, -t * .26), (.482, -t * .05)])); p.fill(np.vstack([top, back, up[::-1]]), E.lash)
        swell(p, M([(.34, t * .36 + .08 * b), (.50, t * .30 + .09), (.655, t * .30 + .165)]), lw * 2.6, E.lash, peak=.2, least=.02); swell(p, M([(-.40, t * .22), (-.47, t * .04), (-.515, -t * .18)]), lw * 1.8, E.lash, peak=.3)
        swell(p, low[(low[:, 0] > -.16 * w) & (low[:, 0] < .46 * w)], lw * 2.3, E.lash, peak=.62, least=.04)
        for u in (.14, .24): j = np.argmin(abs(low[:, 0] - u * w)); q = low[j]; swell(p, [tuple(q), tuple(q + [.022 * w, -.035 * w]), tuple(q + [.040 * w, -.085 * w])], lw * 1.5, E.lash, peak=.15, least=.0)
        swell(p, M([(-.33, t * .62 + .07), (-.10, t * .76 + .100), (.14, t * .74 + .120), (.36, t * .50 + .130)]), lw * 1.9, E.lid, peak=.55, least=.03)


def brow(d, c, pts, w, sx=1): q = even(curve(d.at([(sx * u, v) for u, v in pts])), 70); t = np.linspace(0, 1, 70); v = (.55 + .45 * ease(0, .22, t)) * (1 - .88 * ease(.35, 1, t)) * (1 + .06 * np.sin(t * 31)); d.p.stroke(q, d.line * w * v / 1.35, c, None, raw=True)
