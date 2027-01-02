// Changes to finished locks. Formula hair and traced hair both end as rows of places with a width and a thickness; everything here works on those
// rows, so a lock can be longer, wider, bent, twisted or closer to the body whatever it was made from. Values that change nothing touch nothing.
import { add, chance, clamp, cross, dot, len, lerp, mix, mul, step, sub, turn, unit } from './math.js';

/** Values every lock has, with the ones that leave it alone. The same names count for all hair, for one area and for one lock. */
export const NEUTRAL = { fit: .5, many: 1, wide: 1, fat: 1, taper: 0, rand: 0, open: 0, gap: 0, twist: 0, bend: 0, curl: 0, wavy: 0, waven: 2, len: 1 };
/** Values only one lock has: where its root points, and a shift around the head. */
export const ALONE = { lean: 0, lift: 0, turn: 0 };
export const AREAS = { bangs: '前髪', left: '左の横髪', right: '右の横髪', rear: '後ろ髪', tail: '結んだ髪' };
const PATH = ['fit', 'bend', 'curl', 'wavy', 'len', 'lean', 'lift', 'turn'], SHAPE = ['wide', 'fat', 'taper', 'rand', 'open', 'gap', 'twist'];
const off = (o, K) => K.some(k => o[k] !== undefined && o[k] !== (NEUTRAL[k] ?? 0));
export const moves = o => off(o, PATH), changes = o => off(o, PATH) || off(o, SHAPE);

/** How far a place is from head and clothes, and which way leads away from them. */
export class Lay {
  constructor(hair) {
    const h = hair.head, H = hair.H, B = hair.B, n = this.n = 48, m = this.m = 40, T = this.T = new Float32Array(n * m).fill(0); this.c = h.world([0, .02, -.03]); Object.assign(this, { H, B, outer: hair.outer, h });
    const put = q => { const v = sub(h.world(q), this.c), r = len(v), j = Math.round((Math.atan2(v[0], v[2]) / (2 * Math.PI) + 1) * n) % n, i = clamp(Math.round((Math.asin(v[1] / r) / Math.PI + .5) * (m - 1)), 0, m - 1); T[i * n + j] = Math.max(T[i * n + j], r); };
    for (let a = 0; a < 96; a++) for (let k = 0; k <= 60; k++) put(h.base(a / 96 * 2 * Math.PI, 1 - k / 60 * 1.97));
    for (let j = 0; j < n; j++) { let low = m; for (let i = 0; i < m; i++) if (T[i * n + j]) { low = i; break; } for (let i = low; i < m; i++) if (!T[i * n + j]) T[i * n + j] = i > low ? T[(i - 1) * n + j] : 0; }
  }
  head(p) { const v = sub(p, this.c), r = len(v) || 1e-6, { n, m, T } = this, x = (Math.atan2(v[0], v[2]) / (2 * Math.PI) + 1) * n, y = (Math.asin(clamp(v[1] / r, -1, 1)) / Math.PI + .5) * (m - 1), j = Math.floor(x), i = Math.min(m - 2, Math.floor(y)), u = x - j, w = y - i, g = (a, b) => T[a * n + b % n], R = lerp(lerp(g(i, j), g(i, j + 1), u), lerp(g(i + 1, j), g(i + 1, j + 1), u), w); return { d: r - R, g: mul(v, 1 / r) }; }
  cloth(p) { const d = this.outer(p), e = .002; if (d > .3) return { d, g: [0, 0, 1] }; return { d, g: unit([this.outer([p[0] + e, p[1], p[2]]) - this.outer([p[0] - e, p[1], p[2]]), .6 * (this.outer([p[0], p[1] + e, p[2]]) - this.outer([p[0], p[1] - e, p[2]])), this.outer([p[0], p[1], p[2] + e]) - this.outer([p[0], p[1], p[2] - e])]) }; }
  /** round: also keep to a soft neck between head and shoulders, so that close hair doesn't fall into the hollow. */
  at(p, round) {
    const B = this.B, H = this.H, a = this.head(p); let b = a; if (p[1] < this.h.eyeY - .25 * H) { const c = this.cloth(p); if (c.d < b.d) b = c; }
    if (round && p[1] < this.h.eyeY - .08 * H && p[1] > B.y.pit - .04 * B.h) { const z = lerp(B.centreZ(B.y.pit), this.h.z0 - .03 * H, step(B.y.pit, B.y.chin, p[1])), q = [p[0], 0, p[2] - z], r = len(q) || 1e-6, d = r - H * lerp(.24, .29, step(B.y.pit, B.y.chin, p[1])); if (d < b.d) b = { d, g: mul(q, 1 / r) }; }
    return b;
  }
}
const between = (A, s) => { const x = clamp(s, 0, 1) * (A.length - 1), i = Math.min(A.length - 2, Math.floor(x)), u = x - i; return typeof A[0] === 'number' ? lerp(A[i], A[i + 1], u) : mix(A[i], A[i + 1], u); };
const smooth = P => { const n = P.length - 1, g = (i, u) => { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3)); }; return x => { const i = clamp(Math.floor(x), 0, n - 1); return g(i, clamp(x - i, 0, 1)); }; };
const swing = (v, a, b) => { const w = cross(a, b), s = len(w); return s < 1e-6 ? v : turn(v, mul(w, 1 / s), Math.atan2(s, dot(a, b))); };
const tangents = C => C.map((_, i) => unit(sub(C[Math.min(C.length - 1, i + 1)], C[Math.max(0, i - 1)])));

