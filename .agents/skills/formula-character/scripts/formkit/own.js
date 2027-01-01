// Ornaments: small things made of a few kinds of surface, described by data and not by code. Flowers for the hair are built in; anything that
// belongs to one character only ("own parts") is a list in that character's file: its settings, its surfaces, its shapes, its place.
// Lengths are millimetres on a body of 1.6 m. X: to the character's left, Y: up, Z: away from the body.
import { Piece } from './mesh.js';
import { add, bump, chance, clamp, cross, dot, len, lerp, mul, step, sub, unit } from './math.js';

const TAU = 2 * Math.PI, DEG = Math.PI / 180;
// ---- numbers that may be formulas ----
const FN = { min: Math.min, max: Math.max, sin: x => Math.sin(x * DEG), cos: x => Math.cos(x * DEG), abs: Math.abs, sqrt: x => Math.sqrt(Math.max(0, x)), rand: chance, mod: (a, b) => b ? ((a % b) + b) % b : 0 };
export const isFormula = s => typeof s === 'string' && s.length <= 160 && /^[\w\s.+\-*/(),]+$/.test(s);
/** Value of a number or of a formula like "size * (4 + i)". Only numbers, names, + - * / ( ) and the functions above: nothing is run. */
export function value(x, env) {
  if (typeof x === 'number') return x; if (!isFormula(x)) return 0; const T = x.match(/\d+\.?\d*|\.\d+|[A-Za-z_]\w*|[-+*/(),]/g) || []; let p = 0;
  const atom = () => { const t = T[p++]; if (t === '(') { const v = sum(); p++; return v; } if (t === '-') return -atom(); if (t === '+') return atom(); if (/^[\d.]/.test(t || '')) return +t; if (T[p] === '(') { p++; const a = []; while (p < T.length && T[p] !== ')') { a.push(sum()); if (T[p] === ',') p++; } p++; return Object.hasOwn(FN, t) ? FN[t](...a) : 0; } const v = Object.hasOwn(env, t) ? env[t] : 0; return typeof v === 'number' ? v : v === true ? 1 : 0; };
  const prod = () => { let v = atom(); while (T[p] === '*' || T[p] === '/') { const o = T[p++], b = atom(); v = o === '*' ? v * b : b ? v / b : 0; } return v; }, sum = () => { let v = prod(); while (T[p] === '+' || T[p] === '-') { const o = T[p++], b = prod(); v = o === '+' ? v + b : v - b; } return v; }; const v = sum(); return Number.isFinite(v) ? v : 0;
}
// ---- surfaces. Each one writes into a piece: at(x, y, z) -> metres, B() -> weights ----
const sup = (c, e) => Math.sign(c) * Math.abs(c) ** (2 / e), ringOf = (o, a) => { const c = Math.cos(a), s = Math.sin(a), k = 1 + (o.lobes ? o.lobeDepth * Math.cos(o.lobes * (a - Math.PI / 2)) : 0); return [o.w / 2 * sup(c, o.pow) * k, o.h / 2 * sup(s, o.pow) * k]; };
export const SHAPES = {
  sling: { d: { w: 12, thick: 2, side: 1, down: 200, lift: 2 }, make() {} },
  /** Flat thing with a bevelled edge. */
  plate: { d: { w: 10, h: 10, pow: 2, thick: 1.5, bevel: .6, lobes: 0, lobeDepth: .1, n: 32 }, make(P, o, at, B) { const R = [[1, 0], [1, o.thick - o.bevel], [1 - .5 * o.bevel / Math.max(o.w, o.h) * 2, o.thick - .3 * o.bevel], [1 - o.bevel / Math.max(o.w, o.h) * 2.4, o.thick]]; P.grid(R.length, o.n, (i, j) => { const [x, y] = ringOf(o, j / o.n * TAU); return at(x * R[i][0], y * R[i][0], R[i][1]); }, { closed: true, flip: false, fanEnd: at(0, 0, o.thick), bones: B, aux: i => [i / 3, .5, 1, 0] }); } },
  /** Rounded stone or cushion; relief: soft lumps on it. */
  dome: { d: { w: 8, h: 8, pow: 2, thick: 3, full: .5, lobes: 0, lobeDepth: .1, relief: 0, lumps: 3, n: 28, m: 7 }, make(P, o, at, B) { const z = (r, a) => { let v = o.thick * (1 - r ** (1 / Math.max(.08, 1 - o.full) + .6)) ** .62; if (o.relief) { const q = o.lumps; for (let i = 0; i < q; i++) { const b = (i / q) * TAU + Math.PI / 2, dx = r * Math.cos(a) - .46 * Math.cos(b), dy = r * Math.sin(a) - .46 * Math.sin(b); v += o.relief * Math.exp(-(dx * dx + dy * dy) / .065); } v += o.relief * .8 * Math.exp(-r * r / .03); v *= step(1.02, .84, r) * .35 + .65; } return v; }; P.grid(o.m + 1, o.n, (i, j) => { const a = j / o.n * TAU, r = i === 0 ? 1 : 1 - (i / (o.m + .0)) ** 1.15 * .93, [x, y] = ringOf(o, a); return at(x * r, y * r, i === 0 ? 0 : z(r, a)); }, { closed: true, flip: false, fanEnd: at(0, 0, z(0, 0)), bones: B, aux: i => [i / o.m, .5, 1, 0] }); } },
  /** Round wire along an outline. */
  ring: { d: { w: 12, h: 12, pow: 2, wire: 1, wireZ: 1, lobes: 0, lobeDepth: .1, n: 36, m: 8 }, make(P, o, at, B) { P.grid(o.n, o.m, (i, j) => { const a = i / o.n * TAU, [x, y] = ringOf(o, a), [x2, y2] = ringOf(o, a + .03), t = unit([x2 - x, y2 - y, 0]), b = j / o.m * TAU, c = Math.cos(b) * o.wire / 2; return at(x + t[1] * c, y - t[0] * c, Math.sin(b) * o.wireZ / 2); }, { closed: true, flip: true, bones: B, aux: () => [.5, .5, 1, 0] }); const q = (o.n - 1) * (o.m + 1), b0 = P.count - o.n * (o.m + 1); for (let j = 0; j < o.m; j++) P.I.push(b0 + q + j, b0 + j, b0 + q + j + 1, b0 + q + j + 1, b0 + j, b0 + j + 1); for (let j = 0; j <= o.m; j++) void j; } },
  /** Ball, or a drop when `drop` is over 0. */
  ball: { d: { w: 4, h: 4, thick: 4, drop: 0, n: 14, m: 8 }, make(P, o, at, B) { P.grid(o.m - 1, o.n, (i, j) => { const b = (i + 1) / o.m * Math.PI, a = j / o.n * TAU, s = Math.sin(b), y = Math.cos(b), k = 1 - o.drop * .5 * (y + 1) * (y > -.2 ? 1 : 0) * .9; return at(o.w / 2 * s * Math.sin(a) * k, o.h / 2 * y * (1 + o.drop * .5 * Math.max(0, y)), o.thick / 2 * s * Math.cos(a) * k); }, { closed: true, flip: true, fanStart: at(0, o.h / 2 * (1 + o.drop * .5), 0), fanEnd: at(0, -o.h / 2, 0), bones: B, aux: () => [.5, .5, 1, 0] }); } },
  /** One petal or leaf from the middle outwards. cup: lifts, curl: bends back at the tip, notch / point: form of the tip. */
  petal: { d: { l: 14, w: 10, cup: .3, curl: .2, notch: 0, point: 0, root: .18, from: 1, wave: 0, thick: .5, rows: 7, cols: 5 }, make(P, o, at, B) { const R = o.rows, C = o.cols, T = i => i / (R - 1); P.grid(R, C, (i, j) => { const t = T(i), u = j / (C - 1) * 2 - 1, W = o.w / 2 * lerp(o.root, 1, step(0, .55, t)) * (t < .55 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - .55) / .45) ** 2 * lerp(.72, 1, o.point)))) * lerp(1, 1 - t * .35, o.point), e = Math.abs(u), lenAt = o.l * t * (1 - o.notch * .30 * step(.6, 1, t) * Math.exp(-((u / .28) ** 2)) - .06 * e * e * t), a = o.cup * 1.35 * (1 - t) ** .3 * (1 - .25 * t) - o.curl * 1.1 * t ** 2.2, y = o.from + lenAt * Math.cos(a * .9), z = lenAt * Math.sin(a) + .22 * o.w * (e * e) * (.4 + o.cup) * t + o.wave * Math.sin(u * 5 + t * 4) * t; return at(u * W, y, z); }, { flip: false, bones: B, aux: i => [T(i), .5, 1, 0], uvAt: (i, j) => [j / (C - 1) * o.w * .001, T(i) * o.l * .001] }); } },
};
/** A strap laid around the trunk: over one shoulder, down to the other hip. Follows the outermost clothes. */
function sling(P, o, ctx, k) {
  const B = ctx.body, n = 64, s = o.side < 0 ? -1 : 1, yt = B.y.pit - .004 * B.h, yb = B.y.pit - o.down * k, at = (j, x, z) => { const t = j / n * TAU, u = (1 + Math.cos(t)) / 2, y = lerp(yb, yt, u) + x, v = lerp(-90, 50, u ** .8) * s * DEG, a = Math.sin(t) > 0 ? v : Math.PI - v, r = ctx.shell(a, y) + z; return [Math.sin(a) * r, y, B.centreZ(y) + Math.cos(a) * r]; };
  const C = Array.from({ length: n }, (_, j) => at(j, 0, o.lift * k)), sm = C.map((q, i) => { let v = [0, 0, 0]; for (const [d, w] of [[-2, .1], [-1, .25], [0, .3], [1, .25], [2, .1]]) v = add(v, C[(i + d + n) % n], w); return len(v) ? v : q; });
  P.grid(4, n, (i, j) => { const T = unit(sub(sm[(j + 1) % n], sm[(j + n - 1) % n])), q = sm[j], N = unit([q[0], .05, q[2] - B.centreZ(q[1])]), U = unit(cross(N, T)), e = [[-1, -.3], [-1, 1], [1, 1], [1, -.3]][i]; return add(add(q, U, e[0] * o.w / 2 * k), N, e[1] * o.thick * k); }, { closed: true, flip: false, bones: p => ctx.weight(p), aux: () => [.5, .5, 1, 0] });
}
/** Local frame: turn about Z (deg), tip about X, yaw about Y, then a shift. */
function place(at, { x = 0, y = 0, z = 0, turn = 0, tip = 0, yaw = 0, scale = 1 }) { const a = turn * DEG, b = tip * DEG, c = yaw * DEG, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c); return (px, py, pz) => { px *= scale; py *= scale; pz *= scale; let X = px, Y = cb * py - sb * pz, Z = sb * py + cb * pz;[X, Z] = [cc * X + sc * Z, -sc * X + cc * Z];[X, Y] = [ca * X - sa * Y, sa * X + ca * Y]; return at(X + x, Y + y, Z + z); }; }

