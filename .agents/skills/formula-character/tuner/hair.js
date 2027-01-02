// 髪だけの質感: つまみの表、毛の流れの座標、毛とつやを描く式。画面には触らない。
// 座標 _hair = (横[m], 根元からの長さ[m], 根元0→毛先1, 房の番号)。作り込んだ版は .glb に入っている(page-tools/hairflow.py)。数式版は hairAttr() が部品の値から作る。
import {STYLES} from './styles.js';
/** [項目, 名前, 最小, 最大, 刻み, 最初の値, 効く塗り(r=リアル c=セル t=トゥーン), 組, 両端の名前] */
export const HAIR_P=[
 ['size','毛の太さ mm',.15,3,.05,.45,'rct','細かさ'],
 ['lc','毛の筋の濃さ',0,1,.01,0,'c','細かさ'],
 ['lt','毛の筋の濃さ',0,1,.01,0,'t','細かさ'],
 ['dens','毛の本数',0,1,.01,.5,'rct','細かさ'],
 ['lock','束の大きさ mm',2,30,.5,6.5,'rct','細かさ'],
 ['lkd','束の陰影',0,3,.01,1,'rct','細かさ'],
 ['thv','太さのばらつき',0,1,.01,0,'rct','細かさ'],
 ['vary','明るさのばらつき',0,1.5,.01,.6,'rc','細かさ'],
 ['wav','うねり',0,1,.01,0,'rct','細かさ'],
 ['depth','毛の凹凸',0,2,.02,.8,'r','細かさ'],
 ['gloss','つやの強さ',0,1.5,.01,.8,'r','つや'],
 ['rg','天使の輪の強さ',0,1.5,.01,0,'c','つや'],
 ['rt','天使の輪の強さ',0,1.5,.01,0,'t','つや'],
 ['gw','つやの幅',.3,3,.01,1,'rct','つや'],
 ['gp','つやの位置',-1,1,.01,0,'rct','つや',['毛先側','根元側']],
 ['g2','2段目のつや',0,2,.01,1,'r','つや'],
 ['rg2','2段目の輪',0,1,.01,0,'ct','つや'],
 ['jag','つやの毛ごとのずれ',0,3,.01,1,'rct','つや'],
 ['rough','ざらつき',.05,1,.01,.35,'r','つや'],
 ['thru','光の透け',0,1.5,.01,0,'r','つや'],
 ['rd','根元の濃さ',-1,1,.01,0,'rct','濃さ'],
 ['td','毛先の濃さ',-1,1,.01,0,'rct','濃さ']];
export const HAIR_D=Object.fromEntries(HAIR_P.map(r=>[r[0],r[5]]));
export const HAIR_MATS=['hair','hairin'],isHair=n=>n=='hair'||n=='hairin';
/** その塗りで効く項目の字(r=リアル c=セル t=漫画調) */
const key=s=>STYLES[s]?.hair||'c';
/** その塗りで効く項目だけを、組ごとに */
export const hairRows=style=>['細かさ','つや','濃さ'].map(g=>[g,HAIR_P.filter(r=>r[7]==g&&r[6].includes(key(style)))]);
/** 筋が出ていない塗りで細かさを動かしたら、見えるように筋も出す → 足す値 */
export const hairWake=(style,k,q)=>{const s={c:'lc',t:'lt'}[key(style)],r=HAIR_P.find(r=>r[0]==k);if(s&&r?.[7]=='細かさ'&&k!=s&&!(q[s]>0))return{[s]:.35};const g={c:'rg',t:'rt'}[key(style)];return g&&['gw','gp','jag','rg2'].includes(k)&&!(q[g]>0)?{[g]:.7}:null};
/** よく使う組み合わせ */
export const HAIR_Q=[['さらさら',{size:.25,lc:.35,lt:.4,dens:.7,lock:5,lkd:.7,thv:.1,wav:0,gloss:.9,rg:.7,rt:.7,gw:.8,jag:1.2,rough:.3}],['太い束',{size:1.1,lc:.6,lt:.7,dens:.45,lock:14,lkd:2,thv:.6,wav:.1,gloss:.75,rg:.6,rt:.6,gw:1.2,jag:1.6,rough:.4}],['つやつや',{size:.35,lc:.25,lt:.3,dens:.6,lock:8,gloss:1.4,g2:1.6,rg:1.25,rt:1,rg2:.6,gw:1.3,jag:.7,rough:.2}],['つや消し',{size:.6,lc:.5,lt:.5,dens:.6,lock:6,gloss:.15,g2:.3,rg:0,rt:0,rough:.8,jag:1.5}]];
/** 全体の髪の値を、ある項目だけに直す */
export const hairClean=x=>{const o={};for(const[k,,a,b]of HAIR_P)if(Number.isFinite(x?.[k]))o[k]=Math.min(b,Math.max(a,x[k]));return o};
/** 数式の髪の部品 → _hair。uv=[横,縦](m)、aux=[濃淡,…,房の乱数,…] */
export function hairAttr(uv,aux,index,n){const o=new Float32Array(n*4),par=Int32Array.from({length:n},(_,i)=>i),f=i=>{while(par[i]!=i)i=par[i]=par[par[i]];return i};for(let i=0;i<index.length;i+=3){const a=f(index[i]);par[f(index[i+1])]=a;par[f(index[i+2])]=f(index[i])}
 const len=new Float32Array(n);for(let i=0;i<n;i++){const r=f(i);if(uv[i*2+1]>len[r])len[r]=uv[i*2+1]}for(let i=0;i<n;i++){o[i*4]=uv[i*2]+aux[i*4+2]*.37;o[i*4+1]=uv[i*2+1];o[i*4+2]=uv[i*2+1]/(len[f(i)]||1);o[i*4+3]=aux[i*4+2]}return o}
