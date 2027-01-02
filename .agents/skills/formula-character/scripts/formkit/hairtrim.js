// Where two parts of the hair meet, one of them ends at the surface of the other instead of going through it. What is taken away lay inside the other
// part and was never seen, so the hair looks as it did; but it can be taken apart, painted and moved without one part cutting into the next.
import { add, clamp, cross, dot, len, lerp, mix, mul, sub, unit } from './math.js';

/** Which part gives way to which. */
const ORDER = { hairBangs: ['hairSides'], hairBack: ['hairSides', 'hairBangs'], hairInner: ['hairSides', 'hairBangs'] };
const ring = (P, g, i) => { const o = []; for (let j = 0; j < g.cols - 1; j++) { const k = (g.base + i * g.cols + j) * 3; o.push([P[k], P[k + 1], P[k + 2]]); } return o; };
const middle = R => mul(R.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / R.length);

/** A lock as a row of rings, ready to be asked whether a place lies in it. */
function solid(P, g) {
  const R = Array.from({ length: g.rows }, (_, i) => ring(P, g, i)), C = R.map(middle), lo = [9, 9, 9], hi = [-9, -9, -9], far = R.map((r, i) => Math.max(...r.map(p => len(sub(p, C[i]))))); for (const r of R) for (const p of r) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], p[c]); hi[c] = Math.max(hi[c], p[c]); }
  const T = C.map((_, i) => unit(sub(C[Math.min(C.length - 1, i + 1)], C[Math.max(0, i - 1)]))); return { R, C, T, far, lo, hi };
}
function inside(s, p, e) {
  for (let c = 0; c < 3; c++) if (p[c] < s.lo[c] - e || p[c] > s.hi[c] + e) return false;
  for (let k = 0; k < s.C.length - 1; k++) {
    // plain numbers here: this is asked many thousand times and mostly ends after the first lines
    const A = s.C[k], B = s.C[k + 1], t0 = s.T[k], t1 = s.T[k + 1], a = (p[0] - A[0]) * t0[0] + (p[1] - A[1]) * t0[1] + (p[2] - A[2]) * t0[2]; if (a < 0) continue; const b = (p[0] - B[0]) * t1[0] + (p[1] - B[1]) * t1[1] + (p[2] - B[2]) * t1[2]; if (b > 0) continue;
    const u = clamp(a / (a - b || 1), 0, 1), dx = p[0] - A[0] - (B[0] - A[0]) * u, dy = p[1] - A[1] - (B[1] - A[1]) * u, dz = p[2] - A[2] - (B[2] - A[2]) * u, f = lerp(s.far[k], s.far[k + 1], u) + e; if (dx * dx + dy * dy + dz * dz > f * f) continue; const c = mix(A, B, u), d = [dx, dy, dz];
    const Q = s.R[k].map((q, j) => sub(mix(q, s.R[k + 1][j], u), c)), T = unit(mix(s.T[k], s.T[k + 1], u)), w = Q.reduce((m, q) => len(q) > len(m) ? q : m, Q[0]), X = unit(add(w, T, -dot(w, T))), Y = cross(T, X), px = dot(d, X), py = dot(d, Y); let hit = false, near = 1e9;
    for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const ax = dot(Q[i], X), ay = dot(Q[i], Y), bx = dot(Q[j], X), by = dot(Q[j], Y); if (ay > py !== by > py && px < (bx - ax) * (py - ay) / (by - ay) + ax) hit = !hit; const L = (bx - ax) ** 2 + (by - ay) ** 2 || 1e-12, t = clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / L, 0, 1); near = Math.min(near, Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay))); }
    if (hit || near < e) return true;
  }
  return false;
}
/** pieces: name -> Piece, locks: { piece, grid }. Cuts away what lies inside the part it gives way to, as long as it hangs on the head alone: hair that
 *  swings keeps its full locks, or a gap would open. from: height above which the parts grow out of one another anyway.
 *  keep: name -> number of first places that stay whole, as the ground under the locks: a hole in it would show. */
