// Corrections that follow the camera. A drawn face is not a photograph: turned away, the far eye would shrink to a line, the near one
// would stretch around the head. An artist cheats. Here the cheat is computed from the face itself: how much its surface leans where the
// eye lies says how wide the eye would appear; what is missing to the width an artist would draw is the correction. So it is right for
// every face, and it changes by itself when the face does. Every item = automatic value x strength + what the person adds.
import { FACE } from './head.js';
import { SIZE } from './face2d.js';
import { clamp, lerp, step, bump } from './math.js';

const U = FACE.side / SIZE, RAD = Math.PI / 180, wrap = a => ((a + 180) % 360 + 360) % 360 - 180;
/** Surface of a face in short: depth and lean at a place beside the nose, at the height of the eyes, and how far it can be seen. */
export class FaceMap {
  constructor(head, baked) { this.h = head; this.b = baked; const n = 28, max = head.half * .98, y = -baked.eyes[0].mid[1] * U; this.step = max / n; this.Z = Array.from({ length: n + 1 }, (_, i) => head.base(Math.asin(clamp(i / n * .985, 0, 1)) ** 1, 0)).map(q => [q[0], q[2]]); }
  z(x) { const a = Math.abs(x), Z = this.Z; if (a >= Z[Z.length - 1][0]) return Z[Z.length - 1][1]; let i = 0; while (Z[i + 1][0] < a) i++; return lerp(Z[i][1], Z[i + 1][1], (a - Z[i][0]) / (Z[i + 1][0] - Z[i][0])); }
  lean(x) { const e = .012; return (this.z(x + e) - this.z(x - e)) / (2 * e); }
  /** Width factor on the screen of a small piece at x, seen from yaw (radians). */
  seen(x, yaw) { return Math.cos(yaw) - this.lean(x) * Math.sin(yaw); }
  /** Last place on the far side that still faces the camera. */
  edge(yaw) { const s = yaw > 0 ? -1 : 1, max = this.Z[this.Z.length - 1][0]; for (let x = .03; x < max; x += .006) if (this.seen(s * x, yaw) < .10) return x; return max; }
}
export const AUTO0 = { on: true, eyeW: 1, eyeWAdd: 0, eyeX: 1, eyeXAdd: 0, mouth: 1, mouthAdd: 0, nose: 1, noseAdd: 0, iris: 1, irisAdd: 0, chin: 1, chinAdd: 0, glass: 1, glassAdd: 0, body: false, bodyK: 1 };
/** Corrections for a camera direction relative to the head. yaw: degrees, + = camera on her left; pitch: + = from above. Gives what
 *  faceUniforms takes, plus { chin, glasses: {turn, wide, pivot} }. */
