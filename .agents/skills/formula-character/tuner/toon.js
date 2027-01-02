// 塗りの残り2つ。CEL=アニメのセル塗り(cel.js の結果か、地の2色)へ鮮やかさと光を足す。INK=漫画調: ペン線、網点、斜線、ベタ、紙の白。
// 網点と斜線は画面の上の模様なので、画素の密度(uDot は CSS の 1px を単位)に合わせる。
export const STYLE_PARS=`
#ifdef REAL
uniform float uStyle,uSat,uPop,uDot,uHatch,uInk,uColorInk,uPx,uBlack,uTex;uniform vec3 uShadeC;
vec3 satur(vec3 c,float k){float l=dot(c,vec3(.299,.587,.114));return clamp(mix(vec3(l),c,k),0.,1.);}
float scr(vec2 p,float cell,float a){ // 45度の網点。a=濃さ 0〜1
 vec2 q=mat2(.7071,-.7071,.7071,.7071)*p/cell;vec2 f=fract(q)-.5;float r=length(f),R=a<.5?sqrt(a/PI)*1.02:0.;float e=.75/cell;
 if(a<.5)return 1.-smoothstep(R-e,R+e,r);vec2 g=abs(f)-.5;float r2=length(g),R2=sqrt(max(1.-a,0.)/PI)*1.02;return smoothstep(R2-e,R2+e,r2);}
float hatch(vec2 p,float cell,float ang,float a){ // 手で引いたような斜線。a=太さ
 float c=cos(ang),s=sin(ang);vec2 q=vec2(c*p.x+s*p.y,-s*p.x+c*p.y)/cell;float wob=(vnoise(vec2(q.x*.10,floor(q.y)*3.1))-.5)*.35,id=hash21(vec2(floor(q.y),7.));
 float d=abs(fract(q.y+wob)-.5);float br=smoothstep(.12,.30,vnoise(vec2(q.x*.07+id*19.,floor(q.y)*1.7)));float w=a*.5*br;return 1.-smoothstep(w-.75/cell,w+.75/cell,d);}
// 表示値の色を返す。d=明暗(0〜1)、sh=落ち影、s=v5 のくっきりした影
vec3 inkColor(vec3 N,vec3 V,vec3 L,vec3 mid,vec3 shdC,float d,float sh,float tone,float glint,float face){
 vec2 fc=gl_FragCoord.xy/uPx;float lum=dot(mid,vec3(.299,.587,.114));float nv=max(dot(N,V),0.);
 float hw=.006+uH1.z*.22,lit=min(smoothstep(.49-hw,.49+hw,d),sh),Sx=sat01((1.-lit)*uH1.x),way=uH3.x,dw=uDot*uH3.y,an=uH3.z;float deep=(1.-smoothstep(.30,.315,min(d,mix(.33,1.,sh))))*min(uH1.x,1.);
 // 地の濃さ: 明るい色は紙の白、中くらいは網点、暗い色はベタ
 float base=sat01((.80-lum)*1.25);base=base*base*(3.-2.*base);float black=smoothstep(uBlack+.02,uBlack-.02,lum-.04*(1.-lit)+tone*.10);
 float a=clamp(base*.62+(way<.5?Sx*.26:way>2.5?Sx*.42:0.)+tone*.55,0.,.92);
 float ink=a>.05?scr(fc,dw,a):0.;
 float hk=way<.5?1.:way>1.5&&way<2.5?1.35:0.;float h=Sx*hatch(fc,dw*1.35,an,.55*uHatch*hk)+deep*hatch(fc,dw*1.35,an+1.57,.5*uHatch*hk);if(way>.5&&way<1.5)h=Sx;
 ink=max(ink,clamp(h,0.,1.)*step(.02,max(uHatch,way)));ink=max(ink,black*mix(1.,.0,glint));
 float edge=1.-smoothstep(.10,.24,nv);ink=max(ink,edge*Sx*.9);ink*=1.-glint*.95;ink=max(clamp(ink*uInk,0.,1.),face*.95);
 vec3 paper=vec3(1.),inkc=vec3(.085,.075,.085);
 vec3 mono=mix(paper,inkc,ink);
 vec3 flatc=mix(vec3(1.),satur(mid,1.18),.92);vec3 dk=satur(shdC,1.2)*.52;float a2=clamp((way<.5||way>2.5?Sx*.42:0.)+tone*.5,0.,.9);float ic=max(a2>.04?scr(fc,dw,a2):0.,max(clamp(h,0.,1.)*step(.02,max(uHatch,way)),edge*Sx*.8));ic=max(ic,black*.55);ic=max(clamp(ic*uInk,0.,1.)*(1.-glint),face*.8);
 vec3 colr=mix(mix(flatc,vec3(1.),glint*.85),mix(dk,inkc,black*.7),ic);
 return mix(mono,colr,uColorInk);}
#endif
`.replaceAll('sat01(','sat(');
