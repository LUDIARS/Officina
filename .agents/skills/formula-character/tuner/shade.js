// 影の出し方の値。塗りごとに別の値を持つ(同じ「濃さ 1」でも、塗りで見え方が違うため)。画面にも three.js にも触らない。
import {STYLES,NEW} from './styles.js';
const clone=o=>JSON.parse(JSON.stringify(o));
/** 全体の標準。セル塗りの sm(なめらかさ)だけは、前の版より体の凹凸を拾わないようにした */
export const SH0={
 cel:{dk:1,col:'',pos:0,soft:0,sm:.85,two:0,p2:.35,d2:.5,col2:'',recv:1,cast:1,gap:1},
 toon:{way:0,dk:1,col:'',pos:0,soft:0,cell:1,ang:-54,sm:.85,recv:1,cast:1,gap:1},
 real:{dk:1,col:'',pos:0,soft:0,wrap:0,red:1,recv:1,cast:1,gap:1}};
for(const k of NEW)SH0[k]=clone(STYLES[k].sh||SH0[STYLES[k].shade||'cel']);
/** 影が質感ではなく絵の塗りか(素材ごとの倍率の決め方) */
const asReal=k=>STYLES[k].bg=='real';
/** 素材ごとの標準の倍率。0 = 標準では影を受けない / 落とさない */
const real={recv:{hairin:0,sole:0,glasses:0,gmetal:0,lens:0},cast:{glasses:.5,gmetal:.5,lens:0}};
export let FAC={cel:{},toon:{},real};
/** モデルの設定から。noShadow=絵の塗りで影を受けない素材、gap=すき間の暗さの倍率 */
export function setShade({noShadow=[],gap={}}){const recv=Object.fromEntries([...noShadow,'glasses','gmetal','lens'].map(n=>[n,0]));FAC=Object.fromEntries(Object.keys(STYLES).map(k=>[k,asReal(k)?real:{recv,gap}]))}
/** 全体の値から、素材 name の今の値 */
export function shadeOf(name,style,h){const o={...(h?.[style]||SH0[style])},f=FAC[style]||{};for(const k in f){const v=f[k][name];if(v!==undefined)o[k]=Math.round(o[k]*v*100)/100}return o}
export const shade3=(name,h)=>Object.fromEntries(['cel','toon','real',...NEW].map(k=>[k,shadeOf(name,k,h)]));
export function shadeClean(x,d=SH0){const o=clone(d);for(const s in o)for(const k in o[s]){const v=x?.[s]?.[k];if(k=='col'||k=='col2'){if(v===''||/^#[0-9a-f]{6}$/i.test(v||''))o[s][k]=v}else if(typeof v=='number'&&isFinite(v))o[s][k]=v}return o}
/** 画面に出す項目: [キー, 名前, 最小, 最大, 刻み]。色と選択肢は別に出す */
const A={dk:['dk','影の濃さ',0,2,.01],pos:['pos','影の量',-1,1,.01],soft:['soft','境目のぼかし',0,1,.01],sm:['sm','影の形のなめらかさ',0,1,.01],recv:['recv','受ける影の濃さ',0,1,.01],cast:['cast','落とす影の濃さ',0,1,.25],gap:['gap','すき間の暗さ',0,2,.01]};
export const SH_P={cel:[A.dk,A.pos,A.soft,A.sm],toon:[A.dk,A.pos,A.soft,A.sm],real:[A.dk,A.pos,['soft','影のやわらかさ',0,1,.01],['wrap','光の回り込み',0,1,.01]]};
for(const k of NEW)SH_P[k]=STYLES[k].shP?.map(q=>A[q])||SH_P[STYLES[k].shade||'cel'];
export const SH_CAST=[A.recv,A.cast,A.gap],SH_TWO=[['p2','2影の位置',0,1,.01],['d2','2影の濃さ',0,1,.01]],SH_PEN=[['cell','線と点の大きさ',.4,2.5,.01],['ang','斜線の角度',-90,90,1]],SH_RED=['red','肌の赤み',0,2,.01];
export const WAYS=[[0,'点と斜線'],[1,'ベタ'],[2,'斜線'],[3,'網点']];
