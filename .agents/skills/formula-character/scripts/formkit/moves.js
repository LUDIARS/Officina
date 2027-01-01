// Movements: a walk made from a handful of numbers, sitting down, looking around, raising the arms, and movements that come with a model as
// numbers (m.moves). Everything gives what poseOf() gives: turns of the joints, goals for hands and feet, a shift of the hips.
import { add, clamp, curve, len, lerp, mix, mul, step, sub } from './math.js';
import { I3, RAD, axis, m3 } from './turns.js';

const X = d => axis([1, 0, 0], d), Y = d => axis([0, 1, 0], d), Z = d => axis([0, 0, 1], d), all = (...m) => m.reduce(m3), SIDES = [['left', 1], ['right', -1]];

// ---- walking ----
// step: length of a step / leg. pace: steps a minute. track: distance of the two lines the feet walk on / distance of the hip joints. toes, knees: degrees
// outward. hips, shoulders: degrees each turns to one side. tip: degrees the hips drop on the side of the free leg. arms: degrees an arm swings each
// way. open: degrees the upper arm stands off. fold: elbow. sway: way of the hips to the standing leg / distance of the hip joints. bounce, lift,
// soft (bent knee): / leg. heel, push: degrees the toes are up at landing and the heel at leaving.
export const WALKS = {
  plain: { n: 'ふつう', step: .42, pace: 108, track: .60, toes: 7, knees: 5, hips: 3.5, shoulders: 3.5, tip: 2.0, arms: 14, open: 15, fold: 18, sway: .10, bounce: .022, lift: .055, heel: 15, push: 42, soft: .006 },
  light: { n: '軽く静か', step: .37, pace: 112, track: .28, toes: 2, knees: 2, hips: 3.0, shoulders: 1.5, tip: 1.5, arms: 8, open: 13, fold: 17, sway: .07, bounce: .014, lift: .040, heel: 9, push: 36, soft: .006 },
  graceful: { n: '優雅', step: .44, pace: 106, track: .05, toes: 3, knees: 0, hips: 5.0, shoulders: 2.0, tip: 3.0, arms: 12, open: 11, fold: 16, sway: .10, bounce: .018, lift: .045, heel: 13, push: 42, soft: .004 },
  broad: { n: '大きく力強い', step: .46, pace: 102, track: 1.0, toes: 14, knees: 12, hips: 2.0, shoulders: 7.0, tip: 1.0, arms: 20, open: 24, fold: 24, sway: .20, bounce: .026, lift: .060, heel: 18, push: 40, soft: .008 },
};
const START = .40, STAND = 1.22, memo = new WeakMap();
const sizes = b => {
  const J = b.body.J, [hx, hy, hz] = J.upperLeg, a = J.foot, t = J.toes; let heel = .30 * (t[2] - a[2]), tip = 0; for (const p of b.pieces) if (/^(soles|shoes|feet)$/.test(p.name)) for (let i = 0; i < p.pos.length; i += 3) if (p.pos[i] > 0 && p.pos[i + 1] + b.lift < .012) { heel = Math.max(heel, a[2] - p.pos[i + 2]); tip = Math.max(tip, p.pos[i + 2] - t[2]); } // the edges the shoe really rolls over
  return { leg: len(sub(J.lowerLeg, J.upperLeg)) + len(sub(J.foot, J.lowerLeg)), hips: 2 * hx, hip: [hx, hy, hz], ankle: a, high: a[1] + b.lift, ball: t[1] + b.lift, long: t[2] - a[2], heel, tip }; };
