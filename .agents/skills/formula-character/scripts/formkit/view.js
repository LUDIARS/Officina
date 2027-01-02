// A small WebGL2 program that shows a built character: shadow, two-tone / manga / soft paint, the face from distance fields, and the outline
// as a pass of its own. No library. A program with surfaces of its own only needs build.js, draw.js and auto.js.
import { FACE_GLSL, faceUniforms } from './draw.js';
import { bakeFace, SIZE } from './face2d.js';
import { ART_GLSL } from './art.js';
import { faceOf, colorsOf } from './build.js';
import { BODYFIX_GLSL, FaceMap, faceFix, bodyFix } from './auto.js';
import { poseOf, solve, mt, mv } from './pose.js';
import { lineOf, shadeOf as shadowOf, surfaceOf, wearsGlasses } from './params.js';
import { bump, clamp, cross, dot, sub, unit } from './math.js';

const KIND = { plain: [.14, 0, 0], twill: [.10, 0, 1], serge: [.10, 0, 1], rib: [.10, 0, 2], glossy: [.75, .5, 0], rubber: [.15, 0, 0], metal: [.9, .9, 0], satin: [.55, .25, 0], resin: [.6, .4, 0], glass: [.9, .6, 0], hair: [.4, 0, 0], skin: [.1, 0, 0] };
const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255), mix3 = (a, b, k) => a.map((v, i) => v * (1 - k) + b[i] * k);
/** A camera: turn and height in degrees, the point it looks at, half the height of what it sees, size of the picture. Parallel rays. */
export function camera({ yaw = 0, pitch = 0, at = [0, .8, 0], half = .9, aspect = 1, far = 6 }) {
  const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180, z = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], x = [Math.cos(a), 0, -Math.sin(a)], y = cross(z, x), w = half * aspect;
  return { yaw, pitch, dir: z, M: new Float32Array([x[0] / w, y[0] / half, -z[0] / far, 0, x[1] / w, y[1] / half, -z[1] / far, 0, x[2] / w, y[2] / half, -z[2] / far, 0, -dot(x, at) / w, -dot(y, at) / half, dot(z, at) / far, 1]), half };
}
const VS = `#version 300 es
precision highp float;precision highp sampler2D;
layout(location=0)in vec3 pos;layout(location=1)in vec3 nor;layout(location=2)in vec2 uv;layout(location=3)in vec4 aux;layout(location=4)in vec4 joints;layout(location=5)in vec4 weights;
uniform mat4 uCam;uniform sampler2D uBones;uniform vec3 uSharp;uniform vec4 uLens;uniform float uPush,uTaper,uLift;uniform vec3 uView,uSunV;uniform float uArtLine;
out vec3 vP,vR,vN;out vec2 vUv;out vec4 vA;
${BODYFIX_GLSL}
void main(){vec3 p=pos;
 if(uSharp.z>0.&&aux.x<1.5){float d=clamp((uSharp.x-p.y)/uSharp.y,0.,1.4);p.x*=1.-uSharp.z*d*d*smoothstep(0.,.05,p.z-uLens.w)*step(p.y,uSharp.x);} // jaw a little narrower in front
 if(uLens.y>.0){vec2 q=vec2(p.x*uLens.y,p.z-uLens.z);float c=cos(uLens.x),s=sin(uLens.x);p.xz=vec2(c*q.x+s*q.y,-s*q.x+c*q.y+uLens.z);}
 vec4 P=vec4(p,1.);vec3 o=vec3(0.),n=vec3(0.);for(int i=0;i<4;i++){int b=int(joints[i]+.5)*3;vec4 a=texelFetch(uBones,ivec2(b,0),0),d=texelFetch(uBones,ivec2(b+1,0),0),e=texelFetch(uBones,ivec2(b+2,0),0);o+=weights[i]*vec3(dot(a,P),dot(d,P),dot(e,P));n+=weights[i]*vec3(dot(a.xyz,nor),dot(d.xyz,nor),dot(e.xyz,nor));}
 float an;o=bodyFix(o,an);n=normalize(n);n.xz=vec2(cos(an)*n.x+sin(an)*n.z,-sin(an)*n.x+cos(an)*n.z);o.y+=uLift;
 if(uPush>0.){float thin=vA.x;float k=aux.z<-.5?0.:1.;if(uArtLine>.5){k*=mix(.62,1.22,.5-.5*dot(n,uSunV));if(uArtLine>1.5)k*=smoothstep(-.05,.30,uv.y)*mix(1.,.55,smoothstep(.75,1.,uv.y));}o+=n*uPush*k;o-=uView*uPush*.35;}
 vP=o;vR=pos;vN=n;vUv=uv;vA=aux;gl_Position=uCam*vec4(o,1.);}`.replace('float thin=vA.x;', '');
