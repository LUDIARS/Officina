// A skirt on bones: eight panels of two bones around the hips. At rest and without swinging they follow both legs; with swinging each panel is a
// short chain with weight that is pulled to that place, holds on to its neighbours and stays outside the legs.
import { add, clamp, cross, dot, len, lerp, mix, mul, step, sub, unit } from './math.js';
import { between, m3, mv } from './turns.js';

export const PANELS = 8, TAU = 2 * Math.PI;
export const panelName = (i, j) => `skirt${i}_${j + 1}`;
/** Heights of the two joints and the hem. */
export function skirtRows(B, hem) { const top = B.y.hip + .024 * B.h; return [top, lerp(top, Math.min(hem, top - .05), .5), Math.min(hem, top - .05)]; }
/** Weights of a place on the skirt. trunk: weights of the trunk there. */
export function panelWeights(B, rows, q, trunk) {
  const [top, mid, hem] = rows, k = step(top + .034 * B.h, top - .002 * B.h, q[1]), f = ((Math.atan2(q[0], q[2] - B.centreZ(q[1])) / TAU) % 1 + 1) % 1 * PANELS, i = Math.floor(f) % PANELS, t = f - Math.floor(f), low = step(lerp(mid, top, .45), lerp(mid, hem, .45), q[1]), o = k > .98 ? [] : trunk.map(([b, w]) => [b, w * (1 - k)]);
  for (const [p, w] of [[i, 1 - t], [(i + 1) % PANELS, t]]) for (const [j, v] of [[0, 1 - low], [1, low]]) if (w * v > .002) o.push([panelName(p, j), k * w * v]); return o;
}
/** Bones and what they follow. radius(angle, height), follow(place): weights on trunk and legs. more: metres that wide trousers under it need over the legs; close: a narrow skirt, whose cloth
 *  between two panels is watched too, so that no knee comes through. */
export function skirtRig(B, rows, radius, follow, more = 0, close = false) {
  const panels = [], bones = [], end = {}; for (let i = 0; i < PANELS; i++) { const a = i / PANELS * TAU, at = rows.map(y => { const r = radius(a, y); return [Math.sin(a) * r, y, B.centreZ(y) + Math.cos(a) * r]; }); panels.push({ at, w: at.map(follow) }); bones.push([panelName(i, 0), 'hips', at[0]], [panelName(i, 1), panelName(i, 0), at[1]]); end['skirt' + i] = at[2]; }
  return { rows, panels, bones, end, more, close };
}
const carried = (build, G, P, q, w) => { let o = [0, 0, 0], s = 0; for (const [b, v] of w) { const i = build.index[b]; o = add(o, add(P[i], mv(G[i], sub(q, build.bones[i][2]))), v); s += v; } return mul(o, 1 / s); };
const turned = (Gh, rest, now) => m3(between(mv(Gh, rest), now), Gh);
/** Where the panels hang before any swing: the legs carry them. With both thighs raised, as on a seat (not in a step), the front is laid along the thighs, over the
 *  gap between them, and beyond the knees it falls. */
