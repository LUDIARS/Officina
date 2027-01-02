// 塗りの準備(シェーダーの組み立て)を、画面を止めずに少しずつ進める係。
// 塗りの式は長いので(部位ごとに 2〜4万字)、Windows の D3D では組み立てに何秒もかかる。描く時に初めて組み立てると、全部そろうまでページごと止まる。
//  - 先に組み立てだけを頼み、済んだかどうかを待たずに聞く(KHR_parallel_shader_compile)。済むまでは、式の短い「軽い塗り」で描く。
//  - 1度そろった後で塗りを替えた時は、そろうまで前の絵のまま待つ(向きを変えた時だけ、軽い塗りで動かす)。
//  - lite=true なら、長い式は1本も組み立てない。
import {FACE_GLSL,SIZE} from '../scripts/formkit/draw.js';
const VS=`#include <common>
#include <skinning_pars_vertex>
attribute vec4 color;varying vec3 vN,vRp,vRn;varying vec4 vC;
#ifdef TEX
attribute vec2 uv;varying vec2 vU;
#endif
#ifdef RESTA
attribute vec3 _rest;
#endif
#ifdef FK
uniform vec3 uFkSharp;uniform float uFkMid;attribute vec4 aux;varying float vFm;varying vec3 vFk;
#endif
void main(){vC=color;vRp=position;vRn=normal;
#ifdef RESTA
 vRp=_rest;
#endif
#ifdef TEX
 vU=uv;
#endif
 #include <beginnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <begin_vertex>
 #ifdef FK
 vFm=aux.x;vFk=position;if(aux.x<1.5){float fd=clamp((uFkSharp.x-position.y)/uFkSharp.y,0.,1.4);transformed.x*=1.-uFkSharp.z*fd*fd*smoothstep(0.,.05,position.z-uFkMid)*step(position.y,uFkSharp.x);}
 #endif
 #include <skinning_vertex>
 #include <project_vertex>
 vN=mat3(modelMatrix)*objectNormal;}`,
