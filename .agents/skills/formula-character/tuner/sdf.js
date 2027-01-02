// 画面に出さない SDF(物までの距離の箱)を、数式の形から部位ごとに焼く係。画面にも three.js にも触らない。
// 芯 = 体の式そのもの(胴の断面、腕と脚の太さの表)が返す距離。皮 = 服、髪、手、靴の式が作った面の点からの距離。2つの小さい方を、骨に付けた小さな箱に書く。
import {panelWeights} from '../scripts/formkit/skirt.js';
/** 値: ao=AO sh=影(0=切 1=今の影に足す 2=今の影の代わり) ak=AOの濃さ ar=届く距離[cm] sk=影の濃さ sf=影のやわらかさ q=細かさ lr=計算する解像度(短い辺の画素。0=全画素)
 *  pk=使う物を1つずつ選んだか(0 なら、大元を入れた時に全部 入。sduse.js)
 *  lf=レンズの採光(カメラの「ぼけ」が入の時だけ。lenscone.js)
 *  光の試作: env=環境光と照り返し(ek=環境光 bk=照り返し) tr=透け(tk=強さ tw=透ける厚み[cm]) */
export const SD0={ao:0,sh:0,ak:1,ar:8,sk:1,sf:.45,q:1,lr:480,env:0,ek:.7,bk:.9,tr:0,tk:.8,tw:1.2,pk:0,lf:0};
/** まとめて入れた時の、初めの強さ。光るほど強く見えるので控えめ(st.sd が無い時だけ使う。前の保存と文字列の値は変えない) */
export const SOFT={ek:.45,bk:.2,tk:.12};
/** 今の値。まだ何も変えていなければ、初めの強さ */
export const sdNow=sd=>sd?{...SD0,...sd}:{...SD0,...SOFT};
/** 初めの強さのままか(持たなくてよい) */
export const sdSame=s=>!s||Object.keys(SD0).every(k=>s[k]===(SOFT[k]??SD0[k]));
export const SD_P={ao:[['ak','AO の濃さ',0,1.5,.01],['ar','AO の届く距離（cm）',2,12,.5]],sh:[['sk','影の濃さ',0,1,.01],['sf','影のやわらかさ',0,1,.01]],
 env:[['ek','環境光の強さ',0,1.5,.01],['bk','照り返しの強さ',0,1.5,.01]],tr:[['tk','透けの強さ',0,2,.01],['tw','透ける厚み（cm）',.3,5,.1]]};
