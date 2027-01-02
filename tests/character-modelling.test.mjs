import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, read, REQUIRED } from '../.agents/skills/character-modelling/scripts/check_glb.mjs';

// Without Blender: a tiny figure of a few triangles is written here and then damaged on purpose. The real path is run by the skill's example/try.sh.
const SKILL = join(dirname(fileURLToPath(import.meta.url)), '../.agents/skills/character-modelling');
const AT = { hips: [0, .7, 0], spine: [0, .8, 0], chest: [0, .9, 0], neck: [0, 1.05, 0], head: [0, 1.1, 0], Shoulder: [.03, 1.03, 0], UpperArm: [.11, 1.01, 0], LowerArm: [.22, .9, 0], Hand: [.33, .8, 0], UpperLeg: [.06, .7, 0], LowerLeg: [.06, .4, 0], Foot: [.06, .08, 0], Toes: [.06, .02, .06] };
const UP = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', Shoulder: 'chest', UpperArm: 'Shoulder', LowerArm: 'UpperArm', Hand: 'LowerArm', UpperLeg: 'hips', LowerLeg: 'UpperLeg', Foot: 'LowerLeg', Toes: 'Foot' };

function figure() {
  const bones = [...REQUIRED, 'leftToes', 'rightToes'].map((name) => {
    const side = /^(left|right)/.exec(name)?.[0], plain = side ? name.slice(side.length) : name, up = UP[plain], [x, y, z] = AT[plain];
    return { name, at: [side === 'right' ? -x : x, y, z], parent: up && (/^[A-Z]/.test(up) ? side + up : up) };
  });
  // one triangle on every bone, two from the ground to the crown, and one more whose last corner shares a place with another, as at a texture seam
  const P = [[.1, 0, 0], [.2, 0, 0], [.1, 1.4, 0], [-.1, 0, 0], [-.2, 0, 0], [-.1, 1.4, 0], [.1, 1.4, 0], [.3, 0, 0]], J = P.map(() => [0, 0, 0, 0]), I = [0, 1, 2, 3, 5, 4, 1, 7, 6];
  bones.forEach((b, i) => { const [x, y, z] = b.at, n = P.length; P.push([x - .01, y, z], [x + .01, y, z], [x, y + .01, z]); I.push(n, n + 1, n + 2); J.push([i, 0, 0, 0], [i, 0, 0, 0], [i, 0, 0, 0]); });
  P.slice(0, 8).forEach((_, e) => { J[e] = [bones.findIndex((b) => b.name === (P[e][1] > 1 ? 'head' : P[e][0] > 0 ? 'leftFoot' : 'rightFoot')), 0, 0, 0]; });
  const key = (on) => P.map((p) => (on(p) ? [0, -.01, 0] : [0, 0, 0]));
  return {
    bones, P, N: P.map(() => [0, 0, 1]), U: P.map(() => [.5, .5]), J, W: P.map(() => [1, 0, 0, 0]), I,
    keys: { blink: key((p) => p[1] > 1.2), blinkLeft: key((p) => p[1] > 1.2 && p[0] > 0), blinkRight: key((p) => p[1] > 1.2 && p[0] < 0) }, bind: (m) => m, change: (g) => g,
  };
}
function glb(f) {
  const parts = [], views = [], accessors = []; let size = 0;
  const put = (rows, type, Kind, code) => {
    const a = Kind.from(rows.flat()), b = Buffer.from(a.buffer), pad = Buffer.alloc((4 - (b.length % 4)) % 4); views.push({ buffer: 0, byteOffset: size, byteLength: b.length }); parts.push(b, pad); size += b.length + pad.length;
    const extra = type === 'VEC3' ? { min: [0, 1, 2].map((c) => Math.min(...rows.map((r) => r[c]))), max: [0, 1, 2].map((c) => Math.max(...rows.map((r) => r[c]))) } : {};
    return accessors.push({ bufferView: views.length - 1, componentType: code, count: rows.length, type, ...extra }) - 1;
  };
  const f32 = (rows, type) => put(rows, type, Float32Array, 5126), index = Object.fromEntries(f.bones.map((b, i) => [b.name, i]));
  const nodes = f.bones.map((b) => { const p = b.parent ? f.bones[index[b.parent]].at : [0, 0, 0]; return { name: b.name, translation: b.at.map((v, k) => v - p[k]), ...(b.scale && { scale: b.scale }) }; });
  f.bones.forEach((b, i) => { if (b.parent) (nodes[index[b.parent]].children ??= []).push(i); });
  const attributes = { POSITION: f32(f.P, 'VEC3'), NORMAL: f32(f.N, 'VEC3'), TEXCOORD_0: f32(f.U, 'VEC2'), JOINTS_0: put(f.J, 'VEC4', Uint8Array, 5121), WEIGHTS_0: f32(f.W, 'VEC4') }, indices = put(f.I.map((i) => [i]), 'SCALAR', Uint16Array, 5123);
  const targets = Object.values(f.keys).map((k) => ({ POSITION: f32(k, 'VEC3') })), inverse = f32(f.bones.map((b) => f.bind([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...b.at.map((v) => -v), 1], b)), 'MAT4');
  nodes.push({ name: 'Body', mesh: 0, skin: 0 });
  const g = f.change({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [index.hips, nodes.length - 1] }], nodes, skins: [{ joints: f.bones.map((_, i) => i), inverseBindMatrices: inverse }], meshes: [{ primitives: [{ attributes, indices, targets }], extras: { targetNames: Object.keys(f.keys) } }], accessors, bufferViews: views, buffers: [{ byteLength: size }] });
  let j = Buffer.from(JSON.stringify(g)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, ' ')]); const head = Buffer.alloc(20), mid = Buffer.alloc(8), bin = Buffer.concat(parts);
  head.write('glTF', 0, 'latin1'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + j.length + bin.length, 8); head.writeUInt32LE(j.length, 12); head.writeUInt32LE(0x4e4f534a, 16); mid.writeUInt32LE(bin.length, 0); mid.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, j, mid, bin]);
}
const WANT = { height_m: [1.35, 1.45], max_triangles: 30, max_bones: 30, max_draws: 1, max_open_edges: 90, bones: ['leftToes'], expressions: ['blink', 'blinkLeft', 'blinkRight'] };

