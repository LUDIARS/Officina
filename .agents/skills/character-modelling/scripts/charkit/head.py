"""A head in one piece: skull, face with loops around eyes and mouth, mouth cavity, neck. Plus eyes, lashes, brows, teeth and ears
that follow it. Everything is driven by numbers read off the front and side drawing; references/shape.md says what each one does."""
import numpy as np
from scipy.interpolate import LinearNDInterpolator
from scipy.spatial import cKDTree
from .atlas import blend
from .mesh import Net, bump, curve, spread, step, unit, window

DEFAULT = dict(
    eye_z=1.20, crown_z=1.375, neck=(0, .018, .0365, .0355), neck_z=(1.085, 1.040),          # neck: x, y, half width, half depth
    half=.104, front=.098, back=.118, middle=.010,                                          # at eye height; middle = y of the head's axis
    jaw=[(0, 0, -.088, 1.100), (14, .0100, -.086, 1.1005), (30, .0270, -.077, 1.1040), (48, .0510, -.056, 1.1130), (66, .0725, -.028, 1.1280), (84, .0860, .000, 1.1490),
         (105, .084, .038, 1.158), (140, .052, .086, 1.150), (180, 0, .100, 1.146)],         # angle from the front, half width, y, z of the lower edge
    cheek=2.3, flat=.88,                                                                     # cheek: higher is rounder; flat: lower is a flatter face front
    nose=(1.163, .0135, .0065), nose_w=.0055,                                                # z of the tip, how far out, height of the bump
    bridge=.0045, cheekbone=.0036, temple=.0035, chin_out=.0030,                              # the profile: root of the nose in, cheek out, side of the eye in, chin out
    eye=(.0455, 1.198, .0255, .0225, .0200), tilt=.06,                                       # x, z, half width, up, down
    lids=(.92, .80, .95), peak=0.,                                                           # roundness of corner, upper and lower lid (lower is squarer); peak: + puts the highest point outwards
    socket=.0035, eye_radius=.060, eye_depth=.0027,
    iris=(.0185, .0240), iris_shift=(-.0010, .0030),
    mouth=(1.1345, .0150, .0012), lip=.0016,                                                 # z, half width, how far the corners rise
    brow=(.0455, 1.243, .025, .004, .0021), brow_form=(.55, 1., .9, .3),                     # x, z, half width, arch, half thickness; share of the thickness from the inner to the outer end
    ear=(1.185, .024, .014),                                                                 # z, half height, half depth
)
# three faces to start from. Copying one of them unchanged gives sisters: move jaw, eyes and mouth away from it
FACES = dict(
    even={},
    slim=dict(cheek=1.95, half=.099, jaw=[(0, 0, -.088, 1.093), (14, .0080, -.086, 1.0937), (30, .0215, -.078, 1.0975), (48, .0425, -.058, 1.1085), (66, .0650, -.030, 1.1260), (84, .0810, .000, 1.1480), (105, .081, .038, 1.158), (140, .051, .086, 1.150), (180, 0, .100, 1.146)],
              eye=(.0435, 1.202, .0245, .0165, .0155), tilt=.17, iris=(.0165, .0188), iris_shift=(-.0008, .0025), nose=(1.161, .0130, .0070), mouth=(1.1300, .0165, .0006), brow=(.0440, 1.2365, .0250, .0025, .0019), eye_depth=.0042),
    round=dict(cheek=3.0, half=.108, jaw=[(0, 0, -.087, 1.107), (14, .0135, -.0855, 1.1073), (30, .0345, -.075, 1.1095), (48, .0590, -.053, 1.1165), (66, .0790, -.025, 1.1300), (84, .0900, .002, 1.1490), (105, .086, .038, 1.158), (140, .053, .086, 1.150), (180, 0, .100, 1.146)],
               eye=(.0490, 1.190, .0255, .0250, .0215), tilt=-.05, iris=(.0200, .0262), iris_shift=(-.0015, .0032), nose=(1.160, .0090, .0055), mouth=(1.1365, .0125, .0016), brow=(.0490, 1.240, .0220, .0050, .0024)))
HEIGHTS = dict(eye_z=None, crown_z=None, neck_z=(0, 1), nose=(0,), eye=(1,), mouth=(0,), brow=(1,), ear=(0,)); PURE = ('cheek', 'flat', 'tilt', 'lids', 'peak', 'brow_form')


