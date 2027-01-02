// リアル寄り(PBR): 地の色、金属度、粗さ、凹凸、溝の影(AO)から、物理ベースの式で光を計算する。
// 直接の光 = GGX + Smith(相関) + Schlick。まわりの光 = 拡散は球面調和、映り込みは粗さでぼかした環境 × 分割和の近似(多重散乱の分を足し戻す)。
// 布の毛羽、髪、肌、革や樹脂の膜、レンズは、その上に足す層。線形の色で計算し、最後に1回だけ階調を丸める。
// 模様(高さと色むら)は real.js の COORD / RELIEF / surf() を使う(look.js が /*COORD*/ と /*RELIEF*/ に差し込む)。今の「セミリアル」と同じ模様。
/** 質感の種類ごとの最初の値。metal=金属度 rough=粗さ f=反射率(0.5 が普通の物 F0=4%) coat=膜 sheen=毛羽の光 */
export const PBRK={
 twill:{metal:0,rough:.82,f:.4,coat:0,sheen:.45},serge:{metal:0,rough:.9,f:.35,coat:0,sheen:.7},plain:{metal:0,rough:.78,f:.4,coat:0,sheen:.2},
 satin:{metal:0,rough:.34,f:.75,coat:0,sheen:.15},rib:{metal:0,rough:.92,f:.3,coat:0,sheen:.6},
 leather:{metal:0,rough:.52,f:.5,coat:.35,sheen:0},glossy:{metal:0,rough:.36,f:.5,coat:.75,sheen:0},resin:{metal:0,rough:.3,f:.55,coat:.8,sheen:0},
 metal:{metal:1,rough:.26,f:.5,coat:0,sheen:0},rubber:{metal:0,rough:.82,f:.45,coat:0,sheen:0},glass:{metal:0,rough:.04,f:.5,coat:0,sheen:0},
 skin:{metal:0,rough:.52,f:.35,coat:.08,sheen:0},hair:{metal:0,rough:.36,f:.5,coat:0,sheen:0}};
