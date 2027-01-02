// make_glb.mjs MODEL.json OUT.glb : writes the character as a mesh file, for programs that can't build it from the values, and for measuring.
import fs from 'node:fs';
import { Builder } from './formkit/build.js';
import { clean } from './formkit/params.js';
import { toGlb } from './formkit/glb.js';
const [, , file, out] = process.argv; if (!out) { console.error('usage: make_glb.mjs MODEL.json OUT.glb'); process.exit(2); }
const left = [], m = clean(JSON.parse(fs.readFileSync(file, 'utf8')), left), r = new Builder().build(m), g = toGlb(r, m); fs.writeFileSync(out, g); if (left.length) console.log('not known, left out: ' + left.join(', '));
console.log(`${m.name}: ${fs.statSync(file).size} bytes of values, ${r.tris} triangles, ${r.bones.length} bones, built in ${r.ms.toFixed(0)} ms, ${g.length} bytes as .glb`);
