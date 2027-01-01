// Axes of the bones. Y runs along the bone, and a turn about +X bends it the way the joint bends: arms forward, elbows, knees and fingers
// closed, hands towards the palm, thighs forward, toes up. Trunk, head and hair keep the axes of the room. A turn about Y twists.
import { add, clamp, cross, dot, len, sub, unit } from './math.js';
import { m3, mt, mv } from './turns.js';
import { placeSkirt } from './skirt.js';

const SIDE = { left: 1, right: -1 }, FINGER = /(Thumb|Index|Middle|Ring|Little)/;
/** Other names for the same bones, for programs with short names: leftUpperArm -> upperArm_L. */
export function shortName(n) { const q = /^(left|right)(.+)$/.exec(n); if (!q) return n; const s = q[1] === 'left' ? 'L' : 'R', f = /^(Thumb|Index|Middle|Ring|Little)(Metacarpal|Proximal|Intermediate|Distal)$/.exec(q[2]); if (f) return f[1].toLowerCase() + (f[1] === 'Thumb' ? { Metacarpal: 1, Proximal: 2, Distal: 3 } : { Proximal: 1, Intermediate: 2, Distal: 3 })[f[2]] + '_' + s; const b = { ForearmTwist: 'forearmTwist', Toes: 'toe', HairSide1: 'hairSide1', HairSide2: 'hairSide2' }[q[2]] || q[2][0].toLowerCase() + q[2].slice(1); return b + '_' + s; }
/** Share of the turn of the wrist that the middle of the forearm takes. */
export const TWIST = .5;
/** Axes of each bone at rest, as a 3x3 matrix in rows whose columns are X, Y, Z of the bone. */
export function axesAtRest(build) {
  const { bones, index, body: B } = build, at = n => bones[index[n]][2], kids = {}; bones.forEach(([n, p]) => { if (p && !kids[p]) kids[p] = n; }); const out = {};
  for (const [n, p, a] of bones) {
    const q = /^(left|right)(Shoulder|UpperArm|LowerArm|ForearmTwist|Hand|UpperLeg|LowerLeg|Foot|Toes|Thumb.*|Index.*|Middle.*|Ring.*|Little.*)$/.exec(n); if (!q) { out[n] = [1, 0, 0, 0, 1, 0, 0, 0, 1]; continue; } const s = SIDE[q[1]], k = q[2], palm = [B.hf.n[0] * s, B.hf.n[1], B.hf.n[2]], f = [B.hf.f[0] * s, B.hf.f[1], B.hf.f[2]]; let to = null, dir;
    if (k === 'Hand') to = add(a, f); else if (k === 'ForearmTwist') to = at(q[1] + 'Hand'); else if (k === 'LowerArm') to = at(q[1] + 'Hand'); else if (k === 'Toes') to = add(a, [0, 0, 1]); else { const c = bones.find(b => b[1] === n && !/Twist/.test(b[0])); if (c) to = c[2]; else if (FINGER.test(k)) { const F = B.fingers[FINGER.exec(k)[1]], e = F[3]; to = [e[0] * s, e[1], e[2]]; } }
    dir = k === 'Shoulder' || k === 'Foot' || k === 'Toes' ? [0, 1, 0] : k === 'LowerLeg' ? [0, 0, -1] : k === 'Hand' || /Index|Middle|Ring|Little/.test(k) ? palm : /Thumb/.test(k) ? unit(add(palm, [B.hf.side[0] * s, B.hf.side[1], B.hf.side[2]], -.9)) : [0, 0, 1];
    const Y = unit(sub(to, a)), X = unit(cross(Y, dir)), Z = cross(X, Y); out[n] = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]];
  } return out;
}
export function quat(m) { const t = m[0] + m[4] + m[8]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]; } else if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; q = [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; } else if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; q = [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; } else { const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; q = [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s]; } const l = Math.hypot(...q) || 1; return q.map(v => v / l); }
/** The skeleton as a tree with turns and shifts relative to the parent: [{ name, short, parent, at, t, q }]. The inverse bind matrix of a bone is
 *  its axes turned back and the shift to its place. */
export function rig(build) { const A = axesAtRest(build), { bones, index } = build; return bones.map(([name, parent, at]) => { const P = parent ? A[parent] : [1, 0, 0, 0, 1, 0, 0, 0, 1], o = parent ? bones[index[parent]][2] : [0, 0, 0]; return { name, short: shortName(name), parent, at, axes: A[name], t: mv(mt(P), sub(at, o)), q: quat(m3(mt(P), A[name])) }; }); }
/** Pose from the axes other bones have in the room (a clip made for another body with the same rule): { bone: 3x3 }. Missing bones follow their
 *  parent. shift: how far the hips have moved. Gives what view.draw() and Sway take. */
export function follow(build, world, shift = [0, 0, 0]) { const A = axesAtRest(build), { bones, index } = build, G = [], P = [], rest = bones.map(b => b[2]); bones.forEach(([n, p, at], i) => { const k = p ? index[p] : -1; G[i] = world[n] && !/^skirt/.test(n) ? m3(world[n], mt(A[n])) : k < 0 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : G[k]; P[i] = k < 0 ? add(at, shift) : add(P[k], mv(G[k], sub(at, rest[k]))); }); placeSkirt(build, G, P); return { G, P }; }
/** A pose for programs that keep bones in a tree: shift and turn of each bone against its parent, in the order of build.bones. */
export function locals(build, { G, P }) { const A = axesAtRest(build), W = build.bones.map(([n], i) => m3(G[i], A[n])); return build.bones.map(([n, p], i) => { const k = p ? build.index[p] : -1; return k < 0 ? { name: n, t: P[i], q: quat(W[i]) } : { name: n, t: mv(mt(W[k]), sub(P[i], P[k])), q: quat(m3(mt(W[k]), W[i])) }; }); }