def scaled(size, eye_z, face='even', **change):
    """Numbers for a head of another size: size 1 is 0.275 m from chin to crown, sensible from .8 to 1.25. eye_z is the new height of the eyes.
    `change` is given in the finished size and height. Head(**scaled(.93, 1.32, 'slim', tilt=.1))"""
    s = {**DEFAULT, **FACES[face]}; z = lambda v: eye_z + (v - DEFAULT['eye_z']) * size; out = {}
    for k, v in s.items():
        if k in PURE:
            out[k] = v
        elif k == 'jaw':
            out[k] = [(a, w * size, y * size, z(h)) for a, w, y, h in v]
        elif k in HEIGHTS:
            out[k] = z(v) if HEIGHTS[k] is None else tuple(z(q) if i in HEIGHTS[k] else q * size for i, q in enumerate(v))
        else:
            out[k] = tuple(q * size for q in v) if isinstance(v, tuple) else v * size
    return {**out, **change}


# columns of the head, degrees from the front: close together where the face is
COLUMNS = [0, 7, 14.5, 23, 32, 41.5, 51, 62, 74, 87, 100, 114, 128, 142, 156, 168, 180]
EYE_LOOPS = ((1.42, 0, .18), (1.16, 0, .62), (1.0, -.0006, 1), (.985, .0017, 1), (1.06, .0075, 1))           # size, depth, share of a lid's movement
LIP_LOOPS = ((1.45, .0075, .0080, 0, .45), (1.16, .0032, .0034, 0, .93), (1., .00015, .00015, -.0002, 1), (.97, .0001, .0001, .003, 1),
             (.90, .0040, .0040, .009, 1), (.88, .0060, .0070, .022, 1))                                      # width, up, down, depth, share
# mouth shapes: half width, up, down (metres, at a mouth of 15 mm half width), corners up, lips forward, chin follows
MOUTHS = dict(aa=(.0155, .0050, .0190, -.0005, 0, .45), ih=(.0190, .0025, .0060, .0010, 0, .1), ou=(.0080, .0040, .0060, 0, .0030, .15),
              ee=(.0175, .0035, .0105, .0005, 0, .25), oh=(.0112, .0065, .0135, -.0005, .0022, .35))


def border(w, h):
    """Angles for the vertices of `window`, as seen from the front: 0 on the side with the higher column, 90 on top."""
    p = [(c / w * 2 - 1, 1) for c in range(w)] + [(1, 1 - 2 * r / h) for r in range(h)] + [(1 - 2 * c / w, -1) for c in range(w)] + [(-1, 2 * r / h - 1) for r in range(h)]
    p = np.array(p)
    return np.arctan2(p[:, 1], p[:, 0])


