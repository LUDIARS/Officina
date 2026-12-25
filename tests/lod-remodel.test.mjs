import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { claim, collect, pack, parse, plan, stateOf, toolkitVersion, work } from '../.agents/skills/lod-remodel/scripts/units.mjs';
import { joinParts, split } from '../.agents/skills/lod-remodel/scripts/parts.mjs';

// Blender is not needed here: a stand-in program plays the part of run_unit.py. The real one is run by the skill's example/try.sh.
const FAKE = `
import { mkdirSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
const o = Object.fromEntries(process.argv.slice(2).join('\\n').split('--').filter(Boolean).map((x) => x.trim().split('\\n')));
appendFileSync(o.job + '/runs.log', o.unit + '\\n');
if (o.unit === 'breaks') { console.error('recipe error'); process.exit(3); }
if (o.unit.startsWith('falls') && !existsSync(o.job + '/fell-' + o.unit)) { writeFileSync(o.job + '/fell-' + o.unit, ''); if (process.platform === 'win32') process.exit(3221225477); process.kill(process.pid, 'SIGKILL'); }
await new Promise((r) => setTimeout(r, 60));
mkdirSync(o.out, { recursive: true });
writeFileSync(o.out + '/' + o.unit + '.blend', 'blend of ' + o.unit);
writeFileSync(o.out + '/sheet.png', 'picture');
const bad = o.unit === 'ugly';
writeFileSync(o.out + '/unit.json', JSON.stringify({ unit: o.unit, verdict: bad ? 'fail' : 'pass', failed: bad ? ['too many triangles'] : [], blender: o.job.includes('newer') ? '5.0.1' : '4.3.0', levels: { near: { tris: 9 }, medium: { tris: 5 }, far: { tris: 1 } }, seconds: 1, peak_mb: 10 }));
`;
function job(t, ids, change = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'lod-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'recipes'));
  writeFileSync(join(dir, 'recipes/a.py'), '# a\n');
  writeFileSync(join(dir, 'recipes/b.py'), '# b\n');
  writeFileSync(join(dir, 'fake.mjs'), FAKE);
  const spec = { job_id: 'test-job', revision: 1, blender: '4.3', view: { height_px: 1080, fov_deg: 60 }, switch_m: [30, 140], accept: {}, recipe: 'recipes/a.py', units: ids.map((id) => ({ id })), ...change };
  writeFileSync(join(dir, 'job.json'), JSON.stringify(spec));
  return { dir, spec, save: (s) => writeFileSync(join(dir, 'job.json'), JSON.stringify(s)) };
}
const fast = (dir, more = {}) => ({ command: [process.execPath, join(dir, 'fake.mjs')], jobs: 3, unitMb: 1, reserveMb: 1, beatMs: 20, say: () => {}, ...more });
const runs = (dir) => readFileSync(join(dir, 'runs.log'), 'utf8').trim().split('\n').sort();

test('two workers share the units, each unit is made once, and every result is collected', async (t) => {
  const ids = ['u-1', 'u-2', 'u-3', 'u-4', 'u-5', 'u-6'];
  const { dir } = job(t, ids);
  plan(dir);
  const [a, b] = await Promise.all([work(dir, fast(dir, { worker: 'a', jobs: 1, settleMs: 80 })), work(dir, fast(dir, { worker: 'b', jobs: 1, settleMs: 80 }))]);
  assert.deepEqual([...a.pass, ...b.pass].sort(), ids);
  assert.ok(a.pass.length && b.pass.length, 'both had work');
  assert.deepEqual(runs(dir), ids);
  const got = await collect(dir);
  assert.equal(got.complete, true);
  assert.equal(got.chosen.length, 6);
});

test('when two claim the same unit in the same moment, one wins and the other steps back', async (t) => {
  const { dir } = job(t, ['only']);
  const u = plan(dir).units[0];
  const got = await Promise.all(['a', 'b', 'c'].map((w) => claim(dir, u, w, { settleMs: 60 })));
  assert.deepEqual(got.filter(Boolean), [1]);
  assert.equal(await claim(dir, u, 'd'), 0);
});

