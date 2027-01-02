// 眼鏡の形: 部品(glasses.js)を使うときだけ読み込み、今のモデルの顔(SET.fit)に合わせる。、値 {id,p} から形を作り、「形」の欄を出す
import {SET} from './model.js';
let X=null,load=null;
export const ready=()=>!!X;
export const need=()=>load??=import('./glasses.js').then(()=>X=globalThis.Glasses).catch(e=>{load=null;throw e});
/** 値から形。今の眼鏡なら null */
export function make(g){const b=X.make(g,SET.fit),k=SET.fit.scale||1;if(!b||k==1)return b;const up=m=>({...m,pos:m.pos.map(v=>v*k)});return{...b,glasses:up(b.glasses),lens:up(b.lens),more:b.more?.map(q=>({...q,mesh:up(q.mesh)})),anchors:b.anchors&&Object.fromEntries(Object.entries(b.anchors).map(([n,p])=>[n,p.map(v=>v*k)]))}} // scale: 顔の大きさに合わせて眼鏡ごと拡大する
const KINDSOF=[['女性用',b=>b.s=='女性用'],['フレームレス',b=>b.s=='フレームレス'],['細い枠',b=>!b.s&&b.id!='now'],['今の眼鏡',b=>b.id=='now']],sec={},FIRST=['base','枠','橋とつる','レンズ'],at=n=>SET.glassNo.indexOf(n);
export const hasGlasses=n=>at(n)>=0;
const val=(g,k)=>X.params(g.id,g.p)[k];
function put(g,k,v){g.p[k]=v;const c=X.clean(g);g.id=c.id;g.p=c.p}
function thumb(el,b,g){if(!b)return el('img',{src:'glasses.png',alt:'',draggable:false});const W=180,H=84,c=el('canvas',{width:W,height:H}),t=c.getContext('2d'),k=W/158,cy=SET.fit.eyeY*1000;if(t.setTransform)X.draw2d(t,X.params(g.id,g.p),b,(x,y)=>[W/2+x*k,H/2-(y-cy)*k],k);return c}
export function glassesPane(n,g,{el,snap,live,done,seg,redo,plain}){const sim=!!SET.form?.values,none=sim&&g.id=='now'&&plain?.(),own=SET.ownGlasses||sim; // 数式版の「今の眼鏡」= つまみで作る10種。形が「なし」なら、外しているのと同じ
 const mat=()=>{g.m=g.id=='now'||val(g,'mt')>=.5?1:0},cur=sim&&g.id=='now'?'base':sec[n]??=FIRST[at(n)],out=[];
 if(!X){need().then(redo,()=>{const p=document.querySelector('#gload');if(p)p.textContent='眼鏡の部品を読み込めませんでした。通信を確かめて、もう一度この部位を押してください。'});return[el('p',{className:'note',id:'gload',textContent:'眼鏡の形を読み込み中'})]}
 out.push(seg('眼鏡',[[1,'掛ける'],[0,'外す']],g.on&&!none?1:0,k=>{g.on=k;if(k&&none){g.id='w_brow';g.p={};mat()}setTimeout(redo)}));if(!g.on||none)return out;
 const ps=X.PARAMS.filter(p=>!p.fine||X.byId(g.id).p?.kd),S=['base',...new Set(ps.map(p=>p.g))];if(!S.includes(cur)){sec[n]='base';setTimeout(redo)}
 if(!(sim&&g.id=='now'))out.push(el('div',{className:'chips in',id:'secs'},...S.map(k=>{const b=el('button',{textContent:k=='base'?'ベース':k,onclick(){sec[n]=k;redo()}});b.setAttribute('aria-pressed',k==cur);return b})));
 if(cur=='base'){const B=X.byId(g.id);out.push(el('p',{className:'note',textContent:sim&&g.id=='now'?'数式の眼鏡: 下のつまみで形を変えられます。':`${B.n}: ${B.d}`}),...KINDSOF.filter(([,f])=>own&&!(sim&&plain?.())||!f({id:'now'})).flatMap(([t,f])=>[el('h4',{textContent:sim&&t=='今の眼鏡'?'つまみで作る':t}),el('div',{className:'grid gl'},...X.LIST.filter(b=>b.id!='none'&&f(b)&&(b.id!='now'||own)).map(b=>{const f={id:b.id,p:{}},q=el('button',{onclick(){snap();g.id=b.id;g.p={};mat();done();redo()}},...(sim&&b.id=='now'?[]:[thumb(el,make(f),f)]),el('span',{textContent:sim&&b.id=='now'?'数式の眼鏡（10種）':b.n}));q.setAttribute('aria-pressed',g.id==b.id);return q}))]));return out}
 if(g.id=='now'&&sim)return out;if(g.id=='now')return out.concat(el('p',{className:'note',textContent:'今の眼鏡は、ここの値を変えられません。「ベース」でほかの形を選ぶと変えられます。'}));
 for(const d of ps.filter(p=>p.g==cur)){const v=val(g,d.id);
  if(d.opts)out.push(el('div',{className:'pickrow'},el('span',{textContent:d.n}),seg(d.n,d.opts.map((t,i)=>[i,t]),Math.round(v),i=>{put(g,d.id,i);if(d.id=='mt')mat();setTimeout(redo)})));
  else if(d.color){const i=el('input',{type:'color',id:'g-'+d.id,value:v});let f=true;i.oninput=()=>{if(f){snap();f=false}put(g,d.id,i.value);live()};i.onchange=()=>{f=true;done()};out.push(el('div',{className:'row'},el('label',{htmlFor:i.id,textContent:d.n}),i),el('div',{className:'sw'},...d.swatches.map(h=>{const b=el('button',{ariaLabel:`${d.n} ${h}`,onclick(){snap();put(g,d.id,h);done();redo()}});b.style.background=h;b.setAttribute('aria-pressed',h==v);return b})))}
  else{const sh=x=>(+x).toFixed(d.step>=1?0:d.step>=.1?1:2),o=el('output',{textContent:sh(v)}),i=el('input',{type:'range',id:'g-'+d.id,min:d.min,max:d.max,step:d.step,value:v});let f=true;i.oninput=()=>{if(f){snap();f=false}put(g,d.id,+i.value);o.textContent=sh(i.value);live()};i.onchange=()=>{f=true;done()};out.push(el('label',{className:'sl',htmlFor:i.id},el('span',{textContent:d.n+(d.unit?' '+d.unit:'')}),i,o))}}
 out.push(el('div',{className:'row'},el('button',{textContent:'この形の最初の値に戻す',onclick(){snap();g.p={};mat();done();redo()}})));return out}
