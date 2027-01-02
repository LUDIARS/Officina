// 「形」の欄: 数式で作る形(髪の花、ブローチ、数式モデルの体や服)のつまみ。値は st.m、計算は form.js。画面の部品は app.js から受け取る。
import {SET,byN} from './model.js';
import {hairDetail} from './hairpane.js';
import {need,ready,items,value,put,use,touched,wipe} from './form.js';
/** 部位の番号 → 出す組の列 */
export const groupsAt=n=>SET.form?.at?.[n]||null;
const open={};
/** ui: {el,snap,live(),done(),seg,redo()} */
export function formPane(n,st,ui){const{el,redo}=ui,x=st.m,gs=groupsAt(n);
 if(!ready()){need().then(redo,()=>{const p=document.querySelector('#fload');if(p)p.textContent='形の部品を読み込めませんでした。通信を確かめて、もう一度この部位を押してください。'});return[el('p',{className:'note',id:'fload',textContent:'形の部品を読み込み中'})]}
 const A=gs.filter(g=>g.startsWith('area.')),skip=new Set(A.flatMap(g=>(items(x,g)?.items||[]).map(i=>i.k))),out=gs.flatMap(g=>{if(A.includes(g))return g==A[0]?hairDetail(A,x,ui):[];const own=g.startsWith('own.')&&SET.form.own?.[g.slice(4)];return own&&!SET.form.values?ownPane(g,own,x,ui):groupPane(g,x,ui,gs.length>1,skip)});
 return out.length?out:[el('p',{className:'note',textContent:A.includes('area.tail')?'今の髪型には、結んだ髪がありません。「髪全体」で結ぶ髪型にすると、ここで変えられます。':'今の形では、ここで変えられる項目がありません。'})]}
/** 元の形がある専用の部品 */
function ownPane(g,own,x,ui){const{el,seg,redo}=ui,u=use(x,g.slice(4)),s=seg(own.name,[['now','元の形'],['form','形を選ぶ'],['off','外す']],u,k=>{const q=x[g]??={};k=='now'?delete q.use:q.use=k;if(!Object.keys(q).length)delete x[g];setTimeout(redo)});s.id='own-use';
 return[s,...(u=='form'?groupPane(g,x,ui):[el('p',{className:'note',textContent:u=='now'?'三面図から作った元の形です。「形を選ぶ」で、台の形や大きさを変えられます。':`${own.name}を外しています。`})])]}