/** 毛の向きを、面ごとではなく頂点ごとになめらかにする → _hdir = (向き3つ, 座標の確かさ)。確かさ: 横と縦の座標が折れたり縮んだりしている所は 0 に近い(筋を引かない) */
export function hairDir(P,H,index,n){const o=new Float32Array(n*4),key=new Map(),id=new Int32Array(n);for(let i=0;i<n;i++){const k=`${Math.round(P[i*3]*2e4)},${Math.round(P[i*3+1]*2e4)},${Math.round(P[i*3+2]*2e4)},${Math.round(H[i*4+3]*997)}`;let v=key.get(k);if(v===undefined)key.set(k,v=key.size);id[i]=v}
 const m=key.size,A=new Float32Array(m*5);for(let t=0;t<index.length;t+=3){const a=index[t],b=index[t+1],c=index[t+2],ux=P[b*3]-P[a*3],uy=P[b*3+1]-P[a*3+1],uz=P[b*3+2]-P[a*3+2],vx=P[c*3]-P[a*3],vy=P[c*3+1]-P[a*3+1],vz=P[c*3+2]-P[a*3+2],uu=ux*ux+uy*uy+uz*uz,uv=ux*vx+uy*vy+uz*vz,vv=vx*vx+vy*vy+vz*vz,D=uu*vv-uv*uv;if(D<1e-20)continue;
  const g=k=>{const p=H[b*4+k]-H[a*4+k],q=H[c*4+k]-H[a*4+k],s=(p*vv-q*uv)/D,r=(q*uu-p*uv)/D;return[ux*s+vx*r,uy*s+vy*r,uz*s+vz*r]},y=g(1),x=g(0),ly=Math.hypot(...y),lx=Math.hypot(...x),w=Math.sqrt(D);if(ly<1e-6)continue;
  const cs=lx>1e-6?Math.abs(x[0]*y[0]+x[1]*y[1]+x[2]*y[2])/(lx*ly):1,ok=Math.max(0,Math.min(1,(lx-.35)/.25))*Math.max(0,Math.min(1,(.75-cs)/.3))*Math.max(0,Math.min(1,(2.6-lx)/.8));
  for(const i of[a,b,c]){const q=id[i]*5;A[q]+=y[0]/ly*w;A[q+1]+=y[1]/ly*w;A[q+2]+=y[2]/ly*w;A[q+3]+=ok*w;A[q+4]+=w}}
 for(let i=0;i<n;i++){const q=id[i]*5,l=Math.hypot(A[q],A[q+1],A[q+2]);if(l>1e-9){o[i*4]=A[q]/l;o[i*4+1]=A[q+1]/l;o[i*4+2]=A[q+2]/l;o[i*4+3]=A[q+3]/A[q+4]*Math.min(1,l/A[q+4]*1.6-.4>0?l/A[q+4]*1.6-.4:0)}else o[i*4+1]=-1}return o}
