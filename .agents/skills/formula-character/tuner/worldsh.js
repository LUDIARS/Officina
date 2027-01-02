// 3Dの背景の式(GLSL)。描く係は worldgl.js。塗りの式(look.js)とは別の、短い式だけを使う。
// 色は線形で計算し、途中の絵は sqrt(色/2) で 8bit に入れる。その絵の4つ目は「太陽の光が占める割合」。体の影は、重ねる時にその割合だけを暗くする。
export const COMMON=`precision highp float;precision highp int;precision highp sampler2D;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 toLin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 encW(vec3 c){return sqrt(clamp(c*.5,0.,1.));}vec3 decW(vec3 c){return c*c*2.;}
`;
/** 空。uCl=雲の量 */
export const SKY=`uniform vec3 uSun,uKey,uTop,uHor,uGnd;uniform vec4 uAm; // uAm: 空の光の強さ, 雲, 灯り(夜の窓), 背景だけの明るさ
vec3 skyC(vec3 d){float y=d.y;vec3 c=mix(uHor,uTop,smoothstep(0.,.62,y));return y<0.?mix(uHor,uGnd,smoothstep(0.,-.18,y)):c;}
vec3 skyView(vec3 d){vec3 c=skyC(d);float s=max(0.,dot(d,uSun)),k=lum(uKey);if(d.y>0.&&uAm.y>.001){vec2 q=d.xz/(d.y+.16)*1.1+3.;float n=fb(q),m=smoothstep(.62-.2*uAm.y,.80-.16*uAm.y,n)*smoothstep(.02,.16,d.y);float l=fb(q+uSun.xz*.22);c=mix(c,mix(uHor*.86,min(uHor*1.05+uKey*.28,vec3(1.3)),smoothstep(.72,.36,l)),m*min(1.,uAm.y*1.2));}
 return c*(.75+.25*uAm.x)+uKey*(pow(s,8.)*.16+pow(s,90.)*.35);}
`;
export const VS=`precision highp float;
in vec3 position;in vec3 normal;in vec4 color;in vec4 aM;
#ifdef TEX
in vec2 uv;out vec2 vU;
#endif
uniform mat4 modelMatrix,viewMatrix,projectionMatrix;uniform vec4 uFac;
out vec3 vP,vN,vL;flat out vec3 vLn;out vec4 vC;flat out vec4 vM;
vec3 L3(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vL=position;vLn=normal;vC=vec4(L3(color.rgb)*uFac.rgb,color.a*uFac.a);vM=aM;
#ifdef TEX
vU=uv;
#endif
gl_Position=projectionMatrix*viewMatrix*w;}`;
/** 模様。k=番号 p=形の中の場所 n=形の中の向き。c=地の色, r=粗さ を変える */
const PAT=`
vec3 pattern(int k,vec3 p,vec3 n,vec3 c,inout float r,inout float em,float far){
 vec2 q=abs(n.y)>.7?p.xz:abs(n.x)>.7?p.zy:p.xy;float e=length(fwidth(q))+1e-4;
 if(k==1){vec2 t=abs(n.y)>.7?q.yx:q;float g=vn(vec2(t.x*34.,t.y*2.6)+c.r*40.)*.6+vn(vec2(t.x*110.,t.y*5.))*.4;return c*(1.+(g-.5)*.34*smoothstep(.05,.004,e));}
 if(k==2){float a=p.x/.14,w=floor(a),l=fract(p.z/1.6+h2(vec2(w,3.))*3.),b=floor(p.z/1.6+h2(vec2(w,3.))*3.);c*=.84+.30*h2(vec2(w,b));c*=1.+(fb(vec2(p.x*26.,p.z*1.7))-.5)*.34*smoothstep(.06,.006,e);float g=max(smoothstep(.5-.022-e*4.,.5,abs(fract(a)-.5)),smoothstep(.496-e*.5,.5,abs(l-.5)))*smoothstep(.10,.01,e);r+=.12*g;return c*(1.-.45*g);}
 if(k==3)return c*(.86+.20*fb(q*1.3)+.18*(vn(q*70.)-.5)*smoothstep(.03,.004,e));
 if(k==4)return c*(.955+.09*fb(q*1.7));
 if(k==5)return c*(.72+.62*vn(p.xz*13.+p.y*9.)*vn(p.xy*17.+3.)+.25*vn(q*41.)*smoothstep(.06,.01,e));
 if(k==6)return c*(.66+.44*fb(p.xz*.55)+.42*(vn(p.xz*vec2(38.,31.))-.35)*smoothstep(.09,.01,e))*mix(vec3(1.),vec3(1.18,1.06,.72),smoothstep(.45,.72,fb(p.xz*.23+7.)));
 if(k==7){vec2 g=q/vec2(.6,.3);g.x+=step(.5,fract(g.y*.5))*.5;vec2 f=abs(fract(g)-.5);float m=max(smoothstep(.5-.018-e*2.5,.5,f.x),smoothstep(.5-.034-e*4.,.5,f.y))*smoothstep(.16,.02,e);return c*(.88+.22*h2(floor(g)))*(.94+.12*fb(q*2.))*(1.-.38*m);}
 if(k==8&&abs(n.y)<.7){vec2 g=vec2(q.x/1.55,(p.y-3.1)/2.25),f=fract(g),i=floor(g);float a=e*.8+.004;vec2 s=smoothstep(vec2(.20,.26)-a,vec2(.20,.26)+a,f)*(1.-smoothstep(vec2(.80,.80)-a,vec2(.80,.80)+a,f)),u=smoothstep(vec2(.16,.21)-a,vec2(.16,.21)+a,f)*(1.-smoothstep(vec2(.84,.85)-a,vec2(.84,.85)+a,f));float w=s.x*s.y,fr=u.x*u.y,on=step(.52,h2(i+3.7));c*=.93+.12*fb(q*.8);c*=1.-.16*smoothstep(.10,.0,f.y)*step(.5,p.y-3.1);c=mix(c,c*1.12+.03,fr*(1.-w));vec3 gl=mix(vec3(.10,.15,.20),vec3(.42,.52,.60),smoothstep(.25,.85,f.y+.3*f.x));gl=mix(gl,vec3(.72,.68,.60),step(.55,f.x)*on*.6);r=mix(r,.10,w);em+=w*on*uAm.z;return mix(c,mix(gl,vec3(1.,.78,.46),uAm.z*on),w);}
 if(k==9){vec2 g=q/vec2(.21,.07);g.x+=step(.5,fract(g.y*.5))*.5;vec2 f=abs(fract(g)-.5);float m=max(smoothstep(.45-e*3.,.49,f.x),smoothstep(.40-e*8.,.47,f.y))*smoothstep(.05,.006,e);return mix(c*(.80+.4*h2(floor(g))),vec3(.55),m*.7);}
 return c;}`;
