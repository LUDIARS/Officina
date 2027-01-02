// One piece of the character: numbers in, triangles out. A piece is made of grids (rows x columns) and fans that close them.
import { add, cross, len, sub, unit } from './math.js';

/** Attributes of every vertex: pos, nor, uv (metres along the surface), aux (4 numbers the painter may use), bones and weights (4 each). */
export class Piece {
  constructor(name, slot, opt = {}) { Object.assign(this, { name, slot, opt, P: [], UV: [], A: [], B: [], W: [], I: [], weld: [] }); }

  get count() { return this.P.length / 3; }

  /** norAt(i, j): way out at a place that is known better than from these triangles, as along the cut through a larger surface.
   *  rows x cols points from at(i, j) -> [x, y, z]. closed: the last column meets the first. aux(i, j) -> up to 4 numbers.
   *  bones(p, i, j) -> [[bone, weight], ...]. flip turns the surface over. fanStart / fanEnd: point that closes the first / last row. */
  grid(rows, cols, at, { closed = false, aux, bones, flip = false, fanStart, fanEnd, uvAt, skip, norAt } = {}) {
    const n = closed ? cols + 1 : cols, base = this.count, Q = []; this.last = { base, rows, cols: n };
    for (let i = 0; i < rows; i++) { const r = []; for (let j = 0; j < cols; j++) r.push(at(i, j)); if (closed) r.push(r[0]); Q.push(r); }
    const mid = Math.floor(rows / 2); let vRun = new Array(n).fill(0);
    for (let i = 0; i < rows; i++) {
      let u = 0;
      for (let j = 0; j < n; j++) {
        if (i) vRun[j] += len(sub(Q[i][j], Q[i - 1][j]));
        if (j) u += len(sub(Q[mid][j], Q[mid][j - 1]));
        const p = Q[i][j], jj = closed ? j % cols : j; this.P.push(p[0], p[1], p[2]);
        if (norAt) (this.given ||= new Map()).set(base + i * n + j, norAt(i, j)); const t = uvAt ? uvAt(i, j) : [u, vRun[j]]; this.UV.push(t[0], t[1]);
        const a = aux ? aux(i, j) : []; this.A.push(a[0] || 0, a[1] || 0, a[2] ?? 1, a[3] || 0);
        this.skin(bones ? bones(p, i, jj) : [[this.opt.bone || 'hips', 1]]);
      }
      if (closed) this.weld.push([base + i * n, base + i * n + cols]);
    }
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < n - 1; j++) {
      if (skip && skip(i, j)) continue;
      const a = base + i * n + j, b = a + 1, c = a + n, d = c + 1;
      if (flip) this.I.push(a, c, b, b, c, d); else this.I.push(a, b, c, b, d, c);
    }
    if (fanStart) this.fan(base, n, fanStart, flip, bones, aux && aux(0, 0));
    if (fanEnd) this.fan(base + (rows - 1) * n, n, fanEnd, !flip, bones, aux && aux(rows - 1, 0));
    return base;
  }

  fan(first, n, p, flip, bones, a = []) {
    const c = this.count; this.P.push(p[0], p[1], p[2]); this.UV.push(this.UV[first * 2], this.UV[first * 2 + 1]); this.A.push(a[0] || 0, 0, a[2] ?? 1, a[3] || 0);
    if (bones) this.skin(bones(p, -1, 0)); else { const k = first * 4; for (let i = 0; i < 4; i++) { this.B.push(this.B[k + i]); this.W.push(this.W[k + i]); } }
    for (let j = 0; j < n - 1; j++) if (flip) this.I.push(c, first + j, first + j + 1); else this.I.push(c, first + j + 1, first + j);
  }

  skin(list) {
    const s = list.filter(w => w[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = s.reduce((k, w) => k + w[1], 0) || 1;
    for (let i = 0; i < 4; i++) { this.B.push(s[i] ? s[i][0] : (s[0] ? s[0][0] : 'hips')); this.W.push(s[i] ? s[i][1] / sum : 0); }
  }

  /** Leaves out the triangles whose three corners are all hidden(i), and corners nobody needs any more. */
  drop(hidden) {
    const I = this.I, h = Array.from({ length: this.count }, (_, i) => hidden(i)), keep = [], to = new Map(), at = i => { if (!to.has(i)) to.set(i, to.size); return to.get(i); }; for (let k = 0; k < I.length; k += 3) if (!(h[I[k]] && h[I[k + 1]] && h[I[k + 2]])) keep.push(at(I[k]), at(I[k + 1]), at(I[k + 2]));
    const old = [...to.keys()], take = (A, n) => old.flatMap(i => A.slice(i * n, i * n + n)); this.P = take(this.P, 3); this.UV = take(this.UV, 2); this.A = take(this.A, 4); this.B = take(this.B, 4); this.W = take(this.W, 4); this.I = keep; this.weld = this.weld.filter(q => q.every(i => to.has(i))).map(q => q.map(at)); return this;
  }

  /** Normals from the triangles; seams of closed grids are joined. bend(p, n) may change a normal (hair uses it). */
  /** What is left after a part of the surface was taken away (cut: triangles and the places on its edges). Shading and measures stay those of the whole. */
  cutOut({ pos, nor, joints }) {
    const { I, more } = this.cut, n = this.count, N = n + more.length, big = (a, w) => { const o = new Float32Array(N * w); o.set(a); return o; }, o = { pos: big(pos, 3), nor: big(nor, 3), uv: big(this.UV, 2), aux: big(this.A, 4), weights: big(this.W, 4) }, J = new Uint8Array(N * 4); J.set(joints);
    more.forEach(([a, b, t], i) => { const k = n + i; for (const [q, w] of [['pos', 3], ['nor', 3], ['uv', 2], ['aux', 4]]) for (let m = 0; m < w; m++) o[q][k * w + m] = o[q][a * w + m] * (1 - t) + o[q][b * w + m] * t; const l = Math.hypot(o.nor[k * 3], o.nor[k * 3 + 1], o.nor[k * 3 + 2]) || 1; for (let m = 0; m < 3; m++) o.nor[k * 3 + m] /= l; const s = t < .5 ? a : b; for (let m = 0; m < 4; m++) { J[k * 4 + m] = J[s * 4 + m]; o.weights[k * 4 + m] = o.weights[s * 4 + m]; } });
    return { name: this.name, slot: this.slot, opt: this.opt, ...o, joints: J, idx: N > 65535 ? new Uint32Array(I) : new Uint16Array(I) };
  }
  finish(index, bend, twist) {
    const n = this.count, pos = new Float32Array(this.P), nor = new Float32Array(n * 3), I = this.I, q = k => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
    for (let k = 0; k < I.length; k += 3) {
      const a = q(I[k]), c = cross(sub(q(I[k + 1]), a), sub(q(I[k + 2]), a));
      for (let m = 0; m < 3; m++) { const v = I[k + m] * 3; nor[v] += c[0]; nor[v + 1] += c[1]; nor[v + 2] += c[2]; }
    }
    for (const [a, b] of this.weld) for (let m = 0; m < 3; m++) nor[a * 3 + m] = nor[b * 3 + m] = nor[a * 3 + m] + nor[b * 3 + m];
    for (let k = 0; k < n; k++) { let v = unit(this.given?.get(k) || [nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]]); if (bend) v = unit(bend(q(k), v, k)); nor.set(v, k * 3); }
    if (twist) for (let k = 0; k < n; k++) for (let m = 0; m < 4; m++) { const i = k * 4 + m, w = this.W[i]; if (w <= 0 || !/LowerArm$/.test(this.B[i])) continue; const s = twist(q(k), this.B[i]); if (s <= .01) break; let z = -1; for (let c = 0; c < 4; c++) if (this.W[k * 4 + c] === 0) { z = k * 4 + c; break; } if (z < 0) { if (s > .5) this.B[i] = this.B[i].replace('LowerArm', 'ForearmTwist'); break; } this.B[z] = this.B[i].replace('LowerArm', 'ForearmTwist'); this.W[z] = w * s; this.W[i] = w * (1 - s); break; }
    const joints = new Uint8Array(n * 4); for (let k = 0; k < n * 4; k++) joints[k] = index[this.B[k]] ?? 0;
    if (this.cut) return this.cutOut({ pos, nor, joints });
    return { name: this.name, slot: this.slot, opt: this.opt, pos, nor, uv: new Float32Array(this.UV), aux: new Float32Array(this.A), joints, weights: new Float32Array(this.W), idx: n > 65535 ? new Uint32Array(I) : new Uint16Array(I) };
  }
}