export const PBR={
 name:'リアル寄り（PBR）',bg:'real',hair:'r',line:'real',shade:'real',tex:true,
 note:'地の色、金属度、粗さ、凹凸、溝の影から、光を物理の式で計算します。',
 /** 全体の値と、部位ごとの値(-1 = 質感の種類の最初の値) */
 d:{ev:0,key:1,amb:1,env:1,size:.35,film:.5,bk:1,rb:0,sss:1},
 dp:{metal:-1,rough:-1,f:-1,coat:-1,sheen:-1},
 P:[['ev','明るさ（露出）',-2,2,.05],['key','主な光',0,2,.01],['size','光の大きさ',0,1,.01],['amb','まわりの光',0,2.5,.01],['env','映り込み',0,2,.01],['bk','凹凸の強さ',0,2,.01],['rb','粗さのずれ',-.4,.4,.01],['sss','肌の透け',0,2,.01],['film','映画調の階調',0,1,.01]],
 own:[['metal','金属度',0,1,.01],['rough','粗さ',.03,1,.01],['f','反射率',0,1,.01],['coat','表面の膜',0,1,.01],['sheen','毛羽の光',0,1.5,.01]],
 /** 部位の値の、実際に使う数 */
 at:(p,q)=>{const b=PBRK[q.kind]||PBRK[/^[gm]_/.test(q.kind||'')?'satin':'twill'],o={};for(const k in b)o[k]=p?.[k]>=0?p[k]:b[k];return o},
 set(u,p,q,g){u.uDepth.value*=g.bk;const k=PBR.at(p,q);u.uS1.value.set(k.metal,Math.min(1,Math.max(.03,k.rough+g.rb)),k.f,k.coat);u.uS2.value.set(k.sheen,g.size,g.film,Math.pow(2,g.ev));u.uS3.value.set(g.bk,g.key,g.amb,g.env);u.uS4.value.set(g.sss,0,0,0)},
 env:true,
 glsl:`
// まわりの景色。r=向き k=粗さ。撮影室: 床、壁、天井、横の窓、後ろの細い窓、上の大きな面。背景を選んだ時は、その絵(uBgE)に替える
vec3 envP(vec3 r,float k){
 if(uBgOn>.5){vec2 h=vec2(r.x*uBgR.x-r.z*uBgR.y,r.x*uBgR.y+r.z*uBgR.x);vec3 e=textureLod(uBgE,vec2(atan(h.x,h.y)/(2.*PI)+.5,acos(clamp(r.y,-1.,1.))/PI),sqrt(k)*5.5).rgb;e=e*e*2.*uBgG.x;return max(mix(vec3(dot(e,vec3(.2126,.7152,.0722))),e,uBgG.y),0.);}
 vec3 L=normalize(vec3(uL.x,0.,uL.z)+1e-4);float e=mix(.02,.9,k);
 vec3 c=mix(vec3(.115,.10,.095),vec3(.36,.37,.40),smoothstep(-e-.05,e+.05,r.y));c=mix(c,vec3(.50,.53,.60),smoothstep(.15-e*.5,.85+e*.5,r.y));
 vec3 s=vec3(-L.z,0.,L.x);float a=dot(r,s),b=dot(r,L);
 float win=(1.-smoothstep(.12,.17+e,abs(a+.74)))*smoothstep(-.28-e,.05+e,r.y)*(1.-smoothstep(.62-e*.4,.72+e,r.y));
 float rim=(1.-smoothstep(.06,.10+e,abs(a-.80)))*smoothstep(-.5-e,-.2+e,r.y)*(1.-smoothstep(-.15-e,.2+e,b));
 float top=smoothstep(.70-e*.9,.80+e*.3,r.y);
 return c+(win*3.2*vec3(.86,.94,1.)+rim*2.6*vec3(1.,.96,.90))*mix(1.,.30,sqrt(k))+top*mix(1.0,.26,sqrt(k))*vec3(1.,.985,.95);}
vec3 irr(vec3 n){return max(uSH[0]*.886227+2.*.511664*(uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x)+2.*.429043*(uSH[4]*n.x*n.y+uSH[5]*n.y*n.z+uSH[7]*n.x*n.z)+uSH[6]*(.743125*n.z*n.z-.247708)+.429043*uSH[8]*(n.x*n.x-n.y*n.y),vec3(.01))/PI;}
vec3 Fs(vec3 f0,float u){float q=1.-u;float q2=q*q;return f0+(clamp(50.*f0.g,0.,1.)-f0)*(q2*q2*q);}
float Dg(float nh,float a){float k=a/max(1.-nh*nh+nh*nh*a*a,1e-5);return k*k/PI;}
float Vg(float nl,float nv,float a){return .5/max(mix(2.*nl*nv,nl+nv,a),1e-4);}
// 環境の反射の積分の近似(x=F0 の倍率, y=足し)
vec2 dfg(float r,float nv){vec4 t=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(t.x*t.x,exp2(-9.28*nv))*t.x+t.y;return vec2(-1.04,1.04)*a+t.zw;}
vec3 aoC(float a,vec3 c){vec3 x=2.0404*c-.3324,y=-4.7951*c+.6417,z=2.7552*c+.6903;return max(vec3(a),((a*x+y)*a+z)*a);} // 明るい色の溝は、はね返りで暗くなりすぎない
float gsn(float b,float t){return exp(-.5*t*t/(b*b))/(2.5066*b);}
vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float d=.24,n=1.-d*d/(p+d-.76);c*=n/p;float g=1.-1./(.15*(p-n)+1.);return mix(c,vec3(n),g);}
vec3 film(vec3 c){c*=.72;return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.)*1.04;}
vec4 styColor(vec3 N0,vec3 Nd,vec3 V,vec3 L,vec3 b0,vec3 tint,float d,float dd,float shm,float sh,float fold){
 fold=sat(mix(1.,fold,uH2.x));float wp=uH3.w;vec3 P=-vV,px=dFdx(P),py=dFdy(P);
/*COORD*/ float w=sqrt(max(dot(qx,qx),dot(qy,qy)))+1e-7;
/*RELIEF*/
 // 素材の値
 float metal=uS1.x,rough=uS1.y,coat=uS1.w,nv=max(dot(N,V),.02),nv0=max(dot(N0,V),.02),off=uH1.y*.5;
 float cav=mix(1.,sat(.22+s.h*1.28),uAO)*(1.-seam*.45*uAO),ao=mix(.28,1.,fold)*cav;
 vec3 al=b0*(1.+s.tone*1.3)*(1.+nap*.55*uFuzz);
 #if RK==6||RK==7
 al*=.74;
 #endif
 #if RK<=5
 float str=uStray>.01?strayHair(q,w)*uStray:0.;al=mix(al,al*.45+.34,str*.5);al=mix(al,al*1.15+.02,thread*.7);
 al*=mix(vec3(1.),vec3(1.)+(vec3(s.id,fract(s.id*7.1),fract(s.id*13.7))-.5)*vec3(.14,.08,.10),uVary);
 #endif
 al=clamp(al,vec3(.012),vec3(1.));al*=mix(1.,.80/max(.80,max(al.r,max(al.g,al.b))),.9); // 地の色は、物の色としてありえる明るさまで
 // 細かい凹凸が画素より小さくなったら、その分だけ粗さに移す(ちらつき止め)
 vec3 nx=dFdx(N),ny=dFdy(N);float kv=min(.30,.25*(dot(nx,nx)+dot(ny,ny)));rough=sqrt(sat(rough*rough+kv*.35));
 #if RK==9
 rough=sat(rough+(s.h-.5)*.12*uVary);
 #elif RK==6||RK==7||RK==10
 rough=sat(rough+(.6-s.h)*.22*uVary);
 #endif
 vec3 f0=mix(vec3(.16*uS1.z*uS1.z),al,metal),H=normalize(L+V);float a=max(rough*rough,.0016),ak=min(1.,a+uS2.y*.11*(1.-a)); // 光源の大きさの分、つやの芯を広げる
 float NL=dot(N,L)-off,nl=sat(NL),nl0=dot(N0,L)-off,nh=sat(dot(N,H)),lh=sat(dot(L,H));
 vec3 Ek=vec3(1.,.965,.915)*uS3.y*1.16*uBgK,R=reflect(-V,N);float so=sat(pow(nv+ao,exp2(-16.*rough-1.))-1.+ao); // 溝の中は映り込みも減る
 vec3 dfC=al*(1.-metal),col,Id=irr(N)*uS3.z*.68*aoC(ao,al);float alpha=1.;
 #if RK==11
 { // レンズ: 薄い板。表と裏の映り込みと、反射止めの膜のわずかな色
  vec3 Nb=normalize(N0+vec3(vRest.x-sign(vRest.x)*uEye.x,(vRest.y-uEye.y)*1.2,0.)*5.5),Nc=normalize(N0+vec3(vRest.x-sign(vRest.x)*uEye.x,(vRest.y-uEye.y)*1.2,0.)*-2.5);float nb=sat(dot(Nb,V)),F=.04+.96*pow(1.-nb,5.);
  vec3 e=(envP(reflect(-V,Nb),rough)*F+envP(reflect(-V,Nc),rough)*F*(1.-F))*uS3.w;float al2=max(rough*rough,.0016)+uS2.y*.02;e+=Ek*Dg(sat(dot(Nb,H)),al2)*.25*F*sh*.25;
  vec3 coatC=mix(vec3(1.),vec3(.62,1.0,.86),sat(uCoat));e*=coatC*uGloss*2.2;float l=max(e.r,max(e.g,e.b));alpha=sat(l*.9+.03);col=e/max(alpha,.03);}
 #elif RK==13
 { // 髪: 毛の表面の反射(R)、中を通って戻る色の付いた反射(TRT)、向こうから抜ける光(TT)、毛どうしの散らばり
  #ifdef HAIR
  vec3 Tv=normalize(vHd.xyz);float gj=(s.h-.5)*.42*uHr3.x,gs=-uHr2.z*.5,gw=uHr2.y,g2=uHr2.w,thru=uHr3.y;
  #else
  vec3 Tv=normalize(py*qx.x-px*qy.x+1e-12);float gj=(s.h-.5)*.42,gs=0.,gw=1.,g2=1.,thru=0.;
  #endif
  vec3 T=normalize(Tv-N0*dot(Tv,N0));T=normalize(T+N0*gj);al=clamp(mix(vec3(dot(al,vec3(.3,.59,.11))),al,1.15),0.,.9);
  #ifdef INNER
  al*=.45;
  #endif
  float rg=clamp(uRough*1.05+uS1.y-.36,.12,1.),r2=rg*rg*gw,sl=dot(T,L),sv=dot(T,V);float cd=cos(.5*abs(asin(clamp(sv,-1.,1.))-asin(clamp(sl,-1.,1.))));vec3 Lp=L-sl*T,Vp=V-sv*T;float cp=dot(Lp,Vp)/sqrt(dot(Lp,Lp)*dot(Vp,Vp)+1e-4),ch=sqrt(sat(.5+.5*cp)),ss=sl+sv+gs,vl=dot(V,L);
  vec3 S=vec3(gsn(r2*1.414*ch+.02,ss+.07)*.25*ch*(.0465+.9535*pow(1.-sqrt(sat(.5+.5*vl)),5.)))*uGloss*3.2;
  {float f=.0465+.9535*pow(1.-cd*.5,5.);S+=gsn(r2*2.+.04,ss-.14)*exp(17.*cp-16.78)*(1.-f)*(1.-f)*f*pow(al,vec3(.8/max(cd,.2)))*g2*uGloss*2.6;}
  S+=gsn(r2*.5+.03,ss-.035)*exp(-3.65*cp-3.98)*pow(al,vec3(.5/max(cd,.2)))*(.35+thru*3.)*.6;
  float vis=mix(sh,1.,.06)*mix(.5,1.,fold),wr=.55+wp,nd=sat((nl0+wr)/((1.+wr)*(1.+wr)));vec3 tn=pow(al/max(dot(al,vec3(.3,.59,.11)),.02),vec3(.45*(1.-sh*sat(nl0))));
  col=al*tn*(Ek*nd*mix(.10,1.,sh)*1.08*(.62+.76*s.h)+irr(normalize(mix(N0,V,.25)))*uS3.z*.78*mix(.35,1.,fold)*(.60+.8*s.h));col+=S*Ek*PI*.5*vis*smoothstep(-.35,.35,nl0);
  vec3 Nh=normalize(V-T*dot(V,T)+N0*.6),Rh=reflect(-V,Nh);vec2 g=dfg(sqrt(sat(rg+.15)),nv0);col+=envP(Rh,sat(rg+.25))*(.0465*g.x+g.y)*uS3.w*uGloss*mix(.35,1.,fold)*(.5+s.h)*.8;}
 #else
 // 拡散
 #if RK==12
 {float k=uS4.x;vec3 wl=vec3(.38,.17,.09)*k+wp,D=clamp((vec3(NL)+wl)/((1.+wl)*(1.+wl)),0.,1.),sc=pow(vec3(sh),vec3(1./(1.+.55*k*uH4.x),1.,1.+.12*k));
  al*=mix(vec3(1.),mix(vec3(1.06,.955,.895),vec3(1.03,.895,.83),s.m),sat(uVary));dfC=al;col=dfC*(Ek*D*sc+Id*mix(vec3(1.),vec3(1.22,.92,.82),sat(k*uH4.x)));
  float back=pow(sat(dot(V,-L)*.5+.5),3.)*pow(1.-nv0,2.)*k;col+=al*vec3(1.,.35,.22)*back*Ek*.12*sh;}
 #elif RK<=5
 {float wr=.10+.22*sat(uFuzz)+wp;float D=sat((NL+wr)/((1.+wr)*(1.+wr)));col=dfC*(Ek*D*sh*mix(.75,1.,cav)+Id);}
 #else
 col=dfC*(Ek*sat((NL+wp)/((1.+wp)*(1.+wp)))*sh*mix(.8,1.,cav)+Id);
 #endif
 // 反射
 float r=rough;vec3 Re=R;
 #if RK==4
 { // サテン: 糸の向きに長く伸びるつや
  vec3 Tu=normalize(px*qy.y-py*qx.y+1e-12),Tv=normalize(py*qx.x-px*qy.x+1e-12);
  #ifdef SATIN
  vec2 rb=vRest.xy-vec2(0.,1.2415);float rl=max(length(rb),.004);rb/=rl;vec3 T=normalize(Tu*rb.x+Tv*rb.y+1e-9);float ang=atan(rb.y,abs(rb.x)+1e-5),sn=(vnoiseL(vec2(ang*150.,rl*26.))-.5)*.6+(vnoiseL(vec2(ang*420.,rl*60.))-.5)*.4*kp4(w);
  #else
  vec3 T=Tv;float sn=(vnoiseL(vec2(q.x*900.,q.y*12.))-.5)*.5+(vnoiseL(vec2(q.x*2600.,q.y*30.))-.5)*.3*kp4(w);
  #endif
  vec3 Ns=normalize(mix(N0,N,.85));T=normalize(T-Ns*dot(T,Ns));vec3 B=cross(Ns,T);B=normalize(B+Ns*sn*.10);float at=min(1.,sqrt(ak)*1.25),ab=max(ak*.55,.02),TH=dot(T,H),BH=dot(B,H),NH=sat(dot(Ns,H));
  float vn=TH*TH*ab/at+BH*BH*at/ab+NH*NH*at*ab;float Da=at*ab/(vn*vn*PI)*(at*ab)*(at*ab);Da=1./(PI*at*ab*pow(TH*TH/(at*at)+BH*BH/(ab*ab)+NH*NH,2.));
  float n2=sat(dot(Ns,L)-off);vec3 fs=mix(f0,al*.45+.01,.62);col*=.80*(1.+sn*.35);col+=Ek*PI*n2*sh*min(Da,8.)*Vg(n2,nv,(at+ab)*.5)*Fs(fs,lh)*uGloss*1.15*(1.+sn*1.5);f0=fs*.7;r=sat(rough+.12);Re=normalize(reflect(-V,normalize(mix(Ns,N,.5)))+T*.0);}
 #else
  #if RK==9
  {vec3 T=normalize(px*qy.y-py*qx.y+1e-12);Re=normalize(R+T*(s.h-.5)*.22*rough);}
  #endif
  col+=Ek*PI*nl*sh*min(Dg(nh,ak),60.)*Vg(nl,nv,a)*Fs(f0,lh)*mix(1.,uGloss,metal);
 #endif
 {vec2 g=dfg(r,nv);vec3 E=f0*g.x+g.y,ms=1.+f0*(1./max(g.x+g.y,.05)-1.);col*=1.-E*(1.-metal)*.6;col+=envP(Re,r)*E*ms*so*uS3.w*mix(.8,uGloss,metal)*mix(.55,1.,sh);}
 // 毛羽の光(Charlie)。足した分だけ、下の光を引く
 if(uS2.x>.001){float ar=mix(.38,.62,sat(uFuzz)),sn=sqrt(max(1.-nh*nh,0.)),D=(2.+1./ar)*pow(sn,1./ar)*.1592,Vn=1./(4.*(nl+nv-nl*nv)+.06);vec3 sc=mix(vec3(1.),al/max(max(al.r,max(al.g,al.b)),.05),.7)*sqrt(max(al.r,max(al.g,al.b)))*uS2.x*.42;float e=pow(1.-nv,3.);
  col*=1.-.5*max(sc.r,max(sc.g,sc.b))*e;col+=sc*(Ek*D*Vn*nl*sh+irr(N)*uS3.z*e*1.3*fold)*(1.+nap*.9*uFuzz)*cav;}
 // 表面の膜(革、樹脂、肌の油)。凹凸は下よりなだらか
 if(coat>.001){vec3 Nc=normalize(mix(N0,N,RK==8?.15:RK==12?.5:.35));float rc=clamp(uS1.y*.42,.06,.5),ac=rc*rc+uS2.y*.05,nvc=max(dot(Nc,V),.02),nlc=sat(dot(Nc,L)-off),Fc=(.04+.96*pow(1.-nvc,5.))*coat;
  #if RK==12
  rc=clamp(uS1.y*.8,.2,.6);ac=rc*rc+uS2.y*.06;
  #endif
  col*=1.-Fc;col+=Ek*PI*nlc*sh*min(Dg(sat(dot(Nc,H)),ac),40.)*Vg(nlc,nvc,ac)*(.04+.96*pow(1.-lh,5.))*coat+envP(reflect(-V,Nc),rc)*Fc*uS3.w*.62*mix(.35,1.,ao)*mix(.55,1.,sh);}
 #if RK==8
 {float back=pow(sat(dot(V,normalize(-L+N0*.8))),3.)*.35+pow(1.-nv0,2.5)*.18;col+=al*sqrt(al)*back*Ek*uTrans*mix(.5,1.,sh);}
 #endif
 #endif
 {float sd=1.-sat(nl0*1.3+.1)*sh;vec3 ht=vec3(pow(.5,uH1.x-1.));if(uH4.y>.5)ht*=mix(vec3(1.),uHc/max(max(uHc.r,max(uHc.g,uHc.b)),.05),.85);col*=mix(vec3(1.),ht,sd);} // 影のつまみ
 #if RK!=11
 col*=uS2.w;
 #endif
 col=mix(neutral(max(col,0.)),film(max(col,0.)),uS2.z);
 return vec4(max(col,0.),alpha);}
`};
/** 撮影室の景色を JS でも計算し、拡散の光(球面調和の9つ)を作る。glsl の envP と同じ式(粗さ .35) */
export function studioSH(L){const cl=x=>Math.min(1,Math.max(0,x)),ss=(a,b,x)=>{const t=cl((x-a)/(b-a));return t*t*(3-2*t)},n=Math.hypot(L.x,L.z)||1,lx=L.x/n,lz=L.z/n,mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 const env=(x,y,z)=>{const k=.35,e=.02+.88*k;let c=mix([.115,.10,.095],[.36,.37,.40],ss(-e-.05,e+.05,y));c=mix(c,[.50,.53,.60],ss(.15-e*.5,.85+e*.5,y));const a=-x*lz+z*lx,b=x*lx+z*lz,w=(1-ss(.12,.17+e,Math.abs(a+.74)))*ss(-.28-e,.05+e,y)*(1-ss(.62-e*.4,.72+e,y)),m=1+(.30-1)*Math.sqrt(k),r=(1-ss(.06,.10+e,Math.abs(a-.80)))*ss(-.5-e,-.2+e,y)*(1-ss(-.15-e,.2+e,b)),t=ss(.70-e*.9,.80+e*.3,y)*(1.0+(.26-1.0)*Math.sqrt(k));
  return[c[0]+(w*3.2*.86+r*2.6)*m+t,c[1]+(w*3.2*.94+r*2.6*.96)*m+t*.985,c[2]+(w*3.2+r*2.6*.9)*m+t*.95]};
 return shOf(env)}
/** 向き(x,y,z) → 色 の関数から、球面調和の9つの係数 */
export function shOf(env,N=1200){const S=Array.from({length:9},()=>[0,0,0]);for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),p=i*2.399963229728653,x=Math.cos(p)*r,z=Math.sin(p)*r,c=env(x,y,z),b=[.282095,.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)];for(let j=0;j<9;j++)for(let k=0;k<3;k++)S[j][k]+=c[k]*b[j]*4*Math.PI/N}return S}

/** 光の計算の道具(景色、反射、階調)。ほかの塗り(フィギュアなど)でも使う */
export const PBR_LIB=PBR.glsl.slice(0,PBR.glsl.indexOf('vec4 styColor('));
