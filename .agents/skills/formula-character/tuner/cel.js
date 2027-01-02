// セル塗りの時に出す布目と、ほかの塗りも使う模様の道具(乱数、なめらかな雑音、升目)。
// このファイルは、ここで書いた物が正本。ページから書き出す時も上書きしない(tools/export.mjs の KEEP)。
// 模様の座標は、静止姿勢の布の上の実寸[m](vUVm)と、部品の中の 0〜1(vUVn)。動かしても布の上を滑らない。

/** 素材 → 布目。kind: 1=金具 2=シャツとリボン 3=織物(上着、スカート) 4=編み物 5=革靴
 *  bump=凹凸の効き tone=明暗の効き sheen=ふちの光 lit=明るい側の持ち上げ */
export const PROC={
 blazer:{kind:3,coords:1,bump:.5,tone:1,sheen:.4,lit:1.10},
 skirt :{kind:3,coords:1,bump:.5,tone:1,sheen:.4,lit:1.10},
 sock  :{kind:4,coords:1,bump:1,tone:1,sheen:.3,lit:1.08},
 shoe  :{kind:5,bump:1,tone:1,sheen:.6,lit:1.05},
 sole  :{kind:5,sole:1,bump:1,tone:1,sheen:.1,lit:1.05},
 button:{kind:1,bump:0,tone:1,sheen:.55,lit:1.12},
 metal :{kind:1,bump:0,tone:1,sheen:.8,lit:1.12},
 bow   :{kind:2,coords:1,satin:1,bump:0,tone:1,sheen:.6,lit:1.06},
 shirt :{kind:2,coords:1,plain:1,bump:0,tone:1,sheen:.3,lit:1},
};
/** 布目の入/切(1=入) */
export const OPT={uMat:{value:1}};

