// 3Dの背景と小物を描く係。キャラの場面(scene)とは別の場面に置き、1枚の絵と奥行きに描いておいて、scene の一番奥へ板として重ねる。
//  - カメラも背景も変わらない間は、背景を描き直さない(キャラが動いても、影を重ねるだけ)。
//  - 描き方(WAYS)は背景だけの短い式。キャラの塗りの式は組み立て直さない。
//  - 式の組み立ては ready.js で裏へ。光の格子と影は、数コマに分けて作る。作っている間は前の絵のまま。
import {WAYS,isWorld,lights,lin,baked} from './world.js';
import {place,prop} from './worldgeo.js';
import {COMMON,VS,FS,QV,SKYF,DV,DF,FX,BV,BACK} from './worldsh.js';
import {createBake} from './worldbake.js';
import {shOf} from './pbr.js';
import {feed,BODY_GLSL} from './worldsdf.js';
export const LAYER=6;const BODY=9,RAD=Math.PI/180,WN={std:2,bake:1,lite:3,raw:4,cel:5,art:1,ink:7};
const v=x=>({value:x}),tri=T=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));return g};
/** 配列の形(worldgeo.js, worldload.js)→ three.js の形 */
export function geoOf(T,a){const g=new T.BufferGeometry(),A=(k,x,n,z)=>g.setAttribute(k,new T.BufferAttribute(x,n,z));A('position',a.pos,3);let n=a.nor;if(n instanceof Float32Array){const q=new Int8Array(n.length/3*4);for(let i=0,j=0;i<n.length;i+=3,j+=4){q[j]=Math.round(n[i]*127);q[j+1]=Math.round(n[i+1]*127);q[j+2]=Math.round(n[i+2]*127)}n=q}A('normal',n,4,true);A('color',a.col,4,true);A('aM',a.mat,4,true);if(a.uv)A('uv',a.uv,2);g.setIndex(new T.BufferAttribute(a.idx,1));g.computeBoundingBox();g.computeBoundingSphere();return g}
/** o={THREE,R,scene,look,sun,ready(材質,物,カメラ,場面,描く先),done()=描き直しを頼む,height()=体の高さ,phone,file(id)=読み込んだファイルの中身(無ければ null),say(文字)} */
export function createWorld({THREE,R,scene,look,sun,ready,done,height,phone=false,file=()=>null,say=()=>{}}){
 const T=THREE,V2=()=>new T.Vector2(),V3=()=>new T.Vector3(),V4=()=>new T.Vector4(),M4=()=>new T.Matrix4(),WS=new T.Scene(),hold=new T.Group(),pg=new T.Group();WS.matrixWorldAutoUpdate=false;WS.add(hold,pg);
 const SM=phone?1024:2048,GRID=phone?[40,16,40]:[56,22,56],stat={draws:0,tris:0,batches:0,ms:0,scale:1,bake:0,bakeMs:0,ready:false,tex:0};
 const U={uSun:v(V3()),uKey:v(V3()),uTop:v(V3()),uHor:v(V3()),uGnd:v(V3()),uAm:v(V4()),uEye:v(V4()),uLk:v(V4()),uHz:v(V3()),uFw:v(V3()),uCut:v(0),tS0:v(null),tS1:v(null),uS0:v(M4()),uS1:v(M4()),uSt:v(V4()),tV:v(null),tB:v(null),uGo:v(V3()),uGn:v(V3()),uGc:v(V2()),uGon:v(0),uFac:v(new T.Vector4(1,1,1,1))};
 let w=null,own=false,L=null,key={},B=[],P=[],way='',cur=null,vkey='',stamp=0,sunDirty=true,lightDirty=true,gain=1,quickScale=.66,slow=0,only='both',bakeJob=null,envDirty=true,bodyOn=true,dead=false,slowHook=()=>{},mode0='';
 const q=new T.Mesh(tri(T),null),qs=new T.Scene(),qc=new T.Camera();q.frustumCulled=false;qs.add(q);
 const mk=(fs,u,o={})=>new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:QV,fragmentShader:fs,uniforms:u,depthTest:false,depthWrite:false,blending:T.NoBlending,...o});
 const iv=v(M4()),res=v(V2()),skyM=mk(SKYF,{uSun:U.uSun,uKey:U.uKey,uTop:U.uTop,uHor:U.uHor,uGnd:U.uGnd,uAm:U.uAm,uLk:U.uLk,uHz:U.uHz,uIv:iv,uRes:res,uEyeP:v(V3()),uInk:v(0),uOff:v(0)}),sky=new T.Mesh(tri(T),skyM);sky.frustumCulled=false;sky.renderOrder=-1e4;WS.add(sky);
 const fxU={tW:v(null),tD:v(null),uIv:iv,uRes:res,uNf:v(V4()),uFx:v(V4()),uEyeP:skyM.uniforms.uEyeP,uFw:U.uFw,uAo:v(V2())},fxM={},fx=k=>fxM[k]??=mk(FX,fxU,{defines:{bake:{AO:1},std:{AO:1},art:{AO:1,BRUSH:1,EDGE:1},cel:{EDGE:1},ink:{EDGE:1,INK:1}}[k]}),copyM=mk(`${COMMON}uniform sampler2D tW;uniform vec2 uRes;out vec4 o;void main(){o=texture(tW,gl_FragCoord.xy/uRes);}`,{tW:v(null),uRes:v(V2())});
 // ---- scene の中の板と、体に影を落とすための見えない形 ----
 const bu={tW:v(null),tD:v(null),tBs:v(null),tBf:v(null),uIv:v(M4()),uBm:v(M4()),uBs:v(V4()),uBl:v(V4()),uTn:v(V3()),uLd:v(V3()),uBfR:v(V2()),uSky:v(1),uGl:v(0),uSf:v(new T.Vector4(.20,7,0,0)),...(look.sd?{uSd:look.sd.uSd,uSdO:look.sd.uSdO,uSdV:look.sd.uSdV,uSdN:look.sd.uSdN}:{})},back=new T.Mesh(tri(T),new T.ShaderMaterial({vertexShader:BV,fragmentShader:BACK.replace('/*SDFW<*/ /*SDFW>*/','#ifdef SDFW\n'+BODY_GLSL+'\n#endif'),uniforms:bu,depthWrite:true,depthTest:true,depthFunc:T.AlwaysDepth,defines:{}}));
 back.frustumCulled=false;back.renderOrder=-950;back.visible=false;back.layers.enable(LAYER);back.name='world';scene.add(back);
 const castM=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide}),cast=new T.Mesh(new T.BufferGeometry(),castM);cast.castShadow=true;cast.frustumCulled=false;cast.visible=false;cast.renderOrder=-940;cast.name='worldcast';scene.add(cast);
 const rt=(x,y,o={})=>new T.WebGLRenderTarget(x,y,{depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,...o}),dtex=(x,y)=>{const d=new T.DepthTexture(x,y,T.FloatType);d.minFilter=d.magFilter=T.NearestFilter;return d},near={minFilter:T.NearestFilter,magFilter:T.NearestFilter};
 let A=null,F=null,plate=null,env=null,cubeT=null,s0=null,s1=null,bS=null,bF=null;
 const safe=f=>{const t=R.getRenderTarget(),a=R.autoClear,s=R.shadowMap.autoUpdate,cc=R.getClearColor(new T.Color()).clone(),ca=R.getClearAlpha();R.shadowMap.autoUpdate=false;try{return f()}finally{R.setRenderTarget(t);R.autoClear=a;R.shadowMap.autoUpdate=s;R.setClearColor(cc,ca)}};
 const quad=(m,t)=>{q.material=m;R.setRenderTarget(t);R.autoClear=false;R.render(qs,qc)};
 // ---- 材質 ----
 const mats=new Set();
 function matOf(b,n){const k=b.key+n;if(b.mm?.k==k)return b.mm.m;const d={WAY:n,BLD:b.blend?1:0,SQ:n==3?1:phone?5:9},u={...U,uFac:v(new T.Vector4(...(b.fac||[1,1,1,1])))};if(b.map){d.TEX=1;u.tC=v(b.map)}if(b.cut)d.CUTA=b.cut.toFixed(3);if(n<=2&&b.nrm){d.NRM=1;u.tN=v(b.nrm);u.uNs=v(b.ns??1)}if(n<=2&&b.mr){d.MRT=1;u.tM=v(b.mr)}if(b.emt){d.EMT=1;u.tE=v(b.emt);u.uEc=v(new T.Vector3(...b.emc))}
  const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:VS,fragmentShader:FS,uniforms:u,defines:d,side:b.dbl?T.DoubleSide:T.FrontSide,depthWrite:!b.blend,transparent:!!b.blend,blending:b.blend?T.CustomBlending:T.NoBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor});b.mm?.m.dispose();b.mm={k,m};mats.add(m);return m}
 const dOf=b=>b.dm??=(()=>{const d={},u={uFac:v(new T.Vector4(...(b.fac||[1,1,1,1])))};if(b.map&&b.cut){d.CUTA=b.cut.toFixed(3)}if(b.map){d.TEX=1;u.tC=v(b.map)}const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:DV,fragmentShader:DF,uniforms:u,defines:d,side:T.DoubleSide,blending:T.NoBlending});mats.add(m);return m})();
 // ---- 形 ----
 const cache=new Map();let tick=0;
 const partsOf=(t,src,c)=>{const k=[t,src,c].join('|');let e=cache.get(k);if(!e){let L;if(t=='file'){const f=file(src);if(!f)return null;L=f.parts}else L=[t.startsWith('@')?place(t.slice(1)):prop(t,c)];e={parts:L.map(a=>({geo:geoOf(T,a),key:(a.map?'T':'')+(a.blend?'B':'')+(a.cut||'')+(a.nrm?'N':'')+(a.mr?'R':'')+(a.emt?'E':''),map:a.map,nrm:a.nrm,ns:a.ns,mr:a.mr,emt:a.emt,emc:a.emc,fac:a.fac,blend:a.blend,cut:a.cut,dbl:a.dbl,raw:a})),n:0};cache.set(k,e)}e.at=++tick;return e};
 const sweep=()=>{const used=new Set([...B,...P.flatMap(p=>p.L)].map(b=>b.e));for(const[k,e]of cache)if(!used.has(e)&&(k.startsWith('file')||cache.size>40&&e.at<tick-60)){e.parts.forEach(b=>{b.geo.dispose();b.mm?.m.dispose();b.dm?.dispose()});cache.delete(k)}};
 const meshOf=(e,g)=>e.parts.map(b=>{const o=new T.Mesh(b.geo,null);o.frustumCulled=!b.raw.nocull;o.renderOrder=b.blend?10:0;g.add(o);return{o,b,e}});
 const clearB=()=>{hold.clear();B=[]};
 let miss=new Set();
 function build(x){let ch=false;const pk=x.k=='file'?'file|'+x.src:x.k?'@'+x.k:'';if(pk!=key.place||miss.has(pk)){clearB();miss.delete(pk);if(pk){const e=x.k=='file'?partsOf('file',x.src,''):partsOf('@'+x.k,'','');if(e)B=meshOf(e,hold);else miss.add(pk)}key.place=pk;ch=true}
  const f=x.k=='file'?file(x.src):null,c=f?.at||[0,0,0];hold.rotation.set(0,x.ry*RAD,0);hold.scale.setScalar(x.s);hold.position.set(x.x,x.y,x.z);const m=new T.Vector3(-c[0],-c[1],-c[2]).multiplyScalar(x.s).applyEuler(hold.rotation);hold.position.add(m);const tk=[x.x,x.y,x.z,x.ry,x.s,c].join();if(tk!=key.tr){key.tr=tk;ch=true}
  const jk=JSON.stringify(x.p);if(jk!=key.props||P.some(p=>p.gone)){const old=P;P=x.p.map((a,i)=>{const id=[a.t,a.src,a.c].join('|');let p=old[i]?.id==id&&!old[i].gone?old[i]:null;if(!p){const g=new T.Group(),e=partsOf(a.t,a.src,a.c);pg.add(g);p={id,g,L:e?meshOf(e,g):[],gone:!e}}const f=a.t=='file'?file(a.src):null,c=f?.foot||[0,0,0];p.g.rotation.set(0,a.ry*RAD,0);p.g.scale.setScalar(a.s);p.g.position.set(a.x,a.y,a.z).add(new T.Vector3(-c[0],-c[1],-c[2]).multiplyScalar(a.s).applyEuler(p.g.rotation));return p});for(const o of old)if(!P.includes(o))o.g.removeFromParent();key.props=jk;ch=true}
  if(ch){WS.updateMatrixWorld(true);stat.tris=all().reduce((s,m)=>s+m.b.geo.index.count/3,0);stat.batches=all().length;sweep()}return ch}
 const all=()=>[...B,...P.flatMap(p=>p.L)];
 const bounds=()=>{const b=new T.Box3(),t=new T.Box3();for(const{o,b:p}of all())b.union(t.copy(p.geo.boundingBox).applyMatrix4(o.matrixWorld));return b.isEmpty()?b.set(new T.Vector3(-1,0,-1),new T.Vector3(1,1,1)):b};
 // ---- 太陽の影(動かない物どうし)と、体に落とす影の形 ----
 const so=new T.OrthographicCamera(),up=new T.Vector3(0,1,0),BI=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
 function aimSun(c,r,cam,d,far){cam.left=cam.bottom=-r;cam.right=cam.top=r;cam.near=0;cam.far=far*2;cam.position.copy(c).addScaledVector(d,far);cam.up.set(0,Math.abs(d.y)>.98?0:1,Math.abs(d.y)>.98?1:0);cam.lookAt(c);cam.updateProjectionMatrix();cam.updateMatrixWorld();return new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).premultiply(BI)}
 /** 奥行きだけを描く */
 function depthAll(cam,t,skip){const S=all(),old=S.map(m=>m.o.material);sky.visible=false;for(const m of S){m.o.material=dOf(m.b);if(m.b.blend)m.o.visible=false}R.autoClear=true;R.setClearColor(0,0);R.setRenderTarget(t);try{R.render(WS,cam)}finally{S.forEach((m,i)=>{m.o.material=old[i];m.o.visible=true});sky.visible=own}}
 const sd=new T.Vector3();
 function shadows(){const b=bounds(),s=b.getSize(new T.Vector3()).length()/2,H=height(),c=new T.Vector3(0,H*.5,0);s0??=rt(SM,SM,{depthBuffer:true,depthTexture:dtex(SM,SM),...near});const r0=Math.min(7,Math.max(2,s)),far=Math.min(300,s*2+10);U.uS0.value.copy(aimSun(c,r0,so,sd,far));safe(()=>depthAll(so,s0));U.tS0.value=s0.depthTexture;
  const r1=Math.min(70,Math.max(r0,s));if(r1>r0*1.2){s1??=rt(SM,SM,{depthBuffer:true,depthTexture:dtex(SM,SM),...near});U.uS1.value.copy(aimSun(c,r1,so,sd,far));safe(()=>depthAll(so,s1));U.tS1.value=s1.depthTexture}else{U.uS1.value.copy(U.uS0.value);U.tS1.value=s0.depthTexture}
  U.uSt.value.set(2*r0/SM,2*r1/SM,.0045/r0*3.5,.5/far)}
 /** 太陽と体の間にある面だけを集める。体の側の影の絵に足す */
 function caster(){cast.geometry.dispose();const H=height(),R2=H*.62,cx=0,cy=H*.5,out=[],d=sd,a=new T.Vector3(),m=new T.Matrix4();let n=0;const LIM=phone?6e4:3e5;if(w.cast)for(const{o,b}of all()){if(b.blend)continue;const bs=b.geo.boundingSphere,c=a.copy(bs.center).applyMatrix4(o.matrixWorld),k=o.matrixWorld.getMaxScaleOnAxis(),x0=c.x-cx,y0=c.y-cy,z0=c.z,t0=x0*d.x+y0*d.y+z0*d.z;if(t0+bs.radius*k<-R2||Math.sqrt(Math.max(0,x0*x0+y0*y0+z0*z0-t0*t0))>bs.radius*k+R2)continue;
   const p=b.raw.pos,I=b.raw.idx,e=o.matrixWorld.elements,f=(i,j)=>e[j]*p[i]+e[4+j]*p[i+1]+e[8+j]*p[i+2]+e[12+j];for(let i=0;i<I.length&&n<LIM;i+=3){const i0=I[i]*3,i1=I[i+1]*3,i2=I[i+2]*3,X=[f(i0,0),f(i1,0),f(i2,0)],Y=[f(i0,1),f(i1,1),f(i2,1)],Z=[f(i0,2),f(i1,2),f(i2,2)];const mx=(X[0]+X[1]+X[2])/3-cx,my=(Y[0]+Y[1]+Y[2])/3-cy,mz=(Z[0]+Z[1]+Z[2])/3,tr=Math.max(Math.hypot(X[0]-cx-mx,Y[0]-cy-my,Z[0]-mz),Math.hypot(X[1]-cx-mx,Y[1]-cy-my,Z[1]-mz),Math.hypot(X[2]-cx-mx,Y[2]-cy-my,Z[2]-mz)),t=mx*d.x+my*d.y+mz*d.z;if(t+tr<.0)continue;const l2=mx*mx+my*my+mz*mz-t*t;if(l2>(R2+tr)**2)continue;const ft=Math.max(...[0,1,2].map(j=>(X[j]-cx)*d.x+(Y[j]-cy)*d.y+Z[j]*d.z));if(ft<.02)continue;/* 床のように体の下にある面は、体に影を落とさない */if(Math.max(Y[0],Y[1],Y[2])<.05)continue;/* 影のカメラより遠い点は、光の向きに沿って手前へ寄せる(影の形は同じ。影のカメラの範囲は変えない) */for(let j=0;j<3;j++){const t=Math.max(0,X[j]*d.x+(Y[j]-.8)*d.y+Z[j]*d.z-3.2);out.push(X[j]-d.x*t,Y[j]-d.y*t,Z[j]-d.z*t)}n++}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(out),3));cast.geometry=g;cast.visible=n>0;stat.cast=n}
 // ---- 体の影と、足元の接地 ----
 const bm=(()=>{const vs=`#include <common>
#include <skinning_pars_vertex>
varying float vY;void main(){
#include <skinbase_vertex>
#include <begin_vertex>
#include <skinning_vertex>
#include <project_vertex>
vY=(modelMatrix*vec4(transformed,1.)).y;}`;return new T.ShaderMaterial({vertexShader:vs,fragmentShader:`uniform float uR;varying float vY;void main(){gl_FragColor=vec4((vY+.5)/uR,0.,0.,1.);}`,uniforms:{uR:v(1)},side:T.DoubleSide,blending:T.NoBlending})})(),foot=new T.OrthographicCamera(-.8,.8,.8,-.8,.001,1);
 function bodyMaps(){const on=bodyOn&&(w.gs>.001||w.gc>.001)&&all().length>0;bu.uBs.value.w=0;if(!on)return;const H=height(),r=Math.max(1.15,H*.66),S=look.meshes.filter(M=>M.o.visible&&!M.m.transparent&&M.geo.index?.count),old=S.map(M=>[M.o.material,M.o.geometry,M.o.onBeforeRender]),mu=scene.matrixWorldAutoUpdate;
  bS??=rt(1024,1024,{depthBuffer:true,depthTexture:dtex(1024,1024),...near});bF??=rt(192,192,{depthBuffer:true,type:T.HalfFloatType,...near});bm.uniforms.uR.value=3;const c=new T.Vector3(0,H*.5,0),fy=Math.min(...[0]);foot.position.set(0,fy-.45,0);foot.up.set(0,0,1);foot.near=0;foot.far=.45+1.2;foot.lookAt(0,9,0);foot.updateProjectionMatrix();foot.updateMatrixWorld();
  bu.uBm.value.copy(aimSun(c,r,so,sd,8));if(!S.length||!ready(bm,S[0].o,so,scene,bS))return;
  for(const M of S){M.o.material=bm;M.o.geometry=M.geo;M.o.onBeforeRender=()=>{};M.o.layers.enable(BODY)}so.layers.set(BODY);foot.layers.set(BODY);scene.updateMatrixWorld();scene.matrixWorldAutoUpdate=false;
  try{safe(()=>{R.autoClear=true;R.setClearColor(0xffffff,1);if(w.gs>.001){R.setRenderTarget(bS);R.render(scene,so)}if(w.gc>.001){R.setRenderTarget(bF);R.render(scene,foot)}})}finally{S.forEach((M,i)=>{[M.o.material,M.o.geometry,M.o.onBeforeRender]=old[i];M.o.layers.disable(BODY)});so.layers.set(0);scene.matrixWorldAutoUpdate=mu}
  bu.tBs.value=bS.depthTexture;bu.tBf.value=bF.texture;bu.uBs.value.set(w.gs,.004+.11*w.gr,w.gc,2*r);bu.uBfR.value.set(.8,3)}
 // ---- まわりの光と映り込み: 体の場所から6方向を撮り、1枚の全周にする ----
 const eqM=mk(`${COMMON}uniform sampler2D tW;uniform vec2 uRes;out vec4 o;vec3 f6(vec3 d){vec3 a=abs(d);float k;vec2 p;if(a.x>=a.y&&a.x>=a.z){k=d.x>0.?0.:1.;p=vec2(d.x>0.?-d.z:d.z,d.y)/a.x;p.x=-p.x;}else if(a.y>=a.z){k=d.y>0.?2.:3.;p=vec2(d.x,d.y>0.?d.z:-d.z)/a.y;}else{k=d.z>0.?4.:5.;p=vec2(d.z>0.?-d.x:d.x,d.y)/a.z;}p=clamp(p*.5+.5,.004,.996);return texture(tW,vec2((p.x+k)/6.,p.y)).rgb;}
void main(){vec2 q=gl_FragCoord.xy/uRes*2.-1.;float a=q.x*3.14159265,b=(.5-q.y*.5)*3.14159265;b=3.14159265-b;vec3 d=vec3(sin(a)*sin(b),cos(b),cos(a)*sin(b));o=vec4(f6(d),1.);}`,{tW:v(null),uRes:v(V2())});
 // 6方向: [見る向き, 上]。f6 の p と合わせる
 const FACE=[[[1,0,0],[0,1,0],1],[[-1,0,0],[0,1,0],1],[[0,1,0],[0,0,1],1],[[0,-1,0],[0,0,-1],1],[[0,0,1],[0,1,0],-1],[[0,0,-1],[0,1,0],1]];
 const fcam=new T.PerspectiveCamera(90,1,.05,400);let facing=0;
 function envFace(i){const N=phone?64:96;cubeT??=rt(N*6,N,{depthBuffer:true});env??=rt(256,128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,wrapS:T.RepeatWrapping});const[d,u]=FACE[i],H=height();fcam.position.set(0,H*.68,0);fcam.up.set(...u);fcam.lookAt(d[0],H*.68+d[1],d[2]);fcam.updateMatrixWorld();cubeT.viewport.set(i*N,0,N,N);cubeT.scissor.set(i*N,0,N,N);cubeT.scissorTest=true;const k=U.uLk.value.w,l=U.uLk.value.x,c=U.uCut.value,hz=U.uLk.value.z;U.uLk.value.w=1;U.uLk.value.x=1;U.uCut.value=.0;U.uLk.value.z=0;const n=WN[way];drawWorld(fcam,cubeT,N,N,n>4?2:n);U.uLk.value.w=k;U.uLk.value.x=l;U.uCut.value=c;U.uLk.value.z=hz;cubeT.scissorTest=false}
 let envD=null;function envDone(){eqM.uniforms.tW.value=cubeT.texture;eqM.uniforms.uRes.value.set(256,128);safe(()=>quad(eqM,env));const s=rt(32,16),d=new Uint8Array(32*16*4);eqM.uniforms.uRes.value.set(32,16);safe(()=>{quad(eqM,s);R.readRenderTargetPixels(s,0,0,32,16,d)});s.dispose();const dc=x=>(x/255)**2*2,sum=[0,0,0];let N=0;for(let y=0;y<16;y++){const a=Math.cos((y+.5)/16*Math.PI-Math.PI/2);for(let x=0;x<32;x++){const i=(y*32+x)*4;for(let k=0;k<3;k++)sum[k]+=dc(d[i+k])*a;N+=a}}envD={d,dc,m:sum.map(x=>x/N)};body()}
 const lu=c=>.2126*c[0]+.7152*c[1]+.0722*c[2],norm=(c,m)=>{const q=Math.max(...c,1e-4);return c.map(x=>1+(x/q-1)*m)};
 /** 体の側へ、光と影の色、明るさ、かすみ、映り込みを渡す(look.js の ground と bg) */
 function body(){if(!own){if(key.body){key.body='';if(!bdOn)look.ground(null)}return}const W=look.bg,m=envD?envD.m:L.hor.map((x,i)=>(x+L.top[i])*.35*L.amb),E=lu(m);
  /* 背景の明るさを合わせる倍率。暗い室内ほど上げる */const g=way=='raw'?1:w.auto?Math.min(4.5,Math.max(.75,.58/(E+.13))):1;if(Math.abs(g-gain)>.004){gain=g;U.uLk.value.w=gain;stamp++}
  const k=Math.min(1,w.mix/.7),T0=Math.max(-.9,Math.min(.35,Math.log2(Math.max(E*gain,.02)/.45)*.34));key.body='1';look.ground({key:norm(L.key,.6),shade:norm(m.map((x,i)=>x*.6+L.hor[i]*L.amb*.15),.8),haze:hz().map(c=>c*w.lum),mix:w.mix,ex:2**(T0*k+w.ex),wrap:w.wrap*w.lum,edge:1,sigma:w.haze*.12,dist:3});
  if(envD){const{d,dc}=envD,gg=(.40/Math.max(E,.01))**.66,mm=Math.min(1.5,w.mix);shOf((x,y,z)=>{const i=(Math.min(15,Math.floor((.5+Math.asin(Math.max(-1,Math.min(1,y)))/Math.PI)*16))*32+Math.min(31,Math.floor((Math.atan2(x,z)/(2*Math.PI)+.5)*32)))*4,q=[dc(d[i]),dc(d[i+1]),dc(d[i+2])],l=lu(q);return q.map(t=>Math.max(0,l+(t-l)*mm)*gg)},500).forEach((q,i)=>W.uSH.value[i].set(...q));W.uBgR.value.set(1,0);W.uBgG.value.set(gg,mm);W.uBgE.value=env.texture}}
 const hz=()=>L.hor.map((x,i)=>x*.85+L.key[i]*.12);
 // ---- 背景を描く ----
 function drawWorld(cam,t,W,H,n){U.uEye.value.set(cam.position.x,cam.position.y,cam.position.z,0);cam.getWorldDirection(U.uFw.value);skyM.uniforms.uEyeP.value.copy(cam.position);skyM.uniforms.uInk.value=n==7?1:0;iv.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);res.value.set(W,H);if(t===cubeT){res.value.set(W,H);skyOff(t.viewport.x)}else skyOff(0);for(const m of all())m.o.material=matOf(m.b,n);sky.visible=own;safe(()=>{R.autoClear=true;R.setClearColor(0,0);R.setRenderTarget(t);R.render(WS,cam)});stat.draws++}
 const skyOff=x=>{skyM.uniforms.uOff??=v(0);skyM.uniforms.uOff.value=x};
 /** 式がそろっているか。足りない物は裏で頼む */
 function able(cam){let ok=true;const n=WN[way],t=probe??=rt(4,4,{depthBuffer:true}),L=all();for(const m of L){const x=matOf(m.b,n);m.o.material=x;if(!ready(x,m.o,cam,WS,t))ok=false;if(!ready(dOf(m.b),m.o,cam,WS,t))ok=false;if(own&&n>=4&&!ready(alt(m.b),m.o,cam,WS,t))ok=false}if(own&&!ready(skyM,sky,cam,WS,t))ok=false;if(fxOn()&&!ready(fx(way),q,qc,qs,t))ok=false;for(const m of[copyM,eqM])if(!ready(m,q,qc,qs,t))ok=false;if(own&&baked(way)&&!bake.able(ready,t))ok=false;return ok}
 const alt=b=>{const keep=b.mm;b.mm=b.m2||null;const m=matOf(b,2);b.m2=b.mm;b.mm=keep;return m};
 let probe=null;const fxOn=()=>/^(bake|std|art|cel|ink)$/.test(way);
 const bake=createBake({THREE:T,R,U,safe,quad,depthAll,rt,dtex,near,mk,all,GRID,phone});
 function targets(W,H){const mm=w.blur>.001;if(!A||A.width!=W||A.height!=H){A?.dispose();A=rt(W,H,{depthBuffer:true,depthTexture:dtex(W,H),samples:phone?2:4})}if(!F||F.width!=W||F.height!=H||F.texture.generateMipmaps!=mm){F?.dispose();F=rt(W,H,mm?{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}:{})}}
 const sz=V2();
 function view(cam,quick){R.getDrawingBufferSize(sz);const k=quick?quickScale:1,W=Math.max(8,Math.round(sz.x*k)),H=Math.max(8,Math.round(sz.y*k)),e=[...cam.matrixWorld.elements,...cam.projectionMatrix.elements].map(x=>+x.toFixed(6)).join(),vk=[e,sz.x,sz.y,stamp].join();if(vk==vkey.k&&vkey.s>=k)return false;const t0=performance.now();targets(W,H);U.uCut.value=w.cut;drawWorld(cam,A,W,H,WN[way]);
  const P=cam.projectionMatrix.elements,px=H/1000;fxU.tW.value=A.texture;fxU.tD.value=A.depthTexture;fxU.uNf.value.set(cam.near,cam.far,2/P[5],0);fxU.uFx.value.set(w.line*2.1*Math.max(.6,px),w.brush*17*px+.6,Math.max(3.2,7*px),0);fxU.uAo.value.set(.34,way=='std'?1.1:1.3);iv.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);res.value.set(W,H);bu.uGl.value=way=='ink'?fxU.uFx.value.z*sz.y/H:0;
  if(fxOn())safe(()=>quad(fx(way),F));else{copyM.uniforms.tW.value=A.texture;copyM.uniforms.uRes.value.set(W,H);safe(()=>quad(copyM,F))}
  if(own){plate??=rt(1024,1024,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});copyM.uniforms.tW.value=F.texture;copyM.uniforms.uRes.value.set(1024,1024);safe(()=>quad(copyM,plate))}
  bu.tW.value=F.texture;bu.tD.value=A.depthTexture;bu.uIv.value.copy(iv.value);vkey={k:vk,s:k};stat.scale=k;stat.ms=performance.now()-t0;if(quick)pace();return true}
 // 動かしている間に遅ければ、まず粗くし、それでも遅ければ知らせる
 let fence=null;function pace(){const g=R.getContext();if(fence||!g.fenceSync)return;fence=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);const f=fence,t=performance.now();g.flush();const look=()=>{if(dead||g.isContextLost?.())return;const s=g.getSyncParameter(f,g.SYNC_STATUS),ms=performance.now()-t;if(s!=g.SIGNALED&&ms<4000)return setTimeout(look,6);g.deleteSync(f);fence=null;stat.gpu=ms;if(ms>90)slow++;else slow=Math.max(0,slow-1);if(slow>2){slow=0;if(quickScale>.34)quickScale*=.72;else if(ms>260&&way!='lite')slowHook(ms)}};setTimeout(look,4)}
 let bdOn=false,LD=new T.Vector3();
 const light=()=>{const d=own?L.dir:LD.toArray();sd.set(...d).normalize();U.uSun.value.copy(sd);if(own){U.uKey.value.set(...L.key);U.uTop.value.set(...L.top);U.uHor.value.set(...L.hor);U.uGnd.value.set(...L.gnd);U.uAm.value.set(L.amb,L.cloud,w.sky=='night'?1:w.sky=='dusk'?.55:0,1)}else{const t=tint||{key:[1,1,1],shade:[.82,.86,.95]};U.uKey.value.set(...t.key).multiplyScalar(.75);for(const k of['uTop','uHor','uGnd'])U[k].value.set(...t.shade).multiplyScalar(k=='uGnd'?.5:.8);U.uAm.value.set(.62,0,0,1)}U.uHz.value.set(...(own?hz():[1,1,1]));U.uLk.value.set(w.lum,w.sat,own?w.haze:0,own?gain:1);const s=own?L.hor.map((x,i)=>x+L.top[i]):[1,1.02,1.1],m=Math.max(...s);bu.uTn.value.set(...s.map(x=>x/m))};
 let tint=null;
 return{back,cast,stat,U,/** 描いた背景の絵と奥行き(lens.js と SDF が読む) */get tex(){return own||P.length?{color:F?.texture,depth:A?.depthTexture}:null},get on(){return!!w},get own(){return own&&!!w},get bounds(){return bounds()},get props(){return P},get dir(){return sd},LAYER,
  get busy(){return!!bakeJob||facing>0&&facing<7},onSlow(f){slowHook=f},
  /** 値を入れる。x=st.w(無ければ null) bd=2Dの背景があるか c=その光と影の色 */
  set(x,rough,bd,c){bdOn=!!bd;tint=c||null;if(!isWorld(x)){if(!w)return false;w=null;own=false;back.visible=cast.visible=false;clearB();for(const p of P)p.g.removeFromParent();P=[];key={};vkey='';bakeJob=null;facing=0;envD=null;gain=1;body();if(!bdOn)look.ground(null);sweep();return false}
   const was=w,wo=own;w=x;own=!!x.k;const nw=own?x.way:baked(x.way)?'std':x.way;if(nw!=way){way=nw;stamp++;if(own&&baked(way)&&!bake.fresh)bakeJob=null,key.bake='';envDirty=true}
   const ch=build(x);L=lights(x);const lk=JSON.stringify([x.az,x.el,x.sun,x.amb,x.kc,x.ac,x.sky,own,tint]);if(ch||lk!=key.light||own!=wo){key.light=lk;sunDirty=true;stamp++;if(own){envDirty=true;if(!rough)key.bake=''}}
   key.rough=rough;const vk=[x.lum,x.sat,x.haze,x.cut,x.line,x.brush,x.auto].join();if(vk!=key.look){key.look=vk;stamp++}if(!was||ch)stat.ready=false;{const D=back.material.defines;let n=0;for(const[k,on]of[['BLUR',x.blur>.001],['SMO',own&&/^(cel|ink|art)$/.test(way)]])if(!!D[k]!=on){if(on)D[k]=1;else delete D[k];n=1}if(n){back.material.needsUpdate=true;stamp++}}bu.uBl.value.set(x.blur*.035,0,0,1);bu.uSky.value=own?1:0;light();body();return true},
  /** 共通の SDF が使えるか。on=今焼けている。先に呼ぶ(体の側の AO に、床と小物の箱を渡す) */
  sdf(on){if(!look.sd?.uSdX)return;feed(look.sd.uSdX.value,w,w&&own?0:null);const D=back.material.defines,y=!!on&&!!w;if(!!D.SDFW!=y){if(y)D.SDFW=1;else delete D.SDFW;back.material.needsUpdate=true}bu.uLd.value.copy(sd)},
  /** 描く前に呼ぶ。cam=キャラと同じカメラ dir=体の光の向き body=体を描くか quick=動かしている間 */
  before(cam,{dir,body:bo=true,quick=false}={}){if(!w){return false}bodyOn=bo;if(!own&&dir&&dir.distanceToSquared(LD)>1e-8){LD.copy(dir);sunDirty=true;stamp++}
   if(!able(cam)){stat.ready=false;return false}stat.ready=true;const sync=globalThis.__warmSync;
   if(sunDirty){sunDirty=false;light();if(all().length)shadows();else U.uSt.value.w=0;if(!key.rough)caster();else key.cast=1;stamp++}else if(key.cast&&!key.rough){key.cast=0;caster()}
   // 光の格子
   if(own&&baked(way)&&key.bake===''&&!key.rough){key.bake='1';bakeJob=bake.start(bounds(),L,height());stat.bake=0}
   if(bakeJob){const t=performance.now();let r;do{r=bakeJob.next()}while(!r.done&&(sync||performance.now()-t<(quick?4:14)));stat.bake=r.done?1:r.value;stat.bakeMs+=performance.now()-t;if(r.done){bakeJob=null;stamp++;envDirty=true;light()}else setTimeout(done,0)}
   if(own&&envDirty&&!bakeJob&&!key.rough){envDirty=false;facing=1}
   while(facing>0){if(facing<=6)envFace(facing-1);else envDone();facing++;if(facing>7){facing=0;stamp++}if(!sync){setTimeout(done,0);break}}
   view(cam,quick);bodyMaps();
   if(own){const W=look.bg;R.getDrawingBufferSize(sz);W.uBgP.value=plate.texture;if(!W.uBgE.value&&env)W.uBgE.value=env.texture;const k=.416667;W.uBgW.value.set(-.5/k,-1,1/(sz.x*k),2/sz.y)}
   return true},
  /** 見せる / 隠す。板だけを消しても、体への光は残る */show(v){back.visible=!!w&&v&&!!F&&stat.ready!==null&&!!bu.tW.value;if(!w)cast.visible=false},
  light(){return own?sd:null},
  /** 画面の (x,y)(左上が0。画素)の場所[m]。何も無ければ null */
  probe(x,y,cam,W,H){if(!w||!A)return null;const t=rt(1,1,{type:T.FloatType,...near}),m=probeM??=mk(`${COMMON}uniform sampler2D tW;uniform vec2 uRes;out vec4 o;void main(){o=vec4(texture(tW,uRes).r);}`,{tW:v(null),uRes:v(V2())}),d=new Float32Array(4);m.uniforms.tW.value=A.depthTexture;m.uniforms.uRes.value.set((x+.5)/W,1-(y+.5)/H);safe(()=>{quad(m,t);R.readRenderTargetPixels(t,0,0,1,1,d)});t.dispose();if(d[0]>=1)return null;const p=new T.Vector3((x+.5)/W*2-1,1-(y+.5)/H*2,d[0]*2-1).unproject(cam);return p.toArray()},
  /** 小物を光線で調べる → 番号(無ければ -1) */
  hitProp(ray){let b=-1,d=1e9,bb=-1,bd=1e9;const box=new T.Box3(),p=new T.Vector3();P.forEach((q,i)=>{for(const{o,b:g}of q.L){box.copy(g.geo.boundingBox).applyMatrix4(o.matrixWorld);if(!ray.intersectBox(box,p))continue;let t=p.distanceTo(ray.origin);if(t<bd){bd=t;bb=i}if(g.geo.index.count<1.5e5){const h=triHit(ray,g.raw,o.matrixWorld);if(h==null)continue;t=h}if(t<d){d=t;b=i}}});/* 椅子のすき間や細い柱のように、面に当たらない所は、入る箱で選ぶ */return b<0&&bb>=0?{i:bb,d:bd}:{i:b,d}},
  /** (x,z) の真下にある面の高さ。top から下を見る。skip=調べない小物 */
  groundAt(x,z,top=50,skip=-1){const r=new T.Ray(new T.Vector3(x,top,z),new T.Vector3(0,-1,0)),bx=new T.Box3();let y=null;const L=[...B,...P.flatMap((p,i)=>i==skip?[]:p.L)];for(const{o,b}of L){if(b.blend)continue;bx.copy(b.geo.boundingBox).applyMatrix4(o.matrixWorld);if(x<bx.min.x||x>bx.max.x||z<bx.min.z||z>bx.max.z)continue;const h=triHit(r,b.raw,o.matrixWorld,true);if(h!=null&&(y==null||top-h>y))y=top-h}return y},
  /** 選んでいる小物の、画面に出す枠のための8つの角 */
  cornersOf(i){const p=P[i];if(!p?.L.length)return null;const b=new T.Box3(),t=new T.Box3();for(const{o,b:g}of p.L)b.union(t.copy(g.geo.boundingBox).applyMatrix4(o.matrixWorld));const{min:a,max:c}=b;return[0,1,2,3,4,5,6,7].map(k=>[k&1?c.x:a.x,k&2?c.y:a.y,k&4?c.z:a.z])},
  /** ファイルが届いた: 次の set で作り直す */arrived(){key.place=key.place?.startsWith('file')?'?':key.place;for(const p of P)if(!p.L.length)p.gone=true},
  free(){dead=true;for(const e of cache.values())e.parts.forEach(b=>b.geo.dispose());for(const m of mats)m.dispose();for(const t of[A,F,plate,env,cubeT,s0,s1,bS,bF,probe]){t?.depthTexture?.dispose();t?.dispose()}for(const k in fxM)fxM[k].dispose();for(const m of[skyM,copyM,eqM,bm,castM,back.material,probeM])m?.dispose();bake.free();back.geometry.dispose();cast.geometry.dispose();q.geometry.dispose();sky.geometry.dispose();back.removeFromParent();cast.removeFromParent()}};
 var probeM}