/** Normals of a finished piece for a program with real light. Hair and the face have their normals bent for calm drawn shading: hair away from the head,
 *  also on the side of a lock that faces the head, the face to the front. With real light the first goes black and the second gets a stepped edge of shade.
 *  Here every corner looks to the side its triangles look to. Other pieces as they are. */
export function trueSides(p) {
  if (!p.opt.hair && !p.opt.face) return p.nor; const { pos: P, idx: I } = p, N = Float32Array.from(p.nor), G = new Float32Array(N.length), at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  for (let k = 0; k < I.length; k += 3) { const a = at(I[k]), c = cross(sub(at(I[k + 1]), a), sub(at(I[k + 2]), a)); for (let m = 0; m < 3; m++) for (let x = 0; x < 3; x++) G[I[k + m] * 3 + x] += c[x]; }
  if (p.opt.face) { const same = new Map(); for (let i = 0; i < N.length; i += 3) { const k = [0, 1, 2].map(x => Math.round(P[i + x] * 1e5)).join(), s = same.get(k); if (s === undefined) same.set(k, i); else for (let x = 0; x < 3; x++) { const v = G[i + x] + G[s + x]; G[s + x] = v; } } // where the net closes
    for (let i = 0; i < N.length; i += 3) { const s = same.get([0, 1, 2].map(x => Math.round(P[i + x] * 1e5)).join()); for (let x = 0; x < 3; x++) G[i + x] = G[s + x]; } }
  for (let i = 0; i < N.length; i += 3) { const g = unit([G[i], G[i + 1], G[i + 2]]), d = g[0] * N[i] + g[1] * N[i + 1] + g[2] * N[i + 2]; if (p.opt.face || d < .2) for (let x = 0; x < 3; x++) N[i + x] = g[x]; } return N;
}

