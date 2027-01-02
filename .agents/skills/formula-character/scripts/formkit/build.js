// Values -> pieces. Only what depends on a changed value is made again.
import { Body, skeleton } from './body.js';
import { Head, FACE, GLASS0, GLASSES } from './head.js';
import { FineHead, HEAD0 } from './finehead.js';
import { arms, hands, legs } from './arms.js';
import { Hair } from './hair.js';
import { Wear } from './wear.js';
import { flowers, ownPart } from './own.js';
import { Made } from './mesh.js';
import { eyeOf, LINE, SIZE } from './face2d.js';
import { hairOf, item, locksOf, looksAdult, start } from './params.js';

const now = () => globalThis.performance ? performance.now() : Date.now();
/** What the body needs: every value a young figure doesn't have is the middle one. */
function measures(m) { const b = m.body, d = { chest: 1, waist: 1, hip: 1, thigh: 1, calf: 1, arm: 1, legs: 1, arms: 1, ...b }; if (!looksAdult(m)) delete d.bust; if (m.figure !== 'adult') { const k = b.build; Object.assign(d, { thigh: 1 + .06 * k, arm: 1 + .05 * k }); } for (const k of ['arms', 'legs']) d[k] *= m.frame?.[k] ?? 1; d.stance = m.frame?.stance ?? 1; d.neck *= m.frame?.neck ?? 1; d.rest = m.pose.rest; d.lift = m.wear.shoes === 'none' ? 0 : m.wear.sole / 100; return d; }