/** On the spot; t in seconds. The ground runs back by step x leg in each step. */
export function walking(build, p, t) {
  const v = { ...WALKS[p.walk] || WALKS.light }; v.step *= p.walkStep ?? 1; v.pace *= p.walkPace ?? 1; v.arms *= p.walkArms ?? 1; v.track *= p.walkTrack ?? 1;
  const key = JSON.stringify(v); let g = memo.get(build); if (!g || g.key !== key) { g = gait(sizes(build), v); g.key = key; memo.set(build, g); } return g.at(t * v.pace / 60 + START);
}
function gait(z, v) {
  const S = v.step * z.leg, L = z.long, H = z.high, E = z.heel, B = z.ball, half = v.track * z.hips / 2, past = Math.max(0, .118 * z.leg - 2 * half), bow = curve([[0, 0], [.24, 1], [.66, 1], [.92, 0], [1, 0]]); // on a narrow line the free foot goes around the other
  const pitch = curve([[0, v.heel], [.10, v.heel * .55], [.24, 0], [.62, 0], [.90, -v.push * .34], [STAND, -v.push], [1.34, -v.push * .92], [1.62, -6], [1.84, v.heel * .8], [2, v.heel]]);
  const arm = a => { const r = -a * RAD; return [L * Math.cos(r) - (H - B) * Math.sin(r), (H - B) * Math.cos(r) + L * Math.sin(r)]; }; // from the ball to the ankle: back, up
  const planted = a => { if (a <= 0) return [0, B]; const r = a * RAD, [b, u] = arm(a); return [L + E - E * Math.cos(r) + H * Math.sin(r) - b, H * Math.cos(r) + E * Math.sin(r) - u]; }; // a foot that has only its heel down lifts the ball
  const on = planted(v.heel), high = v.lift * z.leg, clear = curve([[0, 0], [.10, .40], [.25, .85], [.45, 1], [.70, .74], [.88, .42], [.96, .16], [1, 0]]), go = curve([[0, 0], [.12, .05], [.5, .52], [.88, .975], [1, 1]]), out = v.toes * RAD; // clear: how high the lowest edge of the free foot is; it comes down only at the very end
  /** A foot that landed t steps ago: ankle (way out, back along the foot, up), degrees the toes are up, degrees the toes bend, way forward through the air. */
  const foot = t => { const a = pitch(t), [b, u] = arm(a); if (t <= STAND) { const [y, h] = planted(a); return [0, y + b, h + u, a, Math.max(0, -a), 0]; } const k = (t - STAND) / (2 - STAND); const toe = Math.max(0, -a) * Math.max(0, 1 - 2.2 * k), edge = a > 0 ? planted(a)[1] : B + z.tip * Math.sin(Math.max(0, -a - toe) * RAD); return [past * bow(k), on[0] * go(k) + b, edge + clear(k) * high + u, a, toe, 2 * S * go(k)]; };
  const row = t => { const c = Math.cos(Math.PI * t), q = Math.sin(Math.PI * t), feet = SIDES.map(([, m], i) => { const since = ((t + i) % 2 + 2) % 2, [x, b, u, a, toe, way] = foot(since); return [m * (x - Math.sin(out) * b) + m * half - m * z.ankle[0], L + S * (.5 - since) + way - Math.cos(out) * b - z.ankle[2], u - H, a, toe]; }); return { t, c, q, feet, x: v.sway * z.hips / 2 * q, up: -v.bounce * z.leg / 2 * Math.cos(2 * Math.PI * t) }; }; // c = 1: the left foot lands, q = 1: stands on the left
  let base = 0; for (let i = 0; i < 48; i++) { const r = row(i / 24); SIDES.forEach(([, m], k) => { const f = r.feet[k], dx = m * z.ankle[0] + f[0] - m * z.hip[0] - r.x, dz = z.ankle[2] + f[1] - z.hip[2] - v.hips * RAD * r.c * m * z.hips / 2, far = ((1 - v.soft) * z.leg) ** 2 - dx * dx - dz * dz; base = Math.min(base, Math.sqrt(Math.max(1e-6, far)) + z.ankle[1] + f[2] - z.hip[1] - r.up); }); } // as high as the longer leg lets the hips be
  return { ground: S, at(t) {
    const r = row(t), { c, q } = r, d = Math.cos(Math.PI * (t - .10)), hips = -v.hips * c, sh = v.shoulders * c, R = { hips: all(Y(hips), Z(v.tip * q)), spine: all(Y(.4 * (sh - hips)), Z(-.6 * v.tip * q)), chest: all(Y(.6 * (sh - hips)), Z(-.6 * v.tip * q), X(.5)), neck: Y(-.5 * sh), head: all(Y(-.5 * sh), Z(.2 * v.tip * q)) }, feet = {}, arms = {};
    SIDES.forEach(([s, m], i) => { const g = -m * d, [x, f, u, a, toe] = r.feet[i]; arms[s] = { open: v.open, swing: v.arms * g - .12 * v.arms, fold: v.fold + .45 * v.arms * Math.max(0, g) }; feet[s] = { to: [x, u, f], R: all(Y(m * v.toes), X(-a)), toe, out: v.knees }; }); return { R, feet, arms, up: [r.x, base + r.up, 0] }; } };
}

