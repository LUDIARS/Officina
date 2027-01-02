// 「全体」の「背景」の欄。値の決まりは bg.js、手持ちの画像は photo.js。
import {BG0,BG_P,SCENES,isBg,pickBg,autoBg,tone} from './bg.js';
import * as photo from './photo.js';
let last=null,note='',files=null,del='',wait=false;
/** K={el,slider(id,名前,値,最小,最大,刻み,変えた時,終わり),colorRow,snap,done()=値を反映,live()=動かしている間,redo()=欄を作り直す,used(id)=その画像を使う保存の数,home()=構図どおりに見る,cam=写真のカメラが入っている時だけ、その欄を開く関数,line:{on,set(v)}} */
export function bgPane(st,K){const{el}=K,b=isBg(st.b)?st.b:null,L=[],g=b?.k=='img'?photo.get(b.img)?.guess:null,
 put=n=>{K.snap();if(st.b&&!n)last=st.b;if(n)st.b=n;else delete st.b;K.done();K.redo()},base=()=>b||last||{...BG0};
 // 選ぶ
 const pick=(k,name,src,on,f)=>{const e=el('button',{title:name,onclick:f},src?el('img',{src,alt:'',loading:'lazy'}):el('i',{}),name);e.dataset.k=k;e.setAttribute('aria-pressed',on);return e};
 const grid=el('div',{className:'grid bgs',id:'bgs'},pick('','なし','',!b,()=>b&&put(null)),...Object.entries(SCENES).map(([k,s])=>pick(k,s.name,`bg/${k}.jpg`,b?.k==k,()=>put(pickBg(base(),k)))));
 const input=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',id:'bgfile',hidden:true});input.onchange=async()=>{const f=input.files?.[0];if(!f)return;wait=true;note='画像を読み込んでいます';K.redo();try{const r=await photo.add(f);note=r.kept?'':`${r.why}今開いている間だけ使えます。開き直すと消えます。`;files=null;wait=false;use(r.id)}catch(e){wait=false;note=e.message;K.redo()}};
 const use=async id=>{const c=await photo.need(id),n={...base(),k:'img',img:id};if(!c)return;put(autoBg(n,c.guess))};
 L.push(el('h3',{textContent:'背景を選ぶ'}),grid,el('div',{className:'row'},el('button',{id:'bgadd',textContent:wait?'読み込み中':'手持ちの画像を読み込む',disabled:wait,onclick:()=>input.click()}),input));
 if(note)L.push(el('p',{className:'note',id:'bgnote',role:'status',textContent:note}));
 if(b?.k=='img'&&photo.gone(b.img))L.push(el('p',{className:'err',id:'bgmiss',textContent:'この設定で使っていた画像が見つかりません。もう一度読み込むか、別の背景を選んでください。'}));
 const box=el('div',{className:'grid bgs',id:'bgfiles'});L.push(box);const fill=()=>{box.replaceChildren(...files.map(f=>{const n=K.used(f.id),on=b?.img==f.id&&b.k=='img';return el('div',{className:'bf'},pick(f.id,on?'使用中':n?`保存 ${n}件で使用`:'',f.src,on,()=>use(f.id)),...(on||n?[]:[el('button',{className:'x',textContent:del==f.id?'消す？':'消す',onclick:async()=>{if(del!=f.id){del=f.id;return fill()}del='';try{await photo.remove(f.id);files=files.filter(x=>x!=f);note=''}catch{note='画像を消せませんでした。'}K.redo()}})]))}));box.hidden=!files.length};if(files)fill();else{box.hidden=true;photo.list().then(l=>{files=l;if(box.isConnected!==false)fill()})}
 L.push(el('p',{className:'note',textContent:'画像は、あなただけが見られるこのページの中に置きます。写真に付いた撮影場所などの情報は残しません。'}));
 if(!b)return L;
 // 合わせる
 const P=ks=>ks.map(([k,n,lo,hi,s,e])=>{const r=K.slider('b-'+k,n,b[k],lo,hi,s,v=>{b[k]=v;K.live()},()=>{K.done()});if(e)r.firstChild.append(el('small',{textContent:`小さいほど${e[0]}`}));return r}),t=tone(b,g),col=(k,n)=>K.colorRow('b-'+k,b[k]||t[k],v=>{b[k]=v},n,['背景に合わせる',!!b[k]]);
 L.push(el('div',{className:'row'},el('button',{id:'bgauto',className:'go',textContent:'自動で合わせる',onclick(){put(autoBg(b,g))}})),el('p',{className:'note',textContent:b.k=='img'?'画像の明るい側と、色の平均から見積もります。写真の光を正しく測る物ではないので、ずれた時は下のつまみで直してください。':'光の向きと色を、この背景の光に合わせます。'}),
  ...(K.cam?[el('h3',{textContent:'位置とカメラ'}),el('button',{className:'dr',id:'bgcam',onclick:K.cam},el('b',{textContent:'カメラ'}),el('span',{textContent:'「写真のカメラ」が入っているので、画角、体の位置、向きは「カメラ」で変えます'}))]:[el('h3',{textContent:'位置とカメラ'}),el('div',{className:'row'},el('button',{id:'bghome',textContent:'構図どおりに見る',onclick:K.home}),(()=>{const e=el('button',{id:'bgline',textContent:'地面の線を出す',onclick(){K.line.set(!K.line.on);K.redo()}});e.setAttribute('aria-pressed',K.line.on);return e})()),...P(BG_P.place),el('p',{className:'note',textContent:'地面の線は、地面がずっと遠くで空とぶつかる高さです。線を画像の地平線に合わせると、床と足がそろいます。カメラの高さもこれで決まります。'})]),
  el('h3',{textContent:'背景の絵'}),...(b.k=='img'?P(BG_P.pic):b.k=='plain'?[K.colorRow('b-col',b.col,v=>{b.col=v},'背景の色')]:P(BG_P.rot)),...P(BG_P.look),
  el('h3',{textContent:'光'}),...P(BG_P.light),col('kc','光の色'),col('sc','影の色'),el('p',{className:'note',textContent:'背景がある間は、「影」の光の向きのかわりに、ここの向きを使います。'}),
  el('h3',{textContent:'なじませる'}),...P(BG_P.blend),el('h3',{textContent:'足元の影'}),...P(BG_P.foot),
  el('div',{className:'row'},el('button',{id:'bgreset',textContent:'背景の値を初期に戻す',onclick(){put(autoBg({...pickBg({...BG0,img:b.img},b.k)},g))}})));
 return L}
