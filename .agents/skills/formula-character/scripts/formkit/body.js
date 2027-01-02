// The body as formulas: joints from a handful of measures, cross sections as tables, one distance function for everything that has to
// lie on it or stay out of it. Clothes ask the same function, so they follow every change of the body.
import { add, clamp, cross, curve, dot, lerp, len, mix, mul, smin, step, sub, unit, bump } from './math.js';

// station 0 = crotch, 1 = root of the neck: half width, front, back (share of the body height), power of the section
const TORSO = [[-.12, .050, .034, .042, 2.0], [0, .082, .046, .060, 2.1], [.08, .0955, .0520, .0665, 2.15], [.16, .0995, .0545, .0670, 2.2], [.28, .0935, .0545, .0575, 2.2], [.37, .0810, .0510, .0475, 2.15], [.46, .0725, .0465, .0420, 2.15],
  [.56, .0765, .0480, .0445, 2.15], [.66, .0790, .0510, .0490, 2.2], [.76, .0815, .0530, .0525, 2.25], [.84, .0790, .0480, .0510, 2.3], [.90, .0720, .0410, .0460, 2.25], [.95, .0530, .0330, .0395, 2.1], [1., .0300, .0245, .0300, 2.0], [1.08, .0222, .0222, .0255, 2.0], [1.3, .0210, .0222, .0240, 2.0]];
const ARM = [[0, .0235], [.10, .0228], [.25, .0198], [.42, .0178], [.53, .0164], [.62, .0172], [.75, .0154], [.92, .0118], [1., .0114]];
//            along, half width, front, back
const LEG = [[0, .0465, .0490, .0520], [.15, .0450, .0495, .0490], [.30, .0385, .0435, .0415], [.44, .0312, .0352, .0330], [.53, .0262, .0292, .0262], [.60, .0250, .0252, .0285], [.70, .0268, .0236, .0332], [.80, .0226, .0204, .0278], [.92, .0158, .0165, .0184], [1., .0150, .0165, .0184]];

export class Body {
  /** m: height, heads, build, shoulder, chest, waist, hip, thigh, calf, arm, bust (adults only), neck, neckW, legs, arms, hand, foot, lift (sole), lean */
  constructor(m) {
    this.m = m; const h = this.h = m.height, head = this.head = h / m.heads, g = 1 + .11 * m.build; this.lift = m.lift || 0;
    const y = this.y = {}; y.crown = h; y.chin = h - head; y.pit = y.chin - .040 * h * m.neck; y.crotch = h * .468 * m.legs; y.ankle = .047 * h;
    y.hip = y.crotch + .030 * h; y.knee = y.ankle + (y.crotch - y.ankle) * .545; const T = y.pit - y.crotch; this.T = T;
    const kid = this.kid = clamp((6.6 - m.heads) / 1.6, 0, 1);                                            // small figures: straighter trunk, rounder limbs
    const taper = (a, b) => lerp(a, b, kid * .7);
    this.torsoTab = curve(TORSO.map(([t, w, f, b, p]) => {
      const S = bump(t - .88, .19), H = bump(t - .12, .17), W = bump(t - .47, .15), C = bump(t - .72, .16);
      w *= (1 + (m.shoulder - 1) * .95 * S + (m.hip - 1) * H + (m.waist - 1) * W + (m.chest - 1) * .6 * C); w = taper(w, lerp(w, .079, .55 * (W + .5 * H)));
      const d = 1 + (m.hip - 1) * .7 * H + (m.waist - 1) * .8 * W + (m.chest - 1) * C; f = taper(f * d, f * d * (1 + .10 * W)); b = taper(b * d, lerp(b * d, .050, .6 * H));
      const k = t > .97 ? m.neckW * (1 + .05 * m.build) : g; return [t, w * h * k, f * h * k, b * h * k, p];
    }));
    this.armTab = curve(ARM.map(([t, r]) => [t, r * h * g * lerp(1, m.arm, t < .9 ? 1 : .6)]));
    this.legTab = curve(LEG.map(([t, w, f, b]) => { const k = h * g * (1 + (m.thigh - 1) * step(.60, .30, t) + (m.calf - 1) * bump(t - .74, .16)) * lerp(1, taper(1, t > .5 ? 1.04 : .96), 1); return [t, w * k, f * k, b * k]; }));
    const sw = this.sw = .0865 * h * m.shoulder * (1 + .05 * m.build), ys = y.pit - (.054 + .045 * (m.shoulder - 1) + .002 * m.build) * h;
    const A = (m.rest ?? 48) * Math.PI / 180, d = unit([Math.cos(A), -Math.sin(A), .01]), short = 1 - .16 * kid, L1 = .168 * h * m.arms * short, L2 = .142 * h * m.arms * short, sh = [sw, ys, -.006 * h], el = add(sh, d, L1), d2 = unit([Math.cos(A + .05), -Math.sin(A + .05), .09]), wr = add(el, d2, L2);
    const hipX = .0490 * h * (1 + .08 * kid) * (m.stance ?? 1) * (1 + (m.hip - 1) * .6) * (1 + .05 * m.build) * (1 + (m.thigh - 1) * .30), J = this.J = {
      hips: [0, y.crotch + .055 * h, 0], spine: [0, y.crotch + T * .30, 0], chest: [0, y.crotch + T * .58, 0], neck: [0, y.pit - .004 * h, -.010 * h], head: [0, y.chin + head * .10, -.006 * h], top: [0, h, 0],
      shoulder: [.018 * h, y.pit - .020 * h, 0], upperArm: sh, lowerArm: el, hand: wr, upperLeg: [hipX, y.hip, 0], lowerLeg: [hipX * .94, y.knee, .002 * h], foot: [hipX * .88, y.ankle, -.008 * h], toes: [hipX * .88 + .008 * h, .014 * h, .060 * h * m.foot] };
    J.toeEnd = add(J.toes, [.003 * h, 0, .030 * h * m.foot]); this.armLen = L1 + L2; this.legLen = J.upperLeg[1] - J.foot[1]; this.dArm = d2;
    this.hx = d2; this.bust = m.bust ? m.bust * .020 * h : 0; this.bustY = y.crotch + T * .745;
    this.handBones();
  }

