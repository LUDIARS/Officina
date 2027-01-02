// 粘土: 手でこねた人形。表面はでこぼこで、指の跡が残り、つやは少ない。角は丸く見える。
import {LAB} from './lab.js';import {PAINT} from './paint.js';import {PBR_LIB} from './pbr.js';
export const CLAY={
 name:'粘土',bg:'real',hair:'c',line:'real',shade:'real',env:true,
 note:'手でこねた粘土の人形です。でこぼこと指の跡が残り、つやは少なめです。',
 d:{lump:.6,fin:.55,fs:13,soft:.7,ss:.6,gl:.25,sat:1.06,env:1,ev:0},
 P:[['lump','でこぼこ',0,1.5,.01],['fin','指の跡',0,1.5,.01],['fs','指の跡の大きさ mm',6,40,.5],['soft','丸み',0,1,.01],['ss','粘土の透け',0,1.5,.01],['gl','しっとりしたつや',0,1,.01],['sat','鮮やかさ',.5,1.6,.01],['env','映り込み',0,2,.01],['ev','明るさ（露出）',-1.5,1.5,.05]],
 lineStd:{out:0,ia:.5,ih:0,iw:1.6},
 set(u,p){u.uS1.value.set(p.lump,p.fin,p.fs*.001,p.soft);u.uS2.value.set(p.ss,p.gl,p.sat,p.env);u.uS3.value.set(2**p.ev,0,0,0)},
 glsl:LAB+PAINT+PBR_LIB+`
// 指の跡: 升目ごとに1つ置いた渦。返り値 = (筋の高さ 0〜1, 押した深さ 0〜1)
vec2 finger(vec2 q,float z,float w){vec2 p=q/z,i=floor(p),f=p-i-.5;vec2 r=hash22(i+3.7),o=(hash22(i*1.9+21.)-.5)*.42;if(r.x>.5)return vec2(.5,0.);f=rot2(r.y*6.28)*(f-o);f.y*=.85;float d=length(f),m=1.-smoothstep(.12,.23,d+(vnoise(f*5.+r*9.)-.5)*.12);if(m<.01)return vec2(.5,0.);float a=atan(f.y,f.x+.06),rr=length(f+vec2(.06,-.03))*z/.00052+sin(a*2.+r.x*6.)*1.1+a*.16;float aa=1.-smoothstep(.25,.9,w/.00052);return vec2(.5+.5*cos(rr*6.2832*.5)*aa,m);}
vec4 styColor(vec3 N0,vec3 Nd,vec3 V,vec3 L,vec3 b0,vec3 tint,float d,float dd,float shm,float sh,float fold){
 float fr=dot(N0,V);
 #if defined(HAIR)&&RK==13
 sh=mix(.62,sh,smoothstep(.05,.50,dot(N0,L))*smoothstep(.12,.50,fr));
 #endif
 float w=pxm(),off=uH1.y*.5,ao=mix(1.,mix(.30,1.,fold),min(uH2.x,1.));vec2 q=canvasUv(w);vec3 N=normalize(mix(N0,Nd,uS1.w*.8));
 // こねた面: 大きいでこぼこ、へらの跡、細かい粒
 float h=(n3(vRest*38.)-.5)*.0030+(n3(vRest*88.+4.)-.5)*.0013+(n3(vRest*240.+8.)-.5)*.00035*(1.-smoothstep(.0008,.003,w));h*=uS1.x*FACEK;
 vec2 fg=finger(q,uS1.z*1.75,w),f2=finger(rot2(.6)*q+uS1.z*vec2(.63,.41),uS1.z*2.3,w);
 #if defined(HAIR)&&RK==13
 {float hr=smoothstep(.35,.9,w*.8/(fwidth(vHair.x)+1e-7));fg=mix(vec2(.5,0.),fg,hr);f2=mix(vec2(.5,0.),f2,hr);}
 #endif
 float fm=max(fg.y,f2.y)*uS1.y;h-=(fg.y*.0006+f2.y*.0006)*uS1.y*FACEK;h+=((fg.x-.5)*fg.y+(f2.x-.5)*f2.y)*.00010*uS1.y*FACEK;
 #if defined(HAIR)&&RK==13
 {vec2 hq=hWave(vHair.xy);float ke=1.-smoothstep(.05,.17,max(fwidth(vHair.x)/uHr1.y,w/uHr1.y*.5)),l=vnoise(vec2(hq.x/(uHr1.y*1.5)+9.,hq.y*4.+vHair.w*5.));ke*=smoothstep(.25,.8,w*.8/(fwidth(vHair.x)+1e-7));h+=smoothstep(.1,.9,l)*uHr1.y*.55*uHr1.z*ke;ao*=mix(1.,smoothstep(-.05,.45,l)*.5+.5,ke);}
 #endif
 N=bumpH(N,h,smoothstep(.0,.35,fr));N-=2.*min(dot(N,V),0.)*V;float nv=max(dot(N,V),.02),nv0=max(abs(fr),.02);
 vec3 A=okl(b0);A.yz*=uS2.z;A.x=mix(A.x,.12+.84*A.x,.6*(1.-.6*SKIN));A.x+=(n3(vRest*30.+2.)-.5)*.018+(solid(3.,w)-.5)*.012;A.yz+=(vec2(n3(vRest*26.),n3(vRest*23.+6.))-.5)*.010;
 vec3 al=min(unl(A),vec3(.86))*mix(vec3(1.),vec3(1.06,.97,.92),SKIN);float rough=clamp(.78-.34*uS2.y-fm*.10*uS2.y+(solid(2.4,w)-.5)*.10,.2,1.);
 vec3 H=normalize(L+V),Ek=vec3(1.,.97,.925)*1.10*uBgK,R=reflect(-V,N);float a=rough*rough,NL=dot(N,L)-off,nl=sat(NL),nh=sat(dot(N,H)),lh=sat(dot(L,H)),k=uS2.x*(.7+.3*SKIN)+uH3.w;
 vec3 wl=vec3(.40,.30,.24)*k*(.4+.86*uS1.w),D=clamp((vec3(NL)+wl)/(1.+wl),0.,1.),sc=pow(vec3(sh),vec3(1./(1.+.35*k),1./(1.+.12*k),1.));
 float cv=sat(.5+h*260.);ao*=mix(1.,.78+.30*cv,.6);
 vec3 col=al*(Ek*D*sc+irr(normalize(mix(N,N0,.3)))*.80*aoC(ao,al)*mix(vec3(1.),vec3(1.42,1.,.86),SKIN*.8));
 // ざらついた面の、斜めから見た時の明るさ
 col+=al*pow(1.-nv,3.)*irr(N)*.35;
 {vec2 g=dfg(rough,nv);vec3 f0=vec3(.035);col+=(Ek*PI*nl*sh*min(Dg(nh,a),20.)*Vg(nl,nv,a)*Fs(f0,lh)+envP(R,rough)*(f0*g.x+g.y)*uS2.w*ao*(gl_FrontFacing?mix(.5,1.,sh):.15))*(.45+uS2.y*1.3);}
 {float q2=1.-sat(dot(N0,L)*1.3+.1-off)*sh;vec3 ht=vec3(pow(.5,uH1.x-1.));if(uH4.y>.5)ht*=mix(vec3(1.),uHc/max(max(uHc.r,max(uHc.g,uHc.b)),.05),.85);col*=mix(vec3(1.),ht,q2);}
 #if RK==11
 {float F=.04+.96*pow(1.-nv0,5.);return vec4(vec3(1.),clamp(F*.5+pow(sat(dot(N0,H)),90.)*.35,0.,1.));}
 #endif
 return vec4(mix(neutral(max(col*uS3.x,0.)),film(max(col*uS3.x,0.)),.2),uAlpha);}
`};
