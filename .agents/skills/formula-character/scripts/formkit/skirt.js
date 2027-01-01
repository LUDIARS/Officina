// A skirt on bones: eight panels of two bones around the hips. At rest and without swinging they follow both legs; with swinging each panel is a
// short chain with weight that is pulled to that place, holds on to its neighbours and stays outside the legs.
import { add, clamp, cross, dot, len, lerp, mix, mul, step, sub, unit } from './math.js';
import { between, m3, mv } from './turns.js';

export const PANELS = 8, TAU = 2 * Math.PI;
export const panelName = (i, j) => `skirt${i}_${j + 1}`;
/** Heights of the two joints and the hem. */
export function skirtRows(B, hem) { const top = B.y.hip - .004 * B.h; return [top, lerp(top, Math.min(hem, top - .05), .5), Math.min(hem, top - .05)]; }
/** Weights of a place on the skirt. trunk: weights of the trunk there. */
export function panelWeights(B, rows, q, trunk) {
  const [top, mid, hem] = rows, k = step(top + .004, Math.max(lerp(top, mid, .55), top - .034 * B.h), q[1]), f = ((Math.atan2(q[0], q[2] - B.centreZ(q[1])) / TAU) % 1 + 1) % 1 * PANELS, i = Math.floor(f) % PANELS, t = f - Math.floor(f), low = step(lerp(mid, top, .45), lerp(mid, hem, .45), q[1]), o = k > .98 ? [] : trunk.map(([b, w]) => [b, w * (1 - k)]);
  for (const [p, w] of [[i, 1 - t], [(i + 1) % PANELS, t]]) for (const [j, v] of [[0, 1 - low], [1, low]]) if (w * v > .002) o.push([panelName(p, j), k * w * v]); return o;
}
/** Bones and what they follow. radius(angle, height), follow(place): weights on trunk and legs. */
export function skirtRig(B, rows, radius, follow) {
  const panels = [], bones = [], end = {}; for (let i = 0; i < PANELS; i++) { const a = i / PANELS * TAU, at = rows.map(y => { const r = radius(a, y); return [Math.sin(a) * r, y, B.centreZ(y) + Math.cos(a) * r]; }); panels.push({ at, w: at.map(follow) }); bones.push([panelName(i, 0), 'hips', at[0]], [panelName(i, 1), panelName(i, 0), at[1]]); end['skirt' + i] = at[2]; }
  return { rows, panels, bones, end };
}
const carried = (build, G, P, q, w) => { let o = [0, 0, 0], s = 0; for (const [b, v] of w) { const i = build.index[b]; o = add(o, add(P[i], mv(G[i], sub(q, build.bones[i][2]))), v); s += v; } return mul(o, 1 / s); };
const turned = (Gh, rest, now) => m3(between(mv(Gh, rest), now), Gh);
/** Where the panels hang before any swing: the legs carry them. With both thighs raised, as on a seat, the front is laid along the thighs, over the
 *  gap between them, and beyond the knees it falls. */
export function hung(build, G, P) {
  const Q = build.skirt.panels, T = Q.map(q => q.at.map((p, j) => carried(build, G, P, p, q.w[j]))), ix = build.index, at = n => build.bones[ix[n]][2], h = G[ix.hips], side = ['left', 'right'], L = side.map(s => sub(P[ix[s + 'LowerLeg']], P[ix[s + 'UpperLeg']])), lay = Math.min(...L.map(v => -dot(unit(v), [h[1], h[4], h[7]]))), k = step(-.975, -.55, -lay); T.lay = k > .001 ? k : 0; if (!T.lay) return T;
  const mid = n => mul(add(P[ix['left' + n]], P[ix['right' + n]]), .5), A = mid('UpperLeg'), K = mid('LowerLeg'), F = mid('Foot'), X0 = unit([h[0], h[3], h[6]]), u = unit(sub(K, A)), v = unit(sub(F, K)), up = unit(cross(u, X0)), fore = unit(cross(v, X0)), a = len(sub(K, A)), b = len(sub(F, K)), B = build.body, r = t => B.legTab(t), half = Math.abs(dot(sub(P[ix.leftUpperLeg], A), X0)), knees = Math.abs(dot(sub(P[ix.leftLowerLeg], K), X0));
  /** s: way from the hip along both legs in metres, x: -1 .. 1 across, y: 1 on top, 0 at the side, below 0 under it. */
  const on = (s, x, y) => { const t = Math.min(1, s / a), d = Math.max(0, s - a) / b, [w, f] = r(d ? .5 + d * .42 : t * .5), o = d ? add(K, v, s - a) : add(A, u, s), out = unit(mix(up, fore, d ? Math.min(1, .5 + d * 4) : step(.86, 1, t) * .5)), wide = (d ? knees : half + (knees - half) * t) + w + .010; return add(add(o, X0, x * wide), out, y * (f + .018)); };
  const top = Q[0].at[0][1], reach = y => (top - y) + .10 * a; Q.forEach((q, i) => { const c = Math.cos(i / PANELS * TAU), s = Math.sin(i / PANELS * TAU); if (c < -.1) return; const front = c > .1, w = k * (front ? 1 : .8), swell = .014 * B.h * 4 * k * (1 - k), m = front && Math.abs(s) < .1; if (front) T[i][0] = add(T[i][0], up, .012 * w * Math.abs(dot(up, [h[2], h[5], h[8]]) - 1) + swell); for (const j of [1, 2]) { const go = reach(q.at[j][1]) * (front ? 1 : .86); T[i][j] = mix(T[i][j], on(go, m ? 0 : front ? Math.sign(s) * .62 : Math.sign(s) * 1.02, m ? (j === 1 ? 1.1 : .62) : front ? (j === 1 ? 1.22 : 1.06) : j === 1 ? .15 : -.55), w); if (front && j === 1) T[i][1] = add(T[i][1], up, swell * 2.3); } }); return T;
}
/** Puts the panels where the legs carry them. Changes G and P. */
export function placeSkirt(build, G, P) {
  if (!build.skirt) return; const h = G[build.index.hips], T = hung(build, G, P); build.skirt.panels.forEach((q, i) => { for (const j of [0, 1]) { const b = build.index[panelName(i, j)]; P[b] = T[i][j]; G[b] = turned(h, sub(q.at[j + 1], q.at[j]), sub(T[i][j + 1], T[i][j])); } });
}
export class SkirtSwing {
  constructor(build) {
    this.b = build; this.p = null; const B = build.body, r = t => { const [w, f, b] = B.legTab(t); return (w + Math.max(f, b)) / 2; }; // legs as four tapered rods
    this.rods = ['left', 'right'].flatMap(s => [[s + 'UpperLeg', s + 'LowerLeg', r(.12), r(.48)], [s + 'LowerLeg', s + 'Foot', r(.56), r(.90)]]); const at = n => build.bones[build.index[n]][2];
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
          q = add(p[j - 1], unit(sub(q, p[j - 1])), L[i][j - 1]); const nv = h ? mul(sub(q, p[j]), 1 / h) : v[j], sp = len(nv); v[j] = sp > 3 ? mul(nv, 3 / sp) : nv; move = Math.max(move, sp); p[j] = q; } } }
    Q.forEach((q, i) => [0, 1].forEach(j => { const nm = panelName(i, j); places[nm] = this.p[i][j]; turns[nm] = turned(Gh, sub(q.at[j + 1], q.at[j]), sub(this.p[i][j + 1], this.p[i][j])); })); return move;
  }
}