  // ---- sections ----
  t(y) { return (y - this.y.crotch) / this.T; }
  /** Distance from the axis of the trunk to its surface, at angle a (0 front, +90 left) and height y. */
  trunkR(a, y) {
    const [w, f, b, p] = this.torsoTab(this.t(y)), s = Math.sin(a), c = Math.cos(a); let r = 1 / (Math.abs(s / w) ** p + Math.abs(c / (c > 0 ? f : b)) ** p) ** (1 / p);
    if (this.bust && c > 0) { // the chest under cloth: one broad form, steeper below than above, a little lower in the middle
      const dy = (y - this.bustY) / (.060 * this.h), x = Math.abs(r * s) / (.0475 * this.h), g = Math.exp(-((dy > 0 ? dy * .78 : dy * 1.18) ** 2) * 1.3); r += this.bust * g * Math.exp(-((Math.max(0, x - .55) / .62) ** 2)) * (.90 + .10 * step(.15, .8, x)) * c ** .5; }
    return r;
  }
  centreZ(y) { const t = this.t(y); return this.h * (.004 * bump(t - .1, .25) - .006 * step(.75, 1.05, t)); }
  trunk(p) {
    const y = p[1], yc = clamp(y, this.y.crotch - .015 * this.T, this.y.pit + .2 * this.T), x = p[0], z = p[2] - this.centreZ(yc), q = Math.hypot(x, z), d = q - this.trunkR(Math.atan2(x, z), yc), dy = Math.abs(y - yc);
    return dy > 0 ? Math.hypot(Math.max(d, 0), dy) + Math.min(d, 0) : d * .94;
  }
  /** Nearest place on a limb of two bones: [share of the length 0..1, foot of the perpendicular, offset]. */
  limb(p, a, b, c) {
    const on = (u, v) => { const d = sub(v, u), k = clamp(dot(sub(p, u), d) / dot(d, d), 0, 1); return [k, add(u, d, k)]; }, [k1, q1] = on(a, b), [k2, q2] = on(b, c), l1 = len(sub(b, a)), l2 = len(sub(c, b));
    return len(sub(p, q1)) < len(sub(p, q2)) ? [k1 * l1 / (l1 + l2), q1] : [(l1 + k2 * l2) / (l1 + l2), q2];
  }
  arm(p, side = 1, more = 0) { const q = [p[0] * side, p[1], p[2]], J = this.J, [t, c] = this.limb(q, J.upperArm, J.lowerArm, J.hand); return len(sub(q, c)) - this.armTab(t) - (typeof more === 'function' ? more(t) : more); }
  legR(a, t) { const [w, f, b] = this.legTab(t), s = Math.sin(a), c = Math.cos(a), d = c > 0 ? f : b; return 1 / Math.sqrt((s / w) ** 2 + (c / d) ** 2); }
  leg(p, side = 1, more = 0) { const q = [p[0] * side, p[1], p[2]], J = this.J, [t, c] = this.limb(q, J.upperLeg, J.lowerLeg, J.foot), d = sub(q, c), r = Math.hypot(d[0], d[2]), dy = d[1] < 0 ? Math.min(0, d[1] + .045 * this.h) : d[1]; return (Math.hypot(r, dy) - this.legR(Math.atan2(d[0], d[2]), t)) * .96 - more; }