export function hung(build, G, P) {
  const Q = build.skirt.panels, T = Q.map(q => q.at.map((p, j) => carried(build, G, P, p, q.w[j]))), ix = build.index, at = n => build.bones[ix[n]][2], h = G[ix.hips], side = ['left', 'right'], L = side.map(s => sub(P[ix[s + 'LowerLeg']], P[ix[s + 'UpperLeg']])), down = Math.max(...L.map(v => -dot(unit(v), [h[1], h[4], h[7]]))), k = step(-.965, -.55, -down); T.lay = k > .001 ? k : 0; if (!T.lay) return T;
  const mid = n => mul(add(P[ix['left' + n]], P[ix['right' + n]]), .5), A = mid('UpperLeg'), K = mid('LowerLeg'), X0 = unit([h[0], h[3], h[6]]), u = unit(sub(K, A)), up = unit(cross(u, X0)), a = len(sub(K, A)), B = build.body, more = build.skirt.more, r = t => B.legTab(t).map(x => x + more), half = Math.abs(dot(sub(P[ix.leftUpperLeg], A), X0)), knees = Math.abs(dot(sub(P[ix.leftLowerLeg], K), X0));
  /** A place on both thighs. s: metres from the hips, x: metres across, y: metres above the cloth's height on top of them. */
  const over = (s, x, y) => add(add(add(A, u, s), X0, x), up, r(Math.min(.5, s / a * .5))[1] + .030 + y), wide = s => lerp(half, knees, Math.min(1, s / a)) + r(Math.min(.5, s / a * .5))[0], round = r(.5)[1] + .022;
  Q.forEach((q, i) => {
    const c = Math.cos(i / PANELS * TAU), s = Math.sign(Math.round(Math.sin(i / PANELS * TAU) * 9)), L = [len(sub(q.at[1], q.at[0])), len(sub(q.at[2], q.at[1]))], W = T[i], front = c > .1;
    if (!front) W[0] = add(add(W[0], u, .030 * B.h / 1.6 * k * Math.min(0, c)), X0, (Math.abs(c) < .1 ? .010 : .022) * B.h / 1.6 * k * s); // room for the seat
    if (c < -.1) { const from = sub(W[0], A), ahead = dot(from, u), high = dot(from, up), go = c < -.9 ? .22 : .40; let run = 0; for (const j of [1, 2]) { run += L[j - 1]; W[j] = mix(W[j], add(add(add(A, u, ahead + run * go), up, high - run * Math.sqrt(1 - go * go)), X0, dot(sub(W[0], A), X0) * (1 + .12 * j)), k); W[j] = add(W[j - 1], unit(sub(W[j], W[j - 1])), L[j - 1]); } return; } // behind: straight down from the seat
    const swell = .014 * B.h * 4 * k * (1 - k), all = L[0] + L[1], start = dot(sub(W[0], A), u), end = start + all, long = end + all > a; // cloth keeps its length: from the belt forward over the lap, at the sides forward and down
    const give = k * (front ? 1 : .6) * clamp(lerp(.99 * a, a + .05, step(-.06, .02, end - a)) - start - L[0], 0, 1.15 * all); // what the belt and the pleats give, so that a short skirt still covers the lap and a long one bends at the knee
    if (front) { W[0] = add(W[0], u, give * .35); const lap = over(start + give * .35, 0, c > .9 ? 0 : -.10 * Math.hypot(q.at[1][0], q.at[1][2] - B.centreZ(q.at[1][1]))), d = dot(sub(lap, W[0]), up); W[0] = add(W[0], up, Math.max(0, d) * Math.min(1, k * 1.5) + swell); } const from = sub(W[0], A), ahead = dot(from, u), high = dot(from, up); let run = give * .65;
    for (const j of [1, 2]) {
      run += L[j - 1]; const R = Math.hypot(q.at[j][0], q.at[j][2] - B.centreZ(q.at[j][1])), far = ahead + run; let goal = front ? over(far, c > .9 ? 0 : s * Math.min(R * .707, wide(far) + .026), (c > .9 ? 0 : -R * (j === 1 ? .28 : .42)) + swell) : add(add(add(A, u, ahead + run * .78), up, high - run * .62), X0, s * Math.max(R * .9, wide(far) + .020));
      if (front && long && j === 2) { const p = sub(W[1], K), x = dot(p, u), y = Math.max(round, dot(p, up)), g = Math.atan2(-y, -x) + Math.asin(Math.min(1, round / Math.hypot(x, y))); goal = add(add(add(W[1], u, Math.cos(g) * L[1]), up, Math.sin(g) * L[1]), X0, dot(sub(goal, W[1]), X0)); } // over the knee and down
      W[j] = mix(W[j], goal, k); W[j] = add(W[j - 1], unit(sub(W[j], W[j - 1])), L[j - 1] + (j === 1 ? give * .65 : 0)); } }); return T;
}
/** Puts the panels where the legs carry them. Changes G and P. */
export function placeSkirt(build, G, P) {
  if (!build.skirt) return; const h = G[build.index.hips], T = hung(build, G, P); build.skirt.panels.forEach((q, i) => { for (const j of [0, 1]) { const b = build.index[panelName(i, j)]; P[b] = T[i][j]; G[b] = turned(h, sub(q.at[j + 1], q.at[j]), sub(T[i][j + 1], T[i][j])); } });
}
/** Under a narrow skirt legs and clothes are made slimmer, where nobody sees it: from a little above the hem up to the waist. So no knee and no shirt comes through the
 *  cloth in a step. P: a piece that is not finished yet. */
