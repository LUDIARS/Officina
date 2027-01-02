// Hair from formulas: a guide surface (skull, pushed out, and below it a hanging curtain that lies on the clothes) and locks that run along it.
// Locks of one row get their width from the distance to their neighbours, so a row is closed down to the split and free from there to the tips.
import { Piece, frames, tube } from './mesh.js';
import { add, bump, chance, clamp, curve, lerp, len, mix, mul, path, step, sub, unit, cross, dot } from './math.js';
import { extent, tracedHair } from './traced.js';
import { Guide, fineHair } from './finehair.js';
import { trim } from './hairtrim.js';
import { Lay, NEUTRAL, changes, finish, moves, reshape, way } from './locks.js';

const DEG = Math.PI / 180;
// section of a lock: a lens, rounder outside
/** Where skin ends and hair begins: angle from the front -> height over the eyes. */
const HAIRLINE = curve([[0, .400], [26, .385], [44, .31], [58, .20], [70, .10], [82, .03], [96, .00], [112, -.14], [130, -.27], [150, -.335], [180, -.35]]);
const LENS = [[-1, -.12], [-.66, .55], [-.02, .86], [.66, .55], [1, -.12], [.5, -.5], [-.5, -.5]];
export const BANGS = { natural: 'ナチュラル', blunt: 'ぱっつん', center: '真ん中分け', side: '斜め分け', spiky: 'ギザギザ', thin: 'うすめ', none: '上げる', own: 'このモデルの形' };
export const SIDES = { straight: 'まっすぐ', blunt: '切りそろえ', tuft: '細い束', none: 'なし', own: 'このモデルの形' };
export const STYLES = { down: 'おろす', pony: 'ポニーテール', twin: 'ツインテール', sidetail: 'サイドテール', half: 'ハーフアップ', braid: '三つ編み', braids: 'おさげ（2本）', bun: 'お団子', buns: 'お団子（2つ）', traced: 'このモデルの形（写したもの）' };

