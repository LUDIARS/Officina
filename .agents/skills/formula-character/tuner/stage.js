import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {createLook} from './look.js';
import {createWire} from './wire.js';
import {F,isFace0} from './shape.js';
import {SH0} from './shade.js';
import {twin,drop,only} from './split.js';
import {createFace} from './faceover.js';
import {hairAttr,hairDir} from './hair.js';
import {createBackdrop,photoCam} from './backdrop.js';
import {poseOf} from './campose.js';
import {isBg,tone,lin} from './bg.js';
import {isSd} from './sdf.js';
import {createWarm} from './warm.js';
import {keepSource} from './keepsrc.js';
THREE.ColorManagement.enabled=true;
const PICKV=`
#include <common>
#include <skinning_pars_vertex>
attribute float _cloth;attribute vec4 _smn;varying vec3 vP;varying float vQ,vR;
void main(){vP=position;
#ifdef SMN
vR=_smn.w*127.;
#else
vR=0.;
#endif
#ifdef CLOTH
vQ=_cloth;
#else
vQ=0.;
#endif
#include <begin_vertex>
#include <skinbase_vertex>
#include <skinning_vertex>
#include <project_vertex>
}`,PICKF=`uniform float uId,uPass;varying vec3 vP;varying float vQ,vR;
vec2 pk(float v){float x=clamp((v+.5)/2.5,0.,1.)*65535.;return vec2(floor(x/256.),mod(floor(x),256.))/255.;}
void main(){gl_FragColor=uPass<.5?vec4(uId/255.,pk(vP.x),vQ/8.):uPass<1.5?vec4(pk(vP.y),pk(vP.z)):uPass>2.5?vec4(uId/255.,floor(vR+.5)/255.,0.,1.):vec4(floor(vR+.5)/255.,0.,0.,1.);}`;
/** 3Dの舞台。glb は読み込んだ .glb の中身。顔の画像や形が変わっても、材質名が同じならそのまま差し替えられる */
/** 巻いた帯の、布の上の座標: 縦の長さが輪の内と外で違い、編み目が斜めにつぶれるので、一回りごとに平均の長さにそろえる */
const clothUv=(a,b)=>{const S=new Map(),o=Float32Array.from(b),id=new Int32Array(b.length/2);for(let i=1,n=0;i<id.length;i++){if(a[i*2+1]-a[i*2-1]>.3)n++;id[i]=n}const k=i=>id[i]*4000+Math.round(a[i*2+1]*2000);for(let i=0;i<b.length/2;i++){const q=S.get(k(i))||S.set(k(i),[0,0]).get(k(i));q[0]+=b[i*2+1];q[1]++}for(let i=0;i<b.length/2;i++){const q=S.get(k(i));o[i*2+1]=q[0]/q[1]}return o};
export async function createStage({canvas,glb,shadow=2048,keep=false,set,source,lite=false}){
 const R=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:keep,powerPreference:'high-performance'});keepSource(R);R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.toneMapping=THREE.NoToneMapping;
 const scene=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,.1,16);
 const sun=new THREE.DirectionalLight(0xffffff,1);sun.target.position.set(0,.8,0);sun.castShadow=true;sun.shadow.mapSize.set(shadow,shadow);
 Object.assign(sun.shadow.camera,{left:-1,right:1,top:1,bottom:-1,near:.5,far:8});sun.shadow.bias=-.0012;sun.shadow.normalBias=.006;sun.shadow.radius=1.5;scene.add(sun,sun.target);
 const gltf=source?await source():await new GLTFLoader().register(p=>{p.textureLoader=new THREE.TextureLoader();return{name:'img'}}).parseAsync(glb,''),live=set.live||null;let root=gltf.scene;scene.add(root);
 const look=createLook({eye:set.eye,pins:set.ownGlasses}),{meshes,mats,flats,lines:{outs,inns}}=look,LIGHT=look.LIGHT;
 /** 数式の髪に、毛の流れの座標を付ける */
 const flow=(o,g,name)=>{const A=g.attributes;if(live&&A.uv2&&!A._guv&&!/^hair/.test(o.name)){const c=name=='scarf'&&A.uv1?clothUv(A.uv1.array,A.uv2.array):A.uv2.array;if(!A._cloth||name=='scarf')g.setAttribute('_guv',new THREE.BufferAttribute(c,2))}if(A._hdir)return;if(!A._hair){if(!/^hair(?!ties)/.test(o.name)||!A.uv2||!A.aux)return;g.setAttribute('_hair',new THREE.BufferAttribute(hairAttr(A.uv2.array,A.aux.array,g.index.array,A.position.count),4))}g.setAttribute('_hdir',new THREE.BufferAttribute(hairDir(A.position.array,A._hair.array,g.index.array,A.position.count),4))};
 const ringAt=()=>{if(live){const h=live.r.head,k=1.58/live.r.height,c=h.world([0,.02,-.03]);look.ring(c[0]*k,c[1]*k,c[2]*k)}else if(set.form?.head){const[x,y,z]=set.form.head,H=set.form.H;look.ring(x,y+.02*H,z-.03*H)}};
 let tris=0;const addAll=()=>{ringAt();const todo=[];root.traverse(o=>{if(o.isSkinnedMesh)todo.push(o)});tris=0;
  for(const o of todo){tris+=o.geometry.index.count/3;if(o.name=='glassmetal')o.material.name='gmetal';flow(o,o.geometry,o.material.name);const m=look.add(o);if(live){m.shadowSide=THREE.BackSide;const M=meshes.find(M=>M.o==o);if(M){M.solo=M.rid=String(o.userData.no);if(M.line)M.line.rid=M.rid}}}};addAll();
 // 接地影
 const sc=document.createElement('canvas');sc.width=sc.height=128;const sg=sc.getContext('2d'),gr=sg.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(60,62,74,.60)');gr.addColorStop(.6,'rgba(70,74,88,.30)');gr.addColorStop(1,'rgba(70,74,88,0)');sg.fillStyle=gr;sg.fillRect(0,0,128,128);
 const gs=new THREE.Mesh(new THREE.PlaneGeometry(.62,.42),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sc),transparent:true,depthWrite:false}));gs.rotation.x=-Math.PI/2;gs.position.set(0,.0005,.04);scene.add(gs);
 const bd=createBackdrop({R,scene,sun,look,height:()=>live?.r?.height||set.height||1.58,big:shadow>1600}),pcam=new THREE.PerspectiveCamera();let lensP=null;const eyeOf=()=>bd.on?bd.cam:lensP?pcam:cam; // pcam=写真のカメラ(背景なし)
 // ---- 3Dの背景と小物(worldgl.js)。選んだ時に部品を読み込む。写真のカメラか2Dの背景がある時だけ見える ----
 let wd=null,wdP=null,wdV=null,wdC=null,wdLate=false,wdR=null,gsOn=true,mode='both',wdHook=null,wdSlow=()=>{};const wdCall=()=>wdHook?wdHook():sdHook();const wdArg=rough=>[wdV,rough,bd.on,wdC];
 function setWorld(v,rough,b){wdV=v&&(v.k||v.p?.length)?v:null;wdC=null;if(wdV&&isBg(b)){const t=tone(b,b.pic?.guess);wdC={key:lin(t.kc),shade:lin(t.sc)}}if(wd)return wd.set(...wdArg(rough));if(!wdV||wdP)return;
  wdP=Promise.all([import('./worldgl.js'),import('./ready.js'),import('./worldkeep.js')]).then(([m,q,k])=>{k.init(THREE);wdR=q.createReady({R,done:wdCall});wd=m.createWorld({THREE,R,scene,look,sun,ready:wdR,done:wdCall,height:()=>live?.r?.height||set.height||1.58,phone:shadow<1600,file:k.get});wd.onSlow(ms=>wdSlow(ms));bd.hide.push(wd.back);wd.set(...wdArg(false));sdHook()},e=>{console.error(e);wdP=null})}
 /** 描く前: 背景の絵を今のカメラに合わせ、見せるものを決める */
 const wdBefore=c=>{if(wd){wd.sdf(!!(sdV&&sd?.on&&!sd.waiting&&mode!='bg'));if(wdV&&c!==cam){scene.updateMatrixWorld();wd.before(c,{dir:LIGHT,body:mode!='bg',quick:lxQ});wd.show(true)}else wd.show(false)}gs.visible=gsOn&&!(wd?.own&&wd.back.visible)};
 /** 統合 / 背景だけ / キャラだけ。隠して描き、元へ戻す */
 const part=f=>{if(mode=='both')return f();const H=mode=='bg'?[root,gs]:[...bd.hide,gs],v=H.map(o=>o.visible);H.forEach(o=>o.visible=false);try{return f()}finally{H.forEach((o,i)=>o.visible=v[i])}};
 // 背景。選んでいない時は何もしない
 // ---- 値を反映 ----
 // ---- 動き。name=null で静止(基準の姿勢) ----
 const key=c=>c.name.split(' ')[0],clock={t:0,pose:null},mixer=new THREE.AnimationMixer(root),clips=gltf.animations;let act=null;
 function play(name){if(live){clock.t=0;clock.pose=name;pose0();return}const c=clips.find(c=>key(c)==name);if(act)act.stop();act=null;mixer.stopAllAction();if(c){act=mixer.clipAction(clipOf(c));act.reset().play();mixer.update(0)}phys?.reset();phys?.update(0)}
 // 時間を進めずに、今のポーズだけを入れる
 const pose0=()=>live.step(clock.t,0,clock.pose);
 const step=(dt,run=true)=>{if(live){if(clock.pose&&run)clock.t+=dt;return dt>0?live.step(clock.t,dt,clock.pose):pose0()}if(act&&run)mixer.update(dt);phys?.update(dt)};
 // ---- 髪とスカートの物理。on: 0=作っておいた揺れ 1=毎コマ計算 2=揺れなし。1 と 2 は、作っておいた揺れを動きから外す ----
 let phys=null,pk='',cut=new Set();const cuts={};
 const clipOf=c=>{if(!cut.size)return c;const k=pk+c.name;return cuts[k]??=(d=>(d.tracks=d.tracks.filter(t=>!cut.has(t.name.slice(0,t.name.lastIndexOf('.')))),d))(c.clone())};
 /** ph = {hair:{on,strength,weight,damping}, skirt:{…}}、kit = {mod:物理の部品, setup:モデルの設定}。kit が無ければ物理なし */
 function physics(ph,kit){if(live)return;const on=kit?['hair','skirt'].filter(k=>ph[k]?.on&&kit.setup[k]):[],k=on.map(n=>n+ph[n].on).join();if(k!=pk){if(phys){phys.set({hair:{on:false},skirt:{on:false}});phys.update(0);phys=null}pk=k;const s=kit?.setup;cut=new Set([...(on.includes('hair')?s.hair.chains.flatMap(c=>c.bones):[]),...(on.includes('skirt')?s.skirt.panels.flatMap(c=>c.bones):[])]);const was=act&&{n:key(act.getClip()),t:act.time};if(was){play(was.n);act.time=was.t;mixer.update(0)}
   if(on.length){phys=kit.mod.createPhysics(root,{...s,hair:on.includes('hair')?s.hair:null,skirt:on.includes('skirt')?s.skirt:null},opts(ph));phys.update(0)}return}
  phys?.set(opts(ph))}
 const opts=ph=>Object.fromEntries(['hair','skirt'].map(k=>[k,{on:ph[k].on==1,strength:ph[k].strength,weight:ph[k].weight,damping:ph[k].damping}]));
 let G;
 // ---- 画面に出さない SDF(AO と影)。数式版だけ。入れた時に部品を読み込む ----
 const warm=createWarm({THREE,R,scene,look,live,lite});
 let sd=null,sdP=null,sdV=null,sdHook=()=>{};
 /** 照り返しと透けは式が別。1度入れたら、大元を切るまで式は残して強さだけを0にする(1つ外すたびに塗りの式を組み立て直さない) */
 let need={};function setSd(v){if(live&&!warm.lite&&isSd(v)){need={env:need.env||v.env,tr:need.tr||v.tr};sdV={...v,env:need.env?1:0,tr:need.tr?1:0,mute:{env:!v.env,tr:!v.tr}}}else{sdV=null;need={}}hits=0;if(sd)return sd.set(sdV);if(!sdV||sdP)return;sdP=Promise.all([import('./sdfgl.js'),import('./sdflow.js'),import('./ready.js')]).then(([m,l,q])=>{const ready=q.createReady({R,done:()=>sdHook()});sdR=ready;sd=m.createSdf({THREE,R,look,live,ready,done:()=>sdHook(),low:l.createLow({THREE,R,scene,look,sun,ready})});sd.set(sdV);sdHook()},()=>{sdP=null})}
 // ---- カメラの写り(ぼけ、絞り、露出)。入れた時に部品を読み込み、式がそろうまでは今までの絵 ----
 let lxR=null,cn=null,cnP=null,cnOn=false,lx=null,lxP=null,lxV=null,lxWait=false,lxQ=false;function setLens(v){lxV=v&&!warm.lite?v:null;if(!lxV){lxWait=false;return}if(lxP)return;lxP=Promise.all([import('./lens.js'),import('./ready.js')]).then(([m,q])=>{lx=m.createLens({THREE,R,look,scene,sun,bd,gs,world:()=>wd?.back.visible?wd:null,ready:lxR=q.createReady({R,done:()=>sdHook()})});sdHook()},()=>{lxP=null})}
 /** 使えるなら写りを付けて描く */
 const photo=c=>{if(!lxV||!lensP||!lx){lxWait=!!(lxV&&lensP);return false}const ok=lx.able(c);if(ok==lxWait){lxWait=!ok;setTimeout(()=>sdHook())}if(!ok)return false;const v=sdV&&sd?.val;let f=null;if(v?.lf&&live){if(!cn&&!cnP)cnP=import('./lenscone.js').then(m=>{cn=m.createCone({THREE,R,list:[look.sd],ready:lxR,add:lx.ADD()});sdHook()},()=>{});if(cn&&lx.coneAble(cn))f=o=>cn.render({...o,stamp:sd.stat.stamp})}cnOn=!!f;lx.render(lxV,lensP,c,lxQ,f);return true};
 /** SDF を入れた時と切の時の、1枚を描き終わるまでの時間を測り、増え方が大きすぎれば知らせる */
 let sdR=null,slowHook=()=>{},fence=null,base=0,hits=0,lastMs=0;const watch=on=>{const g=R.getContext();if(fence||!g.fenceSync)return;const f=fence=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0),t0=performance.now();if(!f)return;g.flush();const look=()=>{if(g.isContextLost?.())return;const s=g.getSyncParameter(f,g.SYNC_STATUS),ms=performance.now()-t0;if(s!=g.SIGNALED&&ms<6000)return setTimeout(look,8);g.deleteSync(f);fence=null;if(!on){base=base?Math.min(base*1.5,ms):ms;return}lastMs=ms;if(!sdV&&!lxV)return;if(ms>450&&ms-base>300)hits++;else hits=0;/* 1枚目は準備の分も入るので、続けて2枚 遅い時だけ */if(hits==1)sdHook();else if(hits>1){hits=0;slowHook(ms,base)}};setTimeout(look,4)};
 // 顔の画像: 今の少女Vのままなら glb の画像、変えたら face.js で描く。動かしている間(rough)は半分の大きさ
 const tx={},faceNow={k:''},over=set.face&&!set.face.map?createFace({set,look,F}):null;
 function setFace(f,rough){if(over)return over.set(f,rough);const k=!f.eye||isFace0(f)?'':JSON.stringify(f)+(rough?'~':'');if(k==faceNow.k)return;faceNow.k=k;if(!k)return look.setMap('face',null);const n=rough?1024:2048;let t=tx[n];if(!t){const c=document.createElement('canvas');c.width=c.height=n;t=tx[n]=new THREE.CanvasTexture(c);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.anisotropy=rough?1:8}
  const g=t.image.getContext('2d');g.setTransform(n/2048,0,0,n/2048,0,0);F.drawFace(g,f);t.needsUpdate=true;look.setMap('face',t)}
 // 眼鏡: b = glasses.js が返す形(null で元の部品)。骨は head に 100%
 const G0={};let glassesNow=null;
 const show=(names,on)=>{look.show(names,on);if(names.includes('glasses')&&extra.gmetal)look.show(['gmetal'],on&&!extra.gmetal.none)};
 let bone=null;const extra={};
 const geoOf=(d,rid)=>{const n=d.pos.length/3,g=new THREE.BufferGeometry(),A=(t,a,s,z)=>g.setAttribute(t,new THREE.BufferAttribute(a,s,z)),ol=new Float32Array(n*4),I=new Uint16Array(n*4),W=new Float32Array(n*4),S=new Int8Array(n*4);
  for(let i=0;i<n;i++){ol.set(d.nor.subarray(i*3,i*3+3),i*4);I[i*4]=bone;W[i*4]=1;for(let j=0;j<3;j++)S[i*4+j]=Math.round(d.nor[i*3+j]*127);S[i*4+3]=rid(d.pos[i*3+2])}
  A('position',d.pos,3);A('normal',d.nor,3);A('color',d.col,4);A('_outline',ol,4);A('skinIndex',I,4);A('skinWeight',W,4);A('_smn',S,4,true);g.setIndex(new THREE.BufferAttribute(d.idx,1));return g};
 const[gF,,gT,gL]=set.glassNo;let hz=.082;const frame=z=>z<hz?gT:gF,isLens=()=>gL; // 丁番より後ろは「つる」
 // 眼鏡を持たないモデルには、入れ物だけ作る
 const host=()=>{for(const n of['glasses','lens'])if(!mats[n]){const b=meshes.find(m=>m.o.isSkinnedMesh).o,o=twin(b,new THREE.BufferGeometry(),new THREE.MeshBasicMaterial());bone=b.skeleton.bones.findIndex(x=>x.name==(set.head||'head'));o.geometry=geoOf({pos:new Float32Array(9),nor:new Float32Array(9),col:new Float32Array(12),idx:new Uint32Array(3)},n=='lens'?isLens:frame);look.add(o,n,n=='lens'?{base:'#ffffff',shade:'#ffffff',alpha:.1}:{base:'#333333',shade:'#111111',line:'#111111',lw:.4},null)}};
 function setGlasses(b){if(b===glassesNow)return;glassesNow=b;if(b)host();if(b?.anchors)hz=b.anchors.corner[2]-.012;const F0=meshes.find(m=>m.name=='glasses');if(!F0)return;if(bone==null){const si=F0.geo.attributes.skinIndex,sw=F0.geo.attributes.skinWeight;let w=-1;for(let j=0;j<4;j++)if(sw.getComponent(0,j)>w){w=sw.getComponent(0,j);bone=si.getComponent(0,j)}}
  for(const name of['glasses','lens']){const M=meshes.find(m=>m.name==name);if(!M)continue;G0[name]??=M.geo;const old=M.geo;look.reshape(name,b?geoOf(b[name],name=='lens'?isLens:frame):G0[name]);if(old!=G0[name])old.dispose()}
  // 金具(gmetal)、レンズのふち(ledge)、映り込み(lshine)は、ある形のときだけ足す
  for(const name of['gmetal','ledge','lshine']){const q=b?.more?.find(x=>x.name==name);let M=extra[name];if(!q){if(M){M.none=true;M.name=='gmetal'?look.show([name],false):M.o.visible=false}continue}
   const g=geoOf(q.mesh,name=='gmetal'?frame:isLens);if(!M){const o=twin(F0.o,g,new THREE.MeshBasicMaterial());look.add(o,name,q.props,null);M=extra[name]=(name=='gmetal'?meshes:flats).find(m=>m.name==name)}else{const old=M.o.geometry;if(name=='gmetal'){look.reshape(name,g);look.restyle(name,q.props)}else{M.o.geometry=g;M.m.uniforms.uAlpha.value=q.props.alpha}old.dispose()}M.none=false;if(name=='gmetal')look.show([name],!look.lines.hid.has('glasses'))}
  const p=b?.props;look.restyle('glasses',p&&{base:p.base,shade:p.shade,line:p.line,lw:p.line?Math.max(p.lw,.3):.5,rim:p.rim,bias:p.bias,alpha:p.alpha||1});look.restyle('lens',p&&{base:p.lensBase,shade:p.lensBase,alpha:p.lensAlpha})}
 // ---- 後から足す部品(髪の花、ブローチ)。骨と重みは、付く所の髪や服と同じ ----
 const ex={},bodyC={};let bodyO=null;
 const skin0=()=>meshes.find(m=>m.o.isSkinnedMesh).o;
 /** 付ける先を調べるための、体の頂点と骨。index=骨の名前→番号 / piece(素材の列)={P,B,W,count} / line(骨の列)=骨の場所 / near(骨の列,点)=重み */
 function body(){if(bodyO)return bodyO;const B=skin0().skeleton,names=B.bones.map(b=>b.name),v=new THREE.Vector3(),at=n=>{const i=names.indexOf(n);return v.setFromMatrixPosition(new THREE.Matrix4().copy(B.boneInverses[i]).invert()).toArray()};
  const piece=ms=>bodyC[ms.join()]??=(()=>{const P=[],W=[],J=[];for(const M of meshes)if(ms.includes(M.name)&&!M.extra&&!M.rid){const g=M.geo0||M.geo,A=g.attributes,p=A.position,s=A.skinIndex,w=A.skinWeight,I=g.index,o=P.length/3;for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));for(let j=0;j<4;j++){J.push(names[s.getComponent(i,j)]);W.push(w.getComponent(i,j))}}
    // 長い辺の途中にも点を足す(粗い髪で、付く所を見落とさない)
    for(let i=0;i<I.count;i++){const a=I.getX(i)+o,b=I.getX(i%3==2?i-2:i+1)+o;if(a>b)continue;const d=[0,1,2].map(k=>P[b*3+k]-P[a*3+k]),n=Math.min(6,Math.hypot(...d)/.010|0);for(let t=1;t<n;t++){const u=t/n,c=u<.5?a:b;P.push(...d.map((q,k)=>P[a*3+k]+q*u));for(let j=0;j<4;j++){J.push(J[c*4+j]);W.push(W[c*4+j])}}}}
   return{P,B:J,W,count:P.length/3}})();
  const line=ns=>{const c=ns.map(at),n=c.length;if(n>1)c.push(c[n-1].map((q,k)=>q*2-c[n-2][k]));return c};
  const near=(ns,p)=>{let b=ns[0],d=9;for(const n of ns){const q=at(n),e=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]);if(e<d){d=e;b=n}}return[[b,1]]};
  return bodyO={index:Object.fromEntries(names.map((n,i)=>[n,i])),piece,line,near}}
 /** list=足す部品(form.js の deco)、hide=隠す元の部位 [[素材,番号]…] */
 function extras(list,hide){for(const M of meshes)if(!M.extra){const h=hide.find(h=>h[0]==M.name);if(!h&&!M.geo0)continue;M.geo0??=M.geo;const g=h?drop(M.geo0,h[1]):M.geo0;if(M.geo!=g)look.swap(M,g)}
  const on=new Set();for(const q of list){on.add(q.key);const g=new THREE.BufferGeometry();for(const k in q.attributes){const[a,s,z]=q.attributes[k];g.setAttribute(k,new THREE.BufferAttribute(a,s,!!z))}g.setIndex(new THREE.BufferAttribute(q.index,1));let M=ex[q.key];
   if(!M){const o=twin(skin0(),g,new THREE.MeshBasicMaterial());o.renderOrder=0;look.add(o,q.mat,q.style,null);M=ex[q.key]=meshes.at(-1);M.extra=true}else{const old=M.geo;look.swap(M,g);old.dispose()}}
  for(const k in ex)if(!on.has(k)&&ex[k].geo.index.count){const M=ex[k],old=M.geo;look.swap(M,only(old,-1));old.dispose()}}
 // ---- 数式の形。m=全部そろった値 ----
 let busy=false; // 組み直しの途中は描かない
 async function reform(m){let out=live.change(m);if(!out){const drop=look.clear(),old=root;busy=true;let r;try{r=await source()}finally{busy=false}old.removeFromParent();drop();root=r.scene;scene.add(root);addAll();pm.length=0}else for(const q of out){const I=inns.find(i=>i.o==q.mesh),M=meshes.find(M=>M.o==q.mesh);if(I){for(const r in I.subs)I.subs[r].removeFromParent();I.subs={};I.geo=q.geometry;I.m.uniforms.uBase.value.set(q.style.base);continue}if(!M){const f=flats.find(f=>f.o==q.mesh);if(f&&q.style.alpha)f.m.uniforms.uAlpha.value=q.style.alpha;continue}const g=M.geo;flow(M.o,q.geometry,M.name);look.swap(M,q.geometry);look.repaint(M,q.style);if(g!=q.geometry)g.dispose()}ringAt();pose0();return!out}
 /** 部位の印を置く所: hint(静止姿勢の場所)に一番近い頂点。hint が無ければ、部品の前の面。→ {at:今の姿勢, ref:静止姿勢} */
 const vt=new THREE.Vector3();function spot(no,hint,dir){root.updateMatrixWorld(true);let b=null,d=9,c=hint;const L=meshes.filter(M=>M.o.userData.no==no),y=root.position.y;if(!L.length)return null;if(!c){const P=L[0].geo.attributes.position;c=[0,0,0];for(let i=0;i<P.count;i++){c[0]+=P.getX(i)/P.count;c[1]+=P.getY(i)/P.count;c[2]+=P.getZ(i)/P.count}c[2]+=.3;c[1]+=y}
  for(const M of L){const P=M.geo.attributes.position,N=M.geo.attributes.normal;for(let i=0;i<P.count;i++){const e=Math.hypot(P.getX(i)-c[0],P.getY(i)+y-c[1],P.getZ(i)-c[2])+(dir?(1-dir[0]*N.getX(i)-dir[1]*N.getY(i)-dir[2]*N.getZ(i))*.02:0);if(e<d){d=e;b=[M,i]}}}if(!b)return null;const[M,i]=b,P=M.geo.attributes.position;M.o.getVertexPosition(i,vt).applyMatrix4(M.o.matrixWorld);return{at:vt.toArray(),ref:[P.getX(i),P.getY(i)+y,P.getZ(i)]}}
 function apply(st,rough){G=st.g;gsOn=gs.visible=!bd.set(st.b,rough);setWorld(st.w,rough,st.b);if(over)setFace(st.s?.face||{},rough);look.apply(st);setSd(st.sd);if(live){for(const M of meshes)if(M.o.userData.cast===false)M.o.castShadow=false;return}if(!over)setFace(st.s?.face||{},rough)}
 // ---- 番号の印を、動いても部位に付ける ----
 const av=new THREE.Vector3(),aw=new THREE.Vector3();
 /** 静止姿勢の場所 rest の一番近くにある頂点。no=数式版の部位の番号、mat=素材 */
 function anchor(rest,no,mat,dir){const y=root.position.y,L=meshes.filter(M=>M.geo.index?.count&&(live?M.o.userData.no==no:M.name==mat&&(!M.rid||+M.rid==no||!M.extra)));let d=9,b=null;if(dir){ // 三面図の印から: 絵の面で近く、その向きから見て手前の頂点
   for(const M of L){const P=M.geo.attributes.position,N=M.geo.attributes.normal;for(let i=0;i<P.count;i++){if(N.getX(i)*dir[0]+N.getZ(i)*dir[2]<.15)continue;const a=P.getX(i)-rest[0],c=P.getY(i)+y-rest[1],g=P.getZ(i)-rest[2],t=a*dir[0]+g*dir[2],e=a*a+c*c+g*g-t*t-t*.002;if(e<d){d=e;b=[M,i]}}}if(!b)return null;const P=b[0].geo.attributes.position;return{M:b[0],i:b[1],p:[P.getX(b[1]),P.getY(b[1]),P.getZ(b[1])]}}
  for(const M of L){const P=M.geo.attributes.position;for(let i=0;i<P.count;i++){const e=(P.getX(i)-rest[0])**2+(P.getY(i)+y-rest[1])**2+(P.getZ(i)-rest[2])**2;if(e<d){d=e;b=[M,i]}}}return b&&{M:b[0],i:b[1],p:[rest[0],rest[1]-y,rest[2]]}}
 /** 印の今の場所と向き → [x,y,z, 向き3つ] */
 function follow(a,dir){const o=a.M.o;if(!o.isSkinnedMesh||a.i>=o.geometry.attributes.position.count)return null;av.fromArray(a.p);aw.set(a.p[0]+dir[0]*.02,a.p[1]+dir[1]*.02,a.p[2]+dir[2]*.02);o.applyBoneTransform(a.i,av).applyMatrix4(o.matrixWorld);o.applyBoneTransform(a.i,aw).applyMatrix4(o.matrixWorld);aw.sub(av).multiplyScalar(50);return[av.x,av.y,av.z,aw.x,aw.y,aw.z]}
 /** 手前に見えている部位の地図(粗い)。{w,h,at(x,y)=[素材, 番号]} */
 let mapT=null;function who(w,h){const k=Math.min(1,220/Math.max(w,h)),W=Math.max(8,Math.round(w*k)),H=Math.max(8,Math.round(h*k)),back=bare('lens'),sm=R.shadowMap.autoUpdate,cc=R.getClearColor(new THREE.Color()).clone(),ca=R.getClearAlpha();if(!mapT||mapT.width!=W||mapT.height!=H){mapT?.dispose();mapT=new THREE.WebGLRenderTarget(W,H)}R.shadowMap.autoUpdate=false;meshes.forEach((m,i)=>m.o.material=pmOf(m,i));pm.forEach(m=>m.uniforms.uPass.value=3);R.setClearColor(0,0);R.setRenderTarget(mapT);R.render(scene,eyeOf());const d=new Uint8Array(W*H*4);R.readRenderTargetPixels(mapT,0,0,W,H,d);R.setRenderTarget(null);R.setClearColor(cc,ca);R.shadowMap.autoUpdate=sm;back();
  return{k,W,H,at(x,y){const i=((H-1-Math.round(y*k))*W+Math.round(x*k))*4;return d[i]?[meshes[d[i]-1]?.name,d[i+1]]:null}}}
 /** f: wide.js の fine()。px=見た目の1目盛りの画素、pen=輪郭線の倍率 */
 function size(w,h,dpr,f){R.setPixelRatio(dpr);R.setSize(w,h,false);look.size(w,h,dpr,f);}
 const fw=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0);
 /** カメラに合わせた光の向き */
 function aimLight(c){c.getWorldDirection(fw);const yaw=Math.atan2(fw.x,fw.z)+Math.PI,a=(bd.on?bd.b.la:G.az)*-Math.PI/180,e=(bd.on?bd.b.le:G.el)*Math.PI/180;
  LIGHT.set(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)).applyAxisAngle(Y,yaw);if(wd?.own&&wdV&&!wdV.ls&&c!==cam)LIGHT.copy(wd.dir);look.relight();sun.position.copy(LIGHT).multiplyScalar(4).add(sun.target.position);}
 let sdWas=null;function render(c=eyeOf()){if(busy)return;bd.before(meshes);aimLight(c);if(sdV&&sd){scene.updateMatrixWorld();sd.before(c);if(sd.waiting!=sdWas){sdWas=sd.waiting;setTimeout(()=>sdHook())}}else sdWas=null;wdBefore(c);part(()=>{if(warm.draw(c))return;const ph=photo(c);if(!ph)R.render(scene,c);if(live||lxV)watch(ph||!!(sdV&&sd?.on&&!sd.waiting))})}
 /** SDF の重さ: 1枚を描き終わるまでの時間の真ん中の値[ms]。U=使う物の一覧(sduse.js)のうち、今入っている物 → {base:SDF なし, common:焼き直しと合わせだけの増え, all:全部入れた増え, uses:{k:1つだけ入れた時の、common からの増え}, soft:GPU を使っていないか} */
 async function sdTime(U,n=7){if(!sdV||!sd?.on)return null;const g=R.getContext(),px=new Uint8Array(4),keep=sdV,c=eyeOf(),all={},med=async f=>{const t=[];for(let i=0;i<n+2;i++){const a=performance.now();f();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);if(i>1)t.push(performance.now()-a);if(i==1&&t.length==0&&performance.now()-a>400)n=3;await new Promise(f=>setTimeout(f,0))}return t.sort((a,b)=>a-b)[t.length>>1]},of=v=>()=>{sd.tune({...keep,...v});sd.update(true);render(c)};for(const u of U)Object.assign(all,u.mute);
  const d=g.getExtension('WEBGL_debug_renderer_info'),name=d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):'',o={uses:{},w:R.domElement.width,h:R.domElement.height,soft:/swiftshader|llvmpipe|software|basic render/i.test(name),name};try{o.base=await med(()=>sd.without(()=>render(c)));o.common=Math.max(0,await med(of(all))-o.base);for(const u of U)o.uses[u.k]=Math.max(0,await med(of({...all,...Object.fromEntries(Object.keys(u.mute).map(k=>[k,keep[k]]))}))-o.base-o.common);o.all=Math.max(0,await med(of({}))-o.base)}finally{sd.tune(keep)}return o}
 /** 見比べ用: 'nosd'=SDF なし 'sdform'=SDF の形 */
 function sdView(k,c=eyeOf()){if(!sdV||!sd?.on)return render(c);if(k=='nosd')return sd.without(()=>render(c));if(k=='sdfull')return sd.full(()=>render(c));if(busy)return;if(!live.face)render(c);aimLight(c);scene.updateMatrixWorld();sd.draw(c)}
 // ---- 押した所の部品 ----
 const rt=new THREE.WebGLRenderTarget(1,1),pm=[],pmOf=(M,i)=>pm[i]??=new THREE.ShaderMaterial({vertexShader:PICKV,fragmentShader:PICKF,side:THREE.DoubleSide,blending:THREE.NoBlending,defines:{...(M.cloth?{CLOTH:1}:{}),...(M.geo.attributes._smn?{SMN:1}:{})},uniforms:{uId:{value:i+1},uPass:{value:0}}});
 /** 影、線、切り分けた部位などを隠し、部品を元の形のまま出す。返り値=元へ戻す関数 */
 function bare(skip){if(live&&!live.face)render();/* 数式の顔は、塗りの材質で1度描いてから */const old=meshes.map(m=>[m.o.material,m.o.geometry,m.o.visible]),hide=[gs,...bd.hide,...outs.map(o=>o.s),...inns.flatMap(o=>[o.o,...Object.values(o.subs)]),...flats.map(f=>f.o),...meshes.flatMap(m=>Object.values(m.subs).map(s=>s.o))],vis=hide.map(o=>o.visible);hide.forEach(o=>o.visible=false);meshes.forEach(m=>{m.o.geometry=m.geo;m.o.visible=m.name!=skip&&!look.lines.hid.has(m.name)});
  return()=>{meshes.forEach((m,i)=>[m.o.material,m.o.geometry,m.o.visible]=old[i]);hide.forEach((o,i)=>o.visible=vis[i])}}
 let wr=null;
 /** 網目を描く。kind: 'wire'=三角形 'form'=数式の線(数式版だけ) */
 function wire(kind,o,c=eyeOf()){if(busy)return;if(live&&!live.face)render(c);(wr??=createWire({THREE,R,scene,look,bare,live})).draw(c,kind,{root,make:set.lines,...o})}
 /** 画面の (x,y) にある物 → {mat:素材, at:静止姿勢の位置, param:布の種類, rid:部位の番号} */
 function pick(x,y,w,h,skip){const B=[0,1,2].map(()=>new Uint8Array(4)),back=bare(skip),sm=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;
  meshes.forEach((m,i)=>{m.o.material=pmOf(m,i)});const eye=eyeOf(),off=eye!=cam?bd.spot(Math.floor(x),Math.floor(y),w,h,eye):(cam.setViewOffset(w,h,Math.floor(x),Math.floor(y),1,1),()=>cam.clearViewOffset());const cc=R.getClearColor(new THREE.Color()).clone(),ca=R.getClearAlpha();R.setClearColor(0,0);R.setRenderTarget(rt);
  B.forEach((b,k)=>{pm.forEach(m=>m.uniforms.uPass.value=k);R.render(scene,eye);R.readRenderTargetPixels(rt,0,0,1,1,b)});
  R.setRenderTarget(null);R.setClearColor(cc,ca);off();R.shadowMap.autoUpdate=sm;back();
  const[b,c,r]=B;if(!b[0])return null;const u=(h,l)=>(h*256+l)/65535*2.5-.5;return{mat:meshes[b[0]-1].name,at:[u(b[1],b[2]),u(c[0],c[1])+root.position.y,u(c[2],c[3])],param:b[3]/255*8,rid:r[0]}}
 /** 選んだ束を青く示す。piece=部品の名前, id=束の番号(_hair の4つ目)。null で消す */
 const markLock=q=>{for(const M of mats.hair?.all||[]){const u=M.m.uniforms.uLk;if(u)u.value.set(q?q.id:0,q&&(M.o.name||M.part?.o.name)==q.piece?1:0)}};
 return{SH0,bd,/** 3Dの背景と小物の係(無ければ null) */get world(){return wdV?wd:null},/** 背景の準備が進んだ時(描き直してほしい時)に呼ぶ物。無ければ onSd と同じ */onWorld(f){wdHook=f},/** ファイルが届いた時 */worldArrived(){if(wd&&wdV){wd.arrived();wd.set(...wdArg(false))}},onWorldSlow(f){wdSlow=f},/** 'both' 統合 'bg' 背景だけ 'fig' キャラだけ */only(m){mode=m},get mode(){return mode},setLens,/** 写りの準備: null=切 true=準備中 false=効いている */get lensWait(){return lxV?lxWait||!lx:null},get lens(){return lx},get cone(){return cnOn?cn:null},sdView,sdTime,get sd(){return sd},onSd(f){sdHook=f},onSlow(f){slowHook=f},get pace(){return[base,lastMs]},/** 今のカメラ(試験用) */eye:()=>eyeOf(),/** 塗りの準備の進み具合 */get warm(){return warm},/** 容量を量る時に使う、今の動きと元の動き */get anims(){return clips.map(clipOf)},anims0:clips,/** 背景がある時の構図(無ければ null)と、見る範囲 */get shot(){return bd.S},/** L=写真のカメラのレンズ(campose.js の lensOf)。無ければ今までどおり。quick=動かしている間 */aim(V,w,h,L,quick){lxQ=!!quick;lensP=L?poseOf(V,L):null;if(bd.on)bd.aim(V.at,V.span,V.yaw,w/h,lensP,quick);else if(lensP)photoCam(pcam,lensP,w/h,wdV?400:30)},markLock,clips:live?Object.keys(set.clips):clips.map(key),play,step,physics,body,extras,get phys(){return phys},live,reform,spot,get nums(){return new Set(meshes.filter(M=>M.geo.index.count).map(M=>M.o.userData.no))},setGlasses,show,THREE,R,scene,cam,get root(){return root},mats,meshes,tris,look,apply,size,render,wire,pick,anchor,follow,who,glow:look.glow,lose(){warm.free();lx?.free();lxR?.free();cn?.free();sdR?.free();sd?.free();bd.free();wd?.free();wdR?.free();wr?.free();mapT?.dispose();const T=new Set();scene.traverse(o=>{o.geometry?.dispose();for(const m of[].concat(o.material||[])){for(const k in m.uniforms||{})m.uniforms[k].value?.isTexture&&T.add(m.uniforms[k].value);m.map&&T.add(m.map);m.dispose()}});T.forEach(t=>{t.dispose();t.source?.data?.close?.()});Object.values(tx).forEach(t=>t.dispose());over?.free();rt.dispose();sun.shadow.map?.dispose();R.dispose();R.forceContextLoss()}}}
