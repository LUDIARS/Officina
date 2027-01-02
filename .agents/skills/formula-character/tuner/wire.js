// ワイヤーフレーム(三角形の網)と数式ワイヤー(断面の輪、芯、点)を描く係。今見えているモデルの形と骨をそのまま使い、塗りには触らない。
// 隠れる線は、先に面の奥行きだけを描いて消す。数式ワイヤーは、裏の線も薄く残す。
const VS=`attribute float kind,no;attribute vec2 off;uniform vec2 uPx;uniform float uSel;varying vec4 vC;
#include <common>
#include <skinning_pars_vertex>
uniform vec3 uRing,uLong,uCore,uDot,uDraw,uOn;
void main(){vec3 transformed=position;
#include <skinbase_vertex>
#include <skinning_vertex>
#include <project_vertex>
 vec2 w=kind>2.5&&kind<3.5?off*2.6:vec2(0.);if(gl_InstanceID==1)w+=vec2(.7,0.);else if(gl_InstanceID==2)w+=vec2(0.,.7);
 gl_Position.xy+=w*uPx*gl_Position.w;
 vC=kind<.5?vec4(uRing,.95):kind<1.5?vec4(uLong,.5):kind<2.5?vec4(uCore,1.):kind<3.5?vec4(uDot,1.):vec4(uDraw,1.);
 if(uSel>.5&&abs(no-uSel)<.5)vC=vec4(mix(vC.rgb,uOn,kind<1.5?1.:.35),1.);}`,FS=`uniform float uA;varying vec4 vC;void main(){gl_FragColor=vec4(vC.rgb,vC.a*uA);}`;
export const PAPER={wire:0xf3efe9,form:0x14202e};
/** THREE と舞台の部品を渡す。bare()=塗りの物を全部隠して網目用の形だけにし、元へ戻す関数を返す */
export function createWire({THREE,R,scene,look,bare,live}){let L=null,box=null,was=null,dpr=1;const C=h=>new THREE.Color(h).convertLinearToSRGB(),cache=new Map();
 const fill=c=>new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,toneMapped:false}),F={wire:fill(0xfffdfa),form:fill(0x1b2b3d)};
 const net=(c)=>{let m=cache.get(c);if(!m)cache.set(c,m=new THREE.MeshBasicMaterial({color:c,wireframe:true,toneMapped:false,transparent:true,opacity:.62,depthWrite:false}));return m};
 const U={uPx:{value:new THREE.Vector2()},uSel:{value:0},uRing:{value:C(0x6fd0ff)},uLong:{value:C(0x4d86b5)},uCore:{value:C(0xffb04a)},uDot:{value:C(0xffe08a)},uDraw:{value:C(0xff9db4)},uOn:{value:C(0xffffff)}};
 const ink=(a,test)=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:{...U,uA:{value:a}},transparent:true,depthTest:test,depthWrite:false}),seen=ink(1,true),back=ink(.16,false),inner=ink(.95,false);
 /** 数式の線を、今の形から作る。形が変わった時だけ作り直す */
 function form(make){if(was===live.r)return;was=live.r;drop();box=new THREE.Group();const S=make(live.r,live.m);
  for(const n in S){const q=S[n],V=q.kind.length,g=new THREE.InstancedBufferGeometry();g.instanceCount=3;const put=(k,a,s,T)=>g.setAttribute(k,new THREE.BufferAttribute(new T(a),s));put('position',q.pos,3,Float32Array);put('skinIndex',q.bone,4,Uint8Array);put('skinWeight',q.weight,4,Float32Array);put('kind',q.kind,1,Uint8Array);put('no',q.no,1,Float32Array);put('off',q.off,2,Float32Array);
   const on=(f)=>{const i=[];for(let k=0;k<q.idx.length;k+=2)if(f(q.kind[q.idx[k]]))i.push(q.idx[k],q.idx[k+1]);return i};
   for(const[t,f]of[['seen',k=>k<2||k==4],['inner',k=>k==2||k==3]]){const i=on(f);if(!i.length)continue;const h=t=='seen'?g:g.clone();h.instanceCount=3;h.setIndex(new THREE.BufferAttribute(V>65535?new Uint32Array(i):new Uint16Array(i),1));
    for(const m of t=='seen'?[back,seen]:[inner]){const o=new THREE.LineSegments(h,m);o.isSkinnedMesh=true;o.skeleton=live.sk;const M=n&&live.mesh.get(n);o.bindMatrix=M?M.bindMatrix:new THREE.Matrix4();o.bindMatrixInverse=M?M.bindMatrixInverse:new THREE.Matrix4();o.frustumCulled=false;o.renderOrder=m==back?1:m==seen?2:3;box.add(o)}}}
  box.visible=false}
 function drop(){if(!box)return;box.removeFromParent();for(const o of box.children)o.geometry.dispose();box=null}
 /** kind: 'wire' / 'form'。root=今のモデルの入れ物、sel=選んだ部位の番号 */
 function draw(cam,kind,{root,make,sel=0,w,h,dpr=1}){const back=bare(),bg=scene.background,cc=R.getClearColor(new THREE.Color()).clone(),ca=R.getClearAlpha(),sm=R.shadowMap.autoUpdate,ac=R.autoClear;scene.background=null;R.shadowMap.autoUpdate=false;R.autoClear=false;R.setClearColor(PAPER[kind],1);R.clear();
  const Ms=look.meshes.filter(m=>m.o.visible);for(const m of Ms)m.o.material=m.name=='lens'?(m.o.visible=false,m.o.material):F[kind];R.render(scene,cam);
  if(kind=='wire'){for(const m of look.meshes){if(m.name=='lens')m.o.visible=m.geo.index?.count>0;if(m.o.visible)m.o.material=net(sel&&+m.rid==sel?0xd01030:m.name=='lens'?0x7fa6b8:0x3c4650)}R.render(scene,cam)}
  else{form(make);root.add(box);for(const m of look.meshes)m.o.visible=false;U.uPx.value.set(2/w/dpr*Math.min(dpr,1.5),2/h/dpr*Math.min(dpr,1.5));U.uSel.value=sel;box.visible=true;R.render(scene,cam);box.visible=false;box.removeFromParent()}
  scene.background=bg;R.setClearColor(cc,ca);R.shadowMap.autoUpdate=sm;R.autoClear=ac;back()}
 return{draw,free(){drop();was=null;for(const m of[...cache.values(),F.wire,F.form,seen,back,inner])m.dispose()}}}