/** 太陽の影の絵。近くと遠くの2枚 */
const SUN=`uniform sampler2D tS0,tS1;uniform mat4 uS0,uS1;uniform vec4 uSt; // uSt: 1目の大きさ[m] 近く,遠く, ぼかし[m], 1÷影の絵の奥行き[1/m](0=影なし)
float cmpS(sampler2D t,vec3 q,float b){vec2 z=vec2(textureSize(t,0)),p=q.xy*z-.5,f=fract(p);ivec2 i=ivec2(floor(p)),m=ivec2(z)-1;
 #define CT(a,c) step(q.z-b,texelFetch(t,clamp(i+ivec2(a,c),ivec2(0),m),0).r)
 return mix(mix(CT(0,0),CT(1,0),f.x),mix(CT(0,1),CT(1,1),f.x),f.y);}
float sunS(vec3 P,vec3 N){if(uSt.w<=0.)return 1.;vec3 q=(uS0*vec4(P+N*uSt.x*2.2,1.)).xyz,a=abs(q-.5);
 if(max(a.x,a.y)<.49){if(q.z>1.)return 1.;
  #if SQ>1
  float s=0.;for(int i=0;i<SQ;i++){float f=(float(i)+.5)/float(SQ),g=float(i)*2.39996;s+=cmpS(tS0,vec3(q.xy+vec2(cos(g),sin(g))*sqrt(f)*uSt.z,q.z),.012*uSt.w);}return s/float(SQ);
  #else
  return cmpS(tS0,q,.012*uSt.w);
  #endif
 }q=(uS1*vec4(P+N*uSt.y*2.,1.)).xyz;a=abs(q-.5);if(max(a.x,a.y)>.495||q.z>1.)return 1.;return cmpS(tS1,q,.05*uSt.w);}`;
