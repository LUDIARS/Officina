// pictures.mjs OUT.png MODEL.json [--yaw 0,35,90,180] [--size 360x620] [--pose stand] [--face] : pictures without a browser.
// Needs the npm packages gl (3.0 from its pre-release, for WebGL2) and pngjs, and a display or `xvfb-run -a`.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { Builder } from './formkit/build.js';
import { clean } from './formkit/params.js';
import { View, camera } from './formkit/view.js';
const A = process.argv.slice(2), opt = {}, free = []; for (let i = 0; i < A.length; i++) if (A[i] === '--face') opt.face = true; else if (A[i].startsWith('--')) opt[A[i].slice(2)] = A[++i]; else free.push(A[i]);
if (free.length !== 2) { console.error('usage: pictures.mjs OUT.png MODEL.json [--yaw 0,35,90,180] [--size 360x620] [--pose stand] [--face]'); process.exit(2); }
let createGL, PNG; for (const from of [process.cwd() + '/', import.meta.url]) try { const need = createRequire(from); createGL = need('gl'); PNG = need('pngjs').PNG; break; } catch { /* next place */ } if (!PNG) { console.error('pictures need the npm packages gl and pngjs in the folder this is run from'); process.exit(3); }
const [w, h] = (opt.size || (opt.face ? '480x480' : '360x620')).split('x').map(Number), yaws = (opt.yaw || '0,35,90,180').split(',').map(Number), gl = createGL(w * 2, h * 2, { antialias: true, preserveDrawingBuffer: true }, { contextType: 'webgl2' }); if (!gl?.createVertexArray) { console.error('this gl package has no WebGL2'); process.exit(3); }
const raw = JSON.parse(fs.readFileSync(free[1], 'utf8')); if (opt.pose) raw.pose = { ...raw.pose, pose: opt.pose }; const m = clean(raw), r = new Builder().build(m), v = new View(gl), out = new PNG({ width: w * yaws.length, height: h }); v.take(r, m);
yaws.forEach((yaw, i) => { const H = r.height + r.lift, c = opt.face ? { at: [0, r.head.eyeY + r.lift - .1 * r.head.H, 0], half: r.head.H * .68 } : { at: [0, H * .5, 0], half: H * .54 }; v.draw(camera({ yaw, ...c, aspect: w / h }), { size: [w * 2, h * 2] }); const d = new Uint8Array(w * h * 16); gl.readPixels(0, 0, w * 2, h * 2, gl.RGBA, gl.UNSIGNED_BYTE, d); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) { let s = 0; for (const [p, q] of [[0, 0], [0, 1], [1, 0], [1, 1]]) s += d[((h * 2 - 1 - y * 2 - p) * w * 2 + x * 2 + q) * 4 + k]; out.data[(y * out.width + i * w + x) * 4 + k] = k === 3 ? 255 : s / 4; } });
const e = gl.getError(); fs.writeFileSync(free[0], PNG.sync.write(out)); console.log(`${free[0]}: ${m.name}, ${r.tris} triangles${e ? ', WebGL error ' + e : ''}`); process.exit(e ? 1 : 0);