// ---- where a thing sits ----
/** Outermost place of some pieces in a direction from a point: looks at the corners that lie near the ray. Gives { p, n, w } or null. */
export function touch(pieces, o, d, wide = .016, trunkOnly = false) {
  let best = -1, hit = null; d = unit(d); for (const P of pieces) for (let i = 0; i < P.P.length; i += 3) { const q = [P.P[i] - o[0], P.P[i + 1] - o[1], P.P[i + 2] - o[2]], t = dot(q, d); if (t <= 0) continue; const e = len(sub(q, mul(d, t))); if (e > wide) continue; if (trunkOnly) { let a = 0; for (let k = 0; k < 4; k++) if (/Arm|Hand|Twist/.test(P.B[i / 3 * 4 + k] || '')) a += P.W[i / 3 * 4 + k]; if (a > .5) continue; } const s = t - e * .25; if (s > best) { best = s; hit = [P, i / 3, t]; } }
  if (!hit) return null; const [P, i, t] = hit, w = [0, 1, 2, 3].map(k => [P.B[i * 4 + k], P.W[i * 4 + k]]).filter(q => q[1] > 0); return { p: add(o, d, t), n: d, w };
}
const axes = (n, up = [0, 1, 0]) => { const Z = unit(n); let X = cross(up, Z); X = len(X) < 1e-3 ? [1, 0, 0] : unit(X); return [X, cross(Z, X), Z]; };
/** Makes the surfaces of a list of shapes at a frame. put(slot) -> piece. */
function shapes(list, env, put, frame, k) {
  const { p, n, w, up } = frame, [X, Y, Z] = axes(n, up), base = (x, y, z) => add(add(add(p, X, x * k), Y, y * k), Z, z * k), B = () => w;
  for (const s of list) { const kind = SHAPES[s.f]; if (!kind) continue; if (s.if && !Object.entries(s.if).every(([q, v]) => Array.isArray(v) ? v.includes(env[q]) : env[q] === v)) continue; const m = s.repeat === undefined ? 1 : clamp(Math.round(value(s.repeat, env)), 0, 60); for (let i = 0; i < m; i++) { const E = { ...env, i, n: m, u: m > 1 ? i / m : 0 }, o = {}; for (const q in kind.d) o[q] = s[q] === undefined ? kind.d[q] : value(s[q], E); for (const q of ['n', 'm', 'rows', 'cols', 'lobes', 'lumps']) if (q in o) o[q] = clamp(Math.round(o[q]), q === 'lobes' ? 0 : 2, 64); const g = {}; for (const q of ['x', 'y', 'z', 'turn', 'tip', 'yaw', 'scale']) if (s[q] !== undefined) g[q] = value(s[q], E); kind.make(put(s.slot || 'base'), o, place(base, g), B); } }
}

