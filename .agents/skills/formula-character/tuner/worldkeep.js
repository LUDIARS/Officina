// 読み込んだ 3D のファイルの置き場所。設定には番号(id)だけを入れ、中身はここで探す。
//  1) このページの中(assets)。1つ 32MB まで。別の端末で開いても出る  2) 入らない時は、この端末の中だけ(IndexedDB)。番号は d- で始まる  3) どちらも使えない時は、開いている間だけ。番号は t- で始まる
// 中身はこのページの外へは送らない。
import {loadFiles,toJson,fromJson,freeEntry} from './worldload.js';
const M=new Map(),miss=new Set(),busy=new Map(),nap=ms=>new Promise(r=>setTimeout(r,ms));let store,T=null,loader=null,NAMES={};const LKEY='tune-world-files',MAXB=32*1048576-1024;
try{NAMES=JSON.parse(localStorage.getItem(LKEY))||{}}catch{}const names=()=>{try{localStorage.setItem(LKEY,JSON.stringify(NAMES))}catch{}};
export const ready=(async()=>{try{store=await globalThis.claude?.use?.('assets')??null}catch{store=null}return store})();
/** three.js と GLTFLoader を渡す(試験の時は差し替え) */
export const init=(three,gltf=null)=>{T=three;loader=gltf};
export const phone=Math.min(globalThis.screen?.width||999,globalThis.screen?.height||999)<600;
// ---- この端末の中 ----
let dbp=null;const idb=()=>dbp??=new Promise((ok,no)=>{const r=globalThis.indexedDB?.open('tune-world',1);if(!r)return no(Error('no idb'));r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(mode,f)=>{const d=await idb();return new Promise((ok,no)=>{const t=d.transaction('f',mode),r=f(t.objectStore('f'));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error||Error('idb'))})};
const WHY={too_large:'ページに残せる大きさ（1つ 32 MB）を超えています。',unsupported_type:'ページがこの形のファイルを受け付けませんでした。',quota_or_state:'ページの置き場所がいっぱいです。使わないファイルを消すと置けます。',rate_limited:'続けて読み込みすぎました。'};
const rid=p=>p+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
/** ファイルを読み込む → [{id, name, info, note, where:'page'|'device'|'tmp', why, bytes}]。読めた物はすぐ使え、置くのは keep() で後から */
export async function add(list,{one,say}={}){const L=await loadFiles(T,list,{phone,one,say,loader});return L.map(E=>{const id=rid('t');E.id=id;E.where='tmp';M.set(id,E);return E})}
/** 残す → 新しい番号。ページ → この端末 → 開いている間だけ の順に試す */
export async function keep(id){const E=M.get(id);if(!E||E.where!='tmp')return E||null;let b;try{b=await toJson(E)}catch(e){console.warn(e);E.why='ファイルをまとめられませんでした。';return E}E.bytes=b.size;let why='';const put=(n,w)=>{E.id=n;/* 前の番号(1つ戻す、で出てくる)でも見つかるようにしておく */E.where=w;E.why=why;M.set(n,E);NAMES[n]={name:E.name,bytes:E.bytes,tris:E.info.tris};names();return E};
 if(store===undefined)await Promise.race([ready,nap(12000)]);if(!store)why='';else if(b.size>MAXB)why=WHY.too_large;else try{const r=await store.upload(b,{type:'application/json'});return put(r.id,'page')}catch(e){why=e?.code=='unsupported_type'&&e.message||WHY[e?.code]||'ページに残せませんでした。'}
 const n=rid('d');try{await tx('readwrite',s=>s.put(b,n));return put(n,'device')}catch(e){E.why=why;return E}}
export const get=id=>M.get(id)||null;
export const gone=id=>miss.has(id)||id.startsWith('t-')&&!M.has(id);
/** 番号の物を読み込む。無ければ null */
export function need(id){if(M.has(id))return Promise.resolve(M.get(id));if(gone(id))return Promise.resolve(null);if(!busy.has(id))busy.set(id,(async()=>{try{let t;if(id.startsWith('d-')){const b=await tx('readonly',s=>s.get(id));if(!b)throw 0;t=await b.text()}else{const r=await fetch('/_blob/'+id);if(!r.ok)throw 0;t=await r.text()}const E=await fromJson(T,t);if(!E)throw 0;E.id=id;E.where=id.startsWith('d-')?'device':'page';E.bytes=t.length;M.set(id,E);NAMES[id]??={name:E.name,bytes:E.bytes,tris:E.info?.tris};names();return E}catch(e){miss.add(id);return null}finally{busy.delete(id)}})());return busy.get(id)}
/** 置いてある物の一覧 {files:[{id,name,bytes,where}], usage:{bytes,maxBytes,files,maxFiles}|null} */
export async function list(){await ready;const o=[...new Set(M.values())].filter(E=>E.where=='tmp').map(E=>({id:E.id,name:E.name,bytes:E.bytes||0,where:'tmp'}));let usage=null;try{for(const k of await tx('readonly',s=>s.getAllKeys())||[])o.push({id:k,name:NAMES[k]?.name||'読み込んだファイル',bytes:NAMES[k]?.bytes||0,where:'device'})}catch{}
 if(store)try{const r=await store.list();usage=r.usage||null;for(const a of r.assets.filter(a=>a.contentType=='application/json').reverse())o.push({id:a.id,name:NAMES[a.id]?.name||'読み込んだファイル',bytes:a.sizeBytes||NAMES[a.id]?.bytes||0,where:'page'})}catch{}return{files:o,usage}}
/** 消す。元に戻せないので、画面で2度押してもらってから呼ぶ */
export async function remove(id){if(id.startsWith('d-'))await tx('readwrite',s=>s.delete(id));else if(!id.startsWith('t-'))await store.delete(id);const E=M.get(id);if(E)freeEntry(E);M.delete(id);delete NAMES[id];names();miss.add(id)}
