// 数式ワイヤーの係。数式が部品を作るときの「断面の輪」「長さの線」「芯の道筋」「点」を控えて、線の集まりにする。
// formula/ は書き換えず、部品を作る関数(grid と finish)が呼ばれた時の数だけを横で控える。画面と three.js には触らない。
import {Piece} from '../scripts/formkit/mesh.js';
import {SIZE,eyeOf,mouthOf,eyeGeo,mouthGeo,browPts,irisAt} from '../scripts/formkit/face2d.js';
import {faceOf} from '../scripts/formkit/build.js';
import {FACE} from '../scripts/formkit/head.js';
const grid=Piece.prototype.grid,finish=Piece.prototype.finish;
Piece.prototype.grid=function(rows,cols,at,o={}){const b=grid.call(this,rows,cols,at,o);(this.G??=[]).push([b,rows,o.closed?cols+1:cols,!!o.closed]);return b};
// 隠れる所を間引いたとき、頂点の番号が詰まるので、前の番号→今の番号を控える
const drop=Piece.prototype.drop;
Piece.prototype.drop=function(hidden){const h=Array.from({length:this.count},(_,i)=>hidden(i)),to=new Map(),I=this.I;for(let k=0;k<I.length;k+=3)if(!(h[I[k]]&&h[I[k+1]]&&h[I[k+2]]))for(const i of[I[k],I[k+1],I[k+2]])if(!to.has(i))to.set(i,to.size);const old=this.V;this.V=old?new Map([...old].filter(([,v])=>to.has(v)).map(([k,v])=>[k,to.get(v)])):to;return drop.call(this,hidden)};
Piece.prototype.finish=function(...a){const r=finish.apply(this,a);r.G=this.G||[];r.V=this.V;return r};
/** 線の種類 */
export const RING=0,LONG=1,CORE=2,DOT=3,DRAW=4;
/** 間引いて、端を必ず残す */
const some=(n,max)=>{const k=Math.max(1,Math.ceil((n-1)/max)),o=[];for(let i=0;i<n-1;i+=k)o.push(i);if(o.at(-1)>n-1-k*.6&&o.length>1)o.pop();o.push(n-1);return o};
const MARK=[[-1,-1],[1,-1],[1,1],[-1,1]];
/** 部品 pieces(Builder の返り値) → {名前ごとに {pos,bone,weight,kind,no,off,idx}}。no(name)=部位の番号 */
export function lines(build,model,no){const out={},of=n=>out[/^(glasses|glassmetal|lens)$/i.test(n)?n:'']??={pos:[],bone:[],weight:[],kind:[],no:[],off:[],idx:[]};
 const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 for(const p of build.pieces){if(/^lens/.test(p.name)&&!p.G?.length)continue;const L=of(/^lens/.test(p.name)?'lens':p.name),N=no(p.opt.seam?p.opt.of:p.name),hair=!!p.opt.hair,V=p.V,id=V?k=>V.get(k):k=>k,at=k=>[p.pos[k*3],p.pos[k*3+1],p.pos[k*3+2]],
   put=(q,k,kind,off=[0,0])=>{L.pos.push(...q);for(let i=0;i<4;i++){L.bone.push(p.joints[k*4+i]);L.weight.push(p.weights[k*4+i])}L.kind.push(kind);L.no.push(N);L.off.push(...off);return L.kind.length-1},
   run=(ks,kind)=>{let a=-1;for(const k of ks){if(k===undefined){a=-1;continue}const b=put(at(k),k,kind);if(a>=0)L.idx.push(a,b);a=b}};
  if(p.opt.seam){const I=p.idx,to=[];for(let k=0;k<I.length;k+=6)to.push(I[k]);let a=-9,c=-1;for(const i of to){if(a+2!=i)c=put(at(i),i,LONG);const d=put(at(i+2),i+2,LONG);L.idx.push(c,d);c=d;a=i}continue} // 縫い目: 帯の片側をたどる
  if(!p.G?.length){edges(p,put,L);continue}
  for(const[b,R,C,closed]of p.G){const row=i=>Array.from({length:C},(_,j)=>id(b+i*C+j)),n=closed?C-1:C,T=[];for(let i=0;i<R;i++){const r=row(i).slice(0,n).filter(k=>k!==undefined);if(!r.length)continue;const s=[0,0,0];for(const k of r)at(k).forEach((v,m)=>s[m]+=v/r.length);T.push([s,r[0]])}if(!T.length)continue;
   const path=T.reduce((s,q,i)=>i?s+len(q[0],T[i-1][0]):0,0),rad=Math.max(...T.map(([q,k])=>len(q,at(k))))||1e-6,size=Math.max(path,rad*2),small=size<.03;
   for(const i of some(R,hair?4:small?2:13))run(row(i),RING);
   if(!hair&&!small)for(let j=0;j<n;j+=Math.max(1,Math.round(n/8)))run(Array.from({length:R},(_,i)=>id(b+i*C+j)),LONG);
   if(closed&&R>=5&&path>rad*(hair?.8:2.4)&&!small){let a=-1;const S=new Set(some(T.length,hair?4:7));T.forEach(([q,k],i)=>{const v=put(q,k,CORE);if(a>=0)L.idx.push(a,v);a=v;if(S.has(i)){const m=MARK.map(o=>put(q,k,DOT,o));m.forEach((v,t)=>L.idx.push(v,m[(t+1)%4]))}})}}}
 face(build,model,of(''),no('head'));return out}
