import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { register } from 'node:module';
import { promisify } from 'node:util';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SKILL = join(dirname(fileURLToPath(import.meta.url)), '../.agents/skills/formula-character'), TUNER = join(SKILL, 'tuner'), at = (f) => import(pathToFileURL(join(TUNER, f)));
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]), files = walk(TUNER), scripts = files.filter((f) => /\.m?js$/.test(f)), rel = (f) => relative(TUNER, f).replace(/\\/g, '/');
const { scan } = await at('tools/names.mjs'), { bare } = await at('tools/images.mjs'), X = await at('tools/export.mjs');

test('nothing that must stay private is in the tuner, this test or the texts about it', () => {
  const more = [fileURLToPath(import.meta.url), ...['README.md', 'docs/validation.md', 'spec/formula-character.md', 'spec/domains/formula-character.domain.json'].map((f) => resolve(SKILL, '../../..', f)), ...walk(SKILL).filter((f) => !f.startsWith(TUNER))];
  assert.deepEqual([...files, ...more].flatMap((f) => scan(relative(SKILL, f).replace(/\\/g, '/').replace(/^(\.\.\/)+/, ''), readFileSync(f))), []);
});
test('the search finds a word in text, in a name, in a picture and in other letters', () => { // the word below is in names.json for this test only
  const w = ['officina', 'test', 'marker'].join('-'), wide = [...w].map((c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0)).join('');
  for (const t of [`a ${w} b`, w.toUpperCase(), `日本語${w}日本語`, wide]) assert.equal(scan('a.txt', t).length, 1, t);
  assert.equal(scan(`x/${w}.js`, '').length, 1); assert.equal(scan('a.jpg', Buffer.concat([Buffer.from([255, 216, 0, 0]), Buffer.from(w)])).length, 1); assert.deepEqual(scan('a.txt', w.slice(1)), []);
  for (const t of ['ab@' + 'example.com', '/' + 'mnt/x/y', 'sk-' + 'abc' + 'D'.repeat(20), 'claude.ai/' + 'artifact/abc']) assert.equal(scan('a.txt', t).length, 1, t);
  for (const f of files) assert.ok(!readFileSync(f).includes(w), rel(f));
});
test('pictures carry nothing but the picture', () => { let n = 0; for (const f of files.filter((f) => /\.(jpg|png)$/.test(f))) { const b = readFileSync(f); assert.ok(bare(b).equals(b), rel(f)); n++; } assert.ok(n > 20);
  const j = readFileSync(join(TUNER, 'bg/day.jpg')), note = Buffer.concat([j.subarray(0, 2), Buffer.from([255, 225, 0, 6, 69, 120, 105, 102]), j.subarray(2), Buffer.from('tail')]); assert.ok(bare(note).equals(j)); });
