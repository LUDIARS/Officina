// カメラの写り: ピントのぼけ、絞りの形、露出、端の暗さ。レンズの式は physcam.js。入れた時だけ、裏で準備してから使う。
// 1) 体だけを、いつもの塗りのまま画面に描いて写し取る 2) 背景と地面だけを描いて写し取る 3) 体の奥行きだけを小さな式で描く
// 4) 体を、画素ごとの奥行きでぼかす(手前の物は後ろへにじみ、後ろの物は手前へにじまない) 5) 背景を、地面の奥行きでぼかす 6) 重ねて、露出と端の暗さを掛ける
// 塗りの式は前と同じ画面へ描くので、組み立て直さない。足す式は、どれも短い。
import {lensMap,gate,lensR} from './physcam.js';
export const LAYER=6;const FAR=7;
const QV=`void main(){gl_Position=vec4(position.xy,0.,1.);}`,
SR=`vec3 dec(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}vec3 enc(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
vec4 un(vec4 c){if(c.a<.004)return vec4(0.);return vec4(dec(min(c.rgb/c.a,1.))*c.a,c.a);}`,
HEAD=`precision highp float;precision highp int;precision highp sampler2D;
`,
COC=`uniform vec4 uP; // ぼけの係数[画素], ピントの奥行き, 一番大きいぼけ, 体の真ん中のぼけ
float coc(float z){return min(uP.x*abs(z-uP.y)/max(z,.02),uP.z);}`,
// 背景の奥行き: 地面、机の端から先の紙、かすむほど遠い所
BGZ=`uniform sampler2D tWd;uniform vec3 uWz;uniform vec4 uY,uBz;uniform vec2 uWl; // uY=絵の場所から見る向きの下がり方, uBz=(目の高さ, 一番遠い所, 縦横比, 背景があるか)
float bgZ(vec2 u){if(uWz.z>.5){float d=texture(tWd,u).r;if(d<1.)return uWz.x*uWz.y/(uWz.y-d*(uWz.y-uWz.x));}vec2 p=vec2((u.x-.5)*uBz.z,u.y-.5);float dw=-dot(uY.xyz,vec3(p,1.)),z=dw>0.?min(uBz.y,uBz.x/max(dw,1e-3)):uBz.y;return uWl.y>0.&&z>uWl.x?uWl.y:z;}`,
PTS=`uniform sampler2D uPt;int cell(vec2 u){ivec2 t=clamp(ivec2(u*9.),ivec2(0),ivec2(8));return t.y*9+t.x;}
float ro(vec2 f){return fract(52.9829189*fract(dot(floor(f),vec2(.06711056,.00583715))));}`;
const GV=`
#include <common>
#include <skinning_pars_vertex>
varying float vZ;
void main(){
#include <skinbase_vertex>
#include <begin_vertex>
#include <skinning_vertex>
#include <project_vertex>
vZ=-mvPosition.z;}`,GF=`varying float vZ;void main(){gl_FragColor=vec4(vZ,1.,0.,1.);}`;
/** 体の画素ごとの (奥行き, ぼけの半径, 体か)。線や毛先のように奥行きの画に無い所は、まわりから借りる */
const PREP=HEAD+COC+`uniform sampler2D uF,uG;out vec4 o;
void main(){ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(uG,0)-1;vec2 g=texelFetch(uG,p,0).xy;float a=texelFetch(uF,p,0).a;if(g.y<.5&&a>.004){float b=1e6;for(int r=1;r<=4&&b>1e5;r*=2)for(int i=0;i<8;i++){ivec2 d=ivec2(i<3?-1:i<5?0:1,i==0||i==3||i==5?-1:i==1||i==6?0:1)*r;vec2 h=texelFetch(uG,clamp(p+d,ivec2(0),s),0).xy;if(h.y>.5)b=min(b,h.x);}g=vec2(b<1e5?b:uP.y,1.);if(b>1e5){o=vec4(uP.y,uP.w,1.,0.);return;}}
 if(a<=.004)g.y=0.;o=vec4(g.x,g.y>.5?coc(g.x):0.,g.y,0.);}`;
