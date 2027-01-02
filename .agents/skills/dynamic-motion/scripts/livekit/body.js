// A body that follows a motion instead of copying it. The motion says where every joint should be; each joint gets there with the strength and the
// weight it has, keeps the speed it had when the motion changes, and is carried along when the body below it starts or stops. Feet stand.
import { about, add, clamp, cross, dot, fade, len, lerp, mix, mul, qexp, qi, qlog, qm, qmix, qn, rot, settle, sub, upTo } from './math.js';
import { Feet } from './feet.js';
import { hanging, middle, weights } from './size.js';

export const STEP = 1 / 120;
export const BODY = { on: true, strength: 1, weight: 1, damping: 1, steps: true, breath: true };
export const RANGE = { strength: [.3, 2], weight: [0, 2], damping: [.3, 3] };
// How quickly a joint answers (radians per second of its own swing), how calm it comes to rest (1: without swinging over), how much it feels what
// carries it, and the fastest it can speed up (radians per second squared). Trunk slow and calm, arms loose.
const JOINT = { hips: [13, .85, 0, 90], spine: [13, .72, .16, 90], chest: [12, .68, .20, 100], neck: [14, .70, .18, 140], head: [12, .62, .22, 160], Shoulder: [16, .75, .06, 160], UpperArm: [11.5, .58, .40, 220], LowerArm: [12.5, .56, .34, 300], Hand: [14, .55, .22, 400] };
const LEAD = .86, FINGER = .05;                                                                       // share of the speed of the motion that is known in advance; the rest is lag
const PLACE = { side: [12, .85, 14], up: [14, .52, 40] };                                                // the hips as a weight on the legs: across calm, up and down the knees give

