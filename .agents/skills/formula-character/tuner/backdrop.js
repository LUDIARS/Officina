// 背景の絵と、地面の影を描く係。値と構図は bg.js、絵の式は bgscene.js。
// 絵(plate)は、構図の枠より少し広い範囲を1枚の画像に描いておき、毎コマはそれを置くだけ。映り込み用の全周(env)と、まわりの光(球面調和)も同じ式から作る。
import * as THREE from 'three';
import {SCENE} from './bgscene.js';
import {SCENES,isBg,shot,window0,toWorld,toCam,lin,tone} from './bg.js';
import {axes} from './campose.js';
import {shOf} from './pbr.js';
const U=1.2,VV=1,RAD=Math.PI/180; // plate が持つ範囲: 横 ±U, 縦 ±VV (枠の高さ = 1)
const ENC=`vec4 enc(vec3 c){c=sqrt(clamp(c*.5,0.,1.));float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);return vec4(c+(n-.5)/255.,1.);}vec3 dec(vec3 c){return c*c*2.;}`;
const QV=`varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,1.,1.);}`;
// 手持ちの画像: 枠の中の場所 p、向き d → 色
const PHOTO=`
uniform sampler2D uPic;uniform vec4 uPicM;uniform float uHz;uniform vec2 uPicL;
vec3 pic(vec2 p,float l){vec2 t=(p-uPicM.zw)*uPicM.xy+.5;vec3 c=textureLod(uPic,t,l).rgb;return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 photoP(vec2 p){return pic(p,max(0.,uPicL.x));}
vec3 photoD(vec3 d){float a=atan(d.x,-d.z);if(abs(a)>1.5708)a=sign(a)*3.14159-a;return pic(vec2(a/1.5708*.62/max(uPicM.x,.2)*.8,clamp(asin(clamp(d.y,-1.,1.))/1.5708,-1.,1.)*.5/max(uPicM.y,.2)),uPicL.y);}`;
const PF=`uniform vec3 uO;uniform vec2 uHh;uniform int uWhat;uniform float uPx;uniform mat3 uRc;varying vec2 q;
#if SC>0
${SCENE}
#else
${PHOTO}
#endif
${ENC}
void main(){
 if(uWhat==0){vec2 p=q*vec2(${U},${VV});
 #if SC>0
 gl_FragColor=enc(view(vec3(uPx,uO.x,uO.y),uRc*vec3((p.x+uHh.y)*uO.z,(p.y-uHh.x)*uO.z,-1.)));
 #else
 gl_FragColor=enc(photoP(p));
 #endif
 }else{float a=q.x*3.14159265,b=(.5-q.y*.5)*3.14159265;b=3.14159265-b;vec3 d=vec3(sin(a)*sin(b),cos(b),cos(a)*sin(b));
 #if SC>0
 gl_FragColor=enc(view(vec3(0.,1.1,0.),d));
 #else
 gl_FragColor=enc(photoD(d));
 #endif
 }}`;
const BF=`uniform sampler2D uT;uniform vec4 uWn;uniform vec3 uHzC;uniform vec4 uA,uB,uY;varying vec2 q; // uY: 写真のカメラの時だけ w=1。絵の場所から、見る向きの下がり方を出す
// uA: ぼかし,明るさ,かすみ,一番遠い所 uB: 足,地面の線,目の高さ,傾き
${ENC}
void main(){vec2 p=uWn.xy+q*uWn.zw;float dw=-dot(uY.xyz,vec3(p,1.)),zl=dw>0.?min(uA.w,uB.z/max(dw,1e-3)):uA.w;float up=uY.w>.5?smoothstep(-.03,.9,1.-uB.w/zl):smoothstep(uB.x-.02,mix(uB.x,uB.y,.9),p.y),r=uA.x*.032*(.10+.90*up);vec2 k=vec2(${(.5/U).toFixed(5)},${(.5/VV).toFixed(5)}),t=p*k+.5;vec3 c=vec3(0.);float H=float(textureSize(uT,0).y)*k.y;
 if(r<.0006)c=dec(textureLod(uT,t,max(0.,log2(length(vec2(dFdx(p.y),dFdy(p.y)))*H))).rgb);else{float l=max(0.,log2(r*H*.42)),n=0.;for(int i=0;i<20;i++){float f=(float(i)+.5)/20.,a=float(i)*2.39996;c+=dec(textureLod(uT,t+vec2(cos(a),sin(a))*sqrt(f)*r*k,l).rgb);n+=1.;}c/=n;}
 float z=uY.w>.5?zl:p.y<uB.y?min(uA.w,uB.z/max((uB.y-p.y)*uB.w,1e-3)):uA.w;c*=uA.y;c=mix(c,uHzC*uA.y,1.-exp(-z*uA.z));
 float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(min(c,1.),1.);
#include <colorspace_fragment>
 gl_FragColor.rgb+=(n-.5)/255.;}`;