export function groupPane(g,x,{el,seg,snap,live,done,redo},head,skip){const G=items(x,g);if(!G)return[];const L=G.items.filter(i=>(i.k!='on'||SET.form.values)&&!skip?.has(i.k));if(!L.length)return[];const main=L.filter(i=>G.main.includes(i.k)).sort((a,b)=>G.main.indexOf(a.k)-G.main.indexOf(b.k)),on=L.filter(i=>i.k=='on'),rest=L.filter(i=>!main.includes(i)&&!on.includes(i));
 const set=(k,v)=>put(x,g,k,v),id=k=>`m-${g.replace(/[./]/g,'-')}-${k}`;
 /* 前髪と横髪が1つの番号のモデルでは、見出しで分かれる */const row=i=>{const v=value(x,g,i.k);
  if(i.t=='b')return el('div',{className:'pickrow'},el('span',{textContent:i.l}),seg(i.l,[[true,'あり'],[false,'なし']],v,k=>{set(i.k,k);setTimeout(redo)}));
  if(i.t=='c'){const O=Object.entries(i.v).filter(([k])=>!SET.form.skip?.[g+'.'+i.k]?.includes(k));if(O.length<=3)return el('div',{className:'pickrow'},el('span',{textContent:i.l}),seg(i.l,O,String(v),k=>{set(i.k,i.num?+k:k);setTimeout(redo)}));
   const s=el('select',{id:id(i.k)},...O.map(([k,t])=>el('option',{value:k,textContent:t,selected:k==String(v)})));s.onchange=()=>{snap();set(i.k,i.num?+s.value:s.value);done();redo()};return el('div',{className:'pickrow'},el('label',{htmlFor:s.id,textContent:i.l}),s)}
  if(i.t=='col'){const c=el('input',{type:'color',id:id(i.k),value:v||'#5a4038'});let f=true;c.oninput=()=>{if(f){snap();f=false}set(i.k,c.value);live()};c.onchange=()=>{f=true;done()};return el('div',{className:'row'},el('label',{htmlFor:c.id,textContent:i.l}),c)}
  const show=q=>i.pc?Math.round(q*100)+'%':i.f?Math.round(q*i.f*10)/10+(i.unit||''):(Math.round(q*1000)/1000)+(i.unit||''),o=el('output',{textContent:show(v)}),r=el('input',{type:'range',id:id(i.k),min:i.a,max:i.b,step:i.s,value:v});let f=true;
  r.oninput=()=>{if(f){snap();f=false}set(i.k,+r.value);o.textContent=show(+r.value);live()};r.onchange=()=>{f=true;done()};
  return el('label',{className:'sl',htmlFor:r.id},el('span',{},i.l,...(i.ends?[el('small',{textContent:`${i.ends[0]} ↔ ${i.ends[1]}`})]:[])),r,o)};
 const none=g=='flower'&&value(x,g,'kind')=='none',out=[...(head?[el('h3',{textContent:G.name})]:[]),...on.map(row),...(none?main.slice(0,1):main).map(row)];
 if(!none&&rest.length){const d=el('details',{className:'owns',open:!!open[g],ontoggle(e){open[g]=e.target.open}},el('summary',{textContent:`細かい調整（${rest.length}）`}),...rest.map(row));out.push(d)}
 if(!none&&touched(x,g).length)out.push(el('div',{className:'row'},el('button',{textContent:g.startsWith('area.')?'この場所を「髪全体」と同じに戻す':g.startsWith('lock.')?'この束の変更をやめる':`${G.name}を初期に戻す`,onclick(){snap();wipe(x,g);done();redo()}})));
 if(none)out.push(el('p',{className:'note',textContent:'花の種類を選ぶと、付ける位置や大きさを変えられます。'}));else if(g=='flower'||g.startsWith('own.'))out.push(el('p',{className:'note',textContent:'色は「質感」で変えられます。'}));
 return out}
/** 「髪全体」の形 */
export function formHair(st,ui){if(!ready()){need().then(ui.redo,()=>{});return[ui.el('p',{className:'note',textContent:'形の部品を読み込み中'})]}const L=SET.form.hair.filter(g=>items(st.m,g)?.items.length);return L.flatMap(g=>groupPane(g,st.m,ui,L.length>1))}
/** 「全体」の形: 出してよい組を全部、たたんで並べる */
export function formAll(st,ui){const{el,redo}=ui;if(!ready()){need().then(redo,()=>{});return[el('p',{className:'note',textContent:'形の部品を読み込み中'})]}
 const changed=g=>touched(st.m,g).length>0,any=Object.keys(st.m).length;
 let hz=0;return[...SET.form.all.flatMap(g=>{if(/^(hair\/|area\.)/.test(g))return hz++?[]:[el('button',{className:'dr',id:'tohair',onclick:()=>ui.hair?.()},el('b',{textContent:'髪'}),el('span',{textContent:'「髪全体」と「髪の細部」で変えます'}))];if(g=='glasses'&&(!st.s.glasses.on||st.s.glasses.id!='now'))return[];const G=items(st.m,g);if(!G?.items.length)return[];const k='*'+g,d=el('details',{className:'owns',open:!!open[k]}),box=el('div'),fill=()=>{if(!box.firstChild)box.append(...groupPane(g,st.m,ui))};d.append(el('summary',{},el('span',{textContent:G.name}),...(changed(g)?[el('em',{textContent:'変更あり'})]:[])),box);if(open[k])fill();d.ontoggle=()=>{open[k]=d.open;if(d.open)fill()};return[d]}),
  ...(any?[el('div',{className:'row'},el('button',{id:'formreset',textContent:'形を全部初期に戻す',onclick(){ui.snap();st.m={};ui.done();redo()}}))]:[])]}
