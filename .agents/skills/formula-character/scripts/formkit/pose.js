// Poses as turns of the joints, hands that reach a place, and hair that swings. All turns are given in the axes of the resting figure.
import { add, clamp, cross, dot, len, lerp, mix, mul, step, sub, unit } from './math.js';
import { RAD, I3, axis, between, m3, mt, mv } from './turns.js';
import { placeSkirt, SkirtSwing } from './skirt.js';
import { ONCE, played, single, walking } from './moves.js';

export { axis, m3, mt, mv } from './turns.js';
const X = d => axis([1, 0, 0], d), Y = d => axis([0, 1, 0], d), Z = d => axis([0, 0, 1], d), all = (...m) => m.reduce(m3);

/** Joint turns of a named pose or movement. t: seconds; null shows a movement that ends in a pose (sit) at its end. Gives { bone: 3x3 }, goals
 *  for hands (reach) and feet, and a shift of the hips (up: a height or [x, y, z]). */
export function poseOf(build, m, t = null) {
  const own = m.moves?.find(q => q.id === m.pose.pose), first = own ? played(own, build, t) : null; if (first) return headed(first, m.pose); const at = t; t ??= 0;
  const p = m.pose, B = build.body, h = B.h, J = B.J, R = {}, reach = {}, both = (b, f) => { R['left' + b] = f(1); R['right' + b] = f(-1); }, curl = k => ['Index', 'Middle', 'Ring', 'Little'].forEach((f, i) => ['Proximal', 'Intermediate', 'Distal'].forEach((q, j) => both(f + q, s => axis(B.hf ? [B.hf.side[0] * s, B.hf.side[1], B.hf.side[2]] : [0, 0, 1], -s * k * [14, 22, 16][j] * (1 + i * .12) * 1)))); let up = 0;
  const cape = m.wear.outer === 'cape', wide = cape ? 3 : m.wear.top === 'dress' || ['flare', 'pleats'].includes(m.wear.bottom) ? 20 - 8 * m.wear.bottomFlare : 23, breathe = Math.sin(t * 1.6), low = (p.rest ?? 48) - 48;
  const arms = (d, f = 4) => { both('Shoulder', s => Z(-s * 3)); both('UpperArm', s => all(X(-f), Z(-s * (d - low)))); both('LowerArm', s => X(cape ? -2 : -10)); };
  if (p.pose !== 'a') arms(wide); curl(p.pose === 'a' ? 0 : 1);
  if (p.pose === 'stand') { R.chest = X(.5 * breathe); R.hips = Z(1.2); R.spine = Z(-1.6); R.leftUpperLeg = Z(-1.2); R.rightUpperLeg = all(Z(-2.4), X(-3)); R.rightLowerLeg = X(5); R.rightFoot = X(-2); }
  if (p.pose === 'hip') { R.hips = Z(3); R.spine = Z(-4); R.leftUpperLeg = Z(-3); R.rightUpperLeg = all(Z(-4.5), X(-5)); R.rightLowerLeg = X(8); reach.left = { to: [B.trunkR(Math.PI / 2, B.y.hip + .07 * h) + .020 * h, B.y.hip + .075 * h, -.004 * h], pole: [1, -.1, -.45], turn: 62 }; }
  if (p.pose === 'wave') { const w = Math.sin(t * 7) * 11; reach.right = { to: [-.205 * h - .012 * h * Math.sin(t * 7), B.y.chin + .015 * h, .09 * h], pole: [-.7, -1, -.1], palm: [0, .1, 1], up: [-.18 - w * .012, 1, 0] }; R.head = Z(-4); R.rightShoulder = Z(6); curl(.25); }
  if (p.pose === 'walk') { const w = walking(build, p, t), open0 = Math.atan2(J.lowerArm[0] - J.upperArm[0], J.upperArm[1] - J.lowerArm[1]) / RAD; for (const [s, q] of [['left', 1], ['right', -1]]) { const a = w.arms[s], open = Math.max(a.open, open0 - (wide - 1 - low)); w.R[s + 'Shoulder'] = Z(-q * 3); w.R[s + 'UpperArm'] = all(X(-a.swing), Z(q * (open - open0))); w.R[s + 'LowerArm'] = X(-a.fold); } return headed({ ...w, R: { ...R, ...w.R } }, p); }
  if (ONCE[p.pose] || p.pose === 'look') return headed(single(p.pose, build, at, o => { Object.assign(o, R); if (p.pose === 'raise') o.armsDown = wide - low; }), p);
  if (p.pose === 'think') { reach.right = { to: [-.040 * h, B.y.chin - .078 * h, B.trunkR(0, B.y.pit) + .078 * h], pole: [-.6, -1, .15], palm: [.5, .5, -1], up: [.50, 1, -.20] }; reach.left = { to: [-.085 * h, B.y.pit - .215 * h, .125 * h], pole: [.8, -.8, -.1], palm: [0, -.3, -1], up: [-1, .1, .1] }; R.head = all(X(6), Z(-4)); curl(1.3); }
  if (p.pose === 'bow') { R.hips = X(12); R.spine = X(14); R.chest = X(14); R.neck = X(6); R.head = X(8); both('UpperLeg', () => X(-12)); const z = .105 * h; reach.right = { to: [-.014 * h, B.y.hip - .030 * h, z + .012 * h], pole: [-1, .1, -.3], palm: [0, 0, -1], up: [.45, -1, 0], low: 1 }; reach.left = { to: [.014 * h, B.y.hip - .022 * h, z + .030 * h], pole: [1, .1, -.3], palm: [0, 0, -1], up: [-.45, -1, 0], low: 1 }; }
  return headed({ R, reach, up }, p);
}
const headed = (o, p) => { const { R } = o; R.head = m3(all(Y(p.turnHead * 42), X(p.nod * 20)), R.head || I3); R.neck = m3(all(Y(p.turnHead * 18), X(p.nod * 8)), R.neck || I3); return o; };
/** World matrices (rows, 3x4 per bone) from joint turns; also places of the joints. */
export function solve(build, pose) {
  const { bones, index } = build, G = [], P = [], rest = bones.map(b => b[2]), up = Array.isArray(pose.up) ? pose.up : [0, pose.up || 0, 0];
  bones.forEach(([name, parent, at], i) => { const r = pose.R[name], k = parent === null ? -1 : index[parent]; if (k < 0) { G[i] = r || I3; P[i] = add(at, up); } else { P[i] = add(P[k], mv(G[k], sub(at, rest[k]))); G[i] = r ? m3(G[k], r) : G[k]; } });
  for (const side of ['left', 'right']) { // leg with a goal for the ankle: hip and ankle are given, the knee points forward
    const f = pose.feet?.[side]; if (!f) continue; const iu = index[side + 'UpperLeg'], il = index[side + 'LowerLeg'], ia = index[side + 'Foot'], it = index[side + 'Toes'], H = P[iu], a = len(sub(rest[il], rest[iu])), b = len(sub(rest[ia], rest[il])), d = sub(add(rest[ia], f.to), H), L = Math.min(len(d), (a + b) * .9995), n = unit(d), T = add(H, n, L), c = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), w = (side === 'left' ? 1 : -1) * (f.out || 0) * RAD, pole = f.own ? mv(G[iu], [0, 0, 1]) : mv(f.turn || I3, [Math.sin(w), 0, Math.cos(w)]), q = unit(add(pole, n, -dot(pole, n))), E = add(add(H, n, a * c), q, a * Math.sqrt(1 - c * c));
    const frame = (dir, fwd) => { const u = unit(dir), v = unit(add(fwd, u, -dot(fwd, u))), s = cross(u, v); return [u[0], v[0], s[0], u[1], v[1], s[1], u[2], v[2], s[2]]; }, Z0 = [0, 0, 1], set = (i, at, now, was) => { P[i] = at; G[i] = m3(frame(now, q), mt(frame(was, Z0))); }; set(iu, H, sub(E, H), sub(rest[il], rest[iu])); set(il, E, sub(T, E), sub(rest[ia], rest[il])); P[ia] = T; G[ia] = f.R; P[it] = add(T, mv(f.R, sub(rest[it], rest[ia]))); G[it] = f.toe === undefined ? m3(f.R, pose.R[side + 'Toes'] || I3) : m3(f.R, X(-f.toe));
  }
  const twist = {}; for (const side of ['left', 'right']) { // arm with a goal: the elbow is a hinge, its place follows from the lengths
    const g = pose.reach?.[side]; if (!g) continue; const iu = index[side + 'UpperArm'], il = index[side + 'LowerArm'], ih = index[side + 'Hand'], S = P[iu], a = len(sub(rest[il], rest[iu])), b = len(sub(rest[ih], rest[il])), frame = g.low ? [I3, [0, 0, 0]] : [G[index.chest], null]; let T = g.low ? add(g.to, up) : add(P[index.chest], mv(G[index.chest], sub(g.to, rest[index.chest]))); if (g.k < 1) T = mix(P[ih], T, g.k); const d = sub(T, S), L = Math.min(len(d), (a + b) * .995), n = unit(d); T = add(S, n, L);
    const c = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), pole = mv(frame[0], g.pole), q = unit(add(pole, n, -dot(pole, n))), E = add(add(S, n, a * c), q, a * Math.sqrt(1 - c * c)); const Gu = m3(between(mv(G[iu], sub(rest[il], rest[iu])), sub(E, S)), G[iu]); let Gl = m3(between(mv(Gu, sub(rest[ih], rest[il])), sub(T, E)), Gu), Gh = Gl;
    if (g.palm) { const s = side === 'left' ? 1 : -1, H = build.body.hf, f0 = [H.f[0] * s, H.f[1], H.f[2]], n0 = [H.n[0] * s, H.n[1], H.n[2]], up = unit(mv(frame[0], g.up)), pn = mv(frame[0], g.palm), pz = unit(add(pn, up, -dot(pn, up))), A = [f0, n0, cross(f0, n0)], C = [up, pz, cross(up, pz)]; Gh = [0, 1, 2].flatMap(r => [0, 1, 2].map(k => C[0][r] * A[0][k] + C[1][r] * A[1][k] + C[2][r] * A[2][k])); // part of the turn of the wrist is made by the forearm
      if (g.k < 1) Gh = part(Gl, Gh, g.k); const ax = unit(sub(T, E)), dl = mv(Gl, n0), dh = mv(Gh, n0), u = unit(add(dl, ax, -dot(dl, ax))), v = unit(add(dh, ax, -dot(dh, ax))), tw = Math.atan2(dot(cross(u, v), ax), dot(u, v)) / RAD; if (Number.isFinite(tw)) twist[side] = m3(axis(ax, clamp(tw, -110, 110) * .5), Gl); } else if (g.turn) Gh = m3(axis(unit(sub(T, E)), 0), Gl);
    const old = G.slice(), set = (i, g2) => { G[i] = g2; }; set(iu, Gu); set(il, Gl); set(ih, Gh); P[il] = E; P[ih] = T; const it = index[side + 'ForearmTwist']; set(it, twist[side] || Gl); P[it] = mix(E, T, .5); bones.forEach(([nm, par, at], i) => { if (i > ih && nm.startsWith(side) && /Index|Middle|Ring|Little|Thumb/.test(nm)) { const k = index[par], local = pose.R[nm]; P[i] = add(P[k], mv(G[k], sub(at, rest[k]))); G[i] = local ? m3(G[k], local) : G[k]; } });
  }
  placeSkirt(build, G, P); return { G, P, M: pack(G, P, rest) };
}
/** From turn a to turn b, k of the way. */
const part = (a, b, k) => { const d = m3(b, mt(a)), c = clamp((d[0] + d[4] + d[8] - 1) / 2, -1, 1), w = Math.acos(c), u = [d[7] - d[5], d[2] - d[6], d[3] - d[1]], l = len(u); return l < 1e-6 ? (k < .5 ? a : b) : m3(axis(mul(u, 1 / l), w / RAD * k), a); };
/** The pose s with what Sway.step() gave laid over it. Works on solve() and on follow(). */
export function swung(build, s, q) {
  const { bones, index } = build, G = s.G.slice(), P = s.P.slice(), rest = bones.map(b => b[2]); bones.forEach(([n, p, at], i) => { if (q.places[n]) { G[i] = q.turns[n]; P[i] = q.places[n]; } else if (q.turns[n]) { const k = index[p]; P[i] = add(P[k], mv(G[k], sub(at, rest[k]))); G[i] = q.turns[n]; } }); return { G, P, M: pack(G, P, rest) };
}
/** 3 rows of 4 numbers per bone: turn and shift that carry a resting point to its place. */
export function pack(G, P, rest) { const M = new Float32Array(G.length * 12); G.forEach((g, i) => { const t = sub(P[i], mv(g, rest[i])); for (let r = 0; r < 3; r++) { M[i * 12 + r * 4] = g[r * 3]; M[i * 12 + r * 4 + 1] = g[r * 3 + 1]; M[i * 12 + r * 4 + 2] = g[r * 3 + 2]; M[i * 12 + r * 4 + 3] = t[r]; } }); return M; }

