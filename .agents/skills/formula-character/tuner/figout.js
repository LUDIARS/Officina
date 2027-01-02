// 今の設定の見た目を、ゲームエンジンで読む1つのファイル(.ergofig)に書き出す。
// 入れる物: 形、骨、動き、塗りと線と影の式(Vulkan の GLSL に直した物)、値、画像、光、カメラ。読む側は式の意味を知らなくてよい。
// 形式の説明は、読む側の LUDIARS/ergo の ergo_figure にある。画面の部品には触らない。
import {convert} from './glsl450.js';
import {SRC} from './keepsrc.js'; // ページへ入れる時に、覚える係だけを小さなファイルに分けた(開く時に読む量を増やさない)
const nap=()=>new Promise(r=>setTimeout(r));
export {keepSource} from './keepsrc.js';
const sourceOf=(g,s)=>SRC.get(s)||g.getShaderSource(s)||'';

/** 中身を詰める箱。4の倍数にそろえて置き、場所を返す */
function bin(){const L=[];let at=0;return{put(a){const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength),c=b.slice(),o=at;L.push(c);at+=c.length;const p=(4-at%4)%4;if(p){L.push(new Uint8Array(p));at+=p}return[o,c.length]},get size(){return at},write(out,o){for(const b of L){out.set(b,o);o+=b.length}}}}
const text=s=>new TextEncoder().encode(s);

// ---- 値を、式の中の置き場所へ詰める ----
const COL={mat3:[3,3],mat4:[4,4]},N={float:1,int:1,uint:1,bool:1,vec2:2,vec3:3,vec4:4,ivec2:2,ivec3:3,ivec4:4,mat3:9,mat4:16};
const nums=v=>v==null?[]:typeof v=='number'?[v]:typeof v=='boolean'?[+v]:v.isColor?[v.r,v.g,v.b]:v.elements?v.elements:v.toArray?v.toArray():v.length!==undefined?v:[];
function poke(D,o,type,v){const a=nums(v),I=/^(int|uint|bool|ivec)/.test(type),set=(p,x)=>I?D.setInt32(p,x|0,true):D.setFloat32(p,x||0,true);if(COL[type]){const[c,r]=COL[type];for(let i=0;i<c;i++)for(let j=0;j<r;j++)set(o+i*16+j*4,a[i*r+j])}else for(let i=0;i<N[type];i++)set(o+i*4,a[i])}
function fill(D,P,U,own){for(const k in P.block.at){const q=P.block.at[k],v=own[k]!==undefined?own[k]:U[k]?.value;if(v===undefined||v===null)continue;const S=P.structs[q.type],many=q.n?(typeof v[0]=='number'?Array.from({length:q.n},(_,i)=>v.slice(i*N[q.type],(i+1)*N[q.type])):v):[v];
  for(let i=0;i<Math.min(many.length,q.n||1);i++){const o=q.o+i*(q.s||0);if(S){for(const f in S){const x=many[i]?.[f];if(x!==undefined)poke(D,o+S[f],Array.isArray(x)||x?.toArray||x?.isColor?'vec'+nums(x).length:'float',x)}}else poke(D,o,q.type,many[i])}}}

const FMT=new Map([[Float32Array,'f32'],[Uint8Array,'u8'],[Int8Array,'s8'],[Uint16Array,'u16'],[Int16Array,'s16']]);
/** 光とカメラで毎回変わる値。読む側は、この名前だけを知っていればよい */
const SYS={modelMatrix:'model',modelViewMatrix:'modelView',projectionMatrix:'projection',viewMatrix:'view',normalMatrix:'normal',cameraPosition:'eye',isOrthographic:'ortho',bindMatrixInverse:'bindInverse',bindMatrix:'bind',uRes:'target',fgTarget:'target',uL:'light',uPx:'pixel',uTime:'time',directionalShadowMatrix:'shadow'};

const dataOf=(t,T)=>{const i=t.image,w=i?.width,h=i?.height;if(!w||!h)return null;let d;if(i.data&&i.data.byteLength===w*h*4)d=Uint8Array.from(i.data);else if(!i.data||t.isCanvasTexture){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(i,0,0);d=Uint8Array.from(g.getImageData(0,0,w,h).data)}else return null;
 if(t.flipY){const r=w*4,o=new Uint8Array(d.length);for(let y=0;y<h;y++)o.set(d.subarray((h-1-y)*r,(h-y)*r),y*r);d=o}return{w,h,d,srgb:t.colorSpace===T.SRGBColorSpace?1:0,mip:t.generateMipmaps&&t.minFilter>=T.NearestMipmapNearestFilter&&t.minFilter!==T.LinearFilter?1:0,near:t.magFilter===T.NearestFilter?1:0,wrap:t.wrapS===T.RepeatWrapping?1:0,aniso:t.anisotropy||1}};

