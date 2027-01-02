#!/usr/bin/env node
// Reads a finished character .glb without any 3D program and says what an engine would trip over.
//   node check_glb.mjs character.glb [character.json] [--json report.json]
// character.json holds what this character has to fulfil; every field is optional and what is missing is listed as "not checked".
// Everything is measured the way an engine shows the resting pose: every vertex goes through its bones first.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SIDES = ['Shoulder', 'UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot'];
export const REQUIRED = ['hips', 'spine', 'chest', 'neck', 'head', ...['left', 'right'].flatMap((s) => SIDES.map((b) => s + b))];
const PARENTS = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', Shoulder: 'chest', UpperArm: 'Shoulder', LowerArm: 'UpperArm', Hand: 'LowerArm', UpperLeg: 'hips', LowerLeg: 'UpperLeg', Foot: 'LowerLeg' };
const HOLDS = ['hips', 'head', ...['left', 'right'].flatMap((s) => ['UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot'].map((b) => s + b))];   // bones that must have a piece of the body to themselves
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TYPE = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] };

export function read(bytes) {
  const b = Buffer.from(bytes);
  if (b.length < 20 || b.toString('latin1', 0, 4) !== 'glTF' || b.readUInt32LE(4) !== 2) throw new Error('not a glTF 2.0 binary file');
  if (b.readUInt32LE(8) !== b.length) throw new Error(`the file says it has ${b.readUInt32LE(8)} bytes, it has ${b.length}: cut off on the way?`);
  let at = 12, g, bin = Buffer.alloc(0);
  while (at + 8 <= b.length) {
    const size = b.readUInt32LE(at), kind = b.readUInt32LE(at + 4), part = b.subarray(at + 8, at + 8 + size);
    if (kind === 0x4e4f534a) g = JSON.parse(part.toString('utf8')); else if (kind === 0x004e4942) bin = part;
    at += 8 + size;
  }
  const raw = (view, offset, type, count) => {
    const v = g.bufferViews[view], [T] = TYPE[type], from = (v.byteOffset ?? 0) + offset, n = count * T.BYTES_PER_ELEMENT;
    return new T(bin.buffer.slice(bin.byteOffset + from, bin.byteOffset + from + n));
  };
  const accessor = (i) => {
    const a = g.accessors[i], k = SIZE[a.type], [T, top] = TYPE[a.componentType], out = new Float64Array(a.count * k);
    if (a.bufferView !== undefined) {
      const stride = g.bufferViews[a.bufferView].byteStride ?? 0, tight = k * T.BYTES_PER_ELEMENT;
      if (stride && stride !== tight) for (let e = 0; e < a.count; e++) out.set(raw(a.bufferView, (a.byteOffset ?? 0) + e * stride, a.componentType, k), e * k);
      else out.set(raw(a.bufferView, a.byteOffset ?? 0, a.componentType, a.count * k));
    }
    if (a.sparse) {
      const s = a.sparse, idx = raw(s.indices.bufferView, s.indices.byteOffset ?? 0, s.indices.componentType, s.count), val = raw(s.values.bufferView, s.values.byteOffset ?? 0, a.componentType, s.count * k);
      idx.forEach((e, j) => { for (let c = 0; c < k; c++) out[e * k + c] = val[j * k + c]; });
    }
    if (a.normalized) for (let j = 0; j < out.length; j++) out[j] = Math.max(-1, out[j] / top);
    return out;
  };
  const bytesOf = (view) => { const v = g.bufferViews[view]; return bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength); };
  return { g, accessor, bytesOf };
}

const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
function local(n) {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], s = n.scale ?? [1, 1, 1], t = n.translation ?? [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1];
}

/** Edges that belong to one triangle only, and edges whose two triangles face opposite ways, after vertices at the same place are taken as one. */
function borders(P, I) {
  const id = new Map(), at = (e) => { const k = `${Math.round(P[e * 3] * 1e6)},${Math.round(P[e * 3 + 1] * 1e6)},${Math.round(P[e * 3 + 2] * 1e6)}`; let i = id.get(k); if (i === undefined) id.set(k, i = id.size); return i; }, seen = new Map();
  for (let e = 0; e < I.length; e += 3) { const t = [at(I[e]), at(I[e + 1]), at(I[e + 2])]; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], key = a < b ? `${a},${b}` : `${b},${a}`; const q = seen.get(key) ?? seen.set(key, [0, 0]).get(key); q[a < b ? 0 : 1]++; } }
  let open = 0, turned = 0; for (const [a, b] of seen.values()) if (a + b === 1) open++; else if (a + b === 2 && a !== 1) turned++; return { open, turned };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const n = Math.hypot(...a) || 1; return a.map((v) => v / n); }, less = (a, b) => a.map((v, k) => v - b[k]);

