import { readdir, readFile, lstat } from 'node:fs/promises';
import { dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Portable packaging check: no cloud credentials, services or network required.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
let total = 0;
let skills = 0;
const canonical = resolve(root, '.agents', 'skills');
const pointers = resolve(root, '.claude', 'skills');
// Repositories kept at a pinned commit (Git submodules) are somebody else's package, present or not.
const pinned = [resolve(root, 'third_party', 'sonus')];
// Claude Code reads only .claude/skills, Codex only .agents/skills. An entry in .claude/skills is a fixed pointer to the
// canonical skill, checked here word for word, so there is never a second copy that could drift.
const pointerText = (name, header) => `---\n${header}\n---\n\nRead \`.agents/skills/${name}/SKILL.md\`, counted from the repository root, and follow it. This file only makes the skill visible to Claude Code; make every change there.\n`;
async function checkPointer(path, name, text) {
  let source;
  try { source = await readFile(resolve(canonical, name, 'SKILL.md'), 'utf8'); }
  catch { errors.push(`Claude pointer without a skill: ${relative(root, path)}`); return; }
  const header = /^---\n([\s\S]*?)\n---/.exec(source.replace(/\r\n/g, '\n'))?.[1] ?? '';
  if (text.replace(/\r\n/g, '\n') !== pointerText(name, header)) errors.push(`Claude pointer differs from the skill it points to: ${relative(root, path)}`);
}
async function inspect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (['.git', 'work', 'node_modules'].includes(entry.name)) continue;
    const path = resolve(directory, entry.name);
    if (pinned.includes(path)) continue;
    if (entry.isSymbolicLink()) {
      errors.push(`Unexpected symlink: ${relative(root, path)}`);
      continue;
    }
    if (entry.isDirectory()) { await inspect(path); continue; }
    const size = (await lstat(path)).size;
    total += size;
    if (size > 1_000_000) errors.push(`Unexpected large harness file: ${relative(root, path)}`);
    if (entry.name.endsWith('.json')) {
      try { JSON.parse(await readFile(path, 'utf8')); }
      catch { errors.push(`Invalid JSON: ${relative(root, path)}`); }
    }
    if (!entry.name.endsWith('.md')) continue;
    const text = await readFile(path, 'utf8');
    if (entry.name === 'SKILL.md') {
      if (dirname(directory) === pointers) { await checkPointer(path, directory.split(sep).at(-1), text); continue; }
      skills++;
      const header = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '';
      const name = /^name: ([a-z0-9-]+)$/m.exec(header.replace(/\r/g, ''))?.[1];
      if (!name || name !== directory.split(sep).at(-1) || !/^description: .+/m.test(header)) {
        errors.push(`Invalid skill metadata: ${relative(root, path)}`);
      }
    }
    for (const match of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
      const link = match[1];
      if (/^(https?:|#)/.test(link)) continue;
      const target = resolve(dirname(path), link.split('#')[0]);
      if (relative(root, target).startsWith('..')) {
        errors.push(`Link escapes package: ${relative(root, path)}`);
        continue;
      }
      try { await lstat(target); }
      catch { errors.push(`Broken link in ${relative(root, path)}: ${link}`); }
    }
  }
}
await inspect(root);
for (const name of ['lod-remodel', 'sonus-se', 'character-modelling', 'sheet-materials', 'formula-character', 'dynamic-motion', 'anatomy-fit', 'character-drawing', 'eye-drawing']) {                      // skills that Claude Code must be able to find
  try { await lstat(resolve(pointers, name, 'SKILL.md')); }
  catch { errors.push(`Claude pointer is missing: ${name}`); }
}
if (skills !== 14) errors.push(`Expected fourteen skills, found ${skills}`);
if (total > 50_000_000) errors.push('Harness exceeds 50 MB');
if (errors.length) {
  process.stderr.write(errors.join('\n') + '\n');
  process.exitCode = 1;
} else {
  process.stdout.write(`Package valid: ${skills} skills, ${total} bytes. Live integrations not tested.\n`);
}
