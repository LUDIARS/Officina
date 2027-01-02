// 口の形、まばたき、目線を、ファイルの値だけで動かすための物。figout.js が使う。塗りの式は変えない。数式のモデルだけ。
// 口: 母音ごとに「少し開く」「全部開く」の2つの画を作る。閉じた形は今の画。閉じた口と開いた口は混ぜない(混ぜると線が消える)。
import {bakeFace,mouthOf} from '../scripts/formkit/face2d.js';
import {faceOf,colorsOf} from '../scripts/formkit/build.js';
/** 幅の倍率、開き、口角の足し、舌。控えめな大きさ。単位は顔の画(2048)の目盛り */
export const VOWELS={a:{w:.66,o:50,c:-1,t:.36},i:{w:.94,o:13,c:5,t:0},u:{w:.30,o:17,c:-12,t:0},e:{w:.84,o:29,c:2,t:.24},o:{w:.44,o:38,c:-13,t:.2}};
const OPEN=[.35,1];
/** まばたき。0.62 より先は線が細く荒れるので、止めずに閉じた絵へ渡す。[渡す値, 式に入れる値] */
export const BLINK=[[0,0],[.7,.62],[.7,1],[1,1]];
/** 瞳の動く幅(左右、上下)。同じ目盛り */
export const GAZE=[30,15];
/** m=S3.live.m、tex=顔の画、at(名前)=その値を持つ描く物と場所 [[番号,バイト]]、put(配列)=入れた場所 */
export function faceKeys(m,tex,image,at,put){
 const J={},one=(name,slot,k,v)=>at(slot).map(([d,o])=>({d,o:o+k*4,v})),pack=L=>({to:L.map(q=>[q.d,[q.o]]),at:put(Float32Array.from(L.map(q=>q.v)))});
 const C=[];for(const[name,L,more]of[['blink',one('blink','uShut',0,1),{min:0,max:1,curve:BLINK}],['gaze_x',one('gaze_x','uIrisShift',0,GAZE[0]),{min:-1,max:1}],['gaze_y',one('gaze_y','uIrisShift',1,-GAZE[1]),{min:-1,max:1}]])if(L.length)C.push({name,...more,...pack(L)});
 if(C.length)J.controls=C;
 const f=faceOf(m),co=colorsOf(m),base=bakeFace(f,co),S=base.size,A=base.atlas,px=tex?.image;if(!px?.data||px.width!==S||image<0||px.data.length!==A.length||A.some((v,i)=>v!==px.data[i]))return J;
 const b=mouthOf(f),keys=[];for(const n in VOWELS){const v=VOWELS[n];OPEN.forEach((open,i)=>{const o=i?v.o:Math.max(7,v.o*.45),w=i?v.w:1-(1-v.w)*.75;keys.push({n,open,k:bakeFace({...f,mouths:{...f.mouths,mw:b.mw*w,mo:o,mq:.72,mc:b.mc*.5+v.c*(i?1:.7),ma:b.ma*.5,mv:0,my:b.my-o*.22,te:0,tg:0,fg:0,to:i?v.t:0,tp:0,ms:b.ms*.7}},co)})})}
 // 変わる所だけを四角で切り出す。口の画は左下、下唇と影は右下の4分の1にある
 const T=S/2,rects=[];for(const[x0,y0]of[[0,T],[T,T]]){let a=T,c=T,z=-1,w=-1;for(const{k}of keys)for(let y=0;y<T;y++)for(let x=0;x<T;x++){const i=((y0+y)*S+x0+x)*4;for(let q=0;q<4;q++)if(k.atlas[i+q]!==A[i+q]){if(x<a)a=x;if(x>z)z=x;if(y<c)c=y;if(y>w)w=y;break}}if(z>=0)rects.push([x0+a,y0+c,z-a+1,w-c+1])}
 const cut=k=>{const o=new Uint8Array(rects.reduce((s,r)=>s+r[2]*r[3]*4,0));let p=0;for(const[x,y,w,h]of rects)for(let j=0;j<h;j++){const s=((y+j)*S+x)*4;o.set(k.atlas.subarray(s,s+w*4),p);p+=w*4}return o};
 const slots=[['uM0',0,k=>k.mouth.x],['uM0',1,k=>k.mouth.y],['uM0',2,k=>k.mouth.out?-1:1],['uIrisShift',2,k=>k.mouth.half],['uIrisShift',3,k=>k.mouth.mk]],L=slots.flatMap(([s,c,g])=>at(s).map(([d,o])=>({d,o:o+c*4,g})));
 J.shapes=[{group:'mouth',image,rects,from:OPEN[0]/2,to:L.map(q=>[q.d,[q.o]]),keys:keys.map(({n,open,k})=>({name:'mouth_'+n,open,pixels:put(cut(k)),values:put(Float32Array.from(L.map(q=>q.g(k)-q.g(base))))}))}];
 return J}