export const isSd=s=>!!s&&!!(s.ao||s.sh||s.env||s.tr||s.lf);
const LIM=Object.fromEntries(Object.values(SD_P).flat().map(r=>[r[0],r]));
export function sdClean(x){const o={...SD0};for(const k in o){const v=x?.[k];if(typeof v!='number'||!isFinite(v))continue;const r=LIM[k];o[k]=k=='lr'?[0,240,360,480,720].reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a):r?Math.min(r[3],Math.max(r[2],v)):/^(ao|env|tr|pk|lf)$/.test(k)?(v?1:0):Math.min(2,Math.max(0,Math.round(v)))}if(o.ao||o.sh||o.env||o.tr)o.pk=1;return o}
/** 初期と同じなら、値ごと持たない(前の保存と同じ形のまま) */
export const sdPlain=s=>!s||Object.keys(SD0).every(k=>s[k]===SD0[k]);
/** 開いた値、選んだ値、貼った値から、写しを返す。前の版で入れてあった物は「1つずつ選んだ物」として残し、大元を入れた時に同じ選びで出す。SDF は、大元のスイッチを人が押した時だけ入る */
export const sdSleep=st=>{if(!st?.sd)return st;const{sd,...o}=st,q={...sdClean(sd)};return sdPlain(q)?o:{...o,sd:q}};
export const sdText=s=>Object.keys(SD0).filter(k=>s[k]!==SD0[k]).map(k=>k+'='+Math.round(s[k]*1000)/1000).join(',');
export const sdFrom=t=>Object.fromEntries(t.split(',').map(e=>e.split('=')).filter(([k])=>k in SD0).map(([k,v])=>[k,parseFloat(v)]));
/** 1つの箱の目の数と、値の範囲[m] */
export const BOX=[24,32,24],LO=-.04,HI=.12;
const PAD=.03,THICK=.005;
/** 骨 → まとめる先の骨。指(親指のほか)は1つの板、つま先は足、前腕のひねりは前腕に入れる */
const home=n=>n.replace(/ForearmTwist$/,'LowerArm').replace(/Toes$/,'Foot').replace(/^(left|right)Shoulder$/,'chest').replace(/Thumb(Metacarpal|Proximal|Distal)$/,'Hand').replace(/(Index|Middle|Ring|Little)(Proximal|Intermediate|Distal)$/,'MiddleProximal');
/** 影とAOに入れない部品: 線、縫い目、眼鏡、ボタンなど、箱の目より小さい物 */
const tiny=p=>p.opt.seam||p.opt.clear||p.opt.thin||/^(glasses|lens|line)/.test(p.slot)||/button|brooch|stars|clasp|line$/i.test(p.name);
/** 平均の箱を作る組: 大きく違う向きに曲がる所だけ(胴と二の腕、腰と太もも)。ほかは、多く付いた方の骨の箱に入れる */
const mates=(a,b)=>{const k=[a,b].sort().join();return/^(chest|spine),(left|right)UpperArm$/.test(k)||/^hips,(left|right)UpperLeg$/.test(k)};
const at=(m,x,y,z)=>[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
const clamp=(v,a,b)=>v<a?a:v>b?b:v,len=Math.hypot;
/** 体の式から、骨ごとの芯の距離。f(静止姿勢の点) → [m]。無い骨は null。span=芯が占める所(箱の大きさを決めるための点) */
function cores(r){const B=r.body,J=B.J,h=B.h,out={},seg=(a,b,rad,up)=>p=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=d[0]**2+d[1]**2+d[2]**2,k=clamp(((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1]+(p[2]-a[2])*d[2])/L,0,1),q=[p[0]-a[0]-d[0]*k,p[1]-a[1]-d[1]*k,p[2]-a[2]-d[2]*k];cores.k=k;cores.a=up?Math.atan2(q[0],q[2]):Math.atan2(q[2],q[1]);return len(...q)-rad(k,q)};
 const la=len(...J.lowerArm.map((v,i)=>v-J.upperArm[i])),lb=len(...J.hand.map((v,i)=>v-J.lowerArm[i])),ta=la/(la+lb),ll=J.upperLeg[1]-J.foot[1],tl=(J.upperLeg[1]-J.lowerLeg[1])/ll,ball=(c,r)=>[-1,1].flatMap(s=>[0,1,2].map(i=>c.map((v,k)=>v+(k==i?s*r:0))));
 for(const[s,m]of[['left',1],['right',-1]]){const M=p=>[p[0]*m,p[1],p[2]],arm=(a,b,t0,t1)=>{const A=M(a),C=M(b),R=k=>B.armTab(t0+(t1-t0)*k);return{f:seg(A,C,R),span:[...ball(A,R(0)),...ball(C,R(1))]}},leg=(a,b,t0,t1)=>{const A=M(a),C=M(b),R=(k,q)=>B.legR(Math.atan2(q[0]*m,q[2]),t0+(t1-t0)*k);return{f:seg(A,C,R,1),span:[...ball(A,R(0,[1,0,0])),...ball(C,R(1,[1,0,0]))]}};
  out[s+'UpperArm']=arm(J.upperArm,J.lowerArm,0,ta);out[s+'LowerArm']=arm(J.lowerArm,J.hand,ta,1);out[s+'UpperLeg']=leg(J.upperLeg,J.lowerLeg,0,tl);out[s+'LowerLeg']=leg(J.lowerLeg,J.foot,tl,1);
  const fr=.019*h;out[s+'Foot']={f:seg(M(J.foot),M(J.toes),()=>fr*.8,0),span:[...ball(M(J.foot),fr),...ball(M(J.toes),fr)]}}
 const slab=(y0,y1)=>{const c=(y0+y1)/2,w=(y1-y0)/2,R=Math.max(...[0,.5,1].map(k=>B.trunkR(Math.PI/2,y0+(y1-y0)*k))),on=p=>{cores.k=clamp((p[1]-y0)/(y1-y0),0,1);cores.a=Math.atan2(p[0],p[2]-B.centreZ(p[1]))};return{f:p=>{on(p);return Math.max(B.trunk(p),Math.abs(p[1]-c)-w)},raw:p=>{on(p);return B.trunk(p)},span:[[-R,y0,0],[R,y1,0],[0,c,B.trunkR(0,c)],[0,c,-B.trunkR(Math.PI,c)]]}},e=.02*h;
 out.hips=slab(B.y.crotch-.01*h,J.spine[1]+e);out.spine=slab(J.spine[1]-e,J.chest[1]+e);out.chest=slab(J.chest[1]-e,B.y.pit+e);out.neck=slab(B.y.pit-e,B.y.chin+e);
 // 頭: 顔の面の点を、中心からの向きごとの距離の表にする(星形)
 const H=r.head,c=H.world([0,.02,-.03]),n=32,k=16,T=new Float32Array(n*k).fill(9),bin=d=>{const l=len(...d)||1e-9;return[Math.floor((Math.atan2(d[0],d[2])/(2*Math.PI)+1)*n)%n,Math.min(k-1,Math.floor(Math.acos(clamp(d[1]/l,-1,1))/Math.PI*k)),l]},P=r.pieces.find(p=>p.name=='head').pos;for(let i=0;i<P.length;i+=3){if(P[i+1]<B.y.chin)continue;const[a,b,l]=bin([P[i]-c[0],P[i+1]-c[1],P[i+2]-c[2]]);if(l<T[b*n+a])T[b*n+a]=l}
 const low=[...T].filter(v=>v<9).sort((a,b)=>a-b)[0]||.05;for(let i=0;i<T.length;i++)if(T[i]>8)T[i]=low;const hr=Math.max(...T);out.head={f:p=>{const d=[p[0]-c[0],p[1]-c[1],p[2]-c[2]],[a,b,l]=bin(d);cores.k=0;return(l-T[b*n+a]*.94)*.8},still:1,span:ball(c,hr)};
 return out}
