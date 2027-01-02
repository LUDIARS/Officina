// The head: skull, face, neck and the skin above the breast in one net; ears; glasses. Lengths are shares of the head height H (chin to
// crown); the origin lies at eye height on the axis of the head.
import { Piece, frames, tube } from './mesh.js';
import { add, bump, clamp, curve, lerp, mix, step, sub, unit } from './math.js';
import { COLS, LOWS, bytes } from './traced.js';

const DEG = Math.PI / 180, p = (q, e) => Math.sign(q) * Math.abs(q) ** e;
// lower edge of the jaw: angle from the front, half width, forward, height. Sharp, middle and round
const JAW = {
  sharp: [[0, 0, .322, -.398], [14, .024, .318, -.395], [30, .068, .292, -.378], [48, .146, .214, -.330], [66, .232, .110, -.262], [84, .296, 0, -.186], [105, .300, -.138, -.150], [140, .190, -.312, -.178], [180, 0, -.364, -.192]],
  even: [[0, 0, .320, -.380], [14, .034, .314, -.377], [30, .094, .282, -.360], [48, .180, .204, -.318], [66, .262, .102, -.256], [84, .312, 0, -.184], [105, .306, -.138, -.150], [140, .190, -.312, -.178], [180, 0, -.364, -.192]],
  round: [[0, 0, .316, -.352], [14, .052, .310, -.350], [30, .130, .270, -.337], [48, .220, .192, -.304], [66, .292, .090, -.250], [84, .332, .006, -.182], [105, .318, -.138, -.150], [140, .195, -.312, -.178], [180, 0, -.364, -.192]],
};