  /** Distance to body and clothes of a given ease. Anything left out isn't part of it. */
  field({ trunk = 0, arm, leg, fillet = .045, legFillet = .035 } = {}) {
    return p => { let d = trunk === null ? 9 : this.trunk(p) - (typeof trunk === 'function' ? trunk(p[1]) : trunk), s = p[0] < 0 ? -1 : 1; if (arm !== undefined && p[1] > this.y.hip) d = smin(d, this.arm(p, s, arm), fillet * this.h / 1.6); if (leg !== undefined && p[1] < this.J.hips[1] + .05) { d = smin(d, this.leg(p, s, leg), legFillet * this.h / 1.6); if (Math.abs(p[0]) < .05) d = smin(d, this.leg(p, -s, leg), legFillet * this.h / 1.6); } return d; };
  }
  /** Way from o along d to the outermost surface of f, looking inwards from `far`. */
  cast(f, o, d, far, near = .004) { let r = far; for (let i = 0; i < 14; i++) { const v = f(add(o, d, r)); if (Math.abs(v) < 2e-4) break; r -= v * .92; if (r < near) return near; if (r > far) return far; } return r; }

  /** The same from the inside: the first place where f ends. */
  castOut(f, o, d, far) { let r = .002; for (let i = 0; i < 18; i++) { const v = f(add(o, d, r)); if (v > -2e-4) break; r += Math.max(3e-4, -v * .92); if (r > far) return far; } return r; }

  // ---- charts: places on trunk, arm and leg ----
  /** Rows down the trunk at equal steps of surface, from the root of the neck (0) to the crotch (1): height y. */
  down(s) {
    if (!this._down) { const P = []; let L = 0, last; for (let i = 0; i <= 90; i++) { const y = lerp(this.y.pit + .012 * this.h, this.y.crotch, i / 90), r = this.trunkR(Math.PI / 2 * .8, y); if (last) L += Math.hypot(r - last[0], y - last[1]); last = [r, y]; P.push([L, y]); } this._len = L; this._down = curve(P.filter((_, i) => i % 2 === 0)); }
    return this._down(s * this._len);
  }
  onTrunk(f, a, y, far = .30) { const o = [0, y, this.centreZ(y)], d = [Math.sin(a), 0, Math.cos(a)]; return add(o, d, this.cast(f, o, d, far)); }
  armFrame(t, side = 1) { const J = this.J, l1 = len(sub(J.lowerArm, J.upperArm)), L = this.armLen, s = t * L, c = s < l1 ? add(J.upperArm, unit(sub(J.lowerArm, J.upperArm)), s) : add(J.lowerArm, this.dArm, s - l1), k = step(l1 - .05, l1 + .05, s), T = unit(mix(unit(sub(J.lowerArm, J.upperArm)), this.dArm, k)), U = unit(cross(T, [0, 0, 1])), V = cross(U, T); return { c: [c[0] * side, c[1], c[2]], T: [T[0] * side, T[1], T[2]], up: [-U[0] * side, -U[1], -U[2]], front: [-V[0] * side, -V[1], -V[2]] }; }
  /** a: 0 on top of the arm (outside), 90 to the front. */
  onArm(f, a, t, side = 1, far) { const F = this.armFrame(t, side), d = add(mul(F.up, Math.cos(a)), F.front, Math.sin(a) * (F.front[2] > 0 ? 1 : -1)); return add(F.c, d, this.castOut(f, F.c, d, far ?? (this.armTab(clamp(t, 0, 1)) * 1.45 + .014))); }
  legC(t, side = 1) { const J = this.J, a = J.upperLeg[1] - J.lowerLeg[1], s = t * this.legLen, p = s < a ? mix(J.upperLeg, J.lowerLeg, s / a) : mix(J.lowerLeg, J.foot, (s - a) / (this.legLen - a)); return [p[0] * side, p[1], p[2]]; }
  /** a: 0 front, 90 towards the outside. */
  onLeg(f, a, t, side = 1, far = .22) { const o = this.legC(t, side), d = [Math.sin(a) * side, 0, Math.cos(a)], g = Math.sin(a) < 0 ? (o[0] * side - .0015) / -Math.sin(a) : far; return add(o, d, this.cast(f, o, d, Math.min(far, g))); }