/** 目、眉、口の曲線を、顔の面の上に置く */
function face(build,model,L,N){const H=build.head,hp=build.pieces.find(p=>p.name=='head');if(!H||!hp)return;const f=faceOf(model),U=FACE.side/SIZE,j=build.index.head,
  put=([x,y])=>{const u=x*U,v=-y*U,q=H.world([u,v,H.faceZ(u,v)+.006]);L.pos.push(...q);L.bone.push(j,0,0,0);L.weight.push(1,0,0,0);L.kind.push(DRAW);L.no.push(N);L.off.push(0,0);return L.kind.length-1},
  run=(c,loop)=>{const v=c.map(put);for(let i=1;i<v.length;i++)L.idx.push(v[i-1],v[i]);if(loop)L.idx.push(v.at(-1),v[0])};
 for(const s of[1,-1]){const p=eyeOf(f,s),G=eyeGeo(p),X=c=>c.map(([x,y])=>[x*s,y]),[ix,iy]=irisAt(p,G,s);run(X(G.U));run(X(G.D));
  const el=k=>Array.from({length:28},(_,i)=>{const a=i/28*2*Math.PI;return[ix+Math.cos(a)*p.ir*k,iy+Math.sin(a)*G.ry*k]}),top=x=>{let y=1e9;for(let i=1;i<G.U.length;i++){const a=G.U[i-1],b=G.U[i];if((a[0]-x)*(b[0]-x)<=0)y=a[1]+(b[1]-a[1])*((x-a[0])/((b[0]-a[0])||1))}return y},low=x=>{let y=-1e9;for(let i=1;i<G.D.length;i++){const a=G.D[i-1],b=G.D[i];if((a[0]-x)*(b[0]-x)<=0)y=a[1]+(b[1]-a[1])*((x-a[0])/((b[0]-a[0])||1))}return y};
  for(const k of[1,p.ps])run(X(el(k).map(([x,y])=>[x,Math.min(Math.max(y,top(x)),low(x))])),true);const b=browPts(p),q=i=>{const t=i/10,u=1-t,c=[2*b[1][0]-(b[0][0]+b[2][0])/2,2*b[1][1]-(b[0][1]+b[2][1])/2];return[0,1].map(m=>u*u*b[0][m]+2*u*t*c[m]+t*t*b[2][m])};if(p.bt>0)run(X(Array.from({length:11},(_,i)=>q(i))))}
 const m=mouthOf(f),G=mouthGeo(m);run(G.up);if(m.mo>1.5)run(G.lo)}
/** 輪を持たない部品(24種の眼鏡など): 面の折れ目だけを線にする */
function edges(p,put,L){const I=p.idx,P=p.pos,key=new Map(),idOf=i=>{const k=[0,1,2].map(j=>Math.round(P[i*3+j]*2e5)).join();if(!key.has(k))key.set(k,i);return key.get(k)},E=new Map();
 for(let k=0;k<I.length;k+=3){const q=[idOf(I[k]),idOf(I[k+1]),idOf(I[k+2])],[a,b,c]=q.map(i=>[P[i*3],P[i*3+1],P[i*3+2]]),u=b.map((v,i)=>v-a[i]),w=c.map((v,i)=>v-a[i]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n);if(l<1e-12)continue;
  for(let i=0;i<3;i++){const a=q[i],b=q[(i+1)%3],e=Math.min(a,b)+'_'+Math.max(a,b),f=E.get(e);f?f.n.push(n.map(v=>v/l)):E.set(e,{a,b,n:[n.map(v=>v/l)]})}}
 const at=new Map(),v=i=>{if(!at.has(i))at.set(i,put([P[i*3],P[i*3+1],P[i*3+2]],i,RING));return at.get(i)};
 for(const{a,b,n}of E.values())if(n.length!=2||n[0].reduce((s,x,i)=>s+x*n[1][i],0)<.8)L.idx.push(v(a),v(b))}
