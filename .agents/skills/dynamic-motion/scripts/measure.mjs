// What the dynamic mode changes, in numbers: node measure.mjs character.glb character.json [--clip name] [--scene walk,stop,turn,bow,clip] [--set '{"dynamic":{"weight":1.5}}'] [--json out.json]
// Every scene runs twice, with the motion as it is (a cross-fade of .25 s between two motions) and with the body of livekit. Hair and skirt swing in both.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { add, len, mul, qi, rot, sub } from './livekit/math.js';
import { readGlb } from './livekit/glb.js';
import { Maker } from './livekit/moves.js';
import { Player } from './livekit/player.js';
import { tubes } from './livekit/size.js';

const DT = 1 / 60, LOW = .008, IN = .004;
/** Motions in a row: [[second, motion]]. The scenes that stop, turn back or break off show what a change of motion does. */
export function scenes(M, { bow = {}, clip = null } = {}) {
  const back = M.turn(-180), s = {
    walk: { seconds: 5.2, list: [[0, M.walk(7)]] }, stop: { seconds: 4.6, list: [[0, M.walk(8, 'light', { stop: false })], [2.3, M.stand(9)]] },
    turn: { seconds: 4, list: [[0, M.turn(180)]] }, 'turn back': { seconds: 4.4, list: [[0, M.turn(180)], [.85, back]] }, bow: { seconds: 4.4, list: [[0, M.bow({ hands: bow })]] }, 'bow broken off': { seconds: 5, list: [[0, M.bow({ hands: bow })], [1.7, M.wave()]] } };
  if (clip) s.clip = { seconds: clip.seconds + 1, list: [[0, clip]] }; return s;
}
/** Plays a scene. each(frame, second, out, player). Returns the milliseconds of the frames. */
export function play(sk, scene, options, each) { const P = new Player(sk, options), ms = []; let i = 0; for (let n = 0; n * DT < scene.seconds; n++) { while (i < scene.list.length && n * DT >= scene.list[i][0] - 1e-6) P.play(scene.list[i++][1], { here: i > 1 }); const o = P.step(n ? DT : 1e-6); ms.push(P.ms); each(n, n * DT, o, P); } return ms; }

