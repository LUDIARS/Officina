// The seen surface of a head: triangles, looked at straight from the front into a grid of depths. Everything is measured on this, never on the points
// of a control net, because a smoothed surface lies elsewhere than its net. Millimetres, +Y up, +Z to the front, +X to the character's left.
export class Skin {
  /** parts: [{ pos: numbers in mm, idx }]. step: width of a cell of the grid in mm. */
  constructor(parts, { step = .5, low = -Infinity } = {}) {
    this.parts = parts; this.step = step; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const { pos } of parts) for (let i = 0; i < pos.length; i += 3) { if (pos[i + 1] < low) continue; for (let k = 0; k < 3; k++) { if (pos[i + k] < lo[k]) lo[k] = pos[i + k]; if (pos[i + k] > hi[k]) hi[k] = pos[i + k]; } }
    if (hi[1] < lo[1]) throw new Error('no surface to measure'); this.lo = lo; this.hi = hi; this.w = Math.ceil((hi[0] - lo[0]) / step) + 2; this.h = Math.ceil((hi[1] - lo[1]) / step) + 2; if (this.w * this.h > 4e6) throw new Error('the surface is too large for a head in millimetres: check the unit'); const Z = this.Z = new Float32Array(this.w * this.h).fill(-1e9);
    for (const { pos, idx } of parts) for (let t = 0; t < idx.length; t += 3) this.fill(pos, idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3, Z);
  }
  fill(P, a, b, c, Z) {
    const { step: s, lo, w, h } = this, ax = (P[a] - lo[0]) / s, ay = (P[a + 1] - lo[1]) / s, bx = (P[b] - lo[0]) / s, by = (P[b + 1] - lo[1]) / s, cx = (P[c] - lo[0]) / s, cy = (P[c + 1] - lo[1]) / s, d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(d) < 1e-9) return;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((bx - x) * (cy - y) - (cx - x) * (by - y)) / d, v = ((cx - x) * (ay - y) - (ax - x) * (cy - y)) / d, q = 1 - u - v; if (u < -1e-6 || v < -1e-6 || q < -1e-6) continue; const z = u * P[a + 2] + v * P[b + 2] + q * P[c + 2], i = y * w + x; if (z > Z[i]) Z[i] = z; }
  }
  /** How far the surface comes forward at a place seen from the front; null beside it. */
  front(x, y) {
    const { step: s, lo, w, h, Z } = this, u = (x - lo[0]) / s, v = (y - lo[1]) / s, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return null; const q = [Z[j * w + i], Z[j * w + i + 1], Z[j * w + w + i], Z[j * w + w + i + 1]]; if (Math.min(...q) < -1e8) { const m = Math.max(...q); return m < -1e8 ? null : m; } const a = u - i, b = v - j; return (q[0] * (1 - a) + q[1] * a) * (1 - b) + (q[2] * (1 - a) + q[3] * a) * b;
  }
  /** The line of the face in the middle, from the top down: [[y, z], ...], smoothed over 1.5 mm. */
  profile(x = 0) { const o = []; for (let y = this.hi[1]; y > this.lo[1]; y -= .25) { const z = this.front(x, y); if (z !== null) o.push([y, z]); } return o.map(([y], i) => { let s = 0, n = 0; for (let k = Math.max(0, i - 3); k <= Math.min(o.length - 1, i + 3); k++) { s += o[k][1]; n++; } return [y, s / n]; }); }
  /** Every corner of the triangles, for outlines. */
  each(f) { for (const { pos } of this.parts) for (let i = 0; i < pos.length; i += 3) f(pos[i], pos[i + 1], pos[i + 2]); }
  /** The widest place at a height, among what lies in front of z. */
  wide(y, { front = -Infinity, near = 1.5 } = {}) { let best = null; this.each((x, b, z) => { if (Math.abs(b - y) <= near && z >= front && (!best || Math.abs(x) > Math.abs(best[0]))) best = [Math.abs(x), b, z]; }); return best; }
}
