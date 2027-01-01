// The body of livekit for a character built by formula-character. Hair and skirt stay with its own Sway; here they only get a body that moves.
import { add, sub } from './math.js';
import { fromBuild, toBuild } from './skeleton.js';
import { Maker } from './moves.js';
import { Player } from './player.js';

const CALM = .7;                                                                                // share of a walk that hair and skirt don't feel as wind
/** kit: what formkit exports: { Sway, swung, placeSkirt }. options.dynamic as in body.js. */
export class FormulaPlayer {
  constructor(build, kit, options = {}) { this.build = build; this.kit = kit; this.sk = fromBuild(build); this.player = new Player(this.sk, { ...options, which: [] }); this.moves = new Maker(this.sk); this.sway = new kit.Sway(build); }
  play(move, o) { this.player.play(move, o); return this; }
  set(o) { this.player.set({ dynamic: o.dynamic }); return this; }
  /** Goes on by dt seconds. swing: swingOf(values). Gives what view.draw() takes as `solved`. */
  step(dt, swing) { const s = toBuild(this.sk, this.build, this.player.step(dt)), h = s.P[this.build.index.hips], away = [h[0] * CALM, 0, h[2] * CALM]; s.P = s.P.map(p => sub(p, away)); this.kit.placeSkirt(this.build, s.G, s.P);
    const o = this.kit.swung(this.build, s, this.sway.step(s, dt || 1 / 60, swing)); o.P = o.P.map(p => add(p, away)); for (let i = 0; i < o.P.length; i++) { o.M[i * 12 + 3] += away[0]; o.M[i * 12 + 11] += away[2]; } return o; }
}