test('a claim whose heartbeat stopped can be taken over, and both results are kept apart', async (t) => {
  const { dir } = job(t, ['x']);
  const u = plan(dir).units[0];
  assert.equal(await claim(dir, u, 'gone'), 1);
  const later = Date.now() + 21 * 60_000;
  assert.equal(stateOf(dir, u).state, 'running');
  assert.equal(stateOf(dir, u, 20, later).state, 'lost');
  for (const n of readdirSync(join(dir, 'claims/x'))) writeFileSync(join(dir, 'claims/x', n), JSON.stringify({ at: '2020-01-01T00:00:00Z' }));
  const r = await work(dir, fast(dir, { worker: 'new' }));
  assert.deepEqual(r.pass, ['x']);
  // the lost worker comes back after all and hands in attempt 1
  const [second] = readdirSync(join(dir, 'results/x'));
  const first = second.replace('-2-new', '-1-gone');
  cpSync(join(dir, 'results/x', second), join(dir, 'results/x', first), { recursive: true });
  const got = await collect(dir);
  assert.equal(got.chosen.length, 1);
  assert.match(got.chosen[0].path, /-1-gone$/);
  assert.match(got.notes[0], /2 finished results/);
});

test('a result that is still being copied in is not started again, even when its claim cannot be seen', async (t) => {
  const { dir } = job(t, ['x']);
  const u = plan(dir).units[0];
  mkdirSync(join(dir, 'results/x', `${u.fingerprint}-1-slow`), { recursive: true });
  assert.equal(stateOf(dir, u).state, 'running');
  assert.equal(await claim(dir, u, 'eager'), 0);
  assert.equal(stateOf(dir, u, 20, Date.now() + 21 * 60_000).state, 'open');
});

test('the same worker name in two places does not share a claim unless it asks to resume', async (t) => {
  const { dir } = job(t, ['x']);
  const u = plan(dir).units[0];
  assert.equal(await claim(dir, u, 'same'), 1);
  assert.equal(await claim(dir, u, 'same'), 0);
  assert.equal(await claim(dir, u, 'same', { resume: true }), 1);
});

test('a crash of Blender is tried once more, a recipe error is not, and a failed check is not hidden', async (t) => {
  const { dir } = job(t, ['falls', 'breaks', 'ugly']);
  plan(dir);
  const r = await work(dir, fast(dir));
  assert.deepEqual([r.pass, r.broken, r.fail], [['falls'], ['breaks'], ['ugly']]);
  assert.deepEqual(runs(dir), ['breaks', 'falls', 'falls', 'ugly']);
  let got = await collect(dir);
  assert.equal(got.complete, false);
  assert.deepEqual(got.missing.map((m) => [m.unit, m.state]).sort(), [['breaks', 'broken'], ['ugly', 'fail']]);
  got = await collect(dir, { accepted: { ugly: 'agreed for the preview' } });
  assert.equal(got.chosen.find((c) => c.unit === 'ugly').accepted_because, 'agreed for the preview');
  await work(dir, fast(dir));
  assert.equal(runs(dir).filter((x) => x === 'breaks').length, 1, 'broken units wait for --retry-broken');
});

test('collect refuses a damaged, missing or foreign file and only notes a changed picture', async (t) => {
  const { dir } = job(t, ['p', 'q', 'r']);
  plan(dir);
  await work(dir, fast(dir));
  const at = (id) => join(dir, 'results', id, readdirSync(join(dir, 'results', id))[0]);
  appendFileSync(join(at('p'), 'p.blend'), '!');
  rmSync(join(at('q'), 'q.blend'));
  appendFileSync(join(at('r'), 'sheet.png'), '!');
  const got = await collect(dir);
  assert.deepEqual(got.chosen.map((c) => c.unit), ['r']);
  assert.equal(got.notes.filter((n) => /not used/.test(n)).length, 2);
  assert.ok(got.notes.some((n) => /1 pictures are not byte for byte/.test(n)));
  const file = join(at('r'), 'result.json'), receipt = JSON.parse(readFileSync(file, 'utf8'));
  receipt.files.push({ path: '../../../job.json', role: 'export', byte_length: 1, sha256: '' });
  writeFileSync(file, JSON.stringify(receipt));
  assert.ok((await collect(dir)).notes.some((n) => /names a file outside/.test(n)));
  writeFileSync(file, '{"half":');
  assert.ok((await collect(dir)).notes.some((n) => /receipt cannot be read/.test(n)), 'half a receipt stops nobody');
  // damaged units go back to the workers only when asked
  assert.deepEqual((await work(dir, fast(dir))).pass, []);
  const whole = readFileSync(join(at('p'), 'p.blend'));
  await collect(dir, { redoDamaged: true });
  writeFileSync(join(at('p'), 'p.blend'), whole.subarray(0, -1));
  assert.ok((await collect(dir)).chosen.some((c) => c.unit === 'p'), 'a result that was copied again counts again');
  appendFileSync(join(at('p'), 'p.blend'), '!');
  await collect(dir, { redoDamaged: true });
  assert.deepEqual((await work(dir, fast(dir))).pass.sort(), ['p', 'q', 'r']);
  assert.equal((await collect(dir)).complete, true);
});