test('a sound figure passes, and what was not limited is named', () => {
  const r = check(glb(figure()), WANT);
  assert.deepEqual(r.errors, []);
  assert.deepEqual([r.facts.triangles, r.facts.bones, r.facts.draws, r.facts.height_m], [3 + REQUIRED.length + 2, REQUIRED.length + 2, 1, 1.4]);
  assert.equal(r.facts.expressions.blink.most_mm, 10);
  assert.deepEqual(r.not_checked, []);
  assert.ok(check(glb(figure())).not_checked.includes('max_triangles'));
});

const FAULTS = {
  'a bone is missing': [(f) => { f.bones = f.bones.filter((b) => b.name !== 'rightToes').map((b) => (b.name === 'neck' ? { ...b, name: 'Neck1' } : b.parent === 'neck' ? { ...b, parent: 'Neck1' } : b)); }, /bones missing: neck/, /leftToes has no partner/],
  'left and right are exchanged': [(f) => { for (const b of f.bones) b.at[0] *= -1; }, /left is on the wrong side/],
  'it faces the wrong way': [(f) => { for (const b of f.bones) b.at[2] *= -1; }, /has to face \+Z/],
  'the resting pose is not the bound pose': [(f) => { f.bind = (m, b) => (b.name === 'leftHand' ? m.with(12, m[12] + .05) : m); }, /resting pose of the skeleton/],
  'a bone has a scale': [(f) => { const b = f.bones.find((x) => x.name === 'head'); b.scale = [2, 2, 2]; }, /scale of their own: head/],
  'a vertex hangs on no bone': [(f) => { f.W[1] = [0, 0, 0, 0]; }, /1 vertices without a bone/],
  'a weight is negative': [(f) => { f.W[1] = [1.5, -.5, 0, 0]; }, /1 negative weights/],
  'a weight is not a number': [(f) => { f.W[1] = [NaN, 0, 0, 0]; }, /not numbers/],
  'an expression is not a number': [(f) => { f.keys.blink[3] = [0, NaN, 0]; }, /not numbers/],
  'everything hangs on the hips': [(f) => { const h = f.bones.findIndex((b) => b.name === 'hips'); f.J = f.J.map(() => [h, 0, 0, 0]); }, /nothing hangs mainly on: head, leftUpperArm/],
  'the weights of left and right are exchanged': [(f) => { const o = (i) => f.bones.findIndex((b) => b.name === f.bones[i].name.replace(/^(left|right)/, (x) => (x === 'left' ? 'right' : 'left'))); f.J = f.J.map(([i]) => [o(i), 0, 0, 0]); }, /lies somewhere else: .*leftHand/],
  'a hand hangs on the hips': [(f) => { f.bones.find((b) => b.name === 'leftHand').parent = 'hips'; }, /leftHand doesn't hang on leftLowerArm/],
  'one elbow sits elsewhere': [(f) => { f.bones.find((b) => b.name === 'leftLowerArm').at[2] += .05; }, /not the mirror image of the other side: leftLowerArm \(50/],
  'the surface is turned inside out': [(f) => { for (let i = 0; i < f.I.length; i += 3) [f.I[i], f.I[i + 1]] = [f.I[i + 1], f.I[i]]; }, /turned inside out/],
  'one face is turned': [(f) => { f.P.push([.3, 0, 0], [.4, 0, 0], [.35, .1, 0], [.35, -.0005, 0]); for (let i = 0; i < 4; i++) { f.N.push([0, 0, 1]); f.U.push([0, 0]); f.J.push([11, 0, 0, 0]); f.W.push([1, 0, 0, 0]); for (const k of Object.values(f.keys)) k.push([0, 0, 0]); } const n = f.P.length; f.I.push(n - 4, n - 3, n - 2, n - 4, n - 3, n - 1); }, /one face looks out and its neighbour looks in/],
  'there is a hole': [(f) => { f.want = { max_open_edges: 60 }; }, /open edges, allowed are 60/],
  'the units are centimetres': [(f) => { for (const b of f.bones) b.at = b.at.map((v) => v * 100); f.P = f.P.map((p) => p.map((v) => v * 100)); }, /glTF counts in metres/],
  'the texture is damaged': [(f) => { f.change = (g) => { g.images = [{ bufferView: 0, mimeType: 'image/png' }]; return g; }; }, /image 0 is damaged/],
  'weights do not add up': [(f) => { f.W[1] = [.5, .2, 0, 0]; }, /don't add up/],
  'a seam tears': [(f) => { f.J[6] = [0, 0, 0, 0]; }, /it tears there/],
  'an expression tears a seam': [(f) => { f.keys.blink[6] = [0, 0, 0]; }, /it tears there/],
  'it floats': [(f) => { for (const p of f.P) p[1] += .05; }, /not on the ground/, /height 1\.450|height/],
  'a normal is missing': [(f) => { f.N[2] = [0, 0, 0]; }, /normals without length one/],
  'a triangle has no area': [(f) => { f.I[1] = 0; }, /triangles without area/],
  'an expression is missing': [(f) => { delete f.keys.blinkRight; }, /expression missing: blinkRight/],
  'an expression does nothing': [(f) => { f.keys.blink = f.keys.blink.map(() => [0, 0, 0]); }, /"blink" moves nothing/],
  'an expression throws a vertex away': [(f) => { f.keys.blink[2] = f.keys.blink[6] = [0, 0, .5]; }, /throws a vertex/],
  'a left expression moves the right side': [(f) => { f.keys.blinkLeft[5] = [0, -.01, 0]; }, /also moves the right side/],
  'too many triangles': [(f) => { f.I.push(...f.I, ...f.I, ...f.I); }, /96 triangles, allowed are 30/],
  'an expression is switched on': [(f) => { f.change = (g) => { g.meshes[0].weights = [0, 1, 0]; return g; }; }, /rests with an expression/],
  'the texture lies outside': [(f) => { f.change = (g) => ({ ...g, images: [{ uri: 'skin.png' }] }); }, /refers to a file outside/],
  'the mesh is not bound': [(f) => { f.change = (g) => { delete g.nodes.at(-1).skin; return g; }; }, /isn't bound to the skeleton/],
};
for (const [name, [damage, ...expected]] of Object.entries(FAULTS)) test(`noticed: ${name}`, () => {
  const f = figure(); damage(f); const r = check(glb(f), { ...WANT, height_m: [1.35, 1.44], ...f.want });
  assert.equal(r.ok, false);
  for (const e of expected) assert.ok(r.errors.some((x) => e.test(x)), `${e} not in: ${r.errors.join(' | ')}`);
});

test('a skeleton that lies on its back in the file and is turned and scaled upright passes all the same', () => {
  const f = figure(), c = Math.SQRT1_2;
  f.change = (g) => { const root = g.scenes[0].nodes[0]; g.nodes.push({ name: 'Armature', rotation: [-c, 0, 0, c], scale: [.01, .01, .01], children: [root] }); g.scenes[0].nodes[0] = g.nodes.length - 1; return g; };
  // the same figure, written in centimetres with the height along z
  const lie = ([x, y, z]) => [x * 100, -z * 100, y * 100]; f.P = f.P.map(lie); for (const b of f.bones) b.at = lie(b.at); f.N = f.N.map(([x, y, z]) => [x, -z, y]); for (const k of Object.keys(f.keys)) f.keys[k] = f.keys[k].map(lie);
  const r = check(glb(f), WANT); assert.deepEqual(r.errors, []); assert.equal(r.facts.height_m, 1.4); assert.equal(r.facts.expressions.blink.most_mm, 10);
});

test('a skin without bind matrices, and several skins on one skeleton, are read', () => {
  const f = figure(); f.change = (g) => { g.skins.push({ ...g.skins[0], joints: [...g.skins[0].joints] }); g.nodes.push({ name: 'Copy', mesh: 0, skin: 1 }); g.scenes[0].nodes.push(g.nodes.length - 1); return g; };
  assert.deepEqual(check(glb(f), { ...WANT, max_triangles: 99, max_draws: 2, max_open_edges: 200 }).errors, []);
  const q = figure(); q.change = (g) => { delete g.skins[0].inverseBindMatrices; return g; }; assert.ok(check(glb(q), WANT).errors.some((e) => /resting pose/.test(e)));
});

test('other bone names can be given', () => {
  const f = figure(); for (const b of f.bones) { b.name = `rig_${b.name}`; if (b.parent) b.parent = `rig_${b.parent}`; }
  const bytes = (() => { const hips = f.bones.find((b) => b.name === 'rig_hips'); hips.name = 'hips'; for (const b of f.bones) if (b.parent === 'rig_hips') b.parent = 'hips'; return glb(f); })();
  const names = Object.fromEntries([...REQUIRED, 'leftToes', 'rightToes'].filter((n) => n !== 'hips').map((n) => [n, `rig_${n}`]));
  assert.ok(check(bytes, WANT).errors.some((e) => /bones missing/.test(e)));
  assert.deepEqual(check(bytes, { ...WANT, bone_names: names }).errors, []);
});

test('a file that was cut off on the way is refused, and the command line says so with its exit code', (t) => {
  const bytes = glb(figure()); assert.throws(() => read(bytes.subarray(0, bytes.length - 8)), /cut off/); assert.throws(() => read(Buffer.from('not a model at all')), /not a glTF/);
  const dir = mkdtempSync(join(tmpdir(), 'character-test-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'a.glb'), bytes); writeFileSync(join(dir, 'want.json'), JSON.stringify({ ...WANT, max_bones: 3 }));
  const run = (...a) => spawnSync(process.execPath, [join(SKILL, 'scripts/check_glb.mjs'), ...a], { cwd: dir, encoding: 'utf8' });
  assert.equal(run('a.glb').status, 0); const r = run('a.glb', 'want.json', '--json', 'report.json'); assert.equal(r.status, 1); assert.match(r.stdout, /ERROR .* bones, allowed are 3/);
  assert.equal(JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')).ok, false);
});

for (const name of ['courier', 'stargazer']) test(`the limits of ${name} name bones and expressions that its recipe makes`, () => {
  const want = JSON.parse(readFileSync(join(SKILL, `example/${name}.json`), 'utf8')), recipe = readFileSync(join(SKILL, `example/${name}.py`), 'utf8');
  for (const e of want.expressions) assert.ok(recipe.includes(`'${e}'`), e);
  for (const b of want.bones.filter((x) => /^(hair|scarf)/.test(x))) assert.ok(recipe.includes(b.replace(/\d$/, '')), b);
});

test('a sheet that is seen from both sides may be turned over, and is named', () => {
  const f = figure(); for (let i = 0; i < f.I.length; i += 3) [f.I[i], f.I[i + 1]] = [f.I[i + 1], f.I[i]];
  f.change = (g) => { g.materials = [{ name: 'line', doubleSided: true }]; g.meshes[0].primitives[0].material = 0; return g; };
  const r = check(glb(f), WANT); assert.ok(!r.errors.some((e) => /inside out/.test(e))); assert.ok(r.notes.some((e) => /inside out.*both sides/.test(e)), r.notes.join(' | '));
});

// The recipes and the nets need numpy and scipy, not Blender. Skipped where they are missing.
const PYTHON = [process.env.LOD_VENV && join(process.env.LOD_VENV, 'bin/python'), join(SKILL, '../../../work/lod-venv/bin/python'), 'python3'].find((p) => p && spawnSync(p, ['-I', '-c', 'import numpy, scipy'], { stdio: 'ignore' }).status === 0);
const NETS = `
import importlib.util, json, re, sys
import numpy as np
sys.path.insert(0, sys.argv[1] + '/scripts')
from charkit.body import extend, lathe, repeat, ring
from charkit.hair import Guide, block, strands_of
from charkit.head import Head
from charkit.mesh import Net
from charkit.rig import REQUIRED
def closed(net):
    F = np.array(net.f); E = np.concatenate([np.sort(F[:, [i, (i + 1) % 4]], 1) for i in range(4)]); E = E[E[:, 0] != E[:, 1]]; _, n = np.unique(E, axis=0, return_counts=True); return bool((n == 2).all())
n_ = Net(); top = n_.add(ring(0, 0, 1, .05, .05, .05, 12)); e = extend(n_, top, [(0, 0, .9), (0, 0, .8), (0, 0, .7), (0, 0, .702), (0, 0, .75)], [.05, .05, .05, .047, .046], (0, 0, -1)); Q = n_.points()[e]
hem = float(np.linalg.norm(Q[-1][:, :2] - Q[-3][:, :2], axis=1).max())
h = Head(); net = h.build(); moves = h.expressions() if hasattr(h, 'expressions') else {}; out = {'hem': hem}
g = Guide(h); w, t = [(0, .020), (1, .002)], [(0, .008), (1, .001)]
out['block'] = [closed(block(g, [([(20 * i, 1.36, 0), (20 * i + 4, 1.22, 0), (20 * i + 6, 1.10, 0)], 1) for i in range(k)], w, t)[0]) for k in (1, 2, 3, 5)]
out['lathe'] = closed(lathe([(0, 0), (.01, 0), (.01, .004), (0, .005)])); i, x = strands_of(np.array([-.5, .5, 1.5, 3.4])); out['strands'] = [i.tolist(), x.round(3).tolist()]; out['repeat'] = len(repeat([(0, 0, 0), (1, 0, 0)], 7))
c, k = h.crease(moves); at = c.points(); M = np.array(k['blink']).reshape(-1, 3); o = np.argsort(at[:, 0]); fit = np.polyfit(at[o, 0], M[o, 2], 2); out['even'] = float(np.abs(np.polyval(fit, at[:, 0]) - M[:, 2]).max())
for who in ('courier', 'stargazer'):
    def load(name):
        s = importlib.util.spec_from_file_location(name, f'{sys.argv[1]}/example/{name}.py'); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
    c = load(who).make(); clip = load(who + '_clip').CLIP; want = json.load(open(f'{sys.argv[1]}/example/{who}.json')); bones = {b[0] for b in c.rig.bones}; parts = {p.name for p in c.parts}; used = set(clip['late']) | set(clip['swing']) | set(clip['follow']) | {b for _, p, _ in clip['keys'] for n in p['bones'] for b in ([n.replace('both', s, 1) for s in ('left', 'right')] if n.startswith('both') else [n])}
    out[who] = dict(missing=sorted((used | set(want['follow']) | set(want['bones']) | set(REQUIRED)) - bones), parts=sorted((set(want['attached']) | set(want['attached'].values())) - parts), expressions=sorted({e for _, p, _ in clip['keys'] for e in p.get('expressions', {})} - set(c.expressions)), ends=clip['keys'][-1][0] < clip['frames'])
print(json.dumps(out))
`;
test('hair blocks and turned parts are closed, and clips and limits name only what the recipes make', { skip: PYTHON ? false : 'numpy or scipy is missing' }, () => {
  const r = spawnSync(PYTHON, ['-I', '-c', NETS, SKILL], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const o = JSON.parse(r.stdout.trim().split('\n').at(-1));
  assert.deepEqual(o.block, [true, true, true, true]); assert.equal(o.lathe, true); assert.ok(o.hem < .006, `a hem led back inside is turned over: ${o.hem}`); assert.deepEqual(o.strands, [[0, 0, 1, 2], [-.5, .5, -.5, -.6]]); assert.equal(o.repeat, 7); assert.ok(o.even < .0012, `the fold of the lid shakes by ${o.even}`);
  for (const who of ['courier', 'stargazer']) assert.deepEqual(o[who], { missing: [], parts: [], expressions: [], ends: true }, who);
});

test('a bone whose axes ignore the joint is named, one that folds around an axis of its own is not', () => {
  // the bones of the tiny figure have the axes of the world: fine with level arms, 45 degrees off with arms that hang at a slant
  const f = figure(), off = check(glb(f), { ...WANT, max_fold_off_deg: 10 }); assert.ok(off.errors.some((e) => /leftLowerArm \(\d+ degrees\), rightLowerArm/.test(e)), off.errors.join());
  assert.ok(check(glb(f), WANT).notes.some((e) => /roll of the bone/.test(e)));
  const level = figure(); for (const b of level.bones) if (/UpperArm|LowerArm|Hand/.test(b.name)) b.at = [b.at[0], 1.01, 0];
  const r = check(glb(level), { ...WANT, max_fold_off_deg: 10 }); assert.ok(!r.errors.some((e) => /own axes/.test(e)), r.errors.join()); assert.deepEqual([r.facts.folds_around.leftLowerArm, r.facts.folds_around.rightLowerArm], ['-Y', '+Y']);
});

const BPY = PYTHON && spawnSync(PYTHON, ['-I', '-c', 'import bpy'], { stdio: 'ignore' }).status === 0;
const BENDS = `
import json, math, sys
sys.path.insert(0, sys.argv[1] + '/scripts')
import bpy
from mathutils import Quaternion, Vector
from charkit import blend, joints, motion, pose
from charkit.rig import Rig
# a skeleton of sticks. slant: how far the arms hang, so that nothing depends on one resting pose
def sticks(slant):
    r = Rig(); c, s = math.cos(math.radians(slant)), math.sin(math.radians(slant)); arm = lambda x: (.12 + x * c, .004 if .2 < x < .3 else 0, 1.0 - x * s)
    r.chain(['hips', 'spine', 'chest', 'neck', 'head'], None, [(0, 0, .7), (0, 0, .8), (0, 0, .9), (0, 0, 1.05), (0, 0, 1.1), (0, 0, 1.4)]); r.add('leftShoulder', 'chest', (.03, 0, 1.02), arm(0), True)
    r.chain(['leftUpperArm', 'leftLowerArm', 'leftHand'], 'leftShoulder', [arm(0), arm(.22), arm(.42), arm(.48)], True); r.chain(['leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes'], 'hips', [(.06, 0, .68), (.06, -.006, .38), (.06, 0, .07), (.06, -.09, .02), (.06, -.13, .02)], True)
    for f, y in (('Index', -.024), ('Middle', -.008), ('Ring', .008), ('Little', .024)): r.chain(['left' + f + j for j in ('Proximal', 'Intermediate', 'Distal')], 'leftHand', [tuple(Vector(arm(.48 + k * .02)) + Vector((0, y * (1 + .2 * k), 0))) for k in range(4)], True)
    return blend.armature(r)
def found(arm, bones, raw=None, hands={}):
    pose.clear(arm); pose.apply(arm, {'bones': bones, 'hands': hands}); q = raw and arm.pose.bones[raw[0]]
    if raw: q.rotation_quaternion = q.rotation_quaternion @ Quaternion(raw[1], math.radians(raw[2]))
    bpy.context.view_layer.update(); return sorted({f'{b} {w}' for b, w, *_ in joints.Joints(arm).wrong()})
out = {}
for slant in (0, 30, 36, 45, 60):
    a = sticks(slant); o = out[slant] = dict(poses={n: found(a, p['bones'], hands=p.get('hands', {})) for n, p in pose.POSES.items()})
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    o['fold'] = {b: found(a, {}, (b, X, 60)) for b in ('leftLowerArm', 'rightLowerArm', 'leftLowerLeg', 'rightLowerLeg', 'leftIndexIntermediate', 'rightLittleIntermediate')}      # around its own X every hinge folds the right way
    o['back'] = {b: found(a, {}, (b, X, -40)) for b in ('leftLowerArm', 'rightLowerLeg', 'leftIndexIntermediate')}; o['across'] = found(a, {}, ('leftLowerArm', Z, 54)); o['wrung'] = found(a, {}, ('rightHand', Y, 68))
    o['raised'] = found(a, {'leftUpperArm': {'lift': 'up'}, 'leftShoulder': {'lift': 12}})
    def side(b, bones):
        pose.clear(a); pose.apply(a, {'bones': bones}); bpy.context.view_layer.update(); J = joints.Joints(a); return J.turned(b) @ J.turn @ (a.data.bones[b].tail_local - a.data.bones[b].head_local)
    o['front'] = [side(s + 'UpperArm', {s + 'UpperArm': {'bend': 30, 'lift': l}}).y < -.05 for s in ('left', 'right') for l in (-20, 0, 20, 50, 80)] + [side('leftUpperLeg', {'leftUpperLeg': {'bend': 30}}).y < 0, side('rightFoot', {'rightFoot': {'bend': 30}}).z > 0]
    # a hand that is given by its place gets there, also with a bent and turned trunk, and the elbow stays a hinge
    W = {'left': {'at': (.1, -.5, .1), 'fingers': (-.6, -.4, -.6), 'palm': (0, 1, 0)}}; lean = {'hips': {'turn': 20}, 'spine': {'bend': 15}}; o['reach'] = found(a, lean, hands=W); t = pose.table(a); k = [t.at['left' + f + 'Proximal'] for f in joints.FINGERS]; w = t.at['leftHand']; mid = w + (sum(k, Vector()) / 4 - w) * .6
    M = a.pose.bones['leftHand'].matrix @ a.data.bones['leftHand'].matrix_local.inverted(); hips = Quaternion((0, 0, 1), math.radians(20)); arm_ = (t.at['leftLowerArm'] - t.at['leftUpperArm']).length + (w - t.at['leftLowerArm']).length; o['miss'] = (M @ mid - t.at['hips'] - hips @ Vector(W['left']['at']) * arm_).length
try: found(a, {}, hands={'left': {'at': (2, 0, 0), 'fingers': (1, 0, 0), 'palm': (0, 0, -1)}}); out['far'] = ''
except SystemExit as e: out['far'] = str(e)
out['refused'] = motion.wrong(dict(name='x', fps=24, frames=9, keys=[(0, {'bones': {'leftLowerArm': {'lift': 80}, 'bothLowerLeg': {'turn': 5}, 'head': {'nod': 3}}}, 'soft'), (9, {'bones': {'leftLowerArm': {'fold': 80, 'twist': 20}}}, 'soft')]), {'leftLowerArm', 'leftLowerLeg', 'rightLowerLeg', 'head'}, set())
print(json.dumps(out)); blend.leave(0)
`;
test('joints fold one way only: every pose passes, a limb bent backwards, sideways or wrung is caught', { skip: BPY ? false : 'bpy is missing' }, () => {
  const r = spawnSync(PYTHON, ['-I', '-c', BENDS, SKILL], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const o = JSON.parse(r.stdout.trim().split('\n').at(-1));
  for (const slant of ['0', '30', '36', '45', '60']) {
    const q = o[slant]; for (const [n, l] of Object.entries(q.poses)) assert.deepEqual(l, [], `${n}, arms at ${slant}`); for (const [b, l] of Object.entries(q.fold)) assert.deepEqual(l, [], `${b}, arms at ${slant}`);
    assert.deepEqual(q.back, { leftLowerArm: ['leftLowerArm LowerArm fold'], rightLowerLeg: ['rightLowerLeg LowerLeg fold'], leftIndexIntermediate: ['leftIndexIntermediate Intermediate fold'] });
    assert.deepEqual(q.reach, [], `hand at a place, arms at ${slant}`); assert.ok(q.miss < .001, `the hand misses its place by ${q.miss}`);
    assert.deepEqual(q.across, ['leftLowerArm LowerArm across']); assert.deepEqual(q.wrung, ['rightHand wrist roll']); assert.deepEqual(q.raised, ['leftUpperArm UpperArm roll']); assert.ok(q.front.every(Boolean), `bend goes to the front whatever way the limb points: ${q.front}`);
  }
  assert.match(o.far, /left hand can't get there, the arm is \d+ mm too short/); assert.equal(o.refused.length, 3); assert.match(o.refused[0], /leftLowerArm can't "lift", only fold, twist: .*twist.* of the upper arm/);
});

const LAYERS = `
import json, sys
import numpy as np
sys.path.insert(0, sys.argv[1] + '/scripts')
from charkit.hair import colour, layered
from charkit.head import soft_mouth, wet_eye
from charkit.touch import Touch, Tube, hanging, turn
out = {}; rng = np.random.default_rng(1)
# a trunk with an oval section, a shirt 5 mm over it: the tube has to follow the shirt
a, z = rng.uniform(0, 2 * np.pi, 6000), rng.uniform(0, .4, 6000); s = np.where(np.arange(6000) % 2, 1., 0.) * .005; oval = np.c_[(.12 + s) * np.cos(a), (.08 + s) * np.sin(a), z]
t = Tube((0, 0, 0), (0, 0, 1), oval); d, n = t.distance([(.165, 0, .2), (0, -.125, .2), (0, .05, .2), (.125, 0, .1)]); out['tube'] = np.round(d * 1000, 1).tolist(); out['away'] = np.round(n[1], 2).tolist()
# a lock that hangs down inside the trunk swings out of it, one that lies close at rest may stay close, and a far one isn't touched
I = lambda p: np.array([[1, 0, 0, p[0]], [0, 1, 0, p[1]], [0, 0, 1, p[2]], [0, 0, 0, 1.]]); rest = {'chest': I((0, 0, 0)), 'lock': I((0, .12, .4)), 'close': I((0, .088, .3))}
V = np.vstack([oval, [(0, .12, .4 - k * .02) for k in range(13)], [(0, .088, .3 - k * .02) for k in range(8)]]); top = ['chest'] * 6000 + ['lock'] * 13 + ['close'] * 8
T = Touch(rest, {'chest': (0, 0, 1)}, {'lock': 'chest', 'close': 'chest', 'chest': None}, V, top, [False] * 6000 + [True] * 21, ['lock', 'close']); M = rest['lock'].copy(); M[:3, :3] = turn((1, 0, 0), -.35)
before = T.depth('lock', M, rest)[0]; new = T.free('lock', M, rest); out['deep'] = [round(before * 1000), round(T.depth('lock', new, rest)[0] * 1000, 1)]; out['still'] = [bool(np.allclose(T.free(b, rest[b], rest), rest[b], atol=.02)) for b in ('lock', 'close')]
# weight: a head that nods by 40 degrees and turns by 30 takes the lock along around the vertical only
nod = turn((0, 0, 1), np.radians(30)) @ turn((1, 0, 0), np.radians(40)); out['hang'] = [round(float(np.degrees(np.arccos(np.clip((hanging(nod, np.eye(3), turn((0, 0, 1), np.radians(30)), k) @ (0, 0, -1)) @ (0, 0, -1), -1, 1))))) for k in (0, .5, 1)]
# painters: same place same colour, colours stay colours, neighbours differ, the plain one has no patches
t_, x_ = np.meshgrid(np.linspace(0, 1, 60), np.linspace(-1, 5, 181)); A = np.c_[t_.ravel(), x_.ravel(), np.full(t_.size, .2)]; P = np.c_[A[:, 1] * .02, 0 * A[:, 0], 1.4 - .4 * A[:, 0]]; base = (.3, .4, .6); q = layered(base, (.6, .7, .9), (.1, .1, .3), (.8, .9, 1), (.4, .35, .6), (.25, .45, .6), (1.3, .02)); C = q(P, A, P)
out['paint'] = [bool((C == q(P, A, P)).all()), bool(C.min() >= 0 and C.max() <= 1)]; G = C.reshape(181, 60, 3); hue = (G[..., 0] - G[..., 1])[:, 20:30].mean(1); out['strands'] = float(np.ptp([hue[a:a + 30].mean() for a in range(0, 180, 30)]))
x = np.array([0, .009, .012]); L = soft_mouth(np.ones((3, 3)) * .9, x, np.zeros(3), .012, (.9, .5, .5), (.6, .2, .3)); out['mouth'] = L[:, 1].round(3).tolist(); u = np.linspace(-1, 1, 9); E = wet_eye(np.ones((9, 3)) * .3, 0 * u, u, (.7, .8, 1), (1, .8, 1)); out['eye'] = [bool(E.max() <= 1), round(float(E[0, 0]), 2), bool(E[2, 0] > E[4, 0])]
print(json.dumps(out))
`;
test('the distance to a body follows the shirt, and a lock swings out of it, hangs and is painted unevenly', { skip: PYTHON ? false : 'numpy or scipy is missing' }, () => {
  const r = spawnSync(PYTHON, ['-I', '-c', LAYERS, SKILL], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const o = JSON.parse(r.stdout.trim().split('\n').at(-1));
  [40, 40, -35, 0].forEach((want, i) => assert.ok(Math.abs(o.tube[i] - want) < 3, `distance ${i} is ${o.tube[i]} mm, not ${want}`)); assert.ok(o.away[1] < -.98, `the way out leads to ${o.away}`);
  assert.ok(o.deep[0] > 20 && o.deep[1] < .5, `depth before and after: ${o.deep}`); assert.deepEqual(o.still, [true, true]); assert.deepEqual(o.hang, [40, 20, 0]);
  assert.deepEqual(o.paint, [true, true]); assert.ok(o.strands > .01, `all strands have the same hue: ${o.strands}`); assert.ok(o.mouth[0] < o.mouth[1] && o.mouth[1] < o.mouth[2], `the line doesn't thin out: ${o.mouth}`); assert.deepEqual([o.eye[0], o.eye[2]], [true, true]);
});

const STUMBLES = BENDS.slice(0, BENDS.indexOf('def found(')) + `
def clip(keys, loop=False, n=20):
    a = sticks(40); s = bpy.context.scene; h = a.pose.bones['hips']; e = a.pose.bones['leftLowerArm']; e.rotation_mode = 'QUATERNION'
    for f, x, bend in keys:
        h.location = (x, 0, 0); h.keyframe_insert('location', frame=f); e.rotation_quaternion = Quaternion((1, 0, 0), math.radians(bend)); e.keyframe_insert('rotation_quaternion', frame=f)
    for c in a.animation_data.action.fcurves:
        for k in c.keyframe_points: k.interpolation = 'LINEAR'
    return motion.rough(a, dict(frames=n, loop=loop), s)
out = dict(still=clip([(0, 0, 0), (20, 0, 0)], True), slides=clip([(0, 0, 0), (20, .05, 0)]), jumps=clip([(0, 0, 0), (9, 0, 0), (10, 0, 60), (20, 0, 60)]), seam=clip([(0, 0, 0), (20, 0, 40)], True))
K = [(0, {'bones': {}}, 'soft'), (9, {'bones': {}}, 'soft')]; B = {'leftEye', 'rightEye', 'hair1'}; w = lambda **k: motion.wrong(dict(name='x', fps=24, frames=9, loop=True, keys=K, **k), B, set())
out['wrong'] = [w(look=[(0, (0, 0)), (5, (40, 0)), (9, (0, 0))]), w(look=[(0, (0, 0)), (5, (4, 0))]), w(swing={'hair1': (.1, .3, 20)}, breeze={'hair1': (4, 1.5)}), w(hang={'hair1': .5}), w(swing={'hair1': (.1, .3, 20)}, hang={'hair1': .5}, breeze={'hair1': (4, 2)}, touch=['hair1'], look=[(0, (0, 0)), (5, (4, 2)), (9, (0, 0))])]
print(json.dumps(out)); blend.leave(0)
`;
test('a foot that slides, a joint that jumps and an open loop are named, and so are words that mean nothing', { skip: BPY ? false : 'bpy is missing' }, () => {
  const r = spawnSync(PYTHON, ['-I', '-c', STUMBLES, SKILL], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const o = JSON.parse(r.stdout.trim().split('\n').at(-1));
  assert.deepEqual(o.still, []); assert.equal(o.slides.length, 2); assert.match(o.slides[0], /leftFoot slides 50 mm while it stands, frames 0 to 20/); assert.equal(o.jumps.length, 1); assert.match(o.jumps[0], /leftLowerArm jumps by 60 degrees between frames 9 and 10/); assert.ok(o.seam.some((t) => /the loop has a seam/.test(t)), o.seam.join());
  const say = [/out of sight/, /end where they began/, /whole waves/, /has to be in swing too/]; say.forEach((e, i) => assert.match(o.wrong[i].join(), e)); assert.deepEqual(o.wrong[4], []);
});

const FLOWS = BENDS.slice(0, BENDS.indexOf('def found(')).replace('    return blend.armature(r)', "    r.chain(['hair1', 'hair2', 'hair3'], 'head', [(0, .11, 1.2), (0, .11, 1.05), (0, .11, .9), (0, .11, .75)]); return blend.armature(r)") + `
def tips(**k):
    a = sticks(40); s = bpy.context.scene; h = a.pose.bones['head']; h.rotation_mode = 'QUATERNION'
    for f, d in ((0, 0), (6, 0), (14, -25), (100, -25)):                                   # she looks up quickly and stays so
        h.rotation_quaternion = a.data.bones['head'].matrix_local.to_quaternion().inverted() @ Quaternion((1, 0, 0), math.radians(d)) @ a.data.bones['head'].matrix_local.to_quaternion(); h.keyframe_insert('rotation_quaternion', frame=f)
    motion.swing(a, dict(name='x', fps=24, frames=100, keys=[], swing={'hair1': (.07, .22, 30)}, **k), s); out = []
    for f in range(101):
        s.frame_set(f); d = a.pose.bones['hair3'].tail - a.pose.bones['hair1'].head; out.append(math.degrees(math.atan2(-d.y, -d.z)))
    return out
heavy, light = tips(hang={'hair1': (.9, 1.2)}), tips(); print(json.dumps(dict(peak=[max(map(abs, v)) for v in (heavy, light)], end=[abs(v[-1]) for v in (heavy, light)], half=next(f for f in range(100) if f > 20 and abs(heavy[f]) < .5 * max(map(abs, heavy)))))); blend.leave(0)
`;
test('weight comes late: hair first flies with the head, then sinks', { skip: BPY ? false : 'bpy is missing' }, () => {
  const r = spawnSync(PYTHON, ['-I', '-c', FLOWS, SKILL], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const o = JSON.parse(r.stdout.trim().split('\n').at(-1));
  assert.ok(o.peak[0] > 22 && o.peak[0] > .55 * o.peak[1], `weight takes the swing away: ${o.peak}`); assert.ok(o.end[1] > 20, `without weight it goes along for good: ${o.end}`); assert.ok(o.end[0] < 8, `it doesn't sink: ${o.end}`); assert.ok(o.half > 24, `it sinks at once: frame ${o.half}`);
});

const ROWS = FLOWS.slice(0, FLOWS.indexOf('def tips(')) + `
import numpy as np
from mathutils import Matrix
from charkit.hair import Guide, lock
from charkit.head import Head
g = Guide(Head(), flare=.9, back=[(1.245, -.02), (1.18, .084), (1.07, .104), (.95, .10)], front=[(1.24, .05), (1.20, -.04), (1.10, -.094), (1.0, -.09)])
path = [(40, 1.45, .004), (76, 1.33, .01), (77, 1.22, .01), (68, 1.12, .01), (66, 1.03, .01)]; _, C = lock(g, path, [(0, .01), (1, .002)], [(0, .008), (1, .001)], rows=15); step = np.diff(C, axis=0)
flat = float((np.hypot(step[:, 0], step[:, 1]) / np.maximum(-step[:, 2], 1e-6))[3:].max())          # way sideways for each bit of way down
# three locks in a row; the head has turned by 60 degrees, the tips are still where they were
from mathutils import Vector as V; aims = {b: V((x, 0, -1)) for b, x in (('l', .1), ('m', 0), ('r', -.1))}; turn = Quaternion((0, 0, 1), math.radians(60)); now = {b: Matrix.LocRotScale(turn @ V((p.x, 0, 0)), turn, None) for b, p in aims.items()}
went = {b: (turn @ p, p.copy(), Quaternion()) for b, p in aims.items()}; out = motion.facing_back(now, went, {'l': ['m'], 'm': ['l', 'r'], 'r': ['m']}); x = out['m'].to_quaternion() @ V((1, 0, 0))
print(json.dumps(dict(flat=flat, row=math.degrees(math.atan2(x.y, x.x)), turned=abs((out['m'].to_translation() - now['m'].to_translation()).length)))); blend.leave(0)
`;
test('a strand keeps to one side of the shoulder, and locks turn with their row', { skip: BPY ? false : 'bpy is missing' }, () => {
  const r = spawnSync(PYTHON, ['-I', '-c', ROWS, SKILL], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const o = JSON.parse(r.stdout.trim().split('\n').at(-1));
  assert.ok(o.flat < 2.5, `a strand runs straight across the shoulder: ${o.flat}`); assert.ok(Math.abs(o.row) < 12, `the lock stands edgewise in its row: ${o.row} degrees`); assert.ok(o.turned < 1e-6);
});

const WALKS = `
import json, math, sys
import numpy as np
from types import SimpleNamespace as NS
sys.path.insert(0, sys.argv[1] + '/scripts')
from charkit import gait
at = dict(UpperLeg=(.064, .004, .765), LowerLeg=(.067, 0, .43), Foot=(.066, .012, .085), Toes=(.066, -.072, .02), UpperArm=(.114, .006, 1.115), LowerArm=(.268, .013, .963)); arm = NS(data=NS(bones={'left' + b: NS(head_local=p) for b, p in at.items()})); z = gait.sizes(arm); out = {}
for style in gait.STYLES:
    for here in (True, False):
        c = gait.walk(dict(fps=24, walk=dict(style=style, steps=4, here=here)), arm); P = [p for _, p, _ in c['keys']]; slip, low, reach, x, aside, scrape = 0., 9., 0., [], 0., 9.
        for i, side in enumerate(('leftFoot', 'rightFoot')):
            m = 1 - 2 * i; F = np.array([p[side] for p in P]); r = np.radians(-F[:, 3]); b, u = z['long'] * np.cos(r) - (z['high'] - .02) * np.sin(r), (z['high'] - .02) * np.cos(r) + z['long'] * np.sin(r)
            o = np.radians(F[:, 4]); ball = np.c_[m * (m * F[:, 0] + .066 + np.sin(o) * b), F[:, 1] + .012 - np.cos(o) * b + np.arange(len(P)) * -c['ground'], F[:, 2] + .085 - u]
            down = (ball[:, 2] < .0205) & (F[:, 3] <= .01); g = np.flatnonzero(down[1:] & down[:-1]); slip = max(slip, np.abs(np.diff(ball[:, :2], axis=0)[g]).max()); low = min(low, ball[:, 2].min()); x.append(ball[down, 0].mean())
            a = np.radians(F[:, 3]); e, h = z['heel'], z['high']; back = e * np.cos(a) - h * np.sin(a); heel = np.c_[F[:, 0] + m * .066 - m * np.sin(o) * back, F[:, 1] + .012 + np.cos(o) * back + np.arange(len(P)) * -c['ground'], F[:, 2] + .085 - h * np.cos(a) - e * np.sin(a)]
            on = (F[:, 3] > 0) & (np.r_[np.linalg.norm(np.diff(heel, axis=0), axis=1), 9] < .0005); lands = np.flatnonzero(on[1:] & ~on[:-1]); assert len(lands) >= 1; aside = max(aside, np.abs(np.diff(heel[:, 0]))[lands].max()); scrape = min(scrape, heel[F[:, 3] > 0, 2].min())
            hip = np.array([p['hips'] for p in P]) + [m * .064, .004, .765]; ankle = F[:, :3] + [m * .066, .012, .085]; reach = max(reach, np.linalg.norm(hip - ankle, axis=1).max() / z['leg'])
        out[style + (' here' if here else '')] = dict(aside=float(aside), scrape=float(scrape), slip=slip, low=low, reach=reach, track=(x[0] - x[1]) / z['hips'] / gait.STYLES[style]['track'], seam=float(np.abs(np.subtract(P[0]['leftFoot'], P[-1]['leftFoot'])).max()) if here else 0, way=P[-1]['hips'][1])
print(json.dumps(dict(walks=out, wrong=[gait.wrong('ligth'), gait.wrong(dict(style='light', stpes=3)), gait.wrong(dict(style='light', steps=4, arms=3))])))
`;
test('a walk of every style stands still on its feet, keeps to its line, closes, and names what it does not know', { skip: PYTHON ? false : 'numpy or scipy is missing' }, () => {
  const r = spawnSync(PYTHON, ['-I', '-c', WALKS, SKILL], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const o = JSON.parse(r.stdout.trim().split('\n').at(-1)); assert.equal(Object.keys(o.walks).length, 8);
  for (const [who, w] of Object.entries(o.walks)) { assert.ok(w.slip < .0005, `${who}: a standing foot slides by ${w.slip}`); assert.ok(w.low > .019, `${who}: a toe goes into the ground, ${w.low}`); assert.ok(w.aside < .006, `${who}: a foot jumps aside by ${w.aside} as it lands`); assert.ok(w.scrape > -.0005, `${who}: a heel goes ${w.scrape} into the ground before it lands`); assert.ok(w.reach < 1.005, `${who}: a leg is too short, ${w.reach}`); assert.ok(Math.abs(w.track - 1) < .05, `${who}: off its line, ${w.track}`); assert.ok(w.seam < 1e-6, `${who}: the loop is open`); assert.equal(Math.abs(w.way) > .5, !who.endsWith('here')); }
  assert.match(o.wrong[0][0], /no style "ligth"/); assert.match(o.wrong[1][0], /no "stpes"/); assert.deepEqual(o.wrong[2], []);
});