// 地面に落ちる影と、足元の接地の影。背景に掛け合わせる
const GV=`#include <common>
#include <shadowmap_pars_vertex>
uniform mat4 uFm;varying vec3 vW;varying vec2 vF;
void main(){vec3 transformed=position,transformedNormal=normalMatrix*normal;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
#include <worldpos_vertex>
#include <shadowmap_vertex>
vW=(modelMatrix*vec4(position,1.)).xyz;vec4 f=uFm*vec4(vW,1.);vF=f.xy*.5+.5;}`;
const GF=`#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform sampler2D uFoot;uniform vec4 uG;uniform vec3 uGc;uniform vec2 uLd;varying vec3 vW;varying vec2 vF; // uG: 濃さ,やわらかさ,接地,影の伸び
void main(){float s=0.,far=max(0.,-dot(vW.xz,uLd)),rot=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.2832;
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
 if(uG.x>.001){DirectionalLightShadow d=directionalLightShadows[0];float r=(.003+.055*uG.y*min(far/max(uG.w,.2),2.2)+.010*uG.y)*.5;for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,a=float(i)*2.39996+rot;vec4 c=vDirectionalShadowCoord[0];c.xy+=vec2(cos(a),sin(a))*sqrt(f)*r*c.w;s+=1.-getShadow(directionalShadowMap[0],d.shadowMapSize,d.shadowIntensity,d.shadowBias-.0006,1.,c);}s/=14.;}
#endif
 s*=uG.x*mix(1.,.35,smoothstep(.3,3.5,far));
 float a1=0.,a2=0.;if(uG.z>.001&&all(lessThan(abs(vF-.5),vec2(.5)))){for(int i=0;i<16;i++){float f=(float(i)+.5)/16.,a=float(i)*2.39996+rot;vec2 o=vec2(cos(a),sin(a))*sqrt(f);a1+=texture2D(uFoot,vF+o*.022).r;a2+=texture2D(uFoot,vF+o*.085).r;}a1/=16.;a2/=16.;}
 float c=1.-(1.-min(1.,a1*.9*uG.z))*(1.-min(1.,a2*.62*uG.z));
 vec3 m=mix(vec3(1.),uGc,clamp(s,0.,1.))*mix(vec3(1.),uGc*.7,clamp(c,0.,1.));gl_FragColor=vec4(pow(m,vec3(1./2.2)),1.);}`;