/** S3 = createStage() の答え。view = state.js の view(st)、opt = {name, tool:版の名前, settings:残しておく設定, camera, spans:{動き:秒, 0=止まった姿勢}, loops:{動き:0で1回だけ}, moves:false で動きを入れない, gles:false で OpenGL(WebGL2)向けの式を入れない, face:false で口と目の動きを入れない}
 *  camera は cameraOf()、spans と loops は spansOf() が作る
 *  → {bytes, info:{draws, programs, bytes, skipped:[反映されない物]}}。呼んだ後は、もう1度 S3.apply(view) と S3.render() をして画面を戻すこと */
export async function exportFigure(S3,view,opt={}){
 const{THREE:T,R,scene,look,live}=S3,g=R.getContext(),skipped=[],step=opt.step||(()=>{});
 if(view.b||view.w)skipped.push('背景');if(view.sd)skipped.push('SDF の影と環境光');
 S3.apply({...view,b:null,w:null,sd:null});S3.glow?.('',null,0);S3.markLock?.(null);S3.play(null);
 const size=R.getSize(new T.Vector2()),dpr=R.getPixelRatio();look.size(900*.6,900,1); // 線の太さは、画面の高さ900を基準にする
 const cam=new T.OrthographicCamera(-.5,.5,.84,-.84,.1,20);cam.position.set(0,.79,6);cam.updateMatrixWorld();
 for(let i=0;i<4000;i++){S3.render(cam);const w=S3.warm;if(globalThis.__warmSync||!w||w.lite||w.stat.ready&&i>1)break;await new Promise(r=>setTimeout(r,30))}
 if(S3.warm?.lite)throw Error('「軽い塗りだけ」の間は書き出せない');
 scene.updateMatrixWorld(true);const B=bin(),J={format:1,name:opt.name||'figure',tool:opt.tool||'',skipped};
 // ---- 描く物の列。three.js と同じ順 ----
 const all=[];scene.traverseVisible(o=>{if(o.isMesh&&o.material&&o.geometry.attributes.position?.count&&(o.geometry.index?o.geometry.index.count:1))all.push(o)});
 const key=o=>[o.material.transparent?1:0,o.renderOrder,o.material.transparent?0:o.material.id,o.id];all.sort((a,b)=>{const x=key(a),y=key(b);for(let i=0;i<4;i++)if(x[i]!=y[i])return x[i]-y[i];return 0});
 // ---- 骨 ----
 const bones=[],at=new Map(),skins=[],skinOf=new Map();const addBone=b=>{if(at.has(b))return at.get(b);const p=b.parent?.isBone?addBone(b.parent):-1;at.set(b,bones.length);bones.push(b);return at.get(b)};
 for(const o of all)if(o.isSkinnedMesh&&!skinOf.has(o.skeleton)){const s=o.skeleton,inv=new Float32Array(s.bones.length*16);s.boneInverses.forEach((m,i)=>inv.set(m.elements,i*16));skinOf.set(s,skins.length);skins.push({bones:s.bones.map(addBone),inv:B.put(inv)[0]})}
 const rootOf=b=>b.parent&&!b.parent.isBone?b.parent.matrixWorld.toArray():undefined,r6=a=>a.map(v=>+v.toFixed(7));
 J.bones=bones.map(b=>({name:b.name,parent:b.parent?.isBone?at.get(b.parent):-1,t:r6(b.position.toArray()),q:r6(b.quaternion.toArray()),s:r6(b.scale.toArray()),...(rootOf(b)?{root:rootOf(b)}:{})}));J.skins=skins;
 step('形と塗りをまとめています');
 // ---- 式 ----
 const progs=[],pid=new Map(),geoms=[],gid=new Map(),aid=new Map(),texs=[],tid=new Map(),draws=[],outs=new Map(look.lines.outs.map(o=>[o.s,o]));
 const program=m=>{const p=R.properties.get(m).currentProgram;if(pid.has(p))return pid.get(p);const vs=sourceOf(g,p.vertexShader),fs=sourceOf(g,p.fragmentShader);if(!vs||!fs)throw Error('式の元の文を読めない: '+m.name);const q=convert(vs,fs),sys=[];
  for(const k in q.block.at){const e=q.block.at[k];if(k in SYS)sys.push([SYS[k],e.o,N[e.type]]);if(k=='directionalLights'&&q.structs.DirectionalLight)sys.push(['lightView',e.o+q.structs.DirectionalLight.direction,3])}
  const j={vert:B.put(text(q.vert)),frag:B.put(text(q.frag)),size:q.block.size,sys,images:q.samplers.map(s=>s.type=='sampler2DShadow'?'shadow':s.type),inputs:q.inputs.map(i=>[i.name,N[i.type]])};if(opt.gles!==false)j.gles={vert:B.put(text(q.es[0])),frag:B.put(text(q.es[1])),images:q.samplers.map(s=>s.name)};pid.set(p,progs.length);progs.push({j,q});return progs.length-1};
 const attr=a=>{const A=a.isInterleavedBufferAttribute?null:a;if(A&&aid.has(A))return aid.get(A);const c=a.count,k=a.itemSize;let arr=A?.array,f=A&&FMT.get(arr.constructor),n=a.normalized;if(!f||(f!='f32'&&!n)||(f!='f32'&&k%2)||c*k!==arr.length){const o=new Float32Array(c*k);for(let i=0;i<c;i++)for(let j=0;j<k;j++)o[i*k+j]=a.getComponent(i,j);arr=o;f='f32'}const r=[B.put(arr)[0],f,k];if(A)aid.set(A,r);return r};
 const geom=ge=>{if(gid.has(ge))return gid.get(ge);const a={};for(const k in ge.attributes)a[k]=attr(ge.attributes[k]);let I=ge.index?ge.index.array:Uint32Array.from({length:ge.attributes.position.count},(_,i)=>i);if(!(I instanceof Uint32Array)&&!(I instanceof Uint16Array))I=Uint32Array.from(I);const r={verts:ge.attributes.position.count,attrs:a,index:[B.put(I)[0],I instanceof Uint16Array?2:4,I.length]};gid.set(ge,geoms.length);geoms.push(r);return geoms.length-1};
 const tex=t=>{if(!t||t.isRenderTargetTexture)return-1;/* 背景を出した後に残る、計算の途中の画。背景なしでは使わない */if(tid.has(t))return tid.get(t);const d=dataOf(t,T);let i=-1;if(d){i=texs.length;texs.push({w:d.w,h:d.h,srgb:d.srgb,mip:d.mip,near:d.near,wrap:d.wrap,aniso:d.aniso,at:B.put(d.d)[0]})}else skipped.push('画像 '+(t.name||''));tid.set(t,i);return i};
 const pack=(o,p)=>{const D=new DataView(new ArrayBuffer(p.q.block.size));fill(D,p.q,R.properties.get(o.material).uniforms,{bindMatrix:o.bindMatrix,bindMatrixInverse:o.bindMatrixInverse,receiveShadow:o.receiveShadow,modelMatrix:o.matrixWorld});return D.buffer};
 const MAP={[T.FrontSide]:T.BackSide,[T.BackSide]:T.FrontSide,[T.DoubleSide]:T.DoubleSide},CULL={[T.FrontSide]:'back',[T.BackSide]:'front',[T.DoubleSide]:'none'};
 const held=[];for(const o of all){const m=o.material,p=program(m),P=progs[p],k=draws.length,u=R.properties.get(m).uniforms,line=outs.get(o),custom=o.customDepthMaterial,dr=o.geometry.drawRange;
  const d={name:o.name||m.name||'',program:p,geom:geom(o.geometry),skin:o.isSkinnedMesh?skinOf.get(o.skeleton):-1,model:r6(o.matrixWorld.toArray()),bind:o.isSkinnedMesh?r6(o.bindMatrix.toArray()):undefined,images:P.q.samplers.map(s=>s.type=='sampler2DShadow'?-2:tex(u[s.name]?.value)),cull:CULL[m.side],blend:m.transparent?1:0,write:m.depthWrite?1:0,test:m.depthTest?1:0,order:o.renderOrder};
  if(dr.start||isFinite(dr.count)&&dr.count<geoms[d.geom].index[2])d.range=[dr.start,Math.min(dr.count,geoms[d.geom].index[2]-dr.start)];
  if(m.transparent&&m.side===T.DoubleSide&&m.forceSinglePass===false)d.twice=1;
  if(line&&P.q.block.at.uW)d.px=[[P.q.block.at.uW.o,u.uW.value]];
  if(o.castShadow&&!line)d.shadow={cull:CULL[m.shadowSide??MAP[m.side]],...(custom?{dens:+(custom.userData.u?.value??1).toFixed(4)}:{})};
  if(!o.isSkinnedMesh&&m.isMeshBasicMaterial)d.ground=1;
  const b=pack(o,P);d.values=B.put(new Uint8Array(b))[0];draws.push(d);held.push({o,P,b});if(k%8==7)await nap()}
 // ---- 見る角度と光の向きで変わる値は、表にして渡す ----
 step('見る角度と光の表を作っています');await nap();
 const tables=[],same=new Map();const table=async(kind,bone,xs,ys,go,probe)=>{const hit=new Map();for(const q of probe){go(...q);held.forEach((h,i)=>{const a=new Uint32Array(pack(h.o,h.P)),b=new Uint32Array(h.b);for(let k=0;k<a.length;k++)if(a[k]!==b[k]){if(!hit.has(i))hit.set(i,new Set());hit.get(i).add(k)}})}
  const free=new Set(['light','lightView','shadow']);hit.forEach((s,i)=>{for(const[n,o,c]of held[i].P.j.sys)if(free.has(n))for(let k=0;k<(n=='shadow'?16:3);k++)s.delete(o/4+k);if(!s.size)hit.delete(i)});if(!hit.size)return;
  const T2=[...hit].map(([i,s])=>({i,k:[...s].sort((a,b)=>a-b)})),w=T2.reduce((s,t)=>s+t.k.length,0),data=new Float32Array(xs.length*ys.length*w);let p=0;for(const y of ys){for(const x of xs){go(x,y);for(const t of T2){const f=new Float32Array(pack(held[t.i].o,held[t.i].P));for(const k of t.k)data[p++]=f[k]}}await nap()}
  tables.push({kind,bone,x:[xs[0],xs[xs.length-1],xs.length],y:[ys[0],ys[ys.length-1],ys.length],width:w,to:T2.map(t=>[t.i,t.k.map(k=>k*4)]),at:B.put(data)[0]})};
 const line=(a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*i/(n-1));
 if(live?.face){const f=live.face;await table('view',at.get(live.bones[live.r.index.head]),line(-102,102,opt.yawSteps||69),line(-60,60,opt.pitchSteps||13),(x,y)=>f.angle(x,y),[[0,0],[35,0],[-70,20],[150,0],[10,-40]]);f.angle(0,0)}
 const L0=look.LIGHT.clone(),el=Math.asin(Math.max(-1,Math.min(1,L0.y))),G=view.g||{};
 await table('light',-1,line(-180,180,73),[0],x=>{const a=x*Math.PI/180;look.light(new T.Vector3(Math.sin(a)*Math.cos(el),Math.sin(el),Math.cos(a)*Math.cos(el)))},[[0],[50],[-120]]);look.light(L0);
 // ---- 動き。1秒30コマ。繰り返す動きは、1回分を空回しして、揺れが落ち着いてから記録する ----
 const clips=[];if(opt.moves!==false)for(const[ci,id]of S3.clips.entries()){step(`動きを記録しています（${ci+1} / ${S3.clips.length}）`);await nap();const mix=S3.anims0?.find(c=>c.name.split(' ')[0]==id),span=opt.spans?.[id]??mix?.duration??0,loop=opt.loops?.[id]??1,n=span?Math.max(2,Math.round(span*30)+1):1,dt=span?span/(n-1):0;S3.play(id);
  if(loop&&span){const k=Math.ceil(1.5/span);for(let i=0;i<k*(n-1)*2;i++)S3.step(dt/2)}else if(!span&&live)for(let i=0;i<90;i++)S3.step(1/60);
  const q=new Int16Array(n*bones.length*4),t=new Float32Array(n*bones.length*3),s=[1,1];for(let i=0;i<n;i++){if(i){S3.step(dt/2);S3.step(dt/2)}bones.forEach((b,j)=>{const a=b.quaternion.toArray(),o=(j*n+i)*4;let f=1;if(i&&a[0]*q[o-4]+a[1]*q[o-3]+a[2]*q[o-2]+a[3]*q[o-1]<0)f=-1;for(let k=0;k<4;k++)q[o+k]=Math.round(a[k]*f*32767);b.position.toArray(t,(j*n+i)*3)})}
  const rot=[],pos=[],Q=[],P=[];bones.forEach((b,j)=>{const z=J.bones[j],a=q.subarray(j*n*4,(j+1)*n*4),c=t.subarray(j*n*3,(j+1)*n*3);let f=a[0]*z.q[0]+a[1]*z.q[1]+a[2]*z.q[2]+a[3]*z.q[3]<0?-1:1;if(a.some((v,i)=>Math.abs(v/32767*f-z.q[i%4])>6e-5)){rot.push(j);Q.push(...a)}if(c.some((v,i)=>Math.abs(v-z.t[i%3])>2e-5)){pos.push(j);P.push(...c)}});
  clips.push({name:id,title:S3.live?S3.live.titles?.[id]:mix?.name,span:+span.toFixed(5),loop,frames:n,rot,pos,rotAt:B.put(Int16Array.from(Q))[0],posAt:B.put(Float32Array.from(P))[0]});await nap()}
 S3.play(null);look.size(size.x,size.y,dpr);
 const sh=S3.sun?.shadow.camera;J.light={yaw:-(G.az??0),pitch:G.el??36,followCamera:1,target:[0,.8,0],distance:4,box:[-1,1,-1,1,.5,8],size:2048};J.camera=opt.camera||null;J.settings=opt.settings||null;
 if(live?.face&&opt.face!==false){const{faceKeys}=await import('./facekeys.js'),U=live.face.U,own=n=>held.flatMap((h,i)=>h.P.q.block.at[n]&&R.properties.get(h.o.material).uniforms[n]===U[n]?[[i,h.P.q.block.at[n].o]]:[]);step('口と目の動きをまとめています');await nap();Object.assign(J,faceKeys(live.m,U.uAtlas.value,tid.get(U.uAtlas.value)??-1,own,a=>B.put(a)[0]));if(!J.shapes)skipped.push('口の動き')}
 J.images=texs;J.programs=progs.map(p=>p.j);J.geoms=geoms;J.draws=draws;J.tables=tables;J.clips=clips;
 let js=text(JSON.stringify(J));const pad=(4-js.length%4)%4,out=new Uint8Array(16+js.length+pad+B.size),V=new DataView(out.buffer);out.set(text('EFIG'),0);V.setUint32(4,1,true);V.setUint32(8,js.length+pad,true);V.setUint32(12,B.size,true);out.fill(32,16+js.length,16+js.length+pad);out.set(js,16);B.write(out,16+js.length+pad);
 return{bytes:out,info:{draws:draws.length,programs:progs.length,clips:clips.length,tables:tables.map(t=>[t.kind,t.width]),images:texs.length,controls:[...(J.controls||[]).map(c=>c.name),...(J.shapes||[]).flatMap(q=>q.keys.map(k=>k.name)).filter((n,i,a)=>a.indexOf(n)==i)],json:js.length,bytes:out.length,skipped}}}

