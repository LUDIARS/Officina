// 物理カメラ: Unity の Physical Camera と同じ項目・単位で値を受け取り、画角・ずらし・ぼけの円・露出・絞りの形を出す。three にも画面にも依存しない。
// 式は公開の光学の式(薄いレンズ、ISO 12232 の露出)から自作。Unity の内部コードは見ても写してもいない。
/** 項目: [見出し, 最小, 最大, 初めの値, 刻み, 単位]。最小と最大は Unity の説明書に数字がある物(*)はそれに合わせた */
export const ITEMS={focalLength:['焦点距離',1,300,50,.1,'mm'],sensorX:['センサーの幅',.1,80,36,.001,'mm'],sensorY:['センサーの高さ',.1,60,24,.001,'mm'],gateFit:['センサーと画面の合わせ方',['vertical','horizontal','fill','overscan','none'],null,'horizontal'],shiftX:['レンズのずらし 横',-1,1,0,.001,'×センサーの幅'],shiftY:['レンズのずらし 縦',-1,1,0,.001,'×センサーの高さ'],iso:['ISO',1,25600,200,1,''],shutter:['シャッター',1/8000,30,1/125,0,'秒'],aperture:['f値*',.7,32,2.8,.1,'f/'],focusDistance:['ピントの距離',.1,100,10,.01,'m'],bladeCount:['絞り羽根の数*',3,11,5,1,'枚'],curvatureMin:['羽根が丸く開く f値*',.7,32,2,.1,'f/'],curvatureMax:['羽根の角が全部出る f値*',.7,32,11,.1,'f/'],barrelClipping:['端の丸ぼけの欠け*',0,1,.25,.01,''],anamorphism:['横長レンズ(アナモルフィック)*',-1,1,0,.01,'＋で縦に伸びる'],compensation:['露出の補正',-5,5,0,.1,'段'],lensAttenuation:['レンズの透過',.1,1,.65,.01,'']};
/** Unity の説明書にあるセンサーの型 [幅, 高さ] mm */
export const SENSORS={'8mm':[4.8,3.5],'Super 8mm':[5.79,4.01],'16mm':[10.26,7.49],'Super 16mm':[12.522,7.417],'35mm 2-perf':[21.95,9.35],'35mm Academy':[21.946,16.002],'Super-35':[24.89,18.66],'35mm TV Projection':[20.726,15.545],'35mm Full Aperture':[24.892,18.669],'35mm 1.85 Projection':[20.955,11.328],'35mm Anamorphic':[21.946,18.593],'65mm ALEXA':[54.12,25.59],'70mm':[52.476,23.012],'70mm IMAX':[70.41,52.63]};
export const DEFAULTS=Object.fromEntries(Object.entries(ITEMS).map(([k,v])=>[k,v[3]]));
const cl=(x,a,b)=>Math.min(b,Math.max(a,x)),D=180/Math.PI;
/** 範囲に収める。分からない値は初めの値 */
export function camClean(c){const o={...DEFAULTS};for(const k in o){const I=ITEMS[k],v=c?.[k];if(Array.isArray(I[1])){if(I[1].includes(v))o[k]=v}else if(typeof v=='number'&&isFinite(v))o[k]=cl(k=='bladeCount'||k=='iso'?Math.round(v):v,I[1],I[2])}if(o.curvatureMax<o.curvatureMin)o.curvatureMax=o.curvatureMin;return o}
/** 画面の縦横比 a に合わせた、実際に写るセンサーの大きさ[mm] */
export function gate(c,a){const s=c.sensorX/c.sensorY,V=[c.sensorY*a,c.sensorY],H=[c.sensorX,c.sensorX/a];switch(c.gateFit){case'vertical':return V;case'horizontal':return H;case'fill':return s>a?V:H;case'overscan':return s>a?H:V;default:return[c.sensorX,c.sensorY]}}
/** 画角[度] {v,h}。焦点距離とセンサーだけで決まり、ピントの距離では変わらない */
export function fov(c,a){const[w,h]=gate(c,a);return{v:2*Math.atan(h/2/c.focalLength)*D,h:2*Math.atan(w/2/c.focalLength)*D}}
/** 視錐台: 奥行き n での [左,右,下,上]。scale=場面の単位を実物より何倍に見るか(1=そのまま、7=1/7 の人形を撮る) */
export function frustum(c,a,n=.1){const[w,h]=gate(c,a),k=n/c.focalLength,x=c.shiftX*c.sensorX,y=c.shiftY*c.sensorY;return[(-w/2+x)*k,(w/2+x)*k,(-h/2+y)*k,(h/2+y)*k]}
/** ぼけの円の直径[mm、センサーの上]。z=物までの距離[m]、場面の拡大 scale は距離を割る */
export function cocMM(c,z,scale=1){const f=c.focalLength,s=c.focusDistance*1000/scale,Z=z*1000/scale;return f*f/c.aperture*Math.abs(Z-s)/(Z*Math.max(s-f,1e-3))}
/** ぼけの半径[画素] H=画面の高さ[画素] */
export function cocPx(c,z,a,H,scale=1){return cocMM(c,z,scale)/gate(c,a)[1]*H/2}
/** レンズの円の半径[場面の m]。画角はピントで変えないので、円の大きさが薄いレンズの式と合うよう s/(s-f) だけ広げる */
export function lensR(c,scale=1){const f=c.focalLength/1000*scale,s=c.focusDistance;return f/c.aperture/2*s/Math.max(s-f,1e-6)}
/** 露出: EV100 = log2(N²/t ・100/S) */
export const ev100=c=>Math.log2(c.aperture**2/c.shutter*100/c.iso)-c.compensation;
/** 明るさ[cd/m²] に掛けて 0〜1 にする値。78/(100・q)・2^EV が白。q=.65 で 1/(1.2・2^EV)、q=.78 で 1/2^EV */
export const exposure=c=>1/(78/(100*c.lensAttenuation)*2**ev100(c));
/** 絞りの角ばり 0=円 1=多角形。f値が curvatureMin 以下で円、curvatureMax 以上で多角形 */
export const edgy=c=>c.curvatureMax-c.curvatureMin<1e-6?(c.aperture>=c.curvatureMax?1:0):cl((c.aperture-c.curvatureMin)/(c.curvatureMax-c.curvatureMin),0,1);
/** 絞りの縁までの長さ(0〜1)。th=角度。角は半径1の円に接する */
export function bladeR(c,th,e=edgy(c)){const n=c.bladeCount,q=2*Math.PI/n,a=((th%q)+q)%q-q/2;return 1+(Math.cos(q/2)/Math.cos(a)-1)*e}
/** 鏡筒の円: 画面の位置 (x,y)(中央0、縦の端±1) で、レンズの円から見た [半径, ずれx, ずれy]。N0=そのレンズの開放の f値。開くほど欠け、絞ると消える。barrelClipping=0 で欠けない */
export function barrel(c,x,y,N0=1.4){const k=c.aperture/N0,b=c.barrelClipping*1.2*k;return[c.barrelClipping>0?Math.max(1,k):1e6,x*b,y*b]}
/** 横長レンズ: レンズの円の [横, 縦] の倍率。面積は変えない */
export const squeeze=c=>{const k=2**(c.anamorphism*.5);return[1/k,k]};
/** 画面の位置 (x,y) で実際に光が通る穴の縁。返り値 R(th)。中心 o のまわりに、どの向きにも1回だけ縁に当たる形 */
export function hole(c,x=0,y=0){const e=edgy(c),[Rb,bx,by]=barrel(c,x,y),d=Math.hypot(bx,by);let o=[0,0];if(d>1e-6&&d+1>Rb){const lo=Math.max(-1,d-Rb),hi=Math.min(1,d+Rb);const m=lo>=hi?lo:(lo+hi)/2;o=[bx/d*m,by/d*m]}
 const ray=(ax,ay,r,ux,uy)=>{const b=ax*ux+ay*uy,q=b*b-(ax*ax+ay*ay-r*r);return q<0?0:-b+Math.sqrt(q)};
 const R=th=>{const ux=Math.cos(th),uy=Math.sin(th);let r=Rb<1e5?Math.max(0,ray(o[0]-bx,o[1]-by,Rb,ux,uy)):9;let lo=0,hi=ray(o[0],o[1],1,ux,uy);if(e>0){for(let i=0;i<18;i++){const m=(lo+hi)/2,px=o[0]+ux*m,py=o[1]+uy*m;Math.hypot(px,py)<=bladeR(c,Math.atan2(py,px),e)?lo=m:hi=m}}else lo=hi;return Math.min(r,lo)};return{o,R}}
/** 面積が均等になる写像: (u,v) 0〜1 → レンズの円の上の点。bins 個の向きに分け、縁までの長さの2乗を積んだ表を逆引きする */
export function lensMap(c,x=0,y=0,bins=64){const{o,R}=hole(c,x,y),q=2*Math.PI/bins,r=Array.from({length:bins+1},(_,i)=>R(i*q)),A=[0],sq=squeeze(c);for(let i=0;i<bins;i++)A.push(A[i]+(r[i]**2+r[i]*r[i+1]+r[i+1]**2)/3*q/2);const T=A[bins];
 const f=(u,v)=>{const w=v*T;let i=0;while(i<bins-1&&A[i+1]<w)i++;const k=(w-A[i])/Math.max(A[i+1]-A[i],1e-12),a=r[i]**2,b=r[i+1]**2,t=Math.abs(b-a)<1e-9?k:(-a+Math.sqrt(a*a+k*(b*b-a*a)))/(b-a),th=(i+t)*q,l=Math.sqrt(u)*Math.sqrt(a+(b-a)*t);return[(o[0]+l*Math.cos(th))*sq[0],(o[1]+l*Math.sin(th))*sq[1]]};f.area=T/Math.PI;return f}