class Head:
    def __init__(self, **spec):
        s = self.s = {**DEFAULT, **spec}
        self.jaw = curve(s['jaw'])
        th = np.radians(np.linspace(0, 88, 100)); r = np.linspace(-1, .7, 160)
        g = np.array([self.base(th, np.full(len(th), q)) for q in r])
        self._inverse = LinearNDInterpolator(g[..., [0, 2]].reshape(-1, 2), np.stack(np.meshgrid(th, r), -1).reshape(-1, 2))

    # ---- the form -------------------------------------------------------------------------------------------------------
    def base(self, th, r):
        """Smooth head without features. th: angle from the front (any sign), r: 1 crown, 0 eye height, -1 lower edge of the jaw."""
        s = self.s; th, r = np.broadcast_arrays(np.asarray(th, float), np.asarray(r, float))
        sn, cs = np.sin(th), np.cos(th); p = lambda q, e: np.sign(q) * np.abs(q) ** e
        lx = s['half'] * p(sn, .96); ly = s['middle'] - np.where(cs > 0, (s['front'] + s['middle']) * p(cs, s['flat']), (s['back'] - s['middle']) * p(cs, .98))
        up = np.clip(r, 0, 1) * np.pi / 2; c = np.cos(up) ** .84
        x, y, z = lx * c, s['middle'] + (ly - s['middle']) * c, s['eye_z'] + (s['crown_z'] - s['eye_z']) * np.sin(up)
        J = self.jaw(np.degrees(np.abs((th + np.pi) % (2 * np.pi) - np.pi))); jx = J[..., 0] * np.sign(sn)
        t = np.clip(-r, 0, 1); e = 1 - t ** s['cheek']; low = r < 0
        return np.stack([np.where(low, jx + (lx - jx) * e, x), np.where(low, J[..., 1] + (ly - J[..., 1]) * e, y),
                         np.where(low, s['eye_z'] + (J[..., 2] - s['eye_z']) * t, z)], -1)

    def features(self, x, z):
        """How far the face comes forward at a place seen from the front: nose, sockets, cheeks, lips, chin."""
        s = self.s; nz, out, tall = s['nose']; ax = np.abs(x); ex, ez, rx, up, dn = s['eye']; mz, mw, _ = s['mouth']
        f = out * bump(x, s['nose_w']) * np.where(z > nz, bump(z - nz, tall * 1.5), bump(z - nz, tall * .42))
        f = f + .0016 * bump(x, .0055) * bump(z - nz - .022, .016)
        f = f - s['socket'] * bump(ax - ex * .88, rx * .95) * bump(z - ez, (up + dn) * .55)
        f = f + .0017 * bump(ax - ex * 1.15, .020) * bump(z - (ez - .036), .012)
        f = f + s['lip'] * bump(x, mw * .9) * (bump(z - mz - .0035, .0030) + .8 * bump(z - mz + .0045, .0032))
        low = s['jaw'][0][3]; k = s['half'] / .104
        f = f - s['bridge'] * bump(x, .0135 * k) * bump(z - (ez + .002), .013 * k) + s['cheekbone'] * bump(ax - .054 * k, .019 * k) * bump(z - (ez - .037 * k), .015 * k)
        f = f - s['temple'] * bump(ax - .083 * k, .016 * k) * bump(z - (ez + .004), .015 * k) - .0016 * bump(x, .011) * bump(z - (mz - .0085), .0042)
        return f + s['chin_out'] * bump(x, .013 * k) * bump(z - (low + .011 * k), .0085 * k)

    def at(self, x, z, lift=0.):
        """Point on the face seen from the front at (x, z), moved out by lift."""
        x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
        q = self._inverse(np.abs(x), z)
        return np.stack([x, self.base(q[..., 0], q[..., 1])[..., 1] - self.features(x, z) - lift, z], -1)

    def lid(self, a, grow=1.):
        """Edge of the left eye opening at angle a (0 outer corner, 90 top, 180 inner corner). Returns x, z."""
        ex, ez, rx, up, dn = self.s['eye']; (pc, pu, pd), lean = self.s['lids'], self.s['peak']; c, s = np.cos(a), np.sin(a)
        x = rx * grow * np.sign(c) * np.abs(c) ** pc
        h = np.where(s > 0, up, -dn) * np.abs(s) ** np.where(s > 0, pu, pd) * grow * np.where(s > 0, 1 + lean * c * np.abs(s), 1)
        return ex + x, ez + h + self.s['tilt'] * x

    def lips(self, a, half, up, down, corner):
        """Edge of the mouth opening. a: 0 left corner, 90 top."""
        c, s = np.cos(a), np.sin(a); x = half * np.sign(c) * np.abs(c) ** .9
        return x, self.s['mouth'][0] + corner * (x / half) ** 2 + np.where(s > 0, up, -down) * np.abs(s) ** .9

    # ---- the mesh ------------------------------------------------------------------------------------------------------
    def build(self):
        s = self.s; h = np.radians(COLUMNS); th = np.r_[h, 2 * np.pi - h[1:-1][::-1]]; n = len(th)
        ex, ez, rx, up, dn = s['eye']; mz, mw, mc = s['mouth']; chin = s['jaw'][0][3]
        ztop, zbot = ez + up * 1.42, ez - dn * 1.45
        z = np.array([ztop + .034, ztop + .016, ztop, ez + up * .72, ez, ez - dn * .72, zbot, (zbot + mz) / 2 + .002, mz + .0075, mz, mz - .0075])
        r = np.where(z > s['eye_z'], np.arcsin(np.clip((z - s['eye_z']) / (s['crown_z'] - s['eye_z']), 0, 1)) * 2 / np.pi, (z - s['eye_z']) / (s['eye_z'] - chin))
        rows = np.r_[.93, .80, .66, .54, r, r[-1] * .42 - .58, -1]; nr = len(rows); eye_row, mouth_row = 6, 12
        R, Th = np.meshgrid(rows, th, indexing='ij'); ids = np.arange(nr * n).reshape(nr, n)
        # settle the loops: window borders take the shape of the outer eye and lip loop, the rest follows evenly
        el, ecells = window(ids, eye_row, eye_row + 4, 2, 6); ml, mcells = window(ids, mouth_row, mouth_row + 2, n - 2, n + 2)
        er = ids[el // n, (-(el % n)) % n]; ea, ma = border(4, 4), border(4, 2); known, val = [], []
        def pin(i, x, z):
            q = self._inverse(np.abs(x), z); known.extend(i.tolist()); val.extend(np.c_[np.where(x < 0, -q[:, 0], q[:, 0]), q[:, 1]].tolist())
        x, z = self.lid(ea, EYE_LOOPS[0][0]); pin(el, x, z); pin(er, -x, z)
        x, z = self.lips(ma, mw * LIP_LOOPS[0][0], *LIP_LOOPS[0][1:3], mc); pin(ml, x, z)
        flat = np.stack([np.where(Th > np.pi, Th - 2 * np.pi, Th), R], -1).reshape(-1, 2); inner = set(known)
        fixed = [i for i in range(nr * n) if i not in inner and (i // n < eye_row - 2 or i // n == nr - 1 or 8 < i % n < n - 8 or i % n == 0)]
        known += fixed; val += flat[fixed].tolist()
        grid = np.array([[ids[i, c], ids[i + 1, c], ids[i + 1, (c + 1) % n], ids[i, (c + 1) % n]] for i in range(nr - 1) for c in range(n)])
        q = spread(nr * n, grid, known, val)                       # the jump of a full turn at the back of the head lies between pinned vertices
        P = self.base(q[:, 0], q[:, 1]); a = np.abs(q[:, 0]); P[:, 1] -= self.features(P[:, 0], P[:, 2]) * step(np.radians(80), np.radians(60), a)
        net = Net(); net.add(P.reshape(nr, n, 3))
        H = s['half']; skip = ecells | {(i, n - 1 - c) for i, c in ecells} | mcells; lay = lambda t, r: (t * H, -r * H * (1.45 if r > 0 else .95))
        for i in range(nr - 1):                                    # chart: a cylinder, seam at the back of the head
            for c in range(n):
                if (i, c) not in skip:
                    f = [ids[i, c], ids[i + 1, c], ids[i + 1, (c + 1) % n], ids[i, (c + 1) % n]]; t = q[f].copy()
                    t[:, 0] += 2 * np.pi * (t[:, 0] < t[:, 0].max() - 3)
                    net.f.append(f); net.t.append([lay(*k) for k in t])
        crown = net.add([[0, s['middle'], s['crown_z']]])[0]
        for c in range(n):
            f = [ids[0, c], ids[0, (c + 1) % n]]; t = q[f].copy(); t[:, 0] += 2 * np.pi * (t[:, 0] < t[:, 0].max() - 3)
            u = [lay(*t[0]), lay(*t[1])]; net.f.append([crown, *f, f[1]]); net.t.append([lay(t[:, 0].mean(), 1.), *u, u[1]])
        self.loops = {}
        for side, sign, loop in (('left', 1, el), ('right', -1, er)):
            L = [loop]
            for grow, deep, _ in EYE_LOOPS[1:]:
                x, z = self.lid(ea, grow); p = self.at(x, z, -deep); p[:, 0] *= sign; L.append(net.add(p, np.c_[np.sin(ea), np.cos(ea), np.full(16, {-.0006: 1., .0017: 1.3}.get(deep, 1.45 if deep else 0.))]))
            net.skin(np.array(L), uv0=(.72 + .2 * (sign < 0), .30)); self.loops[side] = L
        L = [ml]
        for i, (w, u, d, deep, _) in enumerate(LIP_LOOPS[1:]):
            x, z = self.lips(ma, mw * w, u, d, mc); L.append(net.add(self.at(x, z, -deep), np.tile((0, 0, (0, 1, 2, 3, 3)[i]), (12, 1))))
        net.skin(np.array(L), uv0=(.72, .42)); self.bag = net.cap(L[-1], uv0=(.80, .55), attr=(0, 0, 3)); self.loops['lips'] = L
        nx, ny, nw, nd = s['neck']; zt, zb = s['neck_z']; J = net.points()[ids[-1]]; circle = np.c_[nw * np.sin(th), -nd * np.cos(th)]
        under = [ids[-1]]
        for k, drop in ((.10, -.0035), (.40, -.002), (.78, 0)):
            p = J * (1 - k) + np.c_[circle + [nx, ny], np.full(n, zt + .006)] * k; p[:, 2] += drop * np.clip(np.cos(th) * 1.3 + .2, 0, 1); under.append(net.add(p))
        for z in np.linspace(zt, zb, 4):
            under.append(net.add(np.c_[circle * (1 + .10 * step(zt - .02, zb, z)) + [nx, ny], np.full(n, z)]))
        net.skin(np.array(under), uv0=(0, .42))
        self.net, self.ids, self.ea, self.ma, self.F = net, ids, ea, ma, np.array(net.f)
        return net

    # ---- expressions ---------------------------------------------------------------------------------------------------
    def _move(self, loops, target, reach, lock):
        """Loops go to new places seen from the front; the skin between follows, and all of it stays on the surface of the face."""
        P = self.net.points(); n = len(P); known = np.concatenate(loops); val = np.vstack(target) - P[known][:, [0, 2]]
        mid = P[known].mean(0); far = (np.hypot(P[:, 0] - mid[0], P[:, 2] - mid[2]) > reach) | (P[:, 1] > self.s['middle'] - .48 * (self.s['front'] + self.s['middle'])) | lock(P); far[known] = False; far = np.flatnonzero(far)
        d = spread(n, self.F, np.r_[known, far], np.vstack([val, np.zeros((len(far), 2))]))
        m = np.abs(d).max(1) > 1e-7; out = np.zeros((n, 3))
        y = self.at(P[m, 0] + d[m, 0], P[m, 2] + d[m, 1])[:, 1] - self.at(P[m, 0], P[m, 2])[:, 1]
        out[m] = np.c_[d[m, 0], np.where(np.isfinite(y), y, 0), d[m, 1]]
        return out

    def eyelids(self, close=1., line=-.5, bend=1., wide=0., squeeze=0.):
        """Left eye. close: 1 shut. line: where the lids meet, -1 lower edge, 1 upper edge. bend: curve of the closed line, negative is a
        smiling eye. wide: upper lid up. squeeze: lower lid up."""
        ex, ez, rx, up, dn = self.s['eye']; out = []; sn = np.sin(self.ea); top = sn > 0
        for g, _, k in EYE_LOOPS:
            x, z = self.lid(self.ea, g); u = np.clip((x - ex) / (rx * g), -1, 1)
            shut = ez + self.s['tilt'] * (x - ex) + (up if line > 0 else dn) * line + bend * dn * .42 * (u ** 2 - .35)
            shut = shut + np.where(top, 1, -1) * np.abs(sn) * (-.0004 if g <= 1 else (g - 1) * .010)
            z = z + (shut - z) * close * k + np.abs(sn) * k * np.where(top, wide * up, squeeze * dn - wide * dn * .35)
            out.append(np.c_[x, z])
        return self._move(self.loops['left'], out, rx * 2.6, lambda P: P[:, 0] < .004)

    def mouth(self, half, up, down, corner=0., forward=0., chin=0.):
        s = self.s; mz, mw, mc = s['mouth']; k = mw / .015; half, up, down, corner, forward = (v * k for v in (half, up, down, corner, forward)); out = []
        for w, u, d, _, g in LIP_LOOPS:
            a = np.c_[self.lips(self.ma, mw * w, u, d, mc)]; b = np.c_[self.lips(self.ma, half * w, u + up, d + down, mc + corner)]; out.append(a + (b - a) * g)
        L = self.loops['lips']; d = self._move(L, out, .060, lambda P: P[:, 2] > s['nose'][0] - .002); P = self.net.points(); d[self.bag] = d[L[-1]].mean(0)
        w = step(mz - .002, mz - .018, P[:, 2]) * step(.075, .020, np.hypot(P[:, 0], (P[:, 1] + s['front']) * .8)) * (P[:, 2] > s['neck_z'][0] - .01); w[np.concatenate(L[1:])] = 0
        d[:, 2] -= w * down * chin
        d[:, 1] -= forward * bump(P[:, 0], mw * .9) * bump(P[:, 2] - mz, .011) * (P[:, 1] < 0)
        return d

    def expressions(self):
        """{name: movement of every vertex}. Names follow the presets of VRM 1.0."""
        one = dict(blink=self.eyelids(1., -.50, 1.), smile=self.eyelids(1., -.10, -1.25), wide=self.eyelids(0, wide=.20), soft=self.eyelids(.28, -.5, .6, squeeze=.15), angry=self.eyelids(.20, -.3, .2))
        P = self.net.points(); gap, i = cKDTree(P).query(P * [-1, 1, 1])
        assert gap.max() < 1e-6, f'the head is not symmetrical: {gap.max():.6f} m'
        flip = lambda d: d[i] * [-1, 1, 1]; both = {k: v + flip(v) for k, v in one.items()}
        out = dict(blink=both['blink'], blinkLeft=one['blink'], blinkRight=flip(one['blink']), **{k: self.mouth(*m) for k, m in MOUTHS.items()})
        out['happy'] = both['smile'] + self.mouth(.0190, .0010, .0095, .0038, 0, .2)
        out['angry'] = both['angry'] + self.mouth(.0140, .0004, .0012, -.0032)
        out['sad'] = both['soft'] * .8 + self.mouth(.0125, .0003, .0010, -.0026)
        out['relaxed'] = both['soft'] + self.mouth(.0165, 0, 0, .0022)
        out['surprised'] = both['wide'] + self.mouth(.0090, .0050, .0100, 0, .0010, .3)
        return out

    # ---- what sits on it -----------------------------------------------------------------------------------------------
    def eye_centre(self):
        """Centre, radius and direction of the left eyeball. The eyes look slightly outward, like the face does there."""
        ex, ez = self.s['eye'][:2]; R = self.s['eye_radius']; out = unit([.20, -1, 0.])
        return self.at(ex, ez) - out * (R + self.s['eye_depth']), R, out

    def eyeballs(self):
        """White and iris. Both follow the curve of the face just behind the lids, so no deep wall shows from the side. The white keeps still,
        the iris turns with the eye bone."""
        ex, ez, rx, up, dn = self.s['eye']; iw, ih = self.s['iris']; sx, sz = self.s['iris_shift']; deep = self.s['eye_depth']
        def bowl(depth, w, h, dx, dz, rings, n=20):
            net = Net(); a = np.arange(n) * 2 * np.pi / n; on = lambda u, v: self.at(ex + dx + u, ez + dz + v, -depth)
            rows = [net.add(on(w * k * np.cos(a), h * k * np.sin(a)), np.c_[k * np.cos(a), k * np.sin(a)]) for k in rings]
            m = net.add(on(np.zeros(1), np.zeros(1)))[0]; f = lambda k, j: (k * w * np.cos(a[j % n]), -k * h * np.sin(a[j % n]))
            for j in range(n):
                i = (j + 1) % n; net.f.append([m, rows[0][j], rows[0][i], rows[0][i]]); net.t.append([(0, 0), f(rings[0], j), f(rings[0], j + 1), f(rings[0], j + 1)])
                for r in range(len(rings) - 1):
                    net.f.append([rows[r][j], rows[r + 1][j], rows[r + 1][i], rows[r][i]]); net.t.append([f(rings[r], j), f(rings[r + 1], j), f(rings[r + 1], j + 1), f(rings[r], j + 1)])
            return net
        room = deep - EYE_LOOPS[3][1]                                       # a shut lid has to pass in front of the iris
        if room < .0004:
            print(f'note: the shut lid and the iris are only {room * 1000:.1f} mm apart. Raise eye_depth.')
        return bowl(deep + .0019, rx * 1.10, (up + dn) / 2 * 1.10, 0, (up - dn) / 2, (.35, .7, 1)), bowl(deep, iw, ih, sx, sz, (.3, .62, .9, 1))

    def masks(self, P, A):
        """Where the painter of the face finds things, each from 0 to 1: edge (the rim of the lids), wall (between rim and eyeball), lip, inside."""
        eye = P[:, 2] > (self.s['eye'][1] + self.s['mouth'][0]) / 2; a = A[:, 2]; near = P[:, 1] < self.s['middle']
        return dict(edge=step(.72, .95, a) * step(1.18, 1.05, a) * eye * near, wall=step(1.05, 1.2, a) * eye * near, lip=step(.70, .92, a) * (a < 1.5) * ~eye, inside=step(1.2, 1.9, a) * ~eye)

    def strip(self, base, moves, half, lift, rise, turn=None):
        """Flat tube on a row of points that brings its own movements: lashes and brows. half: half height per point. rise: direction of its
        height. turn: {expression: how far the tube folds over, 2 = upside down}, for lashes that point down when the eye is shut."""
        base = np.asarray(base, float); n = len(base); w = np.broadcast_to(half, n)[:, None]; rise = np.broadcast_to(rise, (n, 3)); net = Net()
        section = ((-.15, 0), (0, 1), (1.9, .9), (1.7, 0))
        ids = np.array([net.add(base + rise * w * a + np.array([0, -1, 0]) * (lift * f + .0002), np.c_[np.linspace(0, 1, n), np.full(n, a)]) for a, f in section]).T
        net.skin(ids); net.cap(ids[0]); net.cap(ids[-1])
        up = np.vstack([rise * w * max(0, a) for a, _ in section] + [rise[:1] * w[0], rise[-1:] * w[-1]])
        pick = np.r_[np.tile(np.arange(n), 4), 0, n - 1]
        return net, {k: d[pick] - up * (turn or {}).get(k, 0) for k, d in moves.items()}

    def lash(self, moves, half=.0026, wing=.0060):
        """Upper lash line of the left eye, on the edge of the lid, so it opens and shuts with it."""
        top = np.flatnonzero(np.sin(self.ea) >= -1e-9); ids = self.loops['left'][2][top[np.argsort(-self.ea[top])]]; n = len(ids); t = np.linspace(0, 1, n)
        base = self.net.points()[ids].copy(); base[-1] += [wing * .75, .0012, -wing * .15]
        rise = unit(np.c_[np.interp(t, [0, 1], [-.1, .45]), np.zeros(n), np.ones(n)])
        return self.strip(base, {k: d[ids] for k, d in moves.items()}, half * np.interp(t, [0, .2, .6, .9, 1], [.25, .75, 1., 1.1, .35]), .0013, rise, dict(blink=1.9, blinkLeft=1.9, happy=.6, relaxed=.4, sad=.3))

    def carry(self, points, moves, near=4):
        """Movements of the face at places that are no vertices of it, for lines that lie on the skin."""
        d, i = cKDTree(self.net.points()).query(points, near); k = 1 / (d + 1e-5) ** 2; k /= k.sum(1, keepdims=True)
        return {n: (m[i] * k[..., None]).sum(1) for n, m in moves.items()}

    def flicks(self, moves, where=(.72, .84, .95), length=.0085, half=.0013, lean=.35):
        """Pointed lashes at the outer end of the upper lash line. where: 0 inner, 1 outer corner. They turn down with the lid."""
        out = []; top = np.radians(180 * (1 - np.asarray(where)))
        for i, a in enumerate(top):
            x, z = self.lid(a); root = self.at(x, z + half * .6, .0008); d = unit([np.cos(a) * .9 + .35, .10, np.sin(a) * .55 + lean]); k = self.carry(root[None], moves); t = np.array([0, .5, 1.])[:, None]
            base = root + d * length * (.75 + .25 * i / max(1, len(top) - 1)) * t; down = np.array([0, 0, -2 * d[2] * length]) * t
            shut = dict(blink=.95, blinkLeft=.95, happy=.9, relaxed=.3, sad=.25)
            out.append(self.strip(base, {n: m + down * shut.get(n, 0) for n, m in k.items()}, half * np.array([1, .8, .12]), .0009, [-d[2], 0, d[0]]))
        return out

    def crease(self, moves, grow=1.30, span=(28, 150), half=.0007, n=9):
        """The line of the folded upper lid, a thin form of its own, so that it stays sharp and can move."""
        a = np.radians(np.linspace(span[1], span[0], n)); x, z = self.lid(a, grow); base = self.at(x, z, .0001); u = np.linspace(-1, 1, n); calm = {}
        for name, m in self.carry(base, moves).items():                          # a fold keeps one even curve whatever single vertices of the lid do
            dx, dz = (np.polyval(np.polyfit(u, m[:, c], 2), u) for c in (0, 2)); calm[name] = self.at(x + dx, z + dz, .0001) - base if np.abs(m).max() > 1e-6 else m * 0
        return self.strip(base, calm, half * np.interp(np.linspace(0, 1, n), [0, .3, .8, 1], [.2, 1, .9, .2]), .0006, [0, 0, 1.])

    def lower_lash(self, moves, span=(-12, -78), half=.0009, n=7):
        """A short dark line under the outer half of the eye."""
        a = np.radians(np.linspace(span[1], span[0], n)); x, z = self.lid(a, 1.02); base = self.at(x, z, .0005)
        return self.strip(base, self.carry(base, moves), half * np.interp(np.linspace(0, 1, n), [0, .6, 1], [.2, 1, .5]), .0006, [0, 0, -1.])

    BROWS = dict(happy=(.0035, 0, 1), angry=(-.0055, .38, .2), sad=(-.0005, -.38, .3), surprised=(.0085, 0, 1.4), relaxed=(.0015, -.05, 1), blink=(-.001, 0, 1))  # up, tilt, arch

    def brow(self, n=7):
        x0, z0, hw, arch, th = self.s['brow']; u = np.linspace(-1, 1, n); rest = None; moves = {}
        for k, (up, tilt, a) in dict(rest=(0, 0, 1), **self.BROWS).items():
            p = self.at(x0 + hw * u, z0 + up + tilt * hw * u + a * arch * (1 - (u - .15) ** 2) - .002 * u, -.0004)
            if rest is None:
                rest = p
            else:
                moves[k] = p - rest
        return self.strip(rest, moves, th * np.interp(u, [-1, -.6, .3, 1], self.s['brow_form']), .0010, [0, 0, 1.])

    TEETH = dict(ou=.0045, oh=.0028, ih=.0010)                              # the lip covers them when the mouth is small; the skull doesn't move, this is a cheat

    def teeth(self):
        mz, mw, _ = self.s['mouth']; x = np.linspace(-.8, .8, 9) * mw; net = Net(); rows = []
        for z, deep in ((.0005, .0052), (.0045, .0050), (.0045, .0075)):
            p = self.at(x, mz + z, -deep); p[:, 1] += (x / mw) ** 2 * .004; rows.append(net.add(p))
        net.skin(np.array(rows), wrap=False); k = mw / .015
        return net, {n: np.tile([0, 0, v * k], (net.n, 1)) for n, v in self.TEETH.items()}

    def tongue(self):
        mz, mw, _ = self.s['mouth']; c = self.at(0, mz - .0125, -.0160); net = Net(); a = np.arange(10) * 2 * np.pi / 10; rows = []
        for k, y in ((1, .0), (.85, -.0042), (.45, -.0062)):
            rows.append(net.add(c + np.c_[mw * .62 * k * np.cos(a), np.full(10, y), .0062 * k * np.sin(a)]))
        net.skin(np.array(rows)); net.cap(rows[-1])
        return net

    def ear(self):
        """Left ear: a dish on a short stem."""
        z0, h, d = self.s['ear']; p = self.base(np.radians(95), (z0 - self.s['eye_z']) / (self.s['eye_z'] - self.s['jaw'][0][3])); a = np.arange(12) * 2 * np.pi / 12; net = Net(); rows = []
        for i, (k, o) in enumerate(((.55, -.006), (.85, .000), (1., .006), (1., .0095), (.80, .0100), (.52, .0055))):
            zz = h * k * np.cos(a) * np.where(np.cos(a) > 0, 1, .9); yy = d * k * np.sin(a) * (1 + .25 * np.cos(a))
            rows.append(net.add(np.c_[p[0] + o + .35 * yy, p[1] + .006 + yy - .12 * zz, z0 + zz], np.tile((k, 0, float(i > 3)), (12, 1))))
        net.skin(np.array(rows)); net.cap(rows[-1], attr=(0, 0, 1.))
        return net


def wet_eye(o, u, v, sky, glow, lid=.86):
    """Glazes over a painted iris, before the small bright lights: the sky in its upper half, cut by the lid and by a bow below, light that gathers
    under the pupil, where it leaves the eye again, and a thin lit rim at the bottom. u, v: -1 to 1 across the iris, v up. Quiet on purpose: seen from
    afar only the eye looks deeper."""
    r = np.hypot(u, v); bow = v - .16 - .22 * u ** 2; o = blend(o, sky, .34 * step(0, .10, bow) * step(lid, lid - .25, v) * step(.90, .78, r))
    o = blend(o, glow, .55 * np.exp(-((u / .52) ** 2 + ((v + .56) / .24) ** 2)) * step(.92, .80, r)); return blend(o, glow, .50 * step(.80, .84, r) * step(.93, .89, r) * step(-.35, -.75, v))


def soft_mouth(o, x, up, half, lips, line, front=1.):
    """A closed mouth as a hand draws it: no even line but one that is strong in the middle and thins out, a breath of colour on both lips, the lower one
    wider, and a small broken light on it. x: from the middle, up: height over the seam, half: half width of the mouth, all in metres."""
    k = np.clip(np.abs(x) / half, 0, 1.4); tint = lambda y, h: np.exp(-((up - y) / h) ** 2) * step(1.05, .35, k)
    o = blend(o, lips, front * (.30 * tint(half * .14, half * .16) + .46 * tint(-half * .22, half * .22))); o = blend(o, line, front * .55 * step(half * .085, half * .02, np.abs(up)) * step(.95, .25, k))
    spark = step(.17, .11, np.abs(k * np.sign(x) - .12)) + .7 * step(.06, .03, np.abs(k * np.sign(x) + .22)); return blend(o, np.ones(3), front * .55 * np.clip(spark, 0, 1) * step(half * .07, half * .03, np.abs(up + half * .26)))
