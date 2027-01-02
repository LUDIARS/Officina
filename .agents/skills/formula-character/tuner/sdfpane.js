// 「全体」の一番上にある「SDF」の欄: 大元のスイッチと、使う物の一覧。一覧の中身は sduse.js、計算は sdfgl.js。
import {sdNow,sdSame} from './sdf.js';
import {USES,useOf,choose,rest} from './sduse.js';
import {big} from './sizepane.js';
const ms=v=>v<10?v.toFixed(1):String(Math.round(v)),Q=['粗い','標準','細かい'];
let times=null,run=false;const wide=new Set();
export const forgetTimes=()=>{times=null};
/** 測った時間 {名前:ms}(測っていなければ null) */
export const useTimes=()=>times?.uses||null;
/** 大元の今の様子 → [短い言葉(ボタン), 説明, 種類]。X={on,sim,lite,S:舞台,msg:自動で切った時の説明,drop} */
export function sdState(X){const d=X.S?.sd;if(!X.sim)return['使えません','数式版だけで使えます。上の「モデルの版」で数式版にしてください。','no'];if(X.lite)return['使えません','軽い塗りの間は使えません。下の「表示の重さ」で、いつもの塗りに戻してください。','no'];
 if(!X.on)return X.msg?['自動で切',X.msg,'auto']:['切','開いた時は必ず切です。','off'];if(d?.err)return['使えません',d.err,'err'];if(!X.any)return['入','使う物が1つも入っていないので、計算していません。','on'];if(!d?.on||d.waiting)return['準備中',d?.on?'式を準備しています。終わるまでは、SDF なしの絵です。':'体の形から SDF を焼いています。終わるまでは、SDF なしの絵です。','wait'];return['入',X.drop.size>1||X.drop.size&&!X.drop.has('q')?'重いので、一部を自動で外しました。':X.drop.size?'重いので、SDF を自動で粗くしました。見た目の差はわずかです。':'','on']}
