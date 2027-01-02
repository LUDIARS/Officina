// 背景に使う手持ちの画像。向き(縦横)を直して大きさをそろえ、このページの中だけに置く(assets)。画面には触らない。
// 画像そのものは設定の中に入れず、番号(id)だけを持つ。置けない時は、開いている間だけ使う(id が tmp で始まる)。
import {guess} from './bg.js';
const M=new Map(),nap=ms=>new Promise(r=>setTimeout(r,ms));let store,miss=new Set(),busy=new Map();
const phone=Math.min(globalThis.screen?.width||999,globalThis.screen?.height||999)<600,MAX=phone?2048:2560;
/** 置き場所。null=この表示では置けない */
export const ready=(async()=>{try{store=await globalThis.claude?.use?.('assets')??null}catch{store=null}return store})();
export const canKeep=()=>store===undefined?null:!!store;
const url=id=>'/_blob/'+id;
/** 画像 → 大きさをそろえた canvas。光の見積もりも付ける */
function shape(im,w,h){const k=Math.min(1,MAX/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c}
export function look(c){const s=document.createElement('canvas');s.width=48;s.height=32;const g=s.getContext('2d');g.drawImage(c,0,0,48,32);const d=g.getImageData(0,0,48,32).data,L=new Float32Array(48*32*3);for(let i=0;i<48*32;i++)for(let k=0;k<3;k++){const v=d[i*4+k]/255;L[i*3+k]=v<=.04045?v/12.92:((v+.055)/1.055)**2.4}c.guess=guess(L,48,32);return c}
const img=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('画像を開けません'));i.src=src});
/** ファイルを開く。写真に付いた向きの印は、ここで絵に焼き込む(位置情報などの付いた情報は残らない) */
async function open(file){if(globalThis.createImageBitmap)try{const b=await createImageBitmap(file,{imageOrientation:'from-image'}),c=shape(b,b.width,b.height);b.close?.();return c}catch{}
 const u=URL.createObjectURL(file);try{const i=await img(u);return shape(i,i.naturalWidth||i.width,i.naturalHeight||i.height)}finally{URL.revokeObjectURL(u)}}
const WHY={too_large:'画像が大きすぎます。',unsupported_type:'この種類の画像は置けません。',quota_or_state:'画像の置き場所がいっぱいです。使わない画像を消すと置けます。',rate_limited:'続けて読み込みすぎました。少し待ってからもう一度選んでください。'};
/** 新しい画像 → {id, kept:置けたか, why} */
export async function add(file){if(!/^image\//.test(file.type||'image/'))throw Error('画像のファイルを選んでください。');let c;try{c=look(await open(file))}catch{throw Error('この画像は開けませんでした。JPEG か PNG で試してください。')}
 let id='',why='この表示では画像を保存できません。';if(store===undefined)await Promise.race([ready,nap(12000)]);
 if(store)try{const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));id=(await store.upload(b,{type:'image/jpeg'})).id}catch(e){why=WHY[e?.code]||'画像を保存できませんでした。'}
 const kept=!!id;if(!kept)id='tmp-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);M.set(id,c);return{id,kept,why}}
export const get=id=>M.get(id)||null;
export const gone=id=>miss.has(id)||id.startsWith('tmp')&&!M.has(id);
/** 番号の画像を読み込む。無ければ null */
export function need(id){if(M.has(id))return Promise.resolve(M.get(id));if(gone(id))return Promise.resolve(null);if(!busy.has(id))busy.set(id,(async()=>{try{const i=await img(url(id)),c=look(shape(i,i.naturalWidth||i.width,i.naturalHeight||i.height));M.set(id,c);return c}catch{miss.add(id);return null}finally{busy.delete(id)}})());return busy.get(id)}
/** 置いてある画像の一覧(新しい順) */
export async function list(){await ready;const tmp=[...M.keys()].filter(k=>k.startsWith('tmp')).map(id=>({id,src:M.get(id).toDataURL?.('image/jpeg',.5)||''}));if(!store)return tmp;try{const r=await store.list();return[...tmp,...r.assets.filter(a=>/^image\/(jpeg|png|webp)/.test(a.contentType)).reverse().map(a=>({id:a.id,src:url(a.id)}))]}catch{return tmp}}
export async function remove(id){if(!id.startsWith('tmp'))await store.delete(id);M.delete(id)}
