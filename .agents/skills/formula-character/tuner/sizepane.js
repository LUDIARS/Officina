// 「最終容量」の欄と、量り直す時を決める係。量り方は size.js。形、画像、動きに関わる値が変わって、しばらく手が止まった時だけ量り直す。
import {SET} from './model.js';
const nf=n=>n.toLocaleString('ja-JP');
/** バイト → 読みやすい大きさ(1 MB = 1,048,576 バイト) */
export const big=n=>n===null||n===undefined?'':n>=1048576*.995?(n/1048576).toFixed(n>=10485760?1:2)+' MB':n>=1024?Math.round(n/1024)+' KB':Math.round(n)+' B';
const diff=n=>Math.abs(n)<512?'初期の値と同じ大きさ':`初期の値より ${big(Math.abs(n))} ${n>0?'大きい':'小さい'}`;
/** o={S3(), st(), base(), vals, key(st), note(ボタンの文字)} */
export function createSize(o){let t=0,gen=0,done='',val=null,keep={},seed=null,err=false,run=false;
 const go=async()=>{const S3=o.S3(),st=o.st();if(!S3)return;const k=o.key(st);if(k==done)return;if(run)return soon();run=true;const my=gen;o.note(val?`容量 ${big(val.now.raw)}…`:'容量を計算中');
  try{const{measure}=await import('./size.js');const v=await measure({S3,st:JSON.parse(JSON.stringify(st)),base:o.base(),vals:o.vals,seed,keep});if(my!=gen)return;delete v.bytes;val=v;done=k;err=false}catch(e){if(my!=gen)return;err=true;console.error('容量',e)}finally{run=false}
  if(my!=gen)return;o.note(err?'最終容量':`容量 ${big(val.now.raw)}`);if(!err&&o.key(o.st())!=done)soon()};
 const soon=(ms=1100)=>{clearTimeout(t);t=setTimeout(()=>(globalThis.requestIdleCallback||setTimeout)(go),ms)};
 return{soon,/** 作り込んだ版: 読み込んだままの部品と画像を覚える */async seed(S3,buf){const my=gen;const{grab,pictures}=await import('./size.js');if(my==gen)seed={L:grab(S3),images:pictures(buf)}},reset(){gen++;clearTimeout(t);done='';val=null;keep={};seed=null;err=false;run=false;o.note('容量を計算中')},get val(){return val},get err(){return err},get busy(){return run},now:go}}
/** extra=上に足す欄(Ergo への書き出し) */
export function sizePane({el,size,close,extra=[]}){const v=size.val,out=[el('div',{className:'row'},el('h2',{textContent:'最終容量',style:'flex:1;margin:0'}),el('button',{id:'closesize',textContent:'閉じる',onclick:close})),...extra,...(extra.length?[el('h3',{textContent:'大きさ'})]:[])];
 if(!v){out.push(el('p',{id:'sizemsg',role:'status',textContent:size.err?'量れませんでした。':'計算しています'}));if(size.err)out.push(el('button',{textContent:'もう一度量る',onclick:()=>size.now()}));return out}
 const N=v.now,C={form:'#b3242f',image:'#2f7fa8',move:'#c98a1b',bone:'#7d6f69'},NM={form:['形',`三角形 ${nf(N.tris)}、頂点 ${nf(N.verts)}`],image:['画像',N.images?`${N.images}枚（${SET.live?'顔、1024×1024':'顔など'}）`:'なし'],move:['動き',`${N.clips}種類`],bone:['骨と材質','つながりと色の情報']},z=n=>n===null?'':big(n),tr=(c,...x)=>el('tr',{className:c},...x),th=(t,s,c)=>el('th',{scope:'row'},...(c?[el('i',{style:`background:${c}`})]:[]),t,...(s?[el('small',{textContent:s})]:[])),td=t=>el('td',{textContent:t}),
  head=a=>el('thead',{},tr('',el('th',{textContent:a}),el('th',{textContent:'圧縮前'}),el('th',{textContent:'圧縮後'})));
 out.push(el('p',{className:'big',id:'total'},big(N.raw),el('small',{textContent:`圧縮前${N.zip?`（圧縮後 ${big(N.zip)}）`:''}`})),el('p',{className:'note',id:'sizediff',textContent:`${v.about?'およそ、':''}${diff(N.raw-v.was.raw)}。`}),
  el('div',{className:'sb',ariaHidden:'true'},...Object.keys(NM).filter(k=>N.rows[k][0]).map(k=>el('i',{style:`background:${C[k]};flex:${Math.max(1,Math.round(N.rows[k][0]/N.raw*1000))} 0 0`}))),
  el('table',{className:'st',id:'sizet'},head('内訳'),el('tbody',{},...Object.entries(NM).map(([k,[t,s]])=>tr('',th(t,s,C[k]),td(big(N.rows[k][0])),td(z(N.rows[k][1])))),tr('sum',th('合計'),td(big(N.raw)),td(z(N.zip))))),
  el('p',{className:'note',textContent:`今の設定のモデルを、ゲームで読む標準の形式（.glb）にページの中で実際に書き出して量った大きさです。${N.zip?'圧縮後は、gzip で縮めた時の大きさです。':'この端末では、圧縮後の大きさは量れません。'}`}));
 if(v.form)out.push(el('h3',{textContent:'数式のまま持つ場合'}),el('table',{className:'st',id:'formt'},head('数式のデータ'),el('tbody',{},tr('',th(`${SET.name}の値`,'形、色、専用の動き'),td(big(v.form.raw)),td(z(v.form.zip))),...(v.code?[tr('',th('形を作る計算',`全員で共通。${v.code.files}個の部品`),td(big(v.code.raw)),td(z(v.code.zip)))]:[]))),el('p',{className:'note',textContent:'読む側で値から形を作る持ち方です。人数が増えても、増えるのは「値」だけです。上の合計は、この値を形（メッシュ）に直した時の大きさです。'}));
 if(v.file)out.push(el('p',{className:'note',id:'sizefile',textContent:SET.live?`くらべる目安: 作り込んだ版の元のファイルは ${big(v.file)} です（このページ用の情報も入っています）。`:`元のファイルは ${big(v.file)} です。このページ用の情報が入っている分、上の合計より大きくなっています。`}));
 out.push(el('h3',{textContent:'入れていない物'}),el('p',{className:'note',textContent:`布目や革のしぼなどの質感、塗り、輪郭線は計算で描くので、画像としては入っていません。これらを画像に焼く場合は、その分が増えます。${SET.physics?'髪とスカートの毎コマの揺れ、':''}三面図、背景も入っていません。`}));
 return out}
