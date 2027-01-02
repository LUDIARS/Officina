// Turns as 3x3 matrices in rows.
import { cross, dot, len, mul, unit } from './math.js';

export const RAD = Math.PI / 180; export const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const m3 = (a, b) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; return o; };
export const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
export const mt = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
export function axis(u, deg) { const a = deg * RAD, c = Math.cos(a), s = Math.sin(a), t = 1 - c, [x, y, z] = u; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; }
/** Shortest turn that brings a to b. */
export const between = (a, b) => { a = unit(a); b = unit(b); const c = cross(a, b), l = len(c), d = dot(a, b); return l < 1e-6 ? I3 : axis(mul(c, 1 / l), Math.atan2(l, d) / RAD); };
