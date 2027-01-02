// 用意した背景の絵。全部、数式で描く(画像は使わない)。o=目の場所 d=見る向き。X=右 Y=上 Z=手前、体は原点に立つ。返すのは線形の色。
// SC: 1=昼の街 2=夕方の屋上 3=教室 4=夜の街 5=森の道 6=無地 7=撮影台
export const SCENE=`
uniform vec3 uSun,uKeyC,uCol;uniform float uRot;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 S3(float r,float g,float b){return pow(vec3(r,g,b)/255.,vec3(2.2));}
float bx(vec2 p,vec2 a,vec2 b,float e){vec2 q=smoothstep(a-e,a+e,p)*(1.-smoothstep(b-e,b+e,p));return q.x*q.y;}
#if SC==1||SC==4
#define NIGHT (SC==4)
vec3 sky(vec3 d){float y=max(d.y,0.);
 #if SC==4
 vec3 c=mix(S3(58.,52.,96.),S3(12.,16.,42.),smoothstep(0.,.5,y));vec2 q=d.xz/(y+.12)*14.;vec2 g=fract(q*3.)-.5;float st=step(.975,h2(floor(q*3.)))*smoothstep(.16,.02,length(g))*smoothstep(.12,.4,y);return c+st*.5;
 #else
 vec3 c=mix(S3(206.,230.,246.),S3(72.,140.,216.),smoothstep(0.,.62,y));vec2 q=d.xz/(y+.16);float n=fb(q*1.1+3.),m=smoothstep(.50,.72,n)*smoothstep(.02,.16,y);float lit=fb(q*1.1+3.+uSun.xz*.25);c=mix(c,mix(S3(196.,212.,232.),vec3(1.),smoothstep(.75,.35,lit)),m*.9);return c;
 #endif
}
float hgt(float id,float sd){float r=h1(id*3.7+sd*11.);return 4.6+r*2.6+smoothstep(2.,7.,abs(id+1.))*(2.+5.*h1(id*9.1+sd));}
// 建物の壁。sd=-1 左 +1 右
vec4 wall(vec3 o,vec3 d,float sd){float t=(sd*4.6-o.x)/d.x;if(t<=0.||t>160.)return vec4(0.,0.,0.,-1.);vec3 p=o+d*t;float bw=5.4,id=floor(p.z/bw),f=fract(p.z/bw),H=hgt(id,sd);if(p.y>H||p.y<0.)return vec4(0.,0.,0.,-1.);
 float r=h1(id*5.3+sd*2.),e=t*.0022+.004;vec3 w=r<.25?S3(236.,224.,206.):r<.5?S3(214.,176.,150.):r<.75?S3(226.,232.,236.):S3(188.,200.,196.);w*=.94+.10*vn(p.zy*vec2(1.3,3.));
 float fl=(p.y-3.1)/2.15,fy=fract(fl),fi=floor(fl),cols=3.,cx=f*cols,fx=fract(cx),ci=floor(cx);vec3 em=vec3(0.);float nl=max(0.,dot(vec3(-sd,0.,0.),uSun));
 if(p.y>3.1){float win=bx(vec2(fx,fy),vec2(.20,.24),vec2(.80,.80),e*.5),frm=bx(vec2(fx,fy),vec2(.16,.19),vec2(.84,.84),e*.5);float on=step(.45,h2(vec2(ci+id*7.,fi+sd*3.)));vec3 g=mix(S3(92.,122.,150.),S3(176.,204.,224.),smoothstep(.2,.9,fy+fx*.4));g=mix(g,S3(238.,232.,220.),on*step(.5,fx)*.55);w=mix(w,w*1.10+.03,frm);w*=1.-.28*bx(vec2(fx,fy),vec2(.16,.80),vec2(.90,.92),e);w=mix(w,g,win);
  #if SC==4
  float lt=step(.42,h2(vec2(ci*3.+id*5.,fi*2.+sd)));em=win*lt*mix(S3(255.,206.,130.),S3(255.,236.,200.),h1(ci+fi*3.+id))*1.1*(.6+.4*fy);
  #endif
  w*=mix(1.,.86,smoothstep(.96,1.,f)+smoothstep(.04,.0,f));}
 else{ // 店
  float shop=bx(vec2(f,p.y),vec2(.07,.32),vec2(.93,2.35),e);vec3 a=h1(id*2.3+sd)<.33?S3(206.,84.,78.):h1(id*2.3+sd)<.66?S3(72.,128.,120.):S3(66.,92.,150.);vec3 in0=mix(S3(70.,62.,60.),S3(190.,160.,126.),smoothstep(.4,2.2,p.y)*(.55+.45*vn(vec2(p.z*3.,p.y*2.))));in0=mix(in0,S3(170.,196.,214.),.28);
  float mul=smoothstep(.0,.03,abs(fract(f*4.)-.5)-.47+.03);w=mix(w*.9,in0,shop*(1.-mul*.8));
  #if SC==4
  em=shop*(1.-mul*.8)*S3(255.,214.,150.)*(.7+.8*vn(vec2(p.z*2.,p.y*3.)))*.95;
  #endif
  float aw=bx(vec2(f,p.y),vec2(.03,2.35),vec2(.97,2.95),e);vec3 st=mix(a,vec3(.9),step(.5,fract(f*9.))*.85);w=mix(w,st*mix(.75,1.05,smoothstep(2.35,2.95,p.y)),aw);}
 #if SC==4
 {float z=fract(p.z/bw-.5+.18*sin(id)),k=bx(vec2(z,p.y),vec2(.42,3.0),vec2(.56,5.0),e);float g=h1(id*8.1+sd*4.);vec3 nc=g<.3?S3(255.,70.,120.):g<.6?S3(60.,210.,255.):g<.8?S3(255.,170.,60.):S3(140.,110.,255.);float tx=step(.5,vn(vec2(z*90.,floor(p.y*3.2)*5.)))*bx(vec2(z,fract(p.y*3.2)),vec2(.445,.2),vec2(.535,.8),.02);em=mix(em,nc*mix(.55,2.4,tx),k*step(.25,g));}
 vec3 c=w*(S3(70.,76.,132.)*.9+.05)+em;
 #else
 vec3 c=w*(S3(176.,196.,224.)*.84+vec3(.05,.045,.04)+nl*vec3(1.,.93,.80)*1.25);c*=mix(.72,1.,smoothstep(0.,1.2,p.y));
 #endif
 return vec4(c,t);}
vec4 tree(vec3 o,vec3 d,vec3 c,float seed){vec3 q=o-c;float b=dot(q,d),k=dot(q,q)-1.,D=b*b-k;if(D<0.)return vec4(0.,0.,0.,-1.);float t=-b-sqrt(D);if(t<.3)return vec4(0.,0.,0.,-1.);vec3 p=q+d*t;vec2 a=vec2(atan(p.x,p.z),asin(clamp(p.y,-1.,1.)));float n=fb(a*3.4+seed),ed=sqrt(D);if(ed<.55*n+.06)return vec4(0.,0.,0.,-1.);vec3 N=normalize(p+.55*(vec3(vn(a*9.+seed),vn(a*9.+7.),vn(a*9.+3.))-.5));float l=max(0.,dot(N,uSun))*.9+.28;vec3 g=mix(S3(56.,104.,60.),S3(150.,190.,92.),l*.8+n*.35);
 #if SC==4
 g*=.16;
 #endif
 return vec4(g*(.45+l*.8),t);}
vec3 street(vec3 o,vec3 d,bool tr){vec3 c=sky(d);float T=1e4;
 {float a=atan(d.x,-d.z);float s=.10+.05*floor(4.*h1(floor(a*26.)))/4.;if(d.z<0.&&d.y<s&&d.y>-.01&&abs(a)<.9){c=mix(c,
 #if SC==4
 S3(34.,36.,80.)+step(.78,h2(floor(vec2(a*260.,d.y*210.))))*S3(255.,200.,130.)*.28
 #else
 S3(168.,192.,214.)
 #endif
 ,.9);T=90.;}}
 for(int i=0;i<2;i++){vec4 w=wall(o,d,i==0?-1.:1.);if(w.w>0.&&w.w<T){c=w.rgb;T=w.w;}}
 if(tr)for(int i=0;i<8;i++){float z=-3.6-6.*floor(float(i)/2.),sd=mod(float(i),2.)<.5?-1.:1.;vec3 b=vec3(sd*3.55,2.9,z);vec4 w=tree(o,d,b,float(i)*3.1);if(w.w>0.&&w.w<T){c=w.rgb;T=w.w;}
  float k=(z-o.z)/d.z;vec3 p=o+d*k;if(k>0.&&k<T&&p.y>0.&&p.y<2.3&&abs(p.x-b.x)<.075){c=S3(104.,84.,70.)*(
  #if SC==4
  .16
  #else
  .5+.5*smoothstep(-.07,.07,(p.x-b.x)*sign(uSun.x))
  #endif
  );T=k;}}
 #if SC==4
 c=mix(S3(44.,46.,92.),c,exp(-min(T,90.)*.010));
 #else
 c=mix(c,S3(206.,226.,242.),1.-exp(-max(min(T,90.)-5.,0.)*.0075));
 #endif
 return c;}
vec3 scene(vec3 o,vec3 d){if(d.y<-.0005){float t=-o.y/d.y;vec3 p=o+d*t;if(abs(p.x)<4.6){float e=.012+t*t*.0009/max(.12,-d.y*6.);
  vec2 g=vec2(p.x+step(.5,fract(p.z/1.2))*.3,p.z)/vec2(.6,.6),f=abs(fract(g)-.5);float gr=smoothstep(.5-.018-e,.5-.008+e,max(f.x,f.y))*exp(-t*.05);vec3 c=mix(S3(198.,192.,184.),S3(178.,170.,164.),h2(floor(g))*exp(-t*.06));c*=.93+.14*fb(p.xz*2.2);c=mix(c,c*.72,gr);
  float cb=smoothstep(e+.03,0.,abs(abs(p.x)-3.75)-.03);c=mix(c,S3(226.,222.,214.),cb);
  #if SC==4
  c*=S3(70.,76.,130.)*.55;c+=S3(255.,190.,120.)*.05*exp(-pow((abs(p.x)-4.)/1.3,2.));
  vec3 r=vec3(d.x,-d.y,d.z);{float q=exp(-t*.16);r.x+=(vn(p.xz*vec2(4.,1.5))-.5)*.02*q;r.y+=(vn(p.xz*vec2(3.,1.2)+9.)-.5)*.05*q;}r.y=abs(r.y);float fr=.10+.65*pow(1.-clamp(-d.y,0.,1.),4.);float wet=.35+.65*smoothstep(.40,.60,fb(p.xz*.55+4.));c=mix(c,(street(p+vec3(0.,.01,0.),normalize(r),false)+street(p+vec3(.0,.01,0.),normalize(r+vec3(.02,.07,0.)),false)+street(p+vec3(.0,.01,0.),normalize(r+vec3(-.02,.15,0.)),false))/3.,fr*wet);
  return mix(S3(44.,46.,92.),c,exp(-t*.010));
  #else
  float sh=1.;{float sd=uSun.x>0.?1.:-1.,tt=(sd*4.6-p.x)/(uSun.x+1e-4);vec3 q=p+uSun*tt;float H=hgt(floor(q.z/5.4),sd);sh=smoothstep(-.25,.25,q.y-H);}
  for(int i=0;i<8;i++){float z=-3.6-6.*floor(float(i)/2.),sd=mod(float(i),2.)<.5?-1.:1.;vec3 q=vec3(sd*3.55,2.9,z)-p;float k=dot(q,uSun);vec3 m=q-uSun*k;sh*=smoothstep(.85,1.1,length(m)+.45*(fb(p.xz*5.)-.3));}
  c*=S3(160.,178.,212.)*.78+sh*vec3(1.,.94,.82)*.86;return mix(c,S3(206.,226.,242.),1.-exp(-max(t-5.,0.)*.0075));
  #endif
 }}return street(o,d,true);}
#elif SC==2
vec3 sky(vec3 d){float y=max(d.y,0.),s=max(0.,dot(d,uSun));vec3 c=mix(S3(255.,178.,112.),S3(232.,128.,126.),smoothstep(0.,.16,y));c=mix(c,S3(128.,104.,164.),smoothstep(.10,.42,y));c=mix(c,S3(54.,68.,130.),smoothstep(.35,.95,y));
 c+=S3(255.,196.,110.)*(pow(s,7.)*.55+pow(s,60.)*.8)+vec3(1.,.9,.7)*smoothstep(.9988,.9994,s)*3.;
 vec2 q=vec2(atan(d.x,-d.z)*2.2,y*9.);float n=fb(q*vec2(1.,1.)+2.),m=smoothstep(.50,.70,n)*smoothstep(.02,.10,y)*(1.-smoothstep(.55,.9,y));float l=fb(q+2.+vec2(-.12*sign(uSun.x),.35));vec3 cl=mix(S3(255.,206.,150.),S3(150.,92.,132.),smoothstep(.35,.66,l));return mix(c,cl,m*.85);}
vec3 city(vec3 d,vec3 c){float a=atan(d.x,-d.z);for(int i=2;i>=0;i--){float k=float(i),n=i==2?34.:i==1?20.:11.,id=floor(a*n+k*.37),r=h1(id+k*31.),H=(i==2?.075:i==1?.055:.02)+r*(i==2?.06:i==1?.09:.11)-.03*(2.-k)*.5;float y=d.y+.02*(2.-k);if(y<H){vec3 b=i==2?S3(206.,130.,126.):i==1?S3(140.,92.,122.):S3(74.,58.,98.);vec2 w=vec2(fract(a*n+k*.37)*6.,y*150.);float on=step(.72,h2(floor(w)+id*7.))*step(.25,fract(w.x))*step(.35,fract(w.y));b+=on*S3(255.,206.,130.)*(i==0?.75:i==1?.35:.1);b=mix(b,S3(246.,160.,122.),smoothstep(H,H-.14,y)*.35);c=b;}}return c;}
vec3 scene(vec3 o,vec3 d){vec3 c=city(d,sky(d));float T=1e4;
 if(d.y<-.0005){float t=-o.y/d.y;vec3 p=o+d*t;if(p.z>-5.){T=t;float e=.01+t*t*.0008;vec2 g=p.xz/1.2,f=abs(fract(g)-.5);float gr=smoothstep(.485-e,.495+e*.2,max(f.x,f.y))*exp(-t*.06);c=S3(172.,156.,158.)*(.86+.28*fb(p.xz*1.7))*(.96+.08*h2(floor(g)));c=mix(c,c*.62,gr);float pud=smoothstep(.60,.66,fb(p.xz*.42+7.));vec3 r=vec3(d.x,-d.y,d.z);c*=S3(150.,120.,170.)*.62+S3(255.,170.,104.)*max(0.,uSun.y)*2.3;
   // 柵の影
   {float tt=(-5.-p.z)/(uSun.z-1e-4);vec3 q=p+uSun*tt;if(uSun.z<0.&&tt>0.&&q.y<1.5){float b=mix(smoothstep(.30,.42,abs(fract(q.x/.16)-.5)),.2,smoothstep(.0,.05,e+t*.006-.03));float s=q.y<.45?1.:max(1.-b,smoothstep(.05,.02,abs(q.y-1.45)));c*=1.-.45*s*exp(-tt*.05);}}
   c=mix(c,city(r,sky(r)),pud*(.25+.5*pow(1.-clamp(-d.y,0.,1.),3.)));}}
 {float t=(-5.-o.z)/d.z;vec3 p=o+d*t;if(t>0.&&t<T&&p.y<1.55){float e=.004+t*.0006;if(p.y<.45){c=S3(132.,112.,126.)*(.80+.25*vn(p.xy*vec2(3.,9.)))*mix(.7,1.12,smoothstep(.38,.45,p.y));c*=S3(206.,170.,190.);}
   else{float b=1.-smoothstep(.10-e*3.,.10+e*3.,abs(fract(p.x/.16)-.5)-.0);b*=.9;float pl=1.-smoothstep(.03,.03+e,abs(mod(p.x+1.,2.)-1.)),rl=1.-smoothstep(.022,.022+e,abs(p.y-1.48));float m=max(max(b*step(p.y,1.48),pl*step(p.y,1.5)),rl);vec3 k=S3(70.,62.,92.)+S3(255.,170.,110.)*.18*rl;c=mix(c,k,m*.95);}}}
 return c;}
#elif SC==3
vec3 outs(vec3 d){return mix(S3(232.,244.,252.),S3(150.,196.,236.),smoothstep(0.,.5,d.y))*1.35;}
float winM(vec3 p,float e){float a=fract((p.z+6.)/2.2);return bx(vec2(a,p.y),vec2(.07,.92),vec2(.93,2.55),e);}
bool box(vec3 o,vec3 d,vec3 c,vec3 h,inout float T,out vec3 N){vec3 m=1./d,n=m*(o-c),k=abs(m)*h,a=-n-k,b=-n+k;float tn=max(max(a.x,a.y),a.z),tf=min(min(b.x,b.y),b.z);if(tn>tf||tf<0.||tn<0.||tn>T)return false;T=tn;N=-sign(d)*step(a.yzx,a.xyz)*step(a.zxy,a.xyz);return true;}
float sunIn(vec3 p){float t=(4.-p.x)/max(uSun.x,1e-3);vec3 q=p+uSun*t;return uSun.x>0.?winM(q,.03)*(.25+.75*smoothstep(.0,.05,abs(fract((q.z+6.)/1.1)-.5)))*step(-6.,q.z):0.;}
vec3 lightR(vec3 p,vec3 N){float w=clamp((p.x+4.5)/9.,0.,1.);return (vec3(.80,.79,.80)*(.70+.48*w)+vec3(.34,.36,.40)*max(0.,N.x)*w)*(.86+.14*N.y)+sunIn(p)*max(0.,dot(N,uSun))*vec3(1.7,1.48,1.16);}
vec3 scene(vec3 o,vec3 d){vec3 c=S3(226.,220.,210.),N;float T=1e4;vec3 m=vec3(0.);vec3 p;
 // 床
 if(d.y<0.){T=-o.y/d.y;p=o+d*T;float e=.004+T*.002;float pl=p.x/.14,rw=floor(pl);float l=fract(p.z/1.6+h1(rw)*3.);m=mix(S3(198.,150.,104.),S3(176.,126.,84.),h2(vec2(rw,floor(p.z/1.6+h1(rw)*3.))));m*=.90+.20*fb(vec2(p.x*26.,p.z*1.6));float g=max(smoothstep(.5-.04-e*3.,.5,abs(fract(pl)-.5)),smoothstep(.494-e,.5,abs(l-.5)))*exp(-T*.10);m*=1.-.38*g;c=m*lightR(p,vec3(0,1,0));
  vec3 r=vec3(d.x,-d.y,d.z);float fr=.05+.35*pow(1.-clamp(-d.y,0.,1.),4.);float t2=(4.-p.x)/max(r.x,1e-3);vec3 q=p+r*t2;if(r.x>0.)c+=winM(q,.10)*fr*1.2;c+=fr*.18;}
 else{T=(3.-o.y)/d.y;p=o+d*T;m=S3(240.,238.,232.);c=m*(.80+.18*clamp((p.x+4.)/8.,0.,1.));float s=bx(vec2(abs(p.x)-1.9,fract(p.z/2.4)),vec2(-.10,.14),vec2(.10,.86),.01);c=mix(c,vec3(1.15),s);vec2 f=abs(fract(p.xz/.6)-.5);c*=1.-.06*step(.48,max(f.x,f.y));}
 // 奥の壁(黒板)
 {float t=(-5.-o.z)/d.z;vec3 q=o+d*t;if(t>0.&&t<T&&abs(q.x)<4.&&q.y<3.&&q.y>0.){T=t;float e=.004;m=q.y<.85?S3(176.,134.,96.)*(.9+.2*fb(vec2(q.x*2.,q.y*22.)))*(1.-.35*smoothstep(.48,.5,abs(fract(q.x/.5)-.5))):S3(236.,230.,218.);m=mix(m,S3(150.,108.,74.),bx(q.xy,vec2(-2.72,.96),vec2(2.72,2.24),e));float bd=bx(q.xy,vec2(-2.64,1.04),vec2(2.64,2.16),e);vec3 bb=S3(58.,104.,88.)*(.88+.3*fb(q.xy*1.6+3.));float ch=smoothstep(.55,.9,fb(q.xy*vec2(3.,9.)))*.035;m=mix(m,bb+ch,bd);
   float ck=length(q.xy-vec2(0.,2.62));m=mix(m,vec3(.92),1.-smoothstep(.15,.155,ck));m=mix(m,vec3(.10),(1.-smoothstep(.006,.014,abs(ck-.155)))+bx(q.xy-vec2(0.,2.62),vec2(-.008,-.01),vec2(.008,.10),.002)+bx(q.xy-vec2(0.,2.62),vec2(-.01,-.008),vec2(.07,.008),.002));
   m=mix(m,S3(250.,248.,238.)*mix(vec3(1.),S3(255.,214.,180.),step(.5,h1(floor(q.x*2.)))),bx(vec2(fract(q.x*2.),q.y),vec2(.1,1.25),vec2(.78,2.0),.004)*step(2.95,abs(q.x)));c=m*lightR(q,vec3(0,0,1));c*=mix(.74,1.,smoothstep(0.,.5,q.y))*mix(.82,1.,smoothstep(3.,2.5,q.y));}}
 // 左の壁、右の窓
 for(int i=0;i<2;i++){float X=i==0?-4.:4.,t=(X-o.x)/d.x;vec3 q=o+d*t;if(t>0.&&t<T&&q.z>-5.&&q.y>0.&&q.y<3.){T=t;m=q.y<.85?S3(176.,134.,96.):S3(236.,230.,218.);vec3 n=vec3(i==0?1.:-1.,0,0);c=m*lightR(q,n);if(i==1){float e=.004+t*.001,w=winM(q,e);float a=fract((q.z+6.)/2.2);float fm=max(1.-smoothstep(.02,.02+e,abs(a-.5)),1.-smoothstep(.03,.03+e,abs(q.y-1.95)));c=mix(c,S3(246.,244.,240.)*.95,bx(vec2(a,q.y),vec2(.04,.86),vec2(.96,2.61),e));c=mix(c,mix(outs(d),vec3(.72),fm),w);float cu=bx(vec2(a,q.y),vec2(.0,.70),vec2(.17,2.72),e);c=mix(c,S3(250.,244.,230.)*(1.0+.22*sin(a*260.)),cu*.95);}else{float w=bx(vec2(fract(q.z/3.),q.y),vec2(.15,0.),vec2(.75,2.1),.005);c=mix(c,S3(204.,170.,128.)*lightR(q,n),w);}}}
 // 机
 for(int i=0;i<8;i++){float a=mod(float(i),4.);vec3 b=vec3(a<1.?-3.0:a<2.?-1.55:a<3.?1.55:3.0,0.,i<4?-3.4:-1.9);float T0=T;vec3 n;if(box(o,d,b+vec3(0.,.71,0.),vec3(.34,.02,.24),T,n)){p=o+d*T;c=S3(222.,180.,130.)*(.92+.16*fb(p.xz*vec2(3.,30.)))*lightR(p,n);}
  if(box(o,d,b+vec3(0.,.62,-.02),vec3(.30,.06,.20),T,n)){p=o+d*T;c=S3(150.,154.,160.)*lightR(p,n)*.8;}
  for(int j=0;j<4;j++){vec3 L=b+vec3(mod(float(j),2.)<.5?-.31:.31,.34,j<2?-.20:.20);if(box(o,d,L,vec3(.014,.34,.014),T,n)){p=o+d*T;c=S3(120.,126.,134.)*lightR(p,n);}}
  if(box(o,d,b+vec3(0.,.42,.50),vec3(.20,.015,.19),T,n)){p=o+d*T;c=S3(214.,168.,118.)*lightR(p,n);}if(box(o,d,b+vec3(0.,.72,.68),vec3(.19,.10,.012),T,n)){p=o+d*T;c=S3(206.,160.,112.)*lightR(p,n);}}
 return c;}
#elif SC==5
vec3 far(vec3 d){return mix(S3(226.,240.,206.),S3(150.,196.,150.),smoothstep(-.05,.5,d.y));}
vec3 scene(vec3 o,vec3 d){vec3 c=far(d);c=mix(c,S3(250.,252.,232.),.5*pow(max(0.,dot(d,normalize(vec3(uSun.x,.35,-1.)))),6.));
 if(d.y<-.0005){float t=-o.y/d.y;vec3 p=o+d*t;if(p.z>-34.){float w=abs(p.x+sin(p.z*.3)*.8),n=fb(p.xz*2.),e=smoothstep(1.0,1.55,w+(n-.5)*.9);vec3 dr=mix(S3(150.,122.,90.),S3(196.,170.,130.),fb(p.xz*3.5))*(.9+.2*vn(p.xz*26.));vec3 gr=mix(S3(66.,112.,56.),S3(150.,182.,84.),fb(p.xz*vec2(5.,2.)+3.))*(.78+.44*vn(p.xz*vec2(34.,9.)));vec3 g=mix(dr,gr,e);float dp=smoothstep(.46,.62,fb(p.xz*1.1+uSun.xz*2.)*.75+.25*vn(p.xz*4.));dp=mix(dp,1.,.35*exp(-dot(p.xz,p.xz)*.35));g*=S3(150.,178.,150.)*.70+dp*vec3(1.15,1.06,.76);float hz=1.-exp(-t*.030);vec3 q=mix(g,far(d),hz);c=mix(q,c,smoothstep(-28.,-34.,p.z));}}
 // 幹と葉の重なり。奥から手前へ。地面より下は描かない
 for(int i=7;i>=0;i--){float z=-4.-float(i)*float(i)*.55-float(i)*2.2,t=(z-o.z)/d.z;if(d.z>=0.)break;vec3 p=o+d*t;if(p.y<0.)continue;float k=float(i),hz=clamp(.10+k*.115,0.,.88);vec3 H=far(d);
  float n=fb(p.xy*.55+k*7.3),lf=smoothstep(.0,1.6,p.y-3.1+k*.10+(n-.5)*3.4-abs(p.x+sin(z*.3)*.8)*.12);float det=fb(p.xy*4.5+k*3.);lf*=smoothstep(.30,.46,det+.18*smoothstep(3.5,6.5,p.y));vec3 g=mix(S3(44.,92.,52.),S3(176.,206.,98.),smoothstep(.35,.75,fb(p.xy*2.6+k+uSun.xy*.5)));
  float cw=2.5+h1(k)*.8,id=floor(p.x/cw),jx=(id+.25+.5*h1(id*3.3+k*17.))*cw;jx+=sin(p.y*.5+id)*.06;float pw=.13+.10*h1(id+k*5.)+.16*exp(-max(p.y,0.)*2.2);float x=(p.x-jx)/pw;float clr=smoothstep(1.35,1.8,abs(jx+sin(z*.3)*.8));
  if(abs(x)<1.&&p.y>-.05&&clr>.5){float l=.5+.5*clamp(x*sign(uSun.x)*.9+.1,-1.,1.);vec3 b=mix(S3(70.,58.,48.),S3(158.,136.,104.),l)*(.75+.5*fb(vec2(x*3.,p.y*1.1+id*5.)));b=mix(b,S3(104.,128.,66.),smoothstep(.5,.8,fb(p.xy*3.+id))*.5);c=mix(mix(b,H,hz),c,smoothstep(.88,1.,abs(x)));}
  float bu=smoothstep(.0,.25,.50+.35*h1(id+k)-p.y+.5*(fb(vec2(p.x*2.2,p.y*3.)+k*3.)-.5)*1.6)*smoothstep(1.5,2.3,abs(p.x+sin(z*.3)*.8));c=mix(c,mix(g*.82,H,hz),bu);c=mix(c,mix(g,H,hz*.92),lf*.96);}
 {vec2 a=d.xy/max(-d.z,.2)-vec2(uSun.x*1.1,1.5);float an=atan(a.x,-a.y),r=length(a);float ry=smoothstep(.45,.85,vn(vec2(an*9.,1.))*.6+vn(vec2(an*23.,4.))*.4)*smoothstep(2.6,.5,r)*step(d.z,0.);c+=ry*S3(255.,246.,196.)*.16;}
 return c;}
#elif SC==7
// 人形の撮影台: 木の机(奥の端 1.85m)と、2.9m 奥の紙、小さな電球。まわりの光は、天井の大きな面と、手前と右の白い板、左奥の細い面
float ss(float a,float b,float x){return smoothstep(a,b,x);}
vec3 studio(vec3 d){float back=1.-ss(-.7,.3,d.z),t=ss(-.1,.9,d.y);vec3 c=mix(vec3(.50,.49,.50),vec3(.62,.68,.76),back)*(1.-.25*t);if(d.y<0.)c=mix(c,vec3(.66,.60,.53),1.-ss(-.12,0.,d.y));
 if(d.y>.2){float u=d.x/d.y,v=d.z/d.y;c+=vec3(3.1,3.15,3.25)*(1.-ss(.62,.70,abs(u)))*(1.-ss(.50,.58,abs(v-.18)));}
 if(d.z>.3){float u=d.x/d.z,v=d.y/d.z;c+=vec3(.85,.83,.80)*(1.-ss(.7,.9,abs(u)))*ss(-.1,.05,v)*(1.-ss(.75,.9,v));}
 if(d.x>.2){float u=d.z/d.x,v=d.y/d.x;c+=vec3(1.15,1.12,1.06)*(1.-ss(.5,.62,abs(u-.25)))*ss(-.35,-.25,v)*(1.-ss(.85,.97,v));}
 {float a=degrees(atan(d.x,-d.z));c+=vec3(4.2,4.1,3.9)*(1.-ss(7.,9.,abs(a+48.)))*ss(-.1,0.,d.y)*(1.-ss(.62,.7,d.y));}return c*.55;}
vec3 wood(vec2 p){float b=floor(p.y/.34),e=abs(fract(p.y/.34)-.5)*.34;p.x+=h2(vec2(b,3.))*5.;vec2 q=vec2(p.x*1.1,p.y*13.+b*7.);q.y+=(vn(vec2(p.x*.9,b*3.+p.y*3.))-.5)*5.;float g=vn(q)*.55+vn(vec2(p.x*5.,p.y*150.))*.3+vn(vec2(p.x*16.,p.y*420.))*.15;return mix(vec3(.50,.36,.235),vec3(.70,.555,.40),smoothstep(.15,.85,g))*(.93+.12*h2(vec2(b,9.)))*(1.-.42*smoothstep(.1670,.1698,e));}
vec3 scene(vec3 o,vec3 d){if(dot(o.xz,o.xz)<1e-4)return studio(d);if(d.y<0.){vec3 p=o-d*(o.y/d.y);if(p.z>-1.85)return wood(p.xz)*mix(1.12,.92,smoothstep(0.,-1.8,p.z))*(1.-.10*dot(p.x,p.x)*.3);}
 vec2 p=(o+d*((-2.9-o.z)/min(d.z,-1e-3))).xy;float y=smoothstep(-.3,2.6,p.y);vec3 c=mix(vec3(.62,.63,.645),vec3(.33,.43,.54),y);float l=length((p-vec2(-.25,.95))*vec2(.75,1.));return c*(.80+.42*exp(-l*l*.55));}
#else
vec3 scene(vec3 o,vec3 d){vec3 b=uCol;float y=d.y;vec3 w=b*mix(.86,1.10,smoothstep(-.1,.55,y));if(y<0.){float t=-o.y/y;vec3 p=o+d*t;float k=exp(-dot(p.xz,p.xz)*.05);w=mix(w,b*mix(.84,1.06,k),smoothstep(0.,-.12,y));}return w*mix(vec3(1.),uKeyC,.25)*(1.+.10*dot(d,uSun));}
#endif
vec3 view(vec3 o,vec3 d){float c=cos(uRot),s=sin(uRot);o.xz=mat2(c,s,-s,c)*o.xz;d.xz=mat2(c,s,-s,c)*d.xz;return max(scene(o,normalize(d)),0.);}
`;
