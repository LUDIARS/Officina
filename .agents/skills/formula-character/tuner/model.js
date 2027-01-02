// 今のモデルの設定。models/名前/set.js を1つだけ読み込み、ここから全部の部品へ渡す。モデルごとの番号や名前を、ほかのファイルには書かない。
// ここにあるのは数式版(id が _f で終わる)だけ。models/名前/set.js の番号と質感に、formset.js で形の計算を差し込む。
// 別のモデルを足すとき: MODELS に1行足し、set.js を作る。set.js の source() が {scene, animations} を返せば、.glb の代わりにそれを使う。
import {KINDS} from './real.js';
import {setShade} from './shade.js';
const form=(id,file)=>async()=>{const[T,F,S,v]=await Promise.all([import('three'),import('./formset.js'),import(`./models/${id}/set.js`),fetch(file).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}),import('./glasses.js')]);const SET=F.formSet(T,S.SET,v,globalThis.Glasses);return{SET}};
export const MODELS=[
 {id:'banko_f',of:'banko',name:'少女V',load:form('banko','models/banko/values.json')},
 {id:'stargazer_f',of:'stargazer',name:'星見の子',load:form('stargazer','../example/stargazer.json')},
 {id:'courier_f',of:'courier',name:'配達人',load:form('courier','../example/courier.json')}];
/** SET=今の設定 / byN=番号→部位 / REG=代表の番号→{mat,ns} / RID=番号→代表の番号 / OFMAT=素材→部位 / PARTS0=素材→最初の質感 */
export let SET=null,PARTS=[],TABS=[],COLORS={},byN={},REG={},RID={},OFMAT={},PARTS0={},SPEC=[];
const G0={glasses:['resin',{rough:.12,trans:.7,hinge:0,size:5,depth:.1,vary:.3,gloss:1.3}],lens:['glass',{gloss:.3,rough:.05,coat:.12}]};
const GEMM={stargazer:{metal:'g_gold'},courier:{metal:'g_brass'}};
export function setModel(s){SET=s;PARTS=s.parts;TABS=s.tabs;COLORS=s.colors;byN=Object.fromEntries(PARTS.map(p=>[p.n,p]));REG={};RID={};OFMAT={};PARTS0={};
 for(const a of s.regions){const r=String(a[0]);REG[r]={mat:byN[r].mat,ns:[...a].sort((x,y)=>x-y)};for(const n of a)RID[n]=r;(OFMAT[REG[r].mat]??=[]).push(r)}
 SET.gem??=GEMM[family(s.id)]; // 金具の種類: 少女Vは銀のまま
 const M={...G0,...s.mats};for(const n in M){const[k,o]=[].concat(M[n]);PARTS0[n]={style:'auto',kind:k,mix:1,color:'',...KINDS[k].d,...o}}
 const i=s.groups.findIndex(g=>g[0]=='このモデル専用');SPEC=i<0?[]:s.groups.slice(i+1).flatMap(g=>g[1]||[]);setShade(s)}
/** 同じキャラの、数式版と作り込んだ版を1つに数える名前 */
export const family=id=>String(id).replace(/_f$/,'');
export async function loadModel(id){const m=MODELS.find(m=>m.id==id)||MODELS[0];setModel((await m.load()).SET);return m.id}
/** 絵の番号(1文字36進の長さつき)を広げる。0=なし、1〜=COLORS の順 */
export function unpack(v){const{w,h,r}=SET.ids[v],d=new Uint8Array(w*h);let i=0;for(const s of r.split(' ')){const n=parseInt(s.slice(1),36);d.fill(parseInt(s[0],36),i,i+n);i+=n}return{w,h,d}}
