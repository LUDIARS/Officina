// One form for every skeleton. A pose is { q, p }: q[i] is the turn of bone i relative to its parent, counted from the resting figure and in the
// axes of the room, p the place of the hips. So the same numbers mean the same on a .glb whose bones have axes of their own, on a character built
// from formulas, and on an object tree of an engine.
import { ONE, add, mix, qi, qm, qmix, qn, rot, sub } from './math.js';

const SIDES = ['left', 'right'];
export class Skeleton {
  /** bones: [{ name, parent: name or null, at: place at rest in the room, rest: turn of its own axes at rest }] in any order. */
  constructor(bones) {
    const by = Object.fromEntries(bones.map(b => [b.name, b])), list = [], seen = new Set();
    const put = b => { if (seen.has(b.name)) return; if (b.parent && by[b.parent]) put(by[b.parent]); seen.add(b.name); list.push(b); }; bones.forEach(put);
    this.names = list.map(b => b.name); this.index = Object.fromEntries(this.names.map((n, i) => [n, i])); this.parent = list.map(b => this.index[b.parent] ?? -1);
    this.at = list.map(b => b.at); this.rest = list.map(b => b.rest || ONE); this.size = list.length; this.kids = list.map(() => []); this.parent.forEach((p, i) => { if (p >= 0) this.kids[p].push(i); });
    this.off = this.at.map((p, i) => this.parent[i] < 0 ? p : sub(p, this.at[this.parent[i]]));
    const need = ['hips', 'spine', 'head', ...SIDES.flatMap(s => ['UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot', 'Toes'].map(b => s + b))].filter(n => !(n in this.index)); if (need.length) throw new Error(`The skeleton lacks ${need.join(', ')}. Names follow the humanoid of VRM 1.0; give others with the map of readGlb.`);
    this.root = this.index.hips; if (this.parent[this.root] >= 0) throw new Error('hips has to be the first bone');
    const top = Math.max(...['head', 'leftEye'].filter(n => n in this.index).map(n => this.at[this.index[n]][1])); this.height = top * 1.13;
  }
  has(n) { return n in this.index; }
  still() { return { q: this.names.map(() => ONE), p: this.at[this.root].slice() }; }
  /** Turns D (from rest, in the room) and places P of all joints. */
  place(pose) {
    const D = new Array(this.size), P = new Array(this.size);
    for (let i = 0; i < this.size; i++) { const k = this.parent[i]; if (k < 0) { D[i] = pose.q[i]; P[i] = i === this.root ? pose.p : add(pose.p, rot(pose.q[this.root], sub(this.at[i], this.at[this.root]))); } else { D[i] = qm(D[k], pose.q[i]); P[i] = add(P[k], rot(D[k], this.off[i])); } }
    return { D, P };
  }
  /** Turn of bone i in the axes of its parent bone, as files and engines want it, from the turns D in the room. */
  local(D, i) { const k = this.parent[i], own = qm(D[i], this.rest[i]); return qn(k < 0 ? own : qm(qi(qm(D[k], this.rest[k])), own)); }
  /** The other way: from own turns { bone index: quaternion } (missing ones rest) and the place of the hips to a pose. */
  pose(local, p) { return { q: this.names.map((_, i) => { const l = local[i]; if (!l) return ONE; const k = this.parent[i], r = k < 0 ? ONE : this.rest[k]; return qn(qm(qm(qm(r, l), qi(this.rest[i])), ONE)); }), p: p || this.at[this.root].slice() }; }
}
export const blend = (a, b, t) => t <= 0 ? a : t >= 1 ? b : { q: a.q.map((q, i) => q === b.q[i] ? q : qmix(q, b.q[i], t)), p: mix(a.p, b.p, t) };
/** A pose somewhere else: turned around the vertical through 0 and shifted. */
export const moved = (pose, turn, shift, root) => ({ q: pose.q.map((q, i) => i === root ? qm(turn, q) : q), p: add(rot(turn, pose.p), shift) });
/** Two motions at once: legs and hips of `base`, above them `over` by its share. */
export function layer(sk, base, over, share) {
  const upper = sk.names.map((n, i) => { let k = i; while (k >= 0) { if (sk.names[k] === 'spine') return true; k = sk.parent[k]; } return false; });
  return { q: base.q.map((q, i) => upper[i] ? qmix(q, over.q[i], share) : q), p: base.p };
}
/** Skeleton of a character built by formkit (formula-character). Its bones have the axes of the room. */
export const fromBuild = build => new Skeleton(build.bones.map(([name, parent, at]) => ({ name, parent, at })));
/** What formkit wants to draw: G as 3x3 in rows, P. Order of its own bones. */
export function toBuild(sk, build, { D, P }) { const o = { G: [], P: [] }; build.bones.forEach(([n]) => { const i = sk.index[n], [x, y, z, w] = D[i]; o.G.push([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]); o.P.push(P[i]); }); return o; }

/** Skeleton of objects with name, parent, children, position and quaternion, as three.js has them, in the resting pose. `read` gives the pose the
 *  animation has put them in, `write` puts a result in, `back` takes it out again. Bones are objects with isBone, or those in `names`. The character has to stand under `root` without turn or scale of its own. */
export function fromObjects(root, names = null) {
  const list = [], own = {}; (function walk(o, q, p, up) { const Q = o === root ? ONE : qm(q, [o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w]), P = o === root ? [0, 0, 0] : add(p, rot(q, [o.position.x, o.position.y, o.position.z])), bone = o.isBone || names?.includes(o.name); if (bone) { list.push({ name: o.name, parent: up, at: P, rest: qn(Q) }); own[o.name] = o; } (o.children || []).forEach(c => walk(c, Q, P, bone ? o.name : up)); })(root, ONE, [0, 0, 0], null);
  const sk = new Skeleton(list), hips = own.hips, above = hips.parent === root ? [ONE, [0, 0, 0]] : (() => { let q = ONE, p = [0, 0, 0]; const line = []; for (let o = hips.parent; o && o !== root; o = o.parent) line.unshift(o); for (const o of line) { p = add(p, rot(q, [o.position.x, o.position.y, o.position.z])); q = qm(q, [o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w]); } return [q, p]; })();
  const raw = {}; let place = null;
  return { sk, own,
    /** Puts back what the last read found. To be called before the animation writes again: it may leave out what hasn't changed. */
    back() { for (const n in raw) own[n].quaternion.set(...raw[n]); if (place) hips.position.set(...place); },
    read() { const l = {}; place = [hips.position.x, hips.position.y, hips.position.z]; sk.names.forEach((n, i) => { const { x, y, z, w } = own[n].quaternion; raw[n] = [x, y, z, w]; l[i] = i === sk.root ? qm(above[0], [x, y, z, w]) : [x, y, z, w]; }); const h = hips.position; return sk.pose(l, add(above[1], rot(above[0], [h.x, h.y, h.z]))); },
    write({ D, P }, which = sk.names) { for (const n of which) { const i = sk.index[n]; let q = sk.local(D, i); if (i === sk.root) q = qm(qi(above[0]), q); own[n].quaternion.set(...q); } const p = rot(qi(above[0]), sub(P[sk.root], above[1])); hips.position.set(...p); } };
}
