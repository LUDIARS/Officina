// フィギュア: 樹脂を成形して塗った人形。表面は布でも肌でも同じ樹脂で、色の塗りと、影とくぼみに吹いた淡い塗装で見せる。
import {LAB} from './lab.js';import {PAINT} from './paint.js';import {PBR_LIB} from './pbr.js';
export const FIG={
 name:'フィギュア',bg:'real',hair:'c',line:'real',shade:'real',env:true,
 note:'樹脂の人形に色を塗った見た目です。布目は出さず、くぼみと影に淡い塗装を吹きます。',
 d:{gl:.45,mt:.5,sp:.6,dr:.35,ss:.6,gv:.5,size:.5,env:1,ev:0,c3:''},
 P:[['gl','樹脂のつや',0,1,.01],['mt','つや消しの粉っぽさ',0,1,.01],['sp','影の塗装',0,1.5,.01],['dr','角の明るい塗装',0,1.5,.01],['ss','樹脂の透け',0,1.5,.01],['gv','溝の深さ',0,1.5,.01],['size','光の大きさ',0,1,.01],['env','映り込み',0,2,.01],['ev','明るさ（露出）',-1.5,1.5,.05]],
 C:[['c3','影の塗装の色','#a0506a']],
 lineStd:{out:0,ia:.4,ih:0},
 set(u,p){u.uS1.value.set(p.gl,p.mt,p.sp,p.dr);u.uS2.value.set(p.ss,p.gv,p.size,p.env);u.uS3.value.set(2**p.ev,0,p.c3?1:0,0);u.uC3.value.set(p.c3||'#000')},
 glsl:LAB+PAINT+PBR_LIB+`
vec4 styColor(vec3 N0,vec3 Nd,vec3 V,vec3 L,vec3 b0,vec3 tint,float d,float dd,float shm,float sh,float fold){
 float fr=dot(N0,V);
 #if defined(HAIR)&&RK==13
 sh=mix(.62,sh,smoothstep(.05,.50,dot(N0,L))*smoothstep(.12,.50,fr)); // 薄い髪の重なりで出る影の縞を、斜めの面ではならす
 #endif
 float w=pxm(),occ=gl_FrontFacing?mix(.45,1.,sh):.10,off=uH1.y*.5,ao=mix(1.,mix(.30,1.,fold),min(uH2.x,1.)),gr=0.;vec3 N=normalize(mix(N0,Nd,.25));
 #ifdef INNER
 occ*=.25;ao*=.5;
 #endif
 // 成形の溝: 髪は束の形、ほかは表面のごくわずかな波
 #if defined(HAIR)&&RK==13
 {vec2 hq=hWave(vHair.xy);float ok=smoothstep(.3,.9,vHd.w),h=hLock(hq),h2=vnoise(vec2(hq.x/uHr1.y*2.7+3.,hq.y*9.+vHair.w*7.));float hp=max(fwidth(vHair.x)/uHr1.y,w/uHr1.y*.5);gr=h*.7+.15+(h2-.5)*.3*(1.-smoothstep(.06,.20,hp));float ke=(1.-smoothstep(.03,.12,hp))*smoothstep(.10,.50,fr);ke*=smoothstep(.25,.8,w*.8/(fwidth(vHair.x)+1e-7)); /* 束の詰まった所は溝も浅く */ N=bumpH(N,gr*uHr1.y*.34*ok*ke,uS2.y*uHr1.z);gr=mix(.5,gr,ok*(1.-smoothstep(.05,.17,hp)));}
 #else
 N=bumpH(N,(n3(vRest*60.)-.5)*.0006,uS2.y*.5*FACEK);
 #endif
 // 裏側や、面の向きが奥を向いた髪: 映り込みを抑え、向きを手前に折り返す(灰色に光らせない)
 occ*=mix(.12,1.,smoothstep(-.05,.30,fr));N-=2.*min(dot(N,V),0.)*V;vec3 Nz=N0-2.*min(fr,0.)*V;
 float nv=max(dot(N,V),.02),nv0=max(abs(fr),.02);vec3 A=okl(b0);
 // 塗装: 影とくぼみに同じ系統の濃い色を吹き、角と上の面は明るく
 float cav=1.-ao;cav=max(cav,(1.-smoothstep(.1,.6,gr))*.55*float(RK==13)*uS2.y);float low=smoothstep(.62,.18,dd)*.55,edge=pow(1.-nv0,3.)*.5,sp=clamp((cav*1.2+low+edge)*uS1.z,0.,1.);
 vec3 S=A;S.x*=mix(.80,.90,SKIN);S.yz=S.yz*1.18+mix(vec2(.006,-.020)*(1.-smoothstep(.03,.14,length(A.yz))),vec2(.050,.028),SKIN);if(uS3.z>.5)S=dye(S,uC3,.8);if(uH4.y>.5)S=dye(S,uHc,.6);
 vec3 c=mix(A,S,sp);c.x+=uS1.w*(.045*smoothstep(.2,.9,N0.y*.5+.5)+.05*smoothstep(.55,.95,gr)*float(RK==13))*(1.-sp)*smoothstep(1.,.6,A.x);
 #if SKINI==1
 c.yz+=vec2(.012,.006)*uS1.z*(1.-nv0);
 #endif
 vec3 al=unl(c);{float lm=mix(.88,.95,SKIN);al*=lm/max(lm,max(al.r,max(al.g,al.b)));}al*=mix(vec3(1.),vec3(1.01,.95,.90),SKIN);float metal=0.,rough=mix(.62,.20,uS1.x),coat=.25+.55*uS1.x,f=.5;
 #if RK==9
 metal=.85;rough=.34;coat=.2;
 #elif RK==4||RK==7||RK==8
 rough*=.72;coat=min(1.,coat+.3);
 #elif RK<=5
 rough=min(.85,rough+.14);coat*=.5;
 #elif SKINI==1
 rough=min(.8,rough+.10);coat*=.35;
 #endif
 rough=clamp(rough+(solid(2.2,w)-.5)*.10*uS1.y+uS1.y*.10-.05,.10,.95);vec3 nx=dFdx(N),ny=dFdy(N);rough=sqrt(sat(rough*rough+min(.3,.25*(dot(nx,nx)+dot(ny,ny)))));
 #if RK==11
 {float nb=nv0,F=.04+.96*pow(1.-nb,5.);vec3 e=envP(reflect(-V,N0),.05)*F*uS2.w*1.6+vec3(1.)*pow(sat(dot(N0,normalize(L+V))),400.)*.6;float l=max(e.r,max(e.g,e.b));float a=sat(l+.05);return vec4(e/max(a,.05),a);}
 #endif
 vec3 f0=mix(vec3(.16*f*f),al,metal),H=normalize(L+V),Ek=vec3(1.,.975,.94)*1.12*uBgK,R=reflect(-V,N);float a=max(rough*rough,.002),ak=min(1.,a+uS2.z*.14*(1.-a)),nl=sat(dot(N,L)-off),nh=sat(dot(N,H)),lh=sat(dot(L,H));
 // 樹脂の中で散る光: 影の境目がやわらかく、赤みが回る
 float k=uS2.x*(.5+.5*SKIN)+uH3.w;vec3 wl=mix(vec3(.22),vec3(.42,.24,.17),.5+.5*SKIN)*k,D=clamp((vec3(dot(mix(N,N0,.4),L)-off)+wl)/(1.+wl),0.,1.),sc=pow(vec3(mix(1.,sh,smoothstep(0.,.28,dot(N0,L)))),vec3(1./(1.+.5*k),1./(1.+.15*k),1.));
 vec3 col=al*(1.-metal)*(Ek*D*sc+irr(normalize(mix(N,N0,.3)))*(.74+.10*SKIN)*aoC(mix(.45,1.,ao),al)*mix(vec3(1.),mix(vec3(1.5,.92,.74),vec3(1.15,.98,.92),sh*sat(dot(N0,L)+.4)),SKIN*min(1.,uS2.x*1.6)));col+=al*sqrt(al)*pow(1.-nv0,2.)*sat(.5-.5*dot(N0,L))*k*.10;
 {vec2 g=dfg(rough,nv);col+=Ek*PI*nl*sh*min(Dg(nh,ak),40.)*Vg(nl,nv,a)*Fs(f0,lh)+envP(R,rough)*(f0*g.x+g.y)*uS2.w*mix(.35,1.,ao)*.9*occ;}
 {vec3 Nc=normalize(mix(Nz,N,.7));float rc=mix(.42,.14,uS1.x)+.12*uS1.y,ac=rc*rc+uS2.z*.05,nc=max(dot(Nc,V),.02),lc=sat(dot(Nc,L)-off),F=(.04+.96*pow(1.-nc,5.))*coat;col*=1.-F*occ;col+=Ek*PI*lc*sh*min(Dg(sat(dot(Nc,H)),ac),30.)*Vg(lc,nc,ac)*(.04+.96*pow(1.-lh,5.))*coat+envP(reflect(-V,Nc),rc)*F*uS2.w*.8*mix(.3,1.,ao)*occ;}
 {float q=1.-sat(dot(N0,L)*1.3+.1-off)*sh;vec3 ht=vec3(pow(.5,uH1.x-1.));col*=mix(vec3(1.),ht,q);}
 return vec4(mix(neutral(max(col*uS3.x,0.)),film(max(col*uS3.x,0.)),.25),uAlpha);}
`};
