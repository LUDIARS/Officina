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
  const left = [], m = clean(read(file), left), r = b.build(m); assert.deepEqual(left, []); sound(r, file); assert.ok(r.tris < 80000, `${r.tris} triangles`); assert.ok(readFileSync(join(SKILL, 'example', file)).length < 24000);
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
test('the table of values is the one the program has', () => { const r = spawnSync(process.execPath, [join(SKILL, 'scripts/list.mjs')], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout.trim(), readFileSync(join(SKILL, 'references/parameters.md'), 'utf8').replace(/\r\n/g, '\n').trim()); });
test('the page is one file with everything inside', () => { const d = mkdtempSync(join(tmpdir(), 'fc-')); try { const out = join(d, 'a.html'), r = spawnSync(process.execPath, [join(SKILL, 'scripts/page.mjs'), out, ...examples.map((f) => join(SKILL, 'example', f))], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const h = readFileSync(out, 'utf8'); assert.ok(h.length < 600000); assert.doesNotMatch(h, /(src|href)=|https?:/); const map = JSON.parse(/<script type="importmap">(.*?)<\/script>/s.exec(h)[1]).imports; for (const k in map) for (const q of Buffer.from(map[k].split(',')[1], 'base64').toString().matchAll(/from\s*['"]([^'"]+)/g)) assert.ok(map[q[1]], q[1]); } finally { rmSync(d, { recursive: true }); } });
