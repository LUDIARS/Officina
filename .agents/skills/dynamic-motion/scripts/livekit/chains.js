// Hair, skirt, coat, scarf: chains of bones that swing. Each bone is a light weight on a spring. Where it wants to be: carried along by what it hangs
// on, pulled down by its weight a while after the head has tipped, pushed on by a leg. What the spring gives is laid outside the body at the end;
// the spring isn't told, so a touch takes no swing away.
import { ONE, about, add, clamp, cross, dot, fade, flat, len, mix, mul, qexp, qi, qlog, qm, qmix, qn, rot, sub, unit, upTo, between } from './math.js';
import { tubes } from './size.js';

export const SWING = { hair: { on: true, strength: 1, weight: 1, damping: 1 }, skirt: { on: true, strength: 1, weight: 1, damping: 1 } };
// Per chain: pull back (1/s2), loss (1/s), most it opens (degrees), share of hanging, seconds until it hangs. Strength widens the swing.
const WAY = { long: [40, 3.0, 36, .8, 1.7], front: [56, 3.3, 24, .5, 1.7], short: [150, 9, 10, .25, .5], skirt: [85, 5.0, 16, 0, 1], coat: [150, 9, 12, 0, 1] }, AIR = .3, FLIES = .55, LEFT = .008, TURN = .56;
const kindOf = (n, count) => /hair/i.test(n) ? count < 2 ? 'short' : /front|side/i.test(n) ? 'front' : 'long' : /skirt/i.test(n) ? 'skirt' : /coat/i.test(n) ? 'coat' : 'front';
export class Chains {
  /** which: first bones, or nothing for all that carry hair, skirt, coat, scarf, tail or ribbon in their name. follow: { bone: [leader, share, 'forward' |
   *  'back' | 'both'] } for cloth that a leg pushes, as in character.json. skin: surface for the tubes of the body. ends: { last bone: place of its tip }. */
  constructor(sk, { which, follow = {}, skin = null, ends = {}, options = {} } = {}) {
    this.sk = sk; this.rules = {}; for (const [b, r] of Object.entries(follow)) if (b in sk.index) this.rules[sk.index[b]] = (Array.isArray(r[0]) ? r : [r]).filter(x => x[0] in sk.index).map(([l, s, w]) => [sk.index[l], s, w]); this.opt = { hair: { ...SWING.hair, ...options.hair }, skirt: { ...SWING.skirt, ...options.skirt } }; this.tubes = tubes(sk, skin);
    const loose = /hair|skirt|coat|scarf|tail|ribbon/i, first = which || sk.names.filter((n, i) => loose.test(n) && !(sk.parent[i] >= 0 && loose.test(sk.names[sk.parent[i]])));
    this.list = first.map(n => { const line = []; for (let i = sk.index[n]; i !== undefined; i = sk.kids[i][0]) line.push(i); const tip = ends[sk.names[line.at(-1)]] || (() => { const a = sk.at[line.at(-1)], y = rot(sk.rest[line.at(-1)], [0, 1, 0]), b = line.length > 1 ? sub(a, sk.at[line.at(-2)]) : mul(y, .12); return add(a, y[1] < -.3 ? y : unit(b), Math.max(.06, len(b))); })(), at = [...line.map(i => sk.at[i]), tip], kind = kindOf(n, line.length);
      return { n, line, at, kind, group: /skirt|coat/i.test(n) ? 'skirt' : 'hair', near: this.around(n, line, at, skin), s: null }; });
    for (const c of this.list) c.beside = c.group === 'hair' ? this.list.filter(o => o !== c && o.kind === c.kind && o.line.length === c.line.length && len(sub(o.at[0], c.at[0])) < .15) : [];
    this.names = this.list.flatMap(c => c.line.map(i => sk.names[i]));
  }
  set(o) { for (const k of ['hair', 'skirt']) Object.assign(this.opt[k], o[k]); return this; }
  /** A lock turns with the row it belongs to. In a quick turn the tips stay behind and the row still stands across the old direction while the bones already
   *  face the new one; each would stand edgewise and show its inside. So it is rolled about its own line until its neighbours are where they are at rest. */
  facing(c) { c.line.forEach((i, j) => { const d = unit(c.dirs[j]), lean = between(sub(c.aims[j], sub(c.s.x[j], c.dirs[j])), c.dirs[j]); let x = 0, y = 0; for (const o of c.beside) { const was = flat(rot(lean, sub(o.aims[j], c.aims[j])), d), has = flat(sub(o.s.x[j], c.s.x[j]), d); if (len(was) > .01 && len(has) > .01) { const a = unit(was), b = unit(has); y += dot(cross(a, b), d); x += dot(a, b); } } if (x || y) c.turns[j] = qn(qm(about(d, Math.atan2(y, x)), c.turns[j])); }); }
  /** Tubes that matter for a chain, and how near each of its points may come: so that its inner side stays out, but never farther than at rest. */
  around(n, line, at, skin) {
    const side = /^left/.test(n) ? /^right.*Arm/ : /^right/.test(n) ? /^left.*Arm/ : /^$/, cloth = /skirt|coat/i.test(n), may = Object.entries(this.tubes).filter(([b]) => cloth ? /Leg/.test(b) : !/Leg|head|neck/.test(b) && !side.test(b)).map(([, t]) => t), pts = this.points(at), thick = pts.map(() => []);
    if (skin) for (const s of skin) for (let i = 0; i < s.pos.length / 3; i++) { let b = 0; for (let k = 1; k < 4; k++) if (s.weights[i * 4 + k] > s.weights[i * 4 + b]) b = k; const j = line.indexOf(s.joints[i * 4 + b]); if (j < 0) continue; const p = [s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]], m = len(sub(p, pts[j * 2])) < len(sub(p, pts[j * 2 + 1])) ? j * 2 : j * 2 + 1; thick[m].push(p); }
    return may.map(t => [t, pts.map((p, i) => { const own = t.gap(p)[0], in_ = thick[i].map(q => own - t.gap(q)[0]).sort((a, b) => a - b), deep = in_.length ? Math.max(0, in_[Math.floor(in_.length * .85)]) : 0; return Math.min(own, .004 + Math.min(.03, deep)); })]);
  }
  points(at) { return at.slice(1).flatMap((q, j) => [mix(at[j], q, .5), q]); }
  reset() { for (const c of this.list) c.s = null; }
  /** What a leg gives to a bone: a turn in the room. */
  led(i, D) { for (const [l, share, way] of this.rules[i] || []) { const w = qn(qm(D[l], qi(D[this.sk.parent[l]]))), yaw = D[this.sk.root], ahead = rot(qi(yaw), rot(w, [0, -1, 0]))[2] > 0; if (way === 'both' || (way === 'forward') === ahead) return qmix(ONE, w, share); } return ONE; }
  /** One step of h seconds. D, P: placed pose, in which the chains are put. */
  step(D, P, h) {
    const { sk } = this;
    for (const c of this.list) {
      const o = this.opt[c.group], [k0, c0, most, hang, sinks] = WAY[c.kind], up = sk.parent[c.line[0]], U = D[up], live = o.on && o.strength > 0; let at = add(P[up], rot(U, sk.off[c.line[0]])), from = U; const yaw = 2 * Math.atan2(U[1], U[3]), Y = about([0, 1, 0], yaw), tip = qlog(qm(U, qi(Y)));
      if (!c.s) c.s = { x: [], v: [], slow: c.line.map(() => tip.slice()), root: at, push: c.line.map(() => [0, 0, 0]) }; const s = c.s, jump = len(sub(at, s.root)) > .25; if (jump) { s.x = []; s.v = []; } const along = mul(sub(at, s.root), (1 - AIR) / h); s.root = at;
      const dirs = [], turns = [], aims = [];
      c.line.forEach((i, j) => {
        const rest = sub(c.at[j + 1], c.at[j]), l = len(rest), share = clamp(hang * o.weight, 0, 1); s.slow[j] = mix(s.slow[j], tip, 1 - fade(h, sinks * (.7 + .3 * j))); const gone = sub(tip, s.slow[j]), g = len(gone), fly = g > 1e-6 ? mul(gone, FLIES * Math.tanh(g / FLIES) / g) : gone;
        const held = share > 0 ? qm(qexp(add(mul(tip, 1 - share), fly, share)), Y) : j && c.group === 'skirt' ? turns[j - 1] : U, goal = qn(qm(this.led(i, D), held));   // where it would lie
        const head = j ? add(at, dirs[j - 1]) : at; at = head; const way = rot(goal, rest); let x = live && s.x[j] ? s.x[j] : add(head, way), v = live && s.v[j] ? s.v[j] : along.slice();
        if (live) { const K = k0 / Math.max(.25, o.strength), C = c0 * o.damping; v = add(add(v, sub(add(head, way), x), K * h), sub(v, along), -Math.min(.9, C * h)); x = add(x, v, h); let d = unit(sub(x, head)); const u = unit(way), a = Math.acos(clamp(dot(u, d), -1, 1)), lim = most * Math.min(1.8, .4 + .6 * o.strength) * Math.PI / 180; if (a > lim) { d = rot(about(cross(u, d), lim), u); const out = unit(sub(d, mul(u, dot(u, d)))), r = dot(sub(v, along), out); if (r > 0) v = add(v, out, -r); } x = add(head, d, l); } else { x = add(head, way); v = along.slice(); }
        s.x[j] = x; s.v[j] = upTo(v, 12); dirs.push(sub(x, head)); aims.push(add(head, way)); turns.push(qn(qm(between(way, sub(x, head)), goal))); });
      c.dirs = dirs; c.turns = turns; c.aims = aims; c.live = live; }
    for (const c of this.list) if (c.beside.length && c.live) this.facing(c);
    for (const c of this.list) { const { s, dirs, turns } = c;
      // Outside the body: each bone, from the root on, is turned away from the tube it lies deepest in, by half a radian at most, and that softly.
      let p = s.root, carry = ONE; c.line.forEach((i, j) => { const l = len(dirs[j]); let d = rot(carry, dirs[j]); const q0 = s.push[j]; d = rot(qexp(q0), d); let need = [0, 0, 0]; for (const [m, f] of [[0, .5], [1, 1]]) { const w = add(p, d, f); for (const [t, free] of c.near) { const [g, n] = t.from(w, D, P), lack = free[j * 2 + m] - g - (c.group === 'skirt' ? 0 : LEFT) * .5; if (lack > 0) { const turn = mul(cross(unit(d), n), lack / (l * f)); if (len(turn) > len(need)) need = turn; } } } const goal = upTo(add(q0, need), TURN), less = len(need) ? goal : mul(q0, fade(h, .16)); s.push[j] = mix(q0, less, 1 - fade(h, len(need) ? .018 : .03)); const more = qm(qexp(s.push[j]), carry); D[i] = qn(qm(more, turns[j])); P[i] = p; p = add(p, rot(more, dirs[j])); carry = qmix(ONE, more, j + 1 < c.line.length ? .6 : 0); });
      c.tip = p;
    }
  }
}
