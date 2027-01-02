// SDF の AO と影を、画面とは別の低い解像度(短い辺が 480 画素など)で計算する係。
// 1) 見える面の向きと奥行きだけを小さく描く → 2) その画素の数だけレイマーチする → 3) 塗りの式が、周りの4画素から「同じ面の物」だけを混ぜて読む(sdLow)。
// 塗りの式の中では何も歩かない。画面をどれだけ細かくしても、歩く回数は変わらない。
import {SDF_FS} from './sdfgl.js';
/** 短い辺の画素。0=画面と同じ(全画素) */
export const LOWS=[0,720,480,360,240];
const GV=`
#include <common>
#include <skinning_pars_vertex>
uniform vec4 uSdZ;varying vec3 vN;varying float vZ;
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
#include <project_vertex>
vN=(vec4(transformedNormal,0.)*viewMatrix).xyz;vZ=dot((modelMatrix*vec4(transformed,1.)).xyz,uSdZ.xyz)-uSdZ.w;}`,
GF=`varying vec3 vN;varying float vZ;
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 o=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);gl_FragColor=vec4(o,vZ,1.);}`,
QV=`out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
LF=`#define SDX 1
uniform vec3 uL;uniform mat4 uIV;in vec2 vU;layout(location=0) out vec4 o;
#ifdef SDE
layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;
#endif
${SDF_FS}
void main(){vec4 g=texelFetch(uSdG,ivec2(gl_FragCoord.xy),0);
 #ifdef SDE
 o1=o2=vec4(0.);
 #endif
 if(g.w<.5){o=vec4(1.);return;}vec4 a=uIV*vec4(vU*2.-1.,-1.,1.),b=uIV*vec4(vU*2.-1.,1.,1.);vec3 p=a.xyz/a.w,D=b.xyz/b.w-p,P=p+D*((g.z+uSdZ.w-dot(p,uSdZ.xyz))/dot(D,uSdZ.xyz)),N=sdOct(g.xy),K=normalize(uL);float ao=1.,th=0.;
 #ifdef SDE
 if(uSdB.y+uSdB.z>.001){vec3 B,C;ao=sdEnv(P,N,K,B,C);o1=vec4(B,1.);o2=vec4(sqrt(C),1.);}else if(uSdA.x>.001)ao=sdAO(P,N);
 #else
 if(uSdA.x>.001)ao=sdAO(P,N);
 #endif
 #ifdef SDT
 if(uSdB.w>.001)th=sdThru(P,N,K);
 #endif
 o=vec4(ao,uSdS.x>.001?sdShade(P,N,K):1.,th,1.);}`;
/** ready: ready.js の係 */
export function createLow({THREE,R,scene,look,sun,ready}){const sh=look.sd,LAYER=5,IV={value:new THREE.Matrix4()},
  raw=s=>new THREE.ShaderMaterial({vertexShader:GV,fragmentShader:GF,uniforms:{uSdZ:sh.uSdZ},side:s,blending:THREE.NoBlending,toneMapped:false}),F1=raw(THREE.FrontSide),F2=raw(THREE.DoubleSide),
  LM=new THREE.ShaderMaterial({defines:{},glslVersion:THREE.GLSL3,vertexShader:QV,fragmentShader:LF,uniforms:{...sh,uL:{value:look.LIGHT},uIV:IV},depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false}),
  quad=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)),LM),qs=new THREE.Scene(),qc=new THREE.Camera(),sz=new THREE.Vector2(),dir=new THREE.Vector3(),none=()=>{};quad.frustumCulled=false;qs.add(quad);
 let G=null,L=null,many=0;const stat={w:0,h:0,bytes:0,full:0};
 function fit(n,m){const rt=R.getRenderTarget();rt?sz.set(rt.width,rt.height):R.getDrawingBufferSize(sz);const k=Math.min(1,n/Math.min(sz.x,sz.y)),w=Math.max(8,Math.round(sz.x*k)),h=Math.max(8,Math.round(sz.y*k));stat.full=sz.x*sz.y;if(!G||G.width!=w||G.height!=h||many!=m){many=m;G?.dispose();L?.dispose();const o={format:THREE.RGBAFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,generateMipmaps:false,stencilBuffer:false};G=new THREE.WebGLRenderTarget(w,h,{...o,type:THREE.HalfFloatType,depthBuffer:true});L=new THREE.WebGLRenderTarget(w,h,{...o,type:THREE.UnsignedByteType,depthBuffer:false,count:m?3:1});if(m){L.textures[1].type=THREE.HalfFloatType;['uSdE','uSdC'].forEach((k,i)=>sh[k].value=L.textures[i+1])}sh.uSdG.value=G.texture;sh.uSdL.value=L.texture;Object.assign(stat,{w,h,bytes:w*h*(16+(m?12:0))})}sh.uSdW.value.set(w,h,1/sz.x,1/sz.y)}
 /** 使う式がそろっているか。まだなら裏で組み立てを頼む */
 function able(n,c,v){for(const[k,x]of[['SDE',!!v.env],['SDT',!!v.tr]])if(x!=!!LM.defines[k]){x?LM.defines[k]=1:delete LM.defines[k];LM.needsUpdate=true}if(!n)return true;fit(n,!!v.env);const A=Object.values(look.mats).flatMap(m=>m.all).filter(M=>M.o.visible&&!M.m.transparent&&M.o.geometry.index?.count),mk=c.layers.mask;let ok=ready(LM,quad,qc,qs,L);c.layers.set(LAYER);sun.layers.enable(LAYER);try{for(const[m,d]of[[F1,false],[F2,true]]){const M=A.find(M=>(M.m.side==THREE.DoubleSide)==d);if(M&&!ready(m,M.o,c,scene,G))ok=false}}finally{c.layers.mask=mk}return ok}
 const seen=[];
 /** n=短い辺の画素(0 で使わない) c=カメラ */
 function render(n,c,v){const on={SDE:!!v.env,SDT:!!v.tr};if(!n||!sh.uSdA.value.x&&!sh.uSdS.value.x&&!v.env&&!v.tr){sh.uSdW.value.x=0;return}for(const k in on)if(on[k]!=!!LM.defines[k]){on[k]?LM.defines[k]=1:delete LM.defines[k];LM.needsUpdate=true}fit(n,on.SDE);c.getWorldDirection(dir);sh.uSdZ.value.set(dir.x,dir.y,dir.z,dir.y*.8);
  seen.length=0;const put=(M,o)=>{if(!o.visible||M.m.transparent||!o.geometry.index?.count)return;seen.push([o,o.material,o.onBeforeRender]);o.layers.enable(LAYER);o.material=M.m.side==THREE.DoubleSide?F2:F1;o.onBeforeRender=none};for(const n in look.mats)for(const M of look.mats[n].all)put(M,M.o);
  const rt=R.getRenderTarget(),cc=R.getClearColor(new THREE.Color()).clone(),ca=R.getClearAlpha(),ac=R.autoClear,sm=R.shadowMap.autoUpdate,mk=c.layers.mask,mu=scene.matrixWorldAutoUpdate,bg=scene.background;
  R.shadowMap.autoUpdate=false;R.autoClear=true;R.setClearColor(0,0);scene.matrixWorldAutoUpdate=false;scene.background=null;c.layers.set(LAYER);sun.layers.enable(LAYER);
  try{R.setRenderTarget(G);R.render(scene,c);IV.value.copy(c.projectionMatrix).multiply(c.matrixWorldInverse).invert();R.setRenderTarget(L);R.render(qs,qc)}
  finally{for(const[o,m,f]of seen){o.material=m;o.onBeforeRender=f;o.layers.disable(LAYER)}c.layers.mask=mk;scene.matrixWorldAutoUpdate=mu;scene.background=bg;R.shadowMap.autoUpdate=sm;R.autoClear=ac;R.setClearColor(cc,ca);R.setRenderTarget(rt)}}
 return{render,able,stat,free(){G?.dispose();L?.dispose();quad.geometry.dispose();for(const m of[F1,F2,LM])m.dispose()}}}
