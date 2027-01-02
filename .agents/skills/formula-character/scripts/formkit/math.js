// Small numeric helpers. Vectors are plain arrays [x, y, z]; +Y up, +Z to the front, +X to the character's left. Metres.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const bump = (x, w) => Math.exp(-(x * x) / (w * w));
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Smooth union of two distances: k is the width of the fillet. */
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
/** Turns v around the unit axis u by a (radians). */
export const turn = (v, u, a) => { const c = Math.cos(a), s = Math.sin(a), d = dot(u, v) * (1 - c), w = cross(u, v); return [v[0] * c + w[0] * s + u[0] * d, v[1] * c + w[1] * s + u[1] * d, v[2] * c + w[2] * s + u[2] * d]; };
/** A number from 0 to 1 that looks random and is always the same for the same i and seed. */
export const chance = (i, seed = 0) => { const v = Math.sin(i * 91.17 + seed * 47.53 + 1.3) * 9137.31; return v - Math.floor(v); };

/** Smooth curve through a table [[t, a, b, ...], ...] without overshoot (monotone cubic). Gives a number, or an array for several columns. */
export function curve(table) {
  const T = table.map(r => r[0]), n = T.length, m = table[0].length - 1, M = [];
  for (let c = 1; c <= m; c++) {
    const d = [], s = [];
    for (let i = 0; i < n - 1; i++) d.push((table[i + 1][c] - table[i][c]) / (T[i + 1] - T[i]));
    for (let i = 0; i < n; i++) s.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (() => { const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); })());
    M.push(s);
  }
  const at = (t, c) => {
    if (t <= T[0]) return table[0][c]; if (t >= T[n - 1]) return table[n - 1][c];
    let i = 0; while (t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u, s = M[c - 1];
    return (2 * u3 - 3 * u2 + 1) * table[i][c] + (u3 - 2 * u2 + u) * h * s[i] + (3 * u2 - 2 * u3) * table[i + 1][c] + (u3 - u2) * h * s[i + 1];
  };
  return m === 1 ? t => at(t, 1) : t => { const o = new Array(m); for (let c = 0; c < m; c++) o[c] = at(t, c + 1); return o; };
}
/** Smooth path through points (centripetal-like Catmull-Rom with equal steps of t from 0 to 1). */
export function path(P) {
  const n = P.length - 1;
  return t => {
    const x = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)], o = [];
    for (let k = 0; k < b.length; k++) o.push(.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u));
    return o;
  };
}