export function faceFix(map, yaw, pitch, cfg = AUTO0, lens) {
  const c = { ...AUTO0, ...cfg }, b = map.b, none = { eyes: [{ width: 1, shift: 0, alpha: 1 }, { width: 1, shift: 0, alpha: 1 }], mouth: { width: 1, shift: 0, flat: 1, alpha: 1 }, nose: { alpha: 1, shift: 0, line: 0 }, iris: [0, 0], chin: 0, glasses: { turn: 0, wide: 1 } }; if (!c.on) return none;
  const d = clamp(wrap(yaw), -100, 100), a = Math.abs(d), psi = d * RAD, s = d >= 0 ? 1 : -1, sin = Math.sin(psi), cos = Math.max(.02, Math.cos(psi)), on = step(2, 12, a), out = none, edge = map.edge(psi), P = Math.sin(clamp(pitch, -60, 60) * RAD);
  b.eyes.forEach((e, i) => {
    const side = i === 0 ? 1 : -1, near = side === s, x0 = side * e.gap * U, half = e.half * U, k = Math.max(.05, map.seen(x0, psi)), want = lerp(1, cos, near ? .55 : .62), o = out.eyes[i]; let w = clamp(want / k, near ? .62 : 1, near ? 1 : 1.55);
    w = lerp(1, w, on * c.eyeW) + c.eyeWAdd * on; o.width = clamp(w, .4, 1.8); let sh;
    if (near) sh = -(1 - o.width) * half * .55; // the inner corner stays, the outer one comes back from the temple
    else { const room = edge * .95 - (Math.abs(x0) + half * o.width * .92), most = Math.max(0, Math.abs(x0) - half * o.width - .030); sh = -Math.min(most, Math.max(0, -room)); }
    o.shift = side * sh / U * c.eyeX * on + s * c.eyeXAdd * 100 * on; o.alpha = near ? 1 : step(.02, .16, map.seen(x0 + side * sh, psi));
  });
  const hold = step(88, 58, a); out.mouth = { width: clamp(lerp(1, Math.min(1.5, cos ** -.5), hold * c.mouth) + c.mouthAdd * on, .4, 2), shift: s * step(8, 60, a) * 20 * c.mouth, flat: lerp(1, .45, step(45, 85, a) * Math.min(1, c.mouth)), alpha: lerp(1, .8, step(60, 90, a)) };
  out.nose = { alpha: clamp(lerp(1, .0, step(52, 78, a) * Math.min(1, c.nose)), 0, 1), shift: s * step(5, 50, a) * 9 * c.nose, line: Math.max(0, step(12, 48, a) * 62 * c.nose + c.noseAdd * 100 * on) };
  out.iris = [sin * b.eyes[0].half * .13 * c.iris + s * c.irisAdd * 60 * on, P * b.eyes[0].half * .08 * c.iris]; out.chin = clamp(step(50, 14, a) * (.11 * c.chin) + c.chinAdd * step(50, 14, a), 0, .4);
  if (lens) { // turn and width that lay both lenses over the corrected eyes, solved directly
    const seenAt = i => { const e = b.eyes[i], x = (i === 0 ? 1 : -1) * e.gap * U + out.eyes[i].shift * U; return x * cos - map.z(x) * sin; }, L = seenAt(0), R = seenAt(1), g = lens.z - lens.pivot, sa = clamp((-(L + R) / 2 - lens.pivot * sin) / g, -1, 1), al = Math.asin(sa), rel = step(66, 48, a) * on, turn = clamp(psi - al, -.34, .34), wide = clamp((L - R) / (2 * lens.x * Math.max(.2, Math.cos(al))), .84, 1.12);
    out.glasses = { turn: turn * rel * c.glass + s * c.glassAdd * .3 * on, wide: lerp(1, wide, rel * Math.min(1.5, c.glass)) };
  }
  return out;
}
/** Body seen from below, above and the side: [from below, from above, turn towards the camera, strength]. Small on purpose, and nothing in it
 *  makes the chest or the hips bigger. */
export function bodyFix(az, el, cfg = AUTO0) { const k = cfg.on && cfg.body ? cfg.bodyK : 0; return [step(-3, -32, el), step(10, 42, el), Math.sin(wrap(az) * RAD) * Math.abs(Math.sin(wrap(az) * RAD)) * (1 - step(20, 45, Math.abs(el))), k]; }
export const BODYFIX_GLSL = `
uniform vec4 uBodyFix;uniform vec3 uBodyH; // height, chin, middle of the head
vec3 bodyFix(vec3 p,out float an){an=0.;if(uBodyFix.w<.001)return p;float k=uBodyFix.w,t=clamp(p.y/uBodyH.x,0.,1.),hd=smoothstep(uBodyH.y-.03,uBodyH.y+.04,p.y);
 p.y+=k*uBodyFix.x*uBodyH.x*.060*smoothstep(0.,.52,t)-k*uBodyFix.y*uBodyH.x*.035*smoothstep(0.,.8,t);
 vec2 c=vec2(0.);float s=1.+k*(uBodyFix.y*.10-uBodyFix.x*.035)*hd;p.xz*=s;p.y=mix(p.y,uBodyH.y+(p.y-uBodyH.y)*s,hd);
 an=k*uBodyFix.z*(.13*smoothstep(.45,.80,t)+.13*hd);float ca=cos(an),sa=sin(an);p.xz=vec2(ca*p.x+sa*p.z,-sa*p.x+ca*p.z);return p;}
`;
/** The same on the processor. */
export function bodyFixAt(p, f, H) { const [lo, hi, side, k] = f, [h, chin] = H; if (k < .001) return p; const t = clamp(p[1] / h, 0, 1), hd = step(chin - .03, chin + .04, p[1]); let y = p[1] + k * lo * h * .060 * step(0, .52, t) - k * hi * h * .035 * step(0, .8, t); const s = 1 + k * (hi * .10 - lo * .035) * hd, x = p[0] * s, z = p[2] * s; y = lerp(y, chin + (y - chin) * s, hd); const a = k * side * (.13 * step(.45, .80, t) + .13 * hd); return [Math.cos(a) * x + Math.sin(a) * z, y, -Math.sin(a) * x + Math.cos(a) * z]; }
