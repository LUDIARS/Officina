#!/usr/bin/env node
// Splits one remodelling job into units that several workers can do at the same time, in one container or in many.
// Rule that makes it safe: every file has exactly one writer. A claim, a heartbeat and a result folder all carry the
// worker's name, so two workers can at worst do the same unit twice; they can never damage each other's files.
// Node 20+, no packages.
import { createHash, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { cpSync, createReadStream, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism, freemem, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../../..');
const NAME = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/;          // 40: Blender cuts longer object names
const WORKER = /^[A-Za-z0-9][A-Za-z0-9_.]{0,63}$/;        // no "-": it separates the fields of a claim's name
const PREVIEW = /\.(png|jpe?g)$/i;
const sha = (data) => createHash('sha256').update(data).digest('hex');
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const list = (path) => (existsSync(path) ? readdirSync(path) : []);
export class Problem extends Error {}
const LIMITS = { max_tris: ['near', 'medium', 'far'], max_changed_pixels: ['near-medium', 'medium-far'], max_doubled_surface: null, max_t_junctions: null, max_hairline_gaps: null, max_box_change_between_levels_m: null, max_box_change_from_source_m: null };
function checkLimits(accept) {
  for (const [k, v] of Object.entries(accept)) {
    if (!(k in LIMITS)) throw new Problem(`job.json: accept has no limit called ${k}; there are ${Object.keys(LIMITS).join(', ')}`);
    if (v === null) continue;
    if (LIMITS[k] ? typeof v !== 'object' : typeof v !== 'number' || !(v >= 0)) throw new Problem(`job.json: accept.${k} must be ${LIMITS[k] ? `{ ${LIMITS[k].join(', ')} }` : 'a number'}`);
    if (LIMITS[k]) for (const [q, x] of Object.entries(v)) if (!LIMITS[k].includes(q) || (x !== null && (typeof x !== 'number' || !(x >= 0)))) throw new Problem(`job.json: accept.${k}.${q} is not understood; use ${LIMITS[k].join(', ')} with numbers`);
  }
}

function writeWhole(path, value) {                          // readers see the old file or the new one, never half of it
  mkdirSync(dirname(path), { recursive: true });
  const part = join(dirname(path), `.part-${randomBytes(6).toString('hex')}`);
  writeFileSync(part, typeof value === 'string' ? value : `${JSON.stringify(value, null, 1)}\n`);
  renameSync(part, path);
}
async function shaFile(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}
function inside(path) {
  if (typeof path !== 'string' || !path || /^[/\\]|^[A-Za-z]:|\\/.test(path) || path.split('/').some((x) => x === '..' || x === '')) throw new Problem(`Use a path inside the job folder, with "/": ${path}`);
  return path;
}

/** Same text gives the same value on Windows and Linux checkouts. */
export function toolkitVersion(here = HERE) {
  const files = ['run_unit.py', ...list(join(here, 'lodkit')).filter((n) => n.endsWith('.py')).sort().map((n) => `lodkit/${n}`)];
  return sha(files.map((n) => `${n}\n${readFileSync(join(here, n), 'utf8').replace(/\r\n/g, '\n')}`).join('\0'));
}

// ---------------------------------------------------------------- plan
export function plan(job) {
  const spec = readJson(join(job, 'job.json'));
  const { job_id, revision, units, accept, view, shared = [] } = spec, switch_m = spec.switch_m === null ? [null, null] : spec.switch_m;
  checkLimits(accept ?? {});
  if (!/^\d+\.\d+$/.test(spec.blender ?? '')) throw new Problem('job.json: blender must name the version all workers use, for example "4.3"');
  const distances = (x) => Array.isArray(x) && x.length === 2 && x.every((d) => d === null || d > 0) && !(x[0] && x[1] && x[0] >= x[1]);
  if (!NAME.test(job_id ?? '')) throw new Problem('job.json: job_id must be letters, digits, "-", "_" or "."');
  if (!Number.isInteger(revision) || revision < 1) throw new Problem('job.json: revision must be 1 or more');
  if (!Array.isArray(units) || !units.length) throw new Problem('job.json: units is empty');
  if (!accept || !view?.height_px || !view?.fov_deg) throw new Problem('job.json: accept and view (height_px, fov_deg) are required');
  if (!distances(switch_m)) throw new Problem('job.json: switch_m must be two rising distances in metres, or null to have them worked out');
  const entry = (path) => {
    const full = join(job, inside(path));
    if (!existsSync(full)) throw new Problem(`Missing file: ${path}`);
    const data = readFileSync(full);
    return { path, byte_length: data.length, sha256: sha(data) };
  };
  const files = [...shared, ...new Set(units.map((u) => u.recipe ?? spec.recipe))].map((x) => String(x).split('/').at(-1));
  if (shared.length && new Set(files).size < files.length) throw new Problem('job.json: a helper in "shared" needs a file name of its own, different from other helpers and recipes, or an import could find the wrong one');
  const common = { blender: spec.blender, accept, view, shared: shared.map(entry), toolkit: toolkitVersion() };
  const seen = new Set(), targets = new Set();
  const planned = units.map((u) => {
    if (!NAME.test(u.id ?? '')) throw new Problem(`Unit id must be letters, digits, "-", "_" or ".": ${u.id}`);
    if (seen.has(u.id.toLowerCase())) throw new Problem(`Two units are called ${u.id} (capital letters do not count)`);
    seen.add(u.id.toLowerCase());
    if (u.target && targets.has(u.target)) throw new Problem(`Two units have the target ${u.target}`);
    targets.add(u.target);
    const recipe = u.recipe ?? spec.recipe;
    if (!recipe) throw new Problem(`Unit ${u.id} has no recipe`);
    if (u.switch_m && !distances(u.switch_m)) throw new Problem(`Unit ${u.id}: switch_m must be two rising distances in metres, or null`);
    const work = { id: u.id, params: u.params ?? {}, recipe: entry(recipe), input: u.target ? entry(`inputs/${u.id}.npz`) : null, switch_m: u.switch_m ?? switch_m };
    if (u.files) {                                          // named only when used, so that other units keep their fingerprint
      if (!Array.isArray(u.files) || !u.files.length) throw new Problem(`Unit ${u.id}: files must be a list of paths`);
      if (u.files.some((f) => /\.py$/i.test(f))) throw new Problem(`Unit ${u.id}: files are data; a Python helper belongs in "shared"`);
      work.files = u.files.map(entry);
    }
    if (u.accept) {
      try { checkLimits(u.accept); } catch (e) { throw new Problem(`Unit ${u.id}: ${e.message}`); }
      work.accept = { ...accept, ...u.accept };
    }
    return { ...work, target: u.target ?? null, fingerprint: sha(JSON.stringify([work, common])).slice(0, 12) };
  });
  const next = { schema_version: 1, job_id, revision, ...common, units: planned };
  const current = join(job, 'plan.json');
  if (existsSync(current)) {
    const old = readJson(current);
    if (JSON.stringify(old) === JSON.stringify(next)) return next;
    if (old.revision >= revision) throw new Problem(`The job changed: raise "revision" above ${old.revision}. Finished units that the change does not touch are kept.`);
  }
  writeWhole(join(job, 'plans', `plan-r${revision}.json`), next);
  writeWhole(current, next);
  return next;
}

// ---------------------------------------------------------------- state, read only from files
const folder = (u, attempt, worker) => `${u.fingerprint}-${attempt}-${worker}`;
function attempts(job, u, where) {
  return list(join(job, where, u.id)).map((n) => /^([0-9a-f]{12})-(\d+)-([^-]+?)(\.json|\.beat)?$/.exec(n)).filter((m) => m && m[1] === u.fingerprint)
    .map((m) => ({ attempt: Number(m[2]), worker: m[3], kind: m[4] ?? '' }));
}
export function stateOf(job, u, leaseMin = 20, now = Date.now()) {
  const results = attempts(job, u, 'results').sort((a, b) => a.attempt - b.attempt || (a.worker < b.worker ? -1 : 1));
  const done = [], broken = [], arriving = [], over = new Set();      // over: attempts that ended, whatever their claim says
  for (const r of results) {
    const name = folder(u, r.attempt, r.worker), at = join(job, 'results', u.id, name);
    if (existsSync(join(job, 'rejected', u.id, `${name}.json`))) { over.add(name); continue; }
    let receipt = null;
    try { receipt = readJson(join(at, 'result.json')); } catch { /* not there yet, or only half of it */ }
    if (receipt) done.push({ ...receipt, ...r, path: `results/${u.id}/${name}` });
    else if (existsSync(join(at, 'broken.json'))) { broken.push(r); over.add(name); }
    else if (now - statSync(at).mtimeMs < leaseMin * 60_000) arriving.push(r);       // files are being copied in; a slow shared folder may show this before the claim
  }
  const good = done.find((r) => r.verdict === 'pass');
  if (good) return { ...good, state: 'pass' };
  if (done.length) return { ...done.at(-1), state: 'fail' };
  if (arriving.length) return { state: 'running', attempt: arriving.at(-1).attempt, worker: arriving.at(-1).worker };
  const files = attempts(job, u, 'claims');
  const last = Math.max(0, ...files.map((f) => f.attempt), ...results.map((r) => r.attempt));
  const claims = files.filter((f) => f.kind === '.json' && f.attempt === last && !over.has(folder(u, f.attempt, f.worker)));
  for (const c of claims) {
    const base = join(job, 'claims', u.id, folder(u, c.attempt, c.worker));
    const beat = existsSync(`${base}.beat`);
    let at = 0;
    try { at = Date.parse(readJson(beat ? `${base}.beat` : `${base}.json`).at); } catch { at = now; }   // being written right now
    if (now - at < leaseMin * 60_000) return { state: 'running', attempt: last, worker: c.worker };
  }
  if (claims.length) return { state: 'lost', attempt: last, worker: claims[0].worker };
  if (broken.length) return { state: 'broken', attempt: last, worker: broken.at(-1).worker };
  return { state: 'open', attempt: last };
}

// ---------------------------------------------------------------- claim
const rank = (u, worker) => sha(`${u.id}/${worker}`);
/** Returns the attempt number, or 0 when somebody else has the unit. settleMs: how long the shared folder takes to show other people's files. */
export async function claim(job, u, worker, { leaseMin = 20, settleMs = 0, retryBroken = false, resume = false } = {}) {
  if (!WORKER.test(worker)) throw new Problem(`Worker name must be letters, digits, "_" or ".": ${worker}`);
  const s = stateOf(job, u, leaseMin);
  const mine = resume && s.state === 'running' && s.worker === worker;      // only on request: two containers might share a name by mistake
  if (!mine && !(s.state === 'open' || s.state === 'lost' || (s.state === 'broken' && retryBroken))) return 0;
  const attempt = mine ? s.attempt : (s.attempt ?? 0) + 1;
  const base = join(job, 'claims', u.id, folder(u, attempt, worker));
  if (!mine) {
    writeWhole(`${base}.json`, { unit: u.id, worker, attempt, at: new Date().toISOString() });
    if (settleMs) await sleep(settleMs);
    const rivals = attempts(job, u, 'claims').filter((f) => f.attempt === attempt && f.worker !== worker);
    const started = rivals.some((f) => f.kind === '.beat');
    if (started || rivals.some((f) => rank(u, f.worker) < rank(u, worker))) { rmSync(`${base}.json`, { force: true }); return 0; }
  }
  beat(job, u, attempt, worker);
  return attempt;
}
const beat = (job, u, attempt, worker) => writeWhole(join(job, 'claims', u.id, `${folder(u, attempt, worker)}.beat`), { at: new Date().toISOString() });

// ---------------------------------------------------------------- finish: copy, then the receipt last
const roleOf = (name) => (PREVIEW.test(name) ? 'preview' : /\.blend$/.test(name) ? 'editable_source' : /\.glb$/.test(name) ? 'export' : 'review_evidence');
async function filesIn(dir, base = '') {
  const out = [];
  for (const e of readdirSync(join(dir, base), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const path = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...await filesIn(dir, path));
    else if (e.isFile() && !['result.json', 'broken.json'].includes(path)) out.push({ path, role: roleOf(path), byte_length: statSync(join(dir, path)).size, sha256: await shaFile(join(dir, path)) });
  }
  return out;
}
const release = (job, u, attempt, worker) => { for (const x of ['.beat', '.json']) rmSync(join(job, 'claims', u.id, folder(u, attempt, worker) + x), { force: true }); };
export async function finish(job, u, attempt, worker, scratch) {
  const report = readJson(join(scratch, 'unit.json'));
  if (report.unit !== u.id || !['pass', 'fail'].includes(report.verdict)) throw new Problem(`unit.json in ${scratch} does not belong to ${u.id}`);
  const to = join(job, 'results', u.id, folder(u, attempt, worker));
  if (existsSync(join(to, 'result.json'))) throw new Problem(`${u.id}: this attempt already has a receipt`);
  const files = await filesIn(scratch);
  cpSync(scratch, to, { recursive: true });
  const tris = Object.fromEntries(['near', 'medium', 'far'].map((n) => [n, report.levels?.[n]?.tris]));
  writeWhole(join(to, 'result.json'), { schema_version: 1, unit: u.id, fingerprint: u.fingerprint, attempt, worker, verdict: report.verdict, failed: report.failed ?? [], look_at: report.look_at ?? [], blender: report.blender, tris, seconds: report.seconds, peak_mb: report.peak_mb, finished_at: new Date().toISOString(), files });
  return report;
}

// ---------------------------------------------------------------- work
export const pythonPath = () => process.env.LOD_PYTHON ?? join(process.env.LOD_VENV ?? join(ROOT, 'work', 'lod-venv'), process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const freeMb = () => Math.floor((process.availableMemory?.() ?? freemem()) / 2 ** 20);

function runOne(job, u, scratch, { command, threads, timeoutMin }) {
  return new Promise((done) => {
    const child = spawn(command[0], [...command.slice(1), '--job', resolve(job), '--unit', u.id, '--out', scratch, '--threads', String(threads)], { stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    const keep = (chunk) => { log = (log + chunk).slice(-200_000); };
    child.stdout.on('data', (chunk) => keep(String(chunk).split('\n').filter((line) => !line.startsWith('Fra:')).join('\n')));      // Blender's progress lines
    child.stderr.on('data', keep);
    let late = false;
    const timer = setTimeout(() => { late = true; keep(`\nstopped after ${timeoutMin} minutes\n`); child.kill('SIGKILL'); }, timeoutMin * 60_000);
    child.on('error', (e) => { clearTimeout(timer); done({ code: 127, signal: null, log: `${log}\n${e.message}` }); });
    child.on('close', (code, signal) => { clearTimeout(timer); done({ code: late ? 124 : code, signal: late ? null : signal, log }); });
    runOne.children.add(child);
    child.on('close', () => runOne.children.delete(child));
  });
}
runOne.children = new Set();

export async function work(job, options = {}) {
  const o = { worker: `w${randomBytes(4).toString('hex')}`, jobs: 0, only: null, leaseMin: 20, settleMs: 0, unitMb: 1500, reserveMb: 1500, timeoutMin: 30, beatMs: 60_000, retryBroken: false, resume: false, command: [pythonPath(), '-I', join(HERE, 'run_unit.py')], say: (t) => console.log(t), ...options };
  if (!WORKER.test(o.worker)) throw new Problem(`Worker name must be letters, digits, "_" or ".": ${o.worker}`);
  const p = readJson(join(job, 'plan.json'));
  if (p.toolkit !== toolkitVersion()) throw new Problem('This checkout of the skill is not the version the plan was made with. Use the same Officina commit, or make a new plan revision.');
  const units = p.units.filter((u) => !o.only || o.only.includes(u.id));
  const unknown = (o.only ?? []).filter((id) => !p.units.some((u) => u.id === id));
  if (unknown.length) throw new Problem(`Not in the plan: ${unknown.join(', ')}`);
  const cores = availableParallelism();
  const most = o.jobs || Math.max(1, Math.min(Math.floor(cores / 2), Math.floor((freeMb() - o.reserveMb) / o.unitMb)));
  const threads = Math.max(1, Math.floor(cores / most));
  const start = units.length ? parseInt(sha(o.worker).slice(0, 8), 16) % units.length : 0;      // workers begin at different places
  const queue = [...units.slice(start), ...units.slice(0, start)];
  const tally = { worker: o.worker, pass: [], fail: [], broken: [], done_before: [], left: {} };
  for (const u of units) if (['pass', 'fail'].includes(stateOf(job, u, o.leaseMin).state)) tally.done_before.push(u.id);
  let retries = Promise.resolve();                          // one repeat waits at a time, so that repeats cannot wait for each other
  const running = new Set(), waiting = new Set(), problems = [], free = freeMb();
  let unitMb = o.unitMb;
  const room = () => running.size < most && (!running.size || (free - (running.size + 1) * unitMb >= o.reserveMb && freeMb() >= unitMb + o.reserveMb));
  o.say(`${o.worker}: up to ${most} at a time, ${threads} threads each, ${free} MB free`);

  async function one(u, attempt) {
    const scratch = mkdtempSync(join(tmpdir(), `lod-${u.id}-`));
    const pulse = setInterval(() => { try { beat(job, u, attempt, o.worker); } catch (e) { o.say(`${u.id}: heartbeat not written: ${e.message}`); } }, o.beatMs);
    try {
      let run = await runOne(job, u, scratch, { ...o, threads });
      if ((run.signal || run.code > 128 || run.code < 0) && !work.stopping) {      // Blender itself fell over: once more from clean. A recipe error or a timeout is not repeated.
        o.say(`${u.id}: stopped by ${run.signal ?? run.code}, trying once more when there is room`);
        const need = o.beforeRetryMb ?? Math.ceil(o.unitMb * 1.5) + o.reserveMb;       // it may have run out of memory
        waiting.add(u.id);
        retries = retries.then(async () => { while (!work.stopping && running.size > waiting.size && freeMb() < need) await sleep(500); waiting.delete(u.id); });
        await retries;
        rmSync(scratch, { recursive: true });
        mkdirSync(scratch);
        if (!work.stopping) run = await runOne(job, u, scratch, { ...o, threads });
      }
      if (work.stopping) return release(job, u, attempt, o.worker);
      if (run.code !== 0 || !existsSync(join(scratch, 'unit.json'))) {
        writeWhole(join(job, 'results', u.id, folder(u, attempt, o.worker), 'broken.json'), { unit: u.id, worker: o.worker, attempt, code: run.code, signal: run.signal, log_end: run.log.slice(-6000) });
        tally.broken.push(u.id);
        return o.say(`${u.id}: BROKEN\n${run.log.trim().split('\n').slice(-6).join('\n')}`);
      }
      writeFileSync(join(scratch, 'run.log'), run.log);
      const report = await finish(job, u, attempt, o.worker, scratch);
      unitMb = Math.max(unitMb, Math.ceil((report.peak_mb ?? 0) * 1.2));
      tally[report.verdict].push(u.id);
      o.say(`${u.id}: ${report.verdict}${report.failed?.length ? ` (${report.failed.join('; ')})` : ''}, ${report.seconds} s, ${report.peak_mb} MB${report.look_at?.length ? `\n  look: ${report.look_at.join('; ')}` : ''}\n  results/${u.id}/${folder(u, attempt, o.worker)}/sheet.png`);
    } finally {
      clearInterval(pulse);
      rmSync(scratch, { recursive: true, force: true });
    }
  }
  const retried = new Set();
  for (let again = true; again && !work.stopping;) {         // pass over the list until nothing can be claimed any more
    again = false;
    for (const u of queue) {
      if (work.stopping) break;
      const state = stateOf(job, u, o.leaseMin).state;
      if (!['open', 'lost'].includes(state) && !(state === 'broken' && o.retryBroken && !retried.has(u.id)) && !(state === 'running' && o.resume && !retried.has(u.id))) continue;
      while (!room()) await Promise.race([...running, sleep(5000)]);
      const attempt = work.stopping ? 0 : await claim(job, u, o.worker, o);
      if (!attempt) continue;
      if (work.stopping) { release(job, u, attempt, o.worker); break; }
      retried.add(u.id);
      again = true;
      const t = one(u, attempt).catch((e) => { problems.push(`${u.id}: ${e.message}`); }).finally(() => running.delete(t));
      running.add(t);
      if (running.size < most) await Promise.race([sleep(3000), t]);         // see how much memory the first one takes
    }
    await Promise.all(running);
  }
  await Promise.all(running);
  for (const u of units) { const { state } = stateOf(job, u, o.leaseMin); if (state !== 'pass') (tally.left[state] ??= []).push(u.id); }
  if (problems.length) throw new Problem(problems.join('\n'));
  return tally;
}

// ---------------------------------------------------------------- collect: check every byte, choose one result per unit
export async function collect(job, { accepted = {}, leaseMin = 20, redoDamaged = false } = {}) {
  const p = readJson(join(job, 'plan.json'));
  const stray = Object.keys(accepted).filter((id) => !p.units.some((u) => u.id === id));
  if (stray.length) throw new Problem(`Not in the plan: ${stray.join(', ')}`);
  const chosen = [], missing = [], notes = [];
  let repainted = 0;
  for (const u of p.units) {
    const found = attempts(job, u, 'results').sort((a, b) => a.attempt - b.attempt || (a.worker < b.worker ? -1 : 1));
    const usable = [];
    let refused = 0;
    for (const f of found) {
      const path = `results/${u.id}/${folder(u, f.attempt, f.worker)}`;
      const rejected = join(job, 'rejected', u.id, `${folder(u, f.attempt, f.worker)}.json`);
      if (!existsSync(join(job, path, 'result.json'))) continue;
      let r = {}, bad = '';
      try { r = readJson(join(job, path, 'result.json')); } catch { bad = 'its receipt cannot be read (still copying?)'; }
      if (!bad && (r.unit !== u.id || r.fingerprint !== u.fingerprint || !Array.isArray(r.files))) bad = 'the receipt is for something else';
      if (!bad && !String(r.blender ?? '').startsWith(p.blender)) bad = `it was made with Blender ${r.blender}, the plan says ${p.blender}`;
      for (const file of bad ? [] : r.files) {
        let full;
        try { full = join(job, path, inside(file.path)); } catch { bad = `the receipt names a file outside its folder: ${file.path}`; break; }
        const same = existsSync(full) && statSync(full).size === file.byte_length && await shaFile(full) === file.sha256;
        if (same) continue;
        if (existsSync(full) && file.role === 'preview') repainted++;
        else { bad = `${file.path} is ${existsSync(full) ? 'not the file that was made' : 'not here (still copying?)'}`; break; }
      }
      if (bad) {
        refused++;
        notes.push(`${path}: not used, ${bad}`);
        if (redoDamaged && !existsSync(rejected)) writeWhole(rejected, { reason: bad, at: new Date().toISOString() });
      }
      else {
        rmSync(rejected, { force: true });                   // it was copied again and is whole now
        usable.push({ unit: u.id, target: u.target, path, attempt: f.attempt, worker: f.worker, verdict: r.verdict, failed: r.failed, tris: r.tris });
      }
    }
    const pick = usable.find((r) => r.verdict === 'pass') ?? (accepted[u.id] ? usable.at(-1) : null);
    if (usable.length > 1) notes.push(`${u.id}: ${usable.length} finished results; ${pick ? `used ${pick.path}` : 'none used'}`);
    if (pick) chosen.push(pick.verdict === 'pass' ? pick : { ...pick, accepted_because: accepted[u.id] });
    else missing.push({ unit: u.id, state: refused && !usable.length ? 'damaged' : stateOf(job, u, leaseMin).state, failed: usable.at(-1)?.failed });
  }
  if (repainted) notes.push(`${repainted} pictures are not byte for byte what was made (some shared folders add information to pictures). Look at them; models are always compared exactly.`);
  const out = { schema_version: 1, job_id: p.job_id, revision: p.revision, complete: !missing.length, chosen, missing, notes };
  writeWhole(join(job, 'outputs', `collected-r${p.revision}.json`), out);
  return out;
}

// ---------------------------------------------------------------- pack: the subset one separate session needs
export function pack(job, ids, to) {
  const p = readJson(join(job, 'plan.json'));
  if (existsSync(to)) throw new Problem(`Already there: ${to}`);
  const units = ids.map((id) => p.units.find((u) => u.id === id) ?? (() => { throw new Problem(`Not in the plan: ${id}`); })());
  writeWhole(join(to, 'plan.json'), { ...p, units, part_of: p.units.length });
  for (const path of new Set([...p.shared.map((e) => e.path), ...units.flatMap((u) => [u.recipe.path, u.input?.path, ...(u.files ?? []).map((e) => e.path)]).filter(Boolean)])) cpSync(join(job, path), join(to, path));
  return units.length;
}

// ---------------------------------------------------------------- command line
const HELP = `units.mjs <command> --job DIR
  plan                                  read job.json, check the files, write plan.json
  status                                where every unit stands
  work [--worker NAME] [--jobs N]       claim, run and hand in units until none is left
       [--only a,b] [--settle-s 20] [--lease-min 20] [--unit-mb 1500] [--timeout-min 30] [--retry-broken]
       [--resume]                     go on with this --worker's own unfinished claims after a restart
  pack --only a,b --out DIR             copy what a session without the shared folder needs
  collect [--accept "unit=reason"]      check every file and choose one result per unit
          [--redo-damaged]             give units with a damaged result back to the workers`;
export function parse(argv) {
  const [command, ...rest] = argv, o = { accept: [] };
  for (let i = 0; i < rest.length; i++) {
    const k = /^--([a-z-]+)$/.exec(rest[i])?.[1];
    if (!k) throw new Problem(`Not understood: ${rest[i]}`);
    if (['retry-broken', 'resume', 'redo-damaged'].includes(k)) { o[k] = true; continue; }
    const v = rest[++i];
    if (v === undefined || !['job', 'worker', 'jobs', 'only', 'settle-s', 'lease-min', 'unit-mb', 'timeout-min', 'out', 'accept'].includes(k)) throw new Problem(`Not understood: --${k}`);
    if (['jobs', 'settle-s', 'lease-min', 'unit-mb', 'timeout-min'].includes(k) && !(Number(v) >= 0)) throw new Problem(`--${k} needs a number`);
    if (k === 'accept') o.accept.push(v); else o[k] = v;
  }
  return { command, o };
}
async function main() {
  const { command, o } = parse(process.argv.slice(2));
  if (!command || command === 'help') return console.log(HELP);
  if (!o.job) throw new Problem('--job is required');
  const only = o.only?.split(',').map((x) => x.trim()).filter(Boolean) ?? null;
  const leaseMin = Number(o['lease-min'] ?? 20);
  if (command === 'plan') { const p = plan(o.job); return console.log(`plan r${p.revision}: ${p.units.length} units`); }
  if (command === 'status') {
    const p = readJson(join(o.job, 'plan.json')), count = {};
    for (const u of p.units) { const s = stateOf(o.job, u, leaseMin); count[s.state] = (count[s.state] ?? 0) + 1; console.log(`${s.state.padEnd(8)} ${u.id}${s.worker ? `  ${s.worker} #${s.attempt}` : ''}${s.failed?.length ? `  ${s.failed.join('; ')}` : ''}${s.path ? `  ${s.path}` : ''}`); }
    return console.log(JSON.stringify(count));
  }
  if (command === 'work') {
    for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { work.stopping = true; for (const c of runOne.children) c.kill('SIGKILL'); });
    const t = await work(o.job, { ...(o.worker && { worker: o.worker }), jobs: Number(o.jobs ?? 0), only, leaseMin, settleMs: Number(o['settle-s'] ?? 0) * 1000, unitMb: Number(o['unit-mb'] ?? 1500), timeoutMin: Number(o['timeout-min'] ?? 30), retryBroken: !!o['retry-broken'], resume: !!o.resume });
    console.log(JSON.stringify(t));
    if (work.stopping || Object.keys(t.left).some((k) => k !== 'running')) process.exitCode = 1;       // running: somebody else has it
    return;
  }
  if (command === 'pack') { if (!only || !o.out) throw new Problem('pack needs --only and --out'); return console.log(`${pack(o.job, only, o.out)} units packed`); }
  if (command === 'collect') {
    const accepted = Object.fromEntries(o.accept.map((x) => { const i = x.indexOf('='); if (i < 1 || !x.slice(i + 1).trim()) throw new Problem('--accept "unit=reason"'); return [x.slice(0, i), x.slice(i + 1).trim()]; }));
    const r = await collect(o.job, { accepted, leaseMin, redoDamaged: !!o['redo-damaged'] });
    for (const n of r.notes) console.log(`note: ${n}`);
    for (const m of r.missing) console.log(`missing: ${m.unit} (${m.state})${m.failed?.length ? ` ${m.failed.join('; ')}` : ''}`);
    console.log(`${r.chosen.length} of ${r.chosen.length + r.missing.length} units collected`);
    if (!r.complete) process.exitCode = 1;
    return;
  }
  throw new Problem(HELP);
}
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  main().catch((e) => { console.error(e instanceof Problem ? e.message : e.stack); process.exitCode = 1; });
}
