// A head with more care in it: a rounder skull, a cheek that runs into a small chin in one curve, a profile that is drawn rather than measured, and
// a net fine enough that its edge stays round when the camera is close. Same interface as Head, so eyes, glasses, hair and sliders work unchanged.
import { Piece } from './mesh.js';
import { bump, clamp, curve, lerp, mix, step } from './math.js';
import { Head } from './head.js';

const DEG = Math.PI / 180, pw = (q, e) => Math.sign(q) * Math.abs(q) ** e;
/** What a file may change, with the start values. Shares of the head height. */
export const HEAD0 = { half: .292, front: .304, back: .395, dome: .70, cheek: .018, bend: 2.5, nose: .021, noseY: -.128, bridge: .009, socket: .008, mouth: .006, mouthY: -.204, lip: .0016, chinOut: .009, temple: .006, high: .050,
  jaw: [[0, 0, .262, -.350], [10, .030, .260, -.3485], [22, .078, .250, -.3345], [36, .140, .226, -.303], [50, .190, .186, -.262], [66, .232, .120, -.210], [84, .258, .030, -.150], [106, .266, -.095, -.103], [140, .190, -.280, -.140], [180, 0, -.335, -.165]] };

export class FineHead extends Head {
  constructor(B, f, sculpt, at) {
    super(B, f, null, at); const q = this.q = { ...HEAD0, ...sculpt.fine.head }, low = f.eyeLine, round = clamp(f.jaw + .15, -1, 1); // the start of the slider is -0.15
    this.half = q.half * f.width; this.front = q.front; this.back = q.back * f.back; this.crown = 1 - .385 * f.eyeLine; this.bend = q.bend + .55 * (f.cheek - .5); this.own = null;
    this.jaw = curve(q.jaw.map(([a, x, z, y]) => { const side = bump(a - 60, 28), tip = Math.exp(-((a / 24) ** 2)); return [a, x * (1 + .16 * round * bump(a - 34, 30)) * (1 + (f.jawW - 1) * side) * (1 + (f.chinW - 1) * tip) * lerp(1, f.width, .8), z, y * low * (1 - .05 * round * tip) - .030 * (f.chin - 1) * 4 * Math.exp(-((a / 40) ** 2))]; })); this.chinY = this.jaw(0)[2];
  }
  plain(th, r) {
    const q = this.q, sn = Math.sin(th), cs = Math.cos(th), lx = this.half * pw(sn, .94), lz = cs > 0 ? this.front * pw(cs, .78) : this.back * pw(cs, .94);
    if (r >= 0) { const up = Math.min(r, 1) * Math.PI / 2, s = Math.sin(up) ** (q.dome + .06), c = Math.cos(up) ** q.dome, g = Math.sin(Math.PI * Math.min(1, s)) ** 2; return [lx * c * (1 + q.high * g), this.crown * s, lz * c * (1 + .030 * g) - .030 * (1 - c)]; }
    const a = Math.abs(((th / DEG + 180) % 360 + 360) % 360 - 180), [jx, jz, jy] = this.jaw(a), t = clamp(-r, 0, 1), e = 1 - t ** this.bend, full = q.cheek * Math.sin(Math.PI * Math.min(1, t * 1.2)) ** 2 * bump(a - 52, 30) * (.5 + this.f.cheek);
    return [(lerp(jx, Math.abs(lx), e) + full) * Math.sign(sn), jy * t, lerp(jz, lz, e) + full * .55];
  }
  feature(x, y, f) {
    const q = this.q, ax = Math.abs(x), ny = q.noseY * f.noseL, tip = f.noseTip * .006, c = this.chinY, out = q.nose * f.noseH, my = q.mouthY; let d = 0;
    d += out * bump(x, .0165 * f.noseW + Math.max(0, y - ny) * .05) * (y > ny + tip ? bump(y - ny - tip, .046) : bump(y - ny - tip, .0150)) + out * .22 * bump(x, .016 * f.noseW) * bump(y - ny - .075, .055);
    d -= q.bridge * bump(x, .055) * bump(y - .012, .050) * f.bridge; d -= q.socket * bump(ax - .155, .085) * bump(y + .004, .070);
    d += .006 * (.5 + f.cheek) * bump(ax - .165, .070) * bump(y + .125, .060);
    d += q.mouth * bump(x, .070) * bump(y - my, .040); d += q.lip * f.lip * bump(x, .034) * (bump(y - my - .011, .009) + .9 * bump(y - my + .013, .010)); d -= .0035 * bump(x, .050) * bump(y - my + .038, .016);
    d += q.chinOut * f.chinOut * bump(x, .048) * bump(y - c - .030, .028); d -= q.temple * bump(ax - .29, .05) * bump(y - .03, .08); return d;
  }
  features(x, y) { return this.feature(x, y, this.f); }
  /** Place on the neck at an angle and a height. */
  neckPlace(a, y) { const B = this.B, q = B.trunkR(a, y), yN = this.eyeY + this.chinY * this.H - .012 * B.h, z = B.centreZ(y) - .010 * B.h * step(B.y.pit - .01 * B.h, yN, y); return [Math.sin(a) * q, y, z + Math.cos(a) * q]; }
  piece(low = .22) {
    const B = this.B, P = new Piece('head', 'skin', { bone: 'head', face: 1, line: 1 }), front = [0, 1.5, 3, 4.6, 6.4, 8.5, 11, 14, 17.5, 21, 25, 29, 33, 37.5, 42, 47, 52, 57, 62, 68, 75, 83, 92, 102, 113, 125, 138, 152, 166, 180], th = [...front.map(d => d * DEG), ...front.slice(1, -1).reverse().map(d => (360 - d) * DEG)], n = th.length, R = [];
    for (let i = 1; i <= 18; i++) R.push(1 - i / 19); for (let i = 0; i < 54; i++) R.push(-i / 54); R.push(-.992, -1);
    const f = B.field({ trunk: 0 }), rows = R.map(r => th.map(a => this.world(this.skin(a, r)))), J = rows.at(-1), yN = this.eyeY + this.chinY * this.H - .012 * B.h, nk = (a, y) => this.neckPlace(a, y), yT = J.map((q, j) => q[1] - lerp(.006, -.012, step(0, .75, Math.cos(th[j]))) * B.h);
    rows.push(J.map(q => q.slice())); for (const [k, drop] of [[.05, -.0012], [.16, -.0022], [.34, -.0030], [.56, -.0030], [.80, -.001]]) rows.push(th.map((a, j) => { const q = mix(J[j], nk(a, yT[j]), k); q[1] += drop * B.h / 1.6 * clamp(Math.cos(a) * 1.3 + .2, 0, 1); return q; }));
    const jawRows = rows.length; for (let i = 0; i <= 6; i++) rows.push(th.map((a, j) => nk(a, lerp(yT[j], B.y.pit + .012 * B.h, i / 6)))); for (let i = 1; i <= 12; i++) { const y = B.down(low * i / 12); rows.push(th.map(a => B.onTrunk(f, a, y))); }
    P.grid(rows.length, n, (i, j) => rows[i][j], { closed: true, flip: true, fanStart: this.world([0, this.crown, -.030]), aux: (i, j) => [i < R.length ? 1 : 0, i >= R.length - 1 && i < jawRows + 2 ? 1 : 0, 1, Math.cos(th[j % n])],
      bones: q => { if (q[1] < B.y.pit) return B.skinW(q); const k = step(yN - .010, yN + .012, q[1]), w = step(B.y.pit, B.y.pit + .012 * B.h, q[1]); return [['head', k], ['neck', (1 - k) * w], ['chest', (1 - k) * (1 - w)]]; } });
    return P;
  }
}