export function slim(B, P, hem, waist) {
  const J = B.J, k = B.h / 1.6, hip = J.upperLeg[1]; for (let i = 0; i < P.count; i++) {
    const x = P.P[i * 3], y = P.P[i * 3 + 1], z = P.P[i * 3 + 2], s = Math.sign(x) || 1, leg = .62 * step(hem + .02 * k, hem + .08 * k, y) * step(B.y.crotch + .02 * B.h, B.y.crotch - .05 * B.h, y), trunk = .05 * step(waist - .010 * k, waist - .045 * k, y) * step(B.y.crotch - .03 * B.h, B.y.crotch + .02 * B.h, y); if (!leg && !trunk || [0, 1, 2, 3].some(q => P.W[i * 4 + q] > .02 && /Arm$|Hand$/.test(P.B[i * 4 + q]))) continue;
    const c = B.legC(clamp((hip - y) / B.legLen, 0, 1), s), cz = B.centreZ(y); P.P[i * 3] = x + (c[0] - x) * leg - x * trunk; P.P[i * 3 + 2] = z + (c[2] - z) * leg + (cz - z) * trunk; }
  return P;
}
export class SkirtSwing {
  constructor(build) {
    this.b = build; this.p = null; const B = build.body, r = t => { const [w, f, b] = B.legTab(t); return (w + Math.max(f, b)) / 2 + build.skirt.more * .7; }; // legs as four tapered rods
    this.rods = ['left', 'right'].flatMap(s => [[s + 'UpperLeg', s + 'LowerLeg', r(.12), r(.48)], [s + 'LowerLeg', s + 'Foot', r(.56), r(.90)]]); const at = n => build.bones[build.index[n]][2];
    const Q = build.skirt.panels; this.between = build.skirt.close ? Q.flatMap((q, i) => [[[i, 1], [(i + 1) % PANELS, 1]], [[i, 2], [(i + 1) % PANELS, 2]], [[i, 1], [i, 2], [(i + 1) % PANELS, 1], [(i + 1) % PANELS, 2]], [[i, 1], [i, 2]]]).map(c => ({ c, free: this.rods.map(([a, b, r0, r1]) => this.gap(mul(c.reduce((s, [i, j]) => add(s, Q[i].at[j]), [0, 0, 0]), 1 / c.length), at(a), at(b), r0, r1)[0]) })) : [];
    this.free = build.skirt.panels.map(q => q.at.map(p => this.rods.map(([a, b, r0, r1]) => this.gap(p, at(a), at(b), r0, r1)[0])));
  }
  gap(p, a, b, r0, r1) { const d = sub(b, a), t = clamp(dot(sub(p, a), d) / dot(d, d), 0, 1), v = sub(p, add(a, d, t)), l = len(v); return [l - lerp(r0, r1, t), l > 1e-6 ? mul(v, 1 / l) : [0, 0, 1]]; }
  step(S, dt, o, turns, places) {
    if (!(dt > 0)) dt = 0; const b = this.b, N = PANELS, Gh = S.G[b.index.hips], Q = b.skirt.panels, T = hung(b, S.G, S.P), yaw = Math.atan2(Gh[2], Gh[8]), c = Math.cos(yaw), s = Math.sin(yaw), room = v => [c * v[0] + s * v[2], v[1], c * v[2] - s * v[0]];
    const jump = this.p && len(sub(T[0][0], this.last)) > .25; if (!this.p || jump) { this.p = T.map(q => q.map(v => v.slice())); this.v = T.map(q => q.map(() => [0, 0, 0])); } this.last = T[0][0];
    const goal = T.map((q, i) => q.map((v, j) => j ? mix(v, add(q[0], room(sub(Q[i].at[j], Q[i].at[0]))), Math.min(.6, .22 * o.weight) * (1 - T.lay)) : v)), L = T.map(q => [len(sub(q[1], q[0])), len(sub(q[2], q[1]))]), n = clamp(Math.ceil(dt / .012), 1, 6), h = dt / n, soft = .15 + .85 * o.strength, K = [0, 260 / soft, 130 / soft], C = [0, 11 * o.damping, 8 * o.damping], rods = this.rods.map(([a, e, r0, r1]) => [S.P[b.index[a]], S.P[b.index[e]], r0, r1]); let move = 0;
    for (let u = 0; u < n; u++) {
      const off = this.p.map((q, i) => q.map((v, j) => sub(v, goal[i][j])));
      for (let i = 0; i < N; i++) { const p = this.p[i], v = this.v[i], l = (i + N - 1) % N, r = (i + 1) % N; p[0] = T[i][0];
        for (const j of [1, 2]) { const side = sub(mul(add(off[l][j], off[r][j]), .5), off[i][j]); v[j] = add(v[j], add(add(mul(off[i][j], -K[j]), side, 90), v[j], -C[j]), h); let q = add(p[j], v[j], h);
          for (let w = 0; w < 2; w++) rods.forEach(([a, e, r0, r1], m) => { const [d, g] = this.gap(q, a, e, r0, r1), want = Math.min(.007, this.free[i][j][m]) + .012 * T.lay * (i === 1 || i === N - 1 ? 1 : 0); if (d < want) q = add(q, g, want - d); });
          q = add(p[j - 1], unit(sub(q, p[j - 1])), L[i][j - 1]); const nv = h ? mul(sub(q, p[j]), 1 / h) : v[j], sp = len(nv); v[j] = sp > 3 ? mul(nv, 3 / sp) : nv; move = Math.max(move, sp); p[j] = q; } }
      for (let w = 0; w < 3; w++) for (const { c, free } of this.between) rods.forEach(([a, e, r0, r1], m) => { const [d, g] = this.gap(mul(c.reduce((s, [i, j]) => add(s, this.p[i][j]), [0, 0, 0]), 1 / c.length), a, e, r0, r1), want = Math.min(.006, free[m]); if (d < want) for (const [i, j] of c) this.p[i][j] = add(this.p[i][j], g, want - d); });
      if (this.between.length) this.p.forEach((p, i) => { for (const j of [1, 2]) p[j] = add(p[j - 1], unit(sub(p[j], p[j - 1])), L[i][j - 1]); }); }
    Q.forEach((q, i) => [0, 1].forEach(j => { const nm = panelName(i, j); places[nm] = this.p[i][j]; turns[nm] = turned(Gh, sub(q.at[j + 1], q.at[j]), sub(this.p[i][j + 1], this.p[i][j])); })); return move;
  }
}
