// 「言葉で調整」の欄。文章と答えの検査は talk.js、つまみの台帳は knobs.js、値の反映は app.js。Claude を呼ぶのは「送る」を押した時だけ。
import {SET,byN} from './model.js';
import {prompt,read,apply,aboutBust,NOBUST,FAIL,gone} from './talk.js';
const logs={},draft={};let S=null,ask0=null,dead='',busy=null,msg='',pic=true,tick=0;
const log=()=>logs[SET.id]??=[];
/** 開いた時に1回だけ、ページから Claude を使えるかを確かめる */
function link(redo){if(ask0)return;ask0=(async()=>{try{S=await Promise.race([Promise.resolve(globalThis.claude?.use?.('sample')??null),new Promise(r=>setTimeout(()=>r(null),65000))]);if(S?.limits){const l=await S.limits().catch(()=>null);if(l&&!l.images)pic=null}}catch{S=null}if(!S)dead='この表示では、ページから Claude を使えません。claude.ai で開いたこのページで使えます。';redo()})()}
/** モデルを替えた時や、送っている途中で閉じた時 */
export const stopTalk=()=>{busy?.ac.abort()};
export const talking=()=>!!busy;
/** U={el, K:つまみの係, P:塗りの表, st():今の値, sel():選んでいる所, put(新しい値, 前の値)=反映して控える, same(a,b), diff(a,b)=変わった所の列, pics()=画像の列, open(行)=その部位のつまみへ, redo(), close()} */
export function talkPane(U){const{el,redo}=U;link(redo);const L=log(),p=byN[U.sel()],where=U.sel()==-1?'髪全体':p?`${p.n} ${p.name}`:'全体',last=L[L.length-1],out=[];
 const box=el('textarea',{id:'say',rows:2,maxLength:600,placeholder:'例: 髪をもう少し短くして、靴のつやを強く',value:draft[SET.id]||'',ariaLabel:'調整してほしい事'});box.oninput=()=>{draft[SET.id]=box.value;send.disabled=!!busy||!S||!box.value.trim()};
 box.onkeydown=e=>{if(e.key=='Enter'&&(e.metaKey||e.ctrlKey)&&!e.isComposing){e.preventDefault();run(box.value)}};
 const send=el('button',{id:'send',className:'go',textContent:'送る',disabled:!!busy||!S||!(draft[SET.id]||'').trim(),onclick:()=>run(box.value)});
 const run=async t=>{t=String(t).trim();if(!t||busy||!S)return;msg='';if(aboutBust(t)){msg=NOBUST();return redo()}
  const ac=new AbortController(),id=SET.id,me=busy={ac,t0:Date.now(),q:t};redo();let pics=null;try{if(pic)pics=await U.pics().catch(()=>null);if(!pics?.length)pics=null;
   const txt=prompt({K:U.K,st:U.st(),sel:U.sel(),P:U.P,ask:t,past:log().slice(-6),pic:!!pics});if(ac.signal.aborted)throw{code:'cancelled'};const ans=read(await S.json(txt,{cache:false,signal:ac.signal,...(pics?{images:pics}:{})}));
   if(busy!=me||SET.id!=id)return;if(!ans)throw{code:'invalid_json'};const a=U.st(),r=apply(U.K,a,ans.set),rows=r.rows,L2=rows.length?U.diff(a,r.st):[];
   if(rows.length)U.put(r.st,a);log().push({q:t,say:ans.say,rows,bad:r.bad,L:L2,a,b:U.st()});if(draft[id]==box.value||draft[id]?.trim()==t)draft[id]='';if(!rows.length&&!ans.say)msg='変えられる所が見つかりませんでした。言い方を変えてください。'}
  catch(e){const c=e?.name=='AbortError'?'cancelled':e?.code||'';if(busy==me){msg=(c=='rate_limited'&&e.reason!='usage_limit'?'続けて押しすぎたようです。少しおいて、もう一度押してください。':FAIL[c])||'うまくいきませんでした。もう一度押してください。';if(gone(c)){S=null;dead=msg;msg=''}if(c!='cancelled')console.warn('言葉での調整',c,e?.message||e)}}
  finally{if(busy==me){busy=null;redo()}}};
 out.push(el('div',{className:'row'},el('h2',{textContent:'言葉で調整',style:'flex:1;margin:0'}),el('button',{id:'closetalk',textContent:'閉じる',onclick:U.close})),el('p',{className:'note',id:'saywhere',textContent:`今選んでいる所: ${where}。ほかの部位は、名前を書けば変えられます。`}),box);
 if(busy){const s=el('span',{id:'think',role:'status',textContent:'考えています'});clearInterval(tick);tick=setInterval(()=>{if(!busy)return clearInterval(tick);const e=document.querySelector('#think');if(e)e.textContent=`考えています ${Math.round((Date.now()-busy.t0)/1000)}秒`},1000);out.push(el('div',{className:'row'},s,el('button',{id:'stopsay',textContent:'止める',onclick(){busy?.ac.abort();busy=null;msg=FAIL.cancelled;redo()}})))}
 else{const more=last&&last.rows.length&&!last.off&&S?['もう少し弱く','もっと強く'].map(t=>el('button',{className:'again',textContent:t,onclick:()=>run(t)})):[];out.push(el('div',{className:'row'},send,...more))}
 if(pic!==null){const c=el('input',{type:'checkbox',id:'saypic',checked:pic,disabled:!!busy});c.onchange=()=>{pic=c.checked};out.push(el('label',{className:'ck',htmlFor:'saypic'},c,el('span',{textContent:'今の見た目の画像も見せる（読み込んだ背景の写真は写しません）'})))}
 if(!S)out.push(el('p',{className:dead?'err':'note',id:'saydead',textContent:dead||'Claude につないでいます'}));
 if(msg)out.push(el('p',{className:'err',id:'saymsg',role:'status',textContent:msg}));
 out.push(el('p',{className:'note',textContent:'「送る」を押すたびに、あなたの Claude の使用量を少し使います。押さない限り、動きません。'}));
 [...L].reverse().forEach((h,i)=>{const d=el('div',{className:'said'+(h.off?' off':'')});d.append(el('b',{className:'q',textContent:h.q}));if(h.say)d.append(el('p',{className:'a',textContent:h.say}));
  const sw=v=>/^#[0-9a-f]{6}$/i.test(v)?[el('i',{className:'swt',style:`background:${v}`})]:[],R=(h.L.length?h.L:h.rows.map(r=>['',r.n,String(r.x),String(r.y),0,''])),row=([g,n,x,y,no,tab])=>el('button',{className:'dr',onclick:()=>U.open(no,tab)},el('b',{textContent:(g?g+' ':'')+n}),el('span',{},...sw(x),x,' → ',...sw(y),el('strong',{textContent:y})));
  if(R.length)d.append(...R.slice(0,i?0:12).map(row),...(R.length>(i?0:12)?[el('details',{},el('summary',{textContent:i?`変わった所 ${R.length}`:`ほか ${R.length-12}か所`}),...R.slice(i?0:12).map(row))]:[]));
  if(h.bad.length)d.append(el('p',{className:'note bad',textContent:(()=>{const N=h.bad.filter(b=>b.n),m=h.bad.length-N.length;return`使わなかった値: ${[...N.slice(0,5).map(b=>`${b.n}（${b.why}）`),...(N.length>5?[`ほか${N.length-5}`]:[]),...(m?[`このモデルや今の塗りでは使えない項目 ${m}つ`]:[])].join('、')}`})()}));
  if(h.off)d.append(el('p',{className:'note',textContent:'元に戻しました'}));
  else if(!i&&h.rows.length){const same=U.same(U.st(),h.b);d.append(el('div',{className:'row'},el('button',{id:'unsay',className:'go',textContent:'まとめて元に戻す',disabled:!!busy,onclick(){h.off=true;U.put(h.a,U.st(),1);redo()}}),...(same?[]:[el('small',{textContent:'この後につまみで変えた所も、一緒に戻ります。'})])))}
  out.push(d)});
 return out}
