// 見た目(塗りと質感と輪郭線)の係。画面、カメラ、ページの部品に触らない。three.js の SkinnedMesh / Mesh に材質をあてて、値を反映する。使い方は 使い方.md。
import * as THREE from 'three';
import {PROC,OPT,PROC_VS_PARS,PROC_VS,PROC_FS_PARS,PROC_FS} from './cel.js';
import {KINDS,REAL_PARS,REAL_FS,COORD,RELIEF,gemGlsl} from './real.js';
import {STYLE_PARS} from './toon.js';
import {HAIR_VP,HAIR_VM,HAIR_FS,hairSet,isHair} from './hair.js';
import {INNER,LINE_STD,createLines,lineFromOld} from './line.js';
import {shadeOf} from './shade.js';
import {PARTS0} from './model.js';
import {regions,only,rest,twin} from './split.js';
import {STYLES} from './styles.js';
import {studioSH} from './pbr.js';
import {thruOf} from './sdflight.js';
const VS=`
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
varying vec3 vN;varying vec3 vV;varying vec4 vC;varying vec2 vUv2;varying float vY;
attribute vec4 color;
#ifdef SMN
attribute vec4 _smn;varying vec4 vSm;
#endif
#ifdef TEX
attribute vec2 uv;
#endif
${PROC_VS_PARS}
${HAIR_VP}
#ifdef GUV
attribute vec2 _guv;varying vec2 vGuv;
#endif

void main(){
${PROC_VS}
${HAIR_VM}
 #ifdef TEX
 vUv2=uv;
 #endif
 vC=color;
 #include <beginnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <defaultnormal_vertex>
 #ifdef SMN
 vec3 sN=_smn.xyz; // ならした法線
 #ifdef USE_SKINNING
 sN=(skinMatrix*vec4(sN,0.)).xyz;
 #endif
 vSm=vec4(normalize((vec4(normalMatrix*sN,0.)*viewMatrix).xyz),_smn.w*127.);
 #endif
 #ifdef HAIR
 {vec3 hd=_hdir.xyz;
 #ifdef USE_SKINNING
 hd=(skinMatrix*vec4(hd,0.)).xyz;
 #endif
 vHd.xyz=normalize((modelMatrix*vec4(hd,0.)).xyz+1e-6);}
 #endif
 #ifdef GUV
 vGuv=_guv;
 #endif
 #include <begin_vertex>
 #include <skinning_vertex>
 #include <project_vertex>
 #include <worldpos_vertex>
 #include <shadowmap_vertex>
 vN=normalize((vec4(transformedNormal,0.)*viewMatrix).xyz);
 vec4 w=modelMatrix*vec4(transformed,1.);vV=cameraPosition-w.xyz;vY=w.y;
}`.replace('attribute vec2 uv;','');
const FS=`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform vec3 uBgK,uBgS,uBgH;uniform vec4 uBgA,uBgW;uniform vec2 uBgR,uBgG;uniform float uBgOn;uniform sampler2D uBgE,uBgP;uniform vec3 uSH[9];
uniform vec3 uBase,uShade,uL,uFlat,uHc,uHc2;uniform vec4 uH1,uH2,uH3,uH4; // 影: 1=濃さ,量,ぼかし,受ける 2=すき間,なめらかさ,2影の濃さ,2影の位置 3=付け方,大きさ,角度,回り込み 4=赤み,色あり,2影の色あり
uniform float uPart,uBias,uRim,uAlpha,uSh,uTexed;uniform sampler2D uMap;
varying vec3 vN;varying vec3 vV;varying vec4 vC;varying vec2 vUv2;varying float vY;
#ifdef SMN
varying vec4 vSm;
#endif
#if defined(RECV)&&defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
float castMask(float e){if(!receiveShadow)return 1.;DirectionalLightShadow q=directionalLightShadows[0];float r=q.shadowRadius;
 #define GS(k) getShadow(directionalShadowMap[0],q.shadowMapSize,q.shadowIntensity,q.shadowBias,k,vDirectionalShadowCoord[0])
 if(e<.001&&uPart<.5)return GS(r);if(e<.001)return(GS(r)+GS(r*1.7)+GS(r*2.4)+GS(r*3.))*.25;return(GS(r+e*3.)+GS(r+e*7.)+GS(r+e*12.))/3.;}
#if defined(STY)&&(STY==7||STY==13)&&defined(HAIR)&&RK==13
// 樹脂と粘土の髪: 薄い髪が重なる所の、数cm以内の影を拾わない(細かい縞になるため)
float castHair(float e){if(!receiveShadow)return 1.;DirectionalLightShadow q=directionalLightShadows[0];float r=q.shadowRadius+e*5.,b=q.shadowBias-.0065;
 #define GB(k) getShadow(directionalShadowMap[0],q.shadowMapSize,q.shadowIntensity,b,k,vDirectionalShadowCoord[0])
 return(GB(r*1.5)+GB(r*3.)+GB(r*5.))/3.;}
#define castMask castHair
#endif // uPart: 点々に抜いた影があるときは、細かくならす
#else
float castMask(float e){return 1.;}
#endif
/*SDF<*//*SDF>*/
${PROC_FS_PARS}
${PROC_FS}
${REAL_PARS.replace('struct Surf',HAIR_FS+'struct Surf')}
#ifndef STY
${REAL_FS}
#endif
${STYLE_PARS}
#ifdef STY
uniform vec4 uS1,uS2,uS3,uS4;uniform vec3 uC1,uC2,uC3,uC4;
/*STY<*/ /*STY>*/
#endif
uniform float uSel,uSelG;uniform vec3 uSelR,uThru;
// 色を使わない塗り(漫画調、水墨、版画、アメコミ)には、環境光と透けを足さない
#ifdef STY
#if STY==9||STY==11||STY==12
#define SDINK 1.
#else
#define SDINK 0.
#endif
#else
#define SDINK step(abs(uStyle-1.),.5)
#endif

// 背景とのなじみ: 光と影の色、明るさ、ふちに回る背景の光、かすみ。背景を選んでいない時は通らない
vec3 bgFit(vec3 c,float l,float nv,float m){
 #if !defined(STY)||(STY!=3&&STY!=7&&STY!=13)
 c*=mix(vec3(1.),mix(uBgS,uBgK,l),m);
 #endif
 c*=uBgA.x;if(uBgA.y>.001){vec2 p=(uBgW.xy+gl_FragCoord.xy*uBgW.zw)*vec2(.416667,.5)+.5;vec3 a=textureLod(uBgP,p,5.5).rgb;a=a*a*2.;c=mix(c,a*uBgA.w,uBgA.y*.55*pow(1.-nv,2.6)*smoothstep(-.1,.5,dot(a,vec3(.33))+.2));}
 return mix(c,uBgH,1.-exp(-length(vV)*uBgA.z));}
#ifdef OVER
uniform sampler2D uOver;uniform vec4 uOverM;uniform float uOverOn;
#endif
void main(){
 vec3 c=uBase;
 #ifdef TEX
 c=texture2D(uMap,vUv2).rgb;
 #endif
 #ifdef HAIR
 c*=hEnds();
 #endif
 #ifdef OVER
 if(uOverOn>.5&&vRestN.z>.02&&vRest.z>0.){vec4 ov=texture2D(uOver,vec2(vRest.x*uOverM.x+uOverM.y,vRest.y*uOverM.z+uOverM.w));c=mix(c,ov.rgb,ov.a);} // 目と口の絵を、正面から写して重ねる
 #endif
 #if defined(FLAT)
 float fa=uAlpha;
 #ifdef VALPHA
 fa*=vC.a;
 #endif
 gl_FragColor=vec4(c*vC.rgb*uFlat,fa);if(uBgOn>.5)gl_FragColor.rgb=bgFit(gl_FragColor.rgb,.5,1.,1.);
 #else
 vec3 N=normalize(vN);vec3 V=normalize(vV);if(!gl_FrontFacing)N=-N;
 float hw=.01+uH1.z*.22;vec3 Nd=N;float gA=vC.a;
 #ifdef SDX
 vec3 sP=cameraPosition-vV;vec4 sQ=sdGet(sP,N,normalize(uL),uH1.w>.001||uSdS.w>.5);if(uSdA.x>.001)gA*=max(0.,mix(1.,sQ.x,uSdA.x)); // SDF の AO は、作っておいた溝の陰に掛ける
 #endif
 #ifdef SMN
 #ifdef STY
 if(uH2.y>.001){vec3 q=normalize(vSm.xyz);if(!gl_FrontFacing)q=-q;Nd=normalize(mix(N,q,uH2.y));}
 #else
 if(uStyle<1.5){vec3 q=normalize(vSm.xyz);if(!gl_FrontFacing)q=-q;Nd=normalize(mix(N,q,uH2.y));}
 #endif
 #endif
 float d=dot(Nd,uL)*.5+.5;float dd=d+uBias*.5-(1.-gA)*.9*uH2.x+.09-uH1.y*.35;float s=smoothstep(.5-hw,.5+hw,dd);float shm=1.;float shR=1.;
 #ifdef RECV
 if(uH1.w>.001){float rawS=1.;
 #ifdef SDX
 if(uSdS.x<.001||uSdS.z<.5)rawS=castMask(uH1.z);if(uSdS.x>.001)rawS=min(rawS,mix(1.,sQ.y,uSdS.x));
 #else
 rawS=castMask(uH1.z);
 #endif
 shm=mix(1.,smoothstep(.35-uH1.z*.3,.65+uH1.z*.3,rawS),uH1.w);s=min(s,shm);shR=mix(1.,smoothstep(.05,.95,rawS),uH1.w);}
 #endif
 vec3 tint=uShade/max(uBase,vec3(.001));if(uH4.y>.5)tint=min(mix(vec3(1.),uHc,.65)*dot(tint,vec3(.2126,.7152,.0722)),vec3(1.1)); // 選んだ色は色みだけ。暗さは部位の影のまま
 tint=max(mix(vec3(1.),tint,uH1.x),vec3(0.));
 #ifdef REAL
 c*=uTint;
 #endif
 vec3 col=c*vC.rgb*mix(tint,vec3(1.),s);
 #ifdef STY
 float alpha=uAlpha;{vec4 rc=styColor(N,Nd,V,normalize(uL),c*vC.rgb,tint,d,dd,shm,shR,gA);col=rc.rgb;
 #if RK==11
 alpha=rc.a;
 #endif
 }
 #else
 #ifdef PROC
 if(uMat>.5)col=toL(procColor(N,V,normalize(uL),dd,shm,toS(c*vC.rgb),toS(c*vC.rgb*tint),s));
 #endif
 float r=pow(1.-max(dot(N,V),0.),2.6);float rl=smoothstep(.42,.50,r*smoothstep(-.1,.5,dot(N,normalize(vec3(uL.x,uL.y*.4,-.15)))));
 col+=rl*uRim*(col*.9+.05);float alpha=uAlpha;
 #ifdef REAL
 vec3 L=normalize(uL);vec3 b0=c*vC.rgb;
 if(uStyle<.5){ if(uH2.z>.001)col*=mix(mix(vec3(1.),uH4.z>.5?min(mix(vec3(1.),uHc2,.65)*.573,vec3(1.1)):vec3(.62,.55,.66),uH2.z),vec3(1.),smoothstep(.5-hw,.5+hw,dd+.34-uH2.w*.30)); // 2影 // アニメのセル塗り: 鮮やかさ、影の色の濃さ、ふちと天面の光
  #if defined(HAIR)&&RK==13
  {vec2 hq=hWave(vHair.xy);float hwp=length(vec2(length(dFdx(vHair.xy)),length(dFdy(vHair.xy))))*.7+1e-7;
   if(uHr4.x>.001){float ln=hLine(hq,hwp);col*=mix(vec3(1.),vec3(1.+(hLock(hq)-.5)*.9*uVary)*mix(vec3(1.),mix(vec3(.38),tint*.5,.5),ln),uHr4.x);}
   if(max(uHr4.z,0.)>.001)col=mix(col,mix(tint,vec3(1.),s),hRing(hq,N,V)*min(1.,.8*uHr4.z)*mix(.35,1.,s));}
  #endif
  vec3 q=toS(col);q=satur(q,uSat*mix(1.10,1.,s));float up=smoothstep(.55,.95,dot(N,normalize(L+vec3(0.,.35,0.))));
  q+=uPop*(rl*.10*(1.-uRim)+up*.045)*s*(q*.7+.3);
  #if defined(TEX)&&!defined(ATLAS)
  float mx=max(q.r,max(q.g,q.b)),mn=min(q.r,min(q.g,q.b));q+=uPop*.5*max(mx-.90,0.)*vec3(1.,.97,1.)+uPop*.16*(mx-mn)*(q-mn)*step(.25,mx-mn);
  #endif
  col=toL(clamp(q,0.,1.));
 }else if(uStyle<1.5){
  float w=1e-3;float tone=0.;
  #if defined(CLOTH)&&RK<=5
  {float fw=fwv(vUVm);Surf sf=surf(vUVm,fw);tone=-(sf.h-.5)*.35*(1.-smoothstep(.2,.6,fw/uSize));}
  #endif
  vec3 H=normalize(L+V);float gl=0.;
  #if RK==7||RK==8||RK==9||RK==4
  gl=smoothstep(.984,.988,dot(N,H))*step(.5,s);
  #endif
  vec3 md=toS(b0);
  float fl=0.; // 顔の線(まゆ、鼻、口、まつ毛)は点にせず、線のまま残す
  #ifdef FACE
  {float l=dot(md,vec3(.299,.587,.114)),mx=max(md.r,max(md.g,md.b)),st=(mx-min(md.g,md.b))/max(mx,.01);float lo=step(vRest.y,1.383);fl=mix(smoothstep(.50,.36,l),smoothstep(.80,.66,l)*step(.18,st),lo);fl=max(fl,smoothstep(.72,.60,l)*step(1.425,vRest.y));}
  #endif
  #if defined(HAIR)&&RK==13
  {vec2 hq=hWave(vHair.xy);float hwp=length(vec2(length(dFdx(vHair.xy)),length(dFdy(vHair.xy))))*.7+1e-7;if(uHr4.y>.001)fl=max(fl,hLine(hq,hwp)*smoothstep(0.,.35,uHr4.y)*mix(.35,1.,uHr4.y));if(uHr4.w>.001){float g=hRing(hq,N,V)*min(1.,uHr4.w*1.1);gl=max(gl,g);fl*=1.-g;}}
  #endif
  col=toL(inkColor(N,V,L,md,md*toS(tint)*.95,dd,shm,tone,gl,fl));
 }else{
  vec4 rc=realColor(N,V,L,b0,shR,gA);col=mix(col,rc.rgb,uMix);
  #if RK==11||RK==31
  alpha=mix(uAlpha,rc.a,uMix);
  #endif
 }
 #endif
 #endif
 #ifdef SDE
 if(SDINK<.5)col=sdAmbient(col,c*vC.rgb,s);
 #endif
 #ifdef SDT
 if(SDINK<.5)col+=c*vC.rgb*uThru*(sdTh*uSdB.w);
 #endif
 if(uBgOn>.5)col=bgFit(col,smoothstep(.22,.78,d)*shm,max(dot(N,V),0.),1.);
 #ifdef REAL
 if(uSel>.001){float k=1.;
  #ifdef SMN
  if(uSelG>.5)k=step(abs(vSm.w-uSelG),.5);
  #endif
  #ifdef CLOTH
  if(uSelR.x>-.5)k*=step(abs(vParam-uSelR.x),.06);
  #endif
  k*=step(uSelR.y,vRest.y)*step(vRest.y,uSelR.z);float e=pow(1.-max(dot(N,V),0.),1.5);col=mix(col,vec3(.02,.62,1.),uSel*k*(.38+.45*e));alpha=max(alpha,uSel*k*.5);}
 #endif
 #ifdef HAIR
 if(uLk.y>.001&&abs(vHair.w-uLk.x)<.0006)col=mix(col,vec3(.02,.62,1.),uLk.y*(.30+.55*pow(1.-max(dot(N,V),0.),1.3))); // 選んだ束
 #endif
 #ifdef SDX
 if(uSdS.w>.5){col=vec3(uSdS.w<1.5?sQ.x:uSdS.w<2.5?sQ.y:min(sQ.x,sQ.y)*.7+.3);col*=col;if(uSdS.w>2.5&&sQ.w>.5)col=vec3(1.,.05,.05);
  #ifdef SDE
  if(uSdS.w>3.5)col=sdBn*3.;
  #endif
  #ifdef SDT
  if(uSdS.w>4.5)col=vec3(sdTh);
  #endif
 } // AO だけ、影だけを白黒で見る
 #endif
 gl_FragColor=vec4(col,alpha);
 #endif
 #include <colorspace_fragment>
}`;
/** 虹彩の円の中心と半径(Gemini の虹彩が使う) */
function irisAt(p){let a=[9,9],b=[-9,-9];for(let i=0;i<p.count;i++){const x=Math.abs(p.getX(i)),y=p.getY(i);a=[Math.min(a[0],x),Math.min(a[1],y)];b=[Math.max(b[0],x),Math.max(b[1],y)]}return{e:[(a[0]+b[0])/2,(a[1]+b[1])/2,(b[0]-a[0])/2,(b[1]-a[1])/2]}}
const FLATS={skirtdark:'skirt',ledge:'lens',lshine:'lens'},ORDER={lens:1,ledge:2,lshine:3}; // 眼鏡: ledge=レンズのふち lshine=絵の塗りだけの映り込み
// 落とす影の濃さが途中のとき、影の絵を点々に抜く(受ける側でぼけて、薄い影になる)
const depthMat=()=>{const u={value:1},m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});m.userData.u=u;m.onBeforeCompile=s=>{s.uniforms.uDens=u;s.fragmentShader=s.fragmentShader.replace('void main() {','uniform float uDens;\nvoid main() {ivec2 q=ivec2(gl_FragCoord.xy)&1;float b=float((q.x^q.y)*2+q.y)*.25+.125;if(b>uDens)discard;')};return m};
const NUM={uSize:['size',1,.001],uDepth:['depth',0],uRough:['rough',.5],uGloss:['gloss',0],uFuzz:['fuzz',0],uVary:['vary',0],uSheenR:['sheen',0],uAO:['ao',0],uFold:['fold',0],uStitch:['stitch',0],uStray:['stray',0],uTrans:['trans',0],uHinge:['hinge',0],uCoat:['coat',0]};
/** createLook() → {add, apply, size, light, glow, show, mats, meshes, lines} */
export function createLook({eye=[.041,1.404],pins=1}={}){
 const LIGHT=new THREE.Vector3(.42,.62,.95).normalize(),lines=createLines(),flats=[],meshes=[],mats={},li=h=>new THREE.Color(h),v=x=>({value:x});
 // 場面全体で1つの値(光、画素)。ほかは部位ごとに持つ
 const opt=Object.fromEntries(Object.entries(OPT).filter(([k])=>k!='uMat').map(([k,x])=>[k,{value:x.value}])),shared={uPx:v(1),uPart:v(0),uOver:v(null),uOverOn:v(0),uOverM:v(new THREE.Vector4()),uEye:v(new THREE.Vector2(...eye)),uHrC:v(new THREE.Vector3(0,1.404,0)),uKey:v(1),uAmb:v(1),uEnv:v(1),uFilm:v(.5),uL:v(LIGHT),uSH:v(Array.from({length:9},()=>new THREE.Vector3())),uBgE:v(null),uBgP:v(null),uBgOn:v(0),uBgK:v(new THREE.Vector3(1,1,1)),uBgS:v(new THREE.Vector3(1,1,1)),uBgH:v(new THREE.Vector3()),uBgA:v(new THREE.Vector4(1,0,0,1)),uBgW:v(new THREE.Vector4(0,0,1,1)),uBgR:v(new THREE.Vector2(1,0)),uBgG:v(new THREE.Vector2(1,1)),uSd:v(null),uSdX:v(Array.from({length:17},()=>new THREE.Vector4(-99,0,0,0))),uSdO:v(new THREE.Vector3()),uSdV:v(new THREE.Vector3(1,1,1)),uSdN:v(new THREE.Vector4(1,1,1,1)),uSdA:v(new THREE.Vector4()),uSdS:v(new THREE.Vector4()),uSdG:v(null),uSdL:v(null),uSdW:v(new THREE.Vector4()),uSdZ:v(new THREE.Vector4()),uSdB:v(new THREE.Vector4()),uSdQ:v(new THREE.Vector2(.02,.02)),uSdK:v(null),uSdE:v(null),uSdC:v(null)};let sdOn=0,sdB=[],sdSrc='';
 const sdFs=s=>s.replace(/\/\*SDF<\*\/[^]*\/\*SDF>\*\//,()=>'/*SDF<*/'+(sdOn?sdSrc:'')+'/*SDF>*/');
 /** mesh に材質をあてる。name = 部品名、e = {base,shade,line,lw,bias,rim,alpha,double,shadow,flat,tex}、map = 地の画像 */
 function add(o,name=o.material.name,e=o.material.userData,map=o.material.map){o.frustumCulled=false;
  if(INNER[name]){o.castShadow=o.receiveShadow=false;return lines.inner(o,name,e)}
  const real=!FLATS[name],m=dress(o,name,e,map);
  if(real){const M={o,m,base:li(e.base),name,e,map,cloth:!!o.geometry.attributes._cloth,rid:'',geo:o.geometry,subs:{}};(mats[name]??={...M,all:[]}).all.push(M);meshes.push(M);if(e.line)M.line=lines.outer(o,name,e)}else flats.push({m,name,of:FLATS[name],o,rid:regions(o.geometry)[0]||''});
  return m}
 function dress(o,name,e,map){const def={},real=!FLATS[name],at=o.geometry.attributes;if(e.tex)def.TEX=1;if(name=='face')def[e.atlas?'OVER':'FACE']=1;if(e.atlas)def.ATLAS=1;if(e.flat&&!real)def.FLAT=1;if(real)def.RECV=1;if(name=='bow')def.SATIN=1;if(name=='hairin')def.INNER=1;if(at._smn)def.SMN=1;if(ORDER[name]){o.renderOrder=ORDER[name];if(!real)def.VALPHA=1}
  const pm=e.atlas?null:PROC[name],cloth=!!at._cloth,has=pm&&(!pm.coords||cloth);if(at._rest)def.RESTA=1;if(isHair(name)&&at._hair)def.HAIR=1;if(at._guv)def.GUV=1;
  if(cloth)def.CLOTH=1;if(has){def.PROC=pm.kind;if(pm.sole)def.SOLE=1;if(pm.plain)def.PLAIN=1}if(real){def.REAL=1;def.RK=1;if(sdOn)def.SDX=sdOn;for(const k of sdB)def[k]=1}
  if(map){map.anisotropy=8;map.wrapS=THREE.RepeatWrapping}
  const V4=(...a)=>v(new THREE.Vector4(...a)),C3=(r=1,g=r,b=r)=>v(new THREE.Vector3(r,g,b)),U=THREE.UniformsUtils.merge([THREE.UniformsLib.lights,{uBase:v(li(e.base)),uShade:v(li(e.shade||e.base)),uBias:v(e.bias||0),uRim:v(e.rim||0),uAlpha:v(e.alpha||1),uMap:v(null),uFlat:C3()}]);U.uMap.value=map;
  Object.assign(U,opt,shared,{uMat:v(1),uBump:v(pm?.bump??0),uTone:v(pm?.tone??0),uSheen:v(pm?.sheen??0),uLit:v(pm?.lit??1),uSel:v(0),uSelG:v(0),uSeamLine:v(1),uSelR:v(new THREE.Vector3(-1,-9,9)),uThru:v(new THREE.Vector3(...thruOf(name))),uTint:C3(),uStyle:v(0),uMix:v(1),uTex:v(e.tex?1:0),uShadeC:v(li(e.shade||e.base)),
   uSat:v(1),uPop:v(0),uDot:v(3),uHatch:v(.5),uInk:v(1),uColorInk:v(0),uBlack:v(.2),uHc:v(li('#fff')),uHc2:v(li('#fff')),uH1:V4(1,0,0,1),uH2:V4(1,0,0,.5),uH3:V4(0,1,-.94,0),uH4:V4(1,0,0,0),uS1:V4(),uS2:V4(),uS3:V4(),uS4:V4(),uC1:v(li('#000')),uC2:v(li('#000')),uC3:v(li('#000')),uC4:v(li('#000'))});
  for(const k in NUM)U[k]=v(NUM[k][1]*(NUM[k][2]||1));if(def.HAIR){for(let i=1;i<5;i++)U['uHr'+i]=V4();U.uHr5=v(0);U.uLk=v(new THREE.Vector2(0,0));U.uHrC=shared.uHrC}
  if(name=='iris'&&at.position){const q=irisAt(at.position);U.uIris=V4(...q.e)}
  const see=!!e.alpha;
  o.material=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:sdFs(FS),uniforms:U,defines:def,lights:true,side:e.double?THREE.DoubleSide:THREE.FrontSide,transparent:see||!real,depthWrite:!see});
  o.castShadow=!e.flat;o.receiveShadow=!!def.RECV;return o.material}
 const KEEP=['uMap','uRim','uBias','uAlpha'],KEEPC=['uBase','uShade','uShadeC'];
 /** 部品 M から、部位 r だけを別に描く分を作る */
 function sub(M,r){const o=twin(M.o,only(M.geo,r),null),m=dress(o,M.name,M.e,M.map),S={o,m,base:M.base.clone(),name:M.name,cloth:M.cloth,rid:r,map0:M.map0,e0:M.e0,part:M};for(const k of KEEP)m.uniforms[k].value=M.m.uniforms[k].value;for(const k of KEEPC)m.uniforms[k].value=M.m.uniforms[k].value.clone();
  if(M.line){S.line=lines.outer(o,M.name,M.e,r);S.line.c=M.line.c.clone();S.line.lw=M.line.lw;S.line.e0=M.line.e0}mats[M.name].all.push(S);return S}
 /** 背景を選んだ時の、光と影とかすみの色(backdrop.js から)。null で背景なし */
 function ground(q){gq=q;const o=shared;o.uBgOn.value=q?1:0;if(!q){shKey='';o.uBgK.value.set(1,1,1);o.uBgS.value.set(1,1,1);lines.air(null);sh9();return}
  const m=q.mix,t=c=>c.map(v=>Math.max(0,1+(v-1)*m));o.uBgK.value.set(...t(q.key));o.uBgS.value.set(...t(q.shade));o.uBgH.value.set(...q.haze);o.uBgA.value.set(q.ex,q.wrap,q.sigma,q.edge||1);const k=t(q.shade),e=q.ex;lines.air(k.map(v=>v*e),q.haze,1-Math.exp(-q.dist*q.sigma))}
 /** 写真のカメラで距離だけが変わった時の、体にかかるかすみ */
 let gq=null;const air=d=>{if(gq&&d!=gq.dist){gq.dist=d;const q=gq,k=q.shade.map(v=>Math.max(0,1+(v-1)*q.mix));lines.air(k.map(v=>v*q.ex),q.haze,1-Math.exp(-d*q.sigma))}};
 const hue=(c,h)=>{c.set(h);c.multiplyScalar(1/Math.max(.2126*c.r+.7152*c.g+.0722*c.b,.02))};
 let G,Ps,Own;const used={env:false};let shKey='';
 /** 撮影室の光(PBR の拡散)。光の向きが変わった時だけ作り直す */
 const sh9=()=>{if(!used.env||shared.uBgOn.value)return;const k=LIGHT.toArray().map(v=>v.toFixed(3)).join();if(k==shKey)return;shKey=k;studioSH(LIGHT).forEach((c,i)=>shared.uSH.value[i].set(...c))};
 const matStyle=n=>{const s=Ps[n]?.style;return s&&s!='auto'?s:G.style},styleOf=(n,r)=>Own?.[r]?.style||matStyle(n);
 function put(M,st){const r=M.rid,n=M.name,w=Own[r],p0=w&&n!='gmetal'?w.q:Ps[n]||{kind:'twill'},c=w?w.cel:G.cel,t=w?w.toon:G.toon,u=M.m.uniforms,sy=styleOf(n,r),h=st.ho?.[r]?.[sy]||shadeOf(n,sy,st.h),X=STYLES[sy];
  // Gemini の質感は「リアル寄り」だけ。絵の塗りでは、これまでの質感の値で描く
  const gem=KINDS[p0.kind]?.gem,p=gem&&sy!='real'&&!isHair(n)?{...(PARTS0[n]||{kind:'metal',...KINDS.metal.d}),mix:p0.mix,color:p0.color}:p0,K=(gem&&sy!='real'&&isHair(n)?KINDS.hair:KINDS[p.kind])||KINDS.twill;
  u.uStyle.value=STYLES[sy].n;u.uSat.value=c.sat;u.uPop.value=c.pop;u.uMat.value=c.weave?1:0;u.uDot.value=t.dot;u.uHatch.value=t.hatch;u.uInk.value=t.ink;u.uColorInk.value=t.color?1:0;u.uBlack.value=t.black;
  {const q=lines.of(n,r);u.uSeamLine.value=!q||q.inn?1:0} // 縫い糸の線も、内側の線の一部
  u.uMix.value=(p.mix??1)*(n=='face'&&!w?G.real.face:1);for(const k in NUM)u[k].value=(p[NUM[k][0]]??NUM[k][1])*(NUM[k][2]||1);
  if(u.uHr1)hairSet(u,p,n=='hairin');
  if(!pins)u.uHinge.value=0; // 丁番の金具は、専用の眼鏡だけの物
  if(p.color){const k=li(p.color);u.uTint.value.set(k.r/Math.max(M.base.r,.004),k.g/Math.max(M.base.g,.004),k.b/Math.max(M.base.b,.004))}else u.uTint.value.set(1,1,1);
  u.uH1.value.set(h.dk,h.pos,h.soft,h.recv);u.uH2.value.set(h.gap,h.sm||0,h.two?h.d2:0,h.p2||0);u.uH3.value.set(h.way||0,h.cell||1,(h.ang??-54)*Math.PI/180,h.wrap||0);u.uH4.value.set(h.red??1,h.col?1:0,h.col2?1:0,0);if(h.col)hue(u.uHc.value,h.col);if(h.col2)hue(u.uHc2.value,h.col2);
  if(!M.e?.flat&&!M.part?.e.flat){M.o.castShadow=h.cast>.1;if(h.cast>.1&&h.cast<.95){if(M.o.visible)shared.uPart.value=1;M.dm??=depthMat();M.dm.userData.u.value=h.cast;M.o.customDepthMaterial=M.dm}else M.o.customDepthMaterial=undefined}
  if(X.set)X.set(u,w?.[sy]||G[sy],p,G[sy]);else for(let i=1;i<5;i++)u['uS'+i].value.set(0,0,0,1);if(X.env)used.env=true;
  {const k=X.n>2?X.n:0;if((M.m.defines.STY||0)!=k){if(k)M.m.defines.STY=k;else delete M.m.defines.STY;M.m.fragmentShader=M.m.fragmentShader.replace(/\/\*STY<\*\/[^]*\/\*STY>\*\//,()=>'/*STY<*/\n'+(k?X.glsl.replace('/*COORD*/',()=>COORD).replace('/*RELIEF*/',()=>RELIEF):'')+'/*STY>*/');M.m.needsUpdate=true}}
  if(M.m.defines.RK!=K.id||(M.gk||'')!=(K.gem||'')){M.gk=K.gem||'';M.m.defines.RK=K.id;M.m.fragmentShader=M.m.fragmentShader.replace(/\/\*GEM<\*\/[^]*\/\*GEM>\*\//,()=>'/*GEM<*/\n'+gemGlsl(K)+'/*GEM>*/');M.m.needsUpdate=true}}
 /** st = {g:全体, p:{素材:質感}, h:全体の影, l:輪郭線{g,p,o}, o:{番号:部位の塗りと質感}, ho:{番号:部位の影}}。o, ho, l.o は、全体から切り離した部位だけ */
 function apply(st){G=st.g;Ps=st.p;Own=st.o||{};used.env=false;const r=G.real,L=st.l||lineFromOld(st.g,st.p);shared.uPart.value=0;shared.uKey.value=r.key;shared.uAmb.value=r.amb;shared.uEnv.value=r.env;shared.uFilm.value=r.film;
  const cutK=k=>Own[k]||st.ho?.[k]||L.o?.[k];
  for(const M of meshes){const on=M.solo?[]:regions(M.geo).filter(cutK);M.o.geometry=rest(M.geo,on);M.o.visible=!M.held&&!lines.hid.has(M.name);if(M.line)M.line.s.geometry=M.o.geometry;
   for(const r in M.subs){const S=M.subs[r],v=on.includes(r);S.o.visible=v&&M.o.visible;if(S.line)S.line.off=!v}for(const r of on)if(!M.subs[r])M.subs[r]=sub(M,r),M.subs[r].o.visible=M.o.visible}
  lines.apply(L);for(const M of meshes){put(M,st);for(const r in M.subs)if(!M.subs[r].line?.off&&M.subs[r].o.visible)put(M.subs[r],st)}
  for(const f of flats){const s=styleOf(f.of,f.rid),k=s=='toon'&&f.name=='skirtdark'?.12:1;f.m.uniforms.uFlat.value.set(k,k,k);f.o.visible=!f.none&&!lines.hid.has(f.of)&&!(f.name=='lshine'&&STYLES[s].bg=='real')}sh9()} // ひだの奥の暗がり(線ではない)
 /** SDF の AO と影の式: 0=入れない(前と同じ式のまま) 1=画素ごとに計算 2=小さく計算した物を読む */
 function sdUse(on,v,src){if(src)sdSrc=src;const b=on<2?[]:[v.env&&'SDE',v.tr&&'SDT'].filter(x=>x);if(on==sdOn&&b.join()==sdB.join())return;sdOn=on;sdB=b;for(const n in mats)for(const M of mats[n].all){on?M.m.defines.SDX=on:delete M.m.defines.SDX;for(const k of['SDE','SDT'])b.includes(k)?M.m.defines[k]=1:delete M.m.defines[k];M.m.fragmentShader=sdFs(M.m.fragmentShader);M.m.needsUpdate=true}}
 /** 素材を出す / 隠す */
 function show(names,on){for(const n of names){on?lines.hid.delete(n):lines.hid.add(n);for(const M of meshes)if(M.name==n){M.o.visible=on;for(const r in M.subs)M.subs[r].o.visible=on&&!M.subs[r].line?.off}for(const f of flats)if(f.of==n)f.o.visible=on&&!f.none}}
 /** 形ごと差し替える(眼鏡)。部位の番号を持つ _smn があれば、部位ごとにも分けられる */
 function reshape(name,g){for(const M of meshes)if(M.name==name)swap(M,g)}
 /** 部品 M だけの形を替える。次の apply() で、部位ごとの分も作り直される */
 function swap(M,g){const name=M.name;{for(const r in M.subs){const S=M.subs[r];S.o.removeFromParent();S.m.dispose();if(S.line){S.line.s.removeFromParent();S.line.s.material.dispose();lines.outs.splice(lines.outs.indexOf(S.line),1)}mats[name].all.splice(mats[name].all.indexOf(S),1)}M.subs={};M.geo=M.o.geometry=g;if(M.line)M.line.s.geometry=g;const a=!!g.attributes._smn;if(a!=!!M.m.defines.SMN){a?M.m.defines.SMN=1:delete M.m.defines.SMN;M.m.needsUpdate=true}}}
 /** 描く大きさ(CSS の幅と高さ)と画素の密度 */
 function size(w,h,dpr,f){shared.uPx.value=f?.px||dpr;lines.size(w*dpr,h*dpr,f?.pen)}
 function glow(name,sub,k,rid){for(const n in mats)for(const M of mats[n].all){const u=M.m.uniforms;u.uSel.value=n==name?k:0;if(n==name){u.uSelG.value=rid||0;u.uSelR.value.set(...(sub||[-1,-9,9]))}}}
 /** 部品 M だけの地の色と線の色を替える(数式の形を作り直したとき) */
 function repaint(M,e){const u=M.m.uniforms;M.e=e;M.base=li(e.base);u.uBase.value=li(e.base);u.uShade.value=li(e.shade||e.base);u.uShadeC.value=li(e.shade||e.base);if(M.line&&e.line){M.line.c=li(e.line);M.line.lw=e.lw||1}}
 /** 部品を全部外す(作り直す前に)。返り値を呼ぶと、外した物を捨てる */
 function clear(){const old=[...meshes.map(M=>M.o),...lines.outs.map(l=>l.s),...flats.map(f=>f.o),...lines.inns.flatMap(i=>[i.o,...Object.values(i.subs)])];meshes.length=flats.length=lines.outs.length=lines.inns.length=0;for(const n in mats)delete mats[n];return()=>{for(const o of old){o.removeFromParent();o.geometry.dispose();o.material.dispose()}}}
 /** 地の画像を差し替える(顔の形を変えたとき)。tex=null で元の画像 */
 function setMap(name,tex){for(const M of mats[name]?.all||[]){M.map0??=M.m.uniforms.uMap.value;M.m.uniforms.uMap.value=tex||M.map0}}
 /** 部品を1つだけ休ませる(held=true で描かない) */
 const hold=(M,on)=>{if(M)M.held=on};
 /** 顔に重ねる絵(顔の画像を持たないモデル)。m = 位置 [m] から絵の座標への [x倍,x足,y倍,y足] */
 function overlay(tex,m){if(m)shared.uOverM.value.set(...m);shared.uOver.value=tex;shared.uOverOn.value=tex?1:0}
 /** 形ごと差し替えたときの地の色(e=null で元に戻す)。e = {base,shade,line,lw,rim,bias,alpha} */
 function restyle(name,e){for(const M of mats[name]?.all||[]){const u=M.m.uniforms;M.e0??={base:M.base.clone(),shade:u.uShade.value.clone(),rim:u.uRim.value,bias:u.uBias.value,alpha:u.uAlpha.value};const q=e?{...M.e0,...e}:M.e0;M.base=new THREE.Color(q.base);u.uBase.value=M.base.clone();u.uShade.value=new THREE.Color(q.shade);u.uShadeC.value=new THREE.Color(q.shade);u.uRim.value=q.rim;u.uBias.value=q.bias;u.uAlpha.value=q.alpha;const see=!!M.clear0||q.alpha<.999;M.m.transparent=see}
  for(const o of lines.outs)if(o.name==name){o.e0??={c:o.c,lw:o.lw};o.none=!!e&&e.line===null;o.c=e?.line?new THREE.Color(e.line):o.e0.c;o.lw=e?.lw??o.e0.lw}}
 return{LIGHT,/** 光の向きを変えた後に呼ぶ(PBR のまわりの光) */relight:()=>sh9(),bg:{uSH:shared.uSH,uBgE:shared.uBgE,uBgP:shared.uBgP,uBgW:shared.uBgW,uBgR:shared.uBgR,uBgG:shared.uBgG},ground,air,sdUse,sd:Object.fromEntries(['uSd','uSdO','uSdV','uSdN','uSdA','uSdS','uSdG','uSdL','uSdW','uSdZ','uSdB','uSdQ','uSdK','uSdE','uSdC','uSdX'].map(k=>[k,shared[k]])),add,setMap,overlay,hold,restyle,reshape,swap,repaint,clear,show,apply,size,glow,mats,meshes,flats,lines,styleOf,/** 髪の輪の中心(静止姿勢) */ring(x,y,z){shared.uHrC.value.set(x,y,z)},/** 光の来る向き(世界座標) */light(d){LIGHT.copy(d).normalize();sh9()}}}
