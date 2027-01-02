// The body of livekit for a character built by formula-character. Hair and skirt stay with its own Sway; here they only get a body that moves.
import { add, len, qi, qm, qn, sub } from './math.js';
import { fromBuild, toBuild } from './skeleton.js';
import { Maker } from './moves.js';
import { Player } from './player.js';

const CALM = .7;                                                                                // share of a walk that hair and skirt don't feel as wind
/** Quaternion of a 3x3 in rows. */
const quat = g => { const t = g[0] + g[4] + g[8]; if (t > 0) return qn([g[7] - g[5], g[2] - g[6], g[3] - g[1], 1 + t]); if (g[0] > g[4] && g[0] > g[8]) return qn([1 + g[0] - g[4] - g[8], g[1] + g[3], g[2] + g[6], g[7] - g[5]]); if (g[4] > g[8]) return qn([g[1] + g[3], 1 + g[4] - g[0] - g[8], g[5] + g[7], g[2] - g[6]]); return qn([g[2] + g[6], g[5] + g[7], 1 + g[8] - g[0] - g[4], g[3] - g[1]]); };
/** kit: what formkit exports: { Sway, swung, placeSkirt }, and for movement() also { poseOf, solve, WALKS, ONCE }. options.dynamic as in body.js. */
export class FormulaPlayer {
  constructor(build, kit, options = {}) { this.build = build; this.kit = kit; this.sk = fromBuild(build); this.player = new Player(this.sk, { ...options, which: [] }); this.moves = new Maker(this.sk); this.sway = new kit.Sway(build); }
  /** A movement of formkit by its name (movesOf(values): sit, look, raise, walk, ... and those a character brings along) as a motion for play(). A walk of
   *  formkit stays on the spot and the ground runs back; here she goes on instead, otherwise no foot could stand. speed: the same in metres a second
   *  for a walk that came with a character. */
  movement(name, values, { speed = 0 } = {}) {
    const { poseOf, solve, WALKS, ONCE } = this.kit, b = this.build, m = { ...values, pose: { ...values.pose, pose: name } }, own = values.moves?.find(q => q.id === name), p = m.pose, sk = this.sk, bone = sk.names.map(n => b.index[n]); let seconds = 2 * Math.PI / 1.6, loop = true;
    if (own) { seconds = own.times.at(-1); loop = !own.once; } else if (name in ONCE) { seconds = ONCE[name]; loop = false; } else if (name === 'look') seconds = 4.5; else if (name === 'wave') seconds = 2 * Math.PI / 7 * 3; else if (name === 'walk') { const w = WALKS[p.walk] || WALKS.light, J = b.body.J, pace = w.pace * (p.walkPace ?? 1) / 60; seconds = 2 / pace; speed = w.step * (p.walkStep ?? 1) * (len(sub(J.lowerLeg, J.upperLeg)) + len(sub(J.foot, J.lowerLeg))) * pace; }
    return { seconds, loop, at: t => { const s = solve(b, poseOf(b, m, t)), D = bone.map(i => quat(s.G[i])); return { q: D.map((d, i) => sk.parent[i] < 0 ? d : qn(qm(qi(D[sk.parent[i]]), d))), p: add(s.P[bone[sk.root]], [0, 0, speed * t]) }; } };
  }
  play(move, o) { this.player.play(move, o); return this; }
  set(o) { this.player.set({ dynamic: o.dynamic }); return this; }
  /** Goes on by dt seconds. swing: swingOf(values). Gives what view.draw() takes as `solved`. */
  step(dt, swing) { const s = toBuild(this.sk, this.build, this.player.step(dt)), h = s.P[this.build.index.hips], away = [h[0] * CALM, 0, h[2] * CALM]; s.P = s.P.map(p => sub(p, away)); this.kit.placeSkirt(this.build, s.G, s.P);
    const o = this.kit.swung(this.build, s, this.sway.step(s, dt || 1 / 60, swing)); o.P = o.P.map(p => add(p, away)); for (let i = 0; i < o.P.length; i++) { o.M[i * 12 + 3] += away[0]; o.M[i * 12 + 11] += away[2]; } return o; }
}