export class Builder {
  /** makers.glasses(frame, face, Made) -> pieces: another program that makes the glasses a model names in glasses.frame (references/build.md). */
  constructor(makers = {}) { this.keep = {}; this.makers = makers; }
  part(name, key, make) { const k = JSON.stringify(key), c = this.keep[name]; if (c && c.k === k) return c.v; const t = now(), v = make(); this.keep[name] = { k, v }; this.made.push([name, now() - t]); return v; }
  /** Returns { pieces: [...], bones: [[name, parent, place]], ends, face, height, lift, ms, made }. */
  build(m) {
    this.made = []; const t0 = now(), hw = hairOf(m), set = locksOf(m), M = measures(m), f = m.face, n = m.nose, w = m.wear, eyeKey = [m.eye.type, m.eye.eyeSize, m.eye.gap, m.eye.ey, m.eye.by, m.eye.up];
    const B = this.part('body', M, () => new Body(M)), sc = m.sculpt || {}, fk = [M, { ...f, skin: 0, blush: 0, blushX: 0, blushY: 0, earY: 0, earZ: 0 }, { ...n, noseLine: 0, noseX: 0 }, sc.jaw, sc.head, ...(sc.fine ? [sc.fine.head] : [])], at = placesOf(m), H = this.part('head', [fk, at], () => new (sc.fine ? FineHead : Head)(B, { ...f, ...n }, sc, at)), eye = eyeOf(faceOf(m), 1), U = FACE.side / SIZE, spot = { x: eye.gap * U, y: -eye.ey * U };
    const wk = [fk, w, hw.volume, ...(sc.fine?.wear ? [sc.fine.wear] : [])], W = this.part('wear', wk, () => { const o = new Wear(B, H, w, spot, sc.fine?.wear); o.pieces = o.build(); return o; });
    const skin = this.part('skin', [wk, at, hides(m)], () => { const o = [H.piece(w.top === 'none' || ['dress', 'tee'].includes(w.top) ? .34 : .20), ...(hides(m) ? [] : [H.ears()]), hands(B, sc.fine?.wear?.gloves, !!sc.fine)]; if (W.skinArm < .95) o.push(arms(B, W.skinArm)); if (W.skinLeg[1] - W.skinLeg[0] > .04) { const L = legs(B, ...W.skinLeg, w.shoes !== 'none'); o.push(W.slim ? W.slim(L) : L); } return o; });
    const hv = { ...hw, root: 0, tip: 0, mixAt: 0, mixSoft: 0, inner: 0, streaks: 0, ring: 0 }, hair = this.part('hair', [wk, hv, eyeKey, set, hv.style === 'traced' && traceOf(sc)], () => { const h = new Hair(H, W.field(), hw, (eye.ey * -1 + 250 - eye.by) * U, traceOf(sc), set); h.pieces = h.build(); return h; });
    const hat = this.part('hat', [this.keep.hair.k, m.items], () => { const o = Object.create(W); o.out = []; o.w = { ...w, hat: m.items.hat, hatSize: m.items.hatSize }; if (m.items.hat !== 'none') o.hat(hair.stand(.020 + .060 * hw.volume)); return o.out.filter(p => p.count); });
    const g = m.glasses, glass = this.part('glass', [fk, at, g, eyeKey], () => { const o = g.frame && this.makers.glasses?.(g.frame, H.fitting(spot), Made); if (o) return o; return g.type === 'none' ? [] : H.glasses({ ...GLASS0, ...GLASSES.find(q => q.id === g.type).p, ...g }, spot); });
    const fl = this.part('flower', [this.keep.hair.k, m.flower], () => flowers(m.flower, hair)), own = (m.parts || []).map(p => this.part('own_' + p.id, [wk, at, this.keep.hair.k, this.keep.hat.k, p.on, p.values, p.at, p.shapes, p.slots && Object.keys(p.slots)], () => ownPart(p, { body: B, head: H, wear: [...W.pieces, ...hat], shell: (a, y) => W.under(a, y, 0), weight: q => W.weight(q), hair: [...hair.pieces, ...fl], bones: skeleton(B) })));
    const S = skeleton(B), bones = [...S, ...hair.bones.map(([a, b, c]) => [a, b, c]), ...(W.skirt?.bones || [])], index = Object.fromEntries(bones.map((b, i) => [b[0], i])), ik = Object.keys(index).join();
    const twist = p => B.twistAt(p), fin = (set, key) => this.part('fin_' + key, [this.keep[key]?.k, ik], () => set.map(p => p.finish(index, p.opt.hair ? softHair(H, sc.fine?.hair ? .82 : .55) : p.opt.face ? softFace(p) : null, twist))), pieces = [...fin(skin, 'skin'), ...fin(W.pieces, 'wear'), ...fin(hat, 'hat'), ...fin(hair.pieces, 'hair'), ...fin(glass, 'glass'), ...fin(fl, 'flower'), ...own.flatMap((o, i) => fin(o, 'own_' + m.parts[i].id))];
    return { pieces, bones, index, ends: { ...hair.bones.end, ...W.skirt?.end }, skirt: W.skirt || null, body: B, head: H, face: { x: 0, y: H.eyeY, side: FACE.side * H.H, line: 1 - LINE / SIZE }, height: B.h, lift: B.lift, locks: hair.list, ms: now() - t0, made: this.made, tris: pieces.reduce((s, p) => s + p.idx.length / 3, 0), verts: pieces.reduce((s, p) => s + p.pos.length / 3, 0), stripe: { hem: W.skirtHem } };
  }
}
/** Hair a file holds itself: measured locks, or a description of layers. */
const traceOf = sc => sc.fine?.hair ? { fine: sc.fine.hair } : sc.hair;
/** Hair is lit as a whole: normals lean towards the form of the head. */
const softHair = (H, k) => { const c = H.world([0, .10, -.02]); return (p, n) => { const d = [p[0] - c[0], Math.max(0, p[1] - c[1]) * .9, p[2] - c[2]], l = Math.hypot(...d) || 1; return [n[0] * (1 - k) + d[0] / l * k, n[1] * (1 - k) + d[1] / l * k, n[2] * (1 - k) + d[2] / l * k]; }; };
/** The face is lit as if it were flatter than it is, so that the shade begins at the edge of the jaw and not on the cheek. */
const softFace = P => (p, n, k) => P.A[k * 4] < .5 || n[2] < 0 ? n : (f => [n[0] * (1 - .5 * f), Math.max(n[1], -.02 - .3 * (1 - f)), n[2] + .45 * f])(Math.min(1, n[2] * 4 + .2));
/** How far the parts of the face were moved, in shares of the head height: each with the place it lay at (x, y) and the way (dx, dy, dz; + is out
 *  or to her left, up, forward). null while everything is at its place. Kinds of eyes and mouths have a place of their own, so changing the
 *  kind moves no skin. sculpt.at says where the parts of a traced head lay when it was traced, measured from there. */
