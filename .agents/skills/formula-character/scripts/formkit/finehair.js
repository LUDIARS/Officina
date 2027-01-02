// Hair in layers, from a short description: a parting, a curtain (how far the hair stands from the head at each height), single locks with a few
// places each, and fans of locks. Every lock is one body with a tip; what it lies over shows between its neighbours, so nothing has to be painted in.
// Lengths are shares of the head height, angles degrees: az 0 to the front, + to her left; el 90 at the crown.
import { add, bump, chance, clamp, cross, curve, dot, len, lerp, mix, mul, path, step, sub, unit } from './math.js';
import { way } from './locks.js';

const DEG = Math.PI / 180, MID = [0, .03, -.035];
/** Section of a lock: seven places outside, three inside. x across, y: share of the outer (+) or inner (-) vector. */
const SECTION = [[1, 0], [.84, .50], [.48, .86], [0, 1], [-.48, .86], [-.84, .50], [-1, 0], [-.62, -.9], [0, -1], [.62, -.9]], BACK = 7;
const slerp = (a, b, t) => { const w = Math.acos(clamp(dot(a, b), -1, 1)); if (w < 1e-3) return unit(mix(a, b, t)); const s = Math.sin(w); return add(mul(a, Math.sin((1 - t) * w) / s), b, Math.sin(t * w) / s); };
const dirOf = (az, el) => { const a = az * DEG, e = el * DEG; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; };

/** The surface hair lies on: the skull pushed out, and below it a curtain. All in shares of H around the point between the eyes. */
export class Guide {
  constructor(head, spec, volume) {
    this.head = head; this.puff = (spec.puff ?? .045) * (.55 + .45 * volume / .4); const n = this.n = 72, m = this.m = 46, T = this.T = new Float32Array(n * m), C = new Uint8Array(n * m);
    for (let a = 0; a < 144; a++) for (let k = 0; k <= 90; k++) { const v = sub(head.base(a / 144 * 2 * Math.PI, 1 - k / 90 * 1.98), MID), r = len(v), j = Math.round((Math.atan2(v[0], v[2]) / (2 * Math.PI) + 1) * n) % n, i = clamp(Math.round((Math.asin(v[1] / r) / Math.PI + .5) * (m - 1)), 0, m - 1); if (r > T[i * n + j]) T[i * n + j] = r; C[i * n + j] = 1; }
    for (let i = m - 1; i >= 0; i--) for (let j = 0; j < n; j++) if (!C[i * n + j]) T[i * n + j] = i < m - 1 ? T[(i + 1) * n + j] : T[(m - 2) * n + j] || head.crown - MID[1];
    for (let z = 0; z < 3; z++) { const S = T.slice(); for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) T[i * n + j] = .5 * S[i * n + j] + .125 * (S[Math.max(0, i - 1) * n + j] + S[Math.min(m - 1, i + 1) * n + j] + S[i * n + (j + 1) % n] + S[i * n + (j + n - 1) % n]); }
    const sh = spec.shell; if (sh) for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const e = (i / (m - 1) - .5) * Math.PI, a = j / n * 2 * Math.PI, c = Math.cos(e), z = Math.cos(a) * c, E = sh[4] || 2.6, q = ((Math.abs(Math.sin(a) * c) / sh[0]) ** E + (Math.abs(Math.sin(e)) / sh[1]) ** E + (Math.abs(z) / sh[z > 0 ? 2 : 3]) ** E) ** (-1 / E) - this.puff; if (e > -.75) T[i * n + j] = lerp(T[i * n + j], Math.max(T[i * n + j], q), step(-.75, -.38, e)); }
    this.top = spec.top ?? 1.0; this.rows = spec.curtain ? curve(spec.curtain.map(r => [-r[0], ...r.slice(1)])) : null; this.low = spec.curtain ? spec.curtain[0][0] : -.02;
  }
  r(d) { const { n, m, T } = this, x = (Math.atan2(d[0], d[2]) / (2 * Math.PI) + 1) * n, y = (Math.asin(clamp(d[1], -1, 1)) / Math.PI + .5) * (m - 1), j = Math.floor(x), i = Math.min(m - 2, Math.floor(y)), u = x - j, w = y - i, g = (a, b) => T[a * n + b % n]; return lerp(lerp(g(i, j), g(i, j + 1), u), lerp(g(i + 1, j), g(i + 1, j + 1), u), w); }
  /** In a direction from the middle of the skull. */
  skull(d, lift = 0) { return add(MID, d, (this.r(d) + this.puff + lift) * lerp(1, this.top, Math.max(0, d[1]) ** 2)); }
  /** At an angle and a height: the same surface, and below the first row of the curtain the curtain. */
  hang(az, y, lift = 0) {
    const a = az * DEG, at = (q, l) => { let lo = -80, hi = 89; for (let i = 0; i < 18; i++) { const e = (lo + hi) / 2; if (this.skull(dirOf(az, e), l)[1] < q) lo = e; else hi = e; } return this.skull(dirOf(az, lo), l); };
    if (!this.rows || y > this.low) return at(y, lift); const k = step(this.low, this.low - .22, y), [rx, rf, rb, zc] = this.rows(-y), top = at(Math.max(y, this.low - .22), lift), e = 2.3, s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a)), rz = Math.cos(a) > 0 ? rf : rb, R = 1 / ((s / rx) ** e + (c / rz) ** e) ** (1 / e) + lift, q = [Math.sin(a) * R, y, zc + Math.cos(a) * R]; return [lerp(top[0], q[0], k), y, lerp(top[2], q[2], k)];
  }
}