  /** Angle of a column of a leg ring, u from 0 to 1. Where the legs touch, one column on each side lies exactly where the surface meets the
   *  middle plane, and a few lie between them, so the crease stays clean. */
  legA(f, t, side, u) {
    const K = this._ring; if (!K || K.f !== f || K.t !== t || K.s !== side) { const o = this.legC(t, side), x = Math.abs(o[0]) - .0015, at = d => this.cast(f, [.0015 * side, o[1], o[2]], [0, 0, d], .2, 0), hit = t < .5 && f([.0015 * side, o[1], o[2]]) < 0, e = .35, a = hit ? Math.min(-Math.PI / 2 + Math.atan2(at(1), x), 0) : -9, b = hit ? Math.atan2(at(-1), x) : 0; this._ring = { f, t, s: side, a: Math.max(-Math.PI / 2 + e, a), b: 1.5 * Math.PI - Math.max(e, b) }; }
    const { a, b } = this._ring, m = .84; return u < m ? lerp(a, b, u / m) : lerp(b, a + 2 * Math.PI, (u - m) / (1 - m));
  }

  // ---- weights: two bones share each joint ----
  trunkW(p) { const J = this.J, b = .035 * this.h / 1.6, y = p[1], s = step(J.spine[1] - b, J.spine[1] + b, y), c = step(J.chest[1] - b, J.chest[1] + b, y), n = step(this.y.pit - .012 * this.h, this.y.pit + .012 * this.h, y) * step(.055, .035, Math.hypot(p[0], p[2]) / this.h * 1.6 * 1.); return [['hips', 1 - s], ['spine', s * (1 - c)], ['chest', c * (1 - n)], ['neck', n]]; }
  armW(p, side) { const q = [Math.abs(p[0]), p[1], p[2]], J = this.J, [t] = this.limb(q, J.upperArm, J.lowerArm, J.hand), s = (side < 0 || p[0] < 0) ? 'right' : 'left', k = step(.53 - .07, .53 + .07, t), w = step(.965, 1.02, t + .02); return [[s + 'UpperArm', 1 - k], [s + 'LowerArm', k * (1 - w)], [s + 'Hand', w]]; }
  legW(p, side) { const s = side < 0 ? 'right' : 'left', J = this.J, b = .030 * this.h / 1.6, k = step(J.lowerLeg[1] + b, J.lowerLeg[1] - b, p[1]), f = step(J.foot[1] + .018, J.foot[1] - .010, p[1]); return [[s + 'UpperLeg', 1 - k], [s + 'LowerLeg', k * (1 - f)], [s + 'Foot', f]]; }
  /** Cloth over trunk, shoulders and hips: who moves it, by distance to arm and trunk. */
  skinW(p) {
    const s = p[0] < 0 ? -1 : 1, side = s < 0 ? 'right' : 'left', J = this.J, out = []; const T = this.trunkW(p);
    let a = 0; if (p[1] > this.y.hip) { const q = sub([p[0] * s, p[1], p[2]], J.upperArm), d = unit(sub(J.lowerArm, J.upperArm)); a = step(-.022, .050, dot(q, d) * 1.6 / this.h) * step(.16, .05, len(add(q, d, -Math.max(0, dot(q, d))))); 
      // a side of the chest next to a hanging arm is still chest: below the armhole the nearer of the two decides
      const r = 1.6 / this.h, own = step(.02, -.07, (this.arm(p, s) - this.trunk(p)) * r), up = step(-.20, -.01, (p[1] - J.upperArm[1]) * r); a *= lerp(own, 1, up);
    }
    let l = 0; if (p[1] < J.hips[1]) l = step(J.hips[1] - .005 * this.h, this.y.crotch - .012 * this.h, p[1]) * step(.0, .020, Math.abs(p[0]));
    for (const [b, w] of T) out.push([b, w * (1 - a) * (1 - l)]); if (a > 0) for (const [b, w] of this.armW(p, s)) out.push([b, w * a]); if (l > 0) for (const [b, w] of this.legW(p, s)) out.push([b, w * l]);
    return out.filter(w => w[1] > .002);
  }

