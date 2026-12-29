// The recipe format and the tools of `sonus-se`, without Sonus. Needs a C++20 compiler; without one the tests are skipped.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';

const skill = resolve(import.meta.dirname, '..', '.agents', 'skills', 'sonus-se');
const compiler = [process.env.CXX, 'g++', 'clang++'].find(c => c && spawnSync(c, ['--version']).status === 0);
const options = compiler ? {} : { skip: 'no C++20 compiler (g++ or clang++) here' };
let dir, tool;

before(() => {
  if (!compiler) return;
  dir = mkdtempSync(join(tmpdir(), 'sonus-se-'));
  tool = join(dir, 'sonus_se');
  const built = spawnSync(compiler, ['-std=c++20', '-O2', '-o', tool, join(skill, 'tools', 'sonus_se.cpp')], { encoding: 'utf8' });
  assert.equal(built.status, 0, built.stderr);
});
after(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });

const at = name => join(dir, name);
const run = (...args) => {
  const r = spawnSync(tool, args, { encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
};
const good = (...args) => {
  const r = run(...args);
  assert.equal(r.code, 0, `${args.join(' ')}\n${r.out}`);
  return r.out;
};
const recipe = (name, text) => { writeFileSync(at(name), text); return at(name); };

function samples(path) {  // 24-bit mono, as the tool writes it
  const b = readFileSync(path);
  return Float64Array.from({ length: b.readUInt32LE(40) / 3 }, (_, i) => b.readIntLE(44 + 3 * i, 3) / 8388607);
}
const wavOf = (x, lead) => { const y = new Float64Array(lead + x.length); y.set(x, lead); wav(at('tmp.wav'), y, { bits: 24 }); return readFileSync(at('tmp.wav')); };
function wav(path, x, { bits = 16, channels = 1, rate = 48000, float = false } = {}) {
  const size = bits / 8, data = Buffer.alloc(x.length * channels * size), head = Buffer.alloc(44);
  x.forEach((v, i) => {
    for (let c = 0; c < channels; c++) {
      const o = (i * channels + c) * size;
      if (float) data.writeFloatLE(v, o);
      else data.writeIntLE(Math.round(v * (2 ** (bits - 1) - 1)), o, size);
    }
  });
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16);
  head.writeUInt16LE(float ? 3 : 1, 20); head.writeUInt16LE(channels, 22); head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * channels * size, 28); head.writeUInt16LE(channels * size, 32); head.writeUInt16LE(bits, 34);
  head.write('data', 36); head.writeUInt32LE(data.length, 40);
  writeFileSync(path, Buffer.concat([head, data]));
  return path;
}
const peak = x => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
const bell = (rate, seconds = 0.8) => Float64Array.from({ length: rate * seconds }, (_, i) => {
  const t = i / rate - 0.002;
  return t < 0 ? 0 : 0.4 * Math.min(1, t / 0.001) * (Math.exp(-t / 0.12) * Math.sin(2 * Math.PI * 880 * t) + 0.5 * Math.exp(-t / 0.05) * Math.sin(2 * Math.PI * 2430 * t));
});

