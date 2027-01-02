// 背景との合わせ: 値と、構図の計算。画面にも three.js にも触らない。
// 構図は画面の高さを 1 とした割合で持つ: s=体の大きさ, x=左右, f=足の高さ, h=地面の線(地平線)の高さ。上が +、真ん中が 0。
// この4つと画角から、カメラまでの距離と、カメラの高さが決まる(カメラは水平のまま、絵の中心だけをずらす)。
const num=(a,b)=>typeof b=='number'&&isFinite(b)?b:a,hex=v=>v===''||/^#[0-9a-f]{6}$/i.test(v||'');
/** k=背景の種類('' は背景なし)。kc, sc が '' なら、背景から決めた色 */
export const BG0={k:'',img:'',col:'#c6d0d6',s:.78,x:0,f:-.43,h:.03,fov:32,turn:0,rot:0,z:1,px:0,py:0,blur:.12,lum:1,la:-40,le:46,mix:.7,kc:'',sc:'',ex:0,wrap:.35,haze:.06,gs:.6,gr:.35,gc:1};
/** 用意した背景。la, le=光の向き kc=光の色 sc=影の色 hc=かすみの色。どれも数式で描く(bgscene.js) */
export const SCENES={
 day:{n:1,name:'昼の街',la:-38,le:50,kc:'#fff4e2',sc:'#b9cbe6',hc:'#cfe0ee',ex:.05},
 dusk:{n:2,name:'夕方の屋上',la:-118,le:17,kc:'#ffb070',sc:'#9a86b8',hc:'#f0a888',ex:-.1,set:{h:.0}},
 room:{n:3,name:'教室',la:-62,le:38,kc:'#fff0d8',sc:'#c8c2c0',hc:'#efe6da',ex:0},
 night:{n:4,name:'夜の街',la:-46,le:38,kc:'#b2b4ea',sc:'#3a4cb8',hc:'#2a3058',ex:-1.1,edge:5,wrap:.9},
 forest:{n:5,name:'森の道',la:-52,le:56,kc:'#fff6d0',sc:'#9dbb98',hc:'#cfe6c4',ex:-.05},
 plain:{n:6,name:'無地',la:-34,le:42,kc:'#ffffff',sc:'#dfe3ea',hc:'#ffffff',ex:0}};
/** 人形の撮影台(まだ選べない。ぼけと一緒に SCENES へ足す) */
export const DESK={n:7,name:'撮影台',la:-38,le:44,kc:'#fff4e6',sc:'#cfd6e2',hc:'#dfe6ec',ex:.05,wall:[1.85,2.9],
  /* 奥の小さな電球 [横, 高さ, 半径][m]。カメラのぼけで、丸く大きくなる */bulbs:Array.from({length:26},(_,i)=>{const r=a=>{const s=Math.sin((i+1)*a)*43758.5453;return s-Math.floor(s)},w=i%2;return[-2.05+(i+.5)/26*4.3+(r(12.98)-.5)*.08,1.72+w*.34+.10*Math.cos(i*.55+w*2)+(r(78.2)-.5)*.08,.012+.005*r(3.7)]})};
export const isBg=b=>!!b&&(b.k=='img'||!!SCENES[b.k]);
/** つまみ: [項目, 名前, 最小, 最大, 刻み, 両端の名前] */
export const BG_P={
 place:[['s','体の大きさ',.15,2.4,.01],['x','左右の位置',-.9,.9,.01],['f','足の高さ',-1.6,.3,.01],['h','地面の線の高さ',-.5,.6,.01],['fov','画角',12,75,1,['望遠','広角']],['turn','体の向き',-180,180,1]],
 pic:[['z','背景の大きさ',.5,3,.01],['px','背景の左右',-1,1,.01],['py','背景の上下',-1,1,.01]],
 rot:[['rot','背景の向き',-180,180,1]],
 look:[['blur','背景のぼかし',0,1,.01],['lum','背景の明るさ',.3,1.7,.01]],
 light:[['la','光の左右',-170,170,1],['le','光の高さ',5,85,1]],
 blend:[['mix','色を合わせる強さ',0,1.5,.01],['ex','体の明るさ',-1.5,1.5,.05],['wrap','ふちに回る背景の光',0,1.5,.01],['haze','空気のかすみ',0,.8,.01]],
 foot:[['gs','落ちる影の濃さ',0,1,.01],['gr','落ちる影のやわらかさ',0,1,.01],['gc','足元の接地の影',0,1.5,.01]]};
