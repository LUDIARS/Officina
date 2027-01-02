// A jacket keeps outside the clothes under it. Shells know of each other, but pleats, waves, pockets and bands are laid on them afterwards;
// this compares what was really made and lets the jacket out where something would come through. Elsewhere not a point moves.
import { clamp, step } from './math.js';

const N = 144, TAU = 2 * Math.PI, ARM = /Arm$|Hand$/, SLEEVED = /^(top|base)$/; // in these, role 1 is a sleeve, which begins inside the trunk
/** How much of a corner goes with an arm. */
const armOf = (P, i) => { let a = 0; for (let k = 0; k < 4; k++) if (ARM.test(P.B[i * 4 + k])) a += P.W[i * 4 + k]; return a; };

/** inner: pieces that lie under; outer: pieces of the jacket, the first one is its cloth; S: its shell. gap in metres at 1.6 m. */
export function letOut(W, inner, outer, S, { gap = .0016, most = .035 } = {}) {
  const B = W.B, k = W.k, y1 = B.y.pit - .060 * B.h, dy = .006 * k, rows = Math.ceil((y1 - Math.min(S.y0, S.y1)) / dy) + 3, size = rows * N, I = new Float32Array(size), O = new Float32Array(size), count = new Uint16Array(size);
  const at = p => { const z = p[2] - B.centreZ(p[1]), i = Math.round((y1 - p[1]) / dy), j = Math.round(Math.atan2(p[0], z) / TAU * N); return i < 0 || i >= rows ? null : [i * N + (j % N + N) % N, Math.hypot(p[0], z)]; };
  // both surfaces as tables over angle and height, from points close together on every triangle
  const fill = (P, use, put) => { for (let t = 0; t < P.I.length; t += 3) { const v = [P.I[t], P.I[t + 1], P.I[t + 2]]; if (!v.every(use)) continue; const q = v.map(i => [P.P[i * 3], P.P[i * 3 + 1], P.P[i * 3 + 2]]), long = Math.max(...[[0, 1], [1, 2], [2, 0]].map(([a, b]) => Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1], q[a][2] - q[b][2]))), m = clamp(Math.ceil(long / (.7 * dy)), 1, 24);
    for (let a = 0; a <= m; a++) for (let b = 0; b <= m - a; b++) { const c = m - a - b, e = at([0, 1, 2].map(x => (q[0][x] * a + q[1][x] * b + q[2][x] * c) / m)); if (e) put(e[0], e[1]); } } };
  for (const P of inner) fill(P, i => armOf(P, i) < .3 && !(SLEEVED.test(P.name) && Math.floor(P.A[i * 4 + 3]) === 1), (e, r) => { if (r > I[e]) I[e] = r; });
  const C = outer[0]; fill(C, i => C.A[i * 4 + 3] === 0 && C.A[i * 4 + 1] > 0, (e, r) => { O[e] += r; count[e]++; });
  const need = new Float32Array(size); let worst = 0; for (let i = 0; i < size; i++) if (I[i] && count[i]) { const d = I[i] - O[i] / count[i]; if (d > .0003 * k) { need[i] = Math.min(most * k, d + gap * k); worst = Math.max(worst, d); } } if (worst < .001 * k) return 0; // less than the tables can tell
  // wide first, then smooth: never less than what is needed, and no dent beside it
  const pass = (T, di, dj, f) => { const o = new Float32Array(size); for (let i = 0; i < rows; i++) for (let j = 0; j < N; j++) { const L = []; for (let d = -3; d <= 3; d++) L.push(T[clamp(i + d * di, 0, rows - 1) * N + (j + d * dj + N) % N]); o[i * N + j] = f(L); } return o; }, max = L => Math.max(...L), mean = L => L.reduce((a, b) => a + b) / L.length;
  const G = [[max, 0, 1], [max, 1, 0], [mean, 0, 1], [mean, 1, 0]].reduce((T, [f, i, j]) => pass(T, i, j, f), need);
  const add = (a, y) => { const v = clamp((y1 - y) / dy, 0, rows - 1.001), i = Math.floor(v), t = v - i, u = ((a / TAU) % 1 + 1) % 1 * N, j = Math.floor(u) % N, s = u - Math.floor(u), e = (j + 1) % N; return ((G[i * N + j] * (1 - s) + G[i * N + e] * s) * (1 - t) + (G[i * N + N + j] * (1 - s) + G[i * N + N + e] * s) * t) * step(y1, y1 - .03 * B.h, y); };
  for (const P of outer) for (let i = 0; i < P.count; i++) { const x = P.P[i * 3], y = P.P[i * 3 + 1], z = P.P[i * 3 + 2] - B.centreZ(y), r = Math.hypot(x, z); if (r < 1e-4 || y > y1) continue; const d = add(Math.atan2(x, z), y) * (1 - armOf(P, i)); if (d > 0) { P.P[i * 3] += x / r * d; P.P[i * 3 + 2] += z / r * d; } }
  for (let i = 0; i < S.rows; i++) { const y = S.y0 + (S.y1 - S.y0) * i / (S.rows - 1); if (y < y1) for (let j = 0; j < S.cols; j++) S.R[i * S.cols + j] += add(j / S.cols * TAU, y); }
  return worst;
}