/** 焼いた光の格子。tV=空の見え方(量, 向き3つ) tB=照り返しの色。横に並べた絵を、高さの段ごとに読む */
export const VOL=`uniform sampler2D tV,tB;uniform vec3 uGo,uGn;uniform vec2 uGc;uniform float uGon; // 角, 目の数, (目の大きさ, 横に並べた数), 使えるか
vec4 volT(sampler2D t,vec3 g){vec3 c=clamp(g,vec3(.5),uGn-.5);float y=c.y-.5,k=floor(y);vec2 s=vec2(textureSize(t,0)),o=vec2(mod(k,uGc.y),floor(k/uGc.y))*uGn.xz+c.xz;float k1=min(k+1.,uGn.y-1.);vec2 o1=vec2(mod(k1,uGc.y),floor(k1/uGc.y))*uGn.xz+c.xz;return mix(textureLod(t,o/s,0.),textureLod(t,o1/s,0.),y-k);}
float volIn(vec3 g){vec3 d=max(max(-g,g-uGn),0.);return uGon*(1.-clamp(max(d.x,max(d.y*.5,d.z))*.16,0.,1.));}`;
export const FS=`${COMMON}
in vec3 vP,vN,vL;flat in vec3 vLn;in vec4 vC;flat in vec4 vM;
#ifdef TEX
in vec2 vU;uniform sampler2D tC;uniform vec4 uUv;
#endif
#ifdef NRM
uniform sampler2D tN;uniform float uNs;
#endif
#ifdef MRT
uniform sampler2D tM;
#endif
#ifdef EMT
uniform sampler2D tE;uniform vec3 uEc;
#endif
uniform vec4 uEye,uLk;uniform vec3 uHz;uniform vec3 uFw;uniform float uCut; // uLk: 明るさ, 鮮やかさ, かすみ, 露出
out vec4 o;
${SKY}${SUN}${VOL}${PAT}
vec3 am(vec3 c){return mix(vec3(lum(c)),c,.42);} // 空の色は、そのまま足すと日かげが青くなりすぎる
vec3 nrmMap(vec3 N){
#ifdef NRM
 vec3 a=dFdx(vP),b=dFdy(vP);vec2 u=dFdx(vU),v=dFdy(vU);vec3 p=cross(b,N),q=cross(N,a),T=p*u.x+q*v.x,B=p*u.y+q*v.y;float k=1./sqrt(max(max(dot(T,T),dot(B,B)),1e-12));vec3 m=texture(tN,vU).xyz*2.-1.;m.xy*=uNs;return normalize(T*k*m.x+B*-1.*k*m.y+N*m.z);
#else
 return N;
#endif
}
void main(){
 vec3 V=uEye.xyz-vP;float z=dot(-V,uFw);if(z<uCut)discard;float dist=length(V);V/=max(dist,1e-4);
 vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 c=vC.rgb;float al=vC.a,r=vM.x,mt=vM.y,em=vM.z*1.;int k=int(floor(vM.w*255./16.+.5));
#ifdef TEX
 #if WAY==5||WAY==7
 vec4 t=texture(tC,vU,2.2);
 #else
 vec4 t=texture(tC,vU);
 #endif
 c*=toLin(t.rgb);al*=t.a;
#endif
#ifdef CUTA
 if(al<CUTA)discard;
#endif
#ifdef MRT
 {vec3 m=texture(tM,vU).rgb;r*=m.g;mt*=m.b;}
#endif
 float e0=0.;vec3 Ng=N;
 if(k==10)em*=.22+.78*uAm.z;if(k>0&&k<10){
 #if WAY==5||WAY==7
  vec3 c1=pattern(k,vL,vLn,c,r,e0,dist);c=mix(c,c1,k==8||k==7||k==2?.8:k==5||k==6?.45:.25);
 #else
  c=pattern(k,vL,vLn,c,r,e0,dist);
 #endif
  if(k==5)N=normalize(N+(vec3(vn(vL.xy*19.),vn(vL.yz*19.+5.),vn(vL.zx*19.+9.))-.5)*.9);}
 #if WAY<=2
 N=nrmMap(N);
 #endif
 vec3 E=vec3(0.);
#ifdef EMT
 E+=uEc*toLin(texture(tE,vU).rgb);
#endif
 float fr=0.;vec3 col;
#if WAY==4
 col=c+E+c*em;fr=.55;
#else
 float nl=dot(N,uSun),sh=nl>0.?sunS(vP+V*.015,Ng):0.;if(k==5)nl=nl*.6+.4*max(0.,nl+.5)*.7;vec3 S=uKey*max(0.,nl)*sh;
 #if WAY==1
  vec3 g=(vP+(Ng*.8+V*.7)*uGc.x-uGo)/uGc.x;float in0=volIn(g);vec4 v=vec4(1.,0.,.5,0.);vec3 bo=uGnd*.30;if(in0>.001){v=mix(v,volT(tV,g),in0);vec3 b1=volT(tB,g).rgb;bo=mix(bo,b1*1.55/(1.+1.4*lum(b1)),in0);}
  float ev=max(0.,.5*v.x+dot(v.yzw,N));vec3 A=am(mix(uHor,uTop,clamp(N.y*.5+.5,0.,1.)*.7))*uAm.x*ev+bo*(1.-.12*N.y)+mix(uHor,uGnd,.5)*uAm.x*.06;
 #else
  vec3 A=am(mix(mix(uGnd,uHor,.35)*.62,mix(uHor,uTop,.45),N.y*.5+.5))*uAm.x*(.62+.30*N.y+.08);
 #endif
 #if WAY==5||WAY==7
  float lit=smoothstep(.06,.14,nl)*smoothstep(.42,.58,sh);float up=N.y>.6?1.:N.y<-.3?.78:.90;vec3 kc=uKey*.62+mix(uHor,uTop,.3)*uAm.x*.62,sc=(mix(uHor,uTop,.55)*uAm.x*.62+uKey*.06);
  col=c*up*mix(sc,kc,lit);col+=vec3(1.,.78,.46)*e0*.45;fr=lit*clamp(1.-lum(sc)/max(lum(kc),.01),0.,1.);
  #if WAY==7
  float a=lum(c),tn=a<.045?.03:a<.20?.52:a<.42?.80:1.;col=vec3(min(tn,mix(tn*.60,1.,lit)))*.5;if(k==5||k==6)col=vec3(mix(.66,1.,lit))*.5;
  #endif
  col+=E+c*em;
 #else
  vec3 D=c*(1.-mt*(WAY==3?.35:1.));col=D*(S+A);fr=lum(D*S)/max(lum(col),1e-3);
  #if WAY<=2
  {vec3 F0=mix(vec3(.04),c,mt),H=normalize(V+uSun),R=reflect(-V,N);float a=max(r*r,.02),a2=a*a,nh=max(dot(N,H),0.),nv=max(dot(N,V),.03),d=nh*nh*(a2-1.)+1.;float G=.25/mix(max(nl,.02)*nv,1.,a*.5+.05);vec3 sp=F0*min(a2/(d*d)*G,24.)*S;
   float fre=pow(1.-nv,5.);vec3 F=F0+(max(vec3(1.-r),F0)-F0)*fre;vec3 rl=mix(skyC(R),mix(uHor,uGnd,.5-.5*R.y),min(1.,r*1.3))*uAm.x;
   #if WAY==1
   float oc=clamp(.5*v.x+dot(v.yzw,R),0.,1.);rl=rl*oc+bo*1.1;
   #else
   rl*=R.y<0.?.45:1.;
   #endif
   col+=sp+rl*F*(1.-.5*r);}
  #endif
  col+=E+c*em*1.6+vec3(1.,.72,.4)*e0*.9;
 #endif
#endif
 col=mix(vec3(lum(col)),col,uLk.y)*uLk.x*uLk.w;
 #if WAY!=7
 float hz=1.-exp(-dist*uLk.z*.12);col=mix(col,uHz,hz);fr*=1.-hz;
 #endif
 #if WAY<=3
 col=mix(col,.72+.34*(1.-exp(-(col-.72)/.34)),step(.72,col));
 #endif
 o=vec4(encW(col)+(h2(gl_FragCoord.xy)-.5)/255.,BLD>0?al:fr);}`;