test('a new revision redoes only the units that changed', async (t) => {
  const { dir, spec, save } = job(t, ['one', 'two']);
  plan(dir);
  await work(dir, fast(dir));
  spec.units[1].recipe = 'recipes/b.py';
  save(spec);
  assert.throws(() => plan(dir), /raise "revision"/);
  save({ ...spec, revision: 2 });
  plan(dir);
  const r = await work(dir, fast(dir));
  assert.deepEqual([r.pass, r.done_before], [['two'], ['one']]);
  assert.equal((await collect(dir)).complete, true);
  assert.ok(existsSync(join(dir, 'plans/plan-r1.json')));
});

test('limits of one unit replace those of the job, one by one', (t) => {
  const { dir } = job(t, [], { accept: { max_t_junctions: 0, max_box_change_from_source_m: .1 }, units: [{ id: 'a' }, { id: 'b', accept: { max_box_change_from_source_m: null } }] });
  const [a, b] = plan(dir).units;
  assert.equal(a.accept, undefined, 'the job\'s limits hold');
  assert.deepEqual(b.accept, { max_t_junctions: 0, max_box_change_from_source_m: null });
  assert.throws(() => plan(job(t, [], { units: [{ id: 'a', accept: { nonsense: 1 } }] }).dir), /Unit a: .*nonsense/);
});

test('files of one unit are planned, packed and redone with that unit only', async (t) => {
  const { dir, spec, save } = job(t, ['one', 'two']);
  const before = plan(dir).units.map((u) => u.fingerprint);
  mkdirSync(join(dir, 'given'));
  writeFileSync(join(dir, 'given/one_near.glb'), 'levels made elsewhere');
  const units = [{ id: 'one', files: ['given/one_near.glb'] }, { id: 'two' }];
  save({ ...spec, revision: 2, units });
  const planned = plan(dir).units;
  assert.equal(planned[0].files[0].path, 'given/one_near.glb');
  assert.notEqual(planned[0].fingerprint, before[0]);
  assert.equal(planned[1].fingerprint, before[1], 'a unit without files keeps its fingerprint');
  pack(dir, ['one'], join(dir, 'away'));
  assert.ok(existsSync(join(dir, 'away/given/one_near.glb')));
  pack(dir, ['two'], join(dir, 'away2'));
  assert.ok(!existsSync(join(dir, 'away2/given')));
  writeFileSync(join(dir, 'given/one_near.glb'), 'delivered again');
  save({ ...spec, revision: 3, units });
  assert.notEqual(plan(dir).units[0].fingerprint, planned[0].fingerprint, 'a changed delivery is a new unit version');
});

test('the plan refuses unsafe or unclear jobs', (t) => {
  for (const [change, message] of [
    [{ units: [{ id: '../x' }] }, /Unit id/], [{ units: [{ id: 'A' }, { id: 'a' }] }, /Two units/], [{ recipe: '../a.py' }, /inside the job/],
    [{ units: [{ id: 'a', target: 'Thing' }] }, /Missing file: inputs\/a.npz/], [{ switch_m: [30] }, /switch_m/], [{ switch_m: [30, 20] }, /switch_m/], [{ accept: undefined }, /accept/],
    [{ accept: { max_triangles: 5 } }, /no limit called max_triangles/], [{ accept: { max_changed_pixels: { near_medium: .1 } } }, /near_medium/], [{ blender: undefined }, /blender/],
    [{ accept: { max_t_junctions: '0' } }, /must be a number/], [{ shared: ['recipes/a.py'] }, /file name of its own/],
    [{ units: [{ id: 'x'.repeat(41) }] }, /Unit id/], [{ units: [{ id: 'a', files: ['given/none.glb'] }] }, /Missing file/], [{ units: [{ id: 'a', files: ['../x.glb'] }] }, /inside the job/],
    [{ units: [{ id: 'a', files: 'x.glb' }] }, /list of paths/], [{ units: [{ id: 'a', files: ['recipes/b.py'] }] }, /belongs in "shared"/],
  ]) assert.throws(() => plan(job(t, ['a'], change).dir), message);
  assert.deepEqual(plan(job(t, ['a'], { switch_m: null }).dir).units[0].switch_m, [null, null]);
});

