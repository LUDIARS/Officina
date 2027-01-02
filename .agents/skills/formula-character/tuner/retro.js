// レトロアニメ: 透明なシートに塗った2色の影と、フィルムで撮ったくすんだ色、粒、光のにじみ。
import {LAB} from './lab.js';import {PAINT} from './paint.js';
export const RETRO={
 name:'レトロアニメ',bg:'cel',hair:'c',line:'cel',shade:'cel',
 note:'2色の影と、フィルムで撮ったような、少しくすんだ色と粒で見せます。',
 d:{fade:.5,warm:.45,gn:.45,sat:.92,hi:.7,gl:.4,c3:''},
 P:[['fade','色あせ',0,1,.01],['warm','色の温かさ',-1,1,.01],['gn','フィルムの粒',0,1.5,.01],['sat','鮮やかさ',.4,1.5,.01],['hi','髪と物のつや',0,1,.01],['gl','光のにじみ',0,1.5,.01]],
 C:[['c3','影の色','#6a5a90']],
 sh:{dk:1,col:'',pos:0,soft:0,sm:.9,two:0,p2:.35,d2:.5,col2:'',recv:1,cast:1,gap:1},shP:['dk','pos','soft','sm'],
 lineStd:{w:1.1,pen:.35,ia:1,ih:1},
 set(u,p){u.uS1.value.set(p.fade,p.warm,p.gn,p.sat);u.uS2.value.set(p.hi,p.gl,0,0);u.uC3.value.set(p.c3||'#000');u.uS3.value.set(0,0,p.c3?1:0,0)},
 glsl:LAB+PAINT+`
vec4 styColor(vec3 N0,vec3 Nd,vec3 V,vec3 L,vec3 b0,vec3 tint,float d,float dd,float shm,float sh,float fold){
 float w=pxm(),nv=max(dot(N0,V),0.);vec3 A=okl(b0);float k=mix(1.,sh,smoothstep(0.,.28,dot(Nd,L))),x=min(dd,mix(.20,1.,k)),hw=.008+uH1.z*.12;
 vec3 S=shadeLab(b0,tint,uH1.x,.35);S.x=mix(S.x,A.x*.70,.55*uH1.x);if(uS3.z>.5)S=dye(S,uC3,.8);if(uH4.y>.5)S=dye(S,uHc,.7);
 float s=smoothstep(.5-hw,.5+hw,x);vec3 c=mix(S,A,s);
 #if defined(HAIR)&&RK==13
 {vec2 hq=hWave(vHair.xy);float r=hRing(hq,N0,V)*step(.45,x);c=mix(c,vec3(min(A.x+.20,.97),A.yz*.7),r*min(1.,uS2.x*1.2+uHr4.z*.6));float hwp=length(vec2(length(dFdx(vHair.xy)),length(dFdy(vHair.xy))))*.7+1e-7;if(uHr4.x>.001)c=mix(c,S*vec3(.9,1.,1.),(1.-hLine(hq,hwp))*0.+hLine(hq,hwp)*uHr4.x*.7);}
 #else
 {float nh=max(dot(N0,normalize(L+V)),0.),g=0.;
  #if RK==4||RK==6||RK==7
  g=smoothstep(.955,.960,nh)*.8;
  #elif RK==8||RK==9||RK==11
  g=smoothstep(.972,.976,nh);
  #endif
  #if RK==9
  {float ry=reflect(-V,N0).y*.5+.5;c=mix(c,vec3(A.x*.58,A.yz),step(.44,ry)*step(ry,.51));c=mix(c,vec3(.95,A.yz*.4),step(.62,ry)*step(ry,.72));}
  #endif
  c=mix(c,vec3(min(A.x+.24,.99),A.yz*.4),g*s*uS2.x);}
 #endif
 // フィルムの色: 黒が浮き、白が沈み、暗い所は青緑、明るい所は黄へ寄る
 c.yz*=uS1.w*(1.-.12*uS1.x);float f=uS1.x;c.x=mix(c.x,.10+.86*c.x-.05*c.x*c.x*c.x,f);c.yz+=f*mix(vec2(-.012,-.010),vec2(.004,.016),smoothstep(.3,.8,c.x));c.yz+=uS1.y*vec2(.006,.020)*c.x;
 {float e=pow(1.-nv,3.);c.x+=e*.10*uS2.y*(1.-c.x)*smoothstep(-.3,.6,dot(N0,L)+.2);c.x+=uS2.y*.05*smoothstep(.75,1.,c.x);}
 float g=(solid(1.6,w)*.6+solid(3.1,w)*.4-.5);c.x+=g*.085*uS1.z*(1.15-c.x);c.yz+=(vec2(solid(3.7,w),solid(4.9,w))-.5)*.014*uS1.z;
 return vec4(unl(c),uAlpha);}
`};