const LIM=Object.fromEntries(Object.values(BG_P).flat().map(r=>[r[0],r]));
export function bgClean(x){const o={...BG0};if(!x||typeof x!='object')return o;for(const k in o)if(LIM[k])o[k]=Math.min(LIM[k][3],Math.max(LIM[k][2],num(o[k],x[k])));o.k=x.k=='img'||SCENES[x.k]?x.k:'';o.img=/^[\w-]{8,64}$/.test(x.img||'')?x.img:'';for(const k of['kc','sc'])if(hex(x[k]))o[k]=x[k];if(x.col&&hex(x.col))o.col=x.col;return o}
/** 背景 k を選んだ時の値。構図と、人が選んだ色は残し、光だけ背景に合わせる */
export const pickBg=(b,k)=>({...b,k,...(SCENES[k]?{la:SCENES[k].la,le:SCENES[k].le,kc:'',sc:'',wrap:SCENES[k].wrap??(SCENES[b.k]?.wrap===b.wrap?BG0.wrap:b.wrap)}:{}),...(SCENES[k]?.set&&b.h==BG0.h?SCENES[k].set:{})});
const RAD=Math.PI/180;
/** 構図 → カメラ。H=体の高さ[m]。X=右 Y=上 Z=手前、原点は足元 */
export function shot(b,H){const t=2*Math.tan(b.fov*RAD/2),f=Math.min(b.f,b.h-.02),d=H/(b.s*t);return{t,d,f,h:b.h,eye:(b.h-f)*H/b.s,cx:-b.x*d*t,dt:d*t}}
/** 世界の点 → カメラの座標(X,Y,Z) と、その逆。yaw=カメラの向き(度) */
export const toCam=(p,yaw)=>{const c=Math.cos(yaw*RAD),s=Math.sin(yaw*RAD);return[p[0]*c-p[2]*s,p[1],p[0]*s+p[2]*c]},toWorld=(q,yaw)=>{const c=Math.cos(yaw*RAD),s=Math.sin(yaw*RAD);return[q[0]*c+q[2]*s,q[1],-q[0]*s+q[2]*c]};
/** 今見ている範囲: at を真ん中に、そこで span[m] の高さ → 絵の中の {u,v:真ん中, W:高さ} */
export function window0(S,at,span,yaw){const q=toCam(at,yaw),z=Math.max(.15,S.d-q[2]);return{u:(q[0]-S.cx)/(z*S.t),v:S.h+(q[1]-S.eye)/(z*S.t),W:span/(z*S.t)}}
/** 構図どおりに見るための {at, span}。縦に細い画面(asp=幅÷高さ)では、体が切れないよう少し引く */
export const shotView=(S,yaw,asp=1)=>({at:toWorld([S.cx,S.eye-S.h*S.dt,0],yaw),span:S.dt*Math.max(1,Math.min(1.9,.6/asp))});
const L2=c=>{const f=v=>{v=parseInt(v,16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};return[f(c.slice(1,3)),f(c.slice(3,5)),f(c.slice(5,7))]};
export const lin=L2;
const lumi=c=>.2126*c[0]+.7152*c[1]+.0722*c[2],toHex=c=>'#'+c.map(v=>{v=Math.min(1,Math.max(0,v));v=v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;return Math.round(v*255).toString(16).padStart(2,'0')}).join('');
/** 画像の光を見積もる。px=線形の色の配列 [r,g,b,…](上の行から), w×h。写真から光を正確に当てる物ではなく、明るい側と色の平均から決める */
export function guess(px,w,h){const n=w*h,Y=new Float32Array(n),m=[0,0,0];for(let i=0;i<n;i++){const c=[px[i*3],px[i*3+1],px[i*3+2]];Y[i]=lumi(c);for(let k=0;k<3;k++)m[k]+=c[k]/n}
 const s=[...Y].sort((a,b)=>b-a),hi=s[Math.floor(n*.08)],top=s[Math.floor(n*.01)],mean=lumi(m),K=[0,0,0];let a=0,X=0,V=0,W=0;for(let i=0;i<n;i++){const x=(i%w+.5)/w*2-1,y=1-(Math.floor(i/w)+.5)/h*2,g=Math.max(0,Y[i]-mean);if(Y[i]>=hi){for(let k=0;k<3;k++)K[k]+=px[i*3+k];a++}W+=g*g;X+=g*g*x;V+=g*g*y}
 X/=W||1;V/=W||1;const norm=(c,mix)=>{const q=Math.max(...c)||1;return c.map(v=>1+(v/q-1)*mix)},low=[0,0,0];let b=0;const cut=s[Math.floor(n*.6)];for(let i=0;i<n;i++)if(Y[i]<=cut){for(let k=0;k<3;k++)low[k]+=px[i*3+k];b++}
 const key=norm(K.map(v=>v/(a||1)),.6),sh=norm(low.map((v,k)=>v/(b||1)*.5+m[k]*.5),.75),con=(top-mean)/(mean+.02),back=top>.75&&con>3.5;
 return{la:Math.round(-Math.sign(X||1)*(back?112:18+Math.min(1,Math.abs(X)*2)*42)),le:Math.round(back?22+Math.max(0,V)*24:30+Math.max(0,V)*34),kc:toHex(key),sc:toHex(sh),hc:toHex(m.map(v=>v*.7+.3*Math.max(...m))),ex:Math.max(-.9,Math.min(.35,Math.log2(Math.max(mean,.02)/.26)*.34))}}
// ---- 文字列での受け渡し ----
export const bgText=b=>isBg(b)?Object.keys(BG0).filter(k=>k=='k'||b[k]!==BG0[k]).map(k=>k+'='+(typeof b[k]=='number'?Math.round(b[k]*1000)/1000:b[k])).join(','):'';
export const bgFrom=s=>{const o={};for(const e of s.split(',')){const[k,v]=e.split('=');if(k in BG0)o[k]=typeof BG0[k]=='number'?parseFloat(v):v}return o};
// ---- 背景から決まる色 ----
const mixH=(a,b,t)=>{const x=L2(a),y=L2(b);return toHex(x.map((v,i)=>v+(y[i]-v)*t))};
/** 光、影、かすみの色と、体の明るさ。選んだ色があればそれ。g=画像から見積もった値(guess) */
export function tone(b,g){const s=b.k=='img'?{kc:'#ffffff',sc:'#c9d0dc',hc:'#cfd6dd',ex:0,...g}:b.k=='plain'?{...SCENES.plain,sc:mixH('#ffffff',b.col,.45),hc:b.col,ex:Math.min(0,(Math.max(...L2(b.col))-.5)*.5)}:SCENES[b.k];return{kc:b.kc||s.kc,sc:b.sc||s.sc,hc:s.hc,edge:s.edge||1,ex:s.ex||0,la:s.la??BG0.la,le:s.le??BG0.le}}
/** 「自動で合わせる」: 光の向きと色の合わせ方を、背景から決めた値に戻す(構図、背景の絵、影の濃さは変えない) */
export const autoBg=(b,g)=>{const t=tone({...b,kc:'',sc:''},g);return{...b,la:t.la,le:t.le,kc:'',sc:'',mix:BG0.mix,ex:0,wrap:SCENES[b.k]?.wrap??BG0.wrap,haze:BG0.haze}};