test('a packed subset runs on its own and its results fit back into the job', async (t) => {
  const { dir } = job(t, ['m', 'n']);
  plan(dir);
  const away = join(dir, 'away');
  assert.equal(pack(dir, ['n'], away), 1);
  assert.throws(() => pack(dir, ['n'], away), /Already there/);
  const r = await work(away, fast(dir, { worker: 'away1' }));
  assert.deepEqual(r.pass, ['n']);
  cpSync(join(away, 'results'), join(dir, 'results'), { recursive: true });
  await work(dir, fast(dir, { worker: 'home' }));
  assert.equal((await collect(dir)).complete, true);
  assert.deepEqual((await collect(dir)).chosen.map((c) => c.worker), ['home', 'away1']);
});

test('a stop during the claim gives the unit back, and results of another Blender are refused', async (t) => {
  const { dir } = job(t, ['a', 'b']);
  plan(dir);
  const going = work(dir, fast(dir, { settleMs: 150 }));
  setTimeout(() => { work.stopping = true; }, 40);
  const r = await going;
  work.stopping = false;
  assert.deepEqual(r.left, { open: ['a', 'b'] });
  assert.equal(existsSync(join(dir, 'runs.log')), false);
  const other = join(dir, 'newer');
  pack(dir, ['a'], other);
  await work(other, fast(dir, { worker: 'n' }));
  assert.match((await collect(other)).notes[0], /made with Blender 5.0.1/);
});

test('many crashes at once do not leave units waiting for each other', { timeout: 30_000 }, async (t) => {
  const ids = ['falls1', 'falls2', 'falls3', 'falls4', 'falls5'];
  const { dir } = job(t, ids);
  plan(dir);
  // reserveMb asks for more memory than any machine has: repeats must still go ahead, one after the other
  const r = await work(dir, fast(dir, { jobs: 5, unitMb: 1, reserveMb: 0, beforeRetryMb: 1e9 }));
  assert.deepEqual([r.pass.sort(), r.left], [ids, {}]);
});

test('an endless unit is stopped once, not twice', async (t) => {
  const { dir } = job(t, ['a']);
  plan(dir);
  writeFileSync(join(dir, 'endless.mjs'), `import { appendFileSync } from 'node:fs'; appendFileSync(${JSON.stringify(join(dir, 'runs.log'))}, 'a\\n'); setInterval(() => {}, 1000);`);
  const r = await work(dir, fast(dir, { command: [process.execPath, join(dir, 'endless.mjs')], timeoutMin: .01 }));
  assert.deepEqual([r.broken, runs(dir)], [['a'], ['a']]);
});

test('a different version of the skill refuses to work on the plan', async (t) => {
  const { dir } = job(t, ['a']);
  const p = plan(dir);
  writeFileSync(join(dir, 'plan.json'), JSON.stringify({ ...p, toolkit: 'other' }));
  await assert.rejects(work(dir, fast(dir)), /not the version/);
  const scripts = join(dirname(fileURLToPath(import.meta.url)), '../.agents/skills/lod-remodel/scripts');
  const crlf = join(dir, 'crlf');
  mkdirSync(join(crlf, 'lodkit'), { recursive: true });
  for (const n of ['run_unit.py', ...readdirSync(join(scripts, 'lodkit')).filter((x) => x.endsWith('.py')).map((x) => `lodkit/${x}`)]) writeFileSync(join(crlf, n), readFileSync(join(scripts, n), 'utf8').replace(/\r?\n/g, '\r\n'));
  assert.equal(toolkitVersion(crlf), toolkitVersion(scripts), 'line endings do not matter');
});

test('pieces go back together, and a wrong or missing piece stops the join', (t) => {
  const { dir } = job(t, ['a']);
  const file = join(dir, 'big.bin'), data = Buffer.from(Array.from({ length: 2500 }, (_, i) => i % 251));
  writeFileSync(file, data);
  assert.equal(split(file, join(dir, 'cut'), .001).parts.length, 3);
  joinParts(join(dir, 'cut'), join(dir, 'back.bin'));
  assert.deepEqual(readFileSync(join(dir, 'back.bin')), data);
  appendFileSync(join(dir, 'cut/big.bin.part002'), 'x');
  assert.throws(() => joinParts(join(dir, 'cut'), join(dir, 'no.bin')), /part002/);
  rmSync(join(dir, 'cut/big.bin.part003'));
  assert.throws(() => joinParts(join(dir, 'cut'), join(dir, 'no.bin')), /Missing pieces: big.bin.part003/);
  assert.equal(existsSync(join(dir, 'no.bin')), false);
});

test('the command line refuses what it does not know', () => {
  assert.throws(() => parse(['work', '--job', 'x', '--nope', '1']), /nope/);
  assert.throws(() => parse(['work', '--jobs', 'many']), /number/);
  assert.equal(parse(['work', '--job', 'x', '--retry-broken']).o['retry-broken'], true);
});
