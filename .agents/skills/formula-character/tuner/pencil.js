// 色鉛筆: 紙の目に引っかかる色の線を、向きを変えて重ねた塗り。影は同じ色の線を濃く重ねる。
import {LAB} from './lab.js';import {PAINT} from './paint.js';
export const PENCIL={
 name:'色鉛筆',bg:'cel',hair:'c',line:'tone',shade:'tone',
 note:'紙に色の線を重ねた塗りです。明るい所は紙が透け、影は線を重ねて濃くします。',
 d:{pr:.6,wd:5,ov:.7,gr:.6,an:35,sat:1.15,vio:.5,c1:'',c3:''},
 P:[['pr','筆圧',0,1,.01],['wd','線の間隔',2.5,14,.1],['ov','線の重なり',0,1.5,.01],['gr','紙の目',0,1.5,.01],['an','線の向き',-90,90,1],['sat','鮮やかさ',.5,1.7,.01],['vio','影の色づき',0,1.5,.01]],
 C:[['c1','紙の色','#fbf8f0'],['c3','影の色','#5a60a8']],
 sh:{dk:1,col:'',pos:0,soft:.6,sm:.8,recv:1,cast:1,gap:1},shP:['dk','pos','soft','sm'],
 lineStd:{w:.6,pen:1,fix:0,ia:.7,ih:.4,ip:.9},
 set(u,p){u.uS1.value.set(p.pr,p.wd,p.ov,p.gr);u.uS2.value.set(p.an*Math.PI/180,p.sat,p.vio,0);u.uC1.value.set(p.c1||'#fbf8f0');u.uC3.value.set(p.c3||'#000');u.uS3.value.set(0,0,p.c3?1:0,0)},
 glsl:LAB+PAINT+`
vec4 styColor(vec3 N0,vec3 Nd,vec3 V,vec3 L,vec3 b0,vec3 tint,float d,float dd,float shm,float sh,float fold){
 float w=pxm(),nv=max(dot(N0,V),0.),ang=uS2.x,fk=mix(.55,1.,step(.9,FACEK));vec2 q=canvasUv(w);
 #if defined(HAIR)&&RK==13
 ang=1.5708+.08;
 #endif
 vec3 A=okl(b0);A.yz*=uS2.y;vec3 S=shadeLab(b0,tint,uH1.x,uS2.z);S.yz*=uS2.y;if(uS3.z>.5)S=dye(S,uC3,.85);if(uH4.y>.5)S=dye(S,uHc,.7);
 float k=mix(1.,sh,smoothstep(0.,.28,dot(Nd,L))),x=min(dd,mix(.20,1.,k));
 float g=solid(2.2,w)*.65+solid(4.4,w)*.35,gp=(g-.5)*uS1.w;
 float dk=1.-smoothstep(.15,.85,x),lt=smoothstep(.72,1.05,x); // dk=影の濃さ
 float h1=hatch(q,w,uS1.y,ang,1.),h2=hatch(q,w,uS1.y*.85,ang+.62,4.),h3=hatch(q,w,uS1.y*.8,ang-.75,7.);
 // 1層目: 地の色。明るい所ほど軽く
 float p1=mix(.50,1.05,uS1.x)*(1.-lt*.45),c1=clamp(p1*(.50+.62*h1*fk+.5*(1.-fk))+gp*1.25-.06,0.,1.);c1=smoothstep(.08,.86,c1);c1=mix(c1,.42+.30*h1+gp*.8,.55*SKIN);
 {float dk1=smoothstep(.90,.50,A.x);c1=mix(c1,clamp(.84+.26*h1+gp*.8,0.,1.),dk1);} // 濃い色は強く塗る
 #if defined(OVER)||defined(FACE)||defined(ATLAS)
 {float ft=max(smoothstep(.84,.60,A.x),smoothstep(.10,.16,length(A.yz)));c1=mix(c1,clamp(.90+.14*h1+gp*.5,0.,1.),ft);} // 目や口の線は消さない
 #endif
 // 2層目と3層目: 影
 float e=uS1.z*mix(.7,1.1,uS1.x)*mix(.3,1.,step(.9,FACEK)),c2=smoothstep(.10,.80,dk)*clamp(h2*1.15+gp*.9+.15,0.,1.)*e,c3=smoothstep(.52,.95,dk)*clamp(h3*1.1+gp*.8+.1,0.,1.)*e;
 vec3 paper=uC1,pa=unl(vec3(A.x*.97,A.yz*1.08)),ps=unl(S),pd=unl(vec3(S.x*.72,S.yz*1.05));
 vec3 col=mix(paper,pa,c1);col=mix(col,ps,clamp(c2,0.,.92));col=mix(col,pd,clamp(c3*.75,0.,.9));
 // 色の遊び: 影に別の色の線を少し
 {float h4=hatch(q,w,uS1.y*1.9,ang+.25,13.);vec3 m=unl(vec3(S.x*1.04,S.yz+mix(vec2(-.02,-.045),vec2(.05,.02),SKIN)));col=mix(col,m,h4*dk*.35*uS2.z*(1.-.5*SKIN));}
 {float r=smoothstep(.45,.12,nv)*clamp(.45+h1*.6+gp,0.,1.);col=mix(col,ps,r*.55*uS1.x);}
 #if defined(HAIR)&&RK==13
 {vec2 hq=hWave(vHair.xy);col=mix(col,col*mix(vec3(.66),vec3(1.06),smoothstep(.25,.7,hLock(hq))),.5*uVary);float rg=hRing(hq,N0,V)*min(1.,.55+uHr4.z*.5)*smoothstep(.4,.75,x);col=mix(col,mix(paper,pa,.18),rg*clamp(1.15-h1*.4+gp,0.,1.));}
 #else
 {float nh=max(dot(N0,normalize(L+V)),0.),g2=0.;
  #if RK==4||RK==6||RK==7
  g2=smoothstep(.93,.98,nh)*.7;
  #elif RK==8||RK==9||RK==11
  g2=smoothstep(.96,.985,nh);
  #endif
  #if RK==9
  {float ry=reflect(-V,N0).y*.5+.5;col*=mix(1.,.62,smoothstep(.40,.50,ry)*(1.-smoothstep(.52,.66,ry))*(.6+.4*h2));}
  #endif
  col=mix(col,paper,clamp(g2*(1.+gp),0.,1.));}
 #endif
 return vec4(col,uAlpha);}
`};