test('a recipe is read strictly and mistakes name their line', options, () => {
  for (const [text, expected] of [
    ['sound a\nton hz=440 env=0:-60,2:0,90:-60', /line 2: unknown element: ton/],
    ['sound a\ntone pitch=440 env=0:-60,2:0,90:-60', /line 2: unknown key for tone: pitch/],
    ['sound a\ntone hz=440', /env needs/],
    ['sound a\ntone hz=440 env=5:-60,2:0', /env needs/],
    ['sound a\ntone hz=abc env=0:-60,2:0', /hz must be a number/],
    ['sound a\nnoise lo=900 hi=300 env=0:-60,2:0', /hi must be above lo/],
    ['sound a\nstrike solid=butter', /solid can't be butter/],
    ['sound a\ntone hz=1 hz=2 env=0:0', /not a new key=value/],
    ['sound a\ntone env=0:-60,2:0,1e8:-60', /env needs/],
    ['sound a\ntone env=0:-60,2:0,100000000:-60', /env needs/],
    ['sound a length=20000\ngrains count=5000 lo=20 hi=20 ring=200 span=20000', /too much to add up/],
    ['sound a\ngrains lo=900 hi=300', /hi must not be below lo/],
    ['sound a\nroom db=-3', /room needs ms/],
    ['sound a\nsound b', /only one sound/],
    ['tone env=0:-60,2:0', /begins with: sound NAME/],
    ['', /no sound in the recipe/],
  ]) {
    const r = run('check', recipe('bad.se', text));
    assert.equal(r.code, 2, text);
    assert.match(r.out, expected);
  }
});

test('the examples pass, repeat exactly, and vary with the seed', options, () => {
  for (const name of ['confirm', 'page', 'ignite']) {
    const text = join(skill, 'example', `${name}.se`);
    good('check', text);
    for (const [file, seed] of [['a.wav'], ['b.wav'], ['c.wav', '2']]) good('render', text, at(file), ...(seed ? [seed] : []));
    assert.deepEqual(readFileSync(at('a.wav')), readFileSync(at('b.wav')));
    assert.notDeepEqual(readFileSync(at('a.wav')), readFileSync(at('c.wav')));
    const wanted = Number(/peak=([\d.]+)/.exec(readFileSync(text, 'utf8'))[1]);
    assert.ok(Math.abs(peak(samples(at('a.wav'))) - wanted) < 0.001, name);
    assert.ok(peak(samples(at('c.wav'))) <= 1);
  }
});

test('clicks, cut ends and silence are refused', options, () => {
  for (const [text, expected] of [
    ['sound a length=300\ntone hz=440 phase=0.25 env=0:0,200:-60', /jumps out of silence/],
    ['sound a length=100\ntone hz=440 env=0:-60,2:0,500:-10', /still sounds when it ends/],
    ['sound a length=100\ntone hz=440 at=200 env=0:-60,2:0,50:-60', /silent/],
  ]) {
    const r = run('check', recipe('bad.se', text));
    assert.equal(r.code, 1, text);
    assert.match(r.out, expected);
  }
});

// Level of `hz` in x between two times, as the amplitude of a sine.
function amplitude(x, hz, from, to) {
  let re = 0, im = 0;
  const a = Math.round(from * 48000), b = Math.round(to * 48000);
  for (let i = a; i < b; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i - a) / (b - a)); re += w * x[i] * Math.cos(2 * Math.PI * hz * i / 48000); im += w * x[i] * Math.sin(2 * Math.PI * hz * i / 48000); }
  return 4 * Math.hypot(re, im) / (b - a);
}
const rms = (x, from, to) => Math.sqrt(x.slice(from * 48000, to * 48000).reduce((a, v) => a + v * v, 0) / ((to - from) * 48000));
const made = (text, seed) => { good('render', recipe('one.se', text), at('one.wav'), ...(seed ? [String(seed)] : [])); return samples(at('one.wav')); };
const db = v => 20 * Math.log10(v);
const near = (value, wanted, off, what) => assert.ok(Math.abs(value - wanted) <= off, `${what}: ${value}, wanted ${wanted}`);

test('every element does what its line says', options, () => {
  let x = made('sound a length=1200 peak=0.5\ntone hz=1000 env=0:-60,5:0,400:0,410:-60\nnoise lo=300 hi=3000 at=500 env=0:-60,5:-6,600:-6,610:-60');
  near(db(rms(x, 0.55, 1.05) / rms(x, 0.05, 0.35)), -3, 0.8, 'noise RMS of -6 dB against a sine of 0 dB');
  x = made('sound a length=1000\ntone hz=500 hz2=2000 glide=300 env=0:-60,5:0,900:0,950:-60');
  assert.ok(amplitude(x, 2000, 0.5, 0.8) > 100 * amplitude(x, 500, 0.5, 0.8), 'the glide arrives');
  x = made('sound a length=1000\ntone hz=1000 env=0:0,900:-45');
  near(db(amplitude(x, 1000, 0.6, 0.7) / amplitude(x, 1000, 0.2, 0.3)), -20, 0.3, 'decay in dB');
  x = made('sound a length=300\nthump at=50 swell=10 db=0');
  assert.ok(x[2400 + 240] > 0 && x[2400 + 720] < 0 && Math.abs(x[2400 + 480]) < 0.02, 'pressure turns at t = swell');
  // Free steel bar: 4.73004^2 / (2 pi L^2) * h / sqrt(12) * sqrt(E / rho)
  const bar = 4.73004 ** 2 / (2 * Math.PI * 0.1 ** 2) * 0.002 / Math.sqrt(12) * Math.sqrt(200e9 / 7850);
  x = made('sound a length=1500\nstrike solid=steel length=100 thick=2 modes=1');
  const best = Array.from({ length: 121 }, (_, i) => bar * (0.97 + i * 0.0005)).reduce((a, hz) => (amplitude(x, hz, 0.1, 0.6) > amplitude(x, a, 0.1, 0.6) ? hz : a));
  near(best / bar, 1, 0.008, 'first mode of a bar');
  const short = made('sound a length=400\ngrains count=1 lo=1000 hi=1000 ring=2 span=0'), long = made('sound a length=400\ngrains count=1 lo=1000 hi=1000 ring=40 span=0');
  assert.ok(rms(short, 0.03, 0.05) < 0.001 && rms(long, 0.03, 0.05) > 0.05, 'ring');
  const dry = 'sound a length=900\ntone hz=700 env=0:-60,2:0,40:-60';
  assert.ok(rms(made(dry), 0.2, 0.3) < 1e-6 && rms(made(`${dry}\nroom ms=600 db=-6`), 0.2, 0.3) > 1e-3, 'room');
  x = made('sound a length=1300\nstrike solid=wood length=200 thick=10 damp=0.1 count=5 span=1000 uneven=0 spread=0 at=20');
  for (let k = 0; k < 5; k++) assert.ok(rms(x, 0.02 + 0.2 * k, 0.03 + 0.2 * k) > 20 * rms(x, 0.2 * k + 0.17, 0.2 * k + 0.2), `stroke ${k}`);
  assert.ok(rms(made('sound a length=500\ntone hz=700 hz2=23000 glide=100 env=0:-60,2:0,400:0,410:-60'), 0.2, 0.3) > 0.4);
});