export const QV=`in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}`;
/** 空だけを描く(一番奥) */
export const SKYF=`${COMMON}${SKY}uniform mat4 uIv;uniform vec2 uRes;uniform vec4 uLk;uniform vec3 uHz,uEyeP;uniform float uInk,uOff;out vec4 o;
void main(){vec2 u=(gl_FragCoord.xy-vec2(uOff,0.))/uRes*2.-1.;vec4 p=uIv*vec4(u,1.,1.);vec3 d=normalize(p.xyz/p.w-uEyeP);vec3 c=skyView(d);c=mix(vec3(lum(c)),c,uLk.y)*uLk.x;c=mix(c,uHz,(1.-exp(-uLk.z*6.))*smoothstep(.5,-.05,d.y));if(uInk>.5)c=vec3(.5)*mix(.92,1.,smoothstep(.0,.3,d.y));o=vec4(encW(c)+(h2(gl_FragCoord.xy)-.5)/255.,0.);}`;
/** 影の絵と格子を作る時の、奥行きと地の色だけの式 */
export const DV=`precision highp float;in vec3 position;in vec4 color;
#ifdef TEX
in vec2 uv;out vec2 vU;
#endif
uniform mat4 modelMatrix,viewMatrix,projectionMatrix;uniform vec4 uFac;out vec4 vC;void main(){vC=vec4(color.rgb*color.rgb,color.a)*uFac;
#ifdef TEX
vU=uv;
#endif
gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`;
export const DF=`precision highp float;in vec4 vC;
#ifdef TEX
in vec2 vU;uniform sampler2D tC;
#endif
out vec4 o;void main(){vec4 c=vC;
#ifdef TEX
vec4 t=texture(tC,vU,1.);c*=vec4(t.rgb*t.rgb,t.a);
#endif
#ifdef CUTA
if(c.a<CUTA)discard;
#endif
o=vec4(sqrt(c.rgb),1.);}`;
// ---- 仕上げ: すき間の暗さ、筆、線、網点 ----
export const FX=`${COMMON}uniform sampler2D tW,tD;uniform mat4 uIv;uniform vec2 uRes;uniform vec4 uNf,uFx;uniform vec3 uEyeP,uFw;uniform vec2 uAo;out vec4 o; // uNf: near,far, 画面の高さ÷距離 uFx: 線の太さ[画素], 筆[画素], 網点[画素]
ivec2 mx;float raw(ivec2 p){return texelFetch(tD,clamp(p,ivec2(0),mx),0).r;}
float lz(float d){return uNf.x*uNf.y/(uNf.y-d*(uNf.y-uNf.x));}
float Z(ivec2 p){return lz(raw(p));}
vec3 pos(ivec2 p){float d=raw(p);vec4 q=uIv*vec4((vec2(p)+.5)/uRes*2.-1.,d*2.-1.,1.);return q.xyz/q.w;}
vec3 nr(ivec2 p,int s){p=clamp(p,ivec2(s),mx-s);vec3 c=pos(p),r=pos(p+ivec2(s,0)),l=pos(p-ivec2(s,0)),u=pos(p+ivec2(0,s)),b=pos(p-ivec2(0,s));vec3 x=dot(r-c,r-c)<dot(c-l,c-l)?r-c:c-l,y=dot(u-c,u-c)<dot(c-b,c-b)?u-c:c-b;return normalize(cross(x,y)+1e-9);}
#ifdef AO
float ao(ivec2 p,vec3 P,vec3 N,float z){float R=uAo.x,pr=R/(z*uNf.z)*uRes.y;pr=min(pr,uRes.y*.16);if(pr<1.5)return 1.;float a=h2(vec2(p))*6.2832,s=0.,w=0.;for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,g=float(i)*2.39996+a;vec3 d=pos(p+ivec2(vec2(cos(g),sin(g))*f*pr))-P;float l=length(d),k=max(0.,dot(d,N)-.012-.002*z)/(l+1e-3);s+=k*smoothstep(R,R*.25,l);w+=1.;}return clamp(1.-s/w*uAo.y*2.4,0.,1.);}
#endif
void main(){mx=textureSize(tD,0)-1;ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(tW,p,0);float d=raw(p);vec3 col=decW(c.rgb);
#ifdef BRUSH
 {float r=uFx.y;if(r>.8){vec3 m[6];float s2[6];for(int k=0;k<6;k++){m[k]=vec3(0.);s2[k]=0.;}vec3 sm=vec3(0.);float W=0.;float a0=vn(vec2(p)/r*.35)*1.05;for(int k=0;k<6;k++){vec3 q2=vec3(0.);for(int j=0;j<7;j++){float f=j<1?.0:j<3?.5:1.,a=a0+(float(k)+(j<1?0.:j<3?(float(j)-1.5)*.5:(float(j)-4.5)*.28))*1.0472;vec3 t=texelFetch(tW,clamp(p+ivec2(vec2(cos(a),sin(a))*r*f+.5),ivec2(0),mx),0).rgb;m[k]+=t;q2+=t*t;}m[k]/=7.;vec3 v=abs(q2/7.-m[k]*m[k]);float g=1./(1.+pow((v.r+v.g+v.b)*900.,3.));sm+=m[k]*g;W+=g;}vec3 t=sm/max(W,1e-5);col=decW(t);float pn=(fb(vec2(p)/r*.5)-.47);col*=1.+pn*.16;col=mix(vec3(lum(col)),col,1.06);}}
#endif
 if(d<1.){
#ifdef AO
 vec3 P=pos(p),N=nr(p,1);float z=Z(p),a=ao(p,P,N,z);col*=mix(vec3(a),vec3(1.),.12);
#endif
#ifdef EDGE
 }{int s=max(1,int(uFx.x+.5));float zc=Z(p),e=0.;vec3 N=nr(p,1);bool sk=d>=1.;for(int i=0;i<4;i++){ivec2 v=i==0?ivec2(s,0):i==1?ivec2(0,s):i==2?ivec2(s,s):ivec2(s,-s);float a=Z(p+v),b=Z(p-v),q=abs(a+b-2.*zc)/min(zc,min(a,b));bool near=zc<=min(a,b)*1.02;if(near)e=max(e,smoothstep(.02,.05,q));if(!sk){vec3 n1=nr(p+v,1),n2=nr(p-v,1);e=max(e,smoothstep(.35,.75,1.-min(dot(n1,n2),1.))*.75*smoothstep(40.,8.,zc));}}
  float fd=mix(1.,.35,smoothstep(8.,45.,zc));e*=min(1.,uFx.x)*fd;
  #ifdef INK
  {float v=lum(col)*2.;vec2 u=mat2(.7071,-.7071,.7071,.7071)*vec2(p)/uFx.z;float r=length(fract(u)-.5),g=clamp(1.-v,0.,1.),R=sqrt(g/3.1416)*1.02,k=smoothstep(R+.7/uFx.z,R-.7/uFx.z,r);col=vec3(v>.97?1.:v<.10?.02:1.-k*.93);col=mix(col,vec3(.02),e);}
  #else
  col=mix(col,col*.16*vec3(1.,.9,.95),e);
  #endif
#endif
 }
 o=vec4(encW(col),c.a);}`;