const SV=`#include <common>
#include <skinning_pars_vertex>
varying float vY;void main(){
#include <skinbase_vertex>
#include <begin_vertex>
#include <skinning_vertex>
#include <project_vertex>
vY=(modelMatrix*vec4(transformed,1.)).y;}`,SF=`varying float vY;void main(){float h=clamp(vY/.11,0.,1.);gl_FragColor=vec4(vec3((1.-h)*(1.-h)),1.);}`;
const v=x=>({value:x}),tri=()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));return g};
/** 写真のカメラの値を three.js のカメラへ */
export function photoCam(cam,P,asp,far=30){const n=.05,f=P.D+far,t=P.t*n,c=asp/2;cam.near=n;cam.far=f;cam.projectionMatrix.makePerspective((P.sx-c)*t,(P.sx+c)*t,(P.sy+.5)*t,(P.sy-.5)*t,n,f,cam.coordinateSystem,cam.reversedDepth);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.position.set(...P.pos);cam.rotation.set(-P.pitch*RAD,P.yaw*RAD,P.roll*RAD,'YXZ');cam.updateMatrixWorld()}
/** look=look.js の係、sun=影を落とす光、height()=体の高さ、big=大きい絵を使うか */
export function createBackdrop({R,scene,sun,look,height,big=true}){
 const cam=new THREE.PerspectiveCamera(),W=look.bg,far0=sun.shadow.camera.far,bias0=sun.shadow.bias;cam.matrixAutoUpdate=true;
 let b=null,S=null,cl=null,ekey='',on=false,plate=null,env=null,foot=null,key='',mats={},pt=null,pc=null,sh=null,T=null,rough=false,r0=false,full=false,yaw=0;
 const os=new THREE.Scene(),oc=new THREE.Camera(),quad=new THREE.Mesh(tri(),null);quad.frustumCulled=false;os.add(quad);
 const back=new THREE.Mesh(tri(),new THREE.ShaderMaterial({vertexShader:QV,fragmentShader:BF,depthTest:false,depthWrite:false,uniforms:{uT:v(null),uWn:v(new THREE.Vector4(0,0,1,1)),uHzC:v(new THREE.Vector3()),uA:v(new THREE.Vector4()),uB:v(new THREE.Vector4()),uY:v(new THREE.Vector4())}}));back.frustumCulled=false;back.renderOrder=-1000;back.visible=false;scene.add(back);
 const fc=new THREE.OrthographicCamera(-.6,.6,.6,-.6,.001,.3),fm=new THREE.Matrix4();fc.position.set(0,-.04,0);fc.up.set(0,0,1);fc.lookAt(0,1,0);fc.updateMatrixWorld();fc.layers.set(3);fm.multiplyMatrices(fc.projectionMatrix,fc.matrixWorldInverse);
 const gu=THREE.UniformsUtils.merge([THREE.UniformsLib.lights,{uG:v(new THREE.Vector4()),uGc:v(new THREE.Vector3()),uLd:v(new THREE.Vector2()),uFoot:v(null)}]);gu.uFm=v(fm);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(24,24),new THREE.ShaderMaterial({vertexShader:GV,fragmentShader:GF,uniforms:gu,lights:true,transparent:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));ground.rotation.x=-Math.PI/2;ground.position.y=.0004;ground.receiveShadow=true;ground.renderOrder=-900;ground.visible=false;ground.frustumCulled=false;scene.add(ground);
 const sm=new THREE.ShaderMaterial({vertexShader:SV,fragmentShader:SF,side:THREE.DoubleSide}),low=new WeakMap();
 const isLow=g=>{let y=low.get(g);if(y===undefined){const P=g.attributes.position;y=9;for(let i=0;P&&i<P.count;i++)y=Math.min(y,P.getY(i));low.set(g,y)}return y<.16};
 const matOf=n=>mats[n]??=new THREE.ShaderMaterial({vertexShader:QV,fragmentShader:PF,defines:{SC:n},depthTest:false,depthWrite:false,uniforms:{uO:v(new THREE.Vector3()),uHh:v(new THREE.Vector2()),uWhat:v(0),uSun:v(new THREE.Vector3()),uKeyC:v(new THREE.Vector3()),uCol:v(new THREE.Vector3()),uRot:v(0),uPic:v(null),uPicM:v(new THREE.Vector4()),uHz:v(0),uPicL:v(new THREE.Vector2()),uPx:v(0),uRc:v(new THREE.Matrix3())}});
 const rt=(w,h,o={})=>new THREE.WebGLRenderTarget(w,h,{depthBuffer:false,minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true,wrapS:THREE.MirroredRepeatWrapping,wrapT:THREE.MirroredRepeatWrapping,...o});
 const size=q=>{const t=q?[768,640]:big?[2304,1920]:[1920,1600],m=R.capabilities.maxTextureSize;return m<2048?[480,320]:m<2304?[1536,1024]:t};
 const safe=f=>{const t=R.getRenderTarget(),a=R.autoClear,s=R.shadowMap.autoUpdate,cc=R.getClearColor(new THREE.Color()).clone(),ca=R.getClearAlpha();R.shadowMap.autoUpdate=false;try{f()}finally{R.setRenderTarget(t);R.autoClear=a;R.shadowMap.autoUpdate=s;R.setClearColor(cc,ca)}};
 /** 一度に長く描かないよう、横の帯に分けて描く */
 function strips(t,n){R.autoClear=false;t.scissorTest=true;for(let i=0;i<n;i++){const y=Math.floor(t.height*i/n),e=Math.floor(t.height*(i+1)/n);t.scissor.set(0,y,t.width,e-y);if(i==n-1)t.texture.generateMipmaps=true;else t.texture.generateMipmaps=false;R.setRenderTarget(t);R.render(os,oc);R.getContext().flush()}t.scissorTest=false}
 const sunDir=()=>{const a=-b.la*RAD,e=b.le*RAD;return[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)]};
 /** 絵と全周を作り直す(値が変わった時だけ) */
 function paint(){const k=JSON.stringify([b.k,b.img,!!b.pic,b.col,...(ph0()?[]:[S.eye,S.d,S.t,S.h,S.px,S.sx,S.rc?.map(v=>+v.toFixed(5))]),b.la,b.le,b.rot,b.z,b.px,b.py,T.kc]),k2=JSON.stringify([b.k,b.img,!!b.pic,b.col,b.la,b.le,b.rot,b.z,b.px,b.py,T.kc]);if(k==key&&(full||rough))return;key=k;full=!rough;const ph=b.k=='img'&&b.pic,n=ph?0:SCENES[b.k]?.n||6,m=matOf(n),u=m.uniforms,[w,h]=size(rough);
  if(!plate||plate.width!=w){plate?.dispose();plate=rt(w,h)}env??=rt(256,128,{wrapS:THREE.RepeatWrapping,wrapT:THREE.ClampToEdgeWrapping});
  u.uO.value.set(S.eye,S.d,S.t);u.uHh.value.set(S.h,S.sx||0);u.uPx.value=S.px||0;S.rc?u.uRc.value.set(...S.rc):u.uRc.value.identity();u.uSun.value.set(...sunDir());u.uKeyC.value.set(...lin(T.kc));u.uCol.value.set(...lin(b.col));u.uRot.value=b.rot*RAD;
  if(ph){if(pc!=b.pic){pt?.dispose();pc=b.pic;pt=new THREE.CanvasTexture(pc);pt.wrapS=pt.wrapT=THREE.MirroredRepeatWrapping;pt.generateMipmaps=true;pt.minFilter=THREE.LinearMipmapLinearFilter}const a=pc.width/pc.height,H=b.z*Math.max(1,1/a),q=Math.log2(pc.height/(H*h/(2*VV)));u.uPic.value=pt;u.uPicM.value.set(1/(H*a),1/H,b.px*.5*H*a,b.py*.5*H);u.uPicL.value.set(q,Math.max(0,Math.log2(pc.height/96)))}
  quad.material=m;safe(()=>{u.uWhat.value=0;strips(plate,rough?1:6);if(k2==ekey)return;ekey=k2;u.uWhat.value=1;strips(env,1);const s=rt(32,16,{minFilter:THREE.LinearFilter,generateMipmaps:false}),d=new Uint8Array(32*16*4);R.setRenderTarget(s);R.render(os,oc);R.readRenderTargetPixels(s,0,0,32,16,d);s.dispose();
   const dc=x=>(x/255)**2*2;let Y=0,N=0;for(let y=0;y<16;y++){const w=Math.cos((y+.5)/16*Math.PI-Math.PI/2);for(let x=0;x<32;x++){const i=(y*32+x)*4;Y+=(.2126*dc(d[i])+.7152*dc(d[i+1])+.0722*dc(d[i+2]))*w;N+=w}}const g=(.40/Math.max(Y/N,.01))**.66;
   sh={d,dc,g}});turn(1)}
 let ty='';
 /** まわりの光は世界の向きで持つので、体を回したら作り直す */
 function turn(f){const k=[yaw.toFixed(1),b.mix,b.lum].join();if(!f&&k==ty)return;ty=k;const c=Math.cos(yaw*RAD),s=Math.sin(yaw*RAD),{d,dc,g}=sh,m=Math.min(1.5,b.mix);
  shOf((x,y,z)=>{const X=x*c-z*s,Z=x*s+z*c,i=((Math.min(15,Math.floor((.5-Math.asin(Math.max(-1,Math.min(1,y)))/Math.PI)*16)))*32+Math.min(31,Math.floor((Math.atan2(X,Z)/(2*Math.PI)+.5)*32)))*4,q=[dc(d[i]),dc(d[i+1]),dc(d[i+2])],l=.2126*q[0]+.7152*q[1]+.0722*q[2];return q.map(v=>Math.max(0,l+(v-l)*m)*g)},500).forEach((q,i)=>W.uSH.value[i].set(...q));
  W.uBgR.value.set(c,s);W.uBgG.value.set(g,m)}
 const z3=new THREE.Vector3(),ph0=()=>b.k=='img'&&b.pic;
 /** 構図から決まる、地面と奥行きの値 */
 const wallW=()=>{const w=SCENES[b.k]?.wall;if(w)back.material.uniforms.uA.value.w=S.d+w[1]};const lay0=()=>{const A=back.material.uniforms;wallW();A.uB.value.set(S.f,S.h,S.eye,S.t);A.uY.value.w=0;look.air(S.d)};
 /** 写真のカメラ P(campose.js の poseOf)。体の左右の回転は今までどおり体だけが回り、背景は正面のまま */
 function lensAim(P,asp,quick){cl=P;rough=!!quick||r0;const[,cy,cz]=toCam(P.pos,yaw),cx=toCam(P.pos,yaw)[0],S0=shot(b,height()),e=Math.max(.03,cy),A=axes(0,P.pitch,P.roll);S={t:P.t,d:cz,h:-P.sy,sx:P.sx,f:S0.f,eye:e,cx,dt:P.D*P.t,px:cx-S0.cx,rc:[A.R[0],A.U[0],A.N[0],A.R[1],A.U[1],A.N[1],A.R[2],A.U[2],A.N[2]]};
  photoCam(cam,P,asp);const a=.5,c=a*asp,q=R.getDrawingBufferSize(new THREE.Vector2()),u=back.material.uniforms;u.uWn.value.set(0,0,c,a);W.uBgW.value.set(-c,-a,2*c/q.x,2*a/q.y);u.uB.value.set(S.f,S.h,e,Math.max(.2,P.D));wallW();u.uY.value.set(A.R[1]*P.t,A.U[1]*P.t,(A.R[1]*P.sx+A.U[1]*P.sy)*P.t-A.N[1],1);look.air(Math.max(.2,P.D))}
 return{cam,get on(){return on},get S(){return on?S:null},hide:[back,ground],get b(){return b},
  /** 値を入れる。x=null で背景なし */
  set(x,quick){rough=r0=!!quick;const was=on;on=isBg(x);b=on?x:null;back.visible=ground.visible=on;if(!on){if(was){look.ground(null);sun.shadow.camera.far=far0;sun.shadow.bias=bias0;sun.shadow.camera.updateProjectionMatrix();key=ty=ekey=''}cl=null;return on}
   S=shot(b,height());cl=null;back.material.uniforms.uY.value.w=0;T=tone(b,b.pic?.guess);if(!was){sun.shadow.camera.far=26;sun.shadow.bias=bias0*(far0-.5)/25.5;sun.shadow.camera.updateProjectionMatrix()}
   const A=back.material.uniforms,k=Math.min(1,b.mix/.7),sg=b.haze*.12,hz=lin(T.hc),sc=lin(T.sc),L=Math.max(...sc);A.uHzC.value.set(...hz);A.uA.value.set(b.blur,b.lum,sg,b.k=='room'?9:b.k=='img'?24:b.k=='plain'?8:SCENES[b.k]?.wall?S.d+SCENES[b.k].wall[1]:45);A.uB.value.set(S.f,S.h,S.eye,S.t);
   gu.uG.value.set(b.gs,b.gr,b.gc,1.5/Math.tan(b.le*RAD)*.5);gu.uGc.value.set(...sc.map(c=>.10+.34*c/L*(.4+.6*c/L)));const s=sunDir();
   look.ground({key:lin(T.kc),shade:sc,haze:hz.map(c=>c*b.lum),mix:b.mix,ex:2**(T.ex*k+b.ex),wrap:b.wrap*b.lum,edge:T.edge,sigma:sg,dist:S.d});return on},
  get dir(){return b},/** カメラのぼけに使う、背景の奥行きの決まり: back=背景の絵の値 wall=[机の端, 奥の紙]の距離 yaw */get lay(){return on?{u:back.material.uniforms,wall:SCENES[b.k]?.wall?.map(v=>S.d+v),bulbs:SCENES[b.k]?.bulbs,yaw,S}:null},
  /** 今の向きと範囲にカメラを置く */
  aim(at,span,y,asp,P,quick){if(!on)return;yaw=y;if(P)return lensAim(P,asp,quick);if(cl){S=shot(b,height());cl=null;rough=r0;lay0()}const w=window0(S,at,span,y);w.W=Math.min(w.W,2);const n=.15,f=S.d+30,t=S.t*n,a=w.W/2,c=a*asp;cam.near=n;cam.far=f;cam.projectionMatrix.makePerspective((w.u-c)*t,(w.u+c)*t,(w.v-S.h+a)*t,(w.v-S.h-a)*t,n,f,cam.coordinateSystem,cam.reversedDepth);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.position.set(...toWorld([S.cx,S.eye,S.d],y));cam.rotation.set(0,y*RAD,0);cam.updateMatrixWorld();
   const q=R.getDrawingBufferSize(new THREE.Vector2());back.material.uniforms.uWn.value.set(w.u,w.v,c,a);W.uBgW.value.set(w.u-c,w.v-a,2*c/q.x,2*a/q.y)},
  /** 1画素だけの窓(押した所を調べる)。返り値=戻す関数 */
  spot(x,y,w,h,cam){const p=cam.projectionMatrix.clone(),e=cam.projectionMatrix.elements,sx=w,sy=h,cx=(x+.5)/w*2-1,cy=1-(y+.5)/h*2;const m=new THREE.Matrix4().set(sx,0,0,-cx*sx,0,sy,0,-cy*sy,0,0,1,0,0,0,0,1);cam.projectionMatrix.premultiply(m);return()=>cam.projectionMatrix.copy(p)},
  /** 描く前に呼ぶ: 絵、足元の影、光 */
  before(meshes){if(!on)return;paint();turn();W.uBgE.value=env.texture;W.uBgP.value=plate.texture;back.material.uniforms.uT.value=plate.texture;{const s=sunDir();z3.set(s[0],0,s[2]).normalize();const c=Math.cos(yaw*RAD),q=Math.sin(yaw*RAD);gu.uLd.value.set(z3.x*c+z3.z*q,-z3.x*q+z3.z*c)}
   if(b.gc>.001){foot??=rt(192,192,{depthBuffer:true,minFilter:THREE.LinearFilter,generateMipmaps:false,wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping});const L=meshes.filter(M=>M.o.visible&&M.geo.index?.count&&isLow(M.geo)),old=L.map(M=>[M.o,M.o.material,M.o.geometry]);for(const M of L){M.o.material=sm;M.o.geometry=M.geo;M.o.layers.enable(3)}safe(()=>{R.setClearColor(0,1);R.autoClear=true;R.setRenderTarget(foot);R.render(scene,fc)});for(const[o,m,g]of old){o.material=m;o.geometry=g;o.layers.disable(3)}gu.uFoot.value=foot.texture}},
  /** 背景と地面だけを消す / 戻す */
  free(){plate?.dispose();env?.dispose();foot?.dispose();pt?.dispose();for(const k in mats)mats[k].dispose();sm.dispose();quad.geometry.dispose();plate=env=foot=pt=null}}}
