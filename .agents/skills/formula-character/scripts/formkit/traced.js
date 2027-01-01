// Shapes measured from a model or a drawing and kept as a few hundred numbers: the offset of a head from the formula, and hair as guide curves.
// Numbers are packed as base64. Lengths are shares of the head height H, from the point between the eyes on the axis of the head.
import { add, clamp, cross, curve, dot, lerp, len, mul, sub, unit } from './math.js';

const raw = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
/** One byte each, -127 .. 127: thousandths of H. */
export const bytes = t => new Int8Array(raw(t).buffer);
/** Two bytes each: ten thousandths of H. */
export const words = t => new Int16Array(raw(t).buffer);
export const LOWS = 61, COLS = [0, 2.2, 4.6, 7.4, 11, 15.5, 21, 27.5, 35, 43, 52, 62, 73, 85, 98, 112, 126, 141, 156, 168, 180]; // a head: rows from the crown to the edge of the jaw, angles from the front
/** A lock: ROWS places from the root to the tip, each with the middle, half of the width, and how far the outer and the inner side stand off. */
export const ROWS = 10, EACH = 12;
const B64 = /^[A-Za-z0-9+/]+=*$/, packed = (t, n, size) => typeof t === 'string' && t.length < 60000 && B64.test(t) && raw(t).length === n * size;
/** Keeps only what is whole. */
export function cleanSculpt(x) {
  if (!x || typeof x !== 'object') return null; const o = {}, H = x.hair;
  if (Array.isArray(x.jaw) && x.jaw.length > 4 && x.jaw.length < 20 && x.jaw.every((r, i) => Array.isArray(r) && r.length === 4 && r.every(v => Number.isFinite(v) && Math.abs(v) <= (180)) && r.slice(1).every(v => Math.abs(v) < .7) && (!i || r[0] > x.jaw[i - 1][0])) && x.jaw[0][0] === 0 && x.jaw.at(-1)[0] === 180) o.jaw = x.jaw.map(r => r.slice());
  if (packed(x.head, LOWS * COLS.length, 1)) o.head = x.head;
  if (H && typeof H === 'object' && typeof H.kind === 'string' && /^[bsk]{1,240}$/.test(H.kind) && packed(H.locks, H.kind.length * ROWS * EACH, 2)) { o.hair = { kind: H.kind, locks: H.locks }; const S = Array.isArray(H.sheets) ? H.sheets.slice(0, 6).filter(s => s && ['hairBack', 'hairInner', 'hairBangs', 'hairSides'].includes(s.k) && s.w > 2 && s.h > 2 && s.w < 80 && s.h < 80 && packed(s.d, s.w * s.h * 3, 2)).map(({ k, w, h, d }) => ({ k, w, h, d })) : []; if (S.length) o.hair.sheets = S; }
  if (x.at && typeof x.at === 'object' && (o.jaw || o.head)) { const q = {}; for (const k of ['gap', 'ey', 'mx', 'my']) if (Number.isFinite(x.at[k]) && Math.abs(x.at[k]) < 200) q[k] = x.at[k]; if (Object.keys(q).length) o.at = q; } // where eyes and mouth lay when the head was traced
  return Object.keys(o).length ? o : null;
}
const spline = P => { const g = curve(P.map((q, i) => [i, ...q])); return g; };
/** Locks and sheets of a traced head of hair. hair: Hair. */
export function tracedHair(hair, T) {
  const H = hair.H, v = hair.v, D = words(T.locks), L = [], W = q => hair.head.world(q), far = v.traceLength, fat = v.traceThick;
  for (let i = 0; i < T.kind.length; i++) { const R = []; for (let r = 0; r < ROWS; r++) R.push(Array.from({ length: EACH }, (_, c) => D[(i * ROWS + r) * EACH + c] / 1e4)); const g = spline(R), mid = g((ROWS - 1) / 2), last = R[ROWS - 1], tail = unit(sub(last, R[ROWS - 2])), L0 = len(sub(last, R[ROWS - 2]));
    L.push({ k: T.kind[i], a: Math.atan2(mid[0], mid[2]) * 180 / Math.PI, i, at: t => { const u = t * (ROWS - 1), s = u * (T.kind[i] === 'b' ? v.traceBangs : far), q = g(Math.min(s, ROWS - 1)), w = g(u), c = s > ROWS - 1 ? add(q, tail, (s - ROWS + 1) * L0) : q; return { c: hair.clear(W(c)), S: mul(w.slice(3, 6), H), O: mul(w.slice(6, 9), H * fat), I: mul(w.slice(9, 12), H * fat) }; } }); }
  const back = L.filter(l => l.k === 'k'), near = a => back.reduce((b, l) => Math.abs(((l.a - a) % 360 + 540) % 360 - 180) < Math.abs(((b.a - a) % 360 + 540) % 360 - 180) ? l : b, back[0]), low = l => l.at(1).c[1] < hair.B.y.pit + .10 * hair.B.h; let weigh = () => [['head', 1]];
  if (back.length && back.some(low)) { const C = [['R', -138], ['', 180], ['L', 138]].map(([s, a]) => { const l = near(a), n = 'hairBack' + s; hair.chain(n, [.34, .64, .96].map(t => l.at(t).c)); return n; }), sw = hair.B.sw * .62; weigh = p => { const k = clamp(p[0] / sw, -1, 1), a = Math.abs(k), s = k > 0 ? C[2] : C[0], o = []; for (const [n, f] of [[C[1], 1 - a], [s, a]]) for (const [b, w] of hair.along(n, p)) { const e = o.find(q => q[0] === b); if (e) e[1] += w * f; else o.push([b, w * f]); } return o; }; }
  const side = {}; for (const s of [1, -1]) { const A = L.filter(l => l.k === 's' && Math.sign(l.a) === s && low(l)); if (!A.length) continue; const l = A.reduce((b, q) => len(q.at(.5).S) > len(b.at(.5).S) ? q : b), n = (s > 0 ? 'left' : 'right') + 'HairSide'; hair.chain(n, [.40, .66, .97].map(t => l.at(t).c)); side[s] = n; }
  const rows = { b: 14, s: 22, k: 22 }, ring = [[1, 0], [.72, .72], [0, 1], [-.72, .72], [-1, 0], [-.6, -.8], [0, -1], [.6, -.8]], tone = { b: lerp(.25, 1, v.bangsMix), s: lerp(.25, 1, v.sideMix), k: 1 };
  for (const l of L) { const n = rows[l.k], tt = Array.from({ length: n }, (_, i) => (i / (n - 1)) ** (l.k === 'b' ? 1.1 : 1.25)), R = tt.map(l.at), h2 = n >> 1, out = dot(cross(R[h2].S, R[h2].O), sub(R[h2 + 1].c, R[h2].c)) < 0, bones = l.k === 'b' ? () => [['head', 1]] : l.k === 's' ? (side[Math.sign(l.a)] ? p => hair.along(side[Math.sign(l.a)], p) : () => [['head', 1]]) : weigh, root = R[0].c[1], end = R[n - 1].c[1];
    hair.use({ b: 'hairBangs', s: 'hairSides', k: 'hairBack' }[l.k]).S.grid(n, ring.length, (i, j) => { const [x, y] = ring[j], r = R[i]; return add(add(r.c, r.S, x), y > 0 ? r.O : r.I, Math.abs(y)); }, { closed: true, flip: out, fanStart: R[0].c, fanEnd: R[n - 1].c, aux: (i, j) => [clamp(lerp((hair.head.world([0, hair.head.crown, 0])[1] - R[i].c[1]) / (hair.head.world([0, hair.head.crown, 0])[1] - end), tt[i], .5) * tone[l.k], 0, 1), ring[j % 8][0] * (j % 8 > 4 ? .5 : 1), (l.i * .618) % 1, j % 8 > 4 ? .5 : 0], bones });
  }
  const top = hair.head.world([0, hair.head.crown, 0])[1], foot = back.length ? Math.min(...back.map(l => l.at(1).c[1])) : top - H;
  for (const s of T.sheets || []) { const Q = words(s.d), P = (i, j) => [0, 1, 2].map(c => Q[(i * s.w + j) * 3 + c] / 1e4), closed = len(sub(P(Math.floor(s.h / 2), 0), P(Math.floor(s.h / 2), s.w - 1))) < .02, m = s.h * 2 - 1, n = (s.w - 1) * 2 + (closed ? 0 : 1), cols = Array.from({ length: s.h }, (_, i) => { const R = Array.from({ length: s.w }, (_, j) => P(i, j)); return closed ? curve([[-1, ...R[s.w - 2]], ...R.map((q, j) => [j, ...q]), [s.w, ...R[1]]]) : spline(R); });
    const at = Array.from({ length: m }, (_, i) => Array.from({ length: n }, (_, j) => { const c = curve([0, 1, 2, 3].map(d => { const k = clamp(Math.floor(i / 2) - 1 + d, 0, s.h - 1); return [Math.floor(i / 2) - 1 + d, ...cols[k](j / 2)]; })); return hair.clear(W(c(i / 2)), 2); }));
    const i0 = m >> 1, j0 = n >> 1, c0 = at[i0][j0], face = dot(cross(sub(at[i0][j0 + 1], c0), sub(at[i0 + 1][j0], c0)), sub(c0, [0, c0[1], hair.head.z0])) < 0;
    for (const inside of [0, 1]) hair.use(s.k).S.grid(m, n, (i, j) => inside ? add(at[i][j], unit(sub(at[i][j], [0, Math.min(at[i][j][1], hair.head.eyeY), hair.head.z0])), -.010 * H) : at[i][j], { closed, flip: inside ? !face : face, aux: (i, j) => [clamp((top - at[i][j % n][1]) / (top - foot), 0, 1), .8 * Math.sin(j * 2.4), .5, s.k === 'hairInner' ? 1.5 : 0], bones: s.k === 'hairInner' || at[m - 1][0][1] < hair.B.y.pit ? weigh : () => [['head', 1]] }); }
}
