// 2つの絵(三面図、モデル、ワイヤーフレームなど)を同じ枠に重ね、線、フェード、濃さで見比べる係。見ている向きと場所の計算と、指とキーボードの操作だけを受け持つ。
// モデルは平行投影で描くので、正面、横、後ろでは三面図と輪郭がずれない。拡大と移動は、どちらにも同じ値を使う。
import {toCam,window0} from './bg.js';
import {axes,poseOf,toScreen} from './campose.js';
const RAD=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),turn=a=>((a+180)%360+360)%360-180;
/** 三面図の絵の向き(度)と、絵→m の合わせ方。A={cx:体の中心の列, by:足の裏の行, h:絵の高さ[m], yaw} (cx と by は絵の幅と高さに対する割合) */
/** host={stage,paper,pic,line,tag} の要素、get={area(),sheet():{A,ar,flat,box},plan():{flat,a,b,top,sheet,way,m,sec,names},alone():動きの再生中}、on={draw(),tap(x,y,出ている物),face(yaw),line(v),move(bool),near()} */
export function createCompare({stage,paper,pic,line},get,on,still){
 const V={yaw:0,pitch:0,at:[0,.8,0],span:1.7},R=()=>[Math.cos(V.yaw*RAD),0,-Math.sin(V.yaw*RAD)],U=()=>{const y=V.yaw*RAD,p=V.pitch*RAD;return[-Math.sin(y)*Math.sin(p),Math.cos(p),-Math.cos(y)*Math.sin(p)]},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 let x=.5,anim=null,key='';const lens=()=>get.lens?.()||null; // 写真のカメラ。無ければ今までどおり
 const ppm=()=>get.area()[1]/V.span;
 /** 世界の点 → 枠の中の px */
 const project=p=>{const[w,h]=get.area(),L=lens();if(L){const[a,b]=toScreen(poseOf(V,L),p);return[w/2+a*h,h/2-b*h]}const S=get.shot?.();if(S){const q=toCam(p,V.yaw),z=Math.max(.1,S.d-q[2]),o=window0(S,V.at,V.span,V.yaw);return[w/2+((q[0]-S.cx)/(z*S.t)-o.u)/o.W*h,h/2-(S.h+(q[1]-S.eye)/(z*S.t)-o.v)/o.W*h]}const d=p.map((v,i)=>v-V.at[i]),k=ppm();return[w/2+dot(d,R())*k,h/2-dot(d,U())*k]};
 /** 三面図の絵が、今の向きと合っているか(度) */
 const off=()=>{const A=get.sheet().A;return A?Math.max(Math.abs(turn(V.yaw-A.yaw)),Math.abs(V.pitch),Math.abs(turn(lens()?.roll||0))):0};
 const shift=(dx,dy)=>{const L=lens(),A=L&&axes(V.yaw,V.pitch,L.roll),r=A?A.R:R(),u=A?A.U:U(),k=1/ppm();V.at=V.at.map((v,i)=>v-r[i]*dx*k+u[i]*dy*k);if(L){V.at=V.at.map(v=>clamp(v,-5,5));return}V.at=[clamp(V.at[0],-.9,.9),clamp(V.at[1],-.1,1.9),clamp(V.at[2],-.9,.9)]};
 const zoom=(f,px,py)=>{const[w,h]=get.area(),L=lens(),s=L?clamp(V.span*f,.15*L.t,30*L.t):clamp(V.span*f,.06,get.shot?.()?get.shot().dt*2:3.2),k=s/V.span,dx=px-w/2+(L?L.sx*h:0),dy=py-h/2-(L?L.sy*h:0);shift(-dx*(1-k),-dy*(1-k));V.span=s};
 /** カメラを今の値に */
 function camera(cam){const[w,h]=get.area(),y=V.yaw*RAD,p=V.pitch*RAD,a=V.span/2,b=a*w/h;Object.assign(cam,{left:-b,right:b,top:a,bottom:-a,near:.1,far:16});cam.position.set(V.at[0]+Math.sin(y)*Math.cos(p)*6,V.at[1]+Math.sin(p)*6,V.at[2]+Math.cos(y)*Math.cos(p)*6);cam.lookAt(...V.at);cam.updateProjectionMatrix();cam.updateMatrixWorld()}
 /** 三面図の絵を、モデルと同じ場所と大きさに置く。返り値 [左,上,幅,高さ] px */
 function place(){const{A,ar,flat,box}=get.sheet(),[w,h]=get.area();if(flat||!A){const k=Math.min(w*.94/(ar*box[2]),h*.94/box[3]);return[w/2-(box[0]+box[2]/2)*ar*k,h/2-(box[1]+box[3]/2)*k,ar*k,k]}const L=lens(),k=L?h/(toScreen(poseOf(V,L),[0,V.at[1],0])[2]*L.t):ppm(),o=project([0,0,0]),H=A.h*k,W=H*ar;return[o[0]-A.cx*W,o[1]-A.by*H,W,H]}
 /** 重ね方を画面に反映する。上の絵(paper)は、左か右のどちらか。変わった時だけ絵の置き場所を返す */
 let dim=false;
 function layout(){const P=get.plan(),{flat}=P,[w,h]=get.area(),l=flat?1:x,way=flat?'line':P.way,a=P.top!='b',q=!flat&&way=='line'&&P.sheet==P.top&&(off()>2.5||get.alone()),p=place(),k=[p.map(v=>v.toFixed(1)),l,q,w,h,flat,way,P.top,P.sheet,P.m,P.sec,P.names].join();if(k==key)return false;key=k;dim=q;
  const share=a?l:1-l;Object.assign(pic.style,{left:p[0]+'px',top:p[1]+'px',width:p[2]+'px',height:p[3]+'px'});paper.hidden=way=='line'&&share<=0;paper.style.clipPath=way!='line'?'':a?`inset(0 ${((1-l)*100).toFixed(2)}% 0 0)`:`inset(0 0 0 ${(l*100).toFixed(2)}%)`;paper.style.opacity=way=='mix'?(a?1-P.m:P.m).toFixed(3):'';paper.classList.toggle('off',q);stage.classList.toggle('flat',!!flat);stage.classList.toggle('nol',way!='line');stage.classList.toggle('fade',way=='fade');stage.classList.toggle('rev',!a);stage.style.setProperty('--sec',P.sec+'s');
  line.style.left=l*100+'%';line.style.setProperty('--in',clamp(l*w,30,w-30)-l*w+'px');line.setAttribute('aria-valuenow',Math.round(l*100));const[A,B]=P.names;line.setAttribute('aria-valuetext',l<=0?`${B}だけ`:l>=1?`${A}だけ`:`${A} ${Math.round(l*100)}%、${B} ${Math.round(100-l*100)}%`);return p}
 /** 枠の中の横の位置に、何が出ているか。重ねて出す時は 'both' */
 const itemAt=px=>{const P=get.plan();return P.flat?'sheet':P.way!='line'?'both':px<x*get.area()[0]?P.a:P.b};
 /** 線を動かす。v=三面図の割合 */
 function setLine(v,end){x=v<.03?0:v>.97?1:v;on.line(x,end)}
 /** 場所と向きへ滑らかに。just=縦長の画面でも span をそのまま使う(省くと、幅に収まるよう引く) */
 function fly(at,yaw,pitch,span,just){if(get.shot?.()&&!lens())pitch=0;const[w,h]=get.area(),s1=just?span:Math.max(span,span*.56*h/w),a={at:V.at.slice(),yaw:V.yaw,pitch:V.pitch,span:V.span},d=turn(yaw-V.yaw),f=e=>{V.at=a.at.map((v,i)=>v+(at[i]-v)*e);V.yaw=turn(a.yaw+d*e);V.pitch=a.pitch+(pitch-a.pitch)*e;V.span=a.span*(s1/a.span)**e};
  if(still){f(1);anim=null;on.draw()}else{anim={t:performance.now(),f};on.draw()}}
 /** 動いている間は true */
 const tick=t=>{if(!anim)return false;const k=clamp((t-anim.t)/460,0,1);anim.f(1-(1-k)**3);if(k>=1)anim=null;return true};
 const stop=()=>anim=null;
 /** すぐにその場所と向きへ */
 const jump=(at,yaw,pitch,span)=>{anim=null;V.at=at.slice();V.yaw=turn(yaw);V.pitch=pitch;V.span=span;on.draw()};
 /** 近い向きの三面図に、ぴったり合わせる */
 const snap=()=>{const A=get.sheet().A;if(A)fly(V.at,A.yaw,0,V.span,true)};
 // ---- 指とマウス。線の上=線、三面図の上=一緒に動かす、モデルの上=回す、2本指=拡大と移動 ----
 const P=new Map();let mode='',moved=0,t0=0,start=null,many=false;let rt=1;const rel=e=>{const r=stage.getBoundingClientRect();rt=r.width>0?get.area()[0]/r.width:1;return[(e.clientX-r.left)*rt,(e.clientY-r.top)*rt]}; // rt: 縮めて出している時の直し
 const ui=e=>e.target.closest?.('button:not([data-n]),#line,.pop');
 stage.addEventListener('pointerdown',e=>{if(ui(e))return;if(e.pointerType=='mouse'&&e.button>2)return;stop();P.set(e.pointerId,rel(e));try{stage.setPointerCapture(e.pointerId)}catch{}
  if(P.size==1){start=rel(e);moved=0;many=false;t0=e.timeStamp;const s=get.sheet();mode=s.flat?'none':e.button||e.shiftKey||(itemAt(start[0])=='sheet'&&!dim)?'pan':'turn'}else{many=true;mode=get.sheet().flat?'none':'pinch'}});
 stage.addEventListener('pointermove',e=>{const a=P.get(e.pointerId);if(!a)return;const b=rel(e),dx=b[0]-a[0],dy=b[1]-a[1];moved=Math.max(moved,Math.hypot(b[0]-start[0],b[1]-start[1]));if(P.size==2&&mode=='pinch'){const[q]=[...P].filter(([i])=>i!=e.pointerId).map(([,v])=>v),l0=Math.hypot(a[0]-q[0],a[1]-q[1]),l1=Math.hypot(b[0]-q[0],b[1]-q[1]);P.set(e.pointerId,b);shift(dx/2,dy/2);if(l0>4&&l1>4)zoom(l0/l1,(b[0]+q[0])/2,(b[1]+q[1])/2);on.move(true);return on.draw()}
  if(P.size>1||mode=='pinch'){P.set(e.pointerId,b);return}if(moved<7*rt)return;P.set(e.pointerId,b);if(mode=='pan')shift(dx,dy);else if(mode=='turn'){const k=150/Math.max(220,Math.min(...get.area()));V.yaw=turn(V.yaw-dx*k);V.pitch=lens()?clamp(V.pitch+dy*k,-60,85):get.shot?.()?0:clamp(V.pitch+dy*k,-15,80);on.face(V.yaw)}else return;on.move(true);on.draw()});
 const up=e=>{if(!P.delete(e.pointerId))return;if(P.size)return;const b=rel(e);on.move(false);if(e.type=='pointerup'&&!many&&moved<7*rt&&e.timeStamp-t0<600){const t=itemAt(b[0]);on.tap(...b,t=='sheet'&&dim?'model':t)}else if(mode=='turn'&&get.plan().sheet&&off()<7&&off()>0)snap();mode='';on.draw()};
 stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);
 stage.addEventListener('wheel',e=>{if(get.sheet().flat||ui(e)&&!e.target.closest('#line'))return;e.preventDefault();stop();const b=rel(e);zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?16:1),-120,120)*(e.ctrlKey?.008:.0022)),...b);on.draw()},{passive:false});
 stage.addEventListener('contextmenu',e=>{if(!ui(e))e.preventDefault()});
 {let d=null;line.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button)return;e.stopPropagation();e.preventDefault();line.focus({preventScroll:true});const[w]=get.area();d=x*w-rel(e)[0];if(Math.abs(d)>34*rt)d=0;line.setPointerCapture(e.pointerId);line.classList.add('on')});
  line.addEventListener('pointermove',e=>{if(d===null)return;const[w]=get.area();setLine(clamp((rel(e)[0]+d)/w,0,1))});const end=()=>{if(d===null)return;d=null;line.classList.remove('on');setLine(x,true)};line.addEventListener('pointerup',end);line.addEventListener('pointercancel',end);
  line.addEventListener('keydown',e=>{const s=e.shiftKey?.1:.02,n={ArrowLeft:x-s,ArrowRight:x+s,ArrowDown:x-s,ArrowUp:x+s,PageDown:x-.1,PageUp:x+.1,Home:0,End:1}[e.key];if(n===undefined)return;e.preventDefault();const v=clamp(n,0,1);setLine(x<=0&&v>0?Math.max(v,.04):x>=1&&v<1?Math.min(v,.96):v,true)})}
 return{jump,V,R,camera,project,layout,place,itemAt,get dim(){return dim},off,fly,tick,stop,snap,shift,zoom,setLine,get line(){return x},set line(v){x=v},touch(){key=''}}}