test('every script can be read, and everything they load is there, with one formkit only', async () => {
  const run = promisify(execFile); for (let i = 0; i < scripts.length; i += 8) await Promise.all(scripts.slice(i, i + 8).map((f) => run(process.execPath, ['--check', f]).catch((e) => assert.fail(`${rel(f)}: ${e.stderr}`))));
  for (const f of scripts.filter((f) => !rel(f).startsWith('tools/'))) for (const m of readFileSync(f, 'utf8').matchAll(/(?:from\s*|import\()['"](\.[^'"]+)['"]/g)) { const t = resolve(dirname(f), m[1]); assert.ok(existsSync(t), `${rel(f)} → ${m[1]}`); assert.ok(t.startsWith(resolve(SKILL)), m[1]); }
  assert.ok(!files.some((f) => /formkit|physics|\.glb$/.test(rel(f))));
});

// three.js comes from the network when the page is opened. What is tested here only needs its name.
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (n, c, next) => /^three(\\/|$)/.test(n) ? { url: 'data:text/javascript,export{}', shortCircuit: true } : next(n, c);`));
await at('glasses.js');
const M = await at('model.js'), S = await at('state.js'), F = await at('form.js'), { formSet } = await at('formset.js'), { clean } = await import(pathToFileURL(join(SKILL, 'scripts/formkit/params.js')));
const values = { banko: 'models/banko/values.json', stargazer: '../example/stargazer.json', courier: '../example/courier.json' }, json = (f) => JSON.parse(readFileSync(join(TUNER, f), 'utf8'));
const open = async (id) => { const s = formSet({}, (await at(`models/${id}/set.js`)).SET, json(values[id]), globalThis.Glasses); M.setModel(s); await F.need(); return s; };
for (const id in values) test(`${id}: values, parts and sheets fit together, settings survive as text`, async () => {
  const left = [], v = clean(json(values[id]), left); assert.deepEqual(left.filter((k) => k !== 'face.crown'), []); /* a value of a later formkit: an earlier one leaves it out */ assert.equal(v.figure, 'young'); assert.ok(!('bust' in v.body));
  const s = await open(id), known = new Set(s.parts.map((p) => p.n)); assert.equal(s.id, id + '_f'); for (const g of s.groups) for (const n of g[1] || []) assert.ok(known.has(n), `${g[0]} ${n}`);
  for (const t of s.tabs) if (t.img) for (const k of ['', '_map']) assert.ok(existsSync(join(TUNER, `${s.sheets}${t.img}${k}.jpg`)), t.img + k);
  const st = S.fresh('pbr'), part = s.regions[2][0]; assert.deepEqual(S.fromText(S.toText(st)), S.clean(st));
  st.m = { hair: { length: .8 } }; st.g.az = -20; st.ph.hair.weight = 1.3; S.ownLook(st, String(part)).style = 'cel'; S.ownLine(st, String(part)).w = 2; const t = S.toText(st), back = S.fromText(t);
  assert.match(t, new RegExp(`^TUNE2;model=${id}_f;style=pbr;`)); assert.equal(S.toText(back), t); assert.equal(back.m.hair.length, .8); assert.equal(back.ph.hair.weight, 1.3); assert.equal(back.o[part].style, 'cel');
  assert.equal(S.fromText('TUNE2;model=nobody_f;style=cel;~:'), null); assert.ok(S.fromText(`TUNE2;model=${id}_f;style=cel;later=3;#9999:style=cel;~:`)); assert.equal(S.fromText('hello'), null);
});
test('the list of models is the three made of formulas', () => assert.deepEqual(M.MODELS.map((m) => m.id), Object.keys(values).map((k) => k + '_f')));