/** 材質の値にする。p=質感の値 */
export function hairSet(u,p,inner){const v=k=>inner&&/^r[gt]/.test(k)?0:p[k]??HAIR_D[k];u.uHr1.value.set(v('dens'),v('lock')*.001,v('lkd'),v('thv'));u.uHr2.value.set(v('wav'),v('gw'),v('gp'),v('g2'));u.uHr3.value.set(v('jag'),v('thru'),v('rd'),v('td'));u.uHr4.value.set(v('lc'),v('lt'),v('rg'),v('rt'));u.uHr5.value=v('rg2')}
export const HAIR_VP=`
#ifdef HAIR
attribute vec4 _hair,_hdir;varying vec4 vHair,vHd; // _hdir = 毛の向き(なめらか), 座標の確かさ
#endif
`,HAIR_VM=`
#ifdef HAIR
 vHair=_hair;vHd=_hdir;
#endif
`;
export const HAIR_FS=`
#ifdef HAIR
varying vec4 vHair,vHd;uniform vec4 uHr1,uHr2,uHr3,uHr4;uniform float uHr5;uniform vec2 uLk;uniform vec3 uHrC; // 1=本数,束,束の陰影,太さのばらつき 2=うねり,幅,位置,2段目 3=ずれ,透け,根元,毛先 4=筋(セル,ペン),輪(セル,ペン)
vec2 hWave(vec2 q){return uHr2.x<.001?q:vec2(q.x+uHr2.x*((vnoise(vec2(q.y*30.,vHair.w*37.))-.5)*.006+(vnoise(vec2(q.x*55.,q.y*36.))-.5)*.011),q.y);}
float hLock(vec2 q){return vnoise(vec2(q.x/uHr1.y+9.,q.y*6.7+vHair.w*5.));}
float hOne(float x,float y){return vnoise(vec2(x,y*26.))*.6+vnoise(vec2(x*.27+7.,y*13.+3.))*.4;}
// 毛1本ずつの明暗(0〜1)。遠くでは、1画素より細くならないように2倍ずつ太い毛へなだらかに移る(ちらつき止め)
float hStrand(vec2 q,float w,float sz,float mn){
 float k=log2(max(w*mn/sz,1.)),f=fract(k),s0=sz*exp2(floor(k)),x=q.x/s0;if(uHr1.w>.001)x+=uHr1.w*(vnoise(vec2(x*.21,5.))-.5)*5.;
 float d=uHr1.x,a=hOne(x,q.y),b=f>.01?hOne(x*.5+11.,q.y):a;
 if(d<.49){a=mix(.5,a,smoothstep(0.,.25,d*2.5-vnoise(vec2(x*.55+31.,q.y*9.))));b=mix(.5,b,smoothstep(0.,.25,d*2.5-vnoise(vec2(x*.275+41.,q.y*9.))));}
 else if(d>.51){float e=(d-.5)*2.;a=.5+(mix(a,vnoise(vec2(x*2.1+3.,q.y*31.)),.5*e)-.5)*(1.+.9*e);b=.5+(mix(b,vnoise(vec2(x*1.05+13.,q.y*31.)),.5*e)-.5)*(1.+.9*e);}
 return .5+(mix(a,b,f)-.5)/sqrt(f*f+(1.-f)*(1.-f))*mix(1.,.55,clamp(k/3.,0.,1.));}
// 絵の塗りで引く、毛の筋(1=線)。根元側から毛先側まで切れずに続き、両端で細くなる線を、列ごとに1本置く。x=横の列, lw=線の太さ(列の幅に対する割合), a=1画素の割合
float hStroke(float x,float lw,float a,float pr){float i=floor(x),f=x-i;vec2 r=hash22(vec2(i,vHair.w*61.+3.)),e=hash22(vec2(i+17.3,vHair.w*23.));if(r.x>pr)return 0.;
 float t=vHair.z,s0=e.x*.28,s1=1.-e.y*.30,k=smoothstep(s0-.02,s0+.22,t)*(1.-smoothstep(s1-.34,s1,t));float wd=lw*k*mix(1.,.45+1.1*r.y,clamp(.35+uHr1.w,0.,1.));return (1.-smoothstep(max(wd-a*.5,0.),wd+a*.7,abs(f-.5-(r.y-.5)*.36)))*smoothstep(0.,a*.5,wd);}
float hRow(float x,float w,float gap,float lw,float pr){float k=log2(max(w*7./gap,1.)),f=fract(k),g=gap*exp2(floor(k)),b=f>.02?hStroke(x/(g*2.)+7.,lw,w/(g*2.),pr):0.;return mix(hStroke(x/g,lw,w/g,pr),b,f)*mix(1.,.6,clamp(k/3.,0.,1.));}
float hLine(vec2 q,float w){float ok=smoothstep(.5,.9,vHd.w);if(ok<.02)return 0.;float gap=uSize*mix(11.,3.6,uHr1.x);
 return max(hRow(q.x,w,gap,.085+.03*uHr1.w,mix(.45,.95,uHr1.x)),hRow(q.x+.31,w,uHr1.y*1.6,.055*clamp(uHr1.z,0.,2.),.8))*ok;}
// 天使の輪。頭の中心から見た高さで置き、毛ごとに上下へずらす
float hRing(vec2 q,vec3 N,vec3 V){float d=normalize(vRest-uHrC).y,j=uHr3.x*((vnoise(vec2(q.x/max(uSize*4.,.0016),2.))-.5)*.075+(vnoise(vec2(q.x/uHr1.y*.9,4.))-.5)*.085+(fract(sin(floor(vHair.w*997.+.5)/997.*651.7)*437.5)-.5)*.05),p=d-.66-uHr2.z*.3+j,g=uHr2.y;
 return max(smoothstep(.062*g,.050*g,abs(p)),uHr5*smoothstep(.034*g,.024*g,abs(p+.155+.05*g)))*smoothstep(.15,.5,dot(N,V));}
float hEnds(){float t=vHair.z,k=uHr3.z*(1.-smoothstep(0.,.55,t))+uHr3.w*smoothstep(.45,1.,t);return k>0.?1.-.74*min(k,1.):1.-k*1.1;}
#endif
`;
