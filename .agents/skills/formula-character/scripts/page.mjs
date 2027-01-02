// page.mjs OUT.html MODEL.json [MODEL.json ...] : one file that shows the characters in any browser with WebGL2, with all their settings.
// Nothing is loaded from elsewhere: the formulas and the values are inside.
import fs from 'node:fs';
import { clean, compact } from './formkit/params.js';
const [, , out, ...files] = process.argv; if (!files.length) { console.error('usage: page.mjs OUT.html MODEL.json [MODEL.json ...]'); process.exit(2); }
const dir = new URL('./formkit/', import.meta.url), map = {}; for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) map['formkit/' + f] = 'data:text/javascript;base64,' + Buffer.from(fs.readFileSync(new URL(f, dir), 'utf8').replace(/(from\s*['"])\.\//g, '$1formkit/')).toString('base64');
const models = files.map(f => compact(clean(JSON.parse(fs.readFileSync(f, 'utf8'))))), safe = s => JSON.stringify(s).replace(/</g, '\\u003c');
fs.writeFileSync(out, fs.readFileSync(new URL('./page.html', import.meta.url), 'utf8').replace('/*MAP*/', () => safe({ imports: map })).replace('/*MODELS*/', () => safe(models))); console.log(`${out}: ${models.length} characters, ${fs.statSync(out).size} bytes`);