export function placesOf(m) {
  const U = FACE.side / SIZE, s = m.sculpt?.at || {}, v = x => Math.round(x * U * 1e7) / 1e7 + 0, d = (g, k) => (m[g][k] ?? start(m, g, item(g, k))) - start(m, g, item(g, k)) - (s[k] || 0), at = (g, k) => start(m, g, item(g, k)) + (s[k] || 0);
  const long = !!m.sculpt?.head, o = { eye: { x: v(at('eye', 'gap')), y: v(-at('eye', 'ey')), dx: v(d('eye', 'gap')), dy: v(-d('eye', 'ey')), dz: v(m.eye.ez) }, nose: { y: long ? -.130 : m.sculpt?.fine ? -.110 * m.nose.noseL : .035 - .165 * m.nose.noseL, dx: v(m.nose.noseX), dy: long ? Math.round(-.165 * (m.nose.noseL - 1) * 1e7) / 1e7 + 0 : 0 }, mouth: { x: v(at('mouth', 'mx')), y: v(-at('mouth', 'my')), dx: v(d('mouth', 'mx')), dy: v(-d('mouth', 'my')), dz: v(m.mouth.mz) }, ear: { dy: v(-m.face.earY), dz: v(m.face.earZ) } };
  return Object.values(o).some(q => q.dx || q.dy || q.dz) ? o : null;
}
/** Values of the drawn face in the form face2d wants. */
export function faceOf(m) { const e = { ...m.eye }, q = { ...m.mouth }; for (const k of ['type', 'eyeSize', 'iris', 'lash', 'brow', 'ez']) delete e[k]; for (const k of ['type', 'line', 'inn', 'tongue', 'mz']) delete q[k]; return { eye: m.eye.type, eyeSize: m.eye.eyeSize, eyes: e, left: m.left || {}, right: m.right || {}, mouth: m.mouth.type, mouths: q, noseY: (m.sculpt?.fine ? -(m.sculpt.fine.head?.noseY ?? HEAD0.noseY) + .006 : .165) * m.nose.noseL / FACE.side * SIZE, noseW: m.nose.noseW, noseX: m.nose.noseX, blushX: m.face.blushX, blushY: m.face.blushY }; }
/** Hair that lies over the ears: then they aren't made, so they can't come through. */
const hides = m => { if (m.sculpt?.fine?.hair && m.hair.style === 'traced') return !!m.sculpt.fine.hair.ears; const h = hairOf(m), s = locksOf(m), a = k => ({ ...s.all, ...s.area[k] }), plain = ['rear', 'left', 'right'].every(k => { const o = a(k); return (o.fit ?? .5) >= .5 && (o.wide ?? 1) >= 1 && !(o.gap > 0) && (o.len ?? 1) >= 1 && !(o.many < 1); }); return ['down', 'half'].includes(h.style) && m.face.earPoint < .25 && h.length > .2 && plain; };
const mixHex = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - k) + parseInt(b.substr(i, 2), 16) * k).toString(16).padStart(2, '0')).join('');
export function colorsOf(m) { return { iris: m.eye.iris, lash: m.eye.lash, brow: m.eye.brow || mixHex(mixHex(m.hair.root, m.hair.tip, .3), '#4a3434', .25), line: m.mouth.line, inn: m.mouth.inn, tongue: m.mouth.tongue, blush: m.face.blush, nose: m.nose.noseLine, skinLine: mixHex(m.face.skin, '#8a3a34', .55) }; }