  /** An arm or a sleeve: at the shoulder it goes with what lies around it, and little by little with the arm alone. */
  sleeveW(p, side) {
    const J = this.J, d = unit(sub(J.lowerArm, J.upperArm)), k = step(.02, .10, dot(sub([p[0] * side, p[1], p[2]], J.upperArm), d) * 1.6 / this.h); if (k === 1) return this.armW(p, side); const o = this.skinW(p); if (k === 0) return o;
    const m = new Map(o.map(([b, w]) => [b, w * (1 - k)])); for (const [b, w] of this.armW(p, side)) m.set(b, (m.get(b) || 0) + w * k); return [...m].filter(w => w[1] > .002);
  }

  /** How much of the forearm goes with the twist bone: nothing at the elbow, all of it at the wrist. */
  twistAt(p) { const a = this.J.lowerArm, d = sub(this.J.hand, a), q = [Math.abs(p[0]), p[1], p[2]]; return step(.12, .95, dot(sub(q, a), d) / dot(d, d)); }

  // ---- hand ----
  handBones() {
    const h = this.h, k = this.hk = .105 * h * this.m.hand / .172, f = this.dArm, side = unit(sub([0, 0, 1], mul(f, f[2]))), n = cross(side, f), W = this.J.hand; if (n[1] > 0) { n[0] *= -1; n[1] *= -1; n[2] *= -1; }
    const at = this.handAt = (a, b, c) => add(add(add(W, f, a * k), side, b * k), n, c * k); this.hf = { f, side, n };
    const F = this.fingers = {}; const names = ['Index', 'Middle', 'Ring', 'Little'], L = [.071, .078, .072, .057], B = [.0265, .0095, -.0080, -.0245], fan = [.10, .02, -.06, -.16], curl = [.14, .19, .24, .30], root = [.084, .087, .084, .077];
    names.forEach((nm, i) => { const d = q => unit(add(add(f, side, fan[i]), n, curl[i] * q)), p0 = at(root[i], B[i], -.001), l = L[i] * k, p1 = add(p0, d(.8), l * .46), p2 = add(p1, d(2.0), l * .30), p3 = add(p2, d(3.0), l * .24); F[nm] = [p0, p1, p2, p3]; });
    F.Thumb = [at(.022, .020, .006), at(.052, .043, .016), at(.079, .052, .022), at(.100, .056, .026)];
  }
}
/** Bones of the whole body: [name, parent, place]. Right side is mirrored. */
export function skeleton(B) {
  const J = B.J, o = [['hips', null, J.hips], ['spine', 'hips', J.spine], ['chest', 'spine', J.chest], ['neck', 'chest', J.neck], ['head', 'neck', J.head]];
  for (const [s, m] of [['left', 1], ['right', -1]]) {
    const M = p => [p[0] * m, p[1], p[2]]; o.push([s + 'Shoulder', 'chest', M(J.shoulder)], [s + 'UpperArm', s + 'Shoulder', M(J.upperArm)], [s + 'LowerArm', s + 'UpperArm', M(J.lowerArm)], [s + 'ForearmTwist', s + 'LowerArm', M(mix(J.lowerArm, J.hand, .5))], [s + 'Hand', s + 'LowerArm', M(J.hand)]);
    for (const [n, P] of Object.entries(B.fingers)) (n === 'Thumb' ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal']).forEach((q, i, a) => o.push([s + n + q, i ? s + n + a[i - 1] : s + 'Hand', M(P[i])]));
    o.push([s + 'UpperLeg', 'hips', M(J.upperLeg)], [s + 'LowerLeg', s + 'UpperLeg', M(J.lowerLeg)], [s + 'Foot', s + 'LowerLeg', M(J.foot)], [s + 'Toes', s + 'Foot', M(J.toes)]);
  }
  return o;
}