/** Locks of a head of hair. hair: Hair, spec: sculpt.fine.hair. */
export function fineHair(hair, spec) {
  const v = hair.v, H = hair.H, G = new Guide(hair.head, spec, v.volume), W = q => hair.head.world(q), list = [], P = spec.part || {}, whorl = dirOf(...(P.whorl || [180, 68])), front = dirOf(...(P.front || [0, 52]));
  const val = a => ({ ...v, ...hair.set.area[a]?.hair }), root = s => slerp(front, whorl, clamp(s, 0, 1.2)); let no = 0;
  /** One lock. s: place of its root on the parting (or dir: [az, el]); to: places [az, y, lift]; via: direction it passes on the skull; free: further places, each a step from the one before; sink: how deep the root sits in the hair; w, th: half width and thickness; sp: where it starts to taper. */
  const lock = (k, o) => {
    const i = no++, r = q => chance(i, q), long = val(k === 'b' ? 'bangs' : k === 's' ? 'left' : 'rear')[k === 'b' ? 'traceBangs' : 'traceLength'], d0 = o.dir ? dirOf(...o.dir) : root(o.s ?? .5), T = o.to || [], lift = o.lift || 0, d1 = o.via || !T.length ? dirOf(...(o.via || o.dir)) : o.via ? dirOf(...o.via) : (q => unit(sub(q, MID)))(G.hang(T[0][0], T[0][1])), L = [], m = o.sk ?? 8;
    for (let j = 0; j < m; j++) { const t = j / m; L.push(G.skull(slerp(d0, d1, t), lift * step(0, .5, t) + (o.rise || 0) * Math.sin(Math.PI * t) - (o.sink || 0) * (1 - t))); } if (o.via) L.push(G.skull(d1, lift)); for (const [az, y, l] of T) L.push(G.hang(az, y, lift + (l || 0))); for (const q of o.free || []) L.push(add(L.at(-1), q)); // free: steps in the air, for what stands off the head
    const cum = [0]; for (let j = 1; j < L.length; j++) cum.push(cum[j - 1] + len(sub(L[j], L[j - 1]))); const all = cum.at(-1), g = curve(L.map((q, j) => [cum[j] / all + j * 1e-7, ...q])), soft = path(Array.from({ length: 41 }, (_, j) => g(j / 40))), end = unit(sub(soft(1), soft(.94)));
    const at0 = t => { const s = t * long; return s <= 1 ? soft(s) : add(soft(1), end, (s - 1) * all); }, wv = o.wave || 0, ph = r(3) * 6.28, n = o.rows || clamp(Math.round(all * 10) + 9, 11, 28), sp = o.sp ?? .5, w = o.w ?? .05, th = o.th ?? .012, pow = o.pow ?? 1.3, r0 = o.r0 ?? .42, roll = (o.roll ?? .10) * (r(5) - .5) * 2, tt = Array.from({ length: n }, (_, j) => (j / (n - 1)) ** clamp(.85 + .3 * all, 1, 1.45));
    const C = tt.map(t => { let c = at0(t); if (wv) { const f = step(.25, .9, t), a = ph + 2 * Math.PI * (o.wn || 1.4) * t, R = unit([c[0], 0, c[2] + .04]), S = [R[2], 0, -R[0]]; c = add(add(c, S, wv * f * Math.sin(a)), R, wv * .6 * f * Math.cos(a)); } return hair.clear(W(c), (o.e ?? 1) + lift * 100); });
    const ax = hair.head.z0 - .035 * H, rows = C.map((c, j) => {
      const t = tt[j], Tn = unit(sub(C[Math.min(n - 1, j + 1)], C[Math.max(0, j - 1)])), low = step(hair.head.eyeY + .10 * H, hair.head.eyeY - .25 * H, c[1]), m = W(MID); let N = unit([c[0], (c[1] - m[1]) * (1 - low), c[2] - ax]); N = unit(add(N, Tn, -dot(N, Tn))); let S = cross(N, Tn); const a = roll * step(.2, 1, t) + (o.turn || 0) * t; if (a) { const q = add(mul(S, Math.cos(a)), N, Math.sin(a)); N = add(mul(N, Math.cos(a)), S, -Math.sin(a)); S = q; }
      const grow = lerp(r0, 1, step(0, o.full ?? .42, t)), tip = t < sp ? 1 : Math.max(0, 1 - ((t - sp) / (1 - sp)) ** pow), hw = Math.max(.0016, w * grow * tip) * H, hug = Math.min(hw * .55, hw * hw / (2 * .36 * H)), thick = th * H * lerp(.45, 1, step(0, .35, t)) * Math.max(.10, tip ** .7);
      return { c: add(c, N, -hug * .3), S: mul(S, hw), V: [mul(N, hug + thick), mul(N, hug - thick * .55)] };
    });
    const mid = rows[n >> 1].c, a = Math.atan2(mid[0], mid[2] - hair.head.z0) / DEG, area = k === 'b' ? 'bangs' : k === 'k' ? 'rear' : o.side || (a > 0 ? 'left' : 'right');
    list.push({ k, a, area, n: i, rows, tt, lay: o.lay || 0, tone: o.tone ?? 1, flat: o.flat || 0, lit: o.lit, chain: o.chain, all });
  };
  for (const o of spec.locks || []) lock(o.k || 'b', o);
  for (const f of spec.fans || []) for (let i = 0; i < f.n; i++) {
    const u = f.n > 1 ? i / (f.n - 1) : .5, q = s => chance(i, (f.seed || 0) + s), az = lerp(f.az[0], f.az[1], u) + (f.ja ?? 2) * (q(1) - .5) * 2, zig = i % 2 ? 1 : -1, y = curveOf(f.y, u) + (f.jy ?? .05) * (q(2) * 1.2 - .6 + .5 * zig), lift = (f.lift || 0) + (f.jl ?? .006) * (q(3) + (i % 2) * .8), y0 = f.y0 ?? -.02, far = (f.out || 0) * lerp(.6, 1.3, q(4)), sw = (f.sway ?? 3) * (q(5) - .5) * 2, K = f.k || 'k';
    const to = [[az, y0, 0]], m = Math.max(2, Math.round((y0 - y) / .30)); for (let j = 1; j <= m; j++) { const t = j / m; to.push([az + sw * Math.sin(Math.PI * 1.5 * t) + (f.gather || 0) * t * Math.sign(((az + 540) % 360) - 180 || 1), lerp(y0, y, t), far * t ** 2.2]); } const hk = (f.hook || 0) * (q(9) + .35) * (q(10) < (f.same ?? .5) ? -1 : 1); if (hk) to.push([to.at(-1)[0] + hk, y - .070, to.at(-1)[2] + (f.up || 0)]);
    lock(K, { s: curveOf(f.s, u), to, lift, w: f.w * lerp(1 - (f.jw ?? .18), 1 + (f.jw ?? .18), q(6)), th: f.th, sp: clamp((f.sp ?? .55) + .12 * (q(7) - .5), .05, .95), pow: f.pow, r0: f.r0, full: f.full, wave: (f.wave || 0) * lerp(.4, 1.2, q(8)), wn: f.wn, lay: f.lay, tone: f.tone, roll: f.roll, rise: f.rise, side: f.side, chain: f.chain, e: f.e, flat: f.flat });
  }
  draw(hair, list, spec, G, lock);
  return G;
}
/** A number, or a few of them spread evenly from one side to the other. */
const curveOf = (v, u) => { if (!Array.isArray(v)) return v ?? 0; const x = u * (v.length - 1), i = Math.min(v.length - 2, Math.floor(x)); return v.length === 1 ? v[0] : lerp(v[i], v[i + 1], x - i); };

