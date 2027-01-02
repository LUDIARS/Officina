// 目、鼻、口を式から描き、見る角度で直す係。look.js があてた材質に足して使う。three.js は呼ぶ側から渡す。画面には触らない。
import { FACE_GLSL, faceUniforms, SIZE } from '../../scripts/formkit/draw.js';
import { bakeFace } from '../../scripts/formkit/face2d.js';
import { faceOf, colorsOf } from '../../scripts/formkit/build.js';
import { FaceMap, faceFix } from '../../scripts/formkit/auto.js';
import { wearsGlasses } from '../../scripts/formkit/params.js';
const SHAPE = `uniform vec3 uFkSharp;uniform float uFkMid;attribute vec4 aux;`, MOVE = `#include <begin_vertex>
 if(aux.x<1.5){float fd=clamp((uFkSharp.x-position.y)/uFkSharp.y,0.,1.4);transformed.x*=1.-uFkSharp.z*fd*fd*smoothstep(0.,.05,position.z-uFkMid)*step(position.y,uFkSharp.x);}`;
/** hair: 髪の部品(つやの輪を足す。無くてもよい)。
 *  meshes: { head, headLine?, glasses: [眼鏡の枠、レンズ、その外側の線…] }。head は look.add の後の物(ShaderMaterial)。
 *  答え: { take(build, m), update(camera, headBone), fix }。take は値を変えて作り直した時、update は毎フレーム。 */
