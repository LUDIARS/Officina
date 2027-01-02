// What a body weighs and how thick it is, from its skeleton and, where there is one, its surface.
import { add, clamp, cross, dot, len, lerp, mul, qi, rot, sub, unit } from './math.js';

// Shares of the whole weight, for a figure with a large head. They only decide where the middle of the weight lies, so a few per cent don't show.
const SHARE = { hips: .15, spine: .12, chest: .22, neck: .02, head: .11, UpperArm: .025, LowerArm: .015, Hand: .006, UpperLeg: .10, LowerLeg: .04, Foot: .014 };
/** [[bone index, share, middle of the piece at rest]], shares add up to 1. */
export function weights(sk) {
  const list = [], put = (n, share, to) => { const i = sk.index[n]; if (i === undefined) return; const a = sk.at[i], b = to && sk.index[to] !== undefined ? sk.at[sk.index[to]] : a; list.push([i, share, mul(add(a, b), .5)]); };
  put('hips', SHARE.hips, 'spine'); put('spine', SHARE.spine, 'chest'); put('chest', SHARE.chest, 'neck'); put('neck', SHARE.neck, 'head'); const h = sk.index.head; list.push([h, SHARE.head, add(sk.at[h], [0, sk.height * .07, 0])]);
  for (const s of ['left', 'right']) { put(s + 'UpperArm', SHARE.UpperArm, s + 'LowerArm'); put(s + 'LowerArm', SHARE.LowerArm, s + 'Hand'); put(s + 'Hand', SHARE.Hand); put(s + 'UpperLeg', SHARE.UpperLeg, s + 'LowerLeg'); put(s + 'LowerLeg', SHARE.LowerLeg, s + 'Foot'); put(s + 'Foot', SHARE.Foot, s + 'Toes'); }
  const all = list.reduce((s, q) => s + q[1], 0); return list.map(([i, w, p]) => [i, w / all, p]);
}
/** Middle of the weight in a pose that is placed. */
export const middle = (sk, W, { D, P }) => { let o = [0, 0, 0]; for (const [i, w, p] of W) o = add(o, add(P[i], rot(D[i], sub(p, sk.at[i]))), w); return o; };
/** For each joint the way from it to the middle of all that hangs on it, at rest, and how far that weight is spread. */
export function hanging(sk, W) {
  const under = sk.names.map(() => []); for (const q of W) for (let k = q[0]; k >= 0; k = sk.parent[k]) under[k].push(q);
  return under.map((L, i) => { const m = L.reduce((s, q) => s + q[1], 0); if (!m) return null; let c = [0, 0, 0], r = 0; for (const [, w, p] of L) c = add(c, sub(p, sk.at[i]), w / m); for (const [, w, p] of L) { const d = sub(p, sk.at[i]); r += w / m * dot(d, d); } return { c, r2: Math.max(r, .25 * dot(c, c), 4e-4) }; });
}

const TALL = 7, ROUND = 12, END = { spine: 'chest', chest: 'neck', neck: 'head', LowerLeg: 'Foot', UpperLeg: 'LowerLeg', UpperArm: 'LowerArm', LowerArm: 'Hand', Shoulder: 'UpperArm' };
const THICK = { hips: .070, spine: .060, chest: .068, neck: .030, head: .072, UpperLeg: .046, LowerLeg: .032, UpperArm: .025, LowerArm: .021 };
/** Tubes around the bones of the body: { bone: Tube }. skin: pieces as readGlb gives them; without it the thickness is that of a slim body.
 *  loose(material): pieces that are no part of the outside, such as hair. */