/** Around which of its own axes each hinge folds, and how far the limb leaves the plane of the fold when it is turned by 90 degrees around that axis alone. */
function folds(bone, turn) {
  const out = {};
  for (const s of ['left', 'right']) {
    const P = (k) => bone(s + k), row = ['Index', 'Middle', 'Ring', 'Little'].map((f) => P(`${f}Proximal`)).filter(Boolean), knuckles = row.length > 1 && [0, 1, 2].map((c) => row.reduce((q, v) => q + v[c], 0) / row.length), line = [];
    if (P('UpperArm') && P('LowerArm') && P('Hand')) line.push(['LowerArm', P('UpperArm'), P('LowerArm'), P('Hand'), [0, 0, 1]]);
    if (P('UpperLeg') && P('LowerLeg') && P('Foot')) line.push(['LowerLeg', P('UpperLeg'), P('LowerLeg'), P('Foot'), [0, 0, -1]]);
    if (knuckles && P('Hand')) { const palm = cross(less(knuckles, P('Hand')), less(row[0], row.at(-1))).map((v) => (s === 'left' ? v : -v)); for (const f of ['Index', 'Middle', 'Ring', 'Little']) if (P(`${f}Proximal`) && P(`${f}Intermediate`) && P(`${f}Distal`)) line.push([`${f}Intermediate`, P(`${f}Proximal`), P(`${f}Intermediate`), P(`${f}Distal`), palm]); }
    for (const [k, a, b, c, to] of line) {
      const u = unit(less(b, a)), v = unit(less(c, b)), hinge = unit(cross(u, to)), axes = turn(s + k), best = [0, 1, 2].sort((x, y) => Math.abs(dot(axes[y], hinge)) - Math.abs(dot(axes[x], hinge)))[0], sign = dot(axes[best], hinge) < 0 ? -1 : 1, x = axes[best].map((q) => q * sign);
      const ends = cross(x, v).map((q, e) => q + x[e] * dot(x, v)), off = (q) => Math.asin(Math.max(-1, Math.min(1, dot(q, hinge)))) * 180 / Math.PI; out[s + k] = { axis: `${sign < 0 ? '-' : '+'}${'XYZ'[best]}`, off: Math.abs(off(ends) - off(v)) };
    }
  }
  return out;
}

