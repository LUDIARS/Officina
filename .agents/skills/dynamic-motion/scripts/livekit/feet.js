// Feet: where they stand they stay, and when the body wants to be somewhere else they take a step. The legs are solved to them.
import { about, add, clamp, fade, flat, frame, len, lerp, mix, mul, qexp, qi, qlog, qm, qn, ramp, rot, settle, sub, unit, upTo, wrap, yawOf } from './math.js';

const LOW = .010, SLOW = .45, FAR = .035, ASKEW = .30;   // metres and metres per second within which a sole counts as standing; gap and turn (radians) a standing foot puts up with
const ground = v => [v[0], 0, v[2]];
/** x above 0, 0 below, without a corner: a knee that is pulled straight all at once jumps. */
const soft = (x, k) => x > k ? x : x < -k ? 0 : (x + k) * (x + k) / (4 * k);
/** Measures of one leg at rest. */
function leg(sk, s) {
  const [u, l, f, t] = ['UpperLeg', 'LowerLeg', 'Foot', 'Toes'].map(b => sk.index[s + b]), A = sk.at, sole = Math.max(.25 * len(sub(A[t], A[f])), .02), a = sub(A[l], A[u]), b = sub(A[f], A[l]);
  return { u, l, f, t, a: len(a), b: len(b), ra: frame(a, [0, 0, 1]), rb: frame(b, [0, 0, 1]), heel: [0, -A[f][1], -sole], ball: [A[t][0] - A[f][0], -A[f][1], A[t][2] - A[f][2]] };
}
/** Thigh, shin and knee for an ankle at f. knee: where the knee should point, in the room. */
export function solveLeg(L, H, f, knee) {
  const d = sub(f, H), far = clamp(len(d), Math.abs(L.a - L.b) + 1e-3, (L.a + L.b) * .9995), n = unit(d), c = clamp((L.a * L.a + far * far - L.b * L.b) / (2 * L.a * far), -1, 1), pole = unit(flat(knee, n)), K = add(add(H, n, L.a * c), pole, L.a * Math.sqrt(1 - c * c)), F = add(H, n, far);
  return { K, F, u: qm(frame(sub(K, H), pole), qi(L.ra)), l: qm(frame(sub(F, K), pole), qi(L.rb)) };
}
export class Feet {
  constructor(sk, opt) { this.sk = sk; this.opt = opt; this.legs = ['left', 'right'].map(s => leg(sk, s)); this.reset(); }
  reset() { this.foot = null; this.drop = 0; this.air = 0; }
  /** Lowest place of the soles in a placed pose, and the speed of the hips tells whether she is in the air. */
  float(T, h) {
    const low = Math.min(...this.legs.flatMap(L => [L.heel, L.ball].map(v => T.P[L.f][1] + rot(T.D[L.f], v)[1]))), y = T.P[this.sk.root][1], v = this.y === undefined ? 0 : (y - this.y) / h; this.y = y; const k = 1 - fade(h, .03), a = this.vy === undefined ? 0 : (v - this.vy) / h; this.vy = v; this.ay = (this.ay || 0) + (clamp(a, -40, 40) - (this.ay || 0)) * k;
    this.air = clamp(this.air + (low > .03 && this.ay < -3 ? h / .05 : -h / .12), 0, 1);               // falling: nothing may be pulled down
    const want = this.air > .5 ? 0 : low; this.drop += (want - this.drop) * (1 - fade(h, want > this.drop ? .07 : .04)); return this.drop;     // standing in the air or in the floor is a mistake of the key poses
  }
  /** One step of h seconds. T: the placed pose that is wanted, D, P: turns and places of the body so far. Fills in the legs; returns by how much the
   *  hips have to come down so that standing feet are reached. cut: the motion was changed just now. */
  step(T, D, P, h, cut) {
    const { sk } = this, first = !this.foot; this.foot ||= this.legs.map(() => ({ e: [0, 0, 0], psi: 0, r: [0, 0, 0], y: 0, on: null, at: null, go: null, wait: 0, calm: 0, v: [0, 0, 0] }));
    const want = this.legs.map(L => { const p = add(T.P[L.f], [0, -this.drop, 0]), q = T.D[L.f]; return { p, q, pts: [L.heel, L.ball].map(v => add(p, rot(q, v))) }; });
    this.foot.forEach((F, k) => { const w = want[k], L = this.legs[k];
      if (!first && (cut || this.jump(F, w, h))) { F.e = ground(sub(F.p, w.p)); F.y = F.p[1] - w.p[1]; F.psi = wrap(yawOf(F.q) - yawOf(w.q)); F.r = qlog(qm(F.q, qi(qm(about([0, 1, 0], F.psi), w.q)))); F.pts = w.pts; F.calm = 0; F.go = null; }
      F.speed = w.pts.map((p, i) => F.pts && !cut && !first ? lerp(F.speed?.[i] ?? 0, len(sub(p, F.pts[i])) / h, 1 - fade(h, .02)) : 0); F.pts = w.pts; F.want = w.pts.map((p, i) => p[1] < LOW * (F.on === i ? 1.6 : 1) && F.speed[i] < SLOW * (F.on === i ? 1.5 : 1)); F.calm = F.speed.every(v => v < .12) && F.want.some(Boolean) ? F.calm + h : 0; });
    this.foot.forEach((F, k) => { const w = want[k], L = this.legs[k], was = F.p; F.y *= fade(h, .07); F.r = mul(F.r, fade(h, .09)); F.wait = Math.max(0, F.wait - h); const wanted = F.want.some(Boolean);
      // Cut in the middle of a step: the foot flies on with the speed it has and comes down where it belongs now. Called off the floor: it starts from rest.
      if (cut && !first && F.p[1] + rot(F.q, L.ball)[1] > .012 && F.p[1] + rot(F.q, L.heel)[1] > .012) this.glide(F, ground(F.v), .30, wanted ? clamp(.012 + .22 * len(F.e), .012, .05) : 0); else if (!wanted && !F.go && F.on !== null && (F.off > 1e-3 || Math.abs(F.psi) > 1e-3)) this.glide(F, [0, 0, 0], .24, 0); if (!wanted && !F.go) F.on = null;
      if (F.go) { const g = F.go; g.t += h; const u = clamp(g.t / g.T, 0, 1); F.e = [settle(g.e[0], g.v[0], g.t, g.T), 0, settle(g.e[2], g.v[2], g.t, g.T)]; F.psi = settle(g.psi, 0, g.t, g.T); g.up = g.high * Math.sin(Math.PI * u) ** 1.9; F.on = null; if (u >= 1) { F.go = null; F.wait = .10; } }
      let q = qm(about([0, 1, 0], F.psi), w.q), p = add(add(w.p, F.e), [0, F.y + (F.go?.up || 0), 0]); q = qm(qexp(F.r), q); if (F.go) { const u = clamp(F.go.t / F.go.T, 0, 1), c = ramp(.35, .65, u), on = mix(L.ball, L.heel, c), q1 = qm(q, about([1, 0, 0], .26 * ramp(0, .25, u) * (1 - ramp(.75, 1, u)) * Math.sin(2 * Math.PI * u) * Math.min(1, F.go.high / .03))); p = add(add(p, rot(q, on)), rot(q1, on), -1); q = q1; }   // heel off first, heel down first
      const pts = [L.heel, L.ball].map(v => add(p, rot(q, v))), on = F.go ? null : F.want[1] && pts[1][1] < .012 ? 1 : F.want[0] && pts[0][1] < .012 ? 0 : null;
      if (on !== null) { if (F.on !== on) { F.at = ground(F.q ? add(F.p, rot(F.q, on ? L.ball : L.heel)) : pts[on]); F.on = on; } const d = ground(sub(F.at, pts[on])); F.e = add(F.e, d); p = add(p, d); } else if (!F.go && wanted) { const k2 = fade(h, .12); F.e = mul(F.e, k2); F.psi *= k2; }
      const sink = Math.min(0, ...[L.heel, L.ball].map(v => p[1] + rot(q, v)[1])); p = [p[0], p[1] - sink, p[2]];
      F.v = was ? mix(F.v, upTo(mul(sub(p, was), 1 / h), 8), 1 - fade(h, .01)) : [0, 0, 0]; F.p = p; F.q = qn(q); F.off = len(F.e); });
    // A step of her own: she stands on both feet, one of them is not where it should be, and the other one carries.
    if (this.opt.steps) { const [a, b] = this.foot, free = this.foot.filter(F => !F.go && !F.wait && F.calm > .03 && (F.off > FAR * sk.height / 1.5 || Math.abs(F.psi) > ASKEW)); if (free.length && !a.go && !b.go) { const need = F => F.off + .15 * Math.abs(F.psi), F = free.length > 1 && need(free[1]) > need(free[0]) ? free[1] : free[0], G = F === a ? b : a; if (G.on !== null) { const way = F.off + .12 * Math.abs(F.psi); this.glide(F, [0, 0, 0], clamp(.26 + .7 * way, .28, .48) / Math.sqrt(this.opt.strength), clamp(.018 + .16 * way, .02, .06) * sk.height / 1.5); } } }
  }
  /** The foot leaves the place it has and comes to the wanted one in T seconds. v: its speed across the floor, high: how far it is lifted for that. */
  glide(F, v, T, high) { F.go = { t: 0, T, e: F.e.slice(), v: upTo(v, 3), psi: F.psi, high, up: 0 }; }
  jump(F, w, h) { return F.pts && len(sub(w.pts[1], F.pts[1])) / h > 14; }                                              // a cut nobody announced
  /** The legs to the feet. hips: turn and place of the hips. Returns turns and places of thigh, shin, foot. */
  solve(T, D, P, h) {
    const { sk } = this, hq = D[sk.root]; let hp = P[sk.root], down = 0; const joint = L => add(hp, rot(hq, sub(sk.at[L.u], sk.at[sk.root])));
    this.legs.forEach((L, k) => { const F = this.foot[k], H = joint(L), d = sub(H, F.p), most = (L.a + L.b) * .994, side = Math.hypot(d[0], d[2]); if (side < most && this.air < .5) down = Math.max(down, soft(d[1] - Math.sqrt(most * most - side * side), .006)); });
    this.down = down; hp = add(hp, [0, -down, 0]); P[sk.root] = hp;
    this.legs.forEach((L, k) => { const F = this.foot[k], H = joint(L), front = unit(add(rot(hq, [0, 0, 1]), rot(F.q, [0, 0, 1]))), n = unit(sub(T.P[L.f], T.P[L.u])), bent = flat(sub(T.P[L.l], T.P[L.u]), n), turn = qm(hq, qi(T.D[sk.root])), aim = add(rot(turn, bent), front, .035); F.pole = F.pole ? unit(mix(F.pole, unit(aim), 1 - fade(h, .05))) : unit(aim); const r = solveLeg(L, H, F.p, F.pole); D[L.u] = r.u; P[L.u] = H; D[L.l] = r.l; P[L.l] = r.K; D[L.f] = F.q; P[L.f] = r.F; });
  }
  get standing() { return this.foot ? this.foot.map(F => F.on !== null) : [false, false]; }
}