export function tubes(sk, skin = null, loose = m => /hair|line|eye|mouth|skirt/i.test(m)) {
  const out = {}, places = {}; if (skin) for (const s of skin) if (!loose(s.material)) for (let i = 0; i < s.pos.length / 3; i++) { let b = 0; for (let k = 1; k < 4; k++) if (s.weights[i * 4 + k] > s.weights[i * 4 + b]) b = k; (places[s.joints[i * 4 + b]] ||= []).push([s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]]); }
  for (const n of ['hips', 'spine', 'chest', 'neck', 'head', ...['left', 'right'].flatMap(s => ['UpperLeg', 'LowerLeg', 'UpperArm', 'LowerArm'].map(b => s + b))]) {
    const i = sk.index[n]; if (i === undefined) continue; const key = n.replace(/^(left|right)/, ''), to = END[n] || (END[key] && n.replace(key, END[key])), a = sk.at[i], b = to && sk.index[to] !== undefined ? sk.at[sk.index[to]] : add(a, [0, sk.height * (n === 'head' ? .13 : -.06), 0]); out[n] = new Tube(i, a, b, places[i]?.length > 30 ? places[i] : null, THICK[key] * sk.height); }
  return out;
}
class Tube {
  constructor(bone, a, b, V, thick) {
    this.bone = bone; this.at = a; this.z = unit(sub(b, a)); this.x = unit(cross(this.z, Math.abs(this.z[2]) < .8 ? [0, 0, 1] : [1, 0, 0])); this.y = cross(this.z, this.x); this.lo = 0; this.hi = len(sub(b, a)); this.r = new Float32Array(TALL * ROUND).fill(thick); if (!V) return;
    const q = V.map(p => this.split(p)), s = q.map(v => v[0]).sort((m, n) => m - n); this.lo = s[Math.floor(s.length * .02)]; this.hi = s[Math.ceil(s.length * .98) - 1]; const sum = new Float32Array(TALL * ROUND), n = new Float32Array(TALL * ROUND), top = new Float32Array(TALL * ROUND);
    for (const [h, r, w] of q) { const i = clamp(Math.round((h - this.lo) / (this.hi - this.lo) * (TALL - 1)), 0, TALL - 1), k = i * ROUND + Math.round(w) % ROUND; top[k] = Math.max(top[k], r); } // the outermost vertex of each field, so clothes count and the skin below them doesn't
    for (let i = 0; i < TALL; i++) for (let j = 0; j < ROUND; j++) { let t = 0, m = 0; for (let g = 1; g < 12 && !m; g += 2) for (let e = -g >> 1; e <= g >> 1; e++) for (let f = -g >> 1; f <= g >> 1; f++) { const y = i + e, k = y * ROUND + (j + f + ROUND) % ROUND; if (y < 0 || y >= TALL || !top[k]) continue; const c = 1 / (1 + 4 * (e * e + f * f)); t += top[k] * c; m += c; } this.r[i * ROUND + j] = m ? t / m : thick; }
  }
  split(p) { const d = sub(p, this.at), h = dot(d, this.z), x = dot(d, this.x), y = dot(d, this.y); return [h, Math.hypot(x, y), ((Math.atan2(y, x) / (2 * Math.PI)) % 1 + 1) % 1 * ROUND]; }
  /** How far a point of the resting room lies outside (-: inside), and the way out. */
  gap(p) {
    const [h, r, w] = this.split(p), over = h < this.lo ? h - this.lo : h > this.hi ? h - this.hi : 0, u = clamp((h - this.lo) / (this.hi - this.lo), 0, 1) * (TALL - 1), i = Math.min(TALL - 2, Math.floor(u)), j = Math.floor(w) % ROUND, k = (j + 1) % ROUND, s = u - i, t = w - Math.floor(w), R = this.r;
    const wide = lerp(lerp(R[i * ROUND + j], R[i * ROUND + k], t), lerp(R[(i + 1) * ROUND + j], R[(i + 1) * ROUND + k], t), s), side = r > 1e-6 ? sub(sub(p, this.at), mul(this.z, h)) : this.x, far = Math.hypot(r, over * 1.6);
    return [far - wide, unit(over ? add(mul(unit(side), r), this.z, over * 1.6) : side)];
  }
  /** The same for a point in a pose. */
  from(p, D, P) { const q = D[this.bone], [d, n] = this.gap(add(rot(qi(q), sub(p, P[this.bone])), this.at)); return [d, rot(q, n)]; }
}