export function check(bytes, want = {}) {
  let fold = {}; const errors = [], notes = [], notChecked = [], { g, accessor, bytesOf } = read(bytes);
  const bad = (text) => errors.push(text), mm = (v) => `${(v * 1000).toFixed(1)} mm`;
  const limit = (name, value, test, text) => (value === undefined ? notChecked.push(name) : test(value) || bad(text(value)));
  if (g.extensionsRequired?.length) bad(`needs extensions that many engines lack: ${g.extensionsRequired.join(', ')}`);
  for (const i of [...(g.images ?? []), ...g.buffers]) if (i.uri && !i.uri.startsWith('data:')) bad(`refers to a file outside: ${i.uri}`);

  (g.images ?? []).forEach((i, k) => {
    if (i.bufferView === undefined) return; const b = bytesOf(i.bufferView), sign = b.subarray(0, 4).toString('hex');
    if (!(sign === '89504e47' && b.subarray(-12).toString('latin1').includes('IEND')) && !(sign.startsWith('ffd8ff') && b.subarray(-32).includes(Buffer.from('ffd9', 'hex'))) && !['52494646', 'ab4b5458'].includes(sign)) bad(`image ${i.name ?? k} is damaged or of an unknown kind`);
  });

  // bones
  const world = [], up = [], visit = (i, m, above) => { world[i] = mul(m, local(g.nodes[i])); up[i] = above; for (const c of g.nodes[i].children ?? []) visit(c, world[i], i); };
  for (const r of g.scenes[g.scene ?? 0].nodes) visit(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], undefined);
  const skins = g.skins ?? [], joints = [...new Set(skins.flatMap((k) => k.joints))], name = (i) => g.nodes[i].name, place = Object.fromEntries(joints.map((i) => [name(i), world[i].slice(12, 15)]));
  const renamed = want.bone_names ?? {}, plain = Object.fromEntries(Object.entries(renamed).map(([k, v]) => [v, k])), bone = (k) => place[renamed[k] ?? k];   // another naming: {"hips": "Hips", ...}
  const number = Object.fromEntries(joints.map((i) => [plain[name(i)] ?? name(i), i]));
  // where a vertex lands at rest: the same movement for every bone of a skin, or the resting pose isn't the bound pose
  const moves = skins.map((k) => {
    const inv = k.inverseBindMatrices === undefined ? null : accessor(k.inverseBindMatrices), all = k.joints.map((j, n) => (inv ? mul(world[j], Array.from(inv.subarray(n * 16, n * 16 + 16))) : world[j]));
    const size = Math.cbrt(Math.abs(all[0][0] * (all[0][5] * all[0][10] - all[0][6] * all[0][9]) - all[0][4] * (all[0][1] * all[0][10] - all[0][2] * all[0][9]) + all[0][8] * (all[0][1] * all[0][6] - all[0][2] * all[0][5])));
    let off = 0; for (const m of all) for (let e = 0; e < 16; e++) off = Math.max(off, Math.abs(m[e] - all[0][e]) / (e < 12 ? size || 1 : 1));
    if (!(off <= 1e-3)) bad(`the resting pose of the skeleton isn't the pose the mesh was bound in (off by ${off.toFixed(4)})`);
    return all[0];
  });
  if (!skins.length) bad('no skeleton');
  if (joints.filter((i) => up[i] === undefined || !joints.includes(up[i])).length > 1) bad('more than one skeleton');
  if (want.bones === undefined) notChecked.push('bones beyond the required ones');
  if (skins.length) {
    const missing = [...REQUIRED, ...(want.bones ?? [])].filter((k) => !bone(k)); if (missing.length) bad(`bones missing: ${missing.join(', ')}`);
    for (const k of REQUIRED) {
      const side = /^(left|right)/.exec(k)?.[0] ?? '', p = PARENTS[k.slice(side.length)], full = p && (/^[A-Z]/.test(p) ? side + p : p); if (!p || number[k] === undefined || number[full] === undefined) continue;
      let at = up[number[k]]; while (at !== undefined && at !== number[full]) at = up[at]; if (at === undefined) bad(`${k} doesn't hang on ${full}`);
    }
    const scaled = joints.filter((j) => (g.nodes[j].scale ?? [1, 1, 1]).some((s) => Math.abs(s - 1) > 1e-3)); if (scaled.length) bad(`bones with a scale of their own: ${scaled.map(name).join(', ')}`);
    const uneven = [[], []];
    for (const k of Object.keys(place)) {
      const own = plain[k] ?? k, other = own.startsWith('left') ? renamed[`right${own.slice(4)}`] ?? `right${own.slice(4)}` : null; if (!other) continue;
      if (!place[other]) { if (!(want.one_sided ?? []).includes(k)) bad(`${k} has no partner ${other}`); continue; }
      const d = Math.hypot(place[k][0] + place[other][0], place[k][1] - place[other][1], place[k][2] - place[other][2]); if (d > .001) (d > .01 && !(want.one_sided ?? []).includes(k) ? uneven[0] : uneven[1]).push(`${k} (${mm(d)})`);
    }
    uneven.forEach((l, i) => { if (l.length) [errors, notes][i].push(`not the mirror image of the other side: ${l.slice(0, 4).join(', ')}${l.length > 4 ? ` and ${l.length - 4} more` : ''}`); });
    if (bone('leftUpperArm') && bone('leftUpperArm')[0] <= 0) bad('left is on the wrong side: the left arm has to be at +X');
    const toe = bone('leftToes'), foot = bone('leftFoot'); if (toe && foot && toe[2] <= foot[2]) bad('the character has to face +Z');
    const hinge = folds(bone, (k) => { const m = world[number[k]]; return [0, 1, 2].map((c) => unit(m.slice(c * 4, c * 4 + 3))); }); fold = Object.fromEntries(Object.entries(hinge).map(([k, h]) => [k, h.axis]));
    const astray = Object.entries(hinge).filter(([, h]) => h.off > (want.max_fold_off_deg ?? 10)).map(([k, h]) => `${k} (${h.off.toFixed(0)} degrees)`);
    if (astray.length) (want.max_fold_off_deg === undefined ? notes : errors).push(`turned around one of its own axes this bends to the side instead of folding: ${astray.slice(0, 6).join(', ')}${astray.length > 6 ? ` and ${astray.length - 6} more` : ''}. The roll of the bone doesn't follow the joint`);
    limit('max_bones', want.max_bones, (v) => joints.length <= v, (v) => `${joints.length} bones, allowed are ${v}`);
  }

  // meshes
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], targets = {}; let tris = 0, verts = 0;
  const count = { nan: 0, negative: 0, normal: 0, flat: 0, turned: 0, loose: 0, sum: 0, uv: 0, seam: 0 }; let draws = 0, open = 0; const holds = {}, finite = (a) => { for (const v of a) if (!Number.isFinite(v)) { count.nan++; } };
  g.nodes.forEach((n, ni) => {
    if (n.mesh === undefined) return;
    const mesh = g.meshes[n.mesh]; if (n.skin === undefined) { let at = up[ni]; while (at !== undefined && !joints.includes(at)) at = up[at]; (at === undefined ? bad : (t) => notes.push(t))(`mesh "${n.name}" isn't bound to the skeleton${at === undefined ? '' : `, it hangs on ${name(at)} as a whole and is not checked`}`); return; }
    if (mesh.weights?.some((w) => w)) bad(`mesh "${n.name}" rests with an expression switched on`);
    const names = mesh.extras?.targetNames ?? []; draws += mesh.primitives.length;
    for (const p of mesh.primitives) {
      if ((p.mode ?? 4) !== 4) { bad(`mesh "${n.name}" is not made of plain triangles`); continue; }
      const M = moves[n.skin], turn = (v, w) => { const o = new Float64Array(v.length); for (let e = 0; e < v.length; e += 3) for (let c = 0; c < 3; c++) o[e + c] = M[c] * v[e] + M[4 + c] * v[e + 1] + M[8 + c] * v[e + 2] + w * M[12 + c]; return o; };
      const P = turn(accessor(p.attributes.POSITION), 1), N = p.attributes.NORMAL === undefined ? null : accessor(p.attributes.NORMAL), n3 = P.length / 3, I = p.indices === undefined ? Float64Array.from({ length: n3 }, (_, i) => i) : accessor(p.indices);
      const at = (e) => [P[e * 3], P[e * 3 + 1], P[e * 3 + 2]]; verts += n3; tris += I.length / 3;
      for (let e = 0; e < n3; e++) for (let c = 0; c < 3; c++) { const v = P[e * 3 + c]; lo[c] = Math.min(lo[c], v); hi[c] = Math.max(hi[c], v); }
      finite(P); if (N) finite(N);
      if (!N) bad(`mesh "${n.name}" has no normals`); else for (let e = 0; e < n3; e++) if (Math.abs(Math.hypot(N[e * 3], N[e * 3 + 1], N[e * 3 + 2]) - 1) > .02) count.normal++;
      const face = [0, 0, 0]; let against = 0;
      for (let e = 0; e < I.length; e += 3) { const [a, b, c] = [at(I[e]), at(I[e + 1]), at(I[e + 2])], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]); const f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        if (Math.hypot(...f) < 1e-12) count.flat++; else if (N && [0, 1, 2].reduce((s, c) => s + f[c] * (face[c] = [0, 1, 2].reduce((q, k) => q + M[c + 4 * k] * (N[I[e] * 3 + k] + N[I[e + 1] * 3 + k] + N[I[e + 2] * 3 + k]), 0)), 0) < 0) against++; }
      if (against > I.length / 6) (g.materials?.[p.material]?.doubleSided ? (t) => notes.push(`${t}; it is seen from both sides, so that may be meant`) : bad)(`mesh "${n.name}", material "${g.materials?.[p.material]?.name ?? '-'}": ${against} of ${I.length / 3} triangles are turned inside out`);
      const rim = borders(P, I); open += rim.open; count.turned += rim.turned;
      if (p.attributes.TEXCOORD_0 !== undefined) { const U = accessor(p.attributes.TEXCOORD_0); finite(U); for (const v of U) if (v < -.001 || v > 1.001) { count.uv++; } } else if (g.materials?.[p.material]?.pbrMetallicRoughness?.baseColorTexture) bad(`mesh "${n.name}" has a texture but no texture coordinates`);
      if (p.attributes.JOINTS_1 !== undefined) bad(`mesh "${n.name}": more than four bones per vertex`);
      if (p.attributes.WEIGHTS_0 === undefined) { bad(`mesh "${n.name}" has no weights`); continue; }
      const J = accessor(p.attributes.JOINTS_0), W = accessor(p.attributes.WEIGHTS_0), own = skins[n.skin].joints; finite(W);
      for (let e = 0; e < n3; e++) { const s = W[e * 4] + W[e * 4 + 1] + W[e * 4 + 2] + W[e * 4 + 3]; if (s < .01) count.loose++; else if (Math.abs(s - 1) > .01) count.sum++; for (let c = 0; c < 4; c++) { const w = W[e * 4 + c]; if (w < -1e-4) count.negative++; if (w > 1e-4 && J[e * 4 + c] >= own.length) count.loose++; else if (w > .5) { const h = holds[own[J[e * 4 + c]]] ??= { n: 0, at: [0, 0, 0] }; h.n++; for (let k = 0; k < 3; k++) h.at[k] += P[e * 3 + k]; } } }
      const D = (p.targets ?? []).map((t) => (t.POSITION === undefined ? new Float64Array(P.length) : turn(accessor(t.POSITION), 0))); D.forEach(finite);
      D.forEach((d, t) => {
        const o = (targets[names[t] ?? `#${t}`] ??= { most: 0, left: 0, right: 0, moved: 0 });
        for (let e = 0; e < n3; e++) { const s = Math.hypot(d[e * 3], d[e * 3 + 1], d[e * 3 + 2]); if (s > 1e-5) { o.moved++; o.most = Math.max(o.most, s); if (P[e * 3] > .001) o.left = Math.max(o.left, s); if (P[e * 3] < -.001) o.right = Math.max(o.right, s); } }
      });
      // vertices that were split for a texture seam have to move together, or the surface tears
      const first = new Map(), weight = (e) => { const m = {}; for (let c = 0; c < 4; c++) if (W[e * 4 + c]) m[J[e * 4 + c]] = (m[J[e * 4 + c]] ?? 0) + W[e * 4 + c]; return m; };
      for (let e = 0; e < n3; e++) {
        const key = at(e).map((v) => Math.round(v * 1e6)).join(), f = first.get(key); if (f === undefined) { first.set(key, e); continue; }
        const a = weight(e), b = weight(f); let d = 0; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) d = Math.max(d, Math.abs((a[k] ?? 0) - (b[k] ?? 0)));
        if (d > .02 || D.some((q) => Math.hypot(q[e * 3] - q[f * 3], q[e * 3 + 1] - q[f * 3 + 1], q[e * 3 + 2] - q[f * 3 + 2]) > 1e-4)) count.seam++;
      }
    }
  });
  const say = { nan: 'coordinates that are not numbers', negative: 'negative weights', normal: 'normals without length one', flat: 'triangles without area', turned: 'edges where one face looks out and its neighbour looks in', loose: 'vertices without a bone', sum: 'vertices whose weights don\'t add up to one', uv: 'texture coordinates outside 0..1', seam: 'vertices that share a place but not their weights or expressions: it tears there' };
  for (const k of Object.keys(say)) if (count[k]) bad(`${count[k]} ${say[k]}`);
  limit('ground', want.ground_mm ?? 2, (v) => Math.abs(lo[1]) * 1000 <= v, () => `the lowest point is at ${mm(lo[1])}, not on the ground`);
  if (!(hi[1] - lo[1] > .2 && hi[1] - lo[1] < 10)) bad(`it is ${(hi[1] - lo[1]).toFixed(3)} m tall: glTF counts in metres`);
  limit('height_m', want.height_m, (v) => hi[1] >= v[0] && hi[1] <= v[1], (v) => `height ${hi[1].toFixed(3)} m, expected ${v.join(' to ')}`);
  limit('max_triangles', want.max_triangles, (v) => tris <= v, (v) => `${tris} triangles, allowed are ${v}`);
  limit('max_draws', want.max_draws, (v) => draws <= v, (v) => `${draws} draw calls (mesh parts by material), allowed are ${v}`);

  // does every limb really hang on its own bone?
  const empty = [], far = [];
  for (const k of skins.length ? HOLDS : []) {
    const i = number[k], h = holds[i]; if (i === undefined) continue;
    if (!h) { empty.push(k); continue; }
    const c = h.at.map((v) => v / h.n), a = world[i].slice(12, 15), next = joints.filter((j) => up[j] === i && !/thumb/i.test(name(j))).map((j) => world[j].slice(12, 15)), b = next.length ? [0, 1, 2].map((q) => next.reduce((s, v) => s + v[q], 0) / next.length) : a;
    const d = b.map((v, q) => v - a[q]), t = Math.max(0, Math.min(1, d.reduce((s, v, q) => s + v * (c[q] - a[q]), 0) / (d.reduce((s, v) => s + v * v, 0) || 1))), away = Math.hypot(...c.map((v, q) => v - a[q] - d[q] * t));
    if (away > .12 * (hi[1] - lo[1])) far.push(`${k} (${mm(away)})`);
  }
  if (far.length) bad(`what hangs on these bones lies somewhere else: ${far.join(', ')}. Wrong weights?`);
  if (empty.length) bad(`nothing hangs mainly on: ${empty.join(', ')}`);
  limit('max_open_edges', want.max_open_edges, (v) => open <= v, (v) => `${open} open edges, allowed are ${v}: a hole, or a surface without an inside`);
  if (!(g.materials ?? []).some((m) => m.pbrMetallicRoughness?.baseColorTexture)) notes.push('no texture at all');

  // expressions
  if (want.expressions === undefined) notChecked.push('expressions');
  for (const k of want.expressions ?? []) if (!targets[k]) bad(`expression missing: ${k}`);
  for (const [k, t] of Object.entries(targets)) {
    if (t.most < 3.5e-4 * (hi[1] - lo[1])) bad(`expression "${k}" moves nothing (${mm(t.most)})`);
    if (t.most > (want.expression_reach_m ?? .06)) bad(`expression "${k}" throws a vertex ${mm(t.most)} away`);
    if (/left$/i.test(k) && t.right > 1e-4) bad(`expression "${k}" also moves the right side`);
    if (/right$/i.test(k) && t.left > 1e-4) bad(`expression "${k}" also moves the left side`);
  }
  return { ok: !errors.length, errors, notes, not_checked: notChecked, facts: { height_m: +hi[1].toFixed(4), width_m: +(hi[0] - lo[0]).toFixed(4), lowest_m: +lo[1].toFixed(5), triangles: tris, vertices: verts, bones: joints.length, folds_around: fold, open_edges: open, draws, materials: g.materials?.length ?? 0,
    expressions: Object.fromEntries(Object.entries(targets).map(([k, t]) => [k, { moved: t.moved, most_mm: +(t.most * 1000).toFixed(1) }])) } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), j = args.indexOf('--json'), out = j < 0 ? null : args.splice(j, 2)[1];
  if (!args.length) { process.stderr.write('usage: check_glb.mjs character.glb [character.json] [--json report.json]\n'); process.exit(2); }
  const r = check(readFileSync(args[0]), args[1] ? JSON.parse(readFileSync(args[1], 'utf8')) : {});
  if (out) writeFileSync(out, `${JSON.stringify(r, null, 2)}\n`);
  const { expressions, ...facts } = r.facts; process.stdout.write(`${JSON.stringify(facts)}\n${Object.entries(expressions).map(([k, v]) => `${k} ${v.most_mm}`).join(', ')}${Object.keys(expressions).length ? ' (mm)\n' : ''}`);
  for (const t of r.errors) process.stdout.write(`ERROR ${t}\n`); for (const t of r.notes) process.stdout.write(`note  ${t}\n`);
  if (r.not_checked.length) process.stdout.write(`not checked, no limit given: ${r.not_checked.join(', ')}\n`);
  process.stdout.write(r.ok ? 'The file is sound. That says nothing about how it looks.\n' : `${r.errors.length} error(s)\n`); process.exitCode = r.ok ? 0 : 1;
}