/** 升ごとの一番大きいぼけ。uSt=0 集める 1=隣の升まで広げる */
const TILE=HEAD+`uniform sampler2D uT;uniform int uSt;uniform float uBk;out vec4 o;
void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(uT,0)-1;float a=0.;if(uSt==0){for(int y=0;y<8;y++)for(int x=0;x<8;x++){vec3 g=texelFetch(uT,min(ivec2((vec2(p)+(vec2(x,y)+.5)/8.)*uBk),m),0).xyz;if(g.z>.5)a=max(a,g.y);}}else{int k=uBk<8.?3:2;for(int y=-k;y<=k;y++)for(int x=-k;x<=k;x++)a=max(a,texelFetch(uT,clamp(p+ivec2(x,y),ivec2(0),m),0).x);}o=vec4(a);}`;
/** 体のぼけ */
const FIGB=HEAD+SR+PTS+`uniform sampler2D uF,uG,uTl;uniform int uN;uniform float uBk;out vec4 o;
void main(){ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(uF,0)-1;vec4 x=un(texelFetch(uF,p,0));float R=texelFetch(uTl,ivec2(gl_FragCoord.xy/uBk),0).x;if(R<.7){o=x;return;}
 vec3 g=texelFetch(uG,p,0).xyz;bool in0=g.z>.5;float cp=g.y,zp=in0?g.x:1e5,R1=R+.5,Ar=R1*R1/float(uN),lod=max(0.,log2(R1/sqrt(float(uN)))-.3),e=.03+.012*min(zp,20.);vec2 iz=1./vec2(s+1);int row=cell(gl_FragCoord.xy*iz);float a=ro(gl_FragCoord.xy)*6.2831853,ca=cos(a),sa=sin(a);
 vec4 Sn=vec4(0.),Sb=vec4(0.);float Wn=0.,Wb=0.;if(in0){Wb=1./max(cp*cp,.35);Sb=x*Wb;}
 for(int i=0;i<uN;i++){vec3 k=texelFetch(uPt,ivec2(i,row),0).xyz;vec2 d=k.xy*R1,f=gl_FragCoord.xy+d;float r=k.z*R1;ivec2 q=clamp(ivec2(floor(f)),ivec2(0),s);vec3 h=texelFetch(uG,q,0).xyz;
  if(h.z>.5&&h.x<zp-e){float w=clamp(h.y-r+.85,0.,1.)/max(h.y*h.y,.5);if(w>0.){vec4 y=un(textureLod(uF,f*iz,min(lod,log2(max(h.y,1.)))));Sn+=y*w;Wn+=w;}}
  else if(in0){float c=h.z>.5?(h.x>zp+e?min(h.y,cp):h.y):cp,w=clamp(c-r+.85,0.,1.)/max(c*c,.35);if(w>0.){Wb+=w;if(h.z>.5)Sb+=un(textureLod(uF,f*iz,min(lod,log2(max(c,1.)))))*w;}}}
 vec4 b=Wb>0.?Sb/Wb:vec4(0.);if(in0&&cp<1.)b=mix(x,b,smoothstep(.35,1.,cp));float an=clamp(Wn*Ar,0.,1.);o=Wn>0.?Sn/Wn*an+b*(1.-an):b;}`;