/** スカート: 座ると骨の間が大きく開くので、箱にせず、24の向き × 4段の粗い布のまま渡す(毎コマ、見える布と同じ重みで曲げて書き込む)。置き場所と重みは、スカートの式 panelWeights から */
function cloth(r){const K=r.skirt;if(!K)return null;const B=r.body,n=24,V=[0,.33,.66,1],P=[],J=[],W=[],T=[],q=K.panels.map(p=>p.at.map(a=>Math.hypot(a[0],a[2]-B.centreZ(a[1])))),y0=K.rows[0]+.02*B.h,y1=K.rows[2];
 for(const v of V)for(let i=0;i<n;i++){const f=i/n*8,a=Math.floor(f),t=f-a,y=y0+(y1-y0)*v,u=clamp((y-K.rows[0])/(K.rows[2]-K.rows[0]),0,1)*2,j=Math.min(1,Math.floor(u)),R=k=>q[k%8][j]+(q[k%8][j+1]-q[k%8][j])*(u-j),rad=R(a)*(1-t)+R(a+1)*t,p=[Math.sin(f/8*2*Math.PI)*rad,y,B.centreZ(y)+Math.cos(f/8*2*Math.PI)*rad],w=panelWeights(B,K.rows,p,B.trunkW(p)).sort((x,y)=>y[1]-x[1]).slice(0,4),s=w.reduce((a,b)=>a+b[1],0);P.push(...p);for(let k=0;k<4;k++){J.push(w[k]?r.index[w[k][0]]:0);W.push(w[k]?w[k][1]/s:0)}}
 for(let j=0;j<V.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;T.push(a,b,a+n,b,b+n,a+n)}return{P,J,W,T,piece:Math.max(0,...[[p=>p.slot=='skirt'],[p=>p.name=='bottom'],[p=>p.name=='top']].map(([f])=>r.pieces.findIndex(p=>f(p)&&!tiny(p))).filter(i=>i>=0).slice(0,1))}}