test('a bar is the same from both ends, and a new line leaves the others alone', options, () => {
  const bar = end => made(`sound a length=400\nstrike solid=steel length=300 thick=2 contact=0.02 modes=10 hit=${end} ear=${end}`);
  const [a, b] = [bar(0), bar(1)].map(x => x.reduce((s, v) => s + v * v, 0));
  near(10 * Math.log10(a / b), 0, 1.5, 'energy');
  const grains = 'grains count=30 span=200 at=300', one = 'sound a length=700 peak=0.5\nstrike at=2 hz=500 db=0 damp=0.05\n' + grains;
  const [before, later] = [made(one), made(`${one}\nstrike at=2 hz=900 db=-90 damp=0.05`.replace('-90', '-79'))];
  let off = 0;
  before.forEach((v, i) => { off = Math.max(off, Math.abs(v - later[i])); });
  assert.ok(off < 0.002, `changed by ${off}`);
});

test('partials and decays come back from a WAV of any common format', options, () => {
  for (const format of [{ bits: 16 }, { bits: 24, channels: 2 }, { bits: 32, float: true }, { bits: 16, rate: 44100 }]) {
    const label = JSON.stringify(format);
    wav(at('bell.wav'), bell(format.rate ?? 48000), format);
    good('fit', at('bell.wav'), at('bell.se'));
    good('check', at('bell.se'));
    assert.match(good('compare', at('bell.wav'), at('bell.se'), '4'), /pass/, label);
    const tones = readFileSync(at('bell.se'), 'utf8').split('\n').filter(l => l.startsWith('tone')).map(l => Number(/hz=([\d.]+)/.exec(l)[1]));
    for (const hz of [880, 2430]) assert.ok(tones.some(t => Math.abs(t - hz) < 3), `${label}: ${hz} among ${tones}`);
  }
});

test('noise is fitted as bands and a different sound does not pass', options, () => {
  good('render', join(skill, 'example', 'ignite.se'), at('ignite.wav'));
  good('render', join(skill, 'example', 'confirm.se'), at('confirm.wav'));
  good('fit', at('ignite.wav'), at('ignite.se'));
  assert.match(readFileSync(at('ignite.se'), 'utf8'), /^noise /m);
  good('compare', at('ignite.wav'), at('ignite.se'), '7');
  assert.equal(run('compare', at('confirm.wav'), at('ignite.se'), '7').code, 1);
  assert.equal(run('compare', at('ignite.wav'), at('confirm.wav'), '7').code, 1);
});

test('off-pitch, late, shortened and quieter sounds do not pass', options, () => {
  const text = (hz, end, at0, floor) => `sound a length=1400\ntone at=${at0} hz=${hz} env=0:-60,8:0,${end}:-60\nnoise at=${at0} lo=200 hi=8000 env=0:-60,8:${floor},${end}:-60`;
  good('render', recipe('p.se', text(880, 600, 0, -18)), at('p.wav'));
  good('compare', at('p.wav'), at('p.se'));
  for (const [change, expected] of [
    [text(831, 600, 0, -18), /880 Hz is missing or off pitch/],
    [text(880, 600, 500, -18), /at another time/],
    [text(880, 380, 0, -18), /length differs/],
    [text(880, 600, 0, -18).replace('sound a length=1400', 'sound a length=1400\nthump swell=1 db=12'), /loudness at equal peak/],
  ]) {
    const r = run('compare', at('p.wav'), recipe('q.se', change), '60');
    assert.equal(r.code, 1, change);
    assert.match(r.out, expected);
  }
  writeFileSync(at('late.wav'), wavOf(samples(at('p.wav')), 24000));
  good('fit', at('late.wav'), at('late.se'));
  good('compare', at('late.wav'), at('late.se'));  // silence before a sound belongs to it
});