// ---- own parts of one character ----
/** part: see references/format.md. ctx: { body, head, wear: [pieces], hair: [pieces] } before they are finished. Gives pieces. */
export function ownPart(part, ctx) {
  if (!part.on) return []; const env = { ...part.values, h: 1 }, k = .001 * ctx.body.h / 1.6, A = part.at, V = q => value(A[q] ?? 0, env), B = ctx.body; let f = null, dir, o; const a = V('a') * DEG;
  if (A.on === 'wear') { const y = B.y.pit - V('down') * k, skip = A.skip || []; o = [0, y, B.centreZ(y)]; dir = [Math.sin(a), 0, Math.cos(a)]; f = touch(ctx.wear.filter(p => !skip.includes(p.name)), o, dir, (A.near ? V('near') : 9) * k, true) || touch(ctx.wear, o, dir, .04, true); }
  else if (A.on === 'hair' || A.on === 'head') { const e = Math.cos(V('up') * DEG); o = ctx.head.world([0, .04, -.02]); dir = [Math.sin(a) * e, Math.sin(V('up') * DEG), Math.cos(a) * e]; f = A.on === 'hair' ? touch(ctx.hair, o, dir) : { p: ctx.head.world(ctx.head.skin(a, clamp(V('up') / 90, -.95, .95))), n: dir, w: [['head', 1]] }; }
  else { const b = ctx.bones.find(b => b[0] === A.on); if (b) f = { p: b[2], n: [Math.sin(a), 0, Math.cos(a)], w: [[A.on, 1]] }; }
  if (!f) return []; const lean = V('lean') * DEG; f.n = unit([f.n[0], f.n[1] + Math.tan(lean), f.n[2]]); f.p = add(add(add(f.p, f.n, V('lift') * k), [0, 1, 0], V('dy') * k), [Math.cos(a), 0, -Math.sin(a)], V('dx') * k); const out = {}, put = s => out[s] ||= new Piece('own_' + part.id + '_' + s, 'own.' + part.id + '.' + s, { line: 1, own: part.id });
  for (const s of part.shapes) if (s.f === 'sling') { const o = { ...SHAPES.sling.d }; for (const q in o) if (s[q] !== undefined) o[q] = value(s[q], env); sling(put(s.slot || 'base'), o, ctx, k); }
  shapes(part.shapes.filter(s => s.f !== 'sling'), env, put, f, k * (part.values.size ?? 1)); return Object.values(out).filter(p => p.count);
}