const SWING = { on: true, strength: 1, weight: 1, damping: 1 };
/** Chains of hair: weight, air, a pull back to their resting form, and the body they must stay out of. */
export class Sway {
  constructor(build, outer) { this.b = build; this.outer = outer; const C = {}; build.bones.forEach(([n, p, at], i) => { const q = /^(.*Hair(?:Back|Tail|Side|Braid)?[LR]?|hair(?:Back|Tail)[LR]?)(\d)$/.exec(n); if (!q) return; (C[q[1]] ||= []).push({ i, n, at }); }); this.chains = Object.entries(C).map(([k, L]) => ({ k, L, end: build.ends[k], p: null, v: null })); 
    for (const c of this.chains) { const q = /^hairBack([LR])$/.exec(c.k), s = q && this.chains.find(z => z.k === (q[1] === 'L' ? 'left' : 'right') + 'HairSide'); if (!s || !s.end || !c.end) continue; // the back hair stays behind the sides
      const A = [...s.L.map(z => z.at), s.end]; c.ahead = { s, at: [...c.L.map(z => z.at), c.end].map(w => { let b = null; for (let j = 0; j < A.length - 1; j++) { const d = sub(A[j + 1], A[j]), t = Math.max(0, Math.min(1, dot(sub(w, A[j]), d) / dot(d, d))), p = add(A[j], d, t), l = len(sub(w, p)); if (!b || l < b.l) b = { l, j, t, gap: p[2] - w[2] }; } return b; }) }; }
    this.skirt = build.skirt ? new SkirtSwing(build) : null; }
  /** S: result of solve() or follow(). dt: seconds; 0 keeps the swing and only fits it to the new place of the head and hips. o: swingOf(m), what swings and how: strength, weight and damping around 1. Gives turns (and for the
   *  skirt places) of bones in the room for swung(), and whether anything still moves. Once the figure stands still and the swing has died down, it comes to
   *  the one rest this pose has, the same whichever way it was reached; standing, that is the shape it was made in. */
  step(S, dt, o) {
    const key = [...S.G.flat(), ...S.P.flat(), ...[o?.hair, o?.skirt].flatMap(w => [w?.on === false ? 0 : 1, w?.strength ?? 1, w?.weight ?? 1, w?.damping ?? 1])], still = this.key?.length === key.length && key.every((x, i) => Math.abs(x - this.key[i]) < 1e-7); if (!still) { this.key = key; this.rest = null; this.aside = null; this.calm = false; this.slow = 0; }
    if (this.calm) return this.swing(S, 0, o, true);
    if (!(dt > 0)) return this.swing(S, dt, o); if (!still) return { ...this.swing(S, dt, o), moving: true };
    if (!this.rest) {
      const r = this.swing(S, dt, o), now = this.state(); this.slow = r.speed > .03 ? 0 : this.slow + dt; // the rest is found aside, a little in every picture, from the place where head and legs carry all
      if (!this.aside) { this.state(null); this.swing(S, 0, o); this.aside = { left: 60, made: this.state() }; this.aside.at = this.state(); } else if (this.aside.left > 0) { this.state(this.aside.at); for (let i = 0; i < 6; i++, this.aside.left--) this.swing(S, .072, o); this.aside.at = this.state(); } this.state(now);
      if (this.slow < .1 || this.aside.left > 0) return { ...r, moving: true };
      const near = (p, q) => typeof p[0] === 'number' ? mix(p, q, step(.012, .030, len(sub(p, q)))) : p.map((v, i) => near(v, q[i])), { made, at } = this.aside; this.rest = at.map(({ p: q }, i) => q && made[i].p ? near(made[i].p, q) : q);
    }
    const go = 1 - Math.exp(-dt / .12); let far = 0; const ease = (p, q) => p.map((v, i) => Array.isArray(v) ? ease(v, q[i]) : (far = Math.max(far, Math.abs(q[i] - v)), lerp(v, q[i], go))), zero = x => Array.isArray(x) ? x.map(zero) : 0;
    const now = this.state().map(({ p }, i) => p && this.rest[i] ? ease(p, this.rest[i]) : p); this.calm = far < 2e-5; this.state((this.calm ? this.rest : now).map(p => ({ p, v: p && zero(p) }))); return { ...this.swing(S, 0, o, true), moving: !this.calm };
  }
  /** Places and speeds of all chains and of the skirt; with a value these are put back, null: all where the head and the legs carry them. */
  state(to) {
    const L = [...this.chains, ...(this.skirt ? [this.skirt] : [])]; if (to === undefined) return L.map(c => ({ p: c.p && structuredClone(c.p), v: c.v && structuredClone(c.v) })); L.forEach((c, i) => { c.p = to?.[i].p ? structuredClone(to[i].p) : null; c.v = to?.[i].v ? structuredClone(to[i].v) : null; });
  }
  /** One step of the swing. only: gives the turns of the places as they are. */
  swing(S, dt, o, only) {
    const wish = o?.hair || SWING, power = wish.strength * .5, b = this.b, hi = b.index.head, ci = b.index.chest, G = S.G[hi], H = S.P[hi], h0 = b.bones[hi][2], out = {}; let move = 0; if (!(dt > 0)) dt = 0; const n = only ? 0 : Math.max(1, Math.min(6, Math.ceil(dt / .012))), h = dt / (n || 1), ch0 = b.bones[ci][2], Gc = S.G[ci], Pc = S.P[ci], back = mt(Gc);
    for (const c of wish.on && wish.strength > 0 ? this.chains : []) {
      const R = [...c.L.map(q => q.at), c.end].map(q => add(H, mv(G, sub(q, h0)))); if (!c.p || c.p.length !== R.length) { c.p = R.map(q => q.slice()); c.v = R.map(() => [0, 0, 0]); } const ride = sub(R[0], c.p[0]); if (len(ride) > .25) { c.p = R.map(q => q.slice()); c.v = R.map(() => [0, 0, 0]); } else c.p.forEach((q, i) => { c.p[i] = add(q, ride, .55 * (1 - .4 * i / (R.length - 1))); }); // the air is not still around a moving head: hair goes part of the way with it
      const L = R.slice(1).map((q, i) => len(sub(q, R[i])));
      for (let s = 0; s < n; s++) { c.p[0] = R[0]; for (let i = 1; i < R.length; i++) { const soft = i / (R.length - 1), k = lerp(90, 16, soft ** .6) / (.35 + power * 1.3), air = lerp(7, 3.2, soft) * wish.damping / (.5 + power), drop = add(mix(sub(R[i], R[0]), sub([...c.L.map(z => z.at), c.end][i], c.L[0].at), .35 * wish.weight * soft), R[0]), a = add(mul(sub(drop, c.p[i]), k), c.v[i], -air); c.v[i] = add(c.v[i], a, h); let q = add(c.p[i], c.v[i], h); q = add(c.p[i - 1], unit(sub(q, c.p[i - 1])), L[i - 1]);
          if (this.outer) { const f = x => this.outer(x), loc = add(ch0, mv(back, sub(q, Pc))), d = f(loc), rest0 = f([...c.L.map(z => z.at), c.end][i]), want = Math.min(.012, rest0); if (d < want) { const e = .006, g = unit([f([loc[0] + e, loc[1], loc[2]]) - d, 0, f([loc[0], loc[1], loc[2] + e]) - d]), w = mv(Gc, g); q = add(q, w, want - d); q = add(c.p[i - 1], unit(sub(q, c.p[i - 1])), L[i - 1]); const vn = dot(c.v[i], w); if (vn < 0) c.v[i] = add(c.v[i], w, -vn); } }
          if (c.ahead?.s.p) { const { j, t, gap } = c.ahead.at[i], f = mv(G, [0, 0, 1]), m = dot(sub(mix(c.ahead.s.p[j], c.ahead.s.p[j + 1], t), q), f); if (gap > 0 && m < gap - 1e-4) { q = add(q, f, m - gap); q = add(c.p[i - 1], unit(sub(q, c.p[i - 1])), L[i - 1]); } }
          if (h) c.v[i] = mul(sub(q, c.p[i]), 1 / h); const sp = len(c.v[i]); if (sp > 4) c.v[i] = mul(c.v[i], 4 / sp); move = Math.max(move, sp); c.p[i] = q; } }
      c.L.forEach((q, i) => { const a = sub([...c.L.map(z => z.at), c.end][i + 1], q.at), d = sub(c.p[i + 1], c.p[i]); out[q.n] = m3(between(mv(G, a), d), G); });
    }
    const places = {}; if (this.skirt && o?.skirt?.on !== false && (o?.skirt?.strength ?? 1) > 0) move = Math.max(move, this.skirt.step(S, dt, o?.skirt || SWING, out, places, only)); else if (this.skirt) this.skirt.p = null;
    return { turns: out, places, speed: move, moving: move > .004 };
  }
}
