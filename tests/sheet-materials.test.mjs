import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The maps of the examples are read here without Python. The drawing and baking half needs numpy, scipy and Pillow and is skipped where they are missing.
const SKILLS = join(dirname(fileURLToPath(import.meta.url)), '../.agents/skills'), SKILL = join(SKILLS, 'sheet-materials');
const LOCAL = join(SKILLS, '../../work/lod-venv/bin/python');
const PYTHON = [process.env.LOD_VENV && join(process.env.LOD_VENV, 'bin/python'), LOCAL, 'python3'].find((p) => p && spawnSync(p, ['-I', '-c', 'import numpy, scipy, PIL'], { stdio: 'ignore' }).status === 0);
const py = (...a) => { const r = spawnSync(PYTHON, ['-I', ...a], { encoding: 'utf8' }); return { code: r.status, text: r.stdout + r.stderr }; };
const heading = (t) => t.trim().toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, '').replaceAll(' ', '-');

for (const file of readdirSync(join(SKILL, 'example')).filter((f) => f.endsWith('.map.json'))) {
  test(`${file}: complete, every piece once, every step exists`, () => {
    const m = JSON.parse(readFileSync(join(SKILL, 'example', file), 'utf8')), seen = new Set(), names = new Set();
    for (const e of m.entries) {
      for (const k of ['name', 'say', 'material', 'why', 'form']) assert.ok(e[k]?.length, `${e.name}: ${k}`);
      assert.ok(e.sure > 0 && e.sure <= 1); assert.ok(!names.has(e.name), e.name); names.add(e.name);
      assert.ok(e.pieces?.length || e.areas?.length || (e.model && e.unseen), e.name);
      for (const p of e.pieces ?? []) { assert.match(p, /^p\d+$/); assert.ok(!seen.has(p), `${p} twice`); seen.add(p); }
      const [path, anchor] = e.form.split('#'), text = readFileSync(join(SKILLS, path), 'utf8');
      assert.ok([...text.matchAll(/^#+ (.+)$/gm)].some((h) => heading(h[1]) === anchor), e.form);
      assert.ok(m.steps[e.form], `no short name for ${e.form}`);
    }
    assert.deepEqual([...seen].map((p) => +p.slice(1)).sort((a, b) => a - b), Array.from({ length: seen.size }, (_, i) => i + 1));
  });
}

// A hut instead of a figure: two views, a wall with a door and its hinge, a roof, a base
const DRAW = `
import sys
from PIL import Image, ImageDraw
im = Image.new('RGB', (900, 420), 'white'); d = ImageDraw.Draw(im)
for x, w in ((40, 380), (520, 300)):
    d.rectangle((x + 30, 160, x + w - 30, 370), fill=(224, 214, 190)); d.polygon([(x, 165), (x + w // 2, 40), (x + w, 165)], fill=(150, 62, 48)); d.rectangle((x + 20, 365, x + w - 20, 390), fill=(128, 130, 134))
d.rectangle((190, 240, 270, 364), fill=(120, 78, 44))
if 'shade' in sys.argv:
    p = im.load()
    for y in range(420):
        for x in range(900):
            r, g, b = p[x, y]
            if (r, g, b) != (255, 255, 255): k = .70 + .3 * ((x + 2 * y) % 120) / 120; p[x, y] = (int(r * k), int(g * k), int(b * k))
im.save(sys.argv[1])
`;
const STEP = 'model-reference';
const HUT = (pieces) => {
  const at = (c) => pieces.filter((p) => c(...[1, 3, 5].map((i) => parseInt(p.colour.slice(i, i + 2), 16)))).map((p) => p.piece);
  return { entries: [
    { name: 'roof', pieces: at((r, g) => r > 130 && g < 90), material: 'plaster', sure: .5, why: 'one colour, no tiles drawn', form: STEP, model: ['*/roof'] },
    { name: 'wall', pieces: at((r) => r > 200), material: 'plaster', sure: .8, why: 'large quiet face, soft corners', form: STEP, model: ['*/wall'], unseen: '' },
    { name: 'door', pieces: at((r, g, b) => r > 100 && r < 130 && b < 60), material: 'wood', sure: .8, why: 'upright rectangle with a brown face', form: STEP, unseen: 'side', model: ['*/wall'] },
    { name: 'hinge', areas: [{ box: [190, 260, 205, 265] }], material: 'iron', sure: .6, why: 'where a door of this kind turns', form: STEP, unseen: 'side' },
    { name: 'base', pieces: at((r, g, b) => Math.abs(r - b) < 12), material: 'stone', sure: .7, why: 'grey, lower edge, stands out', form: STEP },
  ] };
};
const room = (run) => { const d = mkdtempSync(join(tmpdir(), 'sheet-')); try { return run(d); } finally { rmSync(d, { recursive: true, force: true }); } };
const regions = join(SKILL, 'scripts/regions.py'), texture = join(SKILL, 'scripts/texture.py'), need = { skip: PYTHON ? false : 'numpy, scipy or Pillow is missing' };
const hut = (d, ...more) => { writeFileSync(join(d, 'draw.py'), DRAW); assert.equal(py(join(d, 'draw.py'), join(d, 'sheet.png'), ...more).code, 0); };
const read = (d, ...more) => { const r = py(regions, 'read', join(d, 'sheet.png'), '--height', '3.5', '--views', 'front,side', '--out', join(d, 'map'), ...more); assert.equal(r.code, 0, r.text); return JSON.parse(readFileSync(join(d, 'map/regions.json'), 'utf8')).pieces; };
const put = (d, m) => writeFileSync(join(d, 'map/map.json'), JSON.stringify(m));

test('a hut is split into its parts, the same part once for both views', need, () => room((d) => {
  hut(d); const pieces = read(d); assert.equal(pieces.length, 4, JSON.stringify(pieces));
  assert.deepEqual(pieces.map((p) => p.views.length).sort(), [1, 2, 2, 2]);
}));

test('a shaded drawing needs --painted', need, () => room((d) => {
  hut(d, 'shade'); const plain = read(d).length, flat = read(d, '--painted').length; assert.ok(plain > 2 * flat && flat <= 7, `${plain} and ${flat}`);
}));

test('check names what is wrong, draw writes every picture', need, () => room((d) => {
  hut(d); const good = HUT(read(d)), map = join(d, 'map/map.json'); put(d, good);
  let r = py(regions, 'check', map); assert.equal(r.code, 0, r.text); assert.match(r.text, /ask roof/); assert.match(r.text, /5 entries for 4 of 4 pieces/);
  r = py(regions, 'draw', map); assert.equal(r.code, 0, r.text); for (const f of ['materials.png', 'skills.png', 'callouts.png', 'details.png', 'page_01.png', 'map.md']) assert.ok(existsSync(join(d, 'map', f)), f);
  const wrong = (change, say) => { const m = structuredClone(good); change(m.entries); put(d, m); const q = py(regions, 'check', map); assert.equal(q.code, 1, String(say)); assert.match(q.text, say); };
  wrong((e) => e.pop(), /p\d+ .*has no entry/);
  wrong((e) => e.push({ ...e[3], name: 'plate' }), /hinge: nothing of it is left to see, .* covers it/);
  const base = good.entries.at(-1).pieces; put(d, { ...good, entries: good.entries.slice(0, -1), ignore: base }); assert.equal(py(regions, 'check', map).code, 0);
  wrong((e) => { e[0].pieces = e[1].pieces; }, /is in "roof" and in "wall"|no entry/);
  wrong((e) => { e[0].material = 'cheese'; }, /no material "cheese"/);
  wrong((e) => { e[0].form = 'model-reference/references/none.md'; }, /has no references\/none\.md/);
  wrong((e) => { e[0].form = 'no-such-skill'; }, /there is no skill/);
  wrong((e) => { delete e[0].why; }, /why missing/);
  wrong((e) => { e[0].sure = 7; }, /from 0 to 1/);
  wrong((e) => { e[0].peices = []; }, /there is no field "peices"/);
  wrong((e) => { e[2].surface = { rings: 3 }; }, /the surface wood has no "rings", it has ring/);
  wrong((e) => { e[2].surface = { along: 'sideways' }; }, /along is down, long or across/);
  wrong((e) => { e[3].areas = [{ circle: [200, 264] }]; }, /this circle is not complete: \[x, y, radius\]/);
  wrong((e) => { e[3].areas.push({ box: [3, 3, 9, 9] }); }, /lies in no view/);
  writeFileSync(map, '{'); r = py(regions, 'check', map); assert.equal(r.code, 1); assert.match(r.text, /no valid JSON/); assert.doesNotMatch(r.text, /Traceback/);
}));

// Two squares with one flat texture, one of them half wall, half door
function tiny() {
  const P = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 1, 0], [1, 1, 0], [1, 2, 0], [0, 2, 0]], U = [[0, 1], [1, 1], [1, .5], [0, .5], [0, .5], [1, .5], [1, 0], [0, 0]], N = P.map(() => [0, 0, 1]), I = [[0, 1, 2, 0, 2, 3], [4, 5, 6, 4, 6, 7]];
  const png = spawnSync(PYTHON, ['-I', '-c', "import sys\nfrom PIL import Image\nim = Image.new('RGB', (64, 64), (150, 62, 48)); im.paste((224, 214, 190), (0, 32, 64, 64)); im.paste((120, 78, 44), (20, 40, 40, 64)); im.save(sys.stdout.buffer, 'PNG')"]).stdout;
  const parts = [Float32Array.from(P.flat()), Float32Array.from(N.flat()), Float32Array.from(U.flat()), Uint16Array.from(I[0]), Uint16Array.from(I[1])].map((a) => Buffer.from(a.buffer)).concat([png]); let at = 0;
  const bufferViews = parts.map((b) => { const v = { buffer: 0, byteOffset: at, byteLength: b.length }; at += b.length + ((4 - (b.length % 4)) % 4); return v; }), bin = Buffer.concat(parts.map((b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)])));
  const attributes = { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, mat = (name) => ({ name, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, roughnessFactor: .8, metallicFactor: 0 } });
  const g = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'Hut' }], meshes: [{ primitives: [{ attributes, indices: 3, material: 0 }, { attributes, indices: 4, material: 1 }] }], materials: [mat('wall'), mat('roof')], images: [{ bufferView: 5, mimeType: 'image/png' }], textures: [{ source: 0 }], bufferViews, buffers: [{ byteLength: bin.length }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 8, type: 'VEC3', min: [0, 0, 0], max: [1, 2, 0] }, { bufferView: 1, componentType: 5126, count: 8, type: 'VEC3' }, { bufferView: 2, componentType: 5126, count: 8, type: 'VEC2' }, { bufferView: 3, componentType: 5123, count: 6, type: 'SCALAR' }, { bufferView: 4, componentType: 5123, count: 6, type: 'SCALAR' }] };
  let j = Buffer.from(JSON.stringify(g)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, ' ')]); const h = Buffer.alloc(20), k = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + bin.length, 8); h.writeUInt32LE(j.length, 12); h.writeUInt32LE(0x4e4f534a, 16); k.writeUInt32LE(bin.length, 0); k.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([h, j, k, bin]);
}
const open = (b) => { const n = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + n)), raw = b.subarray(28 + n); return { g, part: (i) => raw.subarray(g.bufferViews[i].byteOffset, g.bufferViews[i].byteOffset + g.bufferViews[i].byteLength) }; };

