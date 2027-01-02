// Plain pictures for looking, made by the CPU alone: a grey head without hair, or the whole character. Straight view without perspective, so that lengths in
// the picture can be compared. The pictures show form and place; they are not the look the character has in a viewer.
import { Builder, colorsOf, faceOf } from '../../../formula-character/scripts/formkit/build.js';
import { bakeFace, EYE_BOX, MOUTH_BOX, REACH, SIZE } from '../../../formula-character/scripts/formkit/face2d.js';
import { clean, surfaceOf } from '../../../formula-character/scripts/formkit/params.js';
import { fromFormula } from './formula.js';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), lerp = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), soft = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function normals(pos, idx) { const N = new Float64Array(pos.length); for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q + k] += n[k]; } return N; }
/** The drawn face as colour and cover at a point of the face picture. flat: the same lines in one dark grey, for the grey head. */
function inker(m, flat) {
  const b = bakeFace(faceOf(m), colorsOf(m)), A = b.atlas, n = b.size, C = b.colors, px = (x, y, c) => A[(cl(y, 0, n - 1) * n + cl(x, 0, n - 1)) * 4 + c];
  const tile = (p, box, tx, ty, c) => { const u = (cl((p[0] - box[0]) / box[2], .004, .996) + tx) * n / 2 - .5, v = (cl((p[1] - box[1]) / box[2], .004, .996) + ty) * n / 2 - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, d = v - j; return (((px(i, j, c) * (1 - a) + px(i + 1, j, c) * a) * (1 - d) + (px(i, j + 1, c) * (1 - a) + px(i + 1, j + 1, c) * a) * d) / 255 - .5) * 2 * REACH; };
  const grey = { white: [.93, .93, .93], iris: [.52, .52, .52], deep: [.16, .16, .16], lash: [.14, .14, .14], brow: [.30, .30, .30], fold: [.48, .48, .48], line: [.34, .34, .34], inn: [.3, .3, .3], teeth: [.9, .9, .9] }, col = flat ? grey : { white: [.98, .97, .97], iris: C.iris[4][1], deep: C.pupil, lash: C.lash, brow: C.brow, fold: C.fold, line: C.line, inn: C.inn, teeth: [1, .99, .98] };
  return (p, w) => {
    let o = [0, 0, 0], a = 0; const put = (c, d, k = 1) => { const v = (1 - soft(-w, w, d)) * k; if (v <= 0) return; o = o.map((q, i) => lerp(q, c[i], v)); a = a + v * (1 - a); };
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, e = b.eyes[i], q = [p[0] * s, p[1]]; if (Math.abs(q[0] - e.gap - 40) > 318 || q[1] < -398 || q[1] > 238) continue; const box = [e.gap + EYE_BOX[0], EYE_BOX[1], EYE_BOX[2]], t = (c) => tile(q, box, i, 0, c), open = t(0), v = [(q[0] - e.ix) / e.rx, (q[1] - e.iy) / e.ry], r = Math.hypot(...v);
      if (open < w) { const k = 1 - soft(-w, w, open); let c = col.white; const inside = 1 - soft(-w, w, (r - 1) * e.rx); c = c.map((z, j) => lerp(z, lerp(col.deep[j], col.iris[j], soft(-1, .9, v[1]) * .75 + .25), inside)); const pu = 1 - soft(.9, 1.1, r / Math.max(.2, e.ps || .4)); c = c.map((z, j) => lerp(z, col.deep[j], pu * inside)); if (Math.hypot(v[0] * s + .35, v[1] + .4) < .2) c = [1, 1, 1]; o = o.map((z, j) => lerp(z, c[j], k)); a = a + k * (1 - a); }
      put(col.fold, t(3)); put(col.lash, t(1)); put(col.brow, t(2)); }
    if (Math.abs(p[0]) < 218 && p[1] > 322 && p[1] < 758) { const t = (c) => tile(p, MOUTH_BOX, 0, 1, c); put(col.inn, t(1)); if (t(1) < 0) put(col.teeth, t(2)); put(col.line, t(0)); }
    return a > .004 ? [...o.map((v) => v / 1), a] : null;
  };
}
/** What to draw: [{ pos, nor, idx, color(i) or colour, face }], metres. */
function scene(raw, bald) {
  const m = clean(raw), f = fromFormula(raw), side = f.unit * SIZE / 1000;
  if (bald) { const P = [f.head.piece(), f.head.ears()].map((p) => { const pos = p.P || p.pos, idx = p.I || p.idx; return { pos, idx, nor: normals(pos, idx), col: [.70, .70, .70] }; }); P[0].face = true; return { m, f, side, P, eyeY: f.eyeY / 1000 }; }
  const b = new Builder().build(m), root = hex(m.hair.root), tip = hex(m.hair.tip), inner = hex(m.hair.inner), a0 = m.hair.mixAt, s0 = Math.max(.02, m.hair.mixSoft), P = b.pieces.filter((p) => !p.opt.clear).map((p) => { const hair = p.slot === 'hair', col = hair ? null : hex(p.slot === 'skin' ? m.face.skin : surfaceOf(m, p.slot).color).map((v) => v / 255 * (p.opt.seam ? .42 : 1)); return { pos: p.pos, idx: p.idx, nor: p.nor, col, at: hair ? (i) => { if (p.name === 'hairInner') return inner.map((v) => v / 255); const t = soft(a0 - s0 / 2, a0 + s0 / 2, p.aux[i * 4]); return root.map((v, k) => lerp(v, tip[k], t) / 255); } : null, face: p.opt.face }; });
  return { m, f, side, P, eyeY: b.face.y, build: b };
}
/** yaw: degrees, + turns her so that we see her left side (to the right in the picture). box: [x0, y0, x1, y1] in metres in the picture, y up. bald: grey head. */
export function picture(raw, { yaw = 0, pitch = 0, height = 720, bald = false, box = null, marks = null } = {}) {
  const S = raw.P ? raw : scene(raw, bald), { f } = S, top = f.marks.v[1] / 1000, low = f.marks.gn[1] / 1000, h = top - low; box ||= [-.72 * h, low - .22 * h, .72 * h, top + .16 * h];
  const q = 2, H = height * q, k = H / (box[3] - box[1]), W = Math.round((box[2] - box[0]) * k / q) * q, Z = new Float32Array(W * H).fill(-9), N = new Float32Array(W * H * 3), C = new Float32Array(W * H * 3), F = new Float32Array(W * H * 2).fill(1e9), ID = new Uint8Array(W * H), a = yaw * Math.PI / 180, e = pitch * Math.PI / 180, cz = f.marks.v[2] / 1000, cy = (top + low) / 2;
  const turn = (x, y, z) => { const X = x * Math.cos(a) - z * Math.sin(a), Zz = x * Math.sin(a) + z * Math.cos(a); return [X, y * Math.cos(e) - Zz * Math.sin(e), y * Math.sin(e) + Zz * Math.cos(e)]; }, seat = (x, y, z) => { const v = turn(x, y - cy, z - cz); return [(v[0] - box[0]) * k, (box[3] - v[1] - cy) * k, v[2]]; };
  S.P.forEach((p, id) => {
    const n = p.pos.length / 3, V = new Float32Array(n * 3), M = new Float32Array(n * 3); for (let i = 0; i < n; i++) { V.set(seat(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]), i * 3); const v = turn(p.nor[i * 3], p.nor[i * 3 + 1], p.nor[i * 3 + 2]), l = Math.hypot(...v) || 1; M.set(v.map((x) => x / l), i * 3); } const cols = p.at ? Array.from({ length: n }, (_, i) => p.at(i)) : null;
    for (let t = 0; t < p.idx.length; t += 3) { const I = [p.idx[t], p.idx[t + 1], p.idx[t + 2]], [A, B, D] = I.map((i) => i * 3), ax = V[A], ay = V[A + 1], bx = V[B], by = V[B + 1], dx = V[D], dy = V[D + 1], det = (by - dy) * (ax - dx) + (dx - bx) * (ay - dy); if (Math.abs(det) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, dx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, dx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, dy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, dy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((by - dy) * (x - dx) + (dx - bx) * (y - dy)) / det, v = ((dy - ay) * (x - dx) + (ax - dx) * (y - dy)) / det, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue; const z = u * V[A + 2] + v * V[B + 2] + w * V[D + 2], o = y * W + x; if (z <= Z[o]) continue; Z[o] = z; ID[o] = id + 1;
        for (let c = 0; c < 3; c++) { N[o * 3 + c] = u * M[A + c] + v * M[B + c] + w * M[D + c]; C[o * 3 + c] = cols ? u * cols[I[0]][c] + v * cols[I[1]][c] + w * cols[I[2]][c] : p.col[c]; }
        const nz = u * p.nor[A + 2] + v * p.nor[B + 2] + w * p.nor[D + 2]; F[o * 2] = 1e9; if (p.face && nz > 0) { F[o * 2] = (u * p.pos[A] + v * p.pos[B] + w * p.pos[D]) / S.side * SIZE; F[o * 2 + 1] = (S.eyeY - (u * p.pos[A + 1] + v * p.pos[B + 1] + w * p.pos[D + 1])) / S.side * SIZE; } } }
  });
  const ink = inker(S.m, bald), L = bald ? [-.45, .62, .64] : [-.38, .58, .72], edge = bald ? .006 : .010, out = new Float32Array(W * H * 3), back = [.955, .95, .94];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x; if (!ID[o]) { out.set(back, o * 3); continue; } let nx = N[o * 3], ny = N[o * 3 + 1], nz = N[o * 3 + 2]; if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; } const d = nx * L[0] + ny * L[1] + nz * L[2], g = bald ? .30 + .72 * Math.max(0, d) + .10 * Math.max(0, nx * .8 + nz * .2) : 1, lit = bald ? 1 : soft(.10, .22, d); let c = [0, 1, 2].map((j) => bald ? C[o * 3 + j] * g * 1.18 : C[o * 3 + j] * lerp([.74, .68, .78][j], 1, lit)); const fx = F[o * 2]; if (fx < 1e8) { const r = ink([fx, F[o * 2 + 1]], 2048 / S.side / k * .6 + .6); if (r) c = c.map((v, j) => lerp(v, r[j], r[3])); }
    let far = false; for (const [i, j] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const b = Y * W + X; if (Z[o] - Z[b] > edge) far = true; } if (far) c = c.map((v) => v * .35); out.set(c, o * 3); }
  const w = W / q, rgb = new Uint8Array(w * height * 3); for (let y = 0; y < height; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) s += out[((y * q + j) * W + x * q + i) * 3 + c]; rgb[(y * w + x) * 3 + c] = Math.round(cl(s / q / q) * 255); }
  const dots = {}; if (marks) for (const [n, p] of Object.entries(f.marks)) { const v = seat(p[0] / 1000, p[1] / 1000, p[2] / 1000); dots[n] = [v[0] / q, v[1] / q]; } return { rgb, w, h: height, dots };
}
export const stage = scene;
/** Pictures side by side, all of the same height. */
export function row(list, gap = 8) { const h = list[0].h, w = list.reduce((s, p) => s + p.w + gap, -gap), rgb = new Uint8Array(w * h * 3).fill(255); let x = 0; for (const p of list) { for (let y = 0; y < h; y++) rgb.set(p.rgb.subarray(y * p.w * 3, (y + 1) * p.w * 3), (y * w + x) * 3); x += p.w + gap; } return { rgb, w, h }; }
export function column(list, gap = 8) { const w = Math.max(...list.map((p) => p.w)), h = list.reduce((s, p) => s + p.h + gap, -gap), rgb = new Uint8Array(w * h * 3).fill(255); let y0 = 0; for (const p of list) { for (let y = 0; y < p.h; y++) rgb.set(p.rgb.subarray(y * p.w * 3, (y + 1) * p.w * 3), (y0 + y) * w * 3); y0 += p.h + gap; } return { rgb, w, h }; }