export class LiveBody {
  /** sk: Skeleton. options: see BODY. */
  constructor(sk, options = {}) {
    this.sk = sk; this.opt = { ...BODY, ...options }; this.W = weights(sk); this.hang = hanging(sk, this.W); this.feet = new Feet(sk, this.opt); this.time = 0; this.size = Math.sqrt(1.5 / sk.height); this.legs = new Set(['left', 'right'].flatMap(s => ['UpperLeg', 'LowerLeg', 'Foot'].map(b => sk.index[s + b])));
    this.kind = sk.names.map((n, i) => { if (this.legs.has(i)) return 'leg'; const k = JOINT[n] ? n : n.replace(/^(left|right)/, ''); return JOINT[k] && k !== n || JOINT[n] ? k : /(Thumb|Index|Middle|Ring|Little|Toes)/.test(n) ? 'finger' : 'same'; }); this.now = null;
  }
  set(options) { Object.assign(this.opt, options); for (const k in RANGE) this.opt[k] = clamp(+this.opt[k] || 0, ...RANGE[k]); return this; }
  /** Begin in this pose, at rest. Nothing of an earlier motion is left. */
  seed(pose) { const n = this.sk.size; this.now = { q: pose.q.slice(), p: pose.p.slice() }; this.w = Array.from({ length: n }, () => [0, 0, 0]); this.a = Array.from({ length: n }, () => [0, 0, 0]); this.v = [0, 0, 0]; this.va = [0, 0, 0]; this.wt = Array.from({ length: n }, () => [0, 0, 0]); this.vt = [0, 0, 0]; this.last = null; this.gapq = null; this.P1 = this.P2 = null; this.acc = null; this.feet.reset(); this.over = 1; this.shift = [0, 0, 0]; this.sink = 0; return this; }
  /** One step of STEP seconds towards `want` (a pose). cut: the motion has just been changed for another one. exact: 0..1, how far the result has to
   *  be the pose itself, for the moment in which a hand has to meet something. Returns { D, P } in the room. */
  step(want, { cut = false, exact = 0 } = {}) {
    const { sk, opt } = this, h = STEP; if (!this.now) { this.seed(want); } const N = this.now, strong = Math.sqrt(clamp(opt.strength, ...RANGE.strength)), heavy = clamp(opt.weight, ...RANGE.weight), calm = clamp(opt.damping, ...RANGE.damping); this.time += h;
    if (opt.breath) want = this.breathe(want); const T = sk.place(want), fell = this.feet.float(T, h);
    // 1. A change of motion: what is now and what is wanted lie apart. That gap is closed smoothly, beginning with the speed there is.
    if (cut) { const Gq = [], Gv = []; let wide = 0; for (let i = 0; i < sk.size; i++) { const g = qlog(qm(N.q[i], qi(want.q[i]))); Gq.push(g); Gv.push(this.kind[i] === 'same' ? [0, 0, 0] : this.w[i]); if (this.kind[i] !== 'finger') wide = Math.max(wide, len(g)); } const g = sub(N.p, want.p); this.gapq = Gq; this.gapv = Gv; this.gapp = g; this.gappv = this.v.slice(); this.age = 0; this.T = clamp((.30 + .30 * wide + .9 * len(g)) / strong, .30, .85); this.last = null; }
    let aim = want; if (this.gapq) { this.age += h; if (this.age >= this.T) this.gapq = null; else { const t = this.age, C = this.T, s = (x, v) => [0, 1, 2].map(k => settle(x[k], v[k], t, C)); aim = { q: want.q.map((q, i) => { const g = this.gapq[i]; return dot(g, g) < 1e-12 && dot(this.gapv[i], this.gapv[i]) < 1e-8 ? q : qm(qexp(s(g, this.gapv[i])), q); }), p: add(want.p, s(this.gapp, this.gappv)) }; } }
    const L = this.last || aim, soft = 1 - fade(h, .022);
    // 2. Every joint: a spring to the wanted turn that knows most of its speed, and the push it gets from the joint that carries it.
    const q = new Array(sk.size);
    for (let i = 0; i < sk.size; i++) {
      const kind = this.kind[i]; if (kind === 'same' || kind === 'leg') { q[i] = aim.q[i]; continue; } if (kind === 'finger') { q[i] = qmix(N.q[i], aim.q[i], 1 - fade(h, FINGER)); continue; }
      const [f0, z, feels, most] = JOINT[kind], f = f0 * strong * this.size, e = qlog(qm(aim.q[i], qi(N.q[i]))), wt = this.last ? mul(qlog(qm(aim.q[i], qi(L.q[i]))), 1 / h) : this.w[i]; this.wt[i] = mix(this.wt[i], upTo(wt, 25), soft);
      let a = add(mul(e, f * f), sub(mul(this.wt[i], LEAD), this.w[i]), 2 * z * calm * f);
      if (feels && heavy && this.acc?.[i]) { const { c, r2 } = this.hang[i], up = sk.parent[i], C = rot(this.D[i], c); a = add(a, rot(qi(this.D[up]), cross(C, this.acc[i])), -feels * heavy / r2); }
      a = upTo(a, most * strong); this.a[i] = mix(this.a[i], a, 1 - fade(h, .012)); this.w[i] = upTo(add(this.w[i], this.a[i], h), 22); q[i] = qn(qm(qexp(mul(this.w[i], h)), N.q[i]));
    }
    // 3. The hips. While she takes a step of her own, or stands on one foot that the motion doesn't know of, they go over the foot that carries.
    const st = this.feet.standing, F = this.feet.foot; let lean = [0, 0, 0]; if (F) { const go = F.findIndex(x => x.go); if (go >= 0) { const S = F[1 - go].p, m = mul(add(F[0].p, F[1].p), .5); lean = [(S[0] - m[0]) * .45, 0, (S[2] - m[2]) * .45]; } const e = F.reduce((s, x) => add(s, x.on !== null && !x.go ? x.e : [0, 0, 0], .5), [0, 0, 0]); lean = add(lean, upTo([e[0], 0, e[2]], .12), .6); } this.shift = mix(this.shift, lean, 1 - fade(h, .09));
    const goal = add(add(aim.p, this.shift), [0, -fell, 0]), vt = this.last ? mul(sub(aim.p, L.p), 1 / h) : this.v; this.vt = mix(this.vt, upTo(vt, 8), soft); const d = sub(goal, N.p), g = [0, 1, 2].map(k => { const [f0, z, most] = k === 1 ? PLACE.up : PLACE.side, f = f0 * strong * this.size * (k === 1 ? lerp(1, 1.8, this.feet.air) : 1); return clamp(f * f * d[k] + 2 * z * calm * f * (this.vt[k] - this.v[k]), -most * strong, most * strong); });
    this.va = mix(this.va, g, 1 - fade(h, .012)); this.v = add(this.v, this.va, h); const p = add(N.p, this.v, h); this.now = { q, p }; this.last = aim;
    // 4. Place everything, set the feet, solve the legs.
    let { D, P } = sk.place(this.now); this.feet.step(T, D, P, h, cut); this.feet.solve(T, D, P, h); this.follow(D, P, q);
    if (exact > 0) this.meet(want, T, fell, D, P, clamp(exact, 0, 1));
    this.D = D; this.P = P; this.feel(P, h); return { D, P };
  }
  /** Everything above and below the legs hangs on places that have been settled by now. */
  follow(D, P, q) { const { sk } = this, hp = P[sk.root]; for (let i = 0; i < sk.size; i++) { const k = sk.parent[i]; if (k < 0) { if (i !== sk.root) { D[i] = q[i]; P[i] = add(hp, rot(D[sk.root], sub(sk.at[i], sk.at[sk.root]))); } continue; } if (this.legs.has(i)) continue; D[i] = qn(qm(D[k], q[i])); P[i] = add(P[k], rot(D[k], sk.off[i])); } }
  /** Trunk and arms exactly as the motion has them; the feet stay where they stand. */
  meet(want, T, fell, D, P, share) { const { sk } = this, q = this.now.q.slice(); for (let i = 0; i < sk.size; i++) if (!this.legs.has(i)) q[i] = qmix(q[i], want.q[i], share); D[sk.root] = q[sk.root]; P[sk.root] = mix(P[sk.root], add(want.p, [0, -fell, 0]), share); this.feet.solve(T, D, P, 1e-6); this.follow(D, P, q); }
  /** Speed-up of every joint, evened out: what the piece that hangs on it feels. */
  feel(P, h) { if (this.P2) { const k = 1 - fade(h, .028), A = this.acc || P.map(() => [0, 0, 0]); for (const [i] of this.W) { const a = upTo(mul(add(add(P[i], this.P1[i], -2), this.P2[i]), 1 / (h * h)), 30); A[i] = mix(A[i], a, k); } for (const s of ['leftShoulder', 'rightShoulder']) { const i = this.sk.index[s]; if (i !== undefined) A[i] = [0, 0, 0]; } this.acc = A; } this.P2 = this.P1; this.P1 = P; }
  breathe(w) { const t = this.time, b = Math.sin(1.55 * t), s = Math.sin(.9 * t + 1), { index: I, height: H } = this.sk, q = w.q.slice(), put = (n, axis, deg) => { if (n in I) q[I[n]] = qm(q[I[n]], about(axis, deg * Math.PI / 180)); }; put('chest', [1, 0, 0], -.7 * b); put('neck', [1, 0, 0], .5 * b); put('leftShoulder', [0, 0, 1], .7 * b); put('rightShoulder', [0, 0, 1], -.7 * b); put('head', [0, 0, 1], .6 * s); return { q, p: add(w.p, [.0016 * H * s, .0008 * H * b, 0]) }; }
  /** Share of the weight on the left and on the right foot, from where the weight is and how it speeds up. */
  load() { const c = middle(this.sk, this.W, { D: this.D, P: this.P }), a = this.va, F = this.feet.foot, on = this.feet.standing; if (on[0] !== on[1]) return on[0] ? [1, 0] : [0, 1]; if (!on[0]) return [0, 0]; const A = F[0].p, B = F[1].p, l = [A[0] - B[0], A[2] - B[2]], z = [c[0] - c[1] * a[0] / 9.81 - B[0], c[2] - c[1] * a[2] / 9.81 - B[2]], s = clamp((l[0] * z[0] + l[1] * z[1]) / Math.max(1e-4, l[0] * l[0] + l[1] * l[1]), 0, 1); return [s, 1 - s]; }
}
