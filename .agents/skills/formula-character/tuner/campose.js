// 「カメラ」の値と、場所と向きの計算。レンズの式は physcam.js(Unity の物理カメラと同じ項目名)。画面にも three.js にも触らない。
// 値 st.c は、写真のカメラを入れた時だけ持つ。無ければ、今までの見え方(平行投影、背景がある時は背景の構図)のまま。
import {ITEMS,SENSORS,DEFAULTS,gate,fov,exposure} from './physcam.js';
const RAD=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,d)=>typeof v=='number'&&isFinite(v)?v:d;
/** レンズ: physcam.js の名前のまま。場所: x,y,z=見ている点[m] dist=そこまでの距離[m] yaw,pitch,roll[度]。keep=焦点距離を変えても体の大きさを保つ */
export const CAM0={on:0,focalLength:50,sensorX:36,sensorY:24,gateFit:'vertical',shiftX:0,shiftY:0,x:0,y:.8,z:0,dist:3.5,yaw:0,pitch:0,roll:0,keep:1,
 aperture:2.8,focusDistance:3,af:1,scale:1,ae:1,shutter:.008,iso:200,compensation:0,bladeCount:5,curvatureMin:2,curvatureMax:11,barrelClipping:.25,anamorphism:0};
/** 写り(ぼけ、明るさ)の値。「写り」のスイッチ(app.js の lensOn)を入れた時だけ効く。スイッチは保存しない。af=ピント(1 顔 2 見ている所 0 数) scale=何分の1の人形として撮るか ae=明るさ(1 保つ 0 f値、シャッター、ISO のまま) */
export const SHOT=['aperture','focusDistance','af','scale','ae','shutter','iso','compensation','bladeCount','curvatureMin','curvatureMax','barrelClipping','anamorphism'];
export const AF={1:'顔',2:'見ている所',0:'数で'},SCALE={1:'人として',7:'1/7の人形として'};
export const FITS={vertical:'縦に合わせる',horizontal:'横に合わせる',fill:'画面を埋める',overscan:'全部入れる'};
/** よく使う大きさと、Unity の説明書にある型 [幅,高さ] mm */
export const BODY={'フルサイズ（横）':[36,24],'フルサイズ（縦）':[24,36],'APS-C':[23.6,15.7],'マイクロフォーサーズ':[17.3,13],'中判 645':[43.8,32.9],...SENSORS};
/** つまみの範囲。[最小,最大,刻み,小数の桁] */
export const LIM={focalLength:[10,300,.1,1],sensorX:[ITEMS.sensorX[1],ITEMS.sensorX[2],.001,3],sensorY:[1,ITEMS.sensorY[2],.001,3],dist:[.15,30,.01,2],high:[0,6,.01,2],side:[-3,3,.01,2],yaw:[-180,180,1,1],pitch:[-60,85,1,1],roll:[-180,180,1,1],shiftX:[-1,1,.01,3],shiftY:[-1,1,.01,3],aperture:[.7,32,.1,1],focusDistance:[.1,30,.01,2],shutter:[1/8000,30,0,6],iso:[1,25600,1,0],compensation:[-5,5,.1,1],bladeCount:[3,11,1,0],curvatureMin:[.7,32,.1,1],curvatureMax:[.7,32,.1,1],barrelClipping:[0,1,.01,2],anamorphism:[-1,1,.01,2]};
export const turn=a=>((a+180)%360+360)%360-180;
export const isCam=c=>!!c?.on;
export function camClean(x){const o={...CAM0};if(!x||typeof x!='object')return o;for(const k in o)if(LIM[k])o[k]=clamp(num(x[k],o[k]),LIM[k][0],LIM[k][1]);o.on=x.on?1:0;o.keep=x.keep===0?0:1;o.gateFit=FITS[x.gateFit]?x.gateFit:'vertical';o.ae=x.ae===0?0:1;o.af=AF[x.af]?+x.af:1;o.scale=SCALE[x.scale]?+x.scale:1;o.bladeCount=Math.round(o.bladeCount);o.iso=Math.round(o.iso);o.curvatureMax=Math.max(o.curvatureMin,o.curvatureMax);for(const[k,a]of[['x',6],['y',9],['z',6]])o[k]=clamp(num(x[k],o[k]),-a,a);return o}
const R4=(v,k)=>typeof v=='number'?k=='shutter'?+v.toPrecision(5):Math.round(v*1e4)/1e4:v;
export const camText=c=>Object.keys(CAM0).filter(k=>R4(c[k],k)!==CAM0[k]).map(k=>k+'='+R4(c[k],k)).join(',');
export const camFrom=t=>Object.fromEntries(t.split(',').map(e=>e.split('=')).filter(([k])=>k in CAM0).map(([k,v])=>[k,typeof CAM0[k]=='number'?parseFloat(v):v]));
/** 画面の縦横比 asp でのレンズ → {t:画面の高さ÷距離, sx,sy:ずらし(画面の高さが1), roll} */
export function lensOf(c,asp){if(!isCam(c))return null;const[,h]=gate(c,asp);return{t:h/c.focalLength,sx:c.shiftX*c.sensorX/h,sy:c.shiftY*c.sensorY/h,roll:c.roll,key:[h,c.focalLength,c.shiftX,c.shiftY,c.roll].join()}}
/** カメラ P(poseOf)と顔の場所から、ピントの距離を決めた、写りの値(lens.js に渡す) */
export function shotOf(c,P,face){const z=c.af==1&&face?face.reduce((s,v,i)=>s+(P.pos[i]-v)*P.N[i],0):c.af?P.D:c.focusDistance,q={...c,focusDistance:clamp(z,.1,100)};return{c:q,scale:c.scale,gain:c.ae?2**c.compensation:exposure({...DEFAULTS,...c})/exposure(DEFAULTS)}}
export const angle=(c,asp)=>fov(c,asp);
/** 画角[度] → 焦点距離[mm](縦) */
export const focalOf=(deg,h)=>h/2/Math.tan(deg*RAD/2);
/** 向きの3本: N=カメラの方 R=画面の右 U=画面の上 */
export function axes(yaw,pitch,roll){const y=yaw*RAD,p=pitch*RAD,r=(roll||0)*RAD,c=Math.cos(r),s=Math.sin(r),R0=[Math.cos(y),0,-Math.sin(y)],U0=[-Math.sin(y)*Math.sin(p),Math.cos(p),-Math.cos(y)*Math.sin(p)];return{N:[Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)],R:R0.map((v,i)=>v*c+U0[i]*s),U:U0.map((v,i)=>v*c-R0[i]*s)}}
/** 見方 V と、レンズ L → カメラ {D:距離, pos, N,R,U} */
export function poseOf(V,L){const A=axes(V.yaw,V.pitch,L.roll),D=V.span/L.t;return{...A,...L,D,pos:V.at.map((v,i)=>v+A.N[i]*D),yaw:V.yaw,pitch:V.pitch}}
/** 世界の点 → 画面の [横,縦](真ん中が0、上が+、画面の高さが1) と奥行き */
export function toScreen(P,q){const d=q.map((v,i)=>v-P.pos[i]),f=a=>d[0]*a[0]+d[1]*a[1]+d[2]*a[2],z=Math.max(.02,-f(P.N));return[f(P.R)/(z*P.t)-P.sx,f(P.U)/(z*P.t)-P.sy,z]}
/** 値 → 見方(span はこの縦横比での高さ) */
export const viewOf=(c,L)=>({at:[c.x,c.y,c.z],yaw:c.yaw,pitch:c.pitch,span:c.dist*L.t});
/** つまみに出す、カメラの高さ[m]と、体の真ん中から見た横の位置[m] */
export const highOf=c=>c.y+Math.sin(c.pitch*RAD)*c.dist;
export const sideOf=c=>c.x*Math.cos(c.yaw*RAD)-c.z*Math.sin(c.yaw*RAD);
