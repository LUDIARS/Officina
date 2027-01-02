import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SKILL = join(dirname(fileURLToPath(import.meta.url)), '../.agents/skills/formula-character'), kit = (f) => import(pathToFileURL(join(SKILL, 'scripts/formkit', f)));
const { Builder, faceOf, colorsOf } = await kit('build.js'), P = await kit('params.js'), { value } = await kit('own.js'), { FaceMap, faceFix } = await kit('auto.js'), { bakeFace } = await kit('face2d.js'), { poseOf, solve, Sway, swung } = await kit('pose.js'), { rig } = await kit('rig.js'), { toGlb } = await kit('glb.js');
const { clean, compact, toText, fromText, set, get } = P, examples = readdirSync(join(SKILL, 'example')).filter((f) => f.endsWith('.json')), read = (f) => JSON.parse(readFileSync(join(SKILL, 'example', f), 'utf8')), b = new Builder();
const sound = (r, name) => { for (const p of r.pieces) { const n = p.pos.length / 3; assert.ok(n && [p.pos, p.nor, p.uv, p.aux].every((a) => a.every(Number.isFinite)), `${name} ${p.name}`); assert.ok(p.idx.every((i) => i < n), `${name} ${p.name} index`); for (let i = 0; i < n; i++) { const w = [0, 1, 2, 3].reduce((s, k) => s + p.weights[i * 4 + k], 0); assert.ok(Math.abs(w - 1) < .01, `${name} ${p.name} weight ${w}`); } assert.ok(p.joints.every((j) => j < r.bones.length)); } };

for (const file of examples) test(`${file}: nothing unknown in it, whole, posable, small`, () => {
  const left = [], m = clean(read(file), left), r = b.build(m); assert.deepEqual(left, []); sound(r, file); const fine = m.sculpt?.fine; assert.ok(r.tris < (fine ? 130000 : 80000), `${r.tris} triangles`); assert.ok(readFileSync(join(SKILL, 'example', file)).length < (fine ? 36000 : 24000));
  assert.deepEqual(clean(compact(m)), m); assert.deepEqual(fromText(toText(m)), m);
  for (const pose of ['stand', 'walk', 'think', 'bow']) { const q = solve(r, poseOf(r, { ...m, pose: { ...m.pose, pose } }, .3)); assert.ok(q.M.every(Number.isFinite), pose); }
  for (const q of rig(r)) { assert.ok(q.t.every(Number.isFinite) && Math.abs(Math.hypot(...q.q) - 1) < 1e-6, q.name); }
  const g = toGlb(r, m), d = new DataView(g.buffer); assert.equal(d.getUint32(0, true), 0x46546c67); assert.equal(d.getUint32(8, true), g.length); const j = JSON.parse(new TextDecoder().decode(g.subarray(20, 20 + d.getUint32(12, true)))); assert.equal(j.skins[0].joints.length, r.bones.length); assert.equal(j.meshes.length, r.pieces.length);
});

