// 版画: 色ごとの版を重ねて刷った、平らな色面。木目がうっすら出て、版が少しずれる。
import {LAB} from './lab.js';import {PAINT} from './paint.js';
export const HANGA={
 name:'版画',bg:'cel',hair:'c',line:'tone',shade:'tone',
 note:'色の版を重ねて刷った見た目です。平らな色に木目が出て、版が少しずれます。',
 d:{lv:5,wood:.55,mis:.5,worn:.45,bok:.5,sat:.95,c1:'',c3:''},
 P:[['lv','色の段数',3,12,1],['wood','木目',0,1.5,.01],['mis','版のずれ',0,2,.01],['worn','刷りのかすれ',0,1.5,.01],['bok','ぼかし（足元へ）',0,1,.01],['sat','鮮やかさ',.4,1.6,.01]],
 C:[['c1','紙の色','#f4ead2'],['c3','影の版の色','#3c4a72']],
 sh:{dk:1,col:'',pos:0,soft:0,sm:.9,recv:1,cast:1,gap:1},shP:['dk','pos','soft','sm'],
 lineStd:{w:1.5,pen:.55,fix:1,col:'#22283c',ia:.9,ih:.8,iw:1.3,ip:.4},
 set(u,p){u.uS1.value.set(p.lv,p.wood,p.mis,p.worn);u.uS2.value.set(p.bok,p.sat,0,0);u.uC1.value.set(p.c1||'#f4ead2');u.uC3.value.set(p.c3||'#3c4a72')},
 glsl:LAB+PAINT+`
vec4 styColor(vec3 N0,vec3 Nd,vec3 V,vec3 L,vec3 b0,vec3 tint,float d,float dd,float shm,float sh,float fold){
 float w=pxm(),nv=abs(dot(N0,V)),hk=1.-.75*float(RK==13);vec3 A=okl(b0);float A0=A.x;A.yz*=uS2.y;
 // 色数を減らす: 明るさと色みを段に丸める
 {float n=uS1.x,C=length(A.yz);A.x=mix(A.x,(floor(A.x*n)+.5)/n,.55*FACEK*hk*smoothstep(.93,.80,A0)*(1.-.7*smoothstep(.08,.15,A.z)));float h=atan(A.z,A.y+1e-6),m=n*2.;h=mix(h,(floor(h/6.2832*m)+.5)/m*6.2832,.6*FACEK*hk*smoothstep(.04,.10,C));C=mix(C,(floor(C/.3*n)+.5)/n*.3,.35*FACEK*hk*smoothstep(.03,.08,C))*1.06;A.yz=vec2(cos(h),sin(h))*C;}
 float k=mix(1.,sh,smoothstep(0.,.28,dot(Nd,L))),x=min(dd,mix(.20,1.,k));
 // 版のずれ: 影の版と色の版を、画面の上で少しずらして読む
 float mm=uS1.z*2.6*uPx,xs=x+clamp((dFdx(x)*.8-dFdy(x)*.6)*mm,-.35,.35),ns=nv+clamp((dFdx(nv)*.8-dFdy(nv)*.6)*mm*1.5,-.6,.6);
 // 木目: 縦に流れ、節でうねる。色の面に浮く
 vec3 P=vRest*vec3(1.,.11,1.);float wv=n3(P*22.)*3.2+n3(P*70.+4.)*.8,rg=(P.x*.9+P.z*.7)*420.+wv*5.5,fw=fwidth(rg),gr=(.5+.5*sin(rg))*clamp(1.4-fw*.45,0.,1.)+.5*(1.-clamp(1.4-fw*.45,0.,1.));float fine=n3(vRest*vec3(900.,50.,900.))*clamp(1.5-w*700.,0.,1.)+.5*(1.-clamp(1.5-w*700.,0.,1.));
 float wood=((gr-.5)*.7+(fine-.5)*.6)*uS1.y*FACEK;
 float ba=(solid(7.,w)*.6+solid(3.,w)*.4-.5); // 馬連のむら
 float D=1.+wood*.20+ba*.10*uS1.w;vec3 ink=unl(A),paper=uC1;float gone=smoothstep(.70,.86,solid(2.6,w)*.65+solid(6.,w)*.35+wood*.18-.02)*uS1.w*FACEK*mix(.45,1.,hk);
 // 足元へのぼかし(刷る時に色を拭き取る)
 {float b=uS2.x*(1.-smoothstep(.0,.55,vRest.y))*.35;ink=mix(ink,ink*unl(vec3(.86,okl(uC3).yz*.6)),b);}
 vec3 col=paper*mix(vec3(1.),pow(clamp(mix(ink/max(paper,vec3(.05)),ink*1.04,smoothstep(.72,.92,A0)*(1.-float(SKINI))*smoothstep(.07,.03,length(A.yz))),vec3(.01),vec3(1.)),vec3(D)),1.-gone*.75);
 // 影の版: 1色を1段だけ重ねる
 {float s=1.-smoothstep(.5-.008-uH1.z*.1,.5+.008+uH1.z*.1,xs);vec3 t=unl(vec3(mix(1.,mix(.80,.74,SKIN*0.),uH1.x*1.),mix(mix(okl(uC3).yz*.42,A.yz*.30,.8*smoothstep(.02,.09,A.y+A.z*.4)),vec2(.045,.018),SKIN)));if(uH4.y>.5)t=unl(vec3(.78,okl(uHc).yz*.8));col*=mix(vec3(1.),t*(1.+wood*.10),s*(1.-gone*.5));}
 // ずれた側に、紙の色が細く残る
 {float e=smoothstep(.10,.0,ns)*smoothstep(.02,.35,uS1.z);col=mix(col,paper,e*.85);}
 #if defined(HAIR)&&RK==13
 {vec2 hq=hWave(vHair.xy);float hwp=length(vec2(length(dFdx(vHair.xy)),length(dFdy(vHair.xy))))*.7+1e-7;float l=hLock(hq);col*=mix(1.,.72,smoothstep(.34,.31,l)*uVary*(1.-smoothstep(.1,.5,hwp/uHr1.y)));float r=hRing(hq,N0,V)*min(1.,.5+uHr4.z*.6)*step(.45,x);col=mix(col,paper*unl(vec3(mix(.97,A0,.35),A.yz*.45)),r*.85);}
 #else
  {float nh=max(dot(N0,normalize(L+V)),0.);
  #if RK==8||RK==9||RK==11
  col=mix(col,paper,step(.974,nh));
  #endif
  #if RK==9
  {float ry=reflect(-V,N0).y*.5+.5;col*=mix(vec3(1.),vec3(.5,.55,.68),step(.42,ry)*step(ry,.54));}
  #endif
  }
 #endif
 return vec4(clamp(col,0.,1.),uAlpha);}
`};