/** rows: [{ c, S: half the width, V: [thickness vectors], k: [which of V grow with the width] }], tt: 0 at the root, 1 at the tip. Gives new rows.
 *  o: values. seed: number of the lock. about: { mid, arc } place that says which way is out, usual length of the locks of this area. */
export function reshape(hair, rows, tt, o, seed = 0, about = {}) { o = { ...NEUTRAL, ...ALONE, ...o };
  const H = hair.H, n = rows.length, L0 = [0], C0 = rows.map(r => r.c); for (let i = 1; i < n; i++) L0.push(L0[i - 1] + len(sub(C0[i], C0[i - 1]))); const all = L0[n - 1] || 1e-6, r1 = chance(seed, 71), r2 = chance(seed, 73);
  let ell = o.len; if (o.rand > 0) ell *= 1 + o.rand * .6 * (r1 - .62); if (o.rand < 0 && about.arc) ell *= lerp(1, clamp(about.arc / all, .6, 1.5), -o.rand * .85); ell = Math.max(.12, ell);
  const T0 = tangents(C0); let C = C0, moved = false;
  if (ell !== 1) { moved = true; const ix = s => { let i = 0; while (i < n - 2 && tt[i + 1] < s) i++; return i + (s - tt[i]) / (tt[i + 1] - tt[i] || 1); }, g = smooth(C0), end = unit(add(T0[n - 1], [0, -1, 0], .6)); C = tt.map(t => { const s = t * ell; return s <= 1 ? g(ix(s)) : add(C0[n - 1], unit(mix(T0[n - 1], end, Math.min(1, (s - 1) * 2))), (s - 1) * all); }); }
  const ax = hair.head.world([0, 0, -.04]), m = about.mid || C0[n >> 1], out = unit([m[0], 0, m[2] - ax[2]]), side = cross([0, 1, 0], out), away = clamp(m[0] / (.16 * H), -1, 1) * (side[0] < 0 ? -1 : 1), reach = about.reach || 1, span = all * ell / reach, q = Math.min(1, span / H);
  if (o.turn) { moved = true; const a = o.turn * Math.PI / 3, t = v => turn(v, [0, 1, 0], a); C = C.map(p => add(ax, t(sub(p, ax)))); rows = rows.map(r => ({ ...r, S: t(r.S), V: r.V.map(t) })); for (let i = 0; i < n; i++) T0[i] = t(T0[i]); }
  if (o.lean || o.lift || o.bend || o.curl || o.wavy) { moved = true; C = C.map((p, i) => { const t = tt[i] * reach, f = span * t, w = o.wavy * .055 * H * step(.12, .70, t), ph = 2 * Math.PI * (o.waven * t + r2 * .3), s = o.lean * .85 * f + o.bend * (o.bend < 0 ? .7 : 1) * away * .36 * Math.min(span, 1.15 * H) * t * t + w * Math.sin(ph), u = o.lift * .55 * f + o.curl * .34 * H * q * t ** 3 + w * .6 * Math.cos(ph); return add(add(add(p, side, s), out, u), [0, 1, 0], (Math.abs(o.curl) * .12 * q * t ** 4) * H + (Math.abs(o.lean) * .25 + Math.max(0, o.lift) * .12) * f * t); }); }
  // width and thickness along the lock
  const ws = rows.map(r => len(r.S)), big = Math.max(...ws), pow = 2 ** (o.open * 1.7); let R = rows.map((r, i) => {
    const t = tt[i], w0 = ws[i] || 1e-6, late = step(.35, 1, t); let w = o.open ? between(ws, idx(tt, t ** pow) / (n - 1)) : w0; w *= lerp(Math.max(1, o.wide), o.wide, step(0, .22, t)) * (1 - .68 * o.gap * step(.05, .42, t)); if (about.close && o.fit > .5) w += (o.fit - .5) * .026 * H * step(.30, .62, t) * (1 - step(.66, .98, t)); /* bangs that lie close also close up, or the forehead shows between them */ if (o.taper > 0) w *= 1 - o.taper * .93 * late ** 1.25; if (o.taper < 0) w = Math.max(w, Math.min(w + big * .8, big * .80 * o.wide * -o.taper * step(.25, .6, t) + w * (1 + o.taper)) * (t > .86 ? Math.sqrt(Math.max(.05, 1 - ((t - .86) / .145) ** 2)) : 1)); const f = w / w0, h = o.fat * (o.taper > 0 ? 1 - .5 * o.taper * late : 1); return { ...r, c: C[i], S: mul(r.S, f), V: r.V.map((v, k) => mul(v, r.k?.[k] ? f : h)) }; });
  const k = (o.fit - .5) * 2, lay = () => hair.lay ||= new Lay(hair), inner = r => Math.min(.05 * H, len(r.V[r.V.length - 1]) * .8);
  if (k) { moved = true; let D = R.map((r, i) => { const t = tt[i], a = lay().at(r.c, true); if (k < 0) { const up = step(0, .30, t); return mul(unit([a.g[0], a.g[1] * .5 + .12, a.g[2]]), -k * H * (about.tail ? .10 * step(.05, .5, t) : lerp(.035, .125, up) * (about.tied ? 1 - step(.6, 1, t) : 1))); } const g0 = .006 * H + inner(r) + (about.stand || 0) * H; let d = a.d; for (const s of [-.8, .8]) d = Math.min(d, lay().at(add(r.c, r.S, s), true).d); return d <= g0 ? [0, 0, 0] : mul(a.g, -(d - g0) * k * .88 * (about.tail ? step(.04, .35, t) : 1)); });
    for (let z = 0; z < 2; z++) D = D.map((v, i) => i && i < n - 1 ? mix(v, mix(D[i - 1], D[i + 1], .5), .5) : v); R = R.map((r, i) => ({ ...r, c: add(r.c, D[i]) })); }
  if (moved) { // never deeper in head or clothes than it was
    R = R.map((r, i) => { const g0 = .004 * H + inner(r) * .5, was = ell === 1 && !o.turn || tt[i] < .2 ? Math.min(g0, lay().at(C0[i]).d) : g0; let c = r.c; for (let z = 0; z < 4; z++) { let a = lay().at(c), d = a.d; for (const s of [-.6, .6]) { const b = lay().at(add(c, r.S, s)); if (b.d + .004 * H < d) { d = b.d + .004 * H; a = b; } } if (d >= was) break; c = add(c, a.g, Math.min(.12 * H, was - d)); } return { ...r, c }; });
    const T1 = tangents(R.map(r => r.c)); R = R.map((r, i) => ({ ...r, S: swing(r.S, T0[i], T1[i]), V: r.V.map(v => swing(v, T0[i], T1[i])) }));
  }
  if (o.twist) { const T1 = tangents(R.map(r => r.c)), s = Math.PI * o.twist * (away < 0 ? -1 : 1); R = R.map((r, i) => { const a = s * tt[i] ** 1.3; return { ...r, S: turn(r.S, T1[i], a), V: r.V.map(v => turn(v, T1[i], a)) }; }); }
  return R;
}
/** Locks from formulas whose tips were led into the head or the clothes by their own values (curled in, no volume): the same rows, or moved ones. */
function outside(hair, rows, tt) {
  const H = hair.H, l = hair.lay ||= new Lay(hair), D = rows.map((r, i) => { if (tt[i] < .15) return null; let c = r.c, hit = false; for (let z = 0; z < 4; z++) { let a = l.at(c), d = a.d; for (const s of [-.6, .6]) { const b = l.at(add(c, r.S, s)); if (b.d < d) { d = b.d; a = b; } } if (d > -.010 * H && (z === 0 || d > 0)) break; hit = true; c = add(c, a.g, .006 * H - d); } return hit ? sub(c, r.c) : null; });
  if (!D.some(Boolean)) return rows; let V = D.map(v => v || [0, 0, 0]); for (let z = 0; z < 3; z++) V = V.map((v, i) => { const m = mix(V[Math.max(0, i - 1)], V[Math.min(V.length - 1, i + 1)], .5), q = mix(v, m, .5); return D[i] && len(q) < len(D[i]) ? D[i] : q; }); V[0] = [0, 0, 0]; const T0 = tangents(rows.map(r => r.c)), R = rows.map((r, i) => ({ ...r, c: add(r.c, V[i]) })), T1 = tangents(R.map(r => r.c)); return R.map((r, i) => ({ ...r, S: swing(r.S, T0[i], T1[i]), V: r.V.map(v => swing(v, T0[i], T1[i])) }));
}
const idx = (tt, s) => { let i = 0; while (i < tt.length - 2 && tt[i + 1] < s) i++; return i + clamp((s - tt[i]) / (tt[i + 1] - tt[i] || 1), 0, 1); };

