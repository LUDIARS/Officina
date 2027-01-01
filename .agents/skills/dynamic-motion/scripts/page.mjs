// page.mjs OUT.html MODEL.json [MODEL.json ...] : one file that shows characters of formula-character moving, with the dynamic mode to switch on and off.
// Nothing is loaded from elsewhere: program and values are inside.
import fs from 'node:fs';
import { clean, compact } from '../../formula-character/scripts/formkit/params.js';
const [, , out, ...files] = process.argv; if (!files.length) { console.error('usage: page.mjs OUT.html MODEL.json [MODEL.json ...]'); process.exit(2); }
const map = {}; for (const [name, where] of [['formkit', '../../formula-character/scripts/formkit/'], ['livekit', './livekit/']]) { const dir = new URL(where, import.meta.url); for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) map[`${name}/${f}`] = 'data:text/javascript;base64,' + Buffer.from(fs.readFileSync(new URL(f, dir), 'utf8').replace(/(from\s*['"])\.\//g, `$1${name}/`)).toString('base64'); }
const models = files.map(f => compact(clean(JSON.parse(fs.readFileSync(f, 'utf8'))))), safe = s => JSON.stringify(s).replace(/</g, '\\u003c');
fs.writeFileSync(out, fs.readFileSync(new URL('./page.html', import.meta.url), 'utf8').replace('/*MAP*/', () => safe({ imports: map })).replace('/*MODELS*/', () => safe(models))); console.log(`${out}: ${models.length} characters, ${fs.statSync(out).size} bytes`);