export function trim(pieces, locks, { gap = .0005, from = 9, keep = {} } = {}) {
  const S = new Map(); for (const l of locks) if (l.grid && pieces[l.piece]) (S.get(l.piece) || S.set(l.piece, []).get(l.piece)).push(solid(pieces[l.piece].P, l.grid));
  for (const [name, list] of Object.entries(ORDER)) {
    const p = pieces[name], to = list.flatMap(k => S.get(k) || []); if (!p?.count || !to.length) continue; const { P, I } = p, at = k => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]], held = k => { let w = 0; for (let m = 0; m < 4; m++) if (p.B[k * 4 + m] === 'head') w += p.W[k * 4 + m]; return w > .9; }, known = new Map(), out = [], more = []; let any = false;
    const hit = q => to.some(s => inside(s, q, gap)), vertex = k => { let v = known.get(k); if (v === undefined) known.set(k, v = held(k) && P[k * 3 + 1] < from && hit(at(k))); return v; };
    const lo = [0, 1, 2].map(c => Math.min(...to.map(s => s.lo[c])) - .002), hi = [0, 1, 2].map(c => Math.max(...to.map(s => s.hi[c])) + .002), edges = new Map(), n = p.count;
    // a place on an edge: [a, b, t] of two places of the piece; kept once per edge, so neighbours share it
    const place = (a, b, t) => { more.push([a, b, t]); return n + more.length - 1; }, pos = k => k < n ? at(k) : (([a, b, t]) => mix(pos(a), pos(b), t))(more[k - n]), ins = k => k < n ? vertex(k) : hit(pos(k)), half = (a, b) => { const k = a < b ? a * 1e7 + b : b * 1e7 + a; let v = edges.get(k); if (v === undefined) edges.set(k, v = place(a, b, .5)); return v; };
    const cross_ = (a, b) => { const k = '' + Math.min(a, b) + '/' + Math.max(a, b); let v = edges.get(k); if (v === undefined) { let x = 0, y = 1; const A = pos(a), B = pos(b); for (let z = 0; z < 8; z++) { const m = (x + y) / 2; if (hit(mix(A, B, m))) y = m; else x = m; } edges.set(k, v = place(a, b, x)); } return v; }; // from a (outside) towards b (inside)
    const tri = (a, b, c, deep) => {
      const V = [a, b, c], q = V.map(pos), F = V.map(ins), k = F.filter(Boolean).length; if (k === 3) { any = true; return; } const L = Math.max(len(sub(q[0], q[1])), len(sub(q[1], q[2])), len(sub(q[2], q[0])));
      if (deep && L > .006 && (k || [[0, 1], [1, 2], [2, 0]].some(([x, y]) => hit(mix(q[x], q[y], .5))) || hit(mul(add(add(q[0], q[1]), q[2]), 1 / 3)))) { const x = half(a, b), y = half(b, c), z = half(c, a); any = true; tri(a, x, z, deep - 1); tri(x, b, y, deep - 1); tri(z, y, c, deep - 1); tri(x, y, z, deep - 1); return; }
      if (!k) { out.push(a, b, c); return; } any = true; const i = k === 1 ? F.indexOf(true) : F.indexOf(false), [o, r, s] = [V[i], V[(i + 1) % 3], V[(i + 2) % 3]]; if (k === 1) { const x = cross_(r, o), y = cross_(s, o); out.push(r, s, y, r, y, x); } else out.push(o, cross_(o, r), cross_(o, s));
    };
    for (let t = 0; t < I.length; t += 3) { const V = [I[t], I[t + 1], I[t + 2]], q = V.map(at); if (V[0] < (keep[name] || 0) || [0, 1, 2].some(c => q.every(v => v[c] < lo[c]) || q.every(v => v[c] > hi[c])) || q.some(v => v[1] > from) || !V.every(held)) out.push(...V); else tri(...V, 2); }
    if (any) p.cut = { I: out, more };
  }
}