const FEAT0 = { noseL: 1, noseH: 1, noseW: 1, noseTip: .2, bridge: 1, cheek: .5, lip: 1, chinOut: 1 };
export class Head {
  /** sculpt: { jaw: [[angle, half width, forward, height]], head: bytes } measured from a model or a drawing, in shares and thousandths of H.
   *  at: how far eyes, nose, mouth and ears were moved from where they lie in the trace or the formula (placesOf in build.js), null: not at all.
 *  f: width, jaw (-1 sharp .. 1 round), jawW, chin (length), cheek, eyeLine, back, noseH, noseW, noseL, noseTip, ear, earPoint */
  constructor(B, f, sculpt, at = null) {
    this.B = B; this.f = f; this.f1 = { ...f, noseL: 1 }; this.at = at; const own = this.own = sculpt?.jaw, T = this.T = sculpt?.head ? bytes(sculpt.head) : null; if (T && T.length !== LOWS * COLS.length) this.T = null; const H = this.H = B.head; this.eyeY = B.y.chin + H * .385 * f.eyeLine; this.z0 = .006 * B.h; this.half = .352 * f.width; this.front = .352; this.back = .400 * f.back; this.crown = 1 - .385 * f.eyeLine;
    const a = f.jaw < 0 ? JAW.sharp : JAW.round, k = Math.abs(f.jaw), low = .385 * f.eyeLine / .385;
    this.jaw = curve((own || JAW.even).map((g, n) => { const i = own ? JAW.even.findIndex(z => z[0] >= g[0] - 1e-6) : n, e = JAW.even[i], r = own ? g : e, q = own ? g.map((v, c) => c ? v + a[i][c] - e[c] : v) : a[i], side = bump(r[0] - 62, 26), tip = Math.exp(-((r[0] / 26) ** 2)); return [r[0], lerp(r[1], q[1], k) * (1 + (f.jawW - 1) * side) * (1 + (f.chinW - 1) * tip) * lerp(1, f.width, .8), lerp(r[2], q[2], k), lerp(r[3], q[3], k) * low - .030 * (f.chin - 1) * 4 * Math.exp(-((r[0] / 40) ** 2))]; }));
    this.bend = 2.25 + .55 * f.cheek; this.chinY = this.jaw(0)[2];
  }
  /** Smooth head without features. th: angle from the front, r: 1 crown, 0 eye height, -1 lower edge of the jaw. */
  base(th, r) { const q = this.plain(th, r); if (!this.T) return q; const d = [q[0], q[1] + .12, q[2]], l = Math.hypot(...d) || 1, o = this.traced(th, r) / 1000 / l; return [q[0] + d[0] * o, q[1] + d[1] * o, q[2] + d[2] * o]; }
  traced(th, r) {
    const a = Math.abs(((th / DEG + 180) % 360 + 360) % 360 - 180), n = COLS.length; let j = 0; while (j < n - 2 && COLS[j + 1] < a) j++; const u = clamp((a - COLS[j]) / (COLS[j + 1] - COLS[j]), 0, 1), v = clamp((1 - r) / 2, 0, 1) * (LOWS - 1), i = Math.min(LOWS - 2, Math.floor(v)), t = v - i, g = (y, x) => this.T[y * n + x];
    return lerp(lerp(g(i, j), g(i, j + 1), u), lerp(g(i + 1, j), g(i + 1, j + 1), u), t);
  }
  plain(th, r) {
    const sn = Math.sin(th), cs = Math.cos(th), lx = this.half * p(sn, .96), lz = cs > 0 ? this.front * p(cs, .80) : this.back * p(cs, .96), up = clamp(r, 0, 1) * Math.PI / 2;
    if (r >= 0) { const c = Math.cos(up) ** .76; return [lx * c, this.crown * Math.sin(up), lz * c - .035 * (1 - c)]; }
    const q = Math.abs(((th / DEG + 180) % 360 + 360) % 360 - 180), [jx, jz, jy] = this.jaw(q), t = clamp(-r, 0, 1), e = 1 - t ** this.bend;
    return [lerp(jx * Math.sign(sn), lx, e), jy * t, lerp(jz, lz, e)];
  }
  /** How far the face comes forward at a place seen from the front. */
  features(x, y) { return this.T ? this.feature(x, y, this.f1) - this.feature(x, y, FEAT0) : this.feature(x, y, this.f); } // a traced head has its nose and mouth in the trace: only what was changed is added, and a longer nose is that nose moved (shift)
  feature(x, y, f) {
    const ax = Math.abs(x), ny = -.165 * f.noseL, out = .030 * f.noseH, tip = f.noseTip * .006, c = this.chinY; let d = 0;
    d += out * bump(x, .021 * f.noseW) * (y > ny + tip ? bump(y - ny - tip, .052) : bump(y - ny - tip, .0200)) + out * .30 * bump(x, .018 * f.noseW) * bump(y - ny - .085, .060);      // tip and ridge
    d -= .0165 * bump(x, .055) * bump(y - .006, .050) * f.bridge;                                            // root of the nose
    d -= .0120 * bump(ax - .165, .085) * bump(y + .006, .070);                                               // sockets
    d += .0105 * (.5 + .5 * f.cheek) * bump(ax - .195, .080) * bump(y + .150, .070);                          // cheeks
    d += .0062 * f.lip * bump(x, .046) * (bump(y + .243, .014) + .85 * bump(y + .272, .014)); d -= .0050 * bump(x, .045) * bump(y + .298, .018);
    d += .012 * f.chinOut * bump(x, .050) * bump(y - c - .040, .032); d -= .008 * bump(ax - .30, .05) * bump(y - .02, .06);
    return d;
  }
  /** Height of the skull: everything above the forehead comes down or goes up with it, the face stays. f.crown 1: as made. */
  up(y) { const c = this.f.crown ?? 1, a = .14, T = this.crown; return c === 1 || y <= a ? y : y < T ? y - (1 - c) * T * ((y - a) / (T - a)) ** 2.2 : T * c + (y - T) * (1 - (1 - c) * T * 2.2 / (T - a)); }
  /** Local place (shares of H) -> metres. */
  world(q) { return [q[0] * this.H, this.eyeY + this.up(q[1]) * this.H, this.z0 + q[2] * this.H]; }
  /** Metres -> local place. */
  local(p) { const y = (p[1] - this.eyeY) / this.H; let v = y; if (y > .14 && (this.f.crown ?? 1) !== 1) { let a = .14, b = y * 1.6; for (let i = 0; i < 18; i++) { v = (a + b) / 2; if (this.up(v) < y) a = v; else b = v; } } return [p[0] / this.H, v, (p[2] - this.z0) / this.H]; }
  skin(th, r, puff = 0) {
    const q = this.base(th, r), cs = Math.cos(th), k = cs > .15 && r < .35 ? step(.15, .45, cs) : 0; if (k) q[2] += this.features(q[0], q[1]) * k; if (!k || !this.at) return q;
    const [dx, dy] = this.shift(q[0], q[1]), x = q[0] + dx * k, y = q[1] + dy * k; return [x, y, q[2] + this.smoothZ(x, y) - this.smoothZ(q[0], q[1]) + this.push(x, y) * k];
  }
  /** Parts of the face that were moved take their skin along: sockets, nose, lips. The pull fades out around them, so nothing tears. */
  shift(x, y) {
    const { eye: e, nose: n, mouth: m } = this.at; let X = 0, Y = 0; const pull = (cx, cy, rx, ry, dx, dy) => { const w = dx || dy ? bump(x - cx, rx) * bump(y - cy, ry) : 0; X += w * dx; Y += w * dy; };
    for (const s of [1, -1]) pull(s * e.x, e.y, .11, .10, s * e.dx, e.dy); pull(0, n.y, .075, .11, n.dx, n.dy); const k = step(-.99, -.74, y / -this.chinY); pull(m.x, m.y, .09, .075, m.dx * k, m.dy * k); // the edge of the jaw stays
    return [X, Y];
  }
  /** How far the skin around eyes and mouth was brought forward (+) or back. */
  push(x, y) { const { eye: e, mouth: m } = this.at; return e.dz * bump(Math.abs(x) - e.x - e.dx, .095) * bump(y - e.y - e.dy, .085) + m.dz * bump(x - m.x - m.dx, .085) * bump(y - m.y - m.dy, .065); }
  smoothZ(x, y) { return this.depth(x, y, (a, r) => this.plain(a, r)); }
  depth(x, y, at) { const r = y >= 0 ? Math.asin(clamp(y / this.crown, 0, 1)) * 2 / Math.PI : y / -this.chinY * 1; let lo = 0, hi = 1.5; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (at(m, r)[0] < Math.abs(x)) lo = m; else hi = m; } return at(lo, r)[2]; }
  /** Surface of the face seen from the front at (x, y), by search along the angle and the height. */
  faceZ(x, y) {
    const z = (x, y) => this.depth(x, y, (a, r) => this.base(a, r)) + this.features(x, y); if (!this.at) return z(x, y);
    let a = x, b = y; for (let i = 0; i < 12; i++) { const [dx, dy] = this.shift(a, b); a = x - dx; b = y - dy; } return z(a, b) + this.smoothZ(x, y) - this.smoothZ(a, b) + this.push(x, y); // (a, b): the place this skin came from
  }

  /** What a maker of glasses has to know, in metres at rest: middle of the eyes (x for one side), half width of the head at the height of the eyes
   *  (side(z)), where the ear begins, and how far the face comes forward at a place seen from the front (front(x, y); null beside it). */
  fitting(eye) {
    const E = this.world(this.earPlace()), H = this.H, half = y => { let w = 0; for (let i = 0; i <= 24; i++) w = Math.max(w, this.base((70 + i * 1.5) * DEG, y)[0]); return w; }, w = half(-.02);
    return { H, eye: [eye.x * H, this.eyeY + eye.y * H], wide: w * H, ear: [E[0], E[1] + .060 * H, E[2] + .012 * H], side: z => { let m = 0; for (let i = 4; i <= 44; i++) { const q = this.base(i * 3 * DEG, .02); if (Math.abs(q[2] * H + this.z0 - z) < .05 * H) m = Math.max(m, q[0] * H - Math.abs(q[2] * H + this.z0 - z) * .02); } return m || w * H; }, front: (x, y) => { const X = Math.abs(x) / H, Y = (y - this.eyeY) / H; if (Y > .5 || Y < this.chinY * .98 || X > w * .97) return null; const z = this.faceZ(x / H, Y); return z > .02 ? z * H + this.z0 : null; } };
  }
  /** Head, neck and the skin down to `low` (share of the way down the trunk). */
  piece(low = .22) {
    const B = this.B, P = new Piece('head', 'skin', { bone: 'head', face: 1, line: 1 }), th = [...COLS.map(d => d * DEG), ...COLS.slice(1, -1).reverse().map(d => (360 - d) * DEG)], n = th.length;
    const R = []; for (let i = 1; i <= 12; i++) R.push(1 - i / 13.0); for (let i = 0; i < 9; i++) R.push(-i / 27); for (let i = 0; i < 21; i++) R.push(-1 / 3 - i / 42); for (let i = 0; i <= 4; i++) R.push(-.8333 - i / 24); const f = B.field({ trunk: 0 }), rows = R.map(r => th.map(a => this.world(this.skin(a, r))));
    if (this.own) rows.push(rows[rows.length - 1].map(q => q.slice())); // a traced jaw has an edge
    const J = rows[rows.length - 1], yN = this.eyeY + this.chinY * this.H - .012 * B.h, nk = (a, y) => { const q = B.trunkR(a, y), z = B.centreZ(y) - .010 * B.h * step(B.y.pit - .01 * B.h, yN, y); return [Math.sin(a) * q, y, z + Math.cos(a) * q]; };
    const own = !!this.own, yT = J.map((q, j) => q[1] - (own ? lerp(.012, -.010, step(.0, .75, Math.cos(th[j]))) : .011) * B.h); for (const [k, drop] of [[.10, -.003], [.40, -.004], [.74, -.001]]) rows.push(th.map((a, j) => { const q = mix(J[j], nk(a, yT[j]), k); q[1] += drop * B.h / 1.6 * clamp(Math.cos(a) * 1.3 + .2, 0, 1); return q; }));
    const jawRows = rows.length; for (let i = 0; i <= 4; i++) rows.push(th.map((a, j) => nk(a, lerp(yT[j], B.y.pit + .012 * B.h, i / 4))));
    for (let i = 1; i <= 12; i++) { const y = B.down(low * i / 12); rows.push(th.map(a => B.onTrunk(f, a, y))); }
    const HJ = B.J.head[1]; P.grid(rows.length, n, (i, j) => rows[i][j], { closed: true, flip: true, fanStart: this.world([0, this.crown, -.035]),
      aux: (i, j) => [i < R.length ? 1 : 0, i >= R.length - 1 && i < jawRows + 2 ? 1 : 0, 1, Math.cos(th[j % n])],
      bones: q => { if (q[1] < B.y.pit) return B.skinW(q); const k = step(yN - .010, yN + .012, q[1]), w = step(B.y.pit, B.y.pit + .012 * B.h, q[1]); return [['head', k], ['neck', (1 - k) * w], ['chest', (1 - k) * (1 - w)]]; } });
    return P;
  }
  earPlace() {
    let q = this.base(97 * DEG, -.06); const e = this.at?.ear; if (e && (e.dy || e.dz)) { // the same place of the ear on the side of the head at another height or depth
      const y = q[1] + e.dy, z = q[2] + e.dz, find = (a, b, f) => { for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (f(m)) a = m; else b = m; } return a; }, up = a => this.base(a, find(-.95, .6, r => this.base(a, r)[1] < y)), a = find(55 * DEG, 150 * DEG, a => up(a)[2] > z); q = up(a);
    } return [q[0] * .985, q[1], q[2]];
  }
  ears() {
    const P = new Piece('ears', 'skin', { bone: 'head', line: 1 }), f = this.f, c = this.earPlace(), h = .200 * f.ear, n = 22, rows = [[0, .10, .0], [.35, .06, 0], [.62, .10, 0], [.80, .20, 0], [.93, .255, 0], [1, .22, 0], [.96, .13, 0], [.74, .02, 0], [.60, -.12, 0]];
    for (const s of [1, -1]) P.grid(rows.length, n, (i, j) => {
      const a = j / n * 2 * Math.PI, [r, out] = rows[i], ca = Math.cos(a), sa = Math.sin(a), pt = f.earPoint * Math.exp(-(((a - 1.25) / .42) ** 2)); let x = ca * .31 * (1 + .16 * sa) * r, y = sa * .5 * r; x += pt * r * r * .42; y += pt * r * r * .62;
      const o = out + .20 * r * (x + .3) + pt * r * r * .25, q = [c[0] + h * o, c[1] + h * (y * .98 + x * .10), c[2] - h * (x + .16) + h * y * -.12]; return this.world([q[0] * s, q[1], q[2]]);
    }, { closed: true, flip: s > 0, fanStart: this.world([(c[0] + h * .04) * s, c[1], c[2] - h * .16]), aux: i => [2, i < 3 ? .6 : 0, 1, 0] });
    return P;
  }
  /** g: w, h (shares of the standard lens), top, bot (0 round .. 1 square), taper, cat, thick, rim (full | top | bottom | none), bridge, drop.
   *  eye: {x, y} centre of the eye in shares of H. */
  glasses(g, eye) {
    const P = new Piece('glasses', 'glasses', { bone: 'head', line: 1, thin: .4 }), L = new Piece('lens', 'lens', { bone: 'head', clear: 1 }), M = new Piece('glassmetal', 'glassMetal', { bone: 'head', line: 1, thin: .3 }), brow = g.rim === 'brow', R = brow ? M : P, wire = brow ? .0026 + .0012 * g.thick : 0, cx = eye.x * 1.02, w = .150 * g.w, h = .118 * g.h, cy = eye.y - .004 - g.drop * .10, n = 44, t = .0085 * g.thick, cat = g.cat;
    let front = this.faceZ(.05, 0) + .060 + g.drop * .03 + Math.max(0, this.at?.eye.dz || 0) * .8; const zAt = x => front - .55 * x * x - .012, o = [];
    for (let j = 0; j < n; j++) { const a = j / n * 2 * Math.PI, e = 2 + 3.2 * lerp(g.bot, g.top, .5 + .5 * Math.tanh(Math.sin(a) * 3)), c = p(Math.cos(a), 2 / e), s = p(Math.sin(a), 2 / e), x = w * c * (1 + g.taper * .8 * (s - .5)); o.push([cx + x, cy + h * s * (1 + cat * .28 * c * (s > 0 ? 1 : 0)) + cat * .10 * h * Math.max(0, c) * (s > 0 ? 1 : .2)]); }
    if (this.at) front += Math.max(0, ...o.flatMap(([x, y]) => [1, -1].map(m => this.faceZ(x * m, y) + .018 - zAt(x)))); // parts of the face were moved: keep clear of them
    const some = { top: a => Math.sin(a) > -.12, bottom: a => Math.sin(a) < .30, brow: a => Math.sin(a) > -.02 + .30 * Math.max(0, -Math.cos(a)) }[g.rim], tip = h * (g.rim === 'bottom' ? .10 : .30);
    for (const m of [1, -1]) {
      const C = o.map(([x, y]) => this.world([x * m, y, zAt(x)])); let line; if (!some) line = [...C, C[0], C[1]]; else { let s = 0; const ok = j => some((j % n) / n * 2 * Math.PI); while (ok(s)) s++; while (!ok(s)) s++; line = []; for (let j = s; ok(j); j++) line.push(C[j % n]); }
      if (brow) { tube(M, frames([...C, C[0], C[1]], () => [0, 0, 1]), 7, wire * this.H, wire * this.H, { capA: 0, capB: 0 }); const q = line.length - 1, th = i => { const u = i / q, c = line[i][0] / this.H * m; return t * this.H * (.55 + .75 * clamp((c - cx + w) / (2 * w), 0, 1)) * Math.min(1, .45 + 6 * Math.min(u, 1 - u)); }; tube(P, frames(line.map(c => add(c, [0, .0012 * this.H, .002 * this.H])), () => [0, 0, 1]), 9, i => th(i) * 1.0, i => th(i) * .95); }
      else if (g.rim !== 'none') tube(P, frames(line, () => [0, 0, 1]), 7, t * this.H, t * this.H * .9, { capA: some ? 1 : 0, capB: some ? 1 : 0 }); if (g.rim !== 'full' && !brow) tube(P, frames([...C, C[0], C[1]], () => [0, 0, 1]), 5, .0016 * this.H, .0030 * this.H, { capA: 0, capB: 0 });
      L.grid(5, n, (i, j) => { const k = [0, .25, .5, .75, .98][i]; return this.world([(cx + (o[j][0] - cx) * k) * m, cy + (o[j][1] - cy) * k, zAt(cx + (o[j][0] - cx) * k) + .004 * (1 - k * k)]); }, { closed: true, flip: m > 0, aux: () => [1, 0, 1, 0] });
      const x1 = cx + w * .985 * (1 + g.taper * .8 * -.2), y1 = cy + tip, E = this.earPlace(), A = [[x1 * m, y1, zAt(x1)], [(x1 + .020) * m, y1 + .004, zAt(x1) - .030], [(E[0] + .018) * m, y1 + .002, lerp(zAt(x1), E[2], .55)], [(E[0] + .020) * m, E[1] + .080, E[2] + .020], [(E[0] + .012) * m, E[1] + .045, E[2] - .060]].map(q => this.world(q));
      const tt = brow ? .0036 : Math.max(t, .0045); tube(R, frames(A, () => [m, 0, 0]), 6, tt * this.H * 1.15, tt * this.H * .7); if (brow) tube(P, frames([.40, .62, .84, 1].map(k => this.earTip(A, k)), () => [m, 0, 0]), 7, .0062 * this.H, .0045 * this.H);
    }
    const yb = cy + h * lerp(-.1, .62, g.bridge), xi = Math.min(...o.filter(q => Math.abs(q[1] - yb) < h * .25).map(q => q[0])), B = []; for (let i = 0; i <= 6; i++) { const k = i / 6 * 2 - 1, x = k * (xi + .004); B.push(this.world([x, yb + h * .16 * (1 - k * k), zAt(Math.abs(x)) + .004 * (1 - k * k)])); } const tb = brow ? wire * 1.15 : Math.max(t, .004) * .9; tube(R, frames(B, () => [0, 0, 1]), 7, tb * this.H, tb * this.H);
    return [P, M, L].filter(q => q.count);
  }
  /** Place on the last bent part of a temple, k from 0 (before the bend) to 1 (its end). */
  earTip(A, k) { const x = 3 + (k - .4) / .6, i = Math.min(A.length - 2, Math.floor(x)); return mix(A[i], A[i + 1], Math.min(1, x - i)); }
}
/** Side of the picture of the face in metres, and the height of the eye line in it. */
export const FACE = { side: 1.12, line: .6 };
/** Kinds of glasses: a start for the values, in general classes of form. */
export const GLASS0 = { w: 1, h: 1, top: .4, bot: .3, taper: .05, cat: .1, thick: .8, rim: 'full', bridge: .5, drop: 0 };
export const GLASSES = [['none', 'なし', {}], ['boston', 'ボストン', { h: 1.06, top: .15, bot: 0, taper: .2, thick: .55, cat: .05 }], ['welling', 'ウェリントン', { h: .96, top: .7, bot: .35, taper: .12, thick: 1.1 }], ['round', '丸', { w: .92, h: 1.12, top: 0, bot: 0, taper: 0, cat: 0, thick: .5 }], ['oval', '楕円', { h: .84, top: 0, bot: 0, taper: 0, thick: .5 }], ['square', '四角', { w: 1.03, h: .80, top: .85, bot: .7, taper: .04, thick: .65 }], ['fox', '目尻が上がる形', { h: .88, top: .35, bot: .1, taper: .12, cat: .9, thick: .7 }], ['half', '上だけの縁', { h: .84, top: .75, bot: .3, taper: .06, thick: .8, rim: 'top' }], ['under', '下だけの縁', { h: .78, top: .4, bot: .3, taper: 0, thick: .7, rim: 'bottom', bridge: .3 }], ['brow', '上が太い枠、下は細い金属', { w: .80, h: .74, top: .38, bot: 0, taper: .16, cat: .42, thick: .95, rim: 'brow', bridge: .62 }], ['rimless', '縁なし', { h: .84, top: .4, bot: .2, taper: .05, thick: .5, rim: 'none' }]].map(([id, n, p]) => ({ id, n, p }));