/** 重ねる: 背景の絵と奥行きを置き、体の影と接地の影を掛ける。scene の中の1枚の板 */
export const BV=`varying vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}`;
export const BACK=`uniform sampler2D tW,tD,tBs,tBf;uniform mat4 uIv,uBm;uniform vec4 uBs,uBl;uniform vec3 uTn,uLd;uniform vec2 uBfR;uniform float uSky,uGl;varying vec2 q; // uBs: 影の濃さ,やわらかさ[m],接地,影の絵の広さ[m] uBl: 絵の画素,目,0,明るさ
/*SDFW<*/ /*SDFW>*/
vec3 dec(vec3 c){return c*c*2.;}float hn(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){float d=texture2D(tD,q).r;if(d>=1.&&uSky<.5)discard;vec4 w=texture2D(tW,q);vec3 c=dec(w.rgb);
#ifdef SMO
 {vec2 e=1./vec2(textureSize(tW,0));const vec3 L=vec3(.3,.59,.11);float a=dot(texture2D(tW,q+vec2(-e.x,-e.y)).rgb,L),b=dot(texture2D(tW,q+vec2(e.x,-e.y)).rgb,L),g=dot(texture2D(tW,q+vec2(-e.x,e.y)).rgb,L),h=dot(texture2D(tW,q+e).rgb,L),m=dot(w.rgb,L),mn=min(m,min(min(a,b),min(g,h))),mx=max(m,max(max(a,b),max(g,h)));
  if(mx-mn>.05){vec2 v=vec2(-((a+b)-(g+h)),(a+g)-(b+h));v=clamp(v/(min(abs(v.x),abs(v.y))+max((a+b+g+h)*.03,.008)),-6.,6.)*e;vec3 A=.5*(texture2D(tW,q+v*(1./3.-.5)).rgb+texture2D(tW,q+v*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(tW,q-v*.5).rgb+texture2D(tW,q+v*.5).rgb);float l=dot(B,L);c=dec(l<mn||l>mx?A:B);}}
#endif
#ifdef BLUR
 if(uBl.x>.0008){vec3 s=vec3(0.);float k=0.,l=max(0.,log2(uBl.x*float(textureSize(tW,0).y)*.45)),as=float(textureSize(tW,0).y)/float(textureSize(tW,0).x);for(int i=0;i<24;i++){float f=(float(i)+.5)/24.,a=float(i)*2.39996;s+=dec(textureLod(tW,q+vec2(cos(a)*as,sin(a))*sqrt(f)*uBl.x,l).rgb);}c=s/24.;}
#endif
 if(d<1.&&uBs.w>0.){vec4 P4=uIv*vec4(q*2.-1.,d*2.-1.,1.);vec3 P=P4.xyz/P4.w;vec3 s=(uBm*vec4(P,1.)).xyz;float rot=hn(gl_FragCoord.xy)*6.2832,sh=0.;
  if(uBs.x>.001&&all(lessThan(abs(s.xy-.5),vec2(.497)))&&s.z<1.){float bd=0.,bn=0.,R=uBs.y/uBs.w;for(int i=0;i<8;i++){float f=(float(i)+.5)/8.,a=float(i)*2.39996+rot,z=texture2D(tBs,s.xy+vec2(cos(a),sin(a))*sqrt(f)*R*.6).r;if(z<s.z-.002){bd+=s.z-z;bn+=1.;}}
   if(bn>0.){float r=clamp(R*(.12+bd/bn*4.5),.0012,R*1.6);for(int i=0;i<16;i++){float f=(float(i)+.5)/16.,a=float(i)*2.39996+rot;sh+=step(texture2D(tBs,s.xy+vec2(cos(a),sin(a))*sqrt(f)*r).r,s.z-.0022);}sh/=16.;}
   sh*=uBs.x*w.a;}
  float ct=0.;if(uBs.z>.001){vec2 f=P.xz/uBfR.x*.5+.5;if(all(lessThan(abs(f-.5),vec2(.5)))){float a1=0.,a2=0.;for(int i=0;i<16;i++){float g=(float(i)+.5)/16.,a=float(i)*2.39996+rot;vec2 o=vec2(cos(a),sin(a))*sqrt(g);float h1=texture2D(tBf,f+o*.020).r*uBfR.y-.5-P.y,h2=texture2D(tBf,f+o*.085).r*uBfR.y-.5-P.y;a1+=h1>-.03?max(0.,1.-h1/.07):0.;a2+=h2>-.03?max(0.,1.-h2/.24):0.;}a1/=16.;a2/=16.;ct=1.-(1.-min(1.,a1*.85*uBs.z))*(1.-min(1.,a2*.80*uBs.z));}}
#ifdef SDFW
  {vec2 v=sdfWorld(P,rot);ct=max(ct,v.x*uBs.z);sh=max(sh,v.y*uBs.x*w.a);}
#endif
  if(uGl>.5){float v=clamp(sh*.55+ct*.6,0.,.9);vec2 u=mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy/uGl;float r=length(fract(u)-.5),R=sqrt(v/3.1416)*1.05;c*=1.-.93*step(.02,v)*smoothstep(R+.6/uGl,R-.6/uGl,r);}
  else c*=mix(vec3(1.),uTn*.35,clamp(sh,0.,1.))*mix(vec3(1.),mix(uTn,vec3(1.),.8)*.28,clamp(ct,0.,1.));}
 gl_FragColor=vec4(min(c,1.),1.);
 #include <colorspace_fragment>
 gl_FragColor.rgb+=(hn(gl_FragCoord.xy+7.)-.5)/255.;gl_FragDepth=d;}`;