test('recipes over 10,000 bytes are refused', options, () => {
  const r = run('check', recipe('big.se', 'sound a length=300\ntone hz=440 env=0:-60,2:0,200:-60\n' + '# more\n'.repeat(1500)));
  assert.equal(r.code, 1);
  assert.match(r.out, /larger than 10,000 bytes/);
});

test('a game can include se.hpp twice, beside Windows macros and under any locale', options, () => {
  const macros = '#include <algorithm>\n#include <cmath>\n#define near\n#define far\n#define min(a, b) ((a) < (b) ? (a) : (b))\n#define max(a, b) ((a) > (b) ? (a) : (b))\n';
  writeFileSync(at('a.cpp'), `${macros}#include "se.hpp"\nint other();\nint main() { std::string why; std::setlocale(LC_ALL, "de_DE.UTF-8"); const auto s = se::parse("sound a peak=0.5\\ntone env=0:-60,2:0,90.5:-60", why); return why.empty() && s.peak == 0.5 && s.tones[0].env[2].t > 0.0904 && max(1, 2) == 2 ? other() : 1; }\n`.replace('#include <cmath>', '#include <cmath>\n#include <clocale>\n#include <map>\n#include <string>\n#include <vector>'));
  writeFileSync(at('b.cpp'), '#include "se.hpp"\nint other() { return se::render(se::Sound{}, 48000).size() == 48000 ? 0 : 2; }\n');
  const built = spawnSync(compiler, ['-std=c++20', '-fno-exceptions', '-I', join(skill, 'tools'), '-o', at('game'), at('a.cpp'), at('b.cpp')], { encoding: 'utf8' });
  assert.equal(built.status, 0, built.stderr);
  assert.equal(spawnSync(at('game')).status, 0);
});

test('listening files and pictures are written', options, () => {
  const text = join(skill, 'example', 'confirm.se');
  good('render', text, at('one.wav'));
  good('pair', at('one.wav'), text, at('pair.wav'));
  assert.ok(samples(at('pair.wav')).length > 3 * samples(at('one.wav')).length);
  good('picture', at('one.png'), at('one.wav'), text);
  const both = samples(at('pair.wav')), n = samples(at('one.wav')).length;
  assert.notDeepEqual(both.slice(0, n), both.slice(2 * (n + 28800), 2 * (n + 28800) + n), 'the third is a variation');
  good('join', at('join.wav'), '500', at('one.wav'), at('one.wav'));
  assert.equal(samples(at('join.wav')).length, 2 * n + 48000);
  assert.ok(Math.abs(peak(samples(at('join.wav'))) - 0.45) < 0.001, 'joined at its own loudness');
  good('cut', at('join.wav'), at('cut.wav'), '100', '350');
  assert.equal(samples(at('cut.wav')).length, 12000);
  assert.equal(readFileSync(at('one.png')).subarray(1, 4).toString(), 'PNG');
});

test('damaged, empty and missing files are refused without a crash', options, () => {
  const whole = readFileSync(wav(at('whole.wav'), bell(48000)));
  for (const [name, bytes] of [['text.wav', Buffer.from('no sound')], ['head.wav', whole.subarray(0, 44)], ['half-head.wav', whole.subarray(0, 30)]]) {
    writeFileSync(at(name), bytes);
    for (const command of [['measure', at(name)], ['fit', at(name), at('never.se')]]) {
      const r = run(...command);
      assert.ok(r.code === 1 || r.code === 2, `${name} ${command[0]}: ${r.code}\n${r.out}`);
    }
  }
  for (const path of [at('missing.wav'), dir]) assert.match(run('measure', path).out, /no such file/);
  const click = new Float64Array(4800);
  click[2000] = 0.9;
  assert.notEqual(run('fit', wav(at('click.wav'), click), at('never.se')).code, 0);
  assert.equal(run('fit', wav(at('long.wav'), new Float64Array(13 * 48000).fill(0.1)), at('never.se')).code, 2);
  wav(at('zero.wav'), new Float64Array(4800));
  assert.match(run('fit', at('zero.wav'), at('never.se')).out, /silent/);
  assert.ok(!existsSync(at('never.se')));
});