test('a WebGL shader becomes one for Vulkan', async () => {
  const { convert } = await at('glsl450.js'), head = '#version 300 es\n#define ON 1\nprecision highp float;\n', q = convert(head + 'in vec3 position;\nuniform mat4 projectionMatrix;\nuniform float a[2];\nout vec2 vU;\n#if ON==1\nvoid main(){vU=position.xy*a[1];gl_Position=projectionMatrix*vec4(position,1.);}\n#else\nbroken\n#endif\n', head + 'in vec2 vU;\nuniform sampler2D t;\nuniform vec3 c;\nout vec4 o;\nvoid main(){o=vec4(c,1.)*texture(t,vU);}\n');
  assert.deepEqual(q.inputs, [{ name: 'position', type: 'vec3' }]); assert.deepEqual(q.samplers.map((s) => s.name), ['t']); assert.equal(q.block.at.a.s, 16); assert.equal(q.block.at.c.o % 16, 0); assert.equal(q.block.size % 16, 0);
  for (const x of [q.vert, q.frag]) { assert.match(x, /^#version 450/); assert.doesNotMatch(x, /broken|#if|highp/); } assert.match(q.vert, /layout\(location=0\) +out vec2 vU;/); assert.match(q.frag, /layout\(location=0\) +in vec2 vU;/);
  assert.equal(q.es.length, 2); for (const x of q.es) { assert.match(x, /^#version 300 es/); assert.doesNotMatch(x, /broken|#version 450/); }
});
test('the 3D backdrop and the props are made from formulas and survive as text', async () => {
  const W = await at('world.js'), G = await at('worldgeo.js'), whole = (o, n) => { assert.ok(o.idx.length > 30 && o.idx.length % 3 === 0, n); assert.ok([...o.pos].every(Number.isFinite), n); const top = o.pos.length / 3; assert.ok([...o.idx].every((i) => i >= 0 && i < top), n); };
  for (const k in W.PLACES) { whole(G.place(k), k); assert.ok(existsSync(join(TUNER, `bg3/${k}.jpg`)), k); } for (const k in W.PROPS) { whole(G.prop(k), k); assert.ok(existsSync(join(TUNER, `bg3/p_${k}.jpg`)), k); }
  await open('courier'); const st = S.fresh('cel'); assert.doesNotMatch(S.toText(st), /@[wp]=/); st.w = W.wClean({ ...W.pickPlace(W.wClean({}), 'park'), way: 'art', p: [W.newProp('bench', { x: 1.2, ry: 90 })] });
  const t = S.toText(st), back = S.fromText(t); assert.match(t, /;@w=k=park/); assert.match(t, /;@p=bench:/); assert.deepEqual(back.w, st.w); assert.equal(S.toText(back), t);
});
test('away from claude.ai the file for Ergo is saved by the browser itself', async () => {
  const { ergoBox } = await at('ergopane.js'), made = [], el = (t, p = {}, ...c) => ({ t, ...p, c }), was = globalThis.document, url = URL.createObjectURL; let kept, clicks = 0;
  globalThis.document = { querySelector: () => null, createElement: () => ({ click() { clicks++; kept = this; } }) }; URL.createObjectURL = (b) => (made.push(b), 'blob:x');
  try { const K = { el, why: () => '', make: async () => ({ name: 'a.fig', bytes: new Uint8Array(5), skipped: ['背景'] }), redo() {} }; ergoBox(K); await new Promise((r) => setTimeout(r)); const button = ergoBox(K).find((e) => e.t === 'div').c[0]; await button.onclick(); assert.equal(clicks, 1); assert.equal(kept.download, 'a.fig'); assert.equal(made[0].size, 5); assert.match(ergoBox(K).at(-1).textContent, /保存しました.*背景/); }
  finally { globalThis.document = was; URL.createObjectURL = url; }
});
test('exporting stops at a file nobody has looked at, and at a text that has changed', async () => {
  const d = mkdtempSync(join(tmpdir(), 'tuner-')); try { mkdirSync(join(d, 'physics')); for (const [f, t] of [['new.js', ''], ['cel.js', 'x'], ['physics/a.js', 'x'], ['warm.js', 'changed']]) writeFileSync(join(d, f), t); const { out, errs } = await X.collect(d);
    assert.ok(errs.some((e) => /new\.js/.test(e))); assert.ok(errs.some((e) => /warm\.js/.test(e) && /0回/.test(e))); assert.ok(errs.some((e) => /state\.js/.test(e))); assert.deepEqual([...out.keys()], ['warm.js']); } finally { rmSync(d, { recursive: true }); }
});
test('what was exported is what the list names', () => { const want = new Set([...X.TAKE].map(X.PLACE)), have = files.map(rel).filter((f) => !f.startsWith('tools/') && !X.KEEP.has(f)); assert.deepEqual(have.filter((f) => !want.has(f)), []); assert.deepEqual([...want].filter((f) => !have.includes(f)), []); });
test('the small server shows the skill and nothing outside it', async () => {
  const { server } = await at('serve.mjs'), s = server(); await new Promise((r) => s.listen(0, '127.0.0.1', r)); const u = `http://127.0.0.1:${s.address().port}`, get = async (p) => { const r = await fetch(u + p); await r.arrayBuffer(); return r.status; };
  try { for (const p of ['/', '/tuner/', '/tuner/app.js', '/scripts/formkit/build.js', '/example/courier.json', '/tuner/bg/day.jpg', '/tuner/bg3/park.jpg']) assert.equal(await get(p), 200, p); for (const p of ['/%2e%2e%2fformula-character-x/SKILL.md', '/..%2f..%2f..%2fREADME.md', '/..%2fsheet-materials/SKILL.md', '/tuner/none.js', '/tuner', '/%E0%A4%A']) assert.notEqual(await get(p), 200, p); assert.equal((await fetch(u + '/tuner/', { method: 'POST' })).status, 405); } finally { s.close(); s.closeAllConnections?.(); }
});