function draw(hair, L, spec, G) {
  const H = hair.H, v = hair.v, B = hair.B, eye = hair.head.eyeY, crown = hair.head.world([0, hair.head.crown, 0])[1], all = {}, foot = eye - (spec.reach || 1) * H;
  const of = a => hair.set.area[a] || hair.set.all, line = l => l.line ||= way(hair, path(l.rows.map(r => r.c)), { ...of(l.area), lean: 0, lift: 0 }), ends = l => l.rows.at(-1).c[1], main = l => !l.lay;
  // chains of bones: three behind, one on each side; short hair has one link less to swing with
  const back = L.filter(l => l.k === 'k' && main(l)), near = a => back.reduce((b, l) => Math.abs(((l.a - a) % 360 + 540) % 360 - 180) < Math.abs(((b.a - a) % 360 + 540) % 360 - 180) ? l : b, back[0]), head = () => [['head', 1]]; let weigh = head; const side = {};
  const long = back.length && Math.min(...back.map(ends)) < B.y.pit + .10 * B.h, from = long ? [.34, .64, .96] : [.52, .97];
  if (back.length) { const C = [['R', -128], ['', 180], ['L', 128]].map(([s, a]) => { const l = near(a), n = 'hairBack' + s; hair.chain(n, from.map(line(l))); return n; }), sw = long ? B.sw * .62 : .30 * H; weigh = p => { const k = clamp(p[0] / sw, -1, 1), a = Math.abs(k), s = k > 0 ? C[2] : C[0], o = []; for (const [n, f] of [[C[1], 1 - a], [s, a]]) if (f > .002) for (const [b, w] of hair.along(n, p)) { const e = o.find(q => q[0] === b); if (e) e[1] += w * f; else o.push([b, w * f]); } return o; }; }
  for (const s of [1, -1]) { const A = L.filter(l => l.k === 's' && main(l) && Math.sign(l.a) === s && ends(l) < eye - .42 * H); if (!A.length) continue; const l = A.reduce((b, q) => q.all > b.all ? q : b), n = (s > 0 ? 'left' : 'right') + 'HairSide'; hair.chain(n, [.46, .70, .97].map(line(l))); side[s] = n; }
  const tone = { b: lerp(.25, 1, v.bangsMix), s: lerp(.25, 1, v.sideMix), k: 1 }, letter = { b: 'B', s: 'S', k: 'K' };
  for (const l of L) { const n = l.rows.length, sgn = Math.sign(l.a) || 1, bones = l.k === 'b' ? head : l.k === 's' ? side[sgn] ? p => hair.along(side[sgn], p) : head : weigh;
    (all[l.area] ||= []).push({ id: 'traced' + letter[l.k] + l.n, n: l.n, rows: l.rows, tt: l.tt, draw: (R, q) => hair.S.grid(n, SECTION.length, (i, j) => { const [x, y] = SECTION[j], r = R[i]; return add(add(r.c, r.S, x), y > 0 ? r.V[0] : r.V[1], Math.abs(y)); }, { closed: true, flip: false, fanStart: R[0].c, fanEnd: add(R[n - 1].c, unit(sub(R[n - 1].c, R[n - 2].c)), .004 * H),
      aux: (i, j) => [clamp(lerp((crown - R[i].c[1]) / (crown - foot), l.tt[i], spec.tips ?? .45) * tone[l.k] * l.tone, 0, 1), SECTION[j % 10][0] * (j % 10 >= BACK ? .6 : 1), (q.n * .618) % 1, (j % 10 >= BACK && !l.lit ? .5 : 0) + (l.lay === 2 ? 1 : 0)], uvAt: (i, j) => [len(R[i].S) / H, l.tt[i]], bones }) }); }
  for (const a of ['rear', 'left', 'right', 'bangs']) if (all[a]) hair.within(a, () => hair.use(a === 'bangs' ? 'hairBangs' : a === 'rear' ? 'hairBack' : 'hairSides').put(all[a], { prefix: 'traced' + (a === 'bangs' ? 'B' : a === 'rear' ? 'K' : 'S'), split: true }));
}