export class Hair {
  /** head: Head. outer: distance function of the clothes the hair lies on. v: the hair values of the model. set: changes to the locks, for all hair,
   *  for areas and for single locks, and the name of the style (hairOf in params.js). */
  constructor(head, outer, v, brow, traced, set = {}) {
    this.T_ = traced; this.set = { all: {}, area: {}, lock: {}, style: v.style, ...set }; this.o = this.set.all; this.list = []; this.solids = [];
    Object.assign(this, { head, B: head.B, outer, v, H: head.H, brow }); this.puff = .020 + .060 * v.volume; this.bones = []; this.inner = null; this.slack = 1; this.cache = new Map();
    this.P = {}; for (const k of ['hairBangs', 'hairSides', 'hairBack', 'hairTail', 'hairInner']) this.P[k] = new Piece(k, 'hair', { bone: 'head', line: 1, hair: 1 }); this.use('hairBack'); this.T = new Piece('hairties', 'tie', { bone: 'head', line: 1 });
  }
  /** Which piece takes what is made from here on. */
  use(k) { this.S = this.P[k]; return this; }
  /** Runs fn with the values of one area: its own ones once it was touched, otherwise those of all hair. */
  within(area, fn) {
    const q = this.set.area[area], was = [this.v, this.puff, this.cache, this.o, this.area]; this.area = area; this.o = q || this.set.all; if (q) { this.v = { ...this.v, ...q.hair }; if (this.v.volume !== was[0].volume || this.v.swell !== was[0].swell) { this.puff = .020 + .060 * this.v.volume; this.cache = new Map(); } }
    const r = fn(this.v); [this.v, this.puff, this.cache, this.o, this.area] = was; return r;
  }
  get len() { return this.o.len ?? 1; } get many() { return this.o.many ?? 1; }
  /** Combed hair and what it is tied to lie closer or looser as a whole. */
  combing(fit = .5) { const k = (fit - .5) * 2; if (!k) return; this.slack = k > 0 ? 1 - .75 * k : 1; this.puff = Math.max(.008, this.puff * (k > 0 ? 1 - .75 * k : 1) - Math.min(0, k) * .055); this.cache = new Map(); }
  /** Draws finished locks, with every change that was asked for. in: the piece a lock belongs to by its place, when that is not the one in use. */
  put(list, { prefix = '', split, about, o = this.o } = {}) { const area = this.area; for (const l of list) { const d = l.draw, piece = l.in ? this.P[l.in] : this.S; l.draw = (rows, q) => { const S = this.S; this.S = piece; const a = piece.count; d(rows, q); this.solids.push({ piece: piece.name, grid: piece.last }); if (q.id) this.list.push({ id: q.id, n: q.n, i: q.at, of: q.of || undefined, many: q.many, area, piece: piece.name, from: a, count: piece.count - a, root: rows[0].c, mid: rows[rows.length >> 1].c, tip: rows[rows.length - 1].c }); this.S = S; }; } finish(this, list, o, { alone: prefix ? this.set.lock : {}, prefix, split, about: area === 'bangs' ? { ...about, close: 1 } : about }); }
  /** How far the hair stands out at the top of the head, at least k: what a hat has to fit over. */
  stand(k) { const l = this.lay ||= new Lay(this), D = [], low = this.head.world([0, this.head.crown * .48, 0])[1]; for (const n of ['hairBangs', 'hairSides', 'hairBack']) { const P = this.P[n].P; for (let i = 0; i < P.length; i += 9) if (P[i + 1] > low) D.push(l.head([P[i], P[i + 1], P[i + 2]]).d / this.H); } D.sort((a, b) => a - b); return Math.max(k, Math.min(.30, (D[Math.floor(D.length * .98)] || 0) - .012)); }
  // ---- guide ----
  rail(th) { // arc length from the crown -> r, along one meridian
    const key = Math.round(th * 400), c = this.cache.get(key); if (c) return c; const P = []; let L = 0, last; for (let i = 0; i <= 44; i++) { const r = 1 - i / 44 * 1.55, q = this.shell(th, r); if (last) L += len(sub(q, last)); last = q; P.push([L + i * 1e-6, r]); }
    const f = curve(P); this.cache.set(key, f); return f;
  }
  shell(th, r, lift = 0) { const q = this.head.base(th, Math.max(r, -.98)), n = unit([q[0] / .36, (q[1] - .02) / .62 * (r > 0 ? 1 : .15), (q[2] + .02) / .38]); return add(q, n, this.stands(n) + lift + this.full(q, n)); }
  /** How far hair stands off the skull, n: way out. swell: at the sides and the back only. top: a style that is high over the crown. */
  stands(n) { const v = this.v; return this.puff + (v.swell ? .055 * v.swell * (1 - step(.40, .90, n[1])) : 0) + (v.top ? v.top * v.topHeight * step(-.10, .85, n[1]) * (1 - .35 * step(.35, 1, n[2])) : 0); }
  /** New styles on a head whose own hair was measured stand out as far as that hair does, so the head doesn't change its size with the style. */
  full(q, n) {
    if (!this.v.full || !this.T_ || this.T_.fine) return 0; const E = this.wide ||= extent(this.T_, this.head), d = sub(q, E.c), r = len(d) || 1e-6, low = .12 - q[1], tied = !['down', 'halftwin', 'traced'].includes(this.v.style); let k = (E.at(d) - r) / Math.max(.5, dot(n, d) / r);
    if (low > 0) { const a = Math.atan2(d[0], d[2]), w = E.side(a), x = Math.hypot(d[0], d[2]); k = Math.min(k, (w - x) / Math.max(.5, Math.hypot(n[0], n[2]))); } // below the eyes it hangs straight down, whatever long hair did there
    return Math.max(0, k - .060) * this.slack * (tied ? step(-.24, .14, q[1]) : step(-.46, -.24, q[1]));
  }
  /** Place by angle and way from the crown (shares of H). fall: r at which the lock leaves the skull and hangs. */
  at(th, d, lift = 0, fall = -.06) {
    const f = this.rail(th), r = f(d); if (r > fall) return this.shell(th, r, lift);
    let a = 0, b = 2; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (f(m) > fall) a = m; else b = m; } const q = this.shell(th, fall, lift), e = Math.max(0, d - a), h = this.shell(th, fall + .04, lift), t = unit(sub(q, h)), k = .10; // leaves along the skull, then bends into the plumb line
    return [q[0] + t[0] * k * (1 - Math.exp(-e / k)), q[1] - e + (1 + t[1]) * k * (1 - Math.exp(-e / k)) * .6, q[2] + t[2] * k * (1 - Math.exp(-e / k))];
  }
  /** Hanging hair lies on the back or on the breast: dir -1 back, +1 front. Works in metres. */
  drape(w, dir, ease) {
    const B = this.B, ys = B.y.pit, k = step(ys + .075 * B.h / 1.6, ys - .010 * B.h, w[1]); if (k <= 0) return w; const y = Math.max(w[1], B.y.ankle * 2), sp = dir < 0 ? this.v.spread : 0, lim = B.sw * (dir < 0 ? .98 + .55 * sp : this.reachOut || .80), x = lerp(w[0], lim * Math.tanh(w[0] * (1 + .35 * sp * step(ys + .10 * B.h, ys - .12 * B.h, w[1])) / lim), k);
    const z0 = B.centreZ(y), d = [0, 0, dir], s = B.cast(this.outer, [x, y, z0], d, .45, .0), z = z0 + dir * (s + ease), want = dir < 0 ? Math.min(w[2], z) : Math.max(w[2], z); return [x, w[1], lerp(w[2], want, k) + dir * .045 * sp * B.h * step(ys, ys - .30 * B.h, w[1])];
  }

  /** A place of traced hair, moved out of the clothes when they have become wider. */
  clear(p, e = 0) { const d = this.outer(p), B = this.B; if (d > .002 + e * .001 || p[1] > B.y.pit + .05 * B.h) return p; const z = B.centreZ(p[1]), n = unit([p[0] * .6, 0, p[2] - z]); return add(p, n, Math.min(.05, .003 + e * .001 - d)); }

  /** One row of locks. R: list of { at(t) -> metres, w (factor), len } in order from side to side; closes gaps down to split. */
  row(list, { rows = 15, split = .55, sharp = 1, thick = .016, over = 1.16, inner = 0, blunt = 0, hollow = .22, root = .012, ends = 1, bones, minW = .004, t0 = 0, tone = 1, tint, prefix = '', still, about }) {
    const H = this.H, n = list.length, tt = []; for (let i = 0; i < rows; i++) tt.push(t0 + (1 - t0) * (i / (rows - 1)) ** .92);
    const Q = list.map(l => tt.map(t => l.at(t))), mid = this.head.world([0, .05, -.02]), all = [], plain = still || !changes(this.o) && !Object.keys(this.set.lock).length;
    list.forEach((l, i) => {
      const C = Q[i], F = frames(C, k => { const c = C[k], low = step(mid[1] + .05, mid[1] - .30, c[1]), a = sub(c, mid); return unit([a[0], a[1] * (1 - low) * .9, a[2]]); }), id = chance(i, 3 + inner * 7 + n), own = l.split ?? split, sh = l.sharp ?? sharp, bl = l.blunt ?? blunt;
      const W = tt.map((t, k) => { let s = 0, m = 0; for (const j of [i - 1, i + 1]) if (Q[j] && !list[j].loose) { const d = sub(Q[j][k], C[k]); s += Math.abs(dot(d, F[k].S)) * .5 + len(d) * .5; m++; } const w = m ? s / m * .5 * over : (l.width || .05) * H, e = t < own ? 1 : 1 - ((t - own) / (1 - own)) ** (1.15 + .9 * (1 - sh)) * (1 - bl); return Math.max(minW * H, Math.min(w, (l.maxW || .12) * H) * (l.w || 1)) * Math.max(e, bl ? bl : .035) * (l.point ? lerp(.15, 1, step(0, .16, t)) : 1); });
      const h = k => H * thick * (l.thick || 1) * Math.min(1, .35 + tt[k] * 4) * Math.max(.12, tt[k] < own ? 1 : 1 - .75 * ((tt[k] - own) / (1 - own)) ** 2), rv = tt.map(t => t);
      const more = { closed: true, flip: true, aux: (k, j) => [tint ? tint(C[k][1]) : rv[k] * tone, LENS[j % 7][0] * (j % 7 > 4 ? .5 : 1), id, inner + (j % 7 > 4 ? .5 : 0)], bones: p => bones ? bones(p, l) : this.hang(p) };
      const as = R => R === asIs ? this.S.grid(rows, LENS.length, (k, j) => { const [x, y] = LENS[j], { S, N } = F[k]; return add(add(C[k], S, W[k] * x), N, h(k) * y - hollow * W[k] * x * x * (1 - .6 * bl)); }, { ...more, fanStart: C[0], fanEnd: add(C[rows - 1], F[rows - 1].T, bl ? .001 : W[rows - 1] * .8) })
        : this.S.grid(rows, LENS.length, (k, j) => { const [x, y] = LENS[j], r = R[k]; return add(add(add(r.c, r.S, x), r.V[0], y), r.V[1], -x * x); }, { ...more, fanStart: R[0].c, fanEnd: add(R[rows - 1].c, unit(sub(R[rows - 1].c, R[rows - 2].c)), bl ? .001 : len(R[rows - 1].S) * .8) });
      const asIs = C.map((c, k) => ({ c, S: mul(F[k].S, W[k]), V: [mul(F[k].N, h(k)), mul(F[k].N, hollow * W[k] * (1 - .6 * bl))], k: [0, 1] })); all.push({ id: prefix ? prefix + (l.n ?? i) : '', n: l.n ?? i, rows: asIs, tt, draw: as });
    });
    this.put(all, { prefix, o: plain ? {} : this.o, about: { stand: inner ? 0 : .012, ...about } });
  }
  // ---- bones: chains that hang from the head ----
  chain(name, pts) { let last = 'head'; pts.slice(0, -1).forEach((q, i) => { this.bones.push([name + (i + 1), last, q, pts[i + 1]]); last = name + (i + 1); }); this.bones.end = this.bones.end || {}; this.bones.end[name] = pts[pts.length - 1]; (this.chains ||= {})[name] = pts; }
  /** Weights along a chain by the nearest place on it. */
  along(name, p) {
    const C = this.chains[name], n = C.length - 1; let best = 1e9, s = 0; for (let i = 0; i < n; i++) { const d = sub(C[i + 1], C[i]), u = clamp(dot(sub(p, C[i]), d) / (dot(d, d) || 1), i ? 0 : -1, 1), e = len(sub(p, add(C[i], d, u))); if (e < best) { best = e; s = i + u; } }
    const o = [['head', step(.12, -.30, s)]]; for (let i = 0; i < n; i++) { const a = i ? step(i - .30, i + .30, s) : step(-.30, .12, s), b = i < n - 1 ? step(i + .70, i + 1.30, s) : 0; o.push([name + (i + 1), a * (1 - b)]); } return o;
  }
  hang(p) { return [['head', 1]]; }

  // ---- parts ----
  /** Ground under the locks: the skull itself, a little out, and only where hair grows. In front it is thin and ends at the hairline, so nothing lies behind the
   *  bangs but the forehead. Behind the temples it fills what shows between combed locks. */
  roots() {
    const v = this.set.area.bangs?.hair ? { ...this.v, ...this.set.area.bangs.hair } : this.v, n = 48, rows = 12, head = this.head, own = this.v.style === 'traced', k = own ? 0 : this.v.cover || (['down', 'half', 'halftwin'].includes(this.v.style) ? .30 : this.v.style === 'braid' ? 1 : .85), front = b => 1 - step(58, 82, b);
    // with the front hair up this edge is the hairline itself: it goes where the locks are rooted, whatever the forehead is shaped like
    const bare = v.bangs === 'none', rise = (th, e) => { let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (head.base(th, m)[1] < e) lo = m; else hi = m; } return lo; };
    const put = (th, e, t, b) => { let r = e > 0 ? Math.asin(clamp(e / head.crown, 0, 1)) * 2 / Math.PI : e / -head.chinY; if (bare && e > 0 && front(b) > 0) r = lerp(r, rise(th, e - .014 * t), front(b) * step(.3, .8, t)); const q = head.base(th, r), m = unit([q[0] / .36, q[1] / .62 * (r > 0 ? 1 : .1), (q[2] + .03) / .38]), thin = lerp(.022, .006, step(.1, .5, t)); return head.world(add(q, m, t === 1 ? (bare && front(b) > .5 ? .004 : .0005) : Math.max(thin, lerp((this.puff + this.full(q, m)) * k + .004, thin, front(b) * step(0, .35, t))))); };
    this.S.grid(rows, n, (i, j) => { const a = j / n * 360 - 180, t = i / (rows - 1), b = Math.abs(a); return put(a * DEG, lerp(head.crown * .985, HAIRLINE(b) + .03 * step(96, 76, b) + .035 * step(36, 48, b) * step(74, 62, b), t ** 1.05), t, b); },
      { closed: true, flip: true, fanStart: head.world(add(head.base(0, 1), [0, 1, 0], own ? .024 : Math.max(.024, (this.puff + this.full([0, head.crown, -.035], [0, 1, 0])) * k))), aux: (i, j) => own || front(Math.abs(j / n * 360 - 180)) > .5 ? [.06, (j % 3) - 1, .5, 2] : [i / rows * .25, j / n * 2 - 1, .5, 0], bones: () => [['head', 1]] }); this.under = this.ground = this.S.count;
  }
  /** Ground under hair that is made in layers: the skull itself, a little out, in the colour of the roots. */
  skullCap() {
    const edge = curve([[0, .40], [26, .385], [48, .29], [62, .14], [76, .03], [96, -.02], [118, -.20], [145, -.30], [180, -.32]]), n = 56, rows = 16, G = this.guide, put = (th, e, k) => { const r = e > 0 ? Math.asin(clamp(e / this.head.crown, 0, 1)) * 2 / Math.PI : e / -this.head.chinY, q = this.head.base(th, r), m = unit([q[0] / .36, q[1] / .62 * (r > 0 ? 1 : .1), (q[2] + .03) / .38]); return this.head.world(add(q, m, k)); };
    this.S.grid(rows, n, (i, j) => { const a = j / n * 360 - 180, e = edge(Math.abs(a)), t = i / (rows - 1); return put(a * DEG, lerp(this.head.crown * .985, e, t ** 1.1), i === rows - 1 ? .001 : .006 + (G.puff - .012) * .7 * Math.min(1, (1 - t) * 5)); },
      { closed: true, flip: true, fanStart: this.head.world([0, this.head.crown + G.puff * .7, -.03]), aux: (i, j) => [i / rows * .2, j / n * 16 % 2 - 1, .5, 2], bones: () => [['head', 1]] }); this.under = this.S.count;
  }
  wave(t, i, n, th = 0, deep = 0, L = 2) { const v = this.v; if (v.curls) { // big loose curls: all locks and layers turn together, a little later from the back to the front, the same on both sides
      const f = Math.max(0, t - .20) / .80, back = (1 + Math.cos(th)) / 2, p = 2 * Math.PI * (v.waves * f ** .85 - .45 * back + .05 * (deep ? 0 : chance(i, 41) - .5)), a = Math.min(v.wave * (.074 + .040 * f), .14 * L / Math.max(1, v.waves)) * step(.14, .46, t), s = clamp(Math.sin(th) * 2.4, -1, 1); return [-s * a * Math.sin(p), a * (.50 * Math.cos(p) + .34 - .42 * deep)]; }
    const a = v.wave * .055 * step(.18, .75, t); return [a * Math.sin(2 * Math.PI * (v.waves * t + i * .11)), a * .6 * Math.cos(2 * Math.PI * (v.waves * t + i * .11))]; }
  /** Way of a lock from the crown along the skull and down, in metres. L: whole length. */
  fall(th, L, { lift = 0, dir = -1, sweep = 0, i = 0, n = 1, flare = this.v.flare, ease = .010, from = 0, leave = -.06, deep = 0, ref = L } = {}) {
    const H = this.H; return t => { const a = th + sweep * step(.25, .95, t), q = this.at(a, from + (L - from) * t, lift, leave), [sx, sn] = this.wave(this.v.curls ? t * L / ref : t, i, n, a, deep, ref), o = [Math.sin(a), 0, Math.cos(a)], f = flare * .16 * t ** 3.2 * Math.min(1, L); let w = [q[0] + Math.cos(a) * sx + o[0] * (sn + f), q[1] + Math.max(0, flare) * .05 * t ** 4, q[2] - Math.sin(a) * sx + o[2] * (sn + f)]; return this.drape(this.head.world(w), dir, ease * H + lift * .3 * H); };
  }
  bangs() { return this.within('bangs', () => {
    const v = this.v, H = this.H, k = v.bangs === 'own' ? 'natural' : v.bangs; if (k === 'none') return this.raised(); const n = Math.max(1, Math.round(v.bangsSplit * this.many)), half = { blunt: 60, natural: 60, center: 58, side: 60, spiky: 62, thin: 46 }[k] * v.bangsWidth, L = [], own = v.full && this.T_ && (this.wide ||= extent(this.T_, this.head)).tips, by = own ? Math.max(this.brow, own + .047) : this.brow; // not lower over the eyes than the hair it had
    const top = this.head.crown, down = (y, th = 0) => { const f = this.rail(th); let a = 0, b = 2; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (this.shell(th, f(m))[1] > y) a = m; else b = m; } return a; };
    // no two locks alike: wide and narrow ones take turns without a beat, the wide ones are longer, each leans its own way
    const loose = ['natural', 'thin', 'spiky'].includes(k), big = i => chance(i, 97), place = [0]; for (let i = 1; i < n; i++) place.push(place[i - 1] + 1.2 + 1.6 * (big(i - 1) + big(i) - 1) * .5);
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? (loose ? place[i] / place[n - 1] : i / (n - 1)) * 2 - 1 : 0, r = chance(i, 11), odd = 1 - big(i), lean = (chance(i, 31) - .5) * 9 * DEG * (1 - u ** 4); let th = u * half * DEG, y = by - .035 - .10 * (v.bangsLength - .5) * 2, sweep = 0, o = { w: 1 };
      if (k === 'blunt') { y += -.012 + .014 * (r - .5) - .05 * Math.abs(u) ** 4; Object.assign(o, { blunt: .72, split: .80 }); }
      if (k === 'natural') { y += lerp(-.035, .060, odd) + .02 * (r - .5) - .13 * Math.abs(u) ** 3; sweep = u * 5 * DEG + lean; Object.assign(o, { split: .54 + .20 * r, sharp: .8, w: 1.02 }); }
      if (k === 'thin') { y += lerp(-.025, .060, odd) + .02 * (r - .5); sweep = u * 5 * DEG + lean; Object.assign(o, { split: .42, w: .62, sharp: 1 }); }
      if (k === 'spiky') { y += lerp(-.050, .095, odd) - .10 * Math.abs(u) ** 2; sweep = clamp(u * 4, -1, 1) * 4 * DEG + lean * .7; Object.assign(o, { split: .42 + .14 * r, sharp: 1, w: 1.05 }); }
      if (k === 'center') { const s = u < 0 ? -1 : 1, q = Math.abs(u); th = s * (3 + 52 * q) * DEG * v.bangsWidth; sweep = s * (34 * (1 - q) + 12) * DEG; y += -.02 - .15 * (1 - q * .4); Object.assign(o, { split: .66, sharp: .75 }); }
      if (k === 'side') { const s = u < -.38 ? -1 : 1, q = s > 0 ? (u + .38) / 1.38 : (-.38 - u) / .62; th = (s > 0 ? (-20 + 76 * q) * DEG : (-25 - 32 * q) * DEG) * v.bangsWidth; sweep = s * (26 * (1 - q) + 6) * DEG; if (v.bangsSide === 'right') { th = -th; sweep = -sweep; } y += s > 0 ? -.04 * q - .09 * q * q : -.10 * q; y += .03 * (r - .5); Object.assign(o, { split: .62, sharp: .8 }); }
      o.n = i; const d = v.full ? down(Math.max(y, -.36), th + sweep) : down(Math.max(y, -.36)), g = this.fall(th, d, { lift: .012 + .006 * (i % 2), dir: 1, sweep, i, n, flare: k === 'blunt' ? v.bangsCurl * .3 : v.bangsCurl * .5, leave: -.9 }), wv = v.wave; L.push({ ...o, at: t => { const s = this.v.wave; this.v.wave = wv * .35; const q = g(t); this.v.wave = s; return q; } });
    }
    if (k === 'side' && v.bangsSide === 'right') L.reverse(); this.row(L, { rows: 14, thick: .020, over: 1.18, hollow: .18, root: .01, minW: .005, tone: lerp(.25, 1, v.bangsMix), prefix: k + 'B' });
  }); }
  /** No bangs: the front hair goes from the hairline up and back over the crown. */
  raised() {
    // roots lie on the skin along the hairline, a few a little before it; locks differ in width, come up at different heights and sweep back and a little aside
    const n = 13, L = [], R = k => chance(k, 53) - .5; for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, a = u * 62 + R(i) * 5 * (1 - Math.abs(u) ** 6), th = a * DEG, f = this.rail(th), line = HAIRLINE(Math.abs(a)) + .022 - .020 * chance(i, 59) ** 2, aside = (u * 7 + R(i + 20) * 9) * DEG; let lo = 0, hi = 2; for (let z = 0; z < 18; z++) { const m = (lo + hi) / 2; if (this.head.base(th, f(m))[1] > line) lo = m; else hi = m; } const skin = .004 - len(sub(this.at(th, lo, 0, -.9), this.head.base(th, f(lo)))), up = .30 + .22 * chance(i, 61), high = .004 + .013 * chance(i, 67);
      L.push({ n: i, point: 1, w: .80 + .55 * chance(i, 71), at: t => this.head.world(this.at(th + aside * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t), lerp(lo, .01, t), lerp(skin, high, step(0, up, t)), -.9)) }); }
    this.row(L, { rows: 16, thick: .020, over: 1.5, hollow: .16, split: 1.1, tone: .25, prefix: 'noneB' });
  }
  /** Measured rear hair leaves room for the sides that were measured with them: short hair from the crown down to the ear fills it. */
  temples() {
    for (const s of [1, -1]) { const L = []; for (let i = 0; i < 4; i++) { const a = lerp(54, 104, i / 3), th = s * a * DEG, f = this.rail(th), line = HAIRLINE(a) - .02; let lo = 0, hi = 2; for (let z = 0; z < 18; z++) { const m = (lo + hi) / 2; if (this.shell(th, f(m))[1] > line) lo = m; else hi = m; } L.push({ n: i, at: t => this.head.world(this.at(th, lerp(.01, lo, t), lerp(-.006, -.022, step(.45, 1, t)), -.9)) }); }
      this.row(s > 0 ? L : L.reverse(), { rows: 14, thick: .016, over: 1.3, hollow: .12, split: .7, sharp: .6, tone: .4, still: 1 }); }
  }
  sides() {
    for (const s of [1, -1]) this.within(s > 0 ? 'left' : 'right', () => {
      const v = this.v; if (v.sides <= 0) return; const n = Math.max(1, Math.round(Math.round(v.sides) * this.many)), Ls = .62 + 2.9 * v.sideLength ** 1.25, long = Ls * this.len > 1.25, k = this.many > 1 ? Math.round(v.sides) / n : 1;
      const L = []; for (let i = 0; i < n; i++) { const th = s * (61 + 15 * v.sideBack + (i + .5) * 20 / n) * DEG, l = Ls * (1 - .10 * i + .05 * chance(i, 5)); L.push({ ...(v.style === 'traced' ? { point: 1 } : {}), at: this.fall(th, l, { lift: .004, ...(v.style === 'traced' ? { lift: -.008, from: .24 } : {}), dir: 1, sweep: s * -4 * DEG, i, n: n, flare: v.flare * .5 - .10, ease: .012, ref: Ls }), width: .075 * v.sideWidth * k, maxW: .095 * v.sideWidth * k, split: .50, sharp: .85, n: i, ...(v.sideTuft ? { width: .034 * v.sideWidth * k, maxW: .045 * v.sideWidth * k, split: .30, sharp: 1 } : {}), ...(v.curls ? { split: .78, sharp: .3 } : {}), ...(v.sideBlunt ? { blunt: v.sideBlunt, split: .8 } : {}) }); }
      const nm = (s > 0 ? 'left' : 'right') + 'HairSide', g = way(this, L[0].at, this.o); if (long) { let f = .34; while (f < .66 && g(f)[1] > this.head.eyeY - .12 * this.H) f += .02; this.chain(nm, [g(f), g(lerp(f, .96, .45)), g(.96)]); } // beside the bangs it stays with the head
      this.row(s > 0 ? L : L.reverse(), { rows: v.curls ? 30 : 16, thick: .020, over: 1.22 / n ** .15, tone: Math.max(lerp(.25, 1, v.bangsMix), Math.min(1, Ls / 1.9)), bones: p => long ? this.along(nm, p) : [['head', 1]], prefix: s > 0 ? 'sideL' : 'sideR' });
    });
  }
  /** Loose hair at the back between two angles, in two layers. */
  back(L, a0 = 80, a1 = 280, { count, outer = true, lift = 0, chainName = 'hairBack' } = {}) { return this.within('rear', () => {
    const v = this.v, n = Math.max(4, Math.round((count ?? v.split) * this.many)), long = L * this.len > 1.05, C = ['R', '', 'L'].map(q => chainName + q), layer = (m, inner, lf, len_, sp) => { const o = []; for (let i = 0; i < m; i++) { const u = (i + (inner ? .5 : .5)) / m, th = lerp(a0, a1, u) * DEG, edge = Math.abs(u * 2 - 1), l = len_ * (1 + (chance(i, 21 + inner) - .5) * .16 * v.uneven - .16 * v.layers * edge ** 2 + (i % 2 ? -.05 : .03) * v.uneven); o.push({ at: this.fall(th, l, { lift: lf + (i % 2) * .005, dir: -1, i: i + inner * .5, n: m, ref: L, deep: [0, 2, 1][inner], ease: [.016, .006, .010][inner] }), split: sp + .08 * (chance(i, 9) - .5), n: i, ...(v.backBlunt ? { blunt: v.backBlunt } : {}) }); } return o; };
    const mainL = layer(n, 0, lift, L, v.splitAt); if (long) { const g = k => way(this, mainL[Math.round(k * (n - 1))].at, this.o); this.chain(C[2], [g(.14)(.42), g(.14)(.70), g(.14)(.97)]); this.chain(C[1], [g(.5)(.42), g(.5)(.70), g(.5)(.97)]); this.chain(C[0], [g(.86)(.42), g(.86)(.70), g(.86)(.97)]); }
    const sw = this.B.sw * .62, bones = p => { if (!long) return [['head', 1]]; const k = clamp(p[0] / sw, -1, 1), a = Math.abs(k), s = k > 0 ? C[2] : C[0]; return [...this.along(C[1], p).map(([b, w]) => [b, w * (1 - a)]), ...this.along(s, p).map(([b, w]) => [b, w * a])].reduce((o, [b, w]) => { const e = o.find(q => q[0] === b); if (e) e[1] += w; else o.push([b, w]); return o; }, []); };
    if (outer) this.use('hairBack').row(mainL, { rows: v.curls ? 34 : long ? 20 : 15, sharp: v.sharp, thick: .020, bones, prefix: this.set.style + 'K', ...(v.curls ? { over: 1.4 } : {}) }); const m = Math.max(5, Math.round(n * .7));
    if (v.curls) this.row(layer(n, 2, lift - .010, L * .93, v.splitAt), { rows: 20, sharp: v.sharp, thick: .018, bones, over: 1.3 }); // what shows between the curls
    this.use('hairInner').row(layer(m, 1, lift - .020, L * (v.layers > .5 ? .99 : .95), Math.min(.85, v.splitAt + .18)), { rows: v.curls ? 26 : long ? 16 : 12, sharp: v.sharp * .8, thick: .012, inner: 1, over: 1.5, bones, hollow: .1, t0: Math.min(.72, lerp(.66, .98, step(.62, .72, v.splitAt)) / L) }); /* from the temples down, or the cheeks where the locks part late: beside a parting the dark inside would show */ this.use('hairBack');
  }); }
  /** Direction from the middle of the skull -> place on the guide surface. */
  onSkull(d, lift = 0) { const th = Math.atan2(d[0], d[2]), q = Math.hypot(d[0], d[2]); let lo = -.95, hi = 1; for (let i = 0; i < 16; i++) { const r = (lo + hi) / 2, p = this.shell(th, r, lift), e = (p[1] - .04) / Math.max(1e-4, Math.hypot(p[0], p[2] + .0)); if (e < d[1] / Math.max(1e-4, q)) lo = r; else hi = r; } return this.shell(th, (lo + hi) / 2, lift); }
  /** height (metres) -> mean place along the locks (0 root .. 1 tip) of what this piece holds so far; the painter's gradient goes by it. */
  tintAt() {
    const { P, A } = this.S, n = P.length / 3, h = this.H * .04, seen = new Map();
    const bin = b => { if (!seen.has(b)) { let s = 0, c = 0; for (let i = this.under || 0; i < n; i++) if (Math.abs(P[i * 3 + 1] - b * h) < h) { s += A[i * 4]; c++; } seen.set(b, c ? s / c : .1); } return seen.get(b); };
    return y => { const b = Math.floor(y / h); return lerp(bin(b), bin(b + 1), y / h - b); };
  }
  /** Combed hair: from a line around the tie to the tie. side 0: the whole hairline. +-1: one half, closed by the parting over the crown.
   *  arc: only the hairline between these two angles, for hair that is half up. */
  combed(tie, n, o = {}) { const was = this.area; if (o.arc) return this.within('rear', () => this.comb(tie, n, o)); this.area = 'rear'; this.comb(tie, n, o); this.area = was; }
  comb(tie, n, { side = 0, arc, low = 0 }) { this.use('hairBack'); const first = side < 0 || arc?.[0] >= 180 ? 100 : 0;
    const edge = curve([[0, .46], [40, .42], [60, .22], [74, .05], [90, -.02], [108, -.10], [128, -.27], [150, -.345], [180, -.36]]), T = unit([tie[0], tie[1] - .04, tie[2]]), P = [];
    const at = a => { const e = edge(Math.abs(((a + 180) % 360 + 360) % 360 - 180)) + low, q = this.head.base(a * DEG, e > 0 ? Math.asin(clamp(e / this.head.crown, 0, 1)) * 2 / Math.PI : e / -this.head.chinY); return unit([q[0], q[1] - .04, q[2]]); };
    if (arc) for (let i = 0; i <= 60; i++) P.push(at(lerp(arc[0], arc[1], i / 60))); else if (!side) for (let i = 0; i <= 90; i++) P.push(at(i * 4)); else { for (let i = 0; i <= 45; i++) P.push(at(side * i * 4)); const A = P[45], B_ = P[0], u = [0, 1, 0]; for (let i = 1; i <= 15; i++) P.push(unit(add(mix(A, u, i / 15), [side * .05, 0, 0]))); for (let i = 1; i <= 15; i++) P.push(unit(add(mix(u, B_, i / 15), [side * .05, 0, 0]))); }
    n = Math.max(7, Math.round(n * Math.min(1.8, this.many))); const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + len(sub(P[i], P[i - 1]))); const all = S[S.length - 1], m = arc ? n : n + 1, L = []; let k0 = 0;
    for (let i = 0; i < m; i++) { const s = all * i / (m - 1); while (k0 < P.length - 2 && S[k0 + 1] < s) k0++; const D = unit(mix(P[k0], P[k0 + 1], clamp((s - S[k0]) / Math.max(1e-6, S[k0 + 1] - S[k0]), 0, 1))); L.push({ n: first + i, at: t => { const k = t * .985, w = Math.acos(clamp(dot(D, T), -1, 1)) || 1e-3, z = Math.sin(w); let d = z < .02 ? D : add(mul(D, Math.sin((1 - k) * w) / z), T, Math.sin(k * w) / z); if (this.v.over) d = add(d, [0, this.v.over * Math.sin(Math.PI * Math.min(1, k * 1.05)) * step(.05, .75, D[2]), 0]); return this.head.world(this.onSkull(unit(d), lerp(arc && this.v.full ? -.050 : -.018, .004, step(0, arc && this.v.full ? .14 : .3, t)) + .014 * Math.sin(Math.PI * k))); } }); }
    // half up: the colour of the loose hair at the same height, or the ends of the combed hair show as dark wedges on it
    const tint = arc && this.v.full ? this.tintAt() : undefined;
    this.row(L, { rows: 12, split: 1.1, thick: .018, tint, over: 1.25, hollow: .10, tone: .3, still: 1, prefix: this.set.style + 'C', about: { tied: 1, has: arc ? undefined : this.o } });
  }
  /** A tail from a tie: tie and direction in shares of H. */
  tail(name, tie, out, L, vol, { strands = 9, dir = -1, curl = 0, first = 0 } = {}) { return this.within('tail', () => { this.use('hairTail'); L *= this.len; strands = Math.max(3, Math.round(strands * this.many));
    const H = this.H, v = this.v, W = q => this.head.world(q), P = [tie, add(add(tie, out, .10 + .10 * vol), [0, .030, 0]), add(add(tie, out, .19 + .16 * vol), [0, -.10 - .05 * L, 0]), add(add(tie, out, .20 + .16 * vol), [0, -.38 * L, 0]), add(add(tie, out, .16 + .13 * vol + .06 * v.flare), [0, -.70 * L, 0]), add(add(tie, out, .12 + .10 * vol + .22 * v.flare + curl), [0, -L, 0])], g = path(P);
    const C_ = t => { const q = g(t), [sx, sn] = this.wave(t, 0, 1); return this.drape(W([q[0] + sx * (Math.abs(out[2]) + .2), q[1], q[2] + sx * Math.abs(out[0]) + sn * .5]), dir, .05 * H * (1 + vol)); }, C = this.path_(C_), all = [], R = curve([[0, .030], [.06, .045 + .02 * vol], [.22, .075 + .075 * vol], [.45, .075 + .085 * vol], [.75, .055 + .060 * vol], [1, v.roll ? .045 + .04 * vol : .012]]), fr = frames(Array.from({ length: 21 }, (_, i) => C(i / 20)), [out[0], .2, out[2]]), pick = t => { const x = clamp(t, 0, 1) * 20, i = Math.min(19, Math.floor(x)), u = x - i, a = fr[i], b = fr[i + 1]; return { C: mix(a.C, b.C, u), S: unit(mix(a.S, b.S, u)), N: unit(mix(a.N, b.N, u)) }; };
    this.chain(name, [C(.10), C(.38), C(.66), C(.97)]); const rows = v.roll ? 30 : 16;
    for (const ring of [0, 1]) { const m = ring ? 5 : strands; for (let i = 0; i < m; i++) { const a0 = (i + ring * .5) / m * 2 * Math.PI, l = ring ? 1.0 : .90 + .12 * chance(i, 31), q = ring ? .35 : .74, tt = Array.from({ length: rows }, (_, k) => (k / (rows - 1)) ** .95), cs = tt.map(t => { const f = pick(t * l), r = R(t) * H * q * (t > .8 ? 1 + .25 * v.uneven * (chance(i, 4) - .3) * (t - .8) * 5 : 1); const a = a0 + (v.roll ? 2 * Math.PI * v.roll * t : 0); return [add(add(f.C, f.S, Math.cos(a) * r), f.N, Math.sin(a) * r), unit(add(mul(f.S, Math.cos(a)), f.N, Math.sin(a)))]; }), F = frames(cs.map(c => c[0]), k => cs[k][1]), id = chance(i, 41 + ring), sp = v.splitAt * .9;
      const w = k => { const t = tt[k]; return R(t) * H * (ring ? .9 : 2.5 * Math.PI / m * .74) * (t < sp ? 1 : Math.max(.04, 1 - ((t - sp) / (1 - sp)) ** 1.4)); }; const more = { closed: true, flip: true, aux: (k, j) => [lerp(.22, 1, tt[k]), LENS[j % 7][0] * (j % 7 > 4 ? .5 : 1), id, ring], bones: p => this.along(name, p) }, h = k => H * .022 * Math.min(1, .5 + 3 * tt[k]) * (tt[k] > .9 ? .5 : 1);
      const asIs = F.map((f, k) => ({ c: f.C, S: mul(f.S, w(k)), V: [mul(f.N, h(k)), mul(f.N, .28 * w(k))], k: [0, 1] })), draw = R_ => R_ === asIs ? this.S.grid(rows, LENS.length, (k, j) => { const [x, y] = LENS[j], { C: c, S, N } = F[k]; return add(add(c, S, w(k) * x), N, H * .022 * y * Math.min(1, .5 + 3 * tt[k]) * (tt[k] > .9 ? .5 : 1) - .28 * w(k) * x * x); }, { ...more, fanStart: F[0].C, fanEnd: add(F[rows - 1].C, F[rows - 1].T, w(rows - 1)) })
        : this.S.grid(rows, LENS.length, (k, j) => { const [x, y] = LENS[j], r = R_[k]; return add(add(add(r.c, r.S, x), r.V[0], y), r.V[1], -x * x); }, { ...more, fanStart: R_[0].c, fanEnd: add(R_[rows - 1].c, unit(sub(R_[rows - 1].c, R_[rows - 2].c)), len(R_[rows - 1].S)) }); all.push({ id: ring ? '' : this.set.style + 'T' + (first + i), n: first + i + ring * 50, rows: asIs, tt, draw }); } }
    this.put(all, { prefix: this.set.style + 'T', about: { tail: 1, mid: C(.5), has: this.o }, o: { ...this.o, fit: .5, bend: 0, curl: 0, len: 1 } });
    this.tie(C(0), unit(sub(C(.05), C(0))), .046 + .016 * vol, out);
  }); }
  /** Path of hair that hangs in one piece, after the values of its area. */
  path_(C) { return way(this, C, { ...this.o, len: 1, lean: 0, lift: 0 }, { tail: 1, mid: C(.5) }); }
  /** What holds a tail: a band, or a band with a bow. */
  tie(c, T, r, out, hold) { const first = this.T.count; (this.tieAt ||= []).push({ c, out: unit(out), r: r * this.H });
    const H = this.H, n = 14, U = unit(cross(T, [0, 1, .01])), V = cross(U, T), ring = Array.from({ length: n + 2 }, (_, i) => { const a = i / n * 2 * Math.PI; return add(add(add(c, T, .012 * H), U, Math.cos(a) * r * H), V, Math.sin(a) * r * H); }); if (this.v.tie === 'none') return;
    tube(this.T, frames(ring, i => unit(sub(ring[i], c))), 8, .017 * H, .014 * H, { capA: 0, capB: 0 });
    if (this.v.tie === 'ribbon') bow(this.T, add(add(c, T, .012 * H), [out[0], .35, out[2]], r * H * 1.1), unit([-out[2] || 1, 0, out[0]]), [0, 1, 0], .17 * H * this.v.tieSize, 1);
    if (hold) for (let i = first; i < this.T.count; i++) for (let k = 0; k < 4; k++) { this.T.B[i * 4 + k] = (hold[k] || hold[0])[0]; this.T.W[i * 4 + k] = hold[k] ? hold[k][1] : 0; } // one at the end of a braid goes where the braid goes
  }
  bun(c, out, r) { return this.within('tail', () => { r *= this.o.wide ?? 1; this.use('hairTail'); const H = this.H, n = 30, m = 16, o = this.head.world(add(c, out, r * (.72 - .40 * ((this.o.fit ?? .5) - .5)))), N = unit(out), U = unit(cross([0, 1, 0], N)), V = cross(N, U); this.S.grid(m, n, (i, j) => { const a = j / n * 2 * Math.PI, b = lerp(.06, .96, i / (m - 1)) * Math.PI, g = Math.sin(a * 1 + b * 5.2), k = r * H * (1 + .060 * g), s = Math.sin(b) ** .9; return add(add(add(o, U, Math.cos(a) * s * k), V, Math.sin(a) * s * k), N, Math.cos(b) * k * .80); }, { closed: true, flip: true, fanStart: add(o, N, r * H * .80), aux: (i, j) => { const q = Math.sin(j / n * 2 * Math.PI + lerp(.06, .96, i / (m - 1)) * Math.PI * 5.2); return [.25, 1 - Math.abs(q) * .9 - (q > 0 ? .1 : 0), .4, 0]; }, bones: () => [['head', 1]] }); this.tie(this.head.world(add(c, out, .01)), N, r * .80, out); this.tieAt.pop(); this.tieAt.push({ c: o, out: N, r: r * H, round: 1 }); }); }
  braid(name, P, r, area = 'tail') { return this.within(area, () => { this.use('hairTail'); if (area === 'tail') { r *= this.o.wide ?? 1; const k = this.len; if (k !== 1) P = P.map((q, i) => i ? [q[0], P[0][1] + (q[1] - P[0][1]) * k, q[2]] : q); } // three strands on a figure of eight
    const H = this.H, v = this.v, g = path(P), dir = P[P.length - 1][2] > 0 ? 1 : -1, C = this.path_(t => this.drape(this.head.world(g(t)), dir, r * H * 1.1)), N = 34, fr = frames(Array.from({ length: N + 1 }, (_, i) => C(i / N * .90)), [P[0][0] * 2, .1, P[0][2] * 2 || .1]); let L = 0; for (let i = 0; i < N; i++) L += len(sub(fr[i + 1].C, fr[i].C)); const L0 = L; const turns = Math.max(3, Math.round(L / (r * H * (this.guide ? 4.4 : 3.3))));
    this.chain(name, [C(.02), C(.34), C(.66), C(.97)]);
    const leaf = this.guide && area === 'braid' ? this.T_?.fine?.braid?.leaf : 0;
    // plaited locks as plump leaves that lie over each other in turns: outer edge to middle, left, right, left
    if (leaf) { const m = leaf * 2, U = 8, V = 10, far = [0]; for (let i = 0; i < N; i++) far.push(far[i] + len(sub(fr[i + 1].C, fr[i].C))); const even = t => { const q = t * far[N]; let k = 0; while (k < N - 1 && far[k + 1] < q) k++; return k + (q - far[k]) / Math.max(1e-6, far[k + 1] - far[k]); };
       for (let i = 0; i < m; i++) { const t = (i + .5) / m, sd = i % 2 ? 1 : -1, x = Math.min(N - .01, even(t)), k = Math.floor(x), u = x - k, f0 = fr[k], f1 = fr[k + 1], c = mix(f0.C, f1.C, u), S = unit(mix(f0.S, f1.S, u)), F = unit(mix(f0.N, f1.N, u)), T = unit(sub(f1.C, f0.C)), w = r * H * lerp(1, .78, t), L = Math.max(w * .95, L0 / m * 2.1), A = unit(add(T, S, -sd * .46)), O = unit(add(S, A, -dot(S, A))), at = add(add(c, S, sd * w * .40), T, -L * .15);
      this.S.grid(U, V, (a, b) => { const q = lerp(.06, .94, a / (U - 1)), h = Math.sin(Math.PI * q) ** .72, p = b / V * 2 * Math.PI, along = (q - .5) * 2 * L; return add(add(add(at, A, along), O, Math.cos(p) * w * .50 * h * (1.1 - .35 * q)), F, Math.sin(p) * w * .58 * h + w * .16 * (.5 - q)); }, { closed: true, flip: sd > 0, fanStart: add(at, A, -L), fanEnd: add(at, A, L), aux: (a, b) => [lerp(.2, .85, t), Math.cos(b / V * 2 * Math.PI), (i * .37) % 1, .2], bones: p => this.along(name, p) }); } }
    else for (let s = 0; s < 3; s++) { const rows = turns * 7 + 1, Q = Array.from({ length: rows }, (_, i) => { const t = i / (rows - 1), x = t * N, k = Math.min(N - 1, Math.floor(x)), u = x - k, a = t * turns * 2 * Math.PI + s * 2 * Math.PI / 3, w = r * H * lerp(1, .62, t), c = mix(fr[k].C, fr[k + 1].C, u); return [add(add(c, fr[k].S, Math.sin(a) * w * .62), fr[k].N, Math.sin(2 * a) * w * (this.guide ? .40 : .30)), fr[k].N, w]; }), F = frames(Q.map(q => q[0]), k => Q[k][1]); tube(this.S, F, 9, k => Q[k][2] * (this.guide ? .52 : .60), k => Q[k][2] * .46, { aux: (k, j) => [lerp(.2, .85, k / (rows - 1)), Math.cos(j / 9 * 2 * Math.PI), .2 + s * .3, this.guide ? .2 : 0], bones: p => this.along(name, p) }); }
    const e = C(.90), d = unit(sub(C(.95), C(.86))), L2 = []; for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * Math.PI, o = [Math.cos(a) * r * H * .5, 0, Math.sin(a) * r * H * .5]; L2.push({ loose: 1, width: r * .42, at: t => add(add(e, d, t * r * H * 3.0), o, Math.sin(Math.PI * Math.min(1, t * 1.15 + .05))) }); } this.row(L2, { rows: 7, split: .4, thick: .020, bones: p => this.along(name, p), still: 1 }); this.tie(e, d, r * .66, [0, .3, dir], this.along(name, e));
  }); }
  /** Thin braids in front of the ears, next to loose hair. */
  sideBraids() { const v = this.v, L = .35 + 1.5 * v.sideBraidLength, r = .030 * v.sideBraidWidth; for (const s of [1, -1]) { if (v.sideBraid !== 'both' && v.sideBraid !== (s > 0 ? 'left' : 'right')) continue; const own = this.guide && this.T_?.fine?.braid; if (own) { this.reachOut = own.out; this.braid((s > 0 ? 'left' : 'right') + 'HairBraid', own.at.map(([a, y, l]) => this.guide.hang(s * a, y, l)), own.r, 'braid'); this.reachOut = 0; continue; } const c = this.shell(s * 66 * DEG, .16, .012), o = this.shell(s * 68 * DEG, -.02, .022), x = o[0]; this.braid((s > 0 ? 'left' : 'right') + 'HairBraid', [c, o, [x + s * .01, -.45 * L, o[2] + .03], [x - s * .01, -L, o[2] + .06]], r, 'braid'); } }
  ahoge() { const v = this.v; if (v.ahoge <= 0) return; const H = this.H, top = this.head.crown + (this.stands([0, 1, 0]) + this.full([0, this.head.crown, -.03], [0, 1, 0])) * .85, L = .12 + .26 * v.ahoge, g = path([[.005, top - .02, -.03], [.02, top + L * .45, -.03 - .05 * L], [.07, top + L * .78, .02], [.13 + .1 * L, top + L * .62, .10 * L * 3]]); this.row([{ loose: 1, width: .030, at: t => this.head.world(g(t)) }], { rows: 11, split: .25, thick: .014, still: 1 }); }
  build() { const out = this.make(); if (!this.guide) trim(this.P, this.solids, { from: this.head.world([0, .44, 0])[1], keep: { hairBack: this.ground } }); return out; }
  make() {
    const v = this.v, rear = this.set.area.rear || this.set.all, D = (x, y, z) => unit([x, y, z]), vr = { ...v, ...rear.hair }, vt = { ...v, ...this.set.area.tail?.hair }, L = .80 + 3.05 * vr.length ** 1.6, n = Math.round(vr.split), tl = .35 + 2.6 * vt.tailLength, tv = vt.tailVolume, hi = lerp(-.24, .50, v.tailHeight);
    if (v.style === 'traced' && this.T_?.fine) { this.guide = new Guide(this.head, this.T_.fine, v.volume); this.use('hairInner').skullCap(); fineHair(this, this.T_.fine); this.use('hairBack').ahoge(); if (v.sideBraid !== 'none') this.sideBraids(); return [...Object.values(this.P), this.T].filter(q => q.count); }
    // every part is either measured or made from the formulas; areas of the measured one are only laid where they are asked for
    const T = this.T_ && !this.T_.fine ? this.T_ : null, own = { rear: T && v.style === 'traced', bangs: T && v.bangs === 'own', left: T && v.side === 'own', right: T && v.side === 'own' }, all = own.rear && own.bangs && own.left;
    this.use('hairBack'); if (!all || !T.sheets) this.roots(); if (T && (own.rear || own.bangs || own.left)) tracedHair(this, T, a => own[a]); if (!own.bangs) this.use('hairBangs').bangs(); if (!own.left) { this.use('hairSides'); if (own.rear) this.temples(); this.sides(); } this.use('hairBack').ahoge();
    if (own.rear) { if (v.sideBraid !== 'none') this.sideBraids(); return [...Object.values(this.P), this.T].filter(q => q.count); }
    if (v.sideBraid !== 'none') this.sideBraids(); if (!['down', 'half', 'halftwin'].includes(v.style)) { this.combing(rear.fit); this.o = rear; } const skull = (a, y) => { const q = this.onSkull(unit([Math.sin(a * DEG), (y - .04) / .42, Math.cos(a * DEG)]), .004); return q; };
    const side = (s, a, y, go) => { const c = skull(s * a, y); go(c, D(c[0], .12, c[2] * .9), s > 0 ? 'left' : 'right'); };
    if (v.style === 'down') this.back(L);
    if (v.style === 'half') { this.back(L, 84, 276); const c = skull(180, .24); this.combed(c, 13, { arc: [-112, 112], low: .12 }); this.tail('hairTail', c, D(0, .05, -1), Math.min(tl, 1.4), tv * .55, { strands: 7 }); }
    if (v.style === 'pony') { const c = skull(180, hi); this.combed(c, Math.max(20, n + 8)); this.tail('hairTail', c, D(0, .30 * (hi > .1 ? 1 : 0), -1), tl, tv); }
    if (v.style === 'sidetail') { const a = v.sideAt || 118; this.combed(skull(a, hi), Math.max(20, n + 8)); side(1, a, hi, (c, o) => this.tail('hairTail', c, o, tl, tv, { dir: 1 })); }
    if (v.style === 'twin') for (const s of [1, -1]) side(s, 112, hi, (c, o, nm) => { this.combed(c, Math.max(16, Math.round(n * .8)), { side: s }); this.tail(nm + 'HairTail', c, o, tl, tv, { dir: v.tailFront ? 1 : -1, first: s > 0 ? 0 : 100 }); });
    if (v.style === 'halftwin') { this.back(L, 80, 280); for (const s of [1, -1]) side(s, 126, Math.max(.20, hi), (c, o, nm) => { this.combed(c, 9, { arc: s > 0 ? [8, 172] : [188, 352], low: v.full && this.T_ ? .34 : .16 }); this.tail(nm + 'HairTail', c, o, tl, tv, { strands: 7, dir: v.tailFront ? 1 : -1, first: s > 0 ? 0 : 100 }); }); }
    if (v.style === 'bun') { const c = skull(180, hi); this.combed(c, Math.max(20, n + 8)); this.bun(c, D(0, c[1] - .04, c[2]), .11 + .10 * tv); }
    if (v.style === 'buns') for (const s of [1, -1]) side(s, 128, Math.max(hi, .18), (c, o) => { this.combed(c, Math.max(16, Math.round(n * .8)), { side: s }); this.bun(c, D(c[0], c[1] - .04, c[2]), .085 + .085 * tv); });
    if (v.style === 'braid') { const c = skull(180, Math.min(hi, -.05)); this.combed(c, Math.max(20, n + 8)); this.braid('hairTail', [c, add(c, [0, -.06, -.07]), add(c, [0, -.45 * tl, -.05]), add(c, [0, -tl, 0])], .060 + .050 * tv); }
    if (v.style === 'braids') for (const s of [1, -1]) side(s, 116, -.16, (c, o, nm) => { this.combed(c, Math.max(16, Math.round(n * .8)), { side: s }); this.braid(nm + 'HairTail', [c, add(c, [s * .05, -.07, .0]), add(c, [s * .03, -.45 * tl, v.tailFront ? .22 : -.06]), add(c, [0, -tl, v.tailFront ? .28 : -.06])], .050 + .045 * tv); });
    return [...Object.values(this.P), this.T].filter(q => q.count);
  }
}
/** A bow: two loops, two ends and the knot. c: middle, X: along the loops, Y: up. */
export function bow(P, c, X, Y, s, tails = 1, bones, keep = q => q) {
  const N = unit(cross(X, Y)), at = (x, y, z) => keep(add(add(add(c, X, x * s), Y, y * s), N, z * s));
  for (const m of [1, -1]) {
    P.grid(13, 9, (i, j) => { const a = i / 12 * 2 * Math.PI, v = j / 8 * 2 - 1, r = (1 - Math.cos(a)) / 2, x = .07 + .50 * r ** .85, w = lerp(.085, .235, r ** .8) * (1 - .10 * bump(r - .5, .3)), z = .105 * Math.sin(a) + .02 * v * v + .012 * Math.cos(v * 9) * bump(r - .25, .3); return at(m * x, v * w + .045 * r, z + .02); }, { closed: false, flip: m > 0, bones, aux: () => [.5, 0, 1, 0] });
    if (tails) P.grid(7, 5, (i, j) => { const t = i / 6, v = j / 4 * 2 - 1, w = lerp(.060, .150, t), cut = t === 1 ? .05 * (1 - Math.abs(v)) : 0; return at(m * (.06 + .19 * t * tails) + v * w * .9 + m * t * .05, -.05 - .50 * t * tails + cut + v * m * .07 * t, .025 - .015 * t + .012 * Math.sin(t * 5 + v)); }, { bones, flip: false, aux: () => [.5, 0, 1, 0] });
  }
  P.grid(7, 10, (i, j) => { const b = lerp(.1, .9, i / 6) * Math.PI, a = j / 10 * 2 * Math.PI, r = Math.sin(b) ** .6; return at(.090 * r * Math.cos(a), .096 * Math.cos(b), .040 + .105 * r * Math.sin(a)); }, { closed: true, flip: false, bones, fanStart: at(0, .098, .04), fanEnd: at(0, -.098, .04), aux: () => [.5, 0, 1, 0] });
}