/** A piece that another program has made, on one bone. mesh: pos, nor, idx in metres at rest, may have col (4 numbers a corner). look: how it is to be
 *  painted, handed on as it is. */
export class Made {
  constructor(name, slot, bone, mesh, look, opt = {}) { Object.assign(this, { name, slot, bone, mesh, look, opt: { line: 1, thin: 1, ...opt, bone } }); }
  get count() { return this.mesh.pos.length / 3; }
  finish(index) { const n = this.count, M = this.mesh, fill = (k, v) => { const a = new Float32Array(n * k); for (let i = 0; i < n; i++) a.set(v, i * k); return a; }, joints = new Uint8Array(n * 4).fill(index[this.bone] ?? 0); return { name: this.name, slot: this.slot, opt: this.opt, look: this.look, pos: Float32Array.from(M.pos), nor: Float32Array.from(M.nor), ...(M.col ? { col: Float32Array.from(M.col) } : {}), uv: new Float32Array(n * 2), aux: fill(4, [.5, .5, 1, 0]), joints, weights: fill(4, [1, 0, 0, 0]), idx: n > 65535 ? Uint32Array.from(M.idx) : Uint16Array.from(M.idx) }; }
}

/** Steady frames along a path of points: tangent T, side S, out N. out(i) -> wanted outward direction, or a constant vector. */
export function frames(C, out) {
  const n = C.length, F = []; let last;
  for (let i = 0; i < n; i++) {
    const T = unit(sub(C[Math.min(n - 1, i + 1)], C[Math.max(0, i - 1)])); let N = typeof out === 'function' ? out(i) : i && last ? last : out;
    N = unit(add(N, T, -(N[0] * T[0] + N[1] * T[1] + N[2] * T[2]))); last = N; F.push({ C: C[i], T, N, S: cross(N, T) });
  }
  return F;
}
/** A tube along frames. rx(i), ry(i): half sizes across and out; pow: 2 round, higher squarer. */
export function tube(piece, F, n, rx, ry, { pow = 2, aux, bones, capA = 1, capB = 1, flip = false } = {}) {
  const f = q => Math.sign(q) * Math.abs(q) ** (2 / pow), r = typeof rx === 'function' ? rx : () => rx, s = typeof ry === 'function' ? ry : ry === undefined ? r : () => ry, e = F.length - 1;
  return piece.grid(F.length, n, (i, j) => { const a = j / n * 2 * Math.PI, { C, S, N } = F[i]; return add(add(C, S, r(i) * f(Math.cos(a))), N, s(i) * f(Math.sin(a))); },
    { closed: true, aux, bones, flip, fanStart: capA ? add(F[0].C, F[0].T, -capA * .5 * Math.min(r(0), s(0))) : null, fanEnd: capB ? add(F[e].C, F[e].T, capB * .5 * Math.min(r(e), s(e))) : null });
}
