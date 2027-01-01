// Plays motions one after the other, either as they are or with the body of body.js, and keeps her where the last one left her.
// A motion is anything with at(seconds) -> pose and `seconds`. Further fields: loop, exact: [[from, to]] (times at which the pose has to be met),
// upper: another motion laid over the trunk and arms, share: how far.
import { ONE, about, add, clamp, qi, qm, ramp, rot, sub, yawOf } from './math.js';
import { blend, layer, moved } from './skeleton.js';
import { BODY, LiveBody, STEP } from './body.js';
import { Chains } from './chains.js';

const FADE = .25, EARLY = .09;
export class Player {
  /** options: { dynamic: see BODY, hair, skirt: see SWING, follow, skin, ends, which }. dynamic.on false plays the motion as it is. */
  constructor(sk, options = {}) { this.sk = sk; this.body = new LiveBody(sk, options.dynamic); this.chains = new Chains(sk, { ...options, options }); this.on = (options.dynamic?.on ?? BODY.on); this.spot = { turn: ONE, shift: [0, 0, 0] }; this.move = null; this.time = 0; this.rest = 0; this.shown = null; this.cut = false; this.ms = 0; }
  /** Changes settings while it runs: { dynamic: {...}, hair: {...}, skirt: {...} }. */
  set(o) { if (o.dynamic) { const { on, ...rest } = o.dynamic; this.body.set(rest); if (on !== undefined && on !== this.on) { this.on = on; if (on && this.shown) { this.body.seed(this.shown); this.cut = true; } else if (!on && this.shown) { this.old = this.shown; this.faded = 0; } } } this.chains.set(o); return this; }
  /** Starts a motion. here: carry on from where she stands (or go to the place the motion itself names). at: seconds into it. */
  play(move, { here = true, at = 0, fade = FADE } = {}) {
    if (here && this.target) { const i = this.sk.root, a = this.target, b = move.at(at), turn = about([0, 1, 0], yawOf(a.q[i]) - yawOf(b.q[i])), m = this.middle(a), n = this.middle(b), A = m && n ? m : a.p, p = rot(turn, m && n ? n : b.p); this.spot = { turn, shift: [A[0] - p[0], 0, A[2] - p[2]] }; } else this.spot = { turn: ONE, shift: [0, 0, 0] };
    if (this.shown) { this.old = this.on ? null : this.shown; this.faded = 0; this.fade = fade; this.cut = true; } this.move = move; this.time = at; return this; }
  /** The place between two feet that stand, or nothing. Motions are joined there: hips go to and fro, feet don't. */
  middle(pose) { const { P } = this.sk.place(pose), [a, b] = ['left', 'right'].map(s => this.sk.index[s + 'Foot']), low = i => P[i][1] < this.sk.at[i][1] + .012; return low(a) && low(b) && Math.hypot(P[a][0] - P[b][0], P[a][2] - P[b][2]) < .2 * this.sk.height ? [(P[a][0] + P[b][0]) / 2, 0, (P[a][2] + P[b][2]) / 2] : null; }
  want(t) {
    const m = this.move, n = m.loop ? Math.floor(t / m.seconds) : 0; let p = m.at(m.loop ? t - n * m.seconds : Math.min(t, m.seconds)); if (n) { const a = m.at(0), b = m.at(m.seconds), i = this.sk.root; for (let k = Math.min(n, 400); k > 0; k--) { const turn = about([0, 1, 0], yawOf(b.q[i]) - yawOf(a.q[i])), at = rot(turn, a.p); p = moved(p, turn, [b.p[0] - at[0], 0, b.p[2] - at[2]], i); } }
    if (m.upper) p = layer(this.sk, p, m.upper.at(m.upper.loop ? t % m.upper.seconds : Math.min(t, m.upper.seconds)), m.share ?? 1); return moved(p, this.spot.turn, this.spot.shift, this.sk.root); }
  /** Goes on by dt seconds, in steps of 1/120, and returns { D, P } between the last two of them, so that it looks even at any frame rate. */
  step(dt) {
    const t0 = globalThis.performance?.now() ?? 0; this.rest += clamp(dt, 0, .1); while (this.rest >= STEP || !this.b) { this.rest = Math.max(0, this.rest - STEP); this.time += STEP; const w = this.want(this.time); this.target = w; let r;
      if (this.on) { r = this.body.step(w, { cut: this.cut, exact: this.exact() }); this.shown = { q: this.back(r.D), p: r.P[this.sk.root] }; } else { let s = w; if (this.old) { this.faded += STEP; const u = this.faded / (this.fade || FADE); if (u >= 1) this.old = null; else s = blend(this.old, w, ramp(0, 1, u)); } r = this.sk.place(s); this.shown = s; }
      this.cut = false; this.chains.step(r.D, r.P, STEP); this.a = this.b || r; this.b = r; }
    const u = this.rest / STEP, A = this.a, B = this.b, out = { D: B.D.map((q, i) => { const a = A.D[i], s = q[0] * a[0] + q[1] * a[1] + q[2] * a[2] + q[3] * a[3] < 0 ? -1 : 1, v = [0, 1, 2, 3].map(k => a[k] * s * (1 - u) + q[k] * u), l = Math.hypot(...v); return v.map(x => x / l); }), P: B.P.map((p, i) => add(A.P[i], sub(p, A.P[i]), u)) };
    this.ms = (globalThis.performance?.now() ?? 0) - t0; return out; }
  exact() { const t = this.move.loop ? this.time % this.move.seconds : this.time; return Math.max(0, ...(this.move.exact || []).map(([a, b]) => ramp(a - EARLY, a, t) * (1 - ramp(b, b + EARLY * 2, t)))); }
  back(D) { return D.map((q, i) => { const k = this.sk.parent[i]; return k < 0 ? q : qm(qi(D[k]), q); }); }
}
