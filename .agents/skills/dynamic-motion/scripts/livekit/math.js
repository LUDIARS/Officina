// Vectors [x, y, z] and turns [x, y, z, w] as plain arrays. +Y up, +Z to the front of the character, +X to its left. Metres, seconds, radians.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const ramp = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Share of a gap that is left after h seconds when it closes with time constant s. */
export const fade = (h, s) => Math.exp(-h / s);
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const unit = a => { const l = len(a); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0]; };
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** What of v stands square on the unit vector u. */
export const flat = (v, u) => add(v, u, -dot(v, u));
/** v, shortened to at most l. */
export const upTo = (v, l) => { const n = len(v); return n > l ? mul(v, l / n) : v; };

export const ONE = [0, 0, 0, 1];
export const qm = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qi = q => [-q[0], -q[1], -q[2], q[3]];
export const qn = q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
export const rot = (q, v) => {
  const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
};
/** Turn vector (axis times angle) to quaternion and back, the short way round. */
export const qexp = v => { const a = len(v); if (a < 1e-9) return [v[0] / 2, v[1] / 2, v[2] / 2, 1]; const s = Math.sin(a / 2) / a; return [v[0] * s, v[1] * s, v[2] * s, Math.cos(a / 2)]; };
export const qlog = q => { const k = q[3] < 0 ? -1 : 1, s = Math.hypot(q[0], q[1], q[2]); if (s < 1e-9) return [2 * k * q[0], 2 * k * q[1], 2 * k * q[2]]; const a = 2 * Math.atan2(s, k * q[3]) * k / s; return [q[0] * a, q[1] * a, q[2] * a]; };
export const about = (axis, angle) => qexp(mul(unit(axis), angle));
/** Shortest turn that brings a to b. */
export const between = (a, b) => { a = unit(a); b = unit(b); const d = dot(a, b); if (d < -.9999) return about(Math.abs(a[0]) < .8 ? cross(a, [1, 0, 0]) : cross(a, [0, 0, 1]), Math.PI); const c = cross(a, b); return qn([c[0], c[1], c[2], 1 + d]); };
export const qmix = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t, u = 1 - t; return qn([a[0] * u + b[0] * s, a[1] * u + b[1] * s, a[2] * u + b[2] * s, a[3] * u + b[3] * s]); };
export const angleOf = q => 2 * Math.atan2(Math.hypot(q[0], q[1], q[2]), Math.abs(q[3]));
/** The part of a turn that goes around the vertical, in radians. */
export const yawOf = q => 2 * Math.atan2(q[1], q[3]);
export const wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** Turn that takes the frame (y = along, z as near as it can to `to`) at rest to the same frame now. */
export const frame = (along, to) => { const y = unit(along), z = unit(flat(to, y)), x = cross(y, z), t = x[0] + y[1] + z[2]; let q; // columns x, y, z
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
  return qn(q); };
/** From x with speed v to rest at 0 in the time T, and standing still there: what is left at t. The only polynomial of fifth degree that does it. */
export const settle = (x, v, t, T) => { if (t >= T) return 0; const u = t / T, c = u * u * u; return x * (1 - c * (10 - u * (15 - 6 * u))) + v * T * (u - c * (6 - u * (8 - 3 * u))); };