/** 服の厚み: 芯を、服の面のすぐ内側までふくらませる(薄い皮だけだと、粗い目で穴があく)。芯に沿った12の輪 × まわりの10の向きごとに、一番外の服に近い距離を使う。腕と脚は、胴の服まで拾わないよう 3.4 cm まで */
function swell(g,R){const c=g.core;if(c.still)return()=>0;const n=12,m=10,lim=c.raw?.06:.034,bin=Array.from({length:n*m},()=>[]),f=c.raw||c.f,st=Math.max(1,Math.floor(g.T.length/16000)),turn=()=>(cores.a/(2*Math.PI)+1)*m%m;for(let i=0;i<g.T.length;i+=st){const d=f(at(R,g.P[i*3],g.P[i*3+1],g.P[i*3+2]));if(d<lim)bin[Math.min(n-1,Math.floor(cores.k*n))*m+Math.floor(turn())].push(d)}
 const e=bin.map(b=>b.length>5?Math.max(0,b.sort((x,y)=>x-y)[Math.floor(b.length*.88)]-.004):0),q=(i,j)=>e[i*m+(j+m)%m];return()=>{const x=clamp(cores.k*n-.5,0,n-1),i=Math.min(n-2,Math.floor(x)),u=x-i,y=turn()-.5,j=Math.floor(y),v=y-j;return(q(i,j)*(1-v)+q(i,j+1)*v)*(1-u)+(q(i+1,j)*(1-v)+q(i+1,j+1)*v)*u}}
/** 数式の形 r から、骨ごとの箱を焼く。inv=骨の静止姿勢の逆行列(16個ずつ、Skeleton.boneInverses)、rest=その逆。1つの箱ごとに yield するので、合間に画面を動かせる。
 *  2本の骨に半分ずつ付いた所(ひじ、わき、スカートの骨の間)は、2本の動きの平均で動く箱にする(two=もう1本)。見える面の曲げ方と同じなので、曲げても面からずれない
 *  返り値 {film:スカートの粗い布, parts:[{bone:番号, two, name, min, size}], data:Uint8Array(箱を縦に並べた物), pts, ms} */