export class Judge {
  constructor(sk, skin) {
    this.sk = sk; const A = sk.at, I = sk.index; this.feet = ['left', 'right'].map(s => { const f = I[s + 'Foot'], t = I[s + 'Toes'], l = len(sub(A[t], A[f])); return { f, soles: [[0, -A[f][1], -.25 * l], [A[t][0] - A[f][0], -A[f][1], A[t][2] - A[f][2]]] }; });
    this.tubes = Object.entries(tubes(sk, skin)).filter(([n]) => !/head|neck/.test(n)); this.cloth = { hair: [], skirt: [], hand: [] };
    for (const s of skin) for (let i = 0; i < s.pos.length / 3; i += 3) { const w = [0, 1, 2, 3].map(k => [s.joints[i * 4 + k], s.weights[i * 4 + k]]).filter(q => q[1] > .01), top = sk.names[w.reduce((a, b) => b[1] > a[1] ? b : a)[0]], k = /hair|scarf|tail/i.test(top) ? 'hair' : /skirt|coat/i.test(top) ? 'skirt' : null; if (!k) continue; const p = [s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]], near = this.tubes.filter(([n]) => k === 'skirt' ? /Leg/.test(n) : !/Leg/.test(n)).filter(([, t]) => t.gap(p)[0] > 0); this.cloth[k].push({ p, w, near }); }
    this.move = sk.names.map((n, i) => /hair|skirt|coat|scarf|tail|Thumb|Index|Middle|Ring|Little|Eye|Brow/i.test(n) ? -1 : i).filter(i => i >= 0); this.reset(); }
  reset() { this.was = null; this.v = null; this.slide = [0, 0]; this.worst = 0; this.run = [0, 0]; this.sunk = 0; this.jolt = 0; this.at = 0; this.hit = { hair: 0, skirt: 0 }; this.seen = 0; this.calm = 0; this.hang = 0; return this; }
  put(q, { D, P }) { let o = [0, 0, 0], s = 0; for (const [b, w] of q.w) { o = add(o, add(P[b], rot(D[b], sub(q.p, this.sk.at[b]))), w); s += w; } return mul(o, 1 / s); }
  see(n, t, o, chains) {
    const soles = this.feet.map(F => F.soles.map(v => add(o.P[F.f], rot(o.D[F.f], v)))), tips = chains.list.map(c => c.tip);
    this.sunk = Math.max(this.sunk, ...soles.flat().map(p => -p[1])); if (this.was) { soles.forEach((S, k) => { const on = [0, 1].map(j => Math.max(S[j][1], this.was.soles[k][j][1])), j = on[0] < on[1] ? 0 : 1; if (on[j] < LOW) { const d = Math.hypot(S[j][0] - this.was.soles[k][j][0], S[j][2] - this.was.soles[k][j][2]); this.slide[k] += d; this.run[k] += d; this.worst = Math.max(this.worst, this.run[k]); } else this.run[k] = 0; });
      const v = this.move.map(i => mul(sub(o.P[i], this.was.P[i]), 1 / DT)); if (this.v) { v.forEach((a, i) => { const j = len(sub(a, this.v[i])); if (j > this.jolt) { this.jolt = j; this.at = t; this.who = this.sk.names[this.move[i]]; } }); } this.v = v; if (Math.max(...v.map(len)) > .04) this.calm = t; if (Math.max(0, ...tips.map((a, i) => len(sub(a, this.was.tips[i])) / DT)) > .06) this.hang = t; }
    this.was = { soles, tips, P: o.P }; if (n % 4) return; this.seen++; for (const k of ['hair', 'skirt']) for (const q of this.cloth[k]) { const p = this.put(q, o); for (const [, T] of q.near) if (T.gap(add(rot(qi(o.D[T.bone]), sub(p, o.P[T.bone])), this.sk.at[T.bone]))[0] < -IN) { this.hit[k]++; break; } } }
  result(end, ms) { const s = [...ms].sort((a, b) => a - b); return { slide_mm: [this.slide[0] + this.slide[1]].map(v => +(v * 1000).toFixed(1))[0], longest_slide_mm: +(this.worst * 1000).toFixed(1), below_floor_mm: +(this.sunk * 1000).toFixed(1), jolt: +this.jolt.toFixed(2), jolt_at: +this.at.toFixed(2), jolt_of: this.who, body_rests_after_s: +Math.max(0, this.calm - end).toFixed(2), swing_rests_after_s: +Math.max(0, this.hang - end).toFixed(2), hair_in_body: +(100 * this.hit.hair / Math.max(1, this.cloth.hair.length * this.seen)).toFixed(3), skirt_in_legs: +(100 * this.hit.skirt / Math.max(1, this.cloth.skirt.length * this.seen)).toFixed(3), ms_mean: +(ms.reduce((a, b) => a + b, 0) / ms.length).toFixed(3), ms_95: +s[Math.floor(s.length * .95)].toFixed(3) }; }
}
/** The bow of character.json in the words of moves.js. */
export function bowOf(want) { const h = want.poses?.['bow and look']?.hands; if (!h) return {}; const c = v => [v[0], v[2], -v[1]]; return { at: c(h.left.at), fingers: c(h.left.fingers), palm: c(h.left.palm), out: Math.abs(h.left.at[1] - h.right.at[1]), over: 0 }; }

if (process.argv[1]?.endsWith('measure.mjs')) {
  const { values: o, positionals: [file, want] } = parseArgs({ allowPositionals: true, options: { clip: { type: 'string' }, scene: { type: 'string' }, set: { type: 'string' }, json: { type: 'string' } } }); if (!file) { console.error('measure.mjs character.glb [character.json]'); process.exit(2); }
  const { sk, clips, skin } = readGlb(readFileSync(file)), C = want ? JSON.parse(readFileSync(want)) : {}, names = Object.keys(clips), S = scenes(new Maker(sk), { bow: bowOf(C), clip: clips[o.clip || names[0]] }), set = JSON.parse(o.set || '{}'), out = {};
  for (const k of o.scene ? o.scene.split(',') : Object.keys(S)) { if (!S[k]) { console.error(`no scene "${k}", there are ${Object.keys(S).join(', ')}`); process.exit(2); } out[k] = {}; for (const on of [false, true]) { const J = new Judge(sk, skin), ms = play(sk, S[k], { ...set, dynamic: { ...set.dynamic, on }, follow: C.follow, skin }, (n, t, r, P) => J.see(n, t, r, P.chains)), last = S[k].list.at(-1); out[k][on ? 'dynamic' : 'as it is'] = J.result(Math.min(S[k].seconds, last[0] + (Number.isFinite(last[1].seconds) && last[1].seconds < 9 ? last[1].seconds : 0)), ms.slice(5)); } console.log(k); console.table(out[k]); }
  if (o.json) writeFileSync(o.json, JSON.stringify(out, null, 1) + '\n');
}