// ---- single movements ----
/** Movements that end in a pose and stay there. Without a time they are shown at their end. */
export const ONCE = { sit: 1.7, raise: 1.3 };
const turns = curve([[0, 0], [.7, -1], [1.5, -1], [2.5, 1], [3.3, 1], [4.0, 0], [4.5, 0]]);
/** hang(R): the arms as they hang in this figure's clothes. */
export function single(name, build, t, hang) {
  const B = build.body, J = B.J, h = B.h, R = {}; hang(R); const k = t === null ? 1 : step(0, ONCE[name] || 1, t), calm = Math.sin((t || 0) * 1.6) * .5;
  if (name === 'sit') { // down and back onto a seat as high as the knee; feet stay, hands go onto the thighs
    const thigh = len(sub(J.lowerLeg, J.upperLeg)), down = J.upperLeg[1] - J.lowerLeg[1] - .012 * h, back = thigh * .93, lean = Math.sin(Math.PI * clamp(k * 1.02, 0, 1)); R.hips = X(lean * 20); R.spine = X(lean * 12 + 1.5 * k); R.chest = X(lean * 6 + 1.5 * k + calm); R.neck = X(-lean * 12); R.head = X(-lean * 12 + 2 * k);
    const a = step(.10, .95, k), top = J.upperLeg[1] + B.legTab(.25)[1] + .012 * h + (build.skirt ? .018 * h : 0), near = B.legTab(.5)[0] * .99, feet = {}, reach = {}; for (const [s, m] of SIDES) { feet[s] = { to: [m * Math.min(0, near - J.foot[0]) * a, 0, .01 * h * k], R: I3, toe: 0, out: -Math.max(0, J.upperLeg[0] - near) / thigh / RAD * k }; reach[s] = { to: [m * J.upperLeg[0] * .92, top, J.upperLeg[2] + thigh * .56], pole: [m * .8, -.5, -.6], palm: [0, -1, .1], up: [-m * .42, -.06, 1], low: 1, k: step(.35, 1, k) }; }
    return { R, feet, reach, up: [0, -down * step(0, 1, a), -back * a] }; }
  if (name === 'look') { const y = t === null ? -1 : turns(t % 4.5); R.chest = Y(y * 9); R.spine = Y(y * 5); R.neck = Y(y * 15); R.head = all(Y(y * 36), X(1.5 * Math.abs(y))); return { R, up: 0 }; }
  if (name === 'raise') { const lift = curve([[0, 0], [.55, .62], [.86, 1.03], [1, 1]])(k), low = Math.atan2(J.upperArm[1] - J.lowerArm[1], J.lowerArm[0] - J.upperArm[0]) / RAD, from = R.armsDown; for (const [s, m] of SIDES) { const end = low + 76; R[s + 'Shoulder'] = Z(m * lerp(-3, 20, step(.25, 1, lift))); R[s + 'UpperArm'] = all(Z(m * lerp(-from, end - 20, lift)), Y(-m * 40 * step(.3, 1, lift))); R[s + 'LowerArm'] = X(lerp(-10, -7, lift)); } delete R.armsDown; R.spine = X(-2 * k + calm); R.chest = X(-3 * k); R.head = X(-4 * k); return { R, up: 0 }; }
  return null;
}

// ---- movements that come with a model ----
/** { id, name, once, times: [seconds], bones: [names], turns, hips, feet }: turns = keys x bones x 3 numbers of two bytes in base64, each the turn
 *  against the parent in the axes of the room at rest, as axis x angle; 32767 is a full circle. hips = keys x 3, ten thousandths of the height.
 *  feet = keys x 2 x 6: how far the ankle is from its place at rest, then the turn of the foot. Made by scripts/move.mjs. */
