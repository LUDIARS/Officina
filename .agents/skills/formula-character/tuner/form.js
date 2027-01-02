// 数式で作る形(髪の花、ブローチ、数式モデル)の値と部品。画面には触らない。計算は formula/(別の担当の部品)にあり、要る時だけ読み込む。
// 値は st.m = {組:{項目:値}} に、元から変えた所だけを持つ。組と項目の名前は formula/formkit/params.js の GROUPS と同じ。
import {SET} from './model.js';
let X=null,load=null;const bases={};
export const ready=()=>!!X&&!!bases[SET.id];
/** 部品と、今のモデルの元の値を読み込む */
export const need=async()=>{load??=Promise.all([import('../scripts/formkit/params.js'),import('../scripts/formkit/own.js'),import('./formula/page_parts.js')]).then(([P,O,L])=>X={...O,...L,P}).catch(e=>{load=null;throw e});
 const s=SET;await load;bases[s.id]??=await base(s)};
async function base(s){const f=s.form;if(f.values&&typeof f.values=='object')return f.values;const get=async u=>{const r=await fetch(u);if(!r.ok)throw Error(r.status);return r.json()};const o={figure:'young',flower:{size:1.7},parts:[]};for(const[id,q]of Object.entries(f.own||{})){const p=await get(q.file);p.values={...p.values,...q.values};o.parts.push(p)}return o}
const copy=o=>JSON.parse(JSON.stringify(o)),KEYW=/^[a-z][a-zA-Z0-9]{0,23}(\.[a-z][a-zA-Z0-9]{0,23})?$/;
/** 読み込んだ値を、形だけ確かめる(範囲は params.js が確かめる)。部品を読み込む前でも使える */
export function formClean(x){const o={};if(x&&typeof x=='object')for(const g of Object.keys(x).slice(0,400)){if(!KEYW.test(g)||g in o)continue;const q={};for(const k of Object.keys(x[g]||{}).slice(0,120)){const v=x[g][k];if(KEYW.test(k)&&!(k in q)&&(Number.isFinite(v)||typeof v=='boolean'||/^(#[0-9a-f]{6}|[a-zA-Z0-9_]{1,24})$/.test(v)))q[k]=v}if(Object.keys(q).length)o[g]=q}return o}
/** 渡す文字列: 組.項目=値 を「,」でつなぐ */
export const formText=x=>Object.entries(x).flatMap(([g,q])=>Object.entries(q).map(([k,v])=>`${g}.${k}=${typeof v=='number'?Math.round(v*1e4)/1e4:v}`)).join(',');
export function formFrom(t){const o={};for(const e of t.split(',')){const i=e.indexOf('='),p=e.slice(0,i),v=e.slice(i+1),j=p.lastIndexOf('.');if(j<1)continue;const g=p.slice(0,j);if(!KEYW.test(g)||g in Object.prototype)continue;(o[g]??={})[p.slice(j+1)]=v=='true'?true:v=='false'?false:/^-?(\d+\.?\d*|\.\d+)$/.test(v)?+v:v}return formClean(o)}
/** 選んだベースに付いてくる値か(目、口、眼鏡) */
const of=(g,k)=>!g.startsWith('own.')&&!!X.P.item(g,k)?.of;
/** 服装は項目が多いので、部位ごとに分けて出す */
export const WEAR={top:['トップス',/^(top|puff|neckline|collar|tuck$|front$)/],sash:['腰に結ぶ帯',/^sash$/],outer:['上着',/^(outer|trim$)/],bottom:['ボトムス',/^(bottom|pleats|rise|belt|stripe|hem|gather|skirt)/],legs:['靴下',/^leg/],shoes:['靴',/^(shoes|boot|sole)/],neck:['首もと',/^neck(?!line)/],seam:['縫い目',/^seam/]};
/** 髪の項目: 「髪全体」と、場所ごとの「髪の細部」。どこにも入らない新しい項目は「髪全体」に出る。別の組(束、フィット率など)は、formset.js の form.hair(髪全体)と at(場所ごと)に足す */
export const HAIRS={sides:['サイド',/^side/],back:['後ろ髪',/^(rear|length|topHeight|swell|split|splitAt|sharp|uneven|layers|spread|flare)$/],tail:['結び方',/^(tail|tie)/],in:['髪の内側',/^inner$/]};
HAIRS.all=['髪型、長さ、色',{test:k=>!Object.entries(HAIRS).some(([n,[,r]])=>n!='all'&&r.test(k))}];
const HMAIN=['style','traceLength','volume','fit','many','wide','wavy','wave','root','tip'];
/** 髪の細部の組: area.場所 と lock.束 */
const DETAIL=/^(area|lock)\./;let now=null;
/** これから触る束(形の r.locks の1つ)を知らせる */
export const setLock=l=>{now=l};
/** 束を1本写して足す。足した束の名前を返す */
export const anotherLock=(x,l)=>{const[g,q]=X.P.another(model(x),l);x[g]=q;return g.slice(5)};
export const lockKeys=x=>Object.keys(x).filter(k=>k.startsWith('lock.'));
/** 今の髪型にある場所 [[id,名前]…] */
export const areas=x=>X.P.groupsFor(model(x)).filter(g=>g.area).map(g=>[g.area,g.l]);
/** 髪の値のある組: 髪型ごとの値は worn.髪型 にある */
const HB=x=>Object.keys(x).filter(h=>h=='hair'||h.startsWith('worn.')),inBangs=k=>!!X.P.item('hair',k)?.in;
const SUB={wear:WEAR,hair:HAIRS},real=g=>g.replace(/^(wear|hair)\/.*/,'$1'),part=g=>{const[a,b]=g.split('/');return b&&SUB[a]?.[b]||null};
export const home=real;
let mk='',mv=null;
/** 元の値に x を重ねた、全部そろった値 */
export function model(x){const k=SET.id+JSON.stringify(x);if(k==mk)return mv;const o=copy(bases[SET.id]);for(const g in x){if(g.startsWith('own.')){const p=o.parts?.find(p=>p.id==g.slice(4));if(p)for(const k in x[g])k=='on'?p.on=x[g][k]:(p.values??={})[k]=x[g][k]}else{const q=o[g]??={};if(x[g].type!==undefined&&x[g].type!==q.type)for(const k in q)if(k!='type'&&of(g,k))delete q[k];Object.assign(q,x[g])}}mk=k;return mv=X.P.clean(o)}
/** 項目を1つ変える。元と同じ値になったら、変えていない事にする */
export function put(x,g,k,v){const m=model(x);g=X.P.home(real(g),k,m);if(DETAIL.test(g)){x[g]={...x[g],...X.P.grip(m,g,now),[k]:v};return} // 髪の細部: 最初に触った時、その時の値を全部持つ
 const b=model({}),q=x[g]??={};if(k=='type')for(const n in q)if(of(g,n))delete q[n];const d=(k=='type'||!of(g,k)||x[g].type===undefined)&&has(b,g,k)?X.P.get(b,g,k):undefined;if(v===d)delete q[k];else q[k]=v;if(!Object.keys(q).length)delete x[g]}
/** 組(g)で、元から変えた項目 [[値のある組,項目]…]。「パーツの位置」の項目は、値のある組ではなく「パーツの位置」の方に数える */
export const touched=(x,g)=>{if(g=='place')return X.P.PLACE.items.filter(i=>i.k in(x[i.g]||{})).map(i=>[i.g,i.k]);if(DETAIL.test(g))return[...(g=='area.bangs'?HB(x).flatMap(h=>Object.keys(x[h]).filter(inBangs).map(k=>[h,k])):[]),...Object.keys(x[g]||{}).map(k=>[g,k])];const h=real(g),w=part(g);if(h=='hair')return HB(x).flatMap(h=>Object.keys(x[h]).filter(k=>!inBangs(k)&&(!w||w[1].test(k))).map(k=>[h,k]));return Object.keys(x[h]||{}).filter(k=>k!='use'&&(!w||w[1].test(k))&&!X.P.PLACE.items.some(i=>i.g==h&&i.k==k)).map(k=>[h,k])};
/** 組を初期に戻す */
export const wipe=(x,g)=>{for(const[h,k]of touched(x,g)){delete x[h][k];if(!Object.keys(x[h]).length)delete x[h]}};
const has=(m,g,k)=>g.startsWith('own.')?k!='use':true;
export const value=(x,g,k)=>{const m=model(x);if(g.startsWith('lock.')&&!X.P.touched(m,g))return X.P.fixed(m,g,now)[k]??X.P.LOCK.items.find(i=>i.k==k)?.d;return X.P.get(m,real(g),k)};
/** 組(g)の、今出してよい項目 */
export function items(x,g){const w=part(g),hr=/^hair\//.test(g),m=model(x);g=real(g);const G=g.startsWith('lock.')?{...X.P.LOCK,items:X.P.LOCK.items.filter(i=>i.k!='off')}:X.P.groupsFor(m).find(q=>q.id==g);if(!G)return null;const L=G.items.filter(i=>(g.startsWith('own.')||X.P.shown(m,g,i))&&(!w||w[1].test(i.k))&&!SET.form.hide?.includes(g+'.'+i.k));return{name:w?w[0]:G.l,main:hr?L.filter(i=>w!=HAIRS.all||HMAIN.includes(i.k)).map(i=>i.k):w?L.slice(0,w[0]=='ボトムス'||w[0]=='上着'?5:4).map(i=>i.k):G.main,items:L.map(i=>{const[a,b]=i.t=='n'&&!g.startsWith('own.')?X.P.range(m,g,i):[i.a,i.b];return{...i,a,b}})}}
// ---- 今の3体に付ける部品 ----
/** ブローチのような専用の部品を、どうするか: now=元の形 form=数式の形 off=外す */
export const use=(x,id)=>['form','off'].includes(x['own.'+id]?.use)?x['own.'+id].use:'now';
/** 何か計算が要るか */
export const wants=x=>!!SET.form&&(!!SET.form.values||(x.flower?.kind&&x.flower.kind!='none')||Object.keys(SET.form.own||{}).some(id=>use(x,id)=='form'));
const MATS={flower:['flower',78],flowerCore:['core',85],leaf:['leaf',86]};
/** st.m → 足す部品の列 [{key,mat,rid,attributes,index,style,at,dir}]。body = stage.js の body()(素材ごとの頂点と骨) */
export function deco(x,body){if(!wants(x))return[];const f=SET.form,m=model(x),h=f.h,H=f.H,out=[],head={world:([a,b,c])=>[a*H,f.head[1]+b*H,f.head[2]+c*H],H};
 const put=(list,to)=>{for(const p of list){const t=to(p);if(!t)continue;const q=p.finish(body.index),L=X.forLook(q,{height:h},m,h),n=q.pos.length/3,S=new Int8Array(n*4),c=[0,1,2].map(j=>{let s=0;const k=Math.min(n,40);for(let i=0;i<k;i++)s+=q.pos[i*3+j];return s/k});for(let i=0;i<n;i++){for(let j=0;j<3;j++)S[i*4+j]=Math.round(q.nor[i*3+j]*127);S[i*4+3]=t[1]}const d=Math.hypot(c[0],c[2]-f.head[2])||1;
  L.attributes._cloth??=[new Float32Array(n).fill(9),1];out.push({key:p.name,mat:t[0],rid:t[1],attributes:{...L.attributes,_smn:[S,4,true]},index:L.index,style:{...L.style,lw:.55},at:c,dir:[c[0]/d,0,(c[2]-f.head[2])/d]})}};
 if(m.flower.kind!='none'){const hair=body.piece(f.hair||['hair']),none={count:0};put(X.flowers(m.flower,{B:{h},head,P:{hair,hairTail:none},tieAt:f.ties||[],chains:Object.fromEntries(Object.entries(f.chains||{}).map(([n,b])=>[n,body.line(b)])),along:(n,c)=>body.near(f.chains[n],c)}),p=>MATS[p.slot])}
 for(const[id,o]of Object.entries(f.own||{}))if(use(x,id)=='form'){const p={...m.parts.find(p=>p.id==id),on:true};put(X.ownPart(p,{body:{h,y:{pit:o.y},centreZ:()=>o.z},head,hair:[],bones:[],wear:o.wear.map(n=>({name:n=='bow'?'neckwear':n,...body.piece([n])}))}),q=>o.slots[q.slot.split('.').pop()])}
 return out}
/** 隠す元の部位 [[素材, 番号]…] */
export const hidden=x=>Object.entries(SET.form?.own||{}).filter(([id])=>use(x,id)!='now').map(([,o])=>o.hide);
/** ページの「目と口」で保存した顔 → 数式の値の組。位置の基準(目の高さ 1275)だけが違い、ほかの値は同じ意味 */
export function faceForm(f,F){const E=F.eyeP(f,0),M=F.mouthP(f),C=F.colorP(f),has=(V,t)=>Object.hasOwn(V,t),T=(g,t)=>has(X.P.item(g,'type').v,t)?t:'plain',pick=(g,o,sub)=>{const q={type:T(g,f[g])};for(const i of X.P.GROUPS.find(x=>x.id==g).items)if(i.of&&Number.isFinite(o[i.k]))q[i.k]=Math.min(i.b??9,Math.max(i.a??0,o[i.k]-(sub[i.k]||0)));return q},col=(q,ks)=>{for(const k of ks)if(/^#[0-9a-f]{6}$/i.test(C[k]||''))q[k]=C[k].toLowerCase();return q};
 return{eye:col(pick('eye',E,{ey:1275}),['iris','lash','brow']),mouth:col(pick('mouth',M,{my:1275}),['line','inn','tongue'])}}