/** K={el,seg,slider,st,X=sdState に渡す物,open,setOpen(v),turn(v)=大元の入り切り,put(sd,戻せるようにするか)=値を入れる,take(k)=外した物を戻す,redo(),draw(),compare(左に出す物)} */
export function sdfPane(K){const{el,st,X}=K,[,why,kind]=sdState(X),sd=st.sd,v=sdNow(sd),S=X.S,d=S?.sd,no=kind=='no',live=X.on&&d?.on&&!d.waiting,
 sw=K.seg('SDF の大元',[[0,'切'],[1,'入']],X.on?1:0,()=>{});sw.id='sdsw';[...sw.children].forEach((b,i)=>{b.disabled=no;b.onclick=()=>K.turn(!!i)});
 const head=el('div',{className:'sdtop'},el('b',{id:'sdh',textContent:'SDF'}),sw),L=[head,...(why?[el('p',{className:'note',id:'sdwhy',role:'status',textContent:why})]:[])];if(no)return[el('section',{className:'sdbox',id:'sdbox'},...L)];
 const T=times,plus=u=>T?.uses[u.k]!==undefined?`+${ms(T.uses[u.k])} ms`:'',sl=(r)=>K.slider('sd-'+r[0],r[1],v[r[0]],r[2],r[3],r[4],x=>{st.sd={...sdNow(st.sd),[r[0]]:x};if(sdSame(st.sd))delete st.sd}),put=(k,x)=>K.put({...sdNow(st.sd),[k]:x});
 const rows=USES.flatMap(u=>{const on=useOf(sd,u),out=X.drop.has(u.k),c=el('input',{type:'checkbox',id:'sd-'+u.k,checked:!!on&&!out});c.onchange=()=>out?K.take(u.k):K.put(choose(st.sd,u,c.checked?u.on:0));const o=wide.has(u.k),more=el('button',{className:'mr',textContent:o?'閉じる':'細かく',ariaLabel:`${u.n}の細かい値`,onclick(){o?wide.delete(u.k):wide.add(u.k);K.redo()}});more.setAttribute('aria-expanded',o);more.dataset.k=u.k;
  const r=[el('div',{className:'use'},el('label',{className:'ck'},c,el('span',{},el('b',{textContent:u.n}),el('small',{textContent:out?'重いので外しました。押すと戻します。':rest(u)?'「カメラ」の「レンズの写り」を入れると動きます。':u.d}))),el('i',{textContent:plus(u)}),more)];
  if(o){const B=[];if(u.pick){const g=K.seg(u.n+'の足し方',u.pick,on||u.on,x=>{});[...g.children].forEach((b,i)=>b.onclick=()=>K.put(choose(st.sd,u,u.pick[i][0])));g.id='sd-'+u.k+'-how';B.push(g)}B.push(...u.P.map(sl),...(u.note?[el('p',{className:'note',textContent:u.note})]:[]));r.push(el('div',{className:'in'},...B))}return r});
 const B=[el('p',{className:'note',textContent:'画面に出さない粗い立体（SDF）を体から作り、下の物がみな同じ1つを読みます。1つずつ入り切りでき、大元を切っても選びは残ります。'}),...rows];
 if(live){const s=d.stat,lr=K.seg('計算する解像度',[[240,'240p'],[360,'360p'],[480,'480p'],[720,'720p'],[0,'全画素']],v.lr,()=>{});lr.id='sd-lr';lr.classList.add('wrap');[...lr.children].forEach((b,i)=>b.onclick=()=>put('lr',[240,360,480,720,0][i]));
  const q=K.seg('SDF の細かさ',Q.map((n,i)=>[i,n]),X.drop.has('q')?0:v.q,()=>{});q.id='sd-q';[...q.children].forEach((b,i)=>b.onclick=()=>{X.drop.delete('q');put('q',i)});
  const has=k=>!X.drop.has(k)&&useOf(sd,USES.find(u=>u.k==k)),see=el('div',{className:'seg',role:'group',ariaLabel:'見え方'},...[[0,'仕上がり',1],[1,'AO',has('ao')],[2,'影',has('sh')],[4,'照り返し',has('env')],[5,'透け',has('tr')]].filter(r=>r[2]).map(([i,n])=>{const e=el('button',{textContent:n,onclick(){d.peek(i);K.draw();K.redo()}});e.setAttribute('aria-pressed',d.seen==i);return e}));see.id='sd-see';see.classList.add('wrap');
  B.push(el('h4',{textContent:'計算する解像度'}),lr,el('p',{className:'note',textContent:'短い辺の画素の数です。小さく計算し、同じ面の画素だけを混ぜて広げます。'}),el('h4',{textContent:'SDF の細かさ'}),q,el('h4',{textContent:'1つだけ取り出して見る'}),see,
   el('div',{className:'row'},el('button',{id:'sdcmp',textContent:'あり・なしを見比べる',onclick:()=>K.compare('nosd')}),...(v.lr?[el('button',{id:'sdfullb',textContent:'全画素と見比べる',onclick:()=>K.compare('sdfull')})]:[]),el('button',{id:'sdshape',textContent:'SDF の形を見る',onclick:()=>K.compare('sdform')})));
  const row=(n,t,x)=>el('tr',{},el('th',{scope:'row'},n,...(t?[el('small',{textContent:t})]:[])),el('td',{textContent:x}));
  B.push(el('h4',{textContent:'重さ'}),el('table',{className:'st',id:'sdt'},el('tbody',{},...(T?[row('SDF なし','1枚を描き終わるまで',ms(T.base)+' ms'),row('共通の部分','今の姿勢に合わせる計算。1コマに1回だけ','+'+ms(T.common)+' ms'),row('今の入れ方の合計','SDF なしからの増え','+'+ms(T.all)+' ms')]:[]),row('容量',`骨に付けた箱 ${s.parts}個と、合わせた SDF ${s.cells.toLocaleString('ja-JP')}目`,big(s.boxes+(s.near||0)+s.grid+(d.low?.bytes||0))),row('焼く時間','形を変えた時だけ',ms(s.bake)+' ms'))),
   ...(T?.soft?[el('p',{className:'note',id:'sdsoft',textContent:'この端末は GPU を使わずに計算で描いています。上の時間は、本物の GPU の速さではありません。'})]:T?[el('p',{className:'note',textContent:`今の向きと、今の画面の大きさ（${T.w}×${T.h} 画素）で測りました。1つずつの時間は、上の一覧に出ています。`})]:[]),
   el('div',{className:'row'},el('button',{id:'sdtime',disabled:run,textContent:run?'測っています':T?'もう一度測る':'それぞれの重さを測る',async onclick(){run=true;K.redo();await new Promise(f=>setTimeout(f,60));try{times=await S.sdTime(USES.filter(u=>!rest(u)&&has(u.k)))}catch(e){console.error(e)}run=false;K.redo();K.draw()}})))}
 const n=USES.filter(u=>!rest(u)&&useOf(sd,u)&&!X.drop.has(u.k)).length,D=el('details',{className:'owns',id:'sduse',open:K.open},el('summary',{textContent:`使う物　${n} / ${USES.length}`}),...B);D.ontoggle=()=>K.setOpen(D.open);
 return[el('section',{className:'sdbox',id:'sdbox'},...L,D)]}