/** The middle of a lock as a function of t, after the values of its area. Bones are laid along it. */
export function way(hair, at, o, about) { const p = { ...o, rand: 0, wavy: 0, twist: 0, wide: 1, fat: 1, taper: 0, open: 0, gap: 0 }; if (!moves(p)) return at; const N = 18, tt = Array.from({ length: N + 1 }, (_, i) => i / N), g = smooth(reshape(hair, tt.map(t => ({ c: at(t), S: [0, 0, 0], V: [[0, 0, 0]] })), tt, p, 0, about).map(r => r.c)); return t => g(clamp(t, 0, 1) * N); }

/** All locks of one area. list: [{ id, n: number, rows, tt, draw(rows, item) }]. o: values of the area; alone: { id: values } of locks that were touched,
 *  with the place in the list (i) and the length of the list (n) or the `many` (m) they were touched in, so that they stay when the number changes;
 *  split: hair that was not made by a number of locks is divided or joined to get `many`. about: see reshape. */
export function finish(hair, list, o, { alone = {}, prefix = '', split = false, about = {} } = {}) {
  if (!list.length) return; const out = (rows, l) => split ? rows : outside(hair, rows, l.tt), own = new Map(), more = [], gone = new Set(), parts = new Map(), plans = new Map(), plan = m => { if (!plans.has(m)) plans.set(m, grouped(list, m)); return plans.get(m); }, far = n => Math.floor(n / 100), num = k => k.startsWith(prefix) && /^\d+$/.test(k.slice(prefix.length)) ? +k.slice(prefix.length) : -1;
  for (const id in alone) {
    const q = alone[id], extra = /^add\d+$/.test(id), at = num(extra ? String(q.from || '') : id); if (at < 0) continue; let l;
    if (split) { const g = plan(q.m ?? 1).find(g => g.l.some(x => x.n % PART === at % PART) && (g.p === 1 ? g.l[0].n === at : Math.floor(at / PART) < g.p)); if (!g) continue; l = g.p === 1 ? joined(g.l) : piece(g.l[0], Math.floor(at / PART), g.p); if (!extra) { if (g.p === 1) g.l.forEach(x => gone.add(x.n)); else if (!parts.has(at % PART)) parts.set(at % PART, { l: g.l[0], p: g.p, m: q.m }); } }
    else { if (!list.some(x => far(x.n) === far(at))) continue; const i = q.i === undefined ? list.findIndex(x => x.n === at) : q.n && q.n !== list.length ? Math.round((q.i + .5) / q.n * list.length - .5) : q.i; l = list[clamp(i, 0, list.length - 1)]; if (i < 0 || !l) continue; if (!extra) { let k = list.indexOf(l); for (let d = 0; own.has(list[k]) && d < list.length; d++) k = (k + 1) % list.length; l = list[k]; gone.add(l.n); } }
    if (extra) more.push([{ ...l, id, n: 900 + +id.slice(3) }, q]); else own.set(split ? { ...l, id } : l, [{ ...l, id }, q]);
  }
  const arcs = list.map(l => l.rows.reduce((s, r, i) => i ? s + len(sub(r.c, l.rows[i - 1].c)) : 0, 0)).sort((a, b) => a - b), at = { ...about, arc: arcs[arcs.length >> 1] }, used = new Set([...own.values()].map(q => q[0].id));
  let rest = list.filter(l => !gone.has(l.n) && !parts.has(l.n)); if (split && (o.many ?? 1) !== 1) rest = plan(o.many).flatMap(g => { const L = g.l.filter(l => !gone.has(l.n) && !parts.has(l.n)); return !L.length ? [] : g.p === 1 ? [joined(L)] : Array.from({ length: g.p }, (_, i) => piece(L[0], i, g.p)); });
  for (const { l, p, m } of parts.values()) for (let i = 0; i < p; i++) { const q = piece(l, i, p); if (!used.has(q.id)) rest.push({ ...q, m }); } // a lock that was divided when a part of it was touched stays divided
  const size = split ? 0 : list.length; for (const l of rest) { let q = l; if (q.id && used.has(q.id)) { let n = q.n; while (used.has(prefix + n)) n = far(n) * 100 + (n + 1) % 100; q = { ...l, id: prefix + n }; used.add(q.id); } l.draw(out(changes(o) ? reshape(hair, l.rows, l.tt, o, l.n, at) : l.rows, l), { ...q, at: list.indexOf(l), of: size, many: split ? l.m ?? o.many ?? 1 : undefined }); }
  for (const [l, q] of [...own.values(), ...more]) { if (q.off) continue; const p = { ...NEUTRAL, ...ALONE, ...q }; if (about.has) for (const k of about.tail ? ['fit', 'len', 'bend', 'curl'] : ['fit']) p[k] = k === 'len' ? p.len / (about.has.len ?? 1) : NEUTRAL[k] + p[k] - (about.has[k] ?? NEUTRAL[k]); // it was laid with these already
    l.draw(out(changes(p) ? reshape(hair, l.rows, l.tt, p, l.n, { ...at, mid: about.tail ? l.rows[l.rows.length >> 1].c : undefined }) : l.rows, l), { ...l, at: q.i, of: q.n, many: q.m }); }
}
const PART = 211, wide = l => Math.max(...l.rows.map(r => len(r.S))), middle = l => l.rows[l.rows.length >> 1].c;
/** More or fewer locks out of given ones: which are divided (p parts) because they are the widest, and which neighbours are joined. */
function grouped(list, many) {
  const want = Math.max(1, Math.round(list.length * many)), P = list.map(l => ({ l: [l], p: 1, w: wide(l), s: l })); if (want === list.length) return P;
  if (want > list.length) { for (let i = list.length; i < want; i++) P.reduce((a, b) => b.w / b.p > a.w / a.p ? b : a).p++; return P; }
  let L = P; while (L.length > want && L.length > 1) { let best = 1e9, a = 0, b = 1; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = L[i].s, B = L[j].s, d = len(sub(middle(A), middle(B))) + .6 * len(sub(A.rows.at(-1).c, B.rows.at(-1).c)) + .25 * (wide(A) + wide(B)); if (d < best) { best = d; a = i; b = j; } } const l = [...L[a].l, ...L[b].l]; L = [...L.filter((_, i) => i !== a && i !== b), { l, p: 1, s: joined(l) }]; } return L;
}
const piece = (l, i, p) => { const x = (i + .5) / p * 2 - 1, n = l.n + i * PART; return { ...l, n, id: l.id.replace(/\d+$/, '') + n, rows: l.rows.map((q, k) => { const t = l.tt[k]; return { ...q, c: add(add(q.c, q.S, x * (1 + .12 * t)), q.V[0], .15 * (1 - x * x) * (q.V.length > 1 ? 1 : 0) - .10 * (i % 2) * t), S: mul(q.S, 1.22 / p), V: q.V.map(v => mul(v, .86)) }; }) }; };
const joined = L => L.length === 1 ? L[0] : L.slice(1).reduce((A, B) => ({ ...A, rows: A.rows.map((r, i) => { const q = B.rows[i], s = Math.sign(dot(r.S, q.S)) || 1, D = sub(q.c, r.c), S = mix(r.S, mul(q.S, s), .5), u = unit(S), e = Math.abs(dot(D, u)) * .5; return { ...r, c: mix(r.c, q.c, .5), S: mul(u, Math.max(len(r.S), len(q.S), (e + .5 * (len(r.S) + len(q.S))) * (1 - .9 * step(.45, 1, A.tt[i])))), V: r.V.map((v, k) => mul(add(v, q.V[k], Math.sign(dot(v, q.V[k])) || 1), .5)) }; }) }), L[0]);
