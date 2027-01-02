import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const S = join(dirname(fileURLToPath(import.meta.url)), '../.agents/skills'), A = join(S, 'anatomy-fit'), load = (f) => import(pathToFileURL(f)), kit = (f) => load(join(A, 'scripts/fitkit', f)), json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const { NORMS, STYLES, ITEM, norm } = await kit('norms.js'), { KEYS, measure } = await kit('measure.js'), { compare, readIntent, verdict, LOOK, BODY } = await kit('compare.js'), { relations } = await kit('relations.js'), { fromFormula } = await kit('formula.js'), { fromGlb, meshes } = await kit('glb.js'), { Skin } = await kit('skin.js'), { solve } = await kit('solve.js'), { picture } = await kit('draw.js'), { png } = await kit('png.js'), { page } = await load(join(A, 'scripts/list.mjs')), { run } = await load(join(A, 'scripts/anatomy.mjs'));
const { Builder } = await load(join(S, 'formula-character/scripts/formkit/build.js')), { clean } = await load(join(S, 'formula-character/scripts/formkit/params.js')), { toGlb } = await load(join(S, 'formula-character/scripts/formkit/glb.js'));
const E = join(S, 'formula-character/example'), raw = (n) => json(join(E, `${n}.json`)), MAN = join(E, 'lamplighter.json'), WISH = join(A, 'example/lamplighter.intent.json'), near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} and ${b}`);
const who = { lamplighter: ['m', 19], stargazer_v2: ['f', 12], courier_v2: ['f', 13], stargazer: ['f', 12], courier: ['f', 14], adult: ['f', 24] }, seen = {}, see = (n) => seen[n] ||= fromFormula(raw(n));

test('every number has a source with people, count, licence and the use it allows', () => {
  for (const [k, s] of Object.entries(NORMS.sources)) { for (const q of ['cite', 'url', 'people', 'n', 'age', 'how', 'licence']) assert.ok(s[q], `${k}.${q}`); assert.ok(['open', 'cite'].includes(s.use), k); assert.match(s.url, /^https:\/\//); }
  const used = new Set([NORMS.growth.src]); for (const r of NORMS.values) { used.add(r.src); const s = NORMS.sources[r.src]; assert.ok(s && ITEM[r.key], JSON.stringify(r)); assert.ok(['m', 'f'].includes(r.sex)); if (s.use === 'cite') assert.ok(r.range && r.mean === undefined && r.sd === undefined, `${r.key} ${r.src}: only a range may be shown`); if (r.range) assert.ok(r.range[0] < r.range[1]); else assert.ok(r.mean > 0 && r.sd > 0, `${r.key} ${r.src}`); }
  assert.deepEqual(Object.keys(NORMS.sources).filter((k) => !used.has(k)), [], 'sources nobody uses');
  for (const i of NORMS.items) for (const sex of ['m', 'f']) for (const age of [5, 12, 19, 30]) { const main = NORMS.values.filter((r) => r.key === i.key && r.sex === sex && !r.alt && age >= r.age[0] && age <= r.age[1]); assert.ok(main.length <= 1, `two main rows: ${i.key} ${sex} ${age}`); }
});
test('the page of measures is in step with the data', () => assert.equal(readFileSync(join(A, 'references/measures.md'), 'utf8'), page(), 'run scripts/list.mjs'));
test('known places give known lengths and angles', () => {
  const { values: v, missing } = measure({ n: [0, 50, 0], prn: [0, 10, 30], sn: [0, 0, 12], gn: [0, -60, 0], en: [20, 40, 0], ex: [50, 43, -10], al: [18, 5, 5], ch: [25, -25, 0], ch_r: [-23, -25, 0], g: [0, 62, 2], pg: [0, -50, 2] });
  near(v.ngn, 110, 1e-9, 'face height'); near(v.enen, 40, 1e-9, 'inner corners'); near(v.alal, 36, 1e-9, 'wings'); near(v.chch, 48, 1e-9, 'mouth, both sides given'); near(v.nprn, 50, 1e-9, 'ridge'); near(v.tilt, 5.71, .01, 'tilt'); near(v.vn, 36.87, .01, 'slope of the ridge'); assert.ok(missing.earL && !('earL' in v)); for (const k of KEYS) assert.ok(ITEM[k], `${k} is measured but not explained`);
  const ball = { pos: [], idx: [] }, n = 48; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const a = Math.PI * i / n, b = 2 * Math.PI * j / n; ball.pos.push(40 * Math.sin(a) * Math.sin(b), 40 * Math.cos(a), 40 * Math.sin(a) * Math.cos(b)); if (i < n && j < n) { const q = i * (n + 1) + j; ball.idx.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } } const s = new Skin([ball]); near(s.front(0, 0), 40, .1, 'front of a ball'); near(s.front(24, 0), 32, .2, 'beside it'); assert.equal(s.front(60, 0), null);
});
test('all examples can be measured, their parts stand in order, and large eyes of a cel face are no fault', () => {
  for (const [n, [sex, age]] of Object.entries(who)) { const f = see(n), m = measure(f.marks, f.more), c = compare(m, readIntent({ who: { sex, age }, style: 'cel' })); for (const k of ['headL', 'headB', 'ngn', 'pfl', 'ipd', 'nprn', 'alal', 'chch', 'earL']) assert.ok(m.values[k] > 0, `${n}: ${k}`); const rel = Object.fromEntries(relations(f).map((r) => [r.key, r.ok])); for (const k of ['sides', 'order', 'tip', 'wrap', 'nose', 'gaze', 'white', 'mid']) assert.equal(rel[k], true, `${n}: ${k}`);
    const out = c.rows.filter((r) => r.state === 'out').map((r) => r.key); assert.ok(!out.some((k) => ['pfl', 'pfh', 'iris', 'ipd', 'chch'].includes(k)), `${n}: ${out}`); if (age < 18) assert.ok(!c.rows.some((r) => BODY.has(r.key) && r.key !== 'stature'), `${n}: a child has no body rows`); }
});
test('faults between parts are noticed', () => {
  const f = see('stargazer_v2'), bad = (fn, key) => { const q = { ...f, marks: { ...f.marks }, eyes: structuredClone(f.eyes) }; fn(q); assert.equal(relations(q).find((r) => r.key === key).ok, false, key); assert.equal(relations(q, { keepRelations: { [key]: 'a scar' } }).find((r) => r.key === key).ok, true, `${key} kept`); };
  bad((q) => { q.marks.ex = [q.marks.ex[0], q.marks.ex[1] + 9, q.marks.ex[2]]; }, 'sides'); bad((q) => { q.eyes[0].iris[0] += 70; q.eyes[1].iris[0] += 70; }, 'gaze'); bad((q) => { q.eyes[0].iris[1] += 60; }, 'gaze');
});
test('an intent says style, person of the table and why; it never points to a real person', () => {
  const ok = { who: { sex: 'f', age: 20 }, style: 'semi' }; assert.deepEqual(readIntent(ok).keep, {}); for (const [x, why] of [[{ ...ok, style: 'pretty' }, /no style/], [{ who: ok.who }, /no style/], [{ ...ok, who: { sex: 'f', age: 70 } }, /age/], [{ ...ok, keep: { iris: {} } }, /say why/], [{ ...ok, keep: { bust: { why: 'because' } } }, /no such measure/], [{ ...ok, aim: { pfh: { to: 99, why: 'because' } } }, /times the mean/], [{ ...ok, source: 'photo' }, /only a model/]]) assert.throws(() => readIntent(x), why);
  assert.ok(!NORMS.items.some((i) => /bust|胸|バスト/.test(JSON.stringify(i)))); assert.throws(() => run(['compare', join(E, 'stargazer_v2.json'), WISH]), /child/); for (const s of Object.keys(STYLES)) if (STYLES[s].stretch) for (const [k, [a, b]] of Object.entries(STYLES[s].stretch)) assert.ok(ITEM[k] && a < b, `${s}.${k}`);
});
test('numbers alone never pass', () => {
  const c = { rows: [{ state: 'in' }] }, rel = [{ ok: true }], all = Object.fromEntries(LOOK.map(([k]) => [k, { ok: true, by: 'K' }])); assert.equal(verdict(c, rel).pass, false); assert.equal(verdict(c, rel, all).pass, true); assert.equal(verdict(c, rel, { ...all, age: { ok: false, by: 'K' } }).pass, false); assert.equal(verdict(c, rel, { ...all, age: { ok: true } }).pass, false, 'nobody signed'); assert.equal(verdict(c, [{ ok: false }], all).pass, false); assert.equal(verdict({ rows: [{ state: 'out' }] }, rel, all).pass, false);
});
test('a child without rows of its own gets a marked guess, and none for the body', () => { const g = norm('nsn', { sex: 'f', age: 9 }), a = norm('nsn', { sex: 'f', age: 20 }); assert.ok(g.guess && g.mean < a.mean); assert.equal(norm('armUp', { sex: 'f', age: 9 }), null); });
test('a .glb gives the values of the character it was made from', () => {
  const m = clean(raw('lamplighter')), f = see('lamplighter'), b = toGlb(new Builder().build(m), m), all = meshes(b), head = all.find((p) => p.name === 'head'); assert.ok(head); const M = f.marks, g = fromGlb(b, { face: ['head'], middle: { eye: M.pu[1] / 1000, chin: M.gn[1] / 1000, mouth: M.sto[1] / 1000 }, marks: { en: [M.en[0] / 1000, M.en[1] / 1000], ex: [M.ex[0] / 1000, M.ex[1] / 1000], sa: M.sa.map((v) => v / 1000), sba: M.sba.map((v) => v / 1000) }, more: { stature: 1.72 } }), p = measure(M, f.more).values, q = measure(g.marks, g.more).values;
  for (const k of ['ngn', 'nprn', 'snprn', 'nsn', 'pfl', 'enen', 'earL', 'stature']) near(q[k], p[k], .6, k); assert.throws(() => fromGlb(b, { face: ['nobody'] }), /In this file: .*head/); assert.throws(() => meshes(new Uint8Array(40)), /not a \.glb/); assert.equal(relations(g).find((r) => r.key === 'gaze').ok, null, 'what can not be told is left to the eye');
});
test('pictures are drawn without a browser', () => { const p = picture(raw('stargazer_v2'), { bald: true, height: 120 }), b = png(p.rgb, p.w, p.h); assert.equal(b.readUInt32BE(16), p.w); let dark = 0; for (let i = 0; i < p.rgb.length; i += 3) if (p.rgb[i] < 60) dark++; assert.ok(dark > 40 && dark < p.w * p.h / 3, `lines: ${dark}`); });
test('fix asks first what stays, writes a copy with tables and pictures, and leaves the original alone', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fit-')), was = readFileSync(MAN, 'utf8'); try {
    const none = join(dir, 'none.json'), out = join(dir, 'out'); writeFileSync(none, JSON.stringify({ who: { sex: 'm', age: 19 }, style: 'semi' })); assert.throws(() => run(['fix', MAN, none, '--out', out]), /keep or aim/); assert.throws(() => run(['fix', MAN, WISH]), /--out/); run(['fix', MAN, WISH, '--out', out, '--only', 'mouth']);
    assert.deepEqual(readdirSync(out).sort(), ['before_after_grey.png', 'before_after_whole.png', 'lamplighter_fitted.json', 'report.md']); const a = clean(json(MAN)), b = clean(json(join(out, 'lamplighter_fitted.json'))); assert.notEqual(a.mouth.mw, b.mouth.mw); assert.deepEqual(a.eye, b.eye, 'only the mouth was asked for'); assert.match(readFileSync(join(out, 'report.md'), 'utf8'), /目で見る表/);
  } finally { rmSync(dir, { recursive: true, force: true }); } assert.equal(readFileSync(MAN, 'utf8'), was);
});
test('what a style allows is reached, what is kept stays', () => {
  const wish = readIntent(json(WISH)), s = solve(raw('lamplighter'), wish, {}), out = (c) => c.cmp.rows.filter((r) => r.state === 'out').length, row = (c, k) => c.cmp.rows.find((r) => r.key === k); assert.ok(out(s.before) >= 6 && out(s.after) <= 1, `${out(s.before)} -> ${out(s.after)}`); near(row(s.after, 'iris').stretch, row(s.before, 'iris').stretch, .12, 'kept'); near(row(s.after, 'pfh').stretch, 1.35, .12, 'aimed at'); assert.ok(s.relations.after.every((r) => r.ok !== false)); assert.equal(clean(s.raw).figure, 'adult'); assert.ok(s.steps.length && s.steps.every((q) => q.from !== q.to));
});
test('a nose is not pulled out further than its width carries', () => { const s = solve(raw('lamplighter'), readIntent({ who: { sex: 'm', age: 19 }, style: 'semi', aim: { snprn: { to: 1.6, why: 'asks for a beak' } } }), { parts: ['nose'], rounds: 3 }); assert.deepEqual(s.held.map((h) => h.key), ['nose']); assert.equal(s.relations.after.find((r) => r.key === 'nose').ok, true); });
