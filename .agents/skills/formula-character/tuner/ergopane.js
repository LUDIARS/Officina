// 「Ergo へ書き出す」の欄。今の見た目を1つのファイルにする計算は figout.js(Ergo の担当の部品)。保存値(db)には触らない。
import {big} from './sizepane.js';
const LOCAL={async save({filename,data}){const a=document.createElement('a'),u=URL.createObjectURL(data);a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000)}};
let D=null,asked=false,busy=false,msg='',bad=false,last=null; // last=作り終えて、まだ保存していない物 {name,bytes}
const link=redo=>{if(asked)return;asked=true;(async()=>{try{D=globalThis.claude?.use?await globalThis.claude.use('downloads')??null:LOCAL}catch{D=null}redo()})()};
export const ergoReset=()=>{last=null;msg='';bad=false};
const WHY={declined:'保存をやめました。下のボタンで、もう一度保存できます。',rate_limited:'保存の確認がもう開いています。閉じてから、もう一度押してください。',host_unavailable:'このアプリでは保存できません。パソコンのブラウザで開いてください。',unavailable:'この開き方では保存できません。パソコンのブラウザで開いてください。'};
async function give(redo){if(!last)return;if(!D){msg='この開き方では保存できません。claude.ai をパソコンのブラウザで開いてください。';bad=true;return redo()}
 try{await D.save({filename:last.name,data:new Blob([last.bytes])});msg=`${last.name}（${big(last.bytes.length)}）を保存しました。${last.skip}`;bad=false;last=null}catch(e){bad=true;msg=WHY[e?.code]||'保存できませんでした。下のボタンで、もう一度試せます。'}redo()}
/** K={el, why()=今は書き出せない理由(無ければ ''), make(進み具合を書く関数) → {name,bytes,skipped}, redo()} */
export function ergoBox({el,why,make,redo}){link(redo);const no=why(),p=el('p',{className:bad?'err':'note',id:'ergomsg',role:'status',textContent:msg||no}),b=el('button',{id:'ergo',textContent:busy?'書き出しています':'Ergo へ書き出す',disabled:busy||!!no,async onclick(){const w=why();if(w||busy){msg=w;return redo()}busy=true;bad=false;last=null;msg='準備しています';redo();const say=t=>{msg=t;const e=document.querySelector('#ergomsg');if(e)e.textContent=t};await new Promise(r=>setTimeout(r,60));
   try{const r=await make(say);last={name:r.name,bytes:r.bytes,skip:r.skipped.length?`${r.skipped.join('、')}は入っていません。`:''};say('保存の確認を待っています');busy=false;await give(redo)}catch(e){console.error('書き出し',e);bad=true;msg='書き出せませんでした。画面は元に戻してあります。'}busy=false;redo()}});
 return[el('h3',{textContent:'ゲームへ持って行く'}),el('p',{className:'note',textContent:'今の見た目（形、骨、動き、塗り、線、影、カメラ）を、Ergo が読む1つのファイル（.fig。7〜11 MB）にして保存します。口、まばたき、目線も動かせる形で入ります。数秒かかり、その間は画面が止まります。背景、SDF、ぼけは入りません。この .fig は Ergo 用のファイルです（同じ拡張子のデザインソフトでは開けません）。'}),el('div',{className:'row'},b,...(last&&!busy?[el('button',{id:'ergosave',textContent:'もう一度保存',onclick:()=>give(redo)})]:[])),p]}
