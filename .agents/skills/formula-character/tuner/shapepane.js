// 「形」の欄: 目と口。値は st.s.face、計算は shape.js。画面の部品は app.js から受け取る。
import {F,FACE0,EYE_P,MOUTH_P,SECS,COL,BLUSH,PLACE,get,put,bases,baseOf,sameEye,sameMouth,copyEye,copyMouth} from './shape.js';
import {SET} from './model.js';
const OF=n=>SET.face?.parts[n];
let side='b';const sec={};
const box={eye:[1110,1060,500,350],mouth:[844,1640,360,252],face:[380,960,1288,902]};
/** 小さな見本の絵 */
export function mini(el,f,w='face',W=150){const b=box[w],c=el('canvas',{width:W,height:Math.round(W*b[3]/b[2])}),g=c.getContext('2d'),k=W/b[2];g.setTransform?.(k,0,0,k,-b[0]*k,-b[1]*k);if(g.setTransform)F.drawFace(g,f);return c}
export const hasShape=n=>!!OF(n);
/** ui: {el,snap,live(),done(),seg,redo(),faces()} → 並べる要素の列 */
export function shapePane(n,f,{el,snap,live,done,seg,redo,faces}){const[w,first]=OF(n),cur=sec[n]??=first,S=SECS[w],out=[];
 const row=d=>{const[k,name,a,b,stp,mul,ends]=d,g=w=='mouth'||/^m[xy]$/.test(k)?'m':k=='blush'?'c':'e';
  if(Array.isArray(a))return el('div',{className:'pickrow'},el('span',{textContent:name}),seg(name,a.map((t,i)=>[i,t]),Math.round(get(f,g,k,side)),i=>{put(f,g,k,i,side);setTimeout(redo)}));
  const off={gap:260,ey:1275,my:1752}[k]||0,show=v=>Math.round((v-off)*(mul||1))||0,o=el('output',{textContent:show(get(f,g,k,side))}),i=el('input',{type:'range',id:'s-'+k,min:a,max:b,step:stp,value:get(f,g,k,side)});let fst=true;
  i.oninput=()=>{if(fst){snap();fst=false}put(f,g,k,+i.value,side);o.textContent=show(get(f,g,k,side));live()};i.onchange=()=>{fst=true;done()};return el('label',{className:'sl',htmlFor:i.id},el('span',{},name,...(ends?[el('small',{textContent:`${ends[0]} ↔ ${ends[1]}`})]:[])),i,o)};
 const color=([k,name])=>{const i=el('input',{type:'color',id:'s-'+k,value:f.c[k]||SET.face.colors?.[k]||get(f,'c',k)});let fst=true;i.oninput=()=>{if(fst){snap();fst=false}put(f,'c',k,i.value);live()};i.onchange=()=>{fst=true;done()};return el('div',{className:'row'},el('label',{htmlFor:i.id,textContent:name}),i,el('button',{textContent:'元の色',onclick(){snap();if(SET.face.map)put(f,'c',k,F.COLOR0[k]);else delete f.c[k];done();redo()}}))};
 const grid=(list,key,same,copy)=>el('div',{className:'grid'},...list.map(b=>{const q=el('button',{onclick(){snap();copy(f,b.f);done();redo()}},mini(el,b.f,key),el('span',{textContent:!SET.face.map&&b.id==FACE0[w]?ORG:b.n}));q.setAttribute('aria-pressed',same(f,b.f));return q}));
 const own=w!='cheek'&&!SET.face.map&&(w=='eye'?sameEye:sameMouth)(f,FACE0),ORG='元の'+(w=='eye'?'目':'口');
 if(w=='place'){let any=0;for(const[t,v,L]of PLACE){out.push(el('h4',{textContent:t}));if(!SET.face.map&&(v=='eye'?sameEye:sameMouth)(f,FACE0)){out.push(el('p',{className:'note',textContent:`モデルに付いている${v=='eye'?'目と眉':'口'}は、そのままでは動かせません。${v=='eye'?'目':'口'}の「ベース」でほかの形を選ぶと、動かせます。`}));continue}if(t=='目')out.push(seg('動かす目',[['b','両目'],['l','画面の左だけ'],['r','画面の右だけ']],side,k=>{side=k;setTimeout(redo)}));any=1;out.push(...L.map(row))}
  if(any)out.push(el('div',{className:'row'},el('button',{textContent:'位置を元に戻す',onclick(){snap();for(const[,v,L]of PLACE)for(const[k]of L)if(v=='eye'){for(const q of[f.e,f.l,f.r])delete q[k]}else delete f.m[k];done();redo()}})));return out}
 if(S.length>1)out.push(el('div',{className:'chips in',id:'secs'},...S.map(([k,t])=>{const b=el('button',{textContent:t,onclick(){sec[n]=k;redo()}});b.setAttribute('aria-pressed',k==cur);return b})));
 if(cur=='base'||cur=='mbase'){const key=w,same=w=='eye'?sameEye:sameMouth,copy=w=='eye'?copyEye:copyMouth,B=baseOf(f,w);out.push(el('p',{className:'note',textContent:own?`${ORG}: モデルに付いている${w=='eye'?'目':'口'}です。ほかの形を選ぶと、細かい値を変えられます。`:`${B.n}: ${B.d}`}),grid(bases(w),key,same,copy));
  const L=faces();if(L.length)out.push(el('h4',{textContent:'保存した顔から'}),grid(L.map(x=>({n:x.name,f:x.f})),key,same,copy))}
 else if(own)out.push(el('p',{className:'note',textContent:`${ORG}のままでは、ここの値は変えられません。「ベース」でほかの形を選んでください。`}));
 else if(cur=='blush')out.push(row(BLUSH));
 else{if(w=='eye')out.push(seg('動かす目',[['b','両目'],['l','画面の左だけ'],['r','画面の右だけ']],side,k=>{side=k;setTimeout(redo)}));out.push(...(w=='eye'?EYE_P:MOUTH_P)[cur].map(row),...(COL[cur]||[]).map(color))}
 if(w!='cheek')out.push(el('div',{className:'row'},el('button',{textContent:w=='eye'?SET.face.map?'目を今の少女Vに戻す':'元の目に戻す':SET.face.map?'口を今の少女Vに戻す':'元の口に戻す',onclick(){snap();(w=='eye'?copyEye:copyMouth)(f,FACE0);done();redo()}})));
 else out.push(el('div',{className:'row'},el('button',{textContent:'元に戻す',onclick(){snap();put(f,'c','blush',F.COLOR0.blush);done();redo()}})));
 return out}
