#!/usr/bin/env node
// Cuts a file into pieces for a transfer tool with a size limit, and puts it back together with every byte checked.
//   node parts.mjs split FILE NEW_FOLDER [--mb 7]      node parts.mjs join FOLDER NEW_FILE
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, realpathSync, renameSync, rmSync, statSync, writeFileSync, writeSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const sha = (data) => createHash('sha256').update(data).digest('hex');
export function split(file, folder, mb = 7) {
  if (!(mb > 0)) throw new Error('--mb must be more than 0');
  if (existsSync(folder)) throw new Error(`Already there: ${folder}`);
  const size = statSync(file).size, step = Math.floor(mb * 1_000_000), whole = createHash('sha256'), parts = [];
  mkdirSync(folder, { recursive: true });
  const from = openSync(file, 'r');
  try {
    for (let at = 0, n = 1; at < size || n === 1; n++) {
      const data = Buffer.alloc(Math.min(step, size - at));
      for (let got = 0; got < data.length;) { const k = readSync(from, data, got, data.length - got, at + got); if (!k) throw new Error('The file changed while it was being read'); got += k; }
      const name = `${basename(file)}.part${String(n).padStart(3, '0')}`;
      writeFileSync(join(folder, name), data);
      whole.update(data);
      parts.push({ name, byte_length: data.length, sha256: sha(data) });
      at += data.length;
    }
  } finally { closeSync(from); }
  const note = { schema_version: 1, file: basename(file), byte_length: size, sha256: whole.digest('hex'), parts };
  writeFileSync(join(folder, 'RESTORE.json'), `${JSON.stringify(note, null, 1)}\n`);
  return note;
}
export function joinParts(folder, file) {
  if (existsSync(file)) throw new Error(`Already there: ${file}`);
  const note = JSON.parse(readFileSync(join(folder, 'RESTORE.json'), 'utf8'));
  const missing = note.parts.filter((p) => basename(p.name) !== p.name || !existsSync(join(folder, p.name)));
  if (missing.length) throw new Error(`Missing pieces: ${missing.map((p) => p.name).join(', ')}`);
  mkdirSync(dirname(resolve(file)), { recursive: true });
  const half = `${file}.joining`, to = openSync(half, 'w'), whole = createHash('sha256');
  try {
    for (const p of note.parts) {
      const data = readFileSync(join(folder, p.name));
      if (data.length !== p.byte_length || sha(data) !== p.sha256) throw new Error(`Fetch this piece again, its contents are wrong: ${p.name}`);
      writeSync(to, data);
      whole.update(data);
    }
    if (whole.digest('hex') !== note.sha256) throw new Error('The joined file is not the original');
  } catch (e) { closeSync(to); rmSync(half); throw e; }
  closeSync(to);
  renameSync(half, file);
  return note;
}
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const [command, a, b, flag, mb] = process.argv.slice(2);
  try {
    if (command === 'split' && a && b && (!flag || flag === '--mb')) console.log(`${split(a, b, flag ? Number(mb) : 7).parts.length} pieces`);
    else if (command === 'join' && a && b && !flag) console.log(`OK ${joinParts(a, b).sha256}`);
    else throw new Error('parts.mjs split FILE NEW_FOLDER [--mb 7]  |  parts.mjs join FOLDER NEW_FILE');
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