/** 今の見方 → ファイルに入れるカメラ。c=設定の st.c(写真のカメラ。切なら平行の見方)、V=今の見方 {at, span, yaw, pitch} */
export function cameraOf(c,V){if(c?.on)return{perspective:1,at:[c.x,c.y,c.z],yaw:c.yaw,pitch:c.pitch,roll:c.roll,dist:c.dist,focalLength:c.focalLength,sensorX:c.sensorX,sensorY:c.sensorY,gateFit:c.gateFit,shiftX:c.shiftX,shiftY:c.shiftY};return V?{perspective:0,at:[...V.at],yaw:V.yaw,pitch:V.pitch,span:V.span}:null}
/** 数式のモデルの、動きの長さ[秒]と、繰り返すか。MV = formula/formkit/moves.js、m = S3.live.m */
export function spansOf(MV,m){const spans={},loops={},T={stand:Math.PI*2/1.6,look:4.5,wave:Math.PI*2/7,...MV.ONCE};for(const k in MV.movesOf(m)){const q=m.moves?.find(q=>q.id==k);spans[k]=q?q.times[q.times.length-1]:k=='walk'?120/(MV.WALKS[m.pose.walk].pace*m.pose.walkPace):T[k]||0;loops[k]=k in MV.ONCE?0:1}return{spans,loops}}