/** 背景のぼけ。BULB=奥の電球を、絞りの形の丸で直接描く */
const BACKB=HEAD+SR+COC+BGZ+PTS+`uniform sampler2D uB;uniform int uN,uBn;uniform vec2 uSz,uFull;uniform float uMx;uniform vec4 uBu[26];uniform vec4 uBl;uniform vec3 uBr;uniform vec2 uSq;out vec4 o;
float blR(float th){if(uBl.y<=0.)return 1.;float q=6.2831853/uBl.x,a=mod(th,q)-q*.5;return 1.+(cos(q*.5)/cos(a)-1.)*uBl.y;}
void main(){vec2 u=gl_FragCoord.xy/uSz;float c0=coc(bgZ(u)),R=min(uMx,c0*1.15+2.),lod=max(0.,log2((R+.5)/sqrt(float(uN)))+.35);int row=cell(u);vec3 S=vec3(0.);float W=0.,aS=0.;
 for(int i=0;i<uN;i++){vec3 k=texelFetch(uPt,ivec2(i,row),0).xyz;vec2 q=clamp(u+k.xy*R/uFull,vec2(.001),vec2(.999));float c=coc(bgZ(q)),w=clamp(c-k.z*R+1.,0.,1.)/max(c*c,1.)+1e-6;vec4 y=un(textureLod(uB,q,lod));float h=max(y.r,max(y.g,y.b));y.rgb*=1.+.9*smoothstep(.86,1.,h)*smoothstep(2.,8.,c0);S+=y.rgb*w;aS+=y.a*w;W+=w;}
 S/=W;aS/=W;vec2 f=(u-.5)*uFull;for(int i=0;i<uBn;i++){vec4 b=uBu[i];vec2 l=(b.xy-f)/b.z/uSq;float e=2./b.z+.02,r=length(l);if(r>1.4)continue;float m=1.-smoothstep(1.-e,1.+e*.2,r/blR(atan(l.y,l.x)));vec2 pos=u*2.-1.;pos.x*=uFull.x/uFull.y;m*=1.-smoothstep(uBr.x-e,uBr.x+e,length(l*uSq-pos*uBr.y));S+=vec3(1.,.80,.52)*m*b.w*(.82+.30*smoothstep(.55,1.,r));}
 o=vec4(S,aS);}`;
const OVER=HEAD+SR+COC+BGZ+`uniform sampler2D uF,uB,uB0,uPt,uCo,uTl;uniform vec2 uFull;uniform vec4 uEx,uSh;uniform float uBk;uniform int uN;out vec4 o; // uEx=(明るさ, 端の暗さ, 画角の正接, 採光関数を使うか)
float area(vec2 u){vec2 g=clamp(u*9.-.5,0.,8.),f=fract(g);ivec2 a=ivec2(g),b=min(a+1,8);
 #define AR(x,y) texelFetch(uPt,ivec2(0,(y)*9+(x)),0).w
 return mix(mix(AR(a.x,a.y),AR(b.x,a.y),f.x),mix(AR(a.x,b.y),AR(b.x,b.y),f.x),f.y);}
void main(){vec2 u=gl_FragCoord.xy/uFull;vec4 f=texelFetch(uF,ivec2(gl_FragCoord.xy),0),b=un(texelFetch(uB0,ivec2(gl_FragCoord.xy),0));
 if(uEx.w>.5&&f.a>.01){float r=texture(uTl,u*uFull/uBk/vec2(textureSize(uTl,0))).x;float k=smoothstep(3.,9.,r)*(1.-smoothstep(.94,1.,f.a))*smoothstep(.01,.22,f.a);if(k>0.){float a=mix(f.a,clamp(texture(uCo,u).x,0.,1.),k*.8);f*=a/f.a;}}
 if(uBz.w>.5){float c=coc(bgZ(u));b=mix(b,texture(uB,u),smoothstep(.5,2.,c));}
 vec3 c=f.rgb+b.rgb*(1.-f.a);float a=f.a+b.a*(1.-f.a);
 vec2 p=(u-.5)*vec2(uBz.z,1.)+uSh.xy;float t2=dot(p,p)*uEx.z*uEx.z,v=1./((1.+t2)*(1.+t2));c*=uEx.x*mix(1.,v*area(u),uEx.y);if(uEx.x>1.001)c=mix(c,.8+.2*(1.-exp(-(c-.8)/.2)),step(.8,c));
 float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);c=a>.004?enc(c/a)*a:vec3(0.);o=vec4(min(c,a)+(n-.5)/255.*a,a);}`;
