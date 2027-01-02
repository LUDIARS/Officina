// 形の値: 目と口。画面に触らない。形の計算は face.js(目と口の担当の部品)をそのまま使う。
import './face.js';
export const F=globalThis.BankoFace;
/** 今の少女V(v5 の顔の画像と同じ形) */
export const FACE0=F.blank();
const J=JSON.stringify,rnd=o=>J(Object.keys(o).sort().map(k=>typeof o[k]=='number'?+o[k].toFixed(3):o[k]));
// 比べるのは結果の値。ベースの選び方が違っても、同じ形なら同じ
export const sameEye=(a,b)=>rnd(F.eyeP(a,-1))==rnd(F.eyeP(b,-1))&&rnd(F.eyeP(a,1))==rnd(F.eyeP(b,1));
export const sameMouth=(a,b)=>rnd(F.mouthP(a))==rnd(F.mouthP(b));
export const sameFace=(a,b)=>sameEye(a,b)&&sameMouth(a,b)&&rnd(F.colorP(a))==rnd(F.colorP(b));
export const isFace0=s=>sameFace(s,FACE0);
// つまみ [キー, 名前, 最小, 最大, 刻み, 表示の倍率]。a が配列なら押して選ぶ
export const EYE_P={
 shape:[['w','幅',90,230,1],['tilt','目尻の上がり',-110,170,1],['up','上まぶたの高さ',0,170,1],['dn','下まぶたの深さ',10,190,1],['rnd','直線と弧',0,1,.01,100],['upx','山の位置',.2,.8,.01,100],['dnx','下のふくらみ',.2,.8,.01,100],['gap','左右の間隔',260,410,1],['ey','上下の位置',1200,1360,1]],
 lash:[['lt','太さ',6,80,1],['li','目頭側の太さ',1,30,.5],['lp','太くなり方',.3,2.2,.05,10],['n','毛先の本数',0,6,1],['tl','毛先の長さ',0,100,1],['td','毛先の向き',-50,70,1],['tb','上の毛先',0,1.4,.02,100],['iw','目頭のはね',0,1.5,.05,100],['od','目尻から下の線',0,1,.02,100],['bn','下まつ毛の本数',0,5,1],['bl','下まつ毛の長さ',8,50,1]],
 fold:[['cr','二重の濃さ',0,2.2,.05,100],['ch','二重の高さ',30,140,1],['lo','下まぶたの線',0,2.2,.05,100],['lg','下の線の位置',8,45,1]],
 iris:[['ir','大きさ',60,165,1],['iq','縦の長さ',.9,1.4,.01,100],['cv','隠れる量',-.1,.65,.01,100],['gz','視線の左右',-70,70,1],['ix','寄りと離れ',-45,45,1],['iy','上下',-40,40,1],['ps','瞳孔の大きさ',.15,.9,.01,100],['pq','瞳孔の縦長',.8,2.4,.02,100],['pk','瞳孔のふち',.15,.96,.01,100],['ray','光の筋',0,1,.02,100]],
 light:[['hs','形',['丸','四角','星','しずく','ななめ']],['hn','数',['なし','1','2','3']],['hr','大きさ',.08,.5,.01,100],['hx','左右',-.7,.7,.01,100],['hy','上下',-.7,.7,.01,100],['hr2','下の光の大きさ',.04,.3,.01,100]],
 brow:[['by','下げる量',-80,90,1],['ba','角度',-30,30,1],['bt','太さ',0,2.6,.05,100],['bc','反り',-.6,2.6,.05,100],['bl2','長さ',.5,1.3,.02,100],['bx','左右',-45,45,1]]};
export const MOUTH_P={
 mshape:[['mw','幅',12,170,1],['mo','開き',0,150,1],['mc','口角の上がり',-60,70,1],['ma','片側の口角',-50,50,1],['mv','ωの形',0,42,1],['mq','下の丸み',.25,1,.01,100],['my','上下の位置',1680,1810,1],['mx','左右の位置',-60,60,1]],
 min:[['te','上の歯',0,1,.02,100],['tb2','下の歯',0,.6,.02,100],['tg','歯の合わせ目',0,1,1],['fg','八重歯',0,1.4,.05,100],['to','舌',0,1,.02,100],['tp','舌を出す',0,1.5,.05,100],['tx','舌の左右',-.7,.7,.02,100]],
 mline:[['ml','線の太さ',4,20,.5],['mk','中央の薄さ',0,1,.02,100],['ms','下唇の影',0,2,.05,100],['mg','影の位置',16,80,1]]};
export const SECS={eye:[['base','ベース'],['shape','目の形'],['lash','まつ毛'],['fold','まぶた'],['iris','瞳'],['light','光'],['brow','眉']],mouth:[['mbase','ベース'],['mshape','口の形'],['min','歯と舌'],['mline','線と影']],cheek:[['blush','ほお']],place:[['place','パーツの位置']]};
/** 「パーツの位置」に集める項目。値は目、眉、口の欄の物と同じ物を読み書きする: [見出し, 値のある所, [[キー, 名前, 両端]…]] */
export const PLACE=[['目','eye',[['ey','目の上下',['上','下']],['gap','目の左右の間隔',['狭い','広い']]]],['眉','eye',[['by','眉の上下',['上','下']],['bx','眉の左右の間隔',['狭い','広い']]]],['口','mouth',[['my','口の上下',['上','下']],['mx','口の左右',['画面の左','画面の右']]]]].map(([t,w,L])=>[t,w,L.map(([k,n,e])=>{const r=Object.values(w=='eye'?EYE_P:MOUTH_P).flat().find(r=>r[0]==k);return[k,n,...r.slice(2,5),r[5],e]})]);
export const COL={iris:[['iris','瞳の色']],lash:[['lash','まつ毛の色']],brow:[['brow','眉の色']],mline:[['line','口の線の色']],min:[['inn','口の中の色'],['tongue','舌の色']]};
export const BLUSH=['blush','赤み',0,2.2,.05,100];
const eyeBase=f=>({...F.EYE0,...F.byId(F.EYES,f.eye).p}),mouthBase=f=>({...F.MOUTH0,...F.byId(F.MOUTHS,f.mouth).p});
/** 値を読む。g: e=目 m=口 c=色 / side: b=両目 l=画面の左 r=画面の右 */
export const get=(f,g,k,side='b')=>g=='m'?F.mouthP(f)[k]:g=='c'?F.colorP(f)[k]:{...eyeBase(f),...f.e,...(side=='l'?f.l:side=='r'?f.r:{})}[k];
export function put(f,g,k,v,side='b'){if(typeof v=='number'&&F.LIM[k])v=Math.max(F.LIM[k][0],Math.min(F.LIM[k][1],v));if(g!='e')f[g][k]=v;else if(side=='b'){f.e[k]=v;delete f.l[k];delete f.r[k]}else f[side][k]=v}
const C=o=>JSON.parse(J(o));
/** 目だけ、口だけを、別の顔 from から写す */
export function copyEye(f,from){f.eye=from.eye;for(const k of['e','l','r'])f[k]=C(from[k])}
export function copyMouth(f,from){f.mouth=from.mouth;f.m=C(from.m)}
/** ベースの一覧。先頭が今の少女V */
export const bases=w=>(w=='eye'?F.EYES:F.MOUTHS).map(b=>({id:b.id,n:b.n,d:b.d,f:{...F.blank(),[w]:b.id}}));
export const baseOf=(f,w)=>{const B=bases(w);return B.find(b=>(w=='eye'?sameEye:sameMouth)(f,b.f))||B.find(b=>b.id==f[w])||B[0]};