/** 光線と三角の一番近い当たり。up=上を向いた面だけ */
function triHit(ray,a,m,up){const e=m.elements,p=a.pos,I=a.idx,o=ray.origin,d=ray.direction;let best=null;const X=new Float64Array(9);for(let i=0;i<I.length;i+=3){for(let k=0;k<3;k++){const j=I[i+k]*3;for(let c=0;c<3;c++)X[k*3+c]=e[c]*p[j]+e[4+c]*p[j+1]+e[8+c]*p[j+2]+e[12+c]}
  const ax=X[3]-X[0],ay=X[4]-X[1],az=X[5]-X[2],bx=X[6]-X[0],by=X[7]-X[1],bz=X[8]-X[2],px=d.y*bz-d.z*by,py=d.z*bx-d.x*bz,pz=d.x*by-d.y*bx,det=ax*px+ay*py+az*pz;if(Math.abs(det)<1e-12)continue;if(up&&az*bx-ax*bz<=0&&!a.dbl)continue;const k=1/det,tx=o.x-X[0],ty=o.y-X[1],tz=o.z-X[2],u=(tx*px+ty*py+tz*pz)*k;if(u<0||u>1)continue;const qx=ty*az-tz*ay,qy=tz*ax-tx*az,qz=tx*ay-ty*ax,v=(d.x*qx+d.y*qy+d.z*qz)*k;if(v<0||u+v>1)continue;const t=(bx*qx+by*qy+bz*qz)*k;if(t>1e-4&&(best==null||t<best))best=t}return best}