// ---- flowers for the hair ----
export const FLOWERS = { none: 'なし', small: '小花（5枚）', daisy: 'デイジー', sakura: '先が割れた5枚', camellia: '椿ふう', rose: 'バラふう', lily: 'ユリふう', ball: '小花の玉' };
export const PLACES = { left: '左の耳の上', right: '右の耳の上', both: '両側', front: '前髪のわき', back: '後ろ', top: '頭の上（花冠ふう）', tie: '結び目', tail: '結んだ髪・後ろ髪の途中' };
/** Shapes of one flower of about 30 mm. v: values of the flower group. */
function flower(kind, v, seed) {
  const o = 1 - v.open, N = v.petals, ring = (n, s, e = {}) => ({ f: 'petal', slot: 'flower', repeat: N && e.main !== 0 ? N : n, turn: `i * 360 / n + ${(e.off || 0) + seed * 37}`, z: e.z || 0, cols: 5, rows: 6, ...s }), core = (w, t, s = {}) => ({ f: 'dome', slot: 'flowerCore', w, h: w, thick: t, n: 12, m: 4, z: .4, ...s });
  if (kind === 'small') return [ring(5, { l: 14, w: 13, cup: .25 + .9 * o, curl: .25, root: .3 }), core(5, 2.4)];
  if (kind === 'daisy') return [ring(14, { l: 15, w: 5.2, cup: .15 + .9 * o, curl: .12, root: .5, cols: 3 }), core(9, 3.2)];
  if (kind === 'sakura') return [ring(5, { l: 15, w: 14, cup: .22 + .9 * o, curl: .1, notch: 1, root: .22, cols: 7, rows: 7 }), { f: 'ball', slot: 'flowerCore', repeat: 7, w: 1.4, h: 1.4, thick: 1.4, n: 6, m: 4, x: '4.2 * cos(i * 51)', y: '4.2 * sin(i * 51)', z: 3.2 }, core(3, 1.6)];
  if (kind === 'camellia') return [ring(6, { l: 16, w: 15, cup: .35 + .7 * o, curl: .3, root: .4, rows: 7 }), ring(4, { l: 12, w: 13, cup: .75 + .4 * o, curl: .2, root: .4 }, { off: 30, z: .8, main: 0 }), { f: 'ball', slot: 'flowerCore', repeat: 9, w: 2, h: 2, thick: 7, n: 6, m: 4, x: '2.6 * cos(i * 40)', y: '2.6 * sin(i * 40)', z: 3.6 }, core(5, 4)];
  if (kind === 'rose') return [ring(6, { l: 16, w: 17, cup: .55 + .5 * o, curl: .55, root: .5 }), ring(5, { l: 13, w: 15, cup: .95 + .3 * o, curl: .45, root: .5 }, { off: 24, z: 1, main: 0 }), ring(4, { l: 10.5, w: 12, cup: 1.25, curl: .3, root: .55 }, { off: 10, z: 1.6, main: 0 }), ring(3, { l: 8.5, w: 8.5, cup: 1.48, curl: .1, root: .6 }, { off: 50, z: 2.2, main: 0 }), { f: 'dome', slot: 'flower', w: 5, h: 5, thick: 8, n: 10, m: 4 }];
  if (kind === 'lily') return [ring(6, { l: 22, w: 9, cup: .85 + .5 * o, curl: .95, point: 1, root: .35, z: 'mod(i, 2) * .5', rows: 8 }), { f: 'ball', slot: 'flowerCore', repeat: 5, w: 1.3, h: 3.4, thick: 1.3, n: 6, m: 4, x: '5 * cos(i * 72)', y: '5 * sin(i * 72)', z: 12 }, { f: 'ball', slot: 'leaf', repeat: 5, w: .7, h: .7, thick: 13, n: 5, m: 4, x: '2.6 * cos(i * 72)', y: '2.6 * sin(i * 72)', z: 6 }];
  return [];
}
/** Flowers on finished locks. hair: Hair after build(). v: values of the flower group. */
export function flowers(v, hair) {
  if (v.kind === 'none') return []; const k = .001 * hair.B.h / 1.6, H = hair.head, out = {}, put = s => out[s] ||= new Piece('flower_' + s, s, { line: 1, two: 1, thin: .8 }), all = Object.values(hair.P).filter(p => p.count), tail = hair.P.hairTail.count ? [hair.P.hairTail] : null, o = H.world([0, .04, -.02]), n = Math.round(v.count), F = [], deg = (a, u) => { const e = Math.cos(u * DEG); return [Math.sin(a * DEG) * e, Math.sin(u * DEG), Math.cos(a * DEG) * e]; };
  const each = (a, u, side) => { for (let i = 0; i < n; i++) { const q = i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) : 0, s = v.size * (i ? 1 - .32 * v.vary - .12 * v.vary * Math.abs(q) : 1), g = v.spread * 22 * v.size * Math.abs(q) ** .9 * Math.sign(q) / (H.H * 430) * 57 * (hair.B.h / 1.6), d = deg(a + g * side * (v.place === 'top' ? 1.25 : .95), u + (v.place === 'top' ? -Math.abs(g) * .12 : g * .55 * (v.place === 'back' ? 0 : 1)) + (i && v.place !== 'top' ? -5 * (i % 3 - 1) : 0)), t = touch(all, o, d); if (t) F.push({ ...t, s, i: F.length }); } };
  let pl = v.place; const ties = hair.tieAt || []; if (pl === 'tie' && !ties.length) pl = 'back'; const up = v.up * 28;
  if (pl === 'left' || pl === 'both') each(70, 20 + up, -1); if (pl === 'right' || pl === 'both') each(-70, 20 + up, 1); if (pl === 'front') each(44, 30 + up, -1); if (pl === 'back') each(180, 14 + up, 1); if (pl === 'top') each(0, 52 + up * .7, 1);
  if (pl === 'tie') for (const q of ties) for (let i = 0; i < n; i++) { const c = add(q.c, [0, 1, 0], v.up * .02), a = n > 1 ? (i - (n - 1) / 2) * 70 : 0, N = unit(add(add(q.out, [0, 1, 0], q.round ? .9 : .55), cross(q.out, [0, 1, 0]), Math.sin(a * DEG) * 1.1)), t = touch(tail ? [...all] : all, c, N, .012); F.push({ p: t ? add(c, N, Math.min(dot(sub(t.p, c), N), q.round ? q.r * 1.2 : .05)) : add(c, N, .02), n: N, w: t ? t.w : [['head', 1]], s: v.size * (i ? 1 - .25 * v.vary : 1), i: F.length }); }
  if (pl === 'tail') { const names = Object.keys(hair.chains || {}).filter(q => /Tail/.test(q)); for (const nm of names.length ? names : ['hairBackL', 'hairBack', 'hairBackR'].filter(q => hair.chains?.[q])) { const C = hair.chains[nm]; for (let i = 0; i < n; i++) { const t = clamp((n > 1 ? i / n : .25) * .85 + .12 + v.up * .25, .02, .98) * (C.length - 1), j = Math.min(C.length - 2, Math.floor(t)), c = add(C[j], sub(C[j + 1], C[j]), t - j), z = c[2] - o[2] > .03 ? 1 : -1, side = c[0] > .06 ? .8 : c[0] < -.06 ? -.8 : 0, N = unit([side + .25 * (i % 2 ? 1 : -1), .12, z]), h = touch(tail || all, c, N, .016); F.push({ p: h ? h.p : add(c, N, .02), n: N, w: h ? h.w : hair.along(nm, c), s: v.size * (1 - .25 * v.vary * (i / n)), i: F.length }); } } if (!F.length) each(180, 0, 1); }
  for (const f of F) {
    const K = k * f.s, face = unit([f.n[0], f.n[1] + Math.tan(v.tilt * 40 * DEG) * .8, f.n[2]]), r = chance(f.i, 7), q = { p: add(f.p, f.n, -1.5 * K), n: unit(add(face, [0, 0, 1], .18 * (f.n[2] > -.3 ? 1 : 0))), w: f.w }, env = { turnAll: 0 };
    if (v.leaves > 0) shapes([{ f: 'petal', slot: 'leaf', repeat: Math.round(v.leaves), l: 19, w: 8.5, cup: .12, curl: .25, point: 1, root: .2, from: 5, z: -.6, turn: `${f.p[0] > 0 ? -115 : 115} + (i - (n - 1) / 2) * 42 + ${v.turn}`, rows: 6 }], env, put, q, K);
    if (v.kind === 'ball') { const m = 11; for (let i = 0; i < m; i++) { const a = i * 2.399963, c = 1 - (i + .5) / m * .95, s = Math.sqrt(1 - c * c), [X, Y, Z] = axes(q.n), d = unit(add(add(mul(Z, c), X, Math.cos(a) * s), Y, Math.sin(a) * s)); shapes([{ f: 'petal', slot: 'flower', repeat: 4, l: 6, w: 6.4, cup: .25, curl: .1, root: .3, from: .2, rows: 4, cols: 3, turn: `i * 90 + ${i * 23}` }, { f: 'dome', slot: 'flowerCore', w: 2, h: 2, thick: 1.2, n: 7, m: 2, z: .3 }], env, put, { p: add(add(q.p, q.n, 1 * K), d, 11 * K), n: d, w: f.w }, K); } }
    else shapes(flower(v.kind, v, r).map(s => s.turn ? { ...s, turn: s.turn + ` + ${v.turn}` } : s), env, put, q, K);
  }
  return Object.values(out).filter(p => p.count);
}