export function*bake(r,inv,rest){const t0=performance.now(),G=new Map(),idx=r.index,grp=r.bones.map(b=>{const n=home(b[0]);return n in idx?n:b[0]}),I0=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],get=(n,o='')=>{const k=o?n+'+'+o:n;let g=G.get(k);if(!g)G.set(k,g={name:k,bone:idx[n],two:o?idx[o]:-1,P:[],T:[],C:[]});return g},C=cores(r),film=cloth(r);let pts=0;
 for(const[pi,p]of r.pieces.entries()){if(tiny(p))continue;const{pos:V,idx:I,joints:J,weights:W}=p,th=p.slot=='hair'?.006:THICK,w=new Map();
  for(let i=0;i<I.length;i+=3){w.clear();for(let j=0;j<3;j++)for(let k=0;k<4;k++){const q=I[i+j]*4+k,a=W[q];if(a>0){const n=grp[J[q]];w.set(n,(w.get(n)||0)+a/3)}}
   const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,A=[V[a],V[a+1],V[a+2]],U=[V[b]-A[0],V[b+1]-A[1],V[b+2]-A[2]],X=[V[c]-A[0],V[c+1]-A[1],V[c+2]-A[2]],n=Math.min(24,Math.max(1,Math.ceil(Math.max(len(...U),len(...X),len(U[0]-X[0],U[1]-X[1],U[2]-X[2]))/.0075)));
   const L=[...w].sort((x,y)=>y[1]-x[1]),[g,s]=L[0],[g2,s2]=L[1]||['',0];if(film&&/^skirt/.test(g))continue;const pair=s2>.28&&s2/s>.45&&mates(g,g2);{const q=pair?get(...[g,g2].sort((x,y)=>idx[x]-idx[y])):get(g),m=pair?I0:inv[q.bone];for(let u=0;u<n;u++)for(let v=0;v<n-u;v++){const x=(u+1/3)/n,y=(v+1/3)/n,l=at(m,A[0]+U[0]*x+X[0]*y,A[1]+U[1]*x+X[1]*y,A[2]+U[2]*x+X[2]*y);q.P.push(l[0],l[1],l[2]);q.T.push(th);q.C.push(pi)}}}yield 0}
 for(const n in C)if(n in idx)get(n).core=C[n];
 const L=[...G.values()].filter(g=>g.core||g.P.length>(g.two<0?60:900)),[X,Y,Z]=BOX,N=X*Y*Z,M=N/8,data=new Uint8Array(N*L.length),near1=new Uint8Array(M*L.length),parts=[];yield 0;
 for(const[gi,g]of L.entries()){const m=g.two<0?inv[g.bone]:I0,R=g.two<0?rest[g.bone]:I0,lo=[9,9,9],hi=[-9,-9,-9],see=(x,y,z)=>{for(const[k,v]of[x,y,z].entries()){if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v}};for(let i=0;i<g.P.length;i+=3)see(g.P[i],g.P[i+1],g.P[i+2]);for(const q of g.core?.span||[])see(...at(m,...q));
  const fat=g.core&&swell(g,R);
  const min=lo.map(v=>v-PAD),size=hi.map((v,k)=>v+PAD-min[k]),vx=size[0]/X,vy=size[1]/Y,vz=size[2]/Z,D=new Float32Array(N).fill(1e9),I=new Int32Array(N).fill(-1),P=g.P,T=g.T;pts+=P.length/3;
  const put=(c,x,y,z,i)=>{const a=min[0]+(x+.5)*vx-P[i*3],b=min[1]+(y+.5)*vy-P[i*3+1],e=min[2]+(z+.5)*vz-P[i*3+2],d=Math.sqrt(a*a+b*b+e*e)-T[i];if(d<D[c]){D[c]=d;I[c]=i}};
  for(let i=0;i<T.length;i++){const x=Math.floor((P[i*3]-min[0])/vx),y=Math.floor((P[i*3+1]-min[1])/vy),z=Math.floor((P[i*3+2]-min[2])/vz);put((z*Y+y)*X+x,x,y,z,i)}
  // 近くの点の番号を、行きと帰りで隣へ渡す
  const near=[];for(let dz=-1;dz<=0;dz++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(dz<0||dy<0||dy==0&&dx<0)near.push([dx,dy,dz]);
  for(const s of[1,-1,1,-1])for(let q=0;q<N;q++){const c=s>0?q:N-1-q,x=c%X,y=Math.floor(c/X)%Y,z=Math.floor(c/(X*Y));for(const[dx,dy,dz]of near){const a=x+dx*s,b=y+dy*s,e=z+dz*s;if(a<0||b<0||e<0||a>=X||b>=Y||e>=Z)continue;const i=I[(e*Y+b)*X+a];if(i>=0&&i!=I[c])put(c,x,y,z,i)}}
  for(let c=0,z=0;z<Z;z++)for(let y=0;y<Y;y++)for(let x=0;x<X;x++,c++){let d=D[c];if(g.core){const q=g.core.f(at(R,min[0]+(x+.5)*vx,min[1]+(y+.5)*vy,min[2]+(z+.5)*vz));const e=q-fat();if(e<d)d=e}data[gi*N+c]=Math.round(clamp((d-LO)/(HI-LO),0,1)*255)}
  // 一番近い面が、どの部品か(色の照り返しに使う。縦横奥とも半分の細かさ)
  for(let z=0,c=0;z<Z/2;z++)for(let y=0;y<Y/2;y++)for(let x=0;x<X/2;x++,c++){const i=I[((z*2+1)*Y+y*2+1)*X+x*2+1];near1[gi*M+c]=i<0?0:g.C[i]}
  parts.push({bone:g.bone,two:g.two,name:g.name,min,size});yield gi+1}
 return{parts,data,near:near1,film,pts,ms:performance.now()-t0}}