FS=`uniform vec3 uBase,uTint,uL;uniform float uAlpha;varying vec3 vN,vRp,vRn;varying vec4 vC;
#ifdef TEX
uniform sampler2D uMap;varying vec2 vU;
#endif
#ifdef OVER
uniform sampler2D uOver;uniform vec4 uOverM;uniform float uOverOn;
#endif
#ifdef FK
varying float vFm;varying vec3 vFk;uniform vec2 uFkFace;
/*FACE*/
#endif
void main(){vec3 c=uBase;
#ifdef TEX
 c=texture2D(uMap,vU).rgb;
#endif
#ifdef OVER
 if(uOverOn>.5&&vRn.z>.02&&vRp.z>0.){vec4 o=texture2D(uOver,vec2(vRp.x*uOverM.x+uOverM.y,vRp.y*uOverM.z+uOverM.w));c=mix(c,o.rgb,o.a);}
#endif
 #ifdef FK
 if(vFm>.5&&vFk.z>0.&&vFk.y>uFkFace.x-uFkFace.y*.5){vec2 fp=vec2(vFk.x,uFkFace.x-vFk.y)/uFkFace.y*${SIZE}.;vec4 k=faceInk(fp,min(max(length(dFdx(fp)),length(dFdy(fp)))*.55+.3,9.));c=mix(c,mix(k.rgb/12.92,pow((k.rgb+.055)/1.055,vec3(2.4)),step(.04045,k.rgb)),k.a);}
 #endif
 vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
 c*=vC.rgb*uTint*mix(vec3(.66,.64,.74),vec3(1.),smoothstep(-.05,.12,dot(N,normalize(uL))));
 gl_FragColor=vec4(c,uAlpha);
 #include <colorspace_fragment>
}`;
const now=()=>performance.now();
/** live: 数式のモデル(無ければ null)。その顔は、最初に描く時に塗りの材質へ式を足す決まりなので、軽い塗りより先に呼んでおく */
export function createWarm({THREE,R,scene,look,live,lite=false}){
 const lm=new WeakMap(),okV=new WeakMap();let hook=()=>{},job=0,run=null,full=false,dead=false,pose='';const stat={lite,ready:false,done:0,total:0,ms:0,first:0,freeze:0};
 const lightOf=M=>{let m=lm.get(M.m);if(!m){const u=M.m.uniforms,d={};for(const k of['TEX','OVER','RESTA'])if(k in M.m.defines)d[k]=1;const face=u.uAtlas&&live?.face;if(face)d.FK=1;m=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:face?FS.replace('/*FACE*/',()=>FACE_GLSL):FS,defines:d,uniforms:Object.fromEntries(['uBase','uTint','uL','uAlpha','uMap','uOver','uOverM','uOverOn',...(face?Object.keys(face.U):[])].filter(k=>u[k]).map(k=>[k,u[k]])),side:M.m.side,transparent:M.m.transparent,depthWrite:M.m.depthWrite});lm.set(M.m,m);M.m.addEventListener('dispose',()=>m.dispose())}m.transparent=M.m.transparent;m.side=M.m.side;return m};
 const all=()=>Object.values(look.mats).flatMap(m=>m.all);
 /** 軽い塗りで描く: 線と、塗りだけの飾りは隠す。影の絵も作らない */
 function light(c){if(live&&!live.face){const h=live.mesh.get('head');h?.onBeforeRender(R,scene,c)}const A=all(),old=A.map(M=>M.o.material),H=[...look.lines.outs.map(o=>o.s),...look.lines.inns.flatMap(o=>[o.o,...Object.values(o.subs)]),...look.flats.map(f=>f.o)],v=H.map(o=>o.visible),sm=R.shadowMap.autoUpdate;
  A.forEach(M=>M.o.material=lightOf(M));H.forEach(o=>o.visible=false);R.shadowMap.autoUpdate=false;try{R.render(scene,c)}finally{A.forEach((M,i)=>M.o.material=old[i]);H.forEach((o,i)=>o.visible=v[i]);R.shadowMap.autoUpdate=sm}}
 /** まだ組み立てていない、見えている物 */
 const todo=()=>{const L=[],S=new Set();scene.traverseVisible(o=>{const m=o.material;if(!o.isMesh||!m||Array.isArray(m)||S.has(m)||okV.get(m)===m.version)return;S.add(m);L.push(o)});return L};
 const ready=m=>{const p=R.properties.get(m).currentProgram;return!p||p.isReady()};
 async function prep(c){const my=++job,t0=now();let last=t0;const mon=setInterval(()=>{const t=now();stat.freeze=Math.max(stat.freeze,t-last-20);last=t},20);stat.ready=false;stat.freeze=0;stat.done=0;stat.total=todo().length;hook(stat);
  try{for(;;){const L=todo();if(!L.length||my!=job||dead)break;stat.total=stat.done+L.length;
    // 2つずつ頼んで、済むのを待つ
    const B=L.slice(0,2).map(o=>[o.material,o.material.version,o]);for(const[,,o]of B)R.compile(o,c,scene);
    while(!dead&&my==job&&!B.every(([m])=>ready(m)))await new Promise(f=>setTimeout(f,12));
    for(const[m,v]of B)okV.set(m,v);stat.done+=B.length;stat.ms=now()-t0;hook(stat);await new Promise(f=>setTimeout(f,0))}
  }finally{clearInterval(mon);if(my==job){run=null;stat.ms=now()-t0;if(!dead){stat.ready=true;hook(stat)}}}}
 return{stat,onChange(f){hook=f},get lite(){return stat.lite},/** 軽い塗りだけにする / 戻す */setLite(v){stat.lite=v;job++;run=null;full=false;pose=''},
  /** 描いたら true(呼んだ側は何もしない)。false なら、全部そろっているので、いつもどおり描いてよい */
  draw(c){if(globalThis.__warmSync&&!stat.lite)return false;/* 自動の試験だけで使う */if(stat.lite){light(c);return true}if(!run&&!todo().length){if(!full){full=true;stat.first=now()}pose='';return false}
   const s=R.getContext(),k=[...c.matrixWorld.elements,...c.projectionMatrix.elements,s.drawingBufferWidth,s.drawingBufferHeight].map(v=>v.toFixed(5)).join();if(!full||pose&&k!=pose)light(c);pose=pose||k;
   if(!run)run=prep(c).catch(e=>{console.error(e);for(const o of todo())okV.set(o.material,o.material.version);run=null;stat.ready=true;hook(stat)});return true},
  free(){dead=true;job++}}}