test('the map becomes texture: on the drawing, and in a model whose shape stays as it was', need, () => room((d) => {
  hut(d); const m = HUT(read(d)), map = join(d, 'map/map.json'), glb = join(d, 'hut.glb'), out = join(d, 'out.glb'); put(d, m); writeFileSync(glb, tiny());
  let r = py(texture, 'sheet', map, '--jobs', '1'); assert.equal(r.code, 0, r.text); assert.ok(existsSync(join(d, 'map/sheet_textured.png')));
  r = py(texture, 'bake', map, '--glb', glb, '--out', out, '--size', '256', '--jobs', '1'); assert.equal(r.code, 0, r.text); for (const n of ['roof', 'wall', 'door']) assert.match(r.text, new RegExp(`^${n} `, 'm'));
  const a = open(readFileSync(glb)), b = open(readFileSync(out)); assert.equal(b.g.images.length, 3);
  for (const i of [0, 1, 2, 3, 4]) assert.deepEqual(b.part(b.g.accessors[i].bufferView), a.part(a.g.accessors[i].bufferView));
  for (const t of b.g.materials) { assert.ok(t.normalTexture); assert.ok(t.pbrMetallicRoughness.metallicRoughnessTexture); assert.notEqual(t.normalTexture.index, t.pbrMetallicRoughness.baseColorTexture.index); }
  r = py(texture, 'bake', map, '--glb', out, '--out', join(d, 'twice.glb'), '--size', '128', '--jobs', '1'); assert.equal(r.code, 1); assert.match(r.text, /has a normal map already/);
  const turned = structuredClone(m); turned.entries[2].surface = { along: 'across' }; const pic = () => readFileSync(join(d, 'map/sheet_textured.png')), one = pic(); put(d, turned); assert.equal(py(texture, 'sheet', map, '--jobs', '1').code, 0); assert.notDeepEqual(pic(), one);
  m.entries[0].model = ['*/chimney']; put(d, m); r = py(texture, 'bake', map, '--glb', glb, '--out', out, '--size', '128', '--jobs', '1'); assert.equal(r.code, 1); assert.match(r.text, /no entry names these parts.*roof/); assert.match(r.text, /no part called \*\/chimney/);
}));

test('height lines, a frame and lettering are no parts', need, () => room((d) => {
  hut(d); const plain = read(d).length; writeFileSync(join(d, 'mark.py'), "import sys\nfrom PIL import Image, ImageDraw\nim = Image.open(sys.argv[1]); d = ImageDraw.Draw(im)\nfor y in (100, 200, 300): d.line((8, y, 620, y), fill=(160, 165, 180), width=2)\nd.rectangle((3, 3, 896, 416), outline=(90, 90, 90), width=2)\nfor x in range(4): d.rectangle((430 + 12 * x, 20, 436 + 12 * x, 32), fill=(20, 20, 20))\nim.save(sys.argv[1])");
  assert.equal(py(join(d, 'mark.py'), join(d, 'sheet.png')).code, 0); assert.equal(read(d).length, plain);
}));
