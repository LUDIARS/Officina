// 「髪の細部」の形の欄: 場所ごと(前髪、左右の横髪、後ろ髪、結んだ髪)と、束1本ずつ。値の出し入れは form.js、画面の部品は app.js から受け取る。
import {SET} from './model.js';
import {areas,touched,value,put,setLock,anotherLock,lockKeys} from './form.js';
import {groupPane} from './formpane.js';
const ui0={area:'',lock:'',on:false};let seen='';
/** 今の形にある束。髪型や束の数を変えて、形を作り直すと変わる */
const locks=()=>SET.live?.r?.locks||[],key=()=>SET.id+locks().map(l=>l.id).join();
/** 形を作り直した後に呼ぶ。束の顔ぶれが欄と違えば true(欄を作り直す) */
export const stale=()=>ui0.on&&seen!=key();
/** 欄を離れた時 */
export const closeHair=()=>{ui0.on=false};
/** 束を選べる欄を開いているか */
export const lockOn=()=>ui0.on;
/** 今選んでいる束(無ければ null) */
export const lockNow=()=>ui0.on&&ui0.lock?locks().find(l=>l.id==ui0.lock)||null:null;
/** 今選んでいる束の、印を出す場所(無ければ null) */
export function lockMark(){if(!ui0.on||!ui0.lock)return null;const l=locks().find(l=>l.id==ui0.lock);return l?{at:[l.mid[0],l.mid[1]+(SET.live.r.lift||0),l.mid[2]],text:'この束',piece:l.piece,id:SET.live.r.pieces.find(p=>p.name==l.piece)?.aux[l.from*4+2]??-1}:null}
/** モデルの髪を押した所(静止姿勢の位置)に一番近い、開いている場所の束を選ぶ */
export function tapLock(at){const r=SET.live?.r;if(!ui0.on||!at||!r)return false;const y=at[1]-(r.lift||0);let b=null,d=.06;for(const l of locks()){const p=r.pieces.find(p=>p.name==l.piece);if(!p||!ui0.list.includes(l.area))continue;for(let i=l.from;i<l.from+l.count;i+=2){const e=Math.hypot(p.pos[i*3]-at[0],p.pos[i*3+1]-y,p.pos[i*3+2]-at[2]);if(e<d){d=e;b=l}}}if(!b)return false;ui0.area=b.area;ui0.lock=b.id;return true}
/** gs: この部位の場所の組 ['area.left','area.right'] */
export function hairDetail(gs,x,ui){const{el,redo,snap,done}=ui,A=areas(x).filter(a=>gs.includes('area.'+a[0]));if(!A.length)return[];ui0.list=A.map(a=>a[0]);if(!ui0.list.includes(ui0.area)){ui0.area=A[0][0];ui0.lock=''}ui0.on=true;seen=key();
 const g='area.'+ui0.area,own=Object.keys(x[g]||{}).length>0,L=locks().filter(l=>l.area==ui0.area),out=[],go=(a,l='')=>{ui0.area=a;ui0.lock=l;redo()},dot=g=>touched(x,g).length?' ◆':'';
 if(A.length>1){const d=el('div',{className:'seg',role:'group',ariaLabel:'場所'},...A.map(([k,n])=>{const b=el('button',{textContent:n+dot('area.'+k),onclick:()=>go(k)});b.setAttribute('aria-pressed',k==ui0.area);return b}));d.id='hairarea';out.push(d)}
 const note=()=>out.push(el('p',{className:own?'own on':'own',textContent:own?'◆ この場所だけの値です。「髪全体」を変えても、ここは変わりません。':'「髪全体」に従っています。束の形を変えると、この場所だけの値になります。'}),...groupPane(g,x,ui));
 if(!L.length){note();out.push(el('p',{className:'note',textContent:'この髪型では、ここは1枚にまとめて結ぶので、束を1本ずつ選べません。'}));return out}
 if(ui0.lock&&!L.some(l=>l.id==ui0.lock))ui0.lock='';
 const i=L.findIndex(l=>l.id==ui0.lock),step=d=>go(ui0.area,L[(i+d+L.length)%L.length].id),s=el('select',{id:'hairlock',ariaLabel:'束'},el('option',{value:'',textContent:`束を全部まとめて（${L.length}本）`,selected:i<0}),...L.map((l,k)=>el('option',{value:l.id,textContent:`${k+1}本目だけ${/^add/.test(l.id)?'（足した束）':''}${dot('lock.'+l.id)}`,selected:l.id==ui0.lock})));s.onchange=()=>go(ui0.area,s.value);
 out.push(el('div',{id:'lockrow'},el('button',{textContent:'◀',ariaLabel:'前の束',onclick:()=>step(i<0?0:-1)}),s,el('button',{textContent:'▶',ariaLabel:'次の束',onclick:()=>step(1)})));
 if(i<0){out.push(el('p',{className:'note',textContent:'モデルの髪を押すと、束を1本ずつ選べます。'}));note()}
 else{const l=L[i],gl='lock.'+l.id;setLock(l);out.push(el('p',{className:'own on',textContent:'青い束だけを変えます。ほかの束は変わりません。'}),...groupPane(gl,x,ui),el('div',{className:'row'},el('button',{textContent:'この束を写して足す',onclick(){snap();const id=anotherLock(x,l);done();go(ui0.area,id)}}),el('button',{textContent:'この束を消す',onclick(){snap();setLock(l);if(/^add/.test(l.id))delete x[gl];else put(x,gl,'off',true);done();go(ui0.area)}})))}
 const all=lockKeys(x),gone=all.filter(k=>x[k].off===true);if(gone.length)out.push(el('div',{className:'row'},el('button',{textContent:`消した束を全部戻す（${gone.length}）`,onclick(){snap();for(const k of gone)put(x,k,'off',false);done();redo()}})));
 if(all.length)out.push(el('div',{className:'row'},el('button',{textContent:`束ごとの変更を全部やめる（${all.length}）`,onclick(){snap();for(const k of all)delete x[k];done();go(ui0.area)}})));
 return out}