test('a young figure has no value for the chest and keeps to its range', () => {
  for (const f of examples.map(read).filter((m) => m.figure === 'young')) for (const body of [{ bust: 1 }, { bust: 1, hip: 1.2, waist: .84, thigh: 1.28, height: 1.9, heads: 8 }]) { const m = clean({ ...f, body: { ...f.body, ...body } }); assert.deepEqual(Object.keys(m.body).filter((k) => ['bust', 'chest', 'waist', 'hip', 'thigh'].includes(k)), []); assert.ok(m.body.height <= f.limits.height[1]); const shown = P.GROUPS[0].items.filter((i) => P.shown(m, 'body', i)).map((i) => i.k); assert.deepEqual(shown, ['height', 'build', 'shoulder']); }
});
test('an adult loses the value as soon as something makes the figure look younger', () => {
  const A = (o) => clean({ figure: 'adult', ...o, body: { bust: .8, ...o.body } }), bust = P.GROUPS[0].items.find((i) => i.k === 'bust'); assert.equal(A({}).body.bust, .8);
  for (const o of [{ body: { height: 1.5 } }, { body: { heads: 6 } }, { wear: { bottom: 'pleats', legs: 'knee' } }, { wear: { bottom: 'pleats', neck: 'ribbon' } }, { eye: { eyeSize: 1.2 } }, { face: { jaw: 1 }, eye: { type: 'maru' } }]) { const m = A(o); assert.ok(!('bust' in m.body), JSON.stringify(o)); assert.ok(!P.shown(m, 'body', bust)); }
});
test('every choice can be built', () => { for (const g of P.GROUPS) for (const i of g.items) for (const v of i.t === 'c' ? Object.keys(i.v) : i.t === 'b' ? [true, false] : []) sound(b.build(clean({ [g.id]: { [i.k]: i.num ? +v : v } })), `${g.id}.${i.k}=${v}`); });
test('wrong and unknown values do no harm', () => { const left = [], m = clean({ hair: { length: 'x', colour: 3 }, body: { height: 99 }, surface: { top: { color: 'red' } }, later: {} }, left); assert.equal(m.hair.length, clean({}).hair.length); assert.equal(m.body.height, 1.95); assert.match(m.surface.top.color, /^#/); assert.deepEqual(left, ['hair.colour']); for (const x of [null, 3, [], 'a']) assert.ok(clean(x).format); });
test('only what a change touches is made again', () => { const m = clean(read('courier.json')), a = b.build(m), c = b.build(set(m, 'hair', 'length', .7)), of = (r, n) => r.pieces.find((p) => p.name === n); assert.equal(of(a, 'outer'), of(c, 'outer')); assert.notEqual(of(a, 'hairBack'), of(c, 'hairBack')); const e = b.build(m), d = b.build(P.setPaint(m, null, { style: 'toon' })); assert.ok(d.pieces.every((p) => e.pieces.includes(p))); });
test('glasses and flowers stay when the clothes change', () => { let m = clean({ glasses: { type: 'brow' }, flower: { kind: 'rose', count: 2 } }); const g = b.build(m).pieces.filter((p) => /^glass|^lens/.test(p.name)).map((p) => p.pos); assert.equal(g.length, 3); m = set(set(m, 'wear', 'outer', 'coat'), 'wear', 'top', 'hoodie'); const r = b.build(m); assert.deepEqual(r.pieces.filter((p) => /^glass|^lens/.test(p.name)).map((p) => p.pos), g); assert.ok(r.pieces.some((p) => p.name.startsWith('flower_'))); });
test('paint, outline and shadow: a part with its own no longer follows the whole', () => {
  const part = [['setPaint', 'freePaint', 'surfaceOf', { style: 'real' }, { style: 'toon' }], ['setLine', 'freeLine', 'lineOf', { w: 2 }, { w: .5, out: 0 }], ['setShade', 'freeShade', 'shadeOf', { soft: .8 }, { soft: .1, depth: .2 }]];
  for (const [put, free, of, mine, whole] of part) { let m = P[put](clean({}), 'outer', mine); const was = JSON.stringify(P[of](m, 'outer')), others = part.filter((q) => q[2] !== of).map((q) => JSON.stringify(P[q[2]](m, 'outer'))); assert.deepEqual(others, part.filter((q) => q[2] !== of).map((q) => JSON.stringify(P[q[2]](clean({}), 'outer')))); m = P[put](m, null, whole); m = P.setPaint(m, null, { style: 'real' }); assert.equal(JSON.stringify(P[of](m, 'outer')), was, put); for (const k in whole) if (k !== 'style') assert.equal(P[of](m, 'top')[k], whole[k]); assert.deepEqual(fromText(toText(m)), m); m = P[free](m, 'outer'); if (of !== 'surfaceOf') assert.deepEqual(P[of](m, 'outer'), P[of](m, 'top')); else assert.equal(P[of](m, 'outer').own, false); }
});
test('own parts are data: settings appear, formulas are calculated and nothing is run', () => {
  const m = clean(read('stargazer.json')); assert.deepEqual(P.groupsFor(m).filter((g) => g.own).map((g) => g.id), ['own.stars', 'own.clasp']); assert.ok(!clean({}).parts); const n = (q) => b.build(q).pieces.filter((p) => p.name.startsWith('own_clasp')).length; assert.equal(n(m), 1); assert.equal(n(set(m, 'own.clasp', 'on', false)), 0); assert.equal(get(set(m, 'own.clasp', 'size', 9), 'own.clasp', 'size'), 2);
  assert.equal(value('2 * (3 + x) / 2 - -1', { x: 4 }), 8); for (const x of ['constructor(1)', 'globalThis', 'x.y', '[1]', 'a=>1', '`1`']) assert.equal(value(x, {}), 0, x); const bad = clean({ parts: [{ id: 'a', shapes: [{ f: 'plate', w: 'fetch("x")' }, { f: '__proto__' }] }, { id: '../x' }] }); assert.equal(bad.parts.length, 1); assert.deepEqual(bad.parts[0].shapes, [{ f: 'plate', slot: 'base' }]);
});
test('the face is corrected for the angle, and not at all when switched off', () => {
  const m = clean(read('adult.json')), r = b.build(m), map = new FaceMap(r.head, bakeFace(faceOf(m), colorsOf(m))); for (let y = -90; y <= 90; y += 10) { const q = faceFix(map, y, 0, m.auto); assert.ok(q.eyes.every((e) => e.width > .3 && e.width < 2 && Number.isFinite(e.shift)), `${y}`); const o = faceFix(map, y, 0, { ...m.auto, on: false }); assert.ok(o.eyes.every((e) => e.width === 1 && e.shift === 0), `off ${y}`); }
  const f = faceFix(map, 0, 0, m.auto); assert.ok(Math.abs(f.eyes[0].width - 1) < .02); assert.ok(faceFix(map, 45, 0, m.auto).eyes.some((e) => Math.abs(e.width - 1) > .05));
});
test('swinging hair comes to rest', () => { const m = clean({ hair: { style: 'twin', tailLength: 1 } }), r = b.build(m), w = new Sway(r), s = solve(r, poseOf(r, m, 0)); let o; for (let i = 0; i < 240; i++) o = w.step(s, 1 / 60); assert.ok(Object.values(o.turns).every((t) => t.every(Number.isFinite))); assert.equal(o.moving, false); });
test('a skirt swings and comes to rest, and stays with the legs when its swing is off', () => {
  const m = clean({ wear: { bottom: 'pleats' } }), r = b.build(m), names = r.bones.map((q) => q[0]).filter((n) => /^skirt\d_[12]$/.test(n)); assert.equal(names.length, 16); assert.ok(!b.build(clean({ wear: { bottom: 'pants' } })).bones.some((q) => q[0].startsWith('skirt')));
  const run = (o, n) => { const w = new Sway(r), q = clean({ ...m, swing: o }); let s, z; for (let i = 0; i < n; i++) { s = solve(r, poseOf(r, { ...q, pose: { ...q.pose, pose: i < 30 ? 'stand' : 'bow' } }, 0)); z = w.step(s, 1 / 60, P.swingOf(q)); } return { s, z, M: swung(r, s, z).M }; };
  const on = run({}, 40), off = run({ hair: false, skirt: false }, 40); assert.ok(on.M.every(Number.isFinite)); assert.ok(on.M.some((v, i) => Math.abs(v - on.s.M[i]) > .002)); assert.ok(off.M.every((v, i) => Math.abs(v - off.s.M[i]) < 1e-6)); assert.ok(!run({}, 400).z.moving);
});
test('hair and head kept as measured numbers: whole or left out, and still adjustable', () => {
  const f = read('stargazer.json'), m = clean(f); assert.ok(m.sculpt.jaw && m.sculpt.head && m.sculpt.hair); for (const bad of [{ jaw: [[0, 9, 0, 0]] }, { head: 'AAAA' }, { hair: { kind: 'bx', locks: 'AAAA' } }, { hair: { kind: 'b', locks: '<script>' } }, 7]) assert.ok(!clean({ ...f, sculpt: bad }).sculpt);
  const low = (q) => { let y = 9; for (const p of b.build(q).pieces) if (p.name === 'hairBack') for (let i = 1; i < p.pos.length; i += 3) y = Math.min(y, p.pos[i]); return y; }; assert.ok(low(set(m, 'hair', 'traceLength', .6)) > low(m) + .1); sound(b.build(set(m, 'hair', 'style', 'pony')), 'pony'); sound(b.build(clean({ ...f, sculpt: undefined })), 'without numbers');
});
test('a hanging arm does not carry the side of a jacket', () => {
  const r = b.build(clean({ pose: { rest: 75 }, wear: { outer: 'blazer' } })), p = r.pieces.find((q) => q.name === 'outer'), arm = r.bones.map((q) => /Arm$|Hand$/.test(q[0])), y0 = r.body.y.pit - .22 * r.body.h; let seen = 0;
  for (let i = 0; i < p.pos.length / 3; i++) if (p.pos[i * 3 + 1] < y0 && p.aux[i * 4 + 3] < 1) { seen++; for (let j = 0; j < 4; j++) if (arm[p.joints[i * 4 + j]]) assert.ok(p.weights[i * 4 + j] < .01); } assert.ok(seen > 100);
});
test('a raised arm leaves the side of the chest where it is, and no edge of the sleeve is torn', () => {
  for (const file of ['courier.json', 'stargazer.json']) {
    const m = clean(read(file)), r = b.build(m), B = r.body, s = solve(r, poseOf(r, { ...m, pose: { ...m.pose, pose: 'raise' } }, 1.3)).M, at = (p, v) => [0, 1, 2].map((e) => { let o = 0; for (let k = 0; k < 4; k++) { const j = p.joints[v * 4 + k] * 12 + e * 4; o += p.weights[v * 4 + k] * (s[j] * p.pos[v * 3] + s[j + 1] * p.pos[v * 3 + 1] + s[j + 2] * p.pos[v * 3 + 2] + s[j + 3]); } return o; });
    for (const p of r.pieces) if (['outer', 'top', 'arms'].includes(p.name)) for (let t = 0; t < p.idx.length; t += 3) for (const [x, y] of [[0, 1], [1, 2], [2, 0]]) {
      const i = p.idx[t + x], j = p.idx[t + y], l = Math.hypot(...[0, 1, 2].map((e) => p.pos[i * 3 + e] - p.pos[j * 3 + e])), h = p.pos[i * 3 + 1]; if (l < .002 || h > B.y.pit || h < B.J.chest[1] - .06 * B.h) continue;
      const u = at(p, i), v = at(p, j), k = Math.hypot(...u.map((q, e) => q - v[e])) / l; assert.ok(k < 3.4, `${file} ${p.name} ${k}`); }
    const q = [B.J.upperArm[0] * .86, B.J.upperArm[1] - .11 * B.h, B.centreZ(B.J.upperArm[1] - .11 * B.h)], w = B.skinW(q).filter(([n]) => /Arm/.test(n)).reduce((o, [, x]) => o + x, 0); assert.ok(w < .45, `${file} ${w}`);
  }
});
test('the table of values is the one the program has', () => { const r = spawnSync(process.execPath, [join(SKILL, 'scripts/list.mjs')], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout.trim(), readFileSync(join(SKILL, 'references/parameters.md'), 'utf8').replace(/\r\n/g, '\n').trim()); });
test('the page is one file with everything inside', () => { const d = mkdtempSync(join(tmpdir(), 'fc-')); try { const out = join(d, 'a.html'), r = spawnSync(process.execPath, [join(SKILL, 'scripts/page.mjs'), out, ...examples.map((f) => join(SKILL, 'example', f))], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const h = readFileSync(out, 'utf8'); assert.ok(h.length < 780000); assert.doesNotMatch(h, /(src|href)=|https?:/); const map = JSON.parse(/<script type="importmap">(.*?)<\/script>/s.exec(h)[1]).imports; for (const k in map) for (const q of Buffer.from(map[k].split(',')[1], 'base64').toString().matchAll(/from\s*['"]([^'"]+)/g)) assert.ok(map[q[1]], q[1]); } finally { rmSync(d, { recursive: true }); } });

// ---- movements, glasses made elsewhere, seams ----
const { movesOf, WALKS, played } = await kit('moves.js'), people = examples.map((f) => { const m = clean(read(f)); return [f, m, b.build(m)]; }), posed = (m, r, pose, t, more = {}) => solve(r, poseOf(r, { ...m, pose: { ...m.pose, ...more, pose } }, t));
const spot = (r, q, name) => { const i = r.index[name], p = r.bones[i][2], M = q.M.subarray(i * 12, i * 12 + 12); return [0, 1, 2].map((k) => M[k * 4] * p[0] + M[k * 4 + 1] * p[1] + M[k * 4 + 2] * p[2] + M[k * 4 + 3]); };
test('every movement is whole at any time and without one, and stays near the ground', () => {
  for (const [f, m, r] of people) for (const id of Object.keys(movesOf(m))) for (const t of [null, 0, .4, .9, 1.7, 3.3]) { const q = posed(m, r, id, t); assert.ok(q.M.every(Number.isFinite), `${f} ${id} ${t}`); const low = Math.min(...['leftFoot', 'rightFoot'].map((n) => spot(r, q, n)[1])), rest = r.bones[r.index.leftFoot][2][1]; assert.ok(Math.abs(low - rest) < .05 * r.height, `${f} ${id} ${t}: ankle ${low} at rest ${rest}`); }
});
test('a walk: the standing foot does not slide, and each manner has its own width', () => {
  const [, m, r] = people[0], width = {}; for (const walk of Object.keys(WALKS)) { const S = []; for (let i = 0; i < 40; i++) S.push(['leftToes', 'rightToes'].map((n) => spot(r, posed(m, r, 'walk', i / 30, { walk }), n))); const low = Math.min(...S.flat().map((p) => p[1])); let speed = []; for (let i = 1; i < 40; i++) for (const k of [0, 1]) if (S[i][k][1] < low + .002 && S[i - 1][k][1] < low + .002) speed.push((S[i - 1][k][2] - S[i][k][2]) * 30); const mid = speed.reduce((a, v) => a + v, 0) / speed.length; assert.ok(speed.length > 6 && mid > 0 && speed.every((v) => Math.abs(v - mid) < .12 * mid), `${walk} ${mid}`); width[walk] = S.reduce((a, p) => a + p[0][0] - p[1][0], 0) / S.length; }
  assert.ok(width.graceful < width.plain && width.plain < width.broad, JSON.stringify(width));
});
test('sitting down: the hips go to the height of the knees, the feet stay, the lap is covered by a skirt', () => {
  for (const [f, m, r] of people) { const a = posed(m, r, 'stand', 0), q = posed(m, r, 'sit', null), hip = spot(r, q, 'leftUpperLeg')[1], knee = spot(r, q, 'leftLowerLeg')[1]; assert.ok(Math.abs(hip - knee) < .06 * r.height, `${f} ${hip} ${knee}`); const d = spot(r, q, 'leftFoot').map((v, i) => v - spot(r, a, 'leftFoot')[i]); assert.ok(Math.hypot(...d) < .05 * r.height, `${f} ${d}`); }
});
test('a step of no time changes nothing and breaks nothing', () => {
  for (const [f, m, r] of people) { const w = new Sway(r), q = posed(m, r, 'bow', .5); let o; for (let i = 0; i < 20; i++) o = w.step(q, 1 / 60, P.swingOf(m)); const a = swung(r, q, o).M.slice(), z = swung(r, q, w.step(q, 0, P.swingOf(m))).M; assert.ok(z.every(Number.isFinite), f); assert.ok(z.every((v, i) => Math.abs(v - a[i]) < 1e-4), f); const first = new Sway(r).step(q, 0, P.swingOf(m)); assert.ok(swung(r, q, first).M.every(Number.isFinite), f); }
});
test('straps face outward', () => {
  const m = clean(read('courier.json')), out = (p) => { let s = 0; const n = p.pos.length / 3; for (let k = 0; k < p.idx.length; k += 3) { const [A, B, C] = [0, 1, 2].map((j) => p.pos.slice(p.idx[k + j] * 3, p.idx[k + j] * 3 + 3)), u = B.map((v, i) => v - A[i]), v = C.map((x, i) => x - A[i]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; s += c.reduce((t, x, i) => t + x * p.nor[p.idx[k] * 3 + i], 0); } return n && s > 0; };
  const r = b.build(m), strap = r.pieces.find((p) => /^own_.*strap$/.test(p.name)); assert.ok(strap && out(strap)); let s = 0; for (let i = 0; i < strap.pos.length; i += 3) s += strap.pos[i] * strap.nor[i] + strap.pos[i + 2] * strap.nor[i + 2]; assert.ok(s > 0); const t = b.build(clean({ wear: { shoes: 'strap' } })).pieces.find((p) => p.name === 'strapbutton'); assert.ok(t && out(t));
});
test('movements of a model: numbers only, kept, played, and a wrong one is left out', () => {
  const pack = (a) => Buffer.from(Int16Array.from(a).buffer).toString('base64'), q = { id: 'nod', name: 'うなずく', once: true, times: [0, .5, 1], bones: ['head'], turns: pack([0, 0, 0, 2000, 0, 0, 0, 0, 0]), hips: pack([0, 0, 0, 0, -50, 0, 0, 0, 0]) }, x = { ...read(examples[0]), moves: [q, { ...q, id: 'bad', turns: 'AAAA' }, { ...q, id: 'late', times: [0, 2, 1] }, { ...q, id: 'X;1' }], pose: { pose: 'nod' } }, m = clean(x), r = b.build(m);
  assert.deepEqual(m.moves.map((v) => v.id), ['nod']); assert.equal(m.pose.pose, 'nod'); assert.equal(movesOf(m).nod, 'うなずく'); assert.deepEqual(clean(compact(m)), m); assert.deepEqual(fromText(toText(m)), m); const o = played(m.moves[0], r, .5); assert.ok(Math.abs(o.up[1] + .005 * r.body.h) < 1e-6); assert.ok(o.R.head[5] < 0 && posed(m, r, 'nod', .25).M.every(Number.isFinite));
});
test('glasses can come from another program, by the name and values in the model', () => {
  let seen; const mine = new Builder({ glasses: (frame, face, Made) => { seen = [frame, face]; return frame.id === 'mine' ? [new Made('glasses', 'glasses', 'head', { pos: [0, 1, .1, .01, 1, .1, 0, 1.01, .1], nor: [0, 0, 1, 0, 0, 1, 0, 0, 1], idx: [0, 1, 2] }, { base: '#222222' })] : null; } }), m = clean({ glasses: { type: 'none', frame: { id: 'mine', p: { size: 1.1 } } } });
  assert.ok(P.wearsGlasses(m)); assert.deepEqual(fromText(toText(m)), m); const r = mine.build(m), g = r.pieces.filter((p) => p.name === 'glasses'); assert.equal(g.length, 1); assert.equal(g[0].idx.length, 3); assert.equal(seen[0].p.size, 1.1); assert.ok(seen[1].wide > 0 && seen[1].side(seen[1].ear[2]) > 0 && Number.isFinite(seen[1].front(0, seen[1].eye[1]))); sound(r, 'made'); assert.ok(b.build(m).pieces.every(Boolean));
});
test('seams lie on the cloth as strips of two corners a step, and can be left out', () => {
  for (const [f, m, r] of people) { const S = r.pieces.filter((p) => p.opt.seam); assert.ok(S.length, f); for (const p of S) { const c = r.pieces.find((q) => q.name === p.opt.of); assert.ok(c && c.slot === p.slot && p.pos.length % 6 === 0); let far = 0; for (let i = 0; i < p.pos.length; i += 30) { let d = 9; for (let k = 0; k < c.pos.length; k += 3) d = Math.min(d, Math.hypot(p.pos[i] - c.pos[k], p.pos[i + 1] - c.pos[k + 1], p.pos[i + 2] - c.pos[k + 2])); far = Math.max(far, d); } assert.ok(far < .03 * r.height, `${f} ${p.name} ${far}`); } assert.equal(b.build(set(m, 'wear', 'seams', 'none')).pieces.filter((p) => p.opt.seam).length, 0); }
  const count = (v) => b.build(clean({ wear: { outer: 'blazer', seams: v } })).pieces.filter((p) => p.opt.seam).reduce((s, p) => s + p.pos.length, 0); assert.ok(count('stitch') > count('line'));
});
const moved = (r, q, p, i) => { const o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const v = p.weights[i * 4 + k]; if (!v) continue; const M = q.M.subarray(p.joints[i * 4 + k] * 12); for (let a = 0; a < 3; a++) o[a] += v * (M[a * 4] * p.pos[i * 3] + M[a * 4 + 1] * p.pos[i * 3 + 1] + M[a * 4 + 2] * p.pos[i * 3 + 2] + M[a * 4 + 3]); } o[1] += r.lift; return o; };
test('the shoe itself: never in the ground, still while it stands, clear of the ground until it lands', () => {
  for (const [f, m, r] of people) { const P = r.pieces.filter((p) => /^(soles|shoes)$/.test(p.name)), pick = P.flatMap((p) => [...Array(p.pos.length / 3).keys()].filter((i) => p.pos[i * 3] > 0 && p.pos[i * 3 + 1] < .02).map((i) => [p, i])); for (const walk of Object.keys(WALKS)) { const T = 120 / WALKS[walk].pace, N = 90, way = []; for (let t = 0; t <= N; t++) { const q = posed(m, r, 'walk', t / N * T, { walk }); way.push(pick.map(([p, i]) => moved(r, q, p, i))); }
    let low = 9, side = 0; const free = []; for (let t = 1; t <= N; t++) { const floor = Math.min(...way[t].map((o) => o[1])); low = Math.min(low, floor); const on = way[t].map((o, i) => [o, way[t - 1][i]]).filter(([a, b]) => a[1] < .001 && b[1] < .001); for (const [a, b] of on) side = Math.max(side, Math.abs(a[0] - b[0])); if (way[t].reduce((s, o, i) => s + o[2] - way[t - 1][i][2], 0) > 0) free.push(floor); }
    assert.ok(low > -.001, `${f} ${walk} ${low} in the ground`); assert.ok(side < .001, `${f} ${walk} slips ${side}`); const mid = free.slice(2, -3); assert.ok(free.length > 15 && Math.min(...mid) > .005, `${f} ${walk} drags ${free.map((v) => (v * 1000).toFixed(0))}`); } }
});
test('sitting: a skirt lies over both thighs close to the knee, on the way down as well', () => {
  const list = [...people.filter(([, m, r]) => r.skirt && (m.wear.top === 'dress' || m.wear.outer !== 'coat')), ...[.25, .4, .6].map((v) => { const m = clean({ figure: 'young', wear: { bottom: 'pleats', bottomLength: v } }); return ['pleats ' + v, m, b.build(m)]; })]; assert.ok(list.length > 3);
  for (const [f, m, r] of list) for (const t of [1, null]) { const q = posed(m, r, 'sit', t), p = r.pieces.find((v) => v.name === (m.wear.top === 'dress' ? 'top' : 'bottom')), A = ['left', 'right'].map((s) => spot(r, q, s + 'UpperLeg')), K = ['left', 'right'].map((s) => spot(r, q, s + 'LowerLeg')), legs = r.pieces.filter((v) => /^(base|legs|legwear)$/.test(v.name)), pts = []; for (let i = 0; i < p.pos.length / 3; i++) if (p.pos[i * 3 + 2] > 0) pts.push(moved(r, q, p, i));
    const front = Math.max(...pts.filter((o) => Math.abs(o[0]) < .03).map((o) => o[2])), share = (front - A[0][2]) / (K[0][2] - A[0][2]); assert.ok(share > (/0.25/.test(f) ? .7 : .85), `${f} ${t} covers ${share}`);
    for (const l of legs) for (let i = 0; i < l.pos.length / 3; i += 3) { const o = moved(r, q, l, i); if (o[2] > A[0][2] + .8 * (K[0][2] - A[0][2]) || o[2] < A[0][2] || Math.abs(o[0]) > .09 * r.body.h / 1.6) continue; const over = Math.max(...pts.filter((c) => Math.hypot(c[0] - o[0], c[2] - o[2]) < .022).map((c) => c[1])); if (over > -9) assert.ok(over > o[1] - .004, `${f} ${t} ${l.name} shows at ${o.map((v) => v.toFixed(3))}, cloth ${over}`); } }
});
test('the places of the parts of a face: one panel, values where they were, and the skin goes with the drawing', () => {
  const m = clean(read('stargazer.json')), r0 = b.build(m), G = P.groupsFor(m).find((g) => g.id === 'place'), skin = (r) => r.pieces.find((p) => p.name === 'head'), plain = JSON.stringify(compact(m)), front = (r, x, y) => r.head.faceZ(x, y);
  assert.equal(G.items.length, 16); assert.ok(!('place' in m) && !plain.includes('"place"'));
  for (const i of G.items) {
    const own = P.item(i.g, i.k); assert.ok(own, i.k); assert.equal(P.home('place', i.k), i.g); assert.ok(!P.shown(m, i.g, own) && P.shown(m, 'place', i)); // shown once
    for (const v of P.range(m, 'place', i)) { const q = set(m, 'place', i.k, v); assert.equal(get(q, i.g, i.k), v); assert.equal(get(q, 'place', i.k), v); sound(b.build(q), i.k + ' ' + v); assert.equal(JSON.stringify(compact(set(q, 'place', i.k, get(m, 'place', i.k)))), plain); }
  }
  assert.deepEqual(skin(b.build(m)).pos, skin(r0).pos); assert.equal(b.build(m).head.at, null);
  const U = 1.12 / 2048, tip = (r) => { let y = 0, z = -9; for (let v = -.24; v < -.09; v += .002) if (front(r, 0, v) > z) { z = front(r, 0, v); y = v; } return y; }, low = b.build(set(m, 'place', 'noseL', 1.2)); assert.ok(tip(low) < tip(r0) - .02, 'the nose itself goes down');
  const side = b.build(set(m, 'place', 'noseX', 60)); assert.ok(front(side, 60 * U, -.16) > front(side, -60 * U, -.16) + .004, 'and to her left');
  assert.ok(front(b.build(set(m, 'place', 'ez', 30)), .18, 0) > front(r0, .18, 0) + .012); assert.ok(front(b.build(set(m, 'place', 'mz', -40)), 0, -.258) < front(r0, 0, -.258) - .015);
  const ears = (r) => r.pieces.find((p) => p.name === 'ears'), mid = (p, k) => p.pos.reduce((s, v, i) => i % 3 === k ? s + v : s, 0) / (p.pos.length / 3), q = clean({ ...read('courier.json') }), e0 = ears(b.build(q)), e1 = ears(b.build(set(set(q, 'place', 'earY', -60), 'place', 'earZ', -60))); assert.ok(mid(e1, 1) > mid(e0, 1) + .005 && mid(e1, 2) < mid(e0, 2) - .005);
  const jaw = (r) => Math.min(...skin(r).pos.filter((v, i) => i % 3 === 1 && skin(r).pos[i + 1] > .25 * r.head.H)); assert.ok(Math.abs(jaw(b.build(set(m, 'place', 'my', 400))) - jaw(r0)) < 2e-4, 'the chin stays');
});
test('glasses stay clear of a face whose parts were moved', () => {
  for (const f of ['courier.json', 'stargazer.json']) { let m = clean({ ...read(f), glasses: { type: 'boston' } }); for (const [k, v] of Object.entries({ ey: 70, gap: 270, ez: -30, noseL: .78, noseH: 1.8, noseX: 60 })) m = set(m, 'place', k, v); const r = b.build(m), H = r.head; for (const p of r.pieces) if (/^(glasses|lens)$/.test(p.name)) for (let i = 0; i < p.pos.length; i += 3) { const x = p.pos[i] / H.H, y = (p.pos[i + 1] - H.eyeY) / H.H, z = (p.pos[i + 2] - H.z0) / H.H; if (Math.abs(x) < .25 && z > .2) assert.ok(z > H.faceZ(x, y), `${f} ${p.name} ${x} ${y}`); } }
});
test('a traced head says where its eyes and mouth lay', () => {
  const s = read('stargazer.json'), at = { gap: -12, my: 41.2 }, m = clean({ ...s, eye: { ...s.eye, gap: 310 }, mouth: { ...s.mouth, my: 511.2 }, sculpt: { ...s.sculpt, at: { ...at, later: 3, ey: 'x' } } }); assert.deepEqual(m.sculpt.at, at); assert.equal(b.build(m).head.at, null); assert.deepEqual(clean(fromText(toText(m))).sculpt.at, at); assert.ok(b.build(set(m, 'place', 'my', 480)).head.at.mouth.dy > .01);
});
const spots = (r, f = () => true) => r.locks.filter(f).map((l) => [l.id, ...[...l.mid, ...l.tip].map((v) => +v.toFixed(5))].join()).join(' '), vertex = (r) => r.pieces.filter((p) => /^hair/.test(p.name)).map((p) => [p.name, p.pos.reduce((s, v, i) => s + v * (i % 101 + 1), 0)].join()).join(' ');
test('hair: every style is whole at both ends of its settings, and no lock has the name of another', () => {
  for (const f of ['stargazer.json', 'courier.json']) for (const style of Object.keys(P.item('hair', 'style').v)) { const m = set(clean(read(f)), 'hair', 'style', style), ids = (r) => assert.equal(new Set(r.locks.map((l) => l.id)).size, r.locks.length, `${f} ${style}`); for (const v of [{}, { fit: 0, many: 2.5, bend: 1, wide: 1.8 }, { fit: 1, many: .5, bend: -1, gap: 1, twist: 1 }]) { let q = m; for (const k in v) q = set(q, 'hair', k, v[k]); const r = b.build(q); sound(r, `${f} ${style} ${JSON.stringify(v)}`); ids(r); } }
});
test('hair: a tight fit lies closer than a loose one and not inside the head', async () => {
  const { Lay } = await kit('locks.js'), m = clean(read('stargazer.json')), far = (fit) => { const r = b.build(set(m, 'hair', 'fit', fit)), l = new Lay(b.keep.hair.v); let s = 0, n = 0, low = 9; for (const p of r.pieces) if (p.name === 'hairBack') for (let i = 0; i < p.pos.length; i += 3) { const q = [p.pos[i], p.pos[i + 1], p.pos[i + 2]]; if (q[1] < r.head.eyeY) continue; const d = l.head(q).d; s += d; n++; low = Math.min(low, d); } return [s / n, low]; }, [a, la] = far(0), [c] = far(.5), [d, ld] = far(1); assert.ok(a > c + .005 && c > d, `${a} ${c} ${d}`); assert.ok(la > -.03 && ld > -.03, `${la} ${ld}`);
});
test('hair: a style gives its values back, and the one before is as it was', () => {
  const f = clean(read('courier.json')), h = vertex(b.build(f)); let m = set(set(set(f, 'hair', 'style', 'bob'), 'hair', 'split', 9), 'hair', 'fit', .8); assert.equal(m.hair.split, f.hair.split); const bob = vertex(b.build(m)); m = set(m, 'hair', 'style', 'wolf'); assert.equal(get(m, 'hair', 'split'), 17); assert.equal(get(m, 'hair', 'fit'), .8); m = set(m, 'hair', 'style', 'bob'); assert.equal(vertex(b.build(m)), bob); assert.equal(vertex(b.build(set(set(m, 'hair', 'style', 'traced'), 'hair', 'fit', .5))), h); assert.equal(vertex(b.build(clean(JSON.parse(JSON.stringify(compact(m)))))), bob);
});
test('hair: a place that was touched no longer follows the whole, until it is freed', () => {
  for (const style of ['traced', 'bob']) for (const a of ['bangs', 'left', 'rear']) { const g = 'area.' + a, of = (l) => l.area === a, m = set(clean(read('stargazer.json')), 'hair', 'style', style), h = vertex(b.build(m)), t = set(m, g, 'wide', 1.3), s = spots(b.build(t), of); let q = t; for (const [k, v] of Object.entries({ fit: .9, many: 1.8, bend: .5, traceLength: .7, sideLength: .5, length: .3, split: 9 })) q = set(q, 'hair', k, v); assert.equal(spots(b.build(q), of), s, `${style} ${a}`); assert.notEqual(spots(b.build(q)), spots(b.build(t))); assert.equal(vertex(b.build(P.free(t, g))), h); const c = compact(t), flat = { ...c, [g]: c.area[a] }; delete flat.area; assert.deepEqual(clean(flat), t); }
});
test('hair: one lock is changed, kept, taken away, copied and freed', () => {
  for (const style of ['traced', 'down']) for (const many of [1, 1.7, .6]) { const m = set(set(clean(read('stargazer.json')), 'hair', 'style', style), 'hair', 'many', many), r = b.build(m), h = vertex(r), L = r.locks.filter((l) => l.area === 'rear'), l = L[L.length >> 1], g = 'lock.' + l.id, me = (x) => b.build(x).locks.find((q) => q.id === l.id), t = set(m, g, 'len', 1.3, l); assert.ok(me(t).tip[1] < l.tip[1] - .02, `${style} ${many}`); assert.equal(b.build(t).locks.length, r.locks.length); const tip = me(t).tip; for (const [k, v] of Object.entries({ fit: .9, bend: 1, gap: 1, ...(style === 'traced' ? { many: 2.3 } : {}) })) assert.ok(me(set(t, 'hair', k, v)).tip.every((v, i) => Math.abs(v - tip[i]) < 1e-3), `${style} ${many} ${k}`); assert.equal(b.build(set(t, g, 'off', true)).locks.length, r.locks.length - 1); const [n, v] = P.another(t, l), two = clean({ ...t, [n]: v }); assert.equal(b.build(two).locks.length, r.locks.length + 1); assert.equal(vertex(b.build(P.free(t, g))), h); assert.deepEqual(clean(JSON.parse(JSON.stringify(compact(two)))), two); }
  const bad = clean({ lock: { 'a b': { len: 1 }, tracedK3: { len: 99, n: 1e9, later: 1 }, add1: {} }, area: { foot: { fit: 1 }, rear: { fit: 'x' } }, worn: { later: {} } }); assert.deepEqual(bad.lock, { tracedK3: { len: 1.8 } }); assert.equal(bad.area, undefined); assert.equal(bad.worn, undefined);
});
test('hair: another style is as wide as the hair the model was drawn with', () => {
  const width = (r) => [.42, .25, .15].map((y) => { let w = 0; const Y = r.head.eyeY + y * r.head.H; for (const p of r.pieces) if (/^hair(Bangs|Sides|Back)$/.test(p.name)) for (let i = 0; i < p.pos.length; i += 3) if (Math.abs(p.pos[i + 1] - Y) < .04 * r.head.H) w = Math.max(w, Math.abs(p.pos[i])); return w / r.head.H; });
  for (const f of ['stargazer.json', 'courier.json']) { const m = clean(read(f)), now = width(b.build(m)); for (const style of ['short', 'bob', 'medium', 'wolf', 'ponyHigh', 'halftwin']) width(b.build(set(m, 'hair', 'style', style))).forEach((w, i) => assert.ok(w > now[i] - .04, `${f} ${style} ${i}: ${w.toFixed(3)} for ${now[i].toFixed(3)}`)); }
});
test('hair: a tight fit closes the gaps between the bangs', () => {
  const open = (fit) => { const r = b.build(set(clean(read('courier.json')), 'hair', 'fit', fit)), { H, eyeY } = r.head, n = 120, hit = new Uint8Array(n), Y = eyeY + .26 * H, X = .26 * H; // a level line across the forehead, and where hair crosses it
    for (const p of r.pieces) if (/^hair(Bangs|Sides)$/.test(p.name)) for (let i = 0; i < p.idx.length; i += 3) { const T = [0, 1, 2].map((k) => p.idx[i + k] * 3), x = []; if (T.some((t) => p.pos[t + 2] < 0)) continue; for (let k = 0; k < 3; k++) { const u = T[k], v = T[(k + 1) % 3], a = p.pos[u + 1] - Y, c = p.pos[v + 1] - Y; if (a * c < 0) x.push(p.pos[u] + (p.pos[v] - p.pos[u]) * a / (a - c)); } if (x.length === 2) for (let q = 0; q < n; q++) { const at = -X + 2 * X * q / (n - 1); if (at >= Math.min(...x) && at <= Math.max(...x)) hit[q] = 1; } }
    return hit.reduce((s, v) => s - v, n); };
  assert.ok(open(1) < open(.5) * .5, `${open(1)} open places for ${open(.5)}`);
});
test('hair: a lock that is combed to a tie can be chosen, changed and taken away', () => {
  for (const style of ['ponyHigh', 'twin', 'halftwin', 'bun']) { const m = set(clean(read('courier.json')), 'hair', 'style', style), r = b.build(m), C = r.locks.filter((l) => l.area === 'rear' && /C\d+$/.test(l.id)), l = C[C.length >> 1], g = 'lock.' + l.id, n = r.locks.length; assert.ok(C.length > 6, style);
    const item = (k) => P.GROUPS.find((x) => x.id === 'lock')?.items.find((i) => i.k === k) || P.item('lock.x', k); assert.ok(P.shown(m, g, item('wide')) && !P.shown(m, g, item('len')), style);
    assert.equal(b.build(set(m, g, 'off', true, l)).locks.length, n - 1, style); const [add, v] = P.another(m, l); assert.equal(b.build(clean({ ...m, [add]: v })).locks.length, n + 1, style); const w = b.build(set(m, g, 'wide', 1.5, l)); assert.notEqual(vertex(w), vertex(r)); sound(w, style); }
});
test('hair: what shows between locks of tied hair is outer hair, and curls turn together', () => {
  for (const f of ['stargazer.json', 'courier.json']) { const m = clean(read(f)); for (const style of ['pony', 'twin', 'sidetail', 'buns', 'braids', 'ponyLow', 'rolls']) assert.ok(!b.build(set(m, 'hair', 'style', style)).pieces.some((p) => p.name === 'hairInner'), `${f} ${style}`); // the dark inside is a piece of its own
    const c = set(m, 'hair', 'style', 'curly'), rear = (r) => r.locks.filter((l) => l.area === 'rear'), H = b.build(c).head.H, A = rear(b.build(c)).map((l) => l.mid), B = rear(b.build(set(c, 'hair', 'wave', 0))).map((l) => l.mid), d = A.map((p, i) => Math.hypot(p[0] - B[i][0], p[2] - B[i][2]) / H); assert.ok(Math.max(...d) > .03, `${f} ${d}`);
    for (let i = 1; i < d.length; i++) assert.ok(Math.abs(d[i] - d[i - 1]) < .06, `${f} ${i} ${d}`); }
});
test('a hat fits over the hair under it', () => {
  const top = (v, n) => { let m = set(set(clean(read('stargazer.json')), 'items', 'hat', 'cap'), 'hair', 'style', 'bob'); m = set(m, 'hair', 'fit', v); const q = b.build(m).pieces.find((p) => p.name === n); return q.pos.reduce((a, v, i) => i % 3 === 1 ? Math.max(a, v) : a, 0); }; for (const v of [0, .5, 1]) assert.ok(top(v, 'hat') > top(v, 'hairBack'), `${v}`);
});

test('a mesh for real light: every side of a lock and of the face looks where its triangles look', async () => {
  const { trueSides } = await kit('mesh.js'); for (const file of ['stargazer_v2.json', 'lamplighter.json']) { const r = b.build(clean(read(file))); let seen = 0;
    for (const p of r.pieces) { const N = trueSides(p); assert.equal(N.length, p.nor.length); if (!p.opt.hair && !p.opt.face) { assert.equal(N, p.nor); continue; } seen++; let wrong = 0, all = 0;
      for (let k = 0; k < p.idx.length; k += 3) { const [a, c, d] = [0, 1, 2].map((i) => p.idx[k + i] * 3), u = [0, 1, 2].map((i) => p.pos[c + i] - p.pos[a + i]), v = [0, 1, 2].map((i) => p.pos[d + i] - p.pos[a + i]), g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...g) < 1e-10) continue; all++; if ([a, c, d].reduce((t, q) => t + g[0] * N[q] + g[1] * N[q + 1] + g[2] * N[q + 2], 0) < 0) wrong++; }
      assert.ok(wrong < all * .03, `${file} ${p.name}: ${wrong} of ${all}`); } assert.ok(seen > 3); }
});
