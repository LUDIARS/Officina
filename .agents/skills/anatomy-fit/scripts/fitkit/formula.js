// Landmarks of a character that is held as values (skill formula-character): the head is built without hair and clothes, its surface is measured, and the
// drawn eyes, brows and mouth are laid on that surface.
import { Body } from '../../../formula-character/scripts/formkit/body.js';
import { Head, FACE } from '../../../formula-character/scripts/formkit/head.js';
import { FineHead } from '../../../formula-character/scripts/formkit/finehead.js';
import { Builder, faceOf, placesOf } from '../../../formula-character/scripts/formkit/build.js';
import { SIZE, browPts, eyeGeo, eyeOf, irisAt, mouthGeo, mouthOf } from '../../../formula-character/scripts/formkit/face2d.js';
import { clean } from '../../../formula-character/scripts/formkit/params.js';
import { Skin } from './skin.js';
import { around, middle, wing } from './marks.js';

const mm = (piece) => { const q = piece.P ? { pos: piece.P, idx: piece.I } : piece; return { pos: Float64Array.from(q.pos, (v) => v * 1000), idx: q.idx }; };
/** Head of a model without the rest. The body is taken from a full build once, because only it knows every measure that has a say in it. */
export function bareHead(m) { const sc = m.sculpt || {}, b = new Plain(), B = b.body(m); return new (sc.fine ? FineHead : Head)(B, { ...m.face, ...m.nose }, sc, placesOf(m)); }
class Plain extends Builder { body(m) { this.part = (name, key, make) => { if (name === 'body') throw make(); return make(); }; try { this.made = []; this.build(m); } catch (q) { if (q instanceof Body) return q; throw q; } throw new Error('no body'); } }

// The last few heads: moving an eye or the mouth leaves the skin as it is, and the skin is what takes time.
const HEADS = new Map();
function headOf(m) { const key = JSON.stringify([m.figure, m.body, m.face, m.nose, m.sculpt?.fine?.head, m.sculpt?.head, m.sculpt?.jaw, placesOf(m)]); let q = HEADS.get(key); if (!q) { const H = bareHead(m); q = { H, piece: mm(H.piece()), ears: mm(H.ears()) }; HEADS.set(key, q); if (HEADS.size > 6) HEADS.delete(HEADS.keys().next().value); } return q; }

/** raw: the file as read. Returns { marks, more, unsure, skin, head, model, eyes: for the relations }. Lengths in mm. */
export function fromFormula(raw) {
  const m = clean(raw), K = headOf(m), H = K.H, U = FACE.side / SIZE * H.H * 1000, f = faceOf(m), eyeY = H.eyeY * 1000, chin = (H.eyeY + H.chinY * H.H) * 1000; const headPiece = { pos: K.piece.pos, idx: Array.from(K.piece.idx) }, low = chin - 12; const keep = []; for (let t = 0; t < headPiece.idx.length; t += 3) { const q = headPiece.idx.slice(t, t + 3); if (q.some((i) => headPiece.pos[i * 3 + 1] > low)) keep.push(...q); }
  const part = compact(headPiece.pos, keep), skin = K.skin ||= new Skin([part]), at = (x, y, side = 1) => { const X = x * U * side, Y = eyeY - y * U, z = skin.front(X, Y); return z === null ? null : [X, Y, z]; }, G = [1, -1].map((s) => { const p = eyeOf(f, s); return { p, g: eyeGeo(p), s }; }), mo = mouthGeo(mouthOf(f)), stoY = mo.up[24][1];
  const pupil = irisAt(G[0].p, G[0].g, 1), { marks, unsure } = middle(skin, { eye: eyeY - pupil[1] * U, chin, mouth: eyeY - stoY * U }), ears = K.ears, E = { sa: null, sba: null, pra: null, pa: null }, S = (skin.hi[1] - eyeY) / 115; for (let i = 0; i < ears.pos.length; i += 3) { const q = [ears.pos[i], ears.pos[i + 1], ears.pos[i + 2]]; if (q[0] <= 0) continue; if (!E.sa || q[1] > E.sa[1]) E.sa = q; if (!E.sba || q[1] < E.sba[1]) E.sba = q; if (!E.pra || q[2] > E.pra[2]) E.pra = q; if (!E.pa || q[2] < E.pa[2]) E.pa = q; }
  if (marks.sto && !['ls', 'li'].every((k) => marks[k] && marks[k][2] - marks.sto[2] > 1.5)) { delete marks.ls; delete marks.li; unsure.push('ls', 'li'); } // a drawn mouth on a smooth skin has no edge of red to measure
  Object.assign(marks, around(skin, { eye: eyeY, M: marks, ear: E.pra[2] - 6 }), E); if (marks.prn && marks.sn) { const a = wing(skin, marks.prn, marks.sn, S); if (a) marks.al = a; }
  for (const { p, g, s } of G) { const e = s > 0 ? '' : '_r', q = irisAt(p, g, s), X = q[0], near = (L) => { let b = L[0]; for (const v of L) if (Math.abs(v[0] - X) < Math.abs(b[0] - X)) b = v; return b; }, set = (k, v) => { const r = at(v[0], v[1], s); if (r) marks[k + e] = r; }; set('en', g.I); set('ex', g.O); set('ps', near(g.U)); set('pi', near(g.D)); set('pu', q); set('brow', browPts(p)[1]); }
  const C = at(mo.B[0], mo.B[1]), D = at(mo.A[0], mo.A[1]); if (C && D) { marks.ch = C; marks.ch_r = D; }
  if (marks.n && marks.prn) { const y = (marks.n[1] + marks.prn[1]) / 2; marks.bridge = [0, y, skin.front(0, y)]; } if (marks.sn && marks.prn) { const P = skin.profile().filter(([y]) => y < marks.prn[1] && y > marks.sn[1]), q = P[Math.floor(P.length * .7)]; if (q) marks.cm = [0, q[0], q[1]]; } // columella: between tip and base
  const b = H.B, h = b.h * 1000, J = b.J, far = (p, q) => Math.hypot(...p.map((v, i) => v - q[i])) * 1000, more = { iris: 2 * G[0].p.ir * U, stature: h, crotchH: b.y.crotch * 1000, kneeH: b.y.knee * 1000, armUp: far(J.upperArm, J.lowerArm), armLow: far(J.lowerArm, J.hand) };
  return { marks, more, unsure, skin, head: H, model: m, unit: U, eyeY, eyes: G.map(({ p, g, s }) => ({ side: s, p, I: g.I, O: g.O, U: g.U, D: g.D, iris: [...irisAt(p, g, s), p.ir, g.ry] })), mouth: mo, ears, place: at, young: m.figure !== 'adult' };
}
const compact = (pos, idx) => { const to = new Map(), P = [], I = []; for (const i of idx) { if (!to.has(i)) { to.set(i, P.length / 3); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); } I.push(to.get(i)); } return { pos: P, idx: I }; };
