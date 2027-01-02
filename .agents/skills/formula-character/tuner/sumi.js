// 水墨: 墨の濃淡だけで形を見せる。明るい所は紙のまま、影はにじみ、筆の端はかすれる。
import {LAB} from './lab.js';import {PAINT} from './paint.js';
export const SUMI={
 name:'水墨',bg:'toon',hair:'c',line:'tone',shade:'tone',
 note:'墨の濃淡で描きます。「色を残す」を上げると、淡い色がのります。',
 d:{dn:.6,bl:.7,dry:.55,edge:.7,hue:.15,gr:.5,c1:'',c3:''},
 P:[['dn','墨の濃さ',0,1.5,.01],['bl','にじみ',0,1.5,.01],['dry','かすれ',0,1.5,.01],['edge','輪郭の墨',0,1.5,.01],['hue','色を残す',0,1,.01],['gr','紙の目',0,1.5,.01]],
 C:[['c1','紙の色','#f7f3e8'],['c3','墨の色','#1b1c22']],
 sh:{dk:1,col:'',pos:0,soft:.4,sm:.85,recv:1,cast:1,gap:1},shP:['dk','pos','soft','sm'],
 lineStd:{w:1.9,pen:1,fix:1,col:'#1b1c22',ia:.6,ih:.5,ip:1,iw:1.3},
 set(u,p){u.uS1.value.set(p.dn,p.bl,p.dry,p.edge);u.uS2.value.set(p.hue,p.gr,0,0);u.uC1.value.set(p.c1||'#f7f3e8');u.uC3.value.set(p.c3||'#1b1c22')},
 glsl:LAB+PAINT+`
// かすれの量: 目や口の絵では抜かず、髪では控えめに
#if defined(OVER)||defined(FACE)||defined(ATLAS)||SKINI==1
#define DRK 0.
#elif defined(HAIR)&&RK==13
#define DRK .42
#else
#define DRK 1.
#endif
vec4 styColor(vec3 N0,vec3 Nd,vec3 V,vec3 L,vec3 b0,vec3 tint,float d,float dd,float shm,float sh,float fold){
 float w=pxm(),nv=max(dot(N0,V),0.);vec3 A=okl(b0);float n1=n3(vRest*vec3(15.,11.,15.)),n2=n3(vRest*44.+3.),n4=n3(vRest*120.+9.),wob=((n1-.5)*1.+(n2-.5)*.55+(n4-.5)*.2)*uS1.y*FACEK,g=(solid(2.4,w)*.6+solid(5.,w)*.4-.5)*uS2.y;
 #if defined(HAIR)&&RK==13
 vec3 B=brush(.085,1.5708,w)*vec3(.45,1.,1.);
 #else
 vec3 B=brush(.050,.95,w);
 #endif
 float k=mix(1.,sh,smoothstep(0.,.28,dot(Nd,L))),x=min(dd,mix(.20,1.,k))+wob*.20,base=1.-A.x; // base=物そのものの暗さ
 // 墨の段: 淡墨、中墨、濃墨。濃い色の物は全体に濃い
 float hw=.03+.12*clamp(uH1.z+wob,0.,1.),m=mix(.02,.92,smoothstep(.05,.62,base))*(1.-.34*smoothstep(.6,1.,x)),a1=1.-smoothstep(.52-hw,.52+hw,x),a2=1.-smoothstep(.24-hw,.24+hw,x);
 m+=a1*.24*uH1.x+a2*.22*uH1.x;{float ed=exp(-pow((x-(.52-hw))/(.03+hw*.3),2.))*step(x,.52+hw);m+=ed*.10*uS1.y;}
 #if defined(OVER)||defined(FACE)||defined(ATLAS)
 m=max(m,smoothstep(.22,.62,base+length(A.yz)*.5)*.95); // 目と口の線は濃く残す
 #endif
 m*=mix(.45,1.35,min(uS1.x,1.)) * (1.+.6*max(uS1.x-1.,0.));
 // かすれ: 筆の毛の筋に沿って、紙が抜ける
 {float t=smoothstep(.18,.75,m);float dr=smoothstep(.50,.86,(B.y+.5)*.62+(B.x+.5)*.22+(g+.5)*.30);m*=1.-dr*uS1.z*.80*t*FACEK*DRK*smoothstep(.1,.7,x+.25);m+=B.x*.07*uS1.z*t*FACEK;}
 {float e=smoothstep(.50-.22*n1,.10,nv+wob*.12);m=max(m,e*(.45+.35*n2)*uS1.w*mix(.6,1.,smoothstep(.9,.3,x)));}
 #if defined(HAIR)&&RK==13
 {vec2 hq=hWave(vHair.xy);float l=hLock(hq);m+=(.55-l)*.42*uVary*(.5+.5*a1)*(1.-SKIN);float rg=hRing(hq,N0,V)*min(1.,.6+uHr4.z*.5)*smoothstep(.4,.7,x);m*=1.-rg*.85;m=max(m,smoothstep(.22,.12,l)*.5*uS1.x);}
 #else
 {float nh=max(dot(N0,normalize(L+V)),0.);
  #if RK==4||RK==6||RK==7
  m*=1.-smoothstep(.93,.98,nh)*.8;
  #elif RK==8||RK==9||RK==11
  m*=1.-smoothstep(.96,.985,nh);
  #endif
  #if RK==9
  {float ry=reflect(-V,N0).y*.5+.5;m+=.35*smoothstep(.40,.48,ry)*(1.-smoothstep(.50,.62,ry));}
  #endif
 }
 #endif
 m=clamp(m+g*.16*smoothstep(0.,.3,m),0.,.97);vec3 col=mix(uC1,uC3,pow(m,1.15));
 // 淡彩
 {vec3 t=unl(vec3(.93,A.yz*1.2));float q=uS2.x*(1.-m*.8)*(.75+wob*.5);col*=mix(vec3(1.),t,clamp(q*1.5,0.,1.)*smoothstep(.0,.05,length(A.yz)));}
 return vec4(col,uAlpha);}
`};
