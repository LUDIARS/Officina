// アメコミ: 平らな強い色、墨でつぶした影、色の網点。線は太い。
import {LAB} from './lab.js';
export const COMIC={
 name:'アメコミ',bg:'cel',hair:'c',line:'tone',shade:'tone',
 note:'強い色の面と、墨でつぶした影、色の網点で見せます。線は太めです。',
 d:{dot:5.5,dt:.7,ink:.55,sat:1.35,hi:.6,pap:.25,c2:'',c3:''},
 P:[['dot','網点の大きさ',2.5,14,.1],['dt','網点の濃さ',0,1,.01],['ink','墨の影の量',0,1,.01],['sat','鮮やかさ',.6,2,.01],['hi','光の形',0,1,.01],['pap','刷り紙の黄ばみ',0,1,.01]],
 C:[['c2','網点の色','#e8505a'],['c3','墨の色','#14121c']],
 sh:{dk:1,col:'',pos:0,soft:0,sm:.8,recv:1,cast:1,gap:1},shP:['dk','pos','soft','sm'],
 lineStd:{w:2.3,pen:.85,fix:1,col:'#14121c',ia:1,ih:.9,iw:1.5,ip:.6},
 set(u,p){u.uS1.value.set(p.dot,p.dt,p.ink,p.pap);u.uS2.value.set(p.sat,p.hi,0,0);u.uC2.value.set(p.c2||'#000');u.uC3.value.set(p.c3||'#14121c');u.uS3.value.set(0,p.c2?1:0,0,0)},
 glsl:LAB+`
float dotsC(vec2 fc,float sz,float a,float v){vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*fc/sz;vec2 f=fract(p)-.5;float r=sqrt(clamp(v,0.,1.))*.62,e=.75/sz;return 1.-smoothstep(r-e,r+e,length(f));}
vec4 styColor(vec3 N0,vec3 Nd,vec3 V,vec3 L,vec3 b0,vec3 tint,float d,float dd,float shm,float sh,float fold){
 vec2 fc=gl_FragCoord.xy/uPx;float nv=max(dot(N0,V),0.);vec3 A=okl(b0);float C=length(A.yz);A.yz*=uS2.x*(1.+.15*smoothstep(.04,.12,C));A.x=mix(A.x,smoothstep(0.,1.,A.x),.35);
 float k=mix(1.,sh,smoothstep(0.,.28,dot(Nd,L))),x=min(dd,mix(.20,1.,k)),hw=.006+uH1.z*.10;
 vec3 S=shadeLab(b0,tint,uH1.x,.6);S.yz*=uS2.x*1.1;S.x*=.94;if(uH4.y>.5)S=dye(S,uHc,.8);if(uS3.y>.5)S=dye(S,uC2,.75);
 vec3 flat0=unl(A),shd=unl(S);
 float s1=smoothstep(.5-hw,.5+hw,x);vec3 col=mix(shd,flat0,s1);
 // 網点: 明るい面の中で、影に近づくほど大きい点。影の中は地の色の点を抜く
 {float v=(1.-smoothstep(.50,.80,x))*.85*uS1.y*s1;
  #if SKINI==1
  v*=.8;
  #endif
  col=mix(col,shd,dotsC(fc,uS1.x,.32,v)*step(.02,v));float u=(smoothstep(.22,.5,x))*.35*uS1.y*(1.-s1);col=mix(col,mix(shd,flat0,.75),dotsC(fc,uS1.x,.32,u)*step(.02,u));}
 // 墨: 深い影、すき間、輪郭の裏側。光の側へ向けて、くさび形の線でほどける
 {float ed=smoothstep(.42,.08,nv)*smoothstep(.15,-.45,dot(N0,L)),th=mix(-.25,.30,uS1.z),y=x-ed*.35-(1.-fold)*.10;float sp=vRest.y*260.+vRest.x*120.+vRest.z*90.;float we=abs(fract(sp)-.5)*.22*clamp(1.-fwidth(sp)*2.,0.,1.);float ik=1.-smoothstep(-.008,.008,y-th+we*(1.-float(SKINI))-.05);
  #if SKINI==1
  ik=0.; // 顔と肌は墨でつぶさない
  #endif
  
  #if RK==9
  ik*=.0; // 金属は下の映り込みの帯で見せる
  #endif
  col=mix(col,uC3,ik*step(.001,uS1.z));}
 #if defined(HAIR)&&RK==13
 {vec2 hq=hWave(vHair.xy);float hwp=length(vec2(length(dFdx(vHair.xy)),length(dFdy(vHair.xy))))*.7+1e-7;float l=smoothstep(.30,.26,hLock(hq))*smoothstep(.85,.5,x);col=mix(col,uC3,l*min(1.,uS1.z*1.3)*(1.-smoothstep(.1,.5,hwp/uHr1.y)));
  float rg=hRing(hq,N0,V)*step(.02,uS2.y+uHr4.z);col=mix(col,unl(vec3(min(A.x+.25,.98),A.yz*.55)),rg*step(.4,x)*min(1.,uS2.y*1.4+uHr4.z));}
 #else
 {float nh=max(dot(N0,normalize(L+V)),0.),g=0.;
  #if RK==4||RK==6||RK==7
  g=step(mix(.995,.955,uS2.y),nh);
  #elif RK==8||RK==9||RK==11
  g=step(mix(.998,.972,uS2.y),nh);
  #endif
  #if RK==9
  {float ry=reflect(-V,N0).y*.5+.5;col=mix(col,uC3,step(.45,ry)*step(ry,.50));col=mix(col,unl(vec3(.95,A.yz*.3)),step(.60,ry)*step(ry,.74));}
  #endif
  col=mix(col,vec3(1.),g*s1*step(.01,uS2.y));}
 #endif
 col*=mix(vec3(1.),vec3(1.,.955,.84),uS1.w);col+=(1.-col)*.02*uS1.w;
 return vec4(col,uAlpha);}
`};