const FS = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
in vec3 vP,vR,vN;in vec2 vUv;in vec4 vA;out vec4 col;
uniform vec3 uView,uSun,uCol,uTip,uIn;uniform vec4 uMat,uMix,uFace;uniform int uKind,uStyle;uniform mat4 uLight;uniform sampler2D uDepth;uniform vec4 uLook;uniform vec2 uStripe;uniform vec4 uShadeC;uniform float uCast,uDot,uClear,uLit;uniform vec4 uRing;
uniform vec4 uMid,uArtV;uniform vec3 uHair;uniform float uGhost;
${FACE_GLSL}${ART_GLSL}
float seen(vec3 p,vec3 n){vec4 q=uLight*vec4(p+n*.006,1.);vec3 c=q.xyz*.5+.5;if(any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.))))return 1.;float s=0.;vec2 e=1./vec2(textureSize(uDepth,0));for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)s+=step(c.z-.0016,texture(uDepth,c.xy+vec2(i,j)*e*1.2).r);return s/9.;}
float h1(float x){return fract(sin(x*127.1)*43758.5453);}
vec3 shadeOf(vec3 c,float d){float l=dot(c,vec3(.3,.59,.11));vec3 s=c*mix(vec3(.88,.81,.87),vec3(.66,.58,.72),d);return mix(vec3(dot(s,vec3(.3,.59,.11))),s,1.10);}
void main(){
 vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=uView,L=uSun;vec3 c=uCol;float face=uKind==2&&vA.x<1.5?1.:0.;float nl=dot(N,L);
 if(uGhost>.5){if(face<.5||vA.x<.5||vA.w<.02||vR.y<uFace.y-uFace.z*.1||dot(N,V)<.15)discard;vec2 p=vec2(vR.x,uFace.y-vR.y)/uFace.z*${SIZE}.;float w=max(length(dFdx(p)),length(dFdy(p)))*.55+.3;vec4 k=browInk(p,min(w,9.));if(k.a<.01)discard;col=vec4(k.rgb,k.a*uGhost*.62);return;}
 if(uKind==1){float t=clamp(vA.x,0.,1.),id=vA.z;t=smoothstep(uMix.x-uMix.y*.5,uMix.x+uMix.y*.5,t+(h1(id*7.3)-.5)*.10);c=mix(uCol,uTip,t);float r=h1(id*3.7+floor(abs(vA.y)*2.2));if(uStyle!=3){c*=1.+(r-.5)*.22*uMix.z;c=mix(c,uIn,step(.25,vA.w)*step(vA.w,1.75)*.9);if(!gl_FrontFacing)c=mix(c,uIn,.9);}}
 if(uKind==0&&uStripe.y>0.&&abs(vR.y-uStripe.x)<uStripe.y)c=mix(c,uTip,1.);
 if(uKind==4&&uMat.z>.5){ if(uMat.z<1.5)c*=1.-.05*step(.5,fract((vUv.x+vUv.y)*420.)); else c*=1.-.07*step(.55,fract(vUv.x*330.)); }
 float sh=mix(1.,seen(vP,N),uCast),soft=max(uLook.y,.004),lit;
 if(face>.5){vec3 f=normalize(mix(N,normalize(vec3(N.x*.8,.15,1.)),.25));lit=smoothstep(-soft,soft,nl+.18-uLook.x*.35)*mix(sh,1.,.0);} else lit=smoothstep(-soft,soft,nl+.10-uLook.x*.35)*sh;
 if(uKind==2&&vA.x<1.5)lit*=1.-smoothstep(.45,.55,vA.y)*(uStyle==2?.5:1.);
 if(uStyle!=3&&(uKind==0||uKind==4)){lit=min(lit,smoothstep(.30,.62,vA.z));c*=mix(.80,1.,smoothstep(.0,.25,vA.z));} // folds drawn by the build
 vec3 o;vec3 R=reflect(-V,N);float sp=pow(max(dot(normalize(L+V),N),0.),mix(18.,140.,uMat.x));
 if(uStyle==3){int k=uKind==1?1:uKind==2?2:uMat.y>.8?4:uMat.x>.45?3:0;if(face>.5)sh=mix(1.,sh,max(smoothstep(-.03,.05,(vR.y-uMid.y)/uMid.w),smoothstep(-.285,-.335,(vR.y-uMid.y)/uMid.w)));if(uKind==2&&vA.x<1.5&&vA.y>.5)sh=0.;o=artColor(c,N,V,L,sh,k,vA,vUv,vR,uMid,vec4(uLook.y,uLook.z,uArtV.x,uArtV.y),uHair,uMat.x);if(uKind==1&&vA.w>.25)o=mix(o,mix(uIn,artShade(uIn,.5,1),1.-smoothstep(.3,.7,sh*step(0.,nl))),vA.w>1.75?.35:.85);lit=1.;}
 else if(uStyle==2){float w=.5+.5*nl;w=mix(w,w*w,.5)*mix(.55,1.,sh);vec3 sky=mix(vec3(.30,.28,.30),vec3(.86,.92,1.),N.y*.5+.5);o=c*(sky*.42+vec3(1.02,.97,.90)*w*.86)+uMat.x*sp*.35+pow(1.-max(dot(N,V),0.),4.)*.12*uMat.x;lit=w;}
 else if(uStyle==1){float g=dot(c,vec3(.3,.59,.11));float k=lit;vec2 q=gl_FragCoord.xy;q=mat2(.7071,-.7071,.7071,.7071)*q/uDot;float r=length(fract(q)-.5);float lev=g<.25?1.:g<.55?.34:.10;float dark=mix(.34,0.,k);float a=max(dark,g<.25?0.:lev*.0);float ink=1.-smoothstep(sqrt(a/3.1416)-.06,sqrt(a/3.1416)+.06,r);o=vec3(g<.25?mix(.06,.22,k):mix(1.,.86,step(g,.62)));o*=1.-ink*.86*step(.001,a);}
 else{o=mix(mix(shadeOf(c,uLook.z),c*uShadeC.rgb,uShadeC.a),c,lit);if(uMat.y>.8)o*=.66+.46*smoothstep(.74,.97,dot(N,normalize(L+V)))-.10*smoothstep(.15,-.1,dot(N,normalize(vec3(-.3,.9,.3))));float spt=smoothstep(.35,.42,sp*uMat.x*1.6);o=mix(o,mix(c,vec3(1.),.6),spt*lit*step(.3,uMat.x)*(uKind==1?0.:.7));}
 if(uKind==1&&uStyle!=1&&uStyle!=3&&uRing.w>0.){float e=dot(normalize(vR-uRing.xyz),vec3(0.,1.,0.));float j=(h1(vA.z*5.1)-.5)*.10+.022*abs(vA.y);float b=smoothstep(.055,.03,abs(e-.66+j))*smoothstep(.15,.6,dot(N,V));o=mix(o,mix(c,vec3(1.),.45),b*.55*uRing.w*mix(.35,1.,lit));}
 if(uStyle==0){float rim=pow(1.-max(dot(N,V),0.),3.);o+=c*smoothstep(.5,.65,rim)*max(0.,dot(N,normalize(vec3(-L.x,.3,-L.z))))*uLook.w*.3;}
 if(face>.5&&vA.x>.5&&vA.w>.02&&vR.y>uFace.y-uFace.z*.5){vec2 p=vec2(vR.x,uFace.y-vR.y)/uFace.z*${SIZE}.;float w=max(length(dFdx(p)),length(dFdy(p)))*.55+.3;vec4 k=faceInk(p,min(w,9.));vec3 ik=k.rgb;if(uStyle==1)ik=vec3(dot(ik,vec3(.3,.59,.11)));ik*=mix(vec3(.90,.86,.92),vec3(1.),uStyle>=2?clamp(lit*1.2,0.,1.):lit);o=mix(o,ik,k.a*smoothstep(.02,.12,vA.w));}
 if(uKind==2&&vA.x<1.5&&uStyle<2){float e=abs(vA.y-.5)/max(fwidth(vA.y),1e-4);o=mix(o,uStyle==1?vec3(.1):uC[18]*.9,(1.-smoothstep(.9,1.7,e))*smoothstep(.0,.25,dot(N,V)+.1)*step(.9,vA.x)*.85);}
 if(uClear>0.){float f=pow(1.-abs(dot(N,V)),2.);float gl=smoothstep(.02,.0,abs(fract((vR.x*.8+vR.y)*9.)-.5)-.10);col=vec4(vec3(1.),uClear*(.10+.5*f+.18*gl));return;}
 if(uStyle==9)o=gl_FrontFacing?c*(.6+.4*nl):vec3(1.,0.,.2);
 col=vec4(o,1.);}`;
const FLAT = `#version 300 es
precision highp float;in vec3 vP,vR,vN;in vec2 vUv;in vec4 vA;out vec4 col;uniform vec4 uInk;void main(){col=uInk;}`;

export class View {
  constructor(gl, { shadow = 2048 } = {}) {
    this.gl = gl; this.P = { main: this.program(VS, FS), line: this.program(VS, FLAT) }; this.S = []; const t = this.bones = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.atlas = gl.createTexture(); this.depth = gl.createTexture(); this.ds = shadow; gl.bindTexture(gl.TEXTURE_2D, this.depth); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, shadow, shadow, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  program(v, f) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.type, a.size]; } return { p, u }; }
  set(P, o) { const gl = this.gl; for (const k in o) { const q = P.u[k]; if (!q) continue; const [l, t, n] = q, v = o[k]; if (t === gl.FLOAT) n > 1 ? gl.uniform1fv(l, v) : gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v); else gl.uniform1i(l, v); } }
  /** Takes a built character. Pieces that are the same object as before stay on the card. */
  take(build, m) {
    const gl = this.gl, old = new Map(this.S.map(s => [s.piece, s])); this.S = build.pieces.map(p => { const o = old.get(p); if (o) { old.delete(p); return o; } const va = gl.createVertexArray(); gl.bindVertexArray(va); const B = [[0, p.pos, 3], [1, p.nor, 3], [2, p.uv, 2], [3, p.aux, 4], [4, p.joints, 4], [5, p.weights, 4]].map(([i, a, n]) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, a instanceof Uint8Array ? gl.UNSIGNED_BYTE : gl.FLOAT, false, 0, 0); return b; }), e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return { piece: p, va, B: [...B, e], n: p.idx.length, t: p.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT }; });
    for (const s of old.values()) { s.B.forEach(b => gl.deleteBuffer(b)); gl.deleteVertexArray(s.va); } this.b = build; this.m = m; const fo = faceOf(m), co = colorsOf(m), k = JSON.stringify([fo, co]); if (k !== this.fk) { this.fk = k; this.bake = bakeFace(fo, co); gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.bake.size, this.bake.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.bake.atlas); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); } this.map = new FaceMap(build.head, this.bake);
  }
  /** cam: camera(). opt: { t, shut, solved (from pose.solve), size: [w, h], back: [top, bottom] | null } */
  draw(cam, { t = null, shut = 0, solved, size = [512, 512], clear = true, box, onlyLine = false } = {}) {
    const gl = this.gl, m = this.m, b = this.b, S = solved || solve(b, poseOf(b, m, t)), n = b.bones.length, T = new Float32Array(n * 12); T.set(S.M); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.bones); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n * 3, 1, 0, gl.RGBA, gl.FLOAT, T);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.depth); gl.activeTexture(gl.TEXTURE0);
    const lk = m.paint.g, az = lk.az * Math.PI / 180, el = lk.el * Math.PI / 180, sun = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], h = b.height, sc = camera({ yaw: lk.az, pitch: lk.el, at: [0, h * .5, 0], half: h * .62, aspect: 1, far: 4 });
    const hd = mv(mt(S.G[b.index.head]), cam.dir), yaw = Math.atan2(hd[0], hd[2]) * 180 / Math.PI, pitch = Math.asin(clamp(hd[1], -1, 1)) * 180 / Math.PI, H = b.head, lens = wearsGlasses(m) ? { x: this.bake.eyes[0].gap / SIZE * 1.12 * 1.02, z: H.faceZ(.05, 0) + .03, pivot: -.05 } : null, fix = this.fix = faceFix(this.map, yaw, pitch, m.auto, lens), bf = bodyFix(cam.yaw, cam.pitch, m.auto), bh = [h, b.body.y.chin, 0];
    const jaw = H.world([0, -.06, 0])[1], common = { uBones: 0, uBodyFix: bf, uBodyH: bh, uLift: b.lift, uSharp: [0, 1, 0], uLens: [0, 0, 0, 0], uPush: 0, uTaper: 0 }, sharp = [jaw, H.H * .34, fix.chin], lensU = [fix.glasses.turn, fix.glasses.wide, H.world([0, 0, -.05])[2], H.world([0, 0, .0])[2]];
    const each = (P, f) => { for (const s of this.S) { const p = s.piece; if (f(p) === false) continue; this.set(P, { uSharp: p.opt.face ? sharp : [0, 1, 0], uLens: ['glasses', 'glassMetal', 'lens'].includes(p.slot) ? lensU : [0, 0, 0, lensU[3]] }); gl.bindVertexArray(s.va); gl.drawElements(gl.TRIANGLES, s.n, s.t, 0); } gl.bindVertexArray(null); };
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.ds, this.ds); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.P.line.p); this.set(this.P.line, { ...common, uCam: sc.M, uView: sun, uInk: [0, 0, 0, 1] }); each(this.P.line, p => !p.opt.clear && !p.opt.seam); gl.bindFramebuffer(gl.FRAMEBUFFER, this.target || null);
    const V = box || [0, 0, ...size]; gl.viewport(...V); if (clear) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...V); gl.clearColor(...(this.back || [.93, .94, .955]), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST); }
    const px = 2 * cam.half / V[3];
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.useProgram(this.P.line.p); this.set(this.P.line, { ...common, uCam: cam.M, uView: cam.dir, uSunV: sun }); const W = Math.max(px * .55, Math.min(.0032, .0016 * h / 1.6 * 1.25));
    each(this.P.line, p => { const o = lineOf(m, p.slot); if (!o.out || o.w <= 0 || p.opt.clear || !p.opt.line && !p.opt.hair && p.opt.line !== undefined) return false; const base = p.slot === 'hair' ? mix3(rgb(m.hair.root), rgb(m.hair.tip), .4) : p.slot === 'skin' ? mix3(rgb(m.face.skin), [.45, .12, .1], .5) : rgb(surfaceOf(m, p.slot).color), c = o.col ? rgb(o.col) : o.fix ? [.05, .05, .05] : base.map(v => v * (1 - (p.slot === 'hair' && m.paint.g.style === 'art' ? .42 : o.dark)) * .8); this.set(this.P.line, { uTaper: o.pen, uArtLine: surfaceOf(m, p.slot).style !== 'art' ? 0 : p.slot === 'hair' ? 2 : 1, uPush: W * o.w * (p.opt.thin || 1), uInk: [...c, 1] }); }); gl.disable(gl.CULL_FACE);
    const P = this.P.main; gl.useProgram(P.p); this.set(P, { ...common, ...faceUniforms(this.bake, fix), uCam: cam.M, uView: cam.dir, uSun: sun, uLight: sc.M, uDepth: 2, uAtlas: 1, uFace: [0, H.eyeY, b.face.side, 0], uShut: shut }); const hr = m.hair;
    for (const pass of [0, 1]) { if (pass) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); } each(P, p => { if (!!p.opt.clear !== !!pass) return false; const s = surfaceOf(m, p.slot), sd = shadowOf(m, p.slot), kd = KIND[s.kind] || KIND.plain, hair = p.slot === 'hair', skin = p.slot === 'skin'; this.set(P, { uCol: hair ? rgb(hr.root) : skin ? rgb(m.face.skin) : p.opt.seam ? rgb(s.color).map(v => v * .42) : rgb(s.color), uTip: hair ? rgb(hr.tip) : rgb(surfaceOf(m, 'bottomTrim').color), uIn: rgb(hr.inner), uHair: m.sculpt?.fine?.hair?.light ? rgb(m.sculpt.fine.hair.light) : rgb(hr.tip).map(v => v + (1 - v) * .25), uMix: [hr.mixAt, Math.max(.02, hr.mixSoft), hr.streaks, 0], uMat: [...kd, 0], uKind: hair ? 1 : skin ? 2 : 4, uClear: p.opt.clear ? 1 : 0, uRing: [...H.world([0, .02, -.03]), hr.ring], uStripe: [0, 0], uLook: [sd.pos, sd.soft, sd.depth, s.v.rim ?? 0], uCast: sd.cast, uShadeC: sd.col ? [...rgb(sd.col), 1] : [1, 1, 1, 0], uDot: s.v.dot ?? 3.4, uStyle: this.check ? 9 : { cel: 0, toon: 1, real: 2, art: 3 }[s.style], uArtV: [s.v.gloss ?? 0, s.v.strand ?? 0, 0, 0], uMid: [...H.world([0, .03, -.035]), H.H], uGhost: 0 }); }); }
    if (surfaceOf(m, 'hair').style === 'art') { gl.depthMask(false); const C = new Float32Array(cam.M), d = cam.dir.map(v => v * .034 * h / 1.5); for (let i = 0; i < 3; i++) C[12 + i] += cam.M[i] * d[0] + cam.M[4 + i] * d[1] + cam.M[8 + i] * d[2]; this.set(P, { uCam: C }); each(P, p => { if (!p.opt.face) return false; this.set(P, { uKind: 2, uGhost: 1, uClear: 0, uStyle: 3 }); }); this.set(P, { uGhost: 0 }); } // brows show through the hair in front of them
    gl.depthMask(true); gl.disable(gl.BLEND); return fix;
  }
}