export function createFace(THREE, { head, headLine, glasses = [], hair = [] }) {
  const V4 = () => new THREE.Vector4(), U = { uAtlas: { value: null }, uShut: { value: 0 }, uFkFace: { value: new THREE.Vector2() }, uFkSharp: { value: new THREE.Vector3(0, 1, 0) }, uFkMid: { value: 0 }, uC: { value: Array.from({ length: 19 }, () => new THREE.Vector3()) }, uBlush: { value: 0 }, uArt: { value: 0 }, uBlushAt: { value: new THREE.Vector2(395, 300) } };
  for (const k of ['uE0', 'uE1', 'uE2', 'uE3', 'uE4', 'uFix']) U[k] = { value: [V4(), V4()] }; for (const k of ['uM0', 'uM1', 'uN0', 'uIrisShift']) U[k] = { value: V4() };
  const M = head.material; Object.assign(M.uniforms, U); M.vertexShader = M.vertexShader.replace('void main(){', 'varying vec3 vFk;varying float vFm;' + SHAPE + '\nvoid main(){vFk=position;vFm=aux.x;').replace('#include <begin_vertex>', MOVE);
  const ink = `if(vFm>.5&&vFk.z>0.&&vFk.y>uFkFace.x-uFkFace.y*.5){vec2 fp=vec2(vFk.x,uFkFace.x-vFk.y)/uFkFace.y*${SIZE}.;vec4 k=faceInk(fp,min(max(length(dFdx(fp)),length(dFdy(fp)))*.55+.3,9.));vec3 fc=mix(k.rgb/12.92,pow((k.rgb+.055)/1.055,vec3(2.4)),step(.04045,k.rgb));`;
  const f = M.fragmentShader; if (!f.includes('vec3 c=uBase;')) throw Error('look.js の顔の色の行が見つからない'); M.fragmentShader = f.replace('void main(){', 'varying vec3 vFk;varying float vFm;uniform vec2 uFkFace;\n' + FACE_GLSL + '\nvoid main(){').replace('vec3 c=uBase;', 'vec3 c=uBase;' + ink + 'c=mix(c,fc,k.a);}'); M.needsUpdate = true;
  if (headLine) { const L = headLine.material; L.uniforms.uFkSharp = U.uFkSharp; L.uniforms.uFkMid = U.uFkMid; L.vertexShader = L.vertexShader.replace('void main(){', SHAPE + '\nvoid main(){').replace('#include <begin_vertex>', MOVE); L.needsUpdate = true; }
  const ring = { value: new THREE.Vector4() }; for (const o of hair) { const H = o.material; H.uniforms.uFkRing = ring; H.vertexShader = H.vertexShader.replace('void main(){', 'varying vec3 vFk;varying vec4 vFa;attribute vec4 aux;\nvoid main(){vFk=position;vFa=aux;'); H.fragmentShader = H.fragmentShader.replace('void main(){', 'varying vec3 vFk;varying vec4 vFa;uniform vec4 uFkRing;\nvoid main(){').replace('vec3 tint=uShade', `if(uFkRing.w>0.&&uStyle<1.){float re=normalize(vFk-uFkRing.xyz).y,rj=(fract(sin(vFa.z*651.7)*437.5)-.5)*.10+.030*abs(vFa.y)+.018*abs(fract(vFa.y*2.5)-.5);c=mix(c,vec3(1.)/max(vC.rgb,vec3(.2)),smoothstep(.062,.050,abs(re-.66+rj))*smoothstep(.15,.5,dot(N,V))*min(1.,.8*uFkRing.w)*mix(.35,1.,s));}\n vec3 tint=uShade`); H.needsUpdate = true; }
  let b, m, bake, map, tex, key; const q = new THREE.Quaternion(), e = new THREE.Vector3(), h = new THREE.Vector3(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), me = { fix: null, U };
  me.take = (build, model) => { b = build; m = model; const fo = faceOf(m), co = colorsOf(m), k = JSON.stringify([fo, co]); if (k !== key) { key = k; bake = bakeFace(fo, co); tex?.dispose(); tex = new THREE.DataTexture(bake.atlas, bake.size, bake.size, THREE.RGBAFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; U.uAtlas.value = tex; } map = new FaceMap(b.head, bake); const H = b.head, c = H.world([0, .02, -.03]); ring.value.set(...c, m.hair.ring); U.uFkFace.value.set(H.eyeY, b.face.side); U.uFkSharp.value.set(H.world([0, -.06, 0])[1], H.H * .34, 0); U.uFkMid.value = H.world([0, 0, 0])[2]; me.angle(0, 0); };
  /** 角度を直接入れる: yaw は顔から見たカメラの左右(度)、pitch は上下 */
  me.angle = (yaw, pitch) => { const H = b.head, lens = wearsGlasses(m) ? { x: bake.eyes[0].gap / SIZE * 1.1424, z: H.faceZ(.05, 0) + .03, pivot: -.05 } : null, fix = me.fix = faceFix(map, yaw, pitch, m.auto, lens), u = faceUniforms(bake, fix);
    for (const k in u) { const t = U[k]; if (!t) continue; const v = u[k]; if (Array.isArray(t.value)) t.value.forEach((x, i) => x.fromArray(v, i * (k === 'uC' ? 3 : 4))); else if (t.value?.isVector4 || t.value?.isVector2) t.value.fromArray(v); else t.value = v; } U.uFkSharp.value.z = fix.chin;
    if (lens) { const z = H.world([0, 0, -.05])[2]; A.makeTranslation(0, 0, z).multiply(B.makeRotationY(fix.glasses.turn)).multiply(B.makeScale(fix.glasses.wide, 1, 1)).multiply(B.makeTranslation(0, 0, -z)); } else A.identity(); for (const g of glasses) g.bindMatrix.copy(A); return fix; };
  me.update = (camera, bone) => { bone.getWorldQuaternion(q).invert(); bone.getWorldPosition(h); if (camera.isOrthographicCamera) camera.getWorldDirection(e).negate(); else camera.getWorldPosition(e).sub(h); e.normalize().applyQuaternion(q); return me.angle(Math.atan2(e.x, e.z) * 180 / Math.PI, Math.asin(Math.max(-1, Math.min(1, e.y))) * 180 / Math.PI); };
  return me;
}
