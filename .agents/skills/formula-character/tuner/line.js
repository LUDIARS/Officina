// 輪郭線。塗り(セル、トゥーン、リアル寄り)とは別の設定。値 → 線の材質 だけを受け持つ。
// 外側の線 = 裏返した形を画面上の一定幅だけふくらませる。内側の線 = 縫い目や折り目の細い帯(2頂点で1節)の幅を変える。
import * as THREE from 'three';
import {regions,only,rest,twin} from './split.js';
import {STYLES,NEW} from './styles.js';
/** 項目: [キー, 名前, 最小, 最大, 刻み] */
export const LINE_P=[['w','太さ',.1,4,.05],['pen','入り抜き',0,1,.01],['far','遠くで細く',0,3,.05]];
export const LINE_IN=[['iw','太さ',.2,4,.05],['ip','入り抜き',0,1,.01],['ia','服の線の濃さ',0,1,.01],['ih','髪と肌の線の濃さ',0,1,.01]];
const S=(o={})=>({out:1,w:1,pen:0,far:1,inn:1,iw:1,ip:0,ia:1,ih:1,fix:0,col:'#121012',...o});
/** 塗りごとの標準の線。塗りと線が一体だったころの見た目と同じ */
export const LINE_STD={cel:S(),toon:S({w:1.5,pen:1,fix:1}),real:S({out:0,ia:.55,ih:0})};
for(const k of NEW)LINE_STD[k]=STYLES[k].lineStd?S(STYLES[k].lineStd):{...LINE_STD[STYLES[k].line||'cel']};
export const LINE_PRE={none:['線なし',S({out:0,inn:0})],soft:['内側だけ薄く',LINE_STD.real],cel:['色の線',LINE_STD.cel],pen:['ペン線',LINE_STD.toon]};
export const INNER={line:'blazer',foldline:'blazer',skirtline:'skirt',bowline:'bow',hairline:'hair',skinline:'skin'};
export const HASIN=[...new Set(Object.values(INNER))];
const num=(a,b)=>typeof b=='number'&&isFinite(b)?b:a;
export function lineClean(x,d){const o={...d};if(!x)return o;for(const k in o)if(k=='col'){if(/^#[0-9a-f]{6}$/i.test(x.col||''))o.col=x.col}else o[k]=num(o[k],x[k]);return o}
/** 前に保存した値(線が塗りの中にあったもの)から、同じ見た目の線を作る */
export function lineFromOld(g,p){const W={cel:num(1,g?.cel?.line),toon:num(1.5,g?.toon?.line),real:num(0,g?.real?.line)},of=s=>{const l={...LINE_STD[s],w:Math.max(W[s],.1),out:W[s]>.02?1:0};if(!l.out)l.w=LINE_STD[s].w;return l};
 const l={g:of(LINE_STD[g?.style]?g.style:'real'),p:{}};for(const n in p||{})if(LINE_STD[p[n]?.style]&&p[n].style!=g?.style)l.p[n]=of(p[n].style);return l}
const OV=`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 _outline;uniform float uW;uniform vec2 uRes;uniform float uMaxW,uPen;
void main(){
 vec3 objectNormal=normalize(_outline.xyz);
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <defaultnormal_vertex>
 #include <begin_vertex>
 #include <skinning_vertex>
 #include <project_vertex>
 // 画面上で一定幅。遠景では実寸上限で細らせる
 vec4 p=gl_Position;float px=p.w*2./(projectionMatrix[1][1]*uRes.y);if(projectionMatrix[3][3]>.5)px=2./(projectionMatrix[1][1]*uRes.y);
 float w=min(uW*px,uMaxW*max(1.,uPen*1.6));w*=mix(1.,.45+1.1*smoothstep(-.5,.8,-normalize(_outline.xyz).y*.6+.5*sin(position.y*61.+position.x*47.)*sin(position.z*53.+position.y*19.)+.1),clamp(uPen,0.,1.));
 vec3 n=normalize(transformedNormal);
#ifdef FLIP_SIDED
 n=-n;
#endif
mvPosition.xyz+=n*w;mvPosition.z-=w*.12;gl_Position=projectionMatrix*mvPosition;
}`;
const OF=`uniform vec3 uC,uT;uniform vec4 uHz;
void main(){gl_FragColor=vec4(mix(uC*uT,uHz.rgb,uHz.w),1.);
#include <colorspace_fragment>
}`;
const IV=`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 color;attribute vec4 _rib;uniform float uW,uPen;varying vec3 vC;
void main(){vC=color.rgb;
 #include <beginnormal_vertex>
 #include <skinbase_vertex>
 #include <begin_vertex>
 float e=min(_rib.w,1.-_rib.w)*2.;float k=uW*mix(1.,.12+1.25*pow(clamp(e,0.,1.),.7),uPen);
 transformed+=_rib.xyz*(k-1.)+objectNormal*max(k-1.,0.)*.00018;
 #include <skinning_vertex>
 #include <project_vertex>
}`;
const IF=`uniform vec3 uC,uBase,uT;uniform vec4 uHz;uniform float uA,uFix;varying vec3 vC;
void main(){gl_FragColor=vec4(mix(mix(uBase*vC,uC,uFix*.88)*uT,uHz.rgb,uHz.w),uA);
#include <colorspace_fragment>
}`;
const li=h=>new THREE.Color(h),v=x=>({value:x});
/** 帯の各頂点に、中心からのずれと、端から端までの位置を持たせる(頂点は左右交互) */
function ribbon(g){if(g.attributes._rib)return;const P=g.attributes.position,I=g.index,N=P.count,par=[...Array(N).keys()],f=i=>{while(par[i]!=i)i=par[i]=par[par[i]];return i};for(let i=0;i<I.count;i+=3){const a=f(I.getX(i));par[f(I.getX(i+1))]=a;par[f(I.getX(i+2))]=f(I.getX(i))}
 const r=new Float32Array(N*4),c=[new THREE.Vector3(),new THREE.Vector3()];let s=0;const close=e=>{let L=0;const at=[0];for(let i=s+2;i<e;i+=2){L+=Math.hypot(P.getX(i)-P.getX(i-2),P.getY(i)-P.getY(i-2),P.getZ(i)-P.getZ(i-2));at.push(L)}for(let i=s;i<e;i++)r[i*4+3]=L?at[(i-s)>>1]/L:.5;s=e};
 for(let i=0;i+1<N;i+=2){if(i>s&&f(i)!=f(i-2))close(i);c[0].fromBufferAttribute(P,i);c[1].fromBufferAttribute(P,i+1);c[0].sub(c[1]).multiplyScalar(.5);r.set([c[0].x,c[0].y,c[0].z],i*4);r.set([-c[0].x,-c[0].y,-c[0].z],i*4+4)}close(N);g.setAttribute('_rib',new THREE.BufferAttribute(r,4))}
/** 線の係。outer(mesh,名前,{line:'#色',lw},番号) / inner(mesh,名前,{base}) で登録し、apply(l) で値を反映する。
 *  l = {g:全体, p:{素材:線}, o:{部位の番号:線}}。番号の線は、その部位の形だけに効く。hid = 隠す素材 */
export function createLines(){const uT0=v(new THREE.Vector3(1,1,1)),uHz0=v(new THREE.Vector4(0,0,0,0));const outs=[],inns=[],hid=new Set(),res=new THREE.Vector2(1,1);let L=null,pen=0; // pen: 画面の大きさによらない太さの倍率(0=絵の高さに合わせる)
 const of=(n,r)=>r&&L.o?.[r]||L.p?.[n]||L.g;
 const imat=e=>new THREE.ShaderMaterial({vertexShader:IV,fragmentShader:IF,uniforms:{uW:v(1),uPen:v(0),uA:v(1),uFix:v(0),uC:v(li('#000')),uBase:v(li(e.base)),uT:uT0,uHz:uHz0},side:THREE.DoubleSide,transparent:true});
 function setIn(o,m,name,q){const u=m.uniforms,a=name=='hairline'||name=='skinline'?q.ih:q.ia;o.visible=!!q.inn&&a>.01;u.uW.value=q.iw;u.uPen.value=q.ip;u.uA.value=a;u.uFix.value=q.fix?1:0;u.uC.value.set(q.col)}
 function apply(l=L){L=l;if(!L)return;const k=pen||Math.max(1,res.y/900);
  for(const o of outs){const q=of(o.name,o.rid),u=o.s.material.uniforms;o.s.visible=!o.off&&!o.none&&!hid.has(o.name)&&!!q.out&&q.w>.02;u.uW.value=1.75*k*o.lw*q.w;u.uMaxW.value=.0022*o.lw/Math.max(q.far,.01);u.uPen.value=q.pen;if(q.fix)u.uC.value.set(q.col);else u.uC.value.copy(o.c)}
  for(const o of inns){const own=L.o?regions(o.geo).filter(r=>L.o[r]):[];o.o.geometry=rest(o.geo,own);setIn(o.o,o.m,o.name,of(o.of));for(const r in o.subs)if(!own.includes(r))o.subs[r].visible=false;for(const r of own){const s=o.subs[r]??=twin(o.o,only(o.geo,r),imat(o.e));setIn(s,s.material,o.name,of(o.of,r))}}}
 return{outs,inns,hid,apply,of,
  /** 背景の光の色とかすみ(線にも掛ける)。null で元どおり */air(t,h=[0,0,0],a=0){uT0.value.set(...(t||[1,1,1]));uHz0.value.set(...h,t?a:0)},
  outer(o,name,e,rid=''){const m=new THREE.ShaderMaterial({vertexShader:OV,fragmentShader:OF,side:THREE.BackSide,uniforms:{uW:v(1),uRes:v(res),uMaxW:v(.0022),uPen:v(0),uC:v(li(e.line)),uT:uT0,uHz:uHz0}}),s=twin(o,o.geometry,m),q={s,name,rid,lw:e.lw||1,c:li(e.line)};outs.push(q);return q},
  inner(o,name,e){ribbon(o.geometry);const m=o.material=imat(e);inns.push({o,m,name,e,geo:o.geometry,subs:{},of:INNER[name]||e.of});return m},
  /** 描く画素の大きさ */size(w,h,p=0){res.set(w,h);pen=p;apply()}}}
