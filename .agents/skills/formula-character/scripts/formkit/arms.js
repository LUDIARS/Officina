// Arms, hands and legs as skin.
import { Piece } from './mesh.js';
import { add, clamp, curve, dot, len, lerp, mix, mul, smin, step, sub, unit, cross } from './math.js';

/** Bare arms from t0 to the wrist, both sides. */
export function arms(B, t0) {
  const P = new Piece('arms', 'skin', { line: 1 }), f = B.field({ trunk: 0, arm: 0 }), rows = Math.max(4, Math.round(22 * (1 - t0))), n = 18;
  for (const s of [1, -1]) P.grid(rows, n, (i, j) => B.onArm(f, j / n * 2 * Math.PI, lerp(t0 < .02 ? -.115 : t0, .985, i / (rows - 1)), s), { fanStart: t0 < .02 ? B.armFrame(-.115, s).c : null, closed: true, flip: s < 0, bones: q => dot(sub([q[0] * s, q[1], q[2]], B.J.upperArm), unit(sub(B.J.lowerArm, B.J.upperArm))) < .09 * B.h / 1.6 ? B.skinW(q) : B.armW(q, s), aux: i => [3, 0, 1, 0] });
  return P;
}
/** Both hands: a palm and five fingers that share one surface. round: the fingers end in half a ball (sculpt.fine), else in a cone. */
export function hands(B, slot = 'skin', round = false) {
  const P = new Piece('hands', slot, { line: 1 }), { f, side, n } = B.hf, k = B.hk, at = B.handAt, F = B.fingers, W = B.J.hand, r = B.armTab(1);
  // palm: along, centre to the thumb side, half width, thickness
  const T = curve([[-.10, 0, r / k * 1.02, r / k * 1.02], [0, .001, r / k * 1.03, r / k * .98], [.02, .003, .0270, .0158], [.05, .002, .0335, .0140], [.075, 0, .0355, .0120], [.092, 0, .0335, .0098]]);
  const loc = q => { const d = sub(q, W); return [dot(d, f) / k, dot(d, side) / k, dot(d, n) / k]; };
  const palm = q => { const [a, b, c] = loc(q), t = clamp(a, -.1, .092), [cb, w, h] = T(t), m = Math.hypot((b - cb) / w, c / h), d = (m - 1) * Math.min(w, h) * (m > .01 ? Math.hypot(b - cb, c) / m / Math.min(w, h) : 1), o = Math.abs(a - t); return (o > 0 ? Math.hypot(Math.max(d, 0), o) + Math.min(d, 0) : d) * k; };
  const R = { Index: .0083, Middle: .0086, Ring: .0083, Little: .0073, Thumb: .0098 };
  const finger = (q, nm) => { const J = F[nm]; let best = 9; for (let i = 0; i < 3; i++) { const d = sub(J[i + 1], J[i]), u = clamp(dot(sub(q, J[i]), d) / dot(d, d), 0, 1), rr = R[nm] * k * lerp([1.04, .99, .93][i], [.97, .90, .74][i], u); best = Math.min(best, len(sub(q, add(J[i], d, u))) - rr); } return best; };
  const field = (q, own) => { let d = own ? smin(palm(q), finger(q, own), .010 * k) : palm(q); if (!own) { d = smin(d, finger(q, 'Thumb'), .018 * k); for (const nm of ['Index', 'Middle', 'Ring', 'Little']) d = smin(d, finger(q, nm), .007 * k); } return d; };
  const mir = (q, s) => [q[0] * s, q[1], q[2]];
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'left' : 'right', rows = [-.10, -.06, -.02, 0, .012, .026, .040, .054, .068, .080, .090, .0965], m = 22, far = a => .060;
    P.grid(rows.length, m, (i, j) => { const a = j / m * 2 * Math.PI, o = at(rows[i], T(clamp(rows[i], -.1, .092))[0], 0), d = unit(add(mul(side, Math.cos(a)), n, Math.sin(a) * .9)), lim = rows[i] > .012 ? T(rows[i])[1] * k * 1.25 : .03; return mir(add(o, d, B.cast(q => field(q), o, d, lim)), s); },
      { closed: true, flip: s < 0, fanEnd: mir(at(.0985, 0, 0), s), bones: q => { const t = loc(mir(q, s))[0], w = step(-.085, .012, t); return [[nm + 'LowerArm', 1 - w], [nm + 'Hand', w]]; }, aux: i => [3, 0, 1, 0] });
    for (const g of Object.keys(F)) {
      const J = F[g], L = [0]; for (let i = 0; i < 3; i++) L.push(L[i] + len(sub(J[i + 1], J[i]))); const c = curve(J.map((q, i) => [L[i] / L[3], ...q])), ts = g === 'Thumb' ? [0, .12, .25, .36, .46, .55, .64, .72, .80, .88, .94, .985] : [0, .10, .22, .34, .42, .47, .52, .62, .72, .77, .82, .91, .97, 1.0], bn = (g === 'Thumb' ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal']).map(q => nm + g + q), e = 10, flat = ts.length, tip = round ? [.5, .84, 1.02, 1.14].map(a => [R[g] * k * .74 * 1.06 * Math.sin(a * 1.25), R[g] * k * .74 * Math.cos(a * 1.25)]) : [], Te = unit(sub(J[3], J[2]));
      if (round) { ts.splice(-2, 2, .95, 1); ts.length = Math.min(ts.length, flat); } const body = ts.length;
      P.grid(body + tip.length, e, (i, j) => { if (i >= body) { const [u, r] = tip[i - body], U = unit(cross(Te, n)), V = cross(U, Te), a = j / e * 2 * Math.PI; return mir(add(add(add(J[3], Te, u), U, r * Math.cos(a)), V, r * Math.sin(a)), s); } const o = c(ts[i]), T_ = unit(sub(c(Math.min(1, ts[i] + .04)), c(Math.max(0, ts[i] - .04)))), U = unit(cross(T_, n)), V = cross(U, T_), a = j / e * 2 * Math.PI, d = add(mul(U, Math.cos(a)), V, Math.sin(a)); return mir(add(o, d, B.cast(q => field(q, g), o, d, R[g] * k * 1.9) - (round && !i ? .006 * k : 0)), s); },
        { closed: true, flip: s > 0, fanEnd: mir(add(J[3], unit(sub(J[3], J[2])), R[g] * k * (round ? .785 : .72)), s), aux: i => [3, step(.55, 1, ts[i] ?? 1), 1, 0],
          bones: q => { const p = mir(q, s), d = unit(sub(J[3], J[0])), u = dot(sub(p, J[0]), d) / dot(sub(J[3], J[0]), d), w0 = step(-.10, .10, u), w1 = step(L[1] / L[3] - .07, L[1] / L[3] + .07, u), w2 = step(L[2] / L[3] - .07, L[2] / L[3] + .07, u); return [[nm + 'Hand', 1 - w0], [bn[0], w0 * (1 - w1)], [bn[1], w0 * w1 * (1 - w2)], [bn[2], w0 * w1 * w2]]; } });
    }
  }
  return P;
}
/** Bare legs between two stations (0 hip, 1 ankle). */
export function legs(B, t0, t1, shod) {
  const P = new Piece('legs', 'skin', { line: 1 }), f = B.field({ trunk: 0, leg: 0 }), rows = Math.max(3, Math.round(30 * (t1 - t0))), n = 24;
  for (const s of [1, -1]) P.grid(rows, n, (i, j) => { const t = lerp(t0, t1, i / (rows - 1)), a = B.legA(f, t, s, j / n), q = B.onLeg(f, a, t, s); if (shod && t > 1) { const o = B.legC(t, s), k = 1 - .45 * step(1, 1.05, t); q[0] = o[0] + (q[0] - o[0]) * k; q[2] = o[2] + (q[2] - o[2]) * k; } q[2] += .0028 * B.h / 1.6 * Math.exp(-(((t - .525) / .035) ** 2)) * Math.max(0, Math.cos(a)) ** 3; return q; }, { closed: true, flip: s > 0, bones: q => t0 < .2 && q[1] > B.y.crotch ? B.skinW(q) : B.legW(q, s), aux: (i, j) => [4, Math.exp(-(((lerp(t0, t1, i / (rows - 1)) - .525) / .05) ** 2)) * Math.max(0, Math.cos(j / n * 2 * Math.PI)), 1, 0] });
  return P;
}
