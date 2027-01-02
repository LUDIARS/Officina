// 厚塗り: 不透明な絵の具を筆で重ねた塗り。線を引かず、筆の跡ごとに明るさと色みが少しずつ変わる。
import {LAB} from './lab.js';import {PAINT} from './paint.js';
export const OIL={
 name:'厚塗り',bg:'cel',hair:'c',line:'tone',shade:'tone',
 note:'絵の具を筆で重ねた塗りです。線は引かず、筆の跡ごとに色が少しずつ変わります。',
 d:{br:46,bs:.55,im:.45,mx:.45,vio:.55,sat:1.08,hi:.5,rim:.35,c1:'',c2:'',c3:''},
 P:[['br','筆の大きさ mm',6,80,1],['bs','筆の跡の強さ',0,1.5,.01],['im','絵の具の盛り上がり',0,1.5,.01],['mx','色の混ざり',0,1,.01],['vio','影の色づき',0,1.5,.01],['sat','鮮やかさ',.5,1.6,.01],['hi','つやの光',0,1.5,.01],['rim','ふちの光',0,1.5,.01]],
 C:[['c1','明るい所の色','#fff0d0'],['c2','中間の色','#e08a78'],['c3','影の色','#5a5fa0']],
 sh:{dk:1,col:'',pos:0,soft:.5,sm:.75,recv:1,cast:1,gap:1},shP:['dk','pos','soft','sm'],
 lineStd:{out:0,ia:.35,ih:0},
 set(u,p){u.uS1.value.set(p.br*.001,p.bs,p.im,p.mx);u.uS2.value.set(p.vio,p.sat,p.hi,p.rim);['c1','c2','c3'].forEach((k,i)=>{u['uC'+(i+1)].value.set(p[k]||'#000');u.uS3.value.setComponent(i,p[k]?1:0)})},
 glsl:LAB+PAINT+`
vec4 styColor(vec3 N0,vec3 Nd,vec3 V,vec3 L,vec3 b0,vec3 tint,float d,float dd,float shm,float sh,float fold){
 float w=pxm(),z=uS1.x;
 #if defined(HAIR)&&RK==13
 z*=1.5;vec3 B=brush(z,1.5708,w)*vec3(.45,1.,1.);
 #else
 vec3 B=brush(z,.95,w);
 #endif
 float kk=uS1.y*FACEK*(1.-.35*SKIN);
 #if RK>=8&&RK<=11
 kk*=.45; // 小さい金具や樹脂は、筆の跡を弱く
 #endif
vec3 Nb=bumpH(N0,(B.y*.0007+B.z*.0006)*uS1.z*min(1.,kk/max(uS1.y,.01))*z/.022,1.);
 vec3 A=okl(b0);float nv=max(dot(N0,V),0.),gz=smoothstep(0.,.28,dot(Nd,L)),k=mix(1.,sh,gz);
 float x=dd+(dot(Nb,L)-dot(N0,L))*.35;x=min(x,mix(.18,1.,k))*mix(.92,1.,k);x+=(B.x*.42+B.y*.09)*kk*(1.-.35*SKIN); // 筆を置くごとに、明るさの読みが少しずれる
 #if RK==9
 {float ry=reflect(-V,Nb).y*.5+.5;x=mix(x,.2+.75*smoothstep(.25,.75,ry)-.45*smoothstep(.45,.52,ry)*(1.-smoothstep(.52,.64,ry)),.8);}
 #endif
 float h=mix(.05,.24,uS1.w);vec3 S=shadeLab(b0,tint,uH1.x,uS2.x),M=mix(A,S,.45),D=S;D.x*=.80;D.yz*=1.05;M.yz=mix(A.yz,S.yz,.3)*(1.15+.2*uS2.x);M.yz+=vec2(.022,.016)*SKIN;
 vec3 Lc=A;Lc.x+=(1.-A.x)*.16;Lc.yz=Lc.yz*1.03+vec2(.001,.010)*(1.-smoothstep(.05,.2,length(A.yz)));
 if(uS3.x>.5)Lc.yz+=okl(uC1).yz*.8;if(uS3.y>.5)M=dye(M,uC2,.7);if(uS3.z>.5){S=dye(S,uC3,.85);D=dye(D,uC3,.7);}if(uH4.y>.5)S=dye(S,uHc,.7);
 vec3 c=mix(D,S,smoothstep(.14-h,.24+h,x));c=mix(c,M,smoothstep(.40-h,.44+h,x));c=mix(c,A,smoothstep(.54-h,.58+h,x));c=mix(c,Lc,smoothstep(.78-h,.86+h,x));
 // 影の奥のはね返り、筆ごとの色むら(暖色と寒色)
 {float bk=smoothstep(.30,.02,d)*(.6-.4*N0.y);c.x+=bk*.045;c.yz+=bk*vec2(.014,.012)*uS2.x;}
 c.yz+=vec2(.034,.026)*B.x*kk*smoothstep(.0,.09,length(A.yz)+.02)*(1.-.3*SKIN);c.x+=B.x*.05*kk;c.x+=(B.y*.045+(B.z-.35)*.018)*kk*(.5+uS1.z*.6)*smoothstep(.05,.4,c.x);
 c.yz*=uS2.y;vec3 col=unl(c);
 #if defined(HAIR)&&RK==13
 {vec2 hq=hWave(vHair.xy);float ln=(hLock(hq)-.5)*.10*uVary;c.x+=ln;col=unl(c);float rg=hRing(hq,N0,V)*min(1.,uS2.z*.9+uHr4.z*.8)*smoothstep(.35,.8,x);col=mix(col,unl(vec3(min(A.x+.16,.98),A.yz*.8+vec2(.002,.008))),rg*(.55+.45*smoothstep(-.1,.2,B.y)));}
 #else
 {vec3 H=normalize(L+V);float nh=max(dot(Nb,H),0.),g=0.;
  #if RK==4
  g=smoothstep(.86,.97,nh)*.7;
  #elif RK==6||RK==7
  g=smoothstep(.93,.985,nh)*.75;
  #elif RK==8||RK==9||RK==11
  g=smoothstep(.96,.99,nh);
  #elif SKINI==1
  g=smoothstep(.88,.99,nh)*.20;
  #else
  g=smoothstep(.90,1.,nh)*.10;
  #endif
  g*=uS2.z*1.5*smoothstep(.4,.7,x)*(.6+.8*(B.y+.5));col=mix(col,unl(vec3(min(A.x+.24,.99),A.yz*.45+vec2(.0,.008))),min(g,1.));}
 #endif
 {float e=pow(1.-nv,2.2),q=smoothstep(.35,.75,e+B.x*.25*kk)*smoothstep(-.3,.6,dot(N0,normalize(vec3(L.x,.5,-.6))));col=mix(col,unl(vec3(min(A.x+.14,.96),A.yz*.7+vec2(-.004,-.014)*(1.-SKIN)+vec2(.02,.02)*SKIN)),q*uS2.w*.7*mix(.5,1.,shm));}
 return vec4(col,uAlpha);}
`};