const FULL = 2 * Math.PI / 32767, TEN = 1e-4, ID = /^[a-z][a-zA-Z0-9]{0,23}$/, BONE = /^[a-zA-Z0-9]{2,32}$/;
const raw = t => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }, count = t => typeof t === 'string' && t.length < 4e5 && /^[A-Za-z0-9+/]*={0,2}$/.test(t) && t.length % 4 === 0 ? (t.length / 4 * 3 - (t.endsWith('==') ? 2 : t.endsWith('=') ? 1 : 0)) / 2 : -1;
export function cleanMoves(list) {
  const out = []; for (const q of Array.isArray(list) ? list.slice(0, 24) : []) { if (!q || typeof q !== 'object' || !ID.test(q.id) || out.some(o => o.id === q.id)) continue; const n = Array.isArray(q.times) ? q.times.length : 0, b = Array.isArray(q.bones) ? q.bones.length : 0; if (n < 2 || n > 400 || !b || b > 90 || !q.times.every((v, i) => Number.isFinite(v) && v >= 0 && v < 120 && (!i || v > q.times[i - 1])) || !q.bones.every(s => typeof s === 'string' && BONE.test(s)) || count(q.turns) !== n * b * 3 || count(q.hips) !== n * 3 || (q.feet !== undefined && count(q.feet) !== n * 12)) continue; const o = { id: q.id, name: typeof q.name === 'string' ? q.name.slice(0, 30) : q.id, once: q.once === true, times: q.times.slice(), bones: q.bones.slice(), turns: q.turns, hips: q.hips }; if (q.feet !== undefined) o.feet = q.feet; out.push(o); } return out;
}
const open = new WeakMap(), opened = q => { let o = open.get(q); if (!o) { const f = t => new Int16Array(raw(t).buffer); o = { T: f(q.turns), H: f(q.hips), F: q.feet ? f(q.feet) : null }; open.set(q, o); } return o; };
const turnOf = v => { const a = len(v); return a < 1e-6 ? I3 : axis(mul(v, 1 / a), a / RAD); };
export function played(q, build, t) {
  const { T, H, F } = opened(q), n = q.times.length, end = q.times[n - 1], x = t === null ? (q.once ? end : 0) : q.once ? Math.min(t, end) : t % end; let i = 0; while (i < n - 2 && q.times[i + 1] <= x) i++;
  const w = q.times[i + 1] - q.times[i], u = clamp((x - q.times[i]) / w, 0, 1), loop = !q.once, at = j => loop ? (j < 0 ? n - 2 : j > n - 1 ? 1 : j) : clamp(j, 0, n - 1), span = (a, b, wrap) => Math.max(1e-6, q.times[b] - q.times[a] + (wrap ? end : 0));
  const ia = at(i - 1), ib = at(i + 2), da = span(ia, i + 1, ia > i), db = span(i, ib, ib < i + 1), u2 = u * u, u3 = u2 * u; // smooth through the keys, whatever the time between them
  const get = (A, k, c) => { const a = A[ia * k + c], p = A[i * k + c], r = A[(i + 1) * k + c], z = A[ib * k + c], s0 = ia === i ? 0 : (r - a) / da * w, s1 = ib === i + 1 ? 0 : (z - p) / db * w; return (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * s0 + (3 * u2 - 2 * u3) * r + (u3 - u2) * s1; }, three = (A, k, c, f) => [0, 1, 2].map(j => get(A, k, c + j) * f);
  const R = {}, h = build.body.h, B = q.bones.length; q.bones.forEach((b, j) => { R[b] = turnOf(three(T, B * 3, j * 3, FULL)); }); const feet = F ? Object.fromEntries(SIDES.map(([s], j) => [s, { to: mul(three(F, 12, j * 6, TEN), h), R: turnOf(three(F, 12, j * 6 + 3, FULL)), out: 0, own: 1 }])) : undefined; return { R, feet, up: mul(three(H, 3, 0, TEN), h) };
}
/** All movements of a model by name: { id: label }. A movement of the model wins over a built-in one with the same id. */
export const BUILT = { stand: '立つ', walk: '歩く', sit: '座る', look: '振り向く', raise: '腕を上げる', wave: '手をふる', hip: '腰に手', think: '考える', bow: 'お辞儀' };
export const movesOf = m => ({ ...BUILT, ...Object.fromEntries((m.moves || []).map(q => [q.id, q.name])) });