const ADD=HEAD+`uniform sampler2D uF;uniform float uW;out vec4 o;void main(){o=vec4(texelFetch(uF,ivec2(gl_FragCoord.xy),0).xy*uW,0.,1.);}`;
const v=x=>({value:x});
/** ready=ready.js の係、look=塗りの係、ownCam=向きの計算。sdf()=共通の SDF があれば {stamp, val} */
export function createLens({THREE,R,look,scene,sun,bd,gs,ready,world=()=>null}){
 const V2=()=>new THREE.Vector2(),V3=()=>new THREE.Vector3(),V4=()=>new THREE.Vector4(),B={uP:v(V4()),uY:v(V4()),uBz:v(V4()),uWl:v(V2()),tWd:v(null),uWz:v(V3()),uPt:v(null),uFull:v(V2()),uBk:v(16)},mk=(f,u)=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:QV,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false}),
  gm=s=>new THREE.ShaderMaterial({vertexShader:GV,fragmentShader:GF,side:s,blending:THREE.NoBlending,toneMapped:false}),G1=gm(THREE.FrontSide),G2=gm(THREE.DoubleSide),
  M={prep:mk(PREP,{...B,uF:v(null),uG:v(null)}),tile:mk(TILE,{uT:v(null),uSt:v(0),uBk:v(16)}),fig:mk(FIGB,{...B,uF:v(null),uG:v(null),uTl:v(null),uN:v(40)}),back:mk(BACKB,{...B,uB:v(null),uN:v(48),uSz:v(V2()),uMx:v(0),uBn:v(0),uBu:v(Array.from({length:26},V4)),uBl:v(V4()),uBr:v(V3()),uSq:v(new THREE.Vector2(1,1))}),over:mk(OVER,{...B,uF:v(null),uB:v(null),uB0:v(null),uCo:v(null),uTl:v(null),uEx:v(V4()),uSh:v(V4()),uN:v(0)})},
  quad=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)),M.prep),qs=new THREE.Scene(),qc=new THREE.Camera(),sz=V2(),pool={},none=()=>{};quad.frustumCulled=false;qs.add(quad);for(const o of[...bd.hide,gs,sun])o.layers.enable(LAYER);
 const rt=(k,w,h,o={})=>{const a=pool[k];if(a&&a.width==w&&a.height==h)return a;a?.dispose();return pool[k]=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,generateMipmaps:false,depthBuffer:false,stencilBuffer:false,...o})},LIN={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter};
 /** 画面の写し。縮めた絵も持つ(大きくぼかす時の粒を減らす) */
 const shot={};const grab=(k,w,h)=>{let t=shot[k];if(!t||t.image.width!=w||t.image.height!=h){t?.dispose();t=shot[k]=new THREE.FramebufferTexture(w,h);t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter}R.copyFramebufferToTexture(t);const g=R.getContext();R.state.bindTexture(g.TEXTURE_2D,R.properties.get(t).__webglTexture);g.generateMipmap(g.TEXTURE_2D);R.state.unbindTexture();return t};
 const draw=(m,t)=>{quad.material=m;R.setRenderTarget(t);R.render(qs,qc)};
 // ---- 絞りの点の表: 横=点、縦=画面の 9×9 の場所(端ほど欠ける)。4つ目は、真ん中と比べた穴の広さ ----
 let pk='',pt=null;const points=(c,a,n)=>{const k=[c.aperture,c.bladeCount,c.curvatureMin,c.curvatureMax,c.barrelClipping,c.anamorphism,a.toFixed(3),n].join();if(k==pk)return pt;pk=k;const d=new Float32Array(n*81*4),f0=lensMap(c,0,0,48).area;for(let j=0;j<9;j++)for(let i=0;i<9;i++){const f=lensMap(c,((i+.5)/9*2-1)*a,(j+.5)/9*2-1,48),A=f.area/f0;for(let m=0;m<n;m++){const[x,y]=f((m+.5)/n,(m*.38196601+.13)%1);d.set([x,y,Math.hypot(x,y),A],((j*9+i)*n+m)*4)}}pt?.dispose();pt=new THREE.DataTexture(d,n,81,THREE.RGBAFormat,THREE.FloatType);pt.minFilter=pt.magFilter=THREE.NearestFilter;pt.needsUpdate=true;return pt};
 const figs=()=>Object.values(look.mats).flatMap(m=>m.all).filter(M=>M.o.visible&&!M.m.transparent&&M.o.geometry.index?.count);
 /** 奥行きを描く */
 function depth(c,t){const seen=[],mk=c.layers.mask,mu=scene.matrixWorldAutoUpdate;for(const M of figs()){const o=M.o;seen.push([o,o.material,o.onBeforeRender]);o.layers.enable(FAR);o.material=M.m.side==THREE.DoubleSide?G2:G1;o.onBeforeRender=none}c.layers.set(FAR);sun.layers.enable(FAR);scene.matrixWorldAutoUpdate=false;R.setClearColor(0,0);R.autoClear=true;
  try{R.setRenderTarget(t);R.render(scene,c)}finally{for(const[o,m,f]of seen){o.material=m;o.onBeforeRender=f;o.layers.disable(FAR)}c.layers.mask=mk;scene.matrixWorldAutoUpdate=mu}}
 /** 式がそろっているか。まだなら裏で組み立てを頼む */
 function able(c){let ok=true;const T=rt('probe',4,4);for(const m of[M.prep,M.tile,M.fig,M.back])if(!ready(m,quad,qc,qs,T))ok=false;if(!ready(M.over,quad,qc,qs,null))ok=false;const A=figs(),mk=c.layers.mask;c.layers.set(FAR);sun.layers.enable(FAR);try{for(const[m,d]of[[G1,false],[G2,true]]){const X=A.find(M=>(M.m.side==THREE.DoubleSide)==d);if(X&&!ready(m,X.o,c,scene,T))ok=false}}finally{c.layers.mask=mk}return ok}
 const stat={w:0,h:0,ms:0,max:0,bytes:0};
 /** p={c:レンズの値(ピントは決めた後), scale:何分の1の人形として撮るか, gain:明るさの倍率}、P=カメラ(campose.js の poseOf)、c=three.js のカメラ、quick=動かしている間、cone=採光関数の係(無ければ null) */
 function render(p,P,c,quick,cone){const C=p.c,k=R.getRenderTarget(),cc=R.getClearColor(new THREE.Color()).clone(),ca=R.getClearAlpha(),ac=R.autoClear,sm=R.shadowMap.autoUpdate;R.getDrawingBufferSize(sz);const w=sz.x,h=sz.y,asp=w/h,hide=[...bd.hide,gs],vis=hide.map(o=>o.visible),lay=bd.lay,wl=world(),has=vis.some(x=>x);
  const H=gate(C,asp)[1],s=C.focusDistance*1000/p.scale,K=C.focalLength**2/C.aperture/Math.max(s-C.focalLength,1)/H*h/2,cap=h*.08,N=quick?24:56,U=B;
  U.uFull.value.set(w,h);U.uPt.value=points(C,asp,N);U.uBk.value=16;{const z=P.D;U.uP.value.set(K,C.focusDistance,cap,Math.min(cap,K*Math.abs(z-C.focusDistance)/z))}
  if(lay){const A=lay.u.uA.value,b=lay.u.uB.value,y=lay.u.uY.value;U.uY.value.set(y.x,y.y,y.z,0);U.uBz.value.set(b.z,A.w,asp,1);lay.wall?U.uWl.value.set(...lay.wall):U.uWl.value.set(0,0)}else U.uBz.value.set(1,wl?c.far:10,asp,wl?1:0);if(!lay){U.uY.value.set(0,0,0,0);U.uWl.value.set(0,0)}U.tWd.value=wl?wl.tex.depth:null;U.uWz.value.set(c.near,c.far,wl?1:0);
  try{R.setRenderTarget(null);R.autoClear=true;hide.forEach(o=>o.visible=!!wl&&o===wl.back);if(wl)wl.back.material.colorWrite=false;R.render(scene,c);if(wl)wl.back.material.colorWrite=true;const F=grab('f',w,h);hide.forEach((o,i)=>o.visible=vis[i]);R.shadowMap.autoUpdate=false;let B0;{const mk=c.layers.mask;c.layers.set(LAYER);try{R.render(scene,c)}finally{c.layers.mask=mk}B0=grab('b',w,h)}
   const G=rt('g',w,h,{depthBuffer:true}),Q=rt('q',w,h),T0=rt('t0',Math.ceil(w/16),Math.ceil(h/16)),T1=rt('t1',T0.width,T0.height,LIN);depth(c,G);R.autoClear=false;M.prep.uniforms.uF.value=F;M.prep.uniforms.uG.value=G.texture;draw(M.prep,Q);
   M.tile.uniforms.uT.value=Q.texture;M.tile.uniforms.uSt.value=0;M.tile.uniforms.uBk.value=16;draw(M.tile,T0);M.tile.uniforms.uT.value=T0.texture;M.tile.uniforms.uSt.value=1;M.tile.uniforms.uBk.value=cap>32?4:16;draw(M.tile,T1);
   const f=rt('f',w,h);M.fig.uniforms.uF.value=F;M.fig.uniforms.uG.value=Q.texture;M.fig.uniforms.uTl.value=T1.texture;M.fig.uniforms.uN.value=N;draw(M.fig,f);
   let bt=null,mx=0;if(lay||wl){const z=z=>Math.min(cap,K*Math.abs(z-C.focusDistance)/z);mx=Math.max(z(U.uBz.value.y),z(lay?.wall?lay.wall[1]:U.uBz.value.y),z(Math.max(.3,P.D*(wl?.35:.6))));const q=Math.max(.25,Math.min(1,8/Math.max(mx,1))),b=rt('bb',Math.max(4,Math.round(w*q)),Math.max(4,Math.round(h*q)),LIN),u=M.back.uniforms;u.uB.value=B0;u.uN.value=N;u.uSz.value.set(b.width,b.height);u.uMx.value=mx;
    // 電球: 奥の紙の手前に下がった小さな光。ぼけの丸の中の明るさは、丸が大きいほど薄い
    u.uBn.value=0;if(lay?.bulbs){const S=lay.S,rc=S.rc,z0=lay.wall[1]-S.d;lay.bulbs.forEach(([x,y,r],i)=>{const d=[x-S.px,y-S.eye,-z0-S.d],f=(a,b,c)=>d[0]*rc[a]+d[1]*rc[b]+d[2]*rc[c],X=f(0,3,6),Y=f(1,4,7),Z=-f(2,5,8);if(Z<.1)return;const o=Math.min(cap,K*Math.abs(Z-C.focusDistance)/Z),rp=r/(Z*S.t)*h,R=Math.hypot(o,rp)+.6;u.uBu.value[u.uBn.value++].set((X/(Z*S.t)-S.sx)*h,(Y/(Z*S.t)+S.h)*h,R,Math.min(2.4,11*rp*rp/(R*R)+.09))});const e=C.curvatureMax-C.curvatureMin<1e-6?(C.aperture>=C.curvatureMax?1:0):Math.min(1,Math.max(0,(C.aperture-C.curvatureMin)/(C.curvatureMax-C.curvatureMin))),kN=C.aperture/1.4;u.uBl.value.set(C.bladeCount,e,0,0);u.uBr.value.set(C.barrelClipping>0?Math.max(1,kN):1e6,C.barrelClipping*1.2*kN,0);const q2=2**(C.anamorphism*.5);u.uSq.value.set(1/q2,q2)}
    draw(M.back,b);bt=b}
   let co=null;stat.fig=Math.max(...[-.45,.45].map(e=>{const z=Math.max(.1,P.D+e);return K*Math.abs(z-C.focusDistance)/z}));/* 体のぼけが小さい間は、数えても絵が変わらない */if(cone&&stat.fig>3)co=cone({C,P,cam:c,w,h,q:Q,quick,tile:M.tile,rt,draw,A:lensR(C,p.scale)});
   const u=M.over.uniforms;u.uF.value=f.texture;u.uB.value=bt?.texture||null;u.uB0.value=B0;u.uCo.value=co;u.uTl.value=T1.texture;u.uEx.value.set(p.gain,1,P.t,co?1:0);u.uSh.value.set(P.sx,P.sy,0,0);R.autoClear=true;draw(M.over,null);Object.assign(stat,{w,h,max:Math.max(mx,K)})
  }finally{hide.forEach((o,i)=>o.visible=vis[i]);R.shadowMap.autoUpdate=sm;R.autoClear=ac;R.setClearColor(cc,ca);R.setRenderTarget(k)}}
 return{able,render,stat,ADD:()=>mk(ADD,{uF:v(null),uW:v(1)}),/** 採光の係の式がそろっているか */coneAble:x=>x.able(quad,qc,qs,rt('probe',4,4)),free(){for(const k in pool)pool[k].dispose();for(const k in shot)shot[k].dispose();pt?.dispose();for(const k in M)M[k].dispose();G1.dispose();G2.dispose();quad.geometry.dispose()}}}
