// トゥーン(カラーグラデ): 明るい所 → 中間 → 影 と、色そのものが移り変わる塗り。影は黒くせず、色の付いた影にする。
import {LAB} from './lab.js';
export const TONE={
 name:'トゥーン',bg:'cel',hair:'c',line:'tone',shade:'tone',
 note:'光から影まで、色が移り変わります。影は黒ではなく、色の付いた影です。',
 d:{hard:.3,mid:.55,vio:.75,sat:1.12,hi:.45,rim:.5,gv:.25,c1:'',c2:'',c3:'',c4:''},
 P:[['hard','移り方の硬さ',0,1,.01],['mid','中間の色の幅',0,1,.01],['vio','影の色づき',0,1.5,.01],['sat','鮮やかさ',.6,1.6,.01],['hi','つやの光',0,1.5,.01],['rim','ふちの光',0,1.5,.01],['gv','足元への色の移り',0,1,.01]],
 C:[['c1','明るい所の色','#fff2d8'],['c2','中間の色','#ff9f8a'],['c3','影の色','#7c6fd0'],['c4','ふちの色','#bfe4ff']],
 sh:{dk:1,col:'',pos:0,soft:.35,sm:.7,recv:1,cast:1,gap:1},shP:['dk','pos','soft','sm'],
 lineStd:{w:.8,pen:.6,ia:.6,ih:.3},
 set(u,p,q,g,hex){u.uS1.value.set(p.hard,p.mid,p.vio,p.sat);u.uS2.value.set(p.hi,p.rim,p.gv,0);['c1','c2','c3','c4'].forEach((k,i)=>{u['uC'+(i+1)].value.set(p[k]||'#000');u.uS3.value.setComponent(i,p[k]?1:0)})},
 glsl:LAB+`
vec4 styColor(vec3 N0,vec3 Nd,vec3 V,vec3 L,vec3 b0,vec3 tint,float d,float dd,float shm,float sh,float fold){
 float nv=max(dot(N0,V),0.),hw=mix(.36,.008,pow(uS1.x,.6));vec3 A=okl(b0);
 // 明るさの位置 x: 落ちた影の中は、影の側へなめらかに寄せる
 float x=dd;{float gz=smoothstep(.0,.28,dot(Nd,L)),k=mix(1.,sh,gz);k=k*k*(3.-2.*k);x=min(x,mix(.20,1.,k))*mix(.94,1.,k);}
 #if RK==9
 {float ry=reflect(-V,N0).y*.5+.5;x=mix(x,.28+.62*smoothstep(.30,.72,ry)-.35*smoothstep(.46,.50,ry)*(1.-smoothstep(.50,.60,ry)),.75);} // 金属は、上下の映り込みの帯
 #endif
 float gap=.045+.16*uS1.y,a1=smoothstep(.5-gap-hw,.5-gap*.35+hw*.7,x),a2=smoothstep(.5+gap*.35-hw*.7,.5+gap+hw,x);
 vec3 S=shadeLab(b0,tint,uH1.x,uS1.z),M=mix(A,S,.42);M.yz=mix(A.yz,S.yz,.35)*(1.18+.2*uS1.z);M.yz+=vec2(.018,.014)*SKIN*uS1.z;
 vec3 Lc=A;Lc.x+=(1.-A.x)*.10;Lc.yz=Lc.yz*1.06+vec2(.001,.007)*(1.-smoothstep(.05,.2,length(A.yz)));
 if(uS3.x>.5)Lc.yz+=okl(uC1).yz*.8;if(uS3.y>.5)M=dye(M,uC2,.7);if(uS3.z>.5)S=dye(S,uC3,.85);if(uH4.y>.5)S=dye(S,uHc,.7);
 vec3 c=mix(mix(S,M,a1),Lc,a2);
 {float gl=(1.-smoothstep(.58,1.02,x))*a2;c=mix(c,M,gl*.62*(1.-uS1.x*.6));} // 明るい所の中でも、光から離れるほど中間の色へ寄る
 // 影の奥は、はね返りで少し明るく、色も変わる
 {float bk=smoothstep(.30,.02,d)*(.5-.5*N0.y)*.6+smoothstep(.34,.05,d)*.25;c.x+=bk*.05*(1.-a1);c.yz+=bk*(1.-a1)*vec2(.012,.010)*uS1.z;}
 c.yz*=uS1.w;
 {float g=uS2.z*(1.-smoothstep(.0,1.15,vRest.y));c.x-=g*.055*c.x;c.yz+=g*vec2(.004,-.030)*(.4+.6*(1.-a2));}
 vec3 col=unl(c);
 #if defined(HAIR)&&RK==13
 {vec2 hq=hWave(vHair.xy);float hwp=length(vec2(length(dFdx(vHair.xy)),length(dFdy(vHair.xy))))*.7+1e-7;
  if(uHr4.x>.001){float ln=hLine(hq,hwp);col=mix(col,unl(vec3(c.x*.80,c.yz*1.12+vec2(.006,-.012))),(1.-ln)*uHr4.x*.9);}
  float rg=hRing(hq,N0,V)*min(1.,uS2.x*.75+uHr4.z*.8)*mix(.18,1.,a2);col=mix(col,unl(vec3(min(A.x+.17,.985),A.yz*.86+vec2(.002,.006))),rg*.85);}
 #else
 {vec3 H=normalize(L+V);float nh=max(dot(N0,H),0.),g=0.;
  #if RK==4
  g=smoothstep(.90-hw*.2,.975,nh)*.8;
  #elif RK==6||RK==7
  g=smoothstep(.955-hw*.1,.985,nh)*.7;
  #elif RK==8||RK==9||RK==11
  g=smoothstep(.975-hw*.05,.99,nh);
  #elif SKINI==1
  g=smoothstep(.90,.99,nh)*.22;
  #endif
  g*=uS2.x*a2*1.4;col=mix(col,unl(vec3(min(A.x+.22,.99),A.yz*.5)),min(g,1.));}
 #endif
 {float e=pow(1.-nv,2.4),k=smoothstep(.42-hw*.3,.62+hw*.3,e)*smoothstep(-.35,.5,N0.y+.35*dot(N0,normalize(vec3(-L.x,0.,-L.z)+1e-4)));vec3 rc=uS3.w>.5?uC4:unl(vec3(min(A.x+.20,.97),A.yz*.55+vec2(-.006,-.022)*(1.-SKIN)+vec2(.02,.018)*SKIN));float lt=(1.-SKIN)*(1.-uS3.w)*smoothstep(.80,.92,A.x);rc=mix(rc,unl(vec3(c.x*.80,c.yz*.9+vec2(.014,-.040))),lt); // 白に近い色は、ふちを明るくせず、少し濃い色で形を見せる
  k=mix(k,smoothstep(.10,.75,e),lt);col=mix(col,rc,k*uS2.y*mix(.62*mix(.55,1.,shm),1.25,lt));}
 float al=uAlpha;
 #if RK==11
 al=uAlpha;
 #endif
 return vec4(col,al);}
`};