export const PROC_VS_PARS=`
#if defined(PROC)||defined(REAL)
varying vec3 vRest;varying vec3 vRestN;
#ifdef RESTA
attribute vec3 _rest;
#endif
#ifdef CLOTH
attribute vec2 uv1;attribute vec2 uv2;attribute float _cloth;varying vec2 vUVn;varying vec2 vUVm;varying float vParam;
#endif
#endif
`;
export const PROC_VS=`
#if defined(PROC)||defined(REAL)
 vRest=position;vRestN=normal;
 #ifdef RESTA
 vRest=_rest;
 #endif
 #ifdef CLOTH
 vUVn=uv1;vUVm=uv2;vParam=_cloth;
 #endif
#endif
`;
export const PROC_FS_PARS=`
#if defined(PROC)||defined(REAL)
uniform float uSeamLine,uMat,uBump,uTone,uSheen,uLit;
varying vec3 vRest;varying vec3 vRestN;
#ifdef CLOTH
varying vec2 vUVn;varying vec2 vUVm;varying float vParam;
#endif
// ---- 乱数: 座標を 1/256 に丸めて整数で混ぜる。丸めるので、補間の誤差で点々が出ない ----
uint mixBits(vec2 p){ivec2 q=ivec2(floor(p*256.+.5));uint n=uint(q.x)*0x9E3779B1u+(uint(q.y)^0x5F356495u)*0x85EBCA77u;n^=n>>15;n*=0x2C1B3C6Du;n^=n>>13;n*=0x297A2D39u;return n^(n>>16);}
float hash21(vec2 p){return float(mixBits(p)>>8)/16777216.;}
vec2 hash22(vec2 p){uint n=mixBits(p);return vec2(float(n>>16),float(n&0xFFFFu))/65536.;}
// なめらかな雑音(0〜1)
float vnoise(vec2 p){vec2 c=floor(p),t=smoothstep(0.,1.,p-c);vec4 k=vec4(hash21(c),hash21(c+vec2(1.,0.)),hash21(c+vec2(0.,1.)),hash21(c+1.));vec2 m=mix(k.xz,k.yw,t.x);return mix(m.x,m.y,t.y);}
// 1画素で座標が進む量
float fwv(vec2 p){return sqrt(max(dot(dFdx(p),dFdx(p)),dot(dFdy(p),dFdy(p))));}
// 1画素より細かくなる模様は、平均の値へなだらかに置き換える(遠目のちらつき止め)。w=1画素で進む升の数
float fineK(float w){return 1.-smoothstep(.28,.75,w);}
float vnoiseL(vec2 p){return mix(.5,vnoise(p),fineK(fwv(p)));}
// 大きさの違う雑音を4つ重ねる(平均 0.47)
float fbm4(vec2 p){float s=0.,a=.5,w=fwv(p);const mat2 R=mat2(1.6187,1.2197,-1.2197,1.6187);
 for(int i=0;i<4;i++){s+=a*mix(.5,vnoise(p),fineK(w));p=R*p+vec2(5.3,11.9);w*=2.027;a*=.5;}return s;}
// 不ぞろいな升目 → (一番近い点までの距離, 隣との境目までの近さ, 升ごとの乱数)
vec3 cellsAt(vec2 p){vec2 c=floor(p),f=p-c;vec3 o=vec3(9.,9.,0.);
 for(int k=0;k<9;k++){vec2 g=vec2(float(k%3-1),float(k/3-1)),at=g+.12+.76*hash22(c+g)-f;float r=length(at);
  if(r<o.x)o=vec3(r,o.x,hash21(c+g+.5));else o.y=min(o.y,r);}
 return vec3(o.x,o.y-o.x,o.z);}
vec3 toS(vec3 c){c=max(c,vec3(0.));return mix(c*12.92,1.055*pow(c,vec3(.4166667))-.055,step(.0031308,c));}
vec3 toL(vec3 c){c=clamp(c,0.,1.);return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
#endif
`;
// 入力: N,V,L=世界の向き, sh=落ち影(1=光), mid/shd=明るい側と影の2色(表示値), s0=明暗の境目
// 出力: 表示値の色。境目の位置と形は s0 のまま動かさず、布目は両側の色の中の小さな濃淡だけで見せる
export const PROC_FS=`
#ifdef PROC
#if PROC==3
// 綾織り: 斜めの畝。一本の畝は丸く、糸の継ぎ目で少し切れる。起毛した布では weak を小さくする
float twillAt(vec2 q,float weak){float t=(q.x+1.12*q.y)/.0026,r=1.-abs(2.*fract(t)-1.);float cut=.5+.5*cos(6.2832*(q.x-q.y)/.0019);return (smoothstep(0.,1.,r)-.5)*(.82+.18*cut)*weak;}
#elif PROC==4
// 編み物: 4.6mm ごとの縦の畝と、畝の上で山形に並ぶ 2.3mm の目。q は布の上の実寸[m]。返すのは平均0の高さ
float knitAt(vec2 q){float a=q.x/.0046,b=q.y/.0023;vec2 w=vec2(fwidth(a),fwidth(b));float f=fract(a)-.5,ridge=(2./3.-4.*f*f)*fineK(w.x);
 float v=abs(fract(b+abs(f)*1.4)-.5)*4.-1.;return ridge-.45*v*(1.-2.*abs(f))*fineK(w.x)*fineK(w.y);}
#endif
vec3 procColor(vec3 N,vec3 V,vec3 L,float d,float sh,vec3 mid,vec3 shd,float s0){
 vec3 col=mix(shd,mid,s0),lit=min(mid*uLit+.01,vec3(1.)),H=normalize(L+V);float nv=clamp(dot(N,V),0.,1.),nh=clamp(dot(N,H),0.,1.);
 float glow=.4+.6*s0;                                          // 影の中では、ふちの光も弱める
 #if PROC==3
 if(vParam>1.5)return col;                                       // 袖ボタンなど、布でない所
 {bool pleat=vParam>.75;vec2 q=vUVm;float k=fineK(fwv(q)/.0026*1.5),w=pleat?.45:1.;
  float a=twillAt(q,w),gx=twillAt(q+dFdx(q),w)-a,gy=twillAt(q+dFdy(q),w)-a;    // 隣の点の高さとの差 = 畝の傾き
  vec3 dx=dFdx(-vV),dy=dFdy(-vV);float up=clamp((gx*dot(dx,L)+gy*dot(dy,L))/max(dot(dx,dx)+dot(dy,dy),1e-12)*-.0011,-.5,.5)*k*uBump; // 光の方へ傾いた側を少し明るく
  float cloud=vnoise(q*38.)*.6+vnoise(q*91.+5.)*.4-.5,nap=(vnoiseL(q*vec2(210.,610.))-.5)*(pleat?1.:.35);
  col=mix(col,lit,.17*s0);col*=1.+((a*k*.04+up*.05)+cloud*.03+nap*.03)*uTone;
  float seam=0.;if(vParam<.10){float u=abs(vUVn.x),e=min(abs(u-.25),abs(u-.5))*.72;        // 身ごろの脇と背中の縫い目
   seam=(1.-smoothstep(.0006,.0021,e))*smoothstep(.16,.30,abs(fract(q.y/.0075)-.5));
   seam=max(seam,(1.-smoothstep(.0018,.0075,abs(vUVn.y-.03)))*smoothstep(.16,.30,abs(fract(q.x/.0075)-.5))*.8);}
  else if(pleat)seam=(1.-smoothstep(.0016,.0068,abs(vUVn.y-.97)))*.45;
  seam*=fineK(fwv(q)/.0026);col*=1.-seam*.085*uSeamLine;
  col+=mix(lit,vec3(1.),.35)*(.21*pow(1.-nv,3.)+.05*pow(nh,11.)*s0)*uSheen*glow;}
 #elif PROC==4
 {vec2 q=vUVm;float h=knitAt(q),melange=vnoiseL(q*vec2(900.,260.))+vnoiseL(q*vec2(340.,120.)+7.)-1.;  // 2色の糸をよった、まだらな色
  float hairy=pow(1.-nv,2.6);col=mix(col,lit,.2*s0);col*=1.+(h*.07*uBump+melange*.11)*uTone;
  col=mix(col,min(lit*1.25+.06,vec3(1.)),hairy*(.5+.2*melange)*uSheen*glow);}   // 毛羽が光を通す、明るいふち
 #elif PROC==5
 {float stain=vnoise(vRest.xz*31.+vRest.y*17.)-.5;            // なめした革の、ゆるい色むら
  #ifdef SOLE
  float layer=abs(fract(vRest.y/.004)-.5)*2.;col*=1.+(stain*.05+(layer-.5)*.05*fineK(fwidth(vRest.y)/.004))*uTone;        // 重ねた底の、横の層
  #else
  col*=1.+stain*.09*uTone;col=mix(col,shd,.22*(1.-smoothstep(.018,.034,vRest.y))*s0);        // 底に近い所は暗く沈む
  float fan=dot(N,normalize(H+vec3(0.,.35,0.))),aa=fwidth(fan)+.003;                         // 上寄りの、縁のはっきりした照り
  col=mix(col,min(lit*1.25+.10,vec3(1.)),smoothstep(.965-aa,.965+aa,fan)*s0*.75*uSheen);col=mix(col,lit,pow(1.-nv,3.)*.30);
  #endif
 }
 #elif PROC==1
 {float spot=smoothstep(.90,.985,nh),rim=pow(1.-nv,3.);col=mix(col,lit,.30*spot);col+=(lit*.7+.45)*spot*uSheen*.80*s0+(lit*.8+.25)*rim*.45*uSheen;}
 #elif PROC==2
 {float edge=.22*pow(1.-nv,3.6),tn=0.;
  #ifdef CLOTH
  vec2 q=vUVm;
  #ifdef PLAIN
  {float t=.0016,k=fineK(fwv(q/t)*.9);vec2 w=q/t+.18*(vec2(vnoise(q/(t*9.)+3.),vnoise(q/(t*9.)+47.))*2.-1.),c=floor(w),f=w-c;bool up=mod(c.x+c.y,2.)<1.;vec2 b=sin(PI*f);if(!up)b=b.yx; // 平織り: 1目ごとに、たて糸とよこ糸が入れ替わる
   float h=pow(b.x,.6)*(.45+.55*b.y),each=hash21(up?vec2(c.x,7.):vec2(3.,c.y))-.5;tn=.13*((h-.62)*1.3+.35*each)*k;}
  #else
  {float t=.0007;vec2 a=vec2(q.x/t,q.y/(26.*t));float s=(vnoise(a)*2.-1.)*fineK(fwv(a)),c=vnoise(q/vec2(.016,.096))*2.-1.;tn=.08*(.55*s+.6*c); // サテン: 長く浮いた糸の筋
   float g=clamp(dot(normalize(N+vec3(0.,s*.05,0.)),H),0.,1.);edge+=(pow(g,26.)*.30+pow(g,7.)*.10)*(.8+.5*c)*s0;}
  #endif
  tn*=uTone;col=tn<0.?pow(max(col,vec3(1e-4)),vec3(1.-1.5*tn))*(1.+.6*tn):col+(1.-col)*tn*.45+col*tn*.25;
  #endif
  col+=mix(lit,vec3(1.),.35)*edge*uSheen*glow;}
 #endif
 return col;
}
#endif
`;
