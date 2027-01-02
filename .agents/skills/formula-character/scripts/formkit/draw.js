// A small WebGL2 program that shows a built character: shadow, cel / manga / soft paint, face from distance fields, outline as a pass of
// its own. No library. `extra` lets another program bring its own surfaces (see surfaceGLSL).
import { LINE, SIZE, EYE_BOX, MOUTH_BOX, REACH, LID } from './face2d.js';

const F = v => { const s = String(+(+v).toFixed(6)); return /[.e]/.test(s) ? s : s + '.'; };
/** The drawn face in GLSL: faceInk(p) gives colour (as displayed) and cover at p, in units of the face picture (x from the middle, y down). */
export const FACE_GLSL = `
uniform sampler2D uAtlas;uniform vec4 uE0[2],uE1[2],uE2[2],uE3[2],uE4[2];uniform vec4 uFix[2];uniform vec4 uM0,uM1,uN0,uIrisShift;uniform vec3 uC[19];uniform float uShut,uBlush,uArt;uniform vec2 uBlushAt;
float cov(float d,float w){return 1.-smoothstep(-w,w,d);}
vec4 tile(vec2 p,vec3 box,vec2 t){vec2 q=clamp((p-box.xy)/box.z,.004,.996);return texture(uAtlas,(q+t)*.5);}
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float t=clamp(dot(p-a,d)/max(dot(d,d),1e-5),0.,1.);return length(p-a-d*t);}
vec3 irisC(float t){ // dark above, light below
 const float K[8]=float[8](0.,.236,.361,.486,.611,.73,.82,1.);vec3 c=uC[0];for(int i=1;i<8;i++)c=mix(c,uC[i],clamp((t-K[i-1])/(K[i]-K[i-1]),0.,1.));return c;}
void over(inout vec4 o,vec3 c,float a){a=clamp(a,0.,1.);o=vec4(mix(o.rgb,c,a/max(a+o.a*(1.-a),1e-4)),a+o.a*(1.-a));}
// The iris in layers: ground from dark to light, shade of the lid, ring, streaks, a bright bowl below, pupil with a lit edge, lights.
vec3 irisArt(vec2 v,float s,vec4 c,vec4 h,vec4 e,float wr,float lid){
 float r=length(v),an=atan(v.x,v.y);vec3 deep=mix(uC[9],vec3(.10,.06,.13),.42),dark=uC[1],mid=uC[3],lit=uC[5],pale=uC[7];
 vec3 g=mix(mid,lit,smoothstep(-.15,.75,v.y));g=mix(g,mix(dark,mid,.25),smoothstep(.10,-.62,v.y+.10*v.x*v.x));
 float st=.5+.5*sin(an*17.+1.3*sin(an*5.));st=smoothstep(.35,.95,st)*smoothstep(.34,.62,r)*smoothstep(.97,.74,r);g=mix(g,mix(lit,pale,.45),st*c.w*.55*smoothstep(-.35,.5,v.y));g=mix(g,dark,st*c.w*.25*smoothstep(.0,-.5,v.y));
 float bowl=length((v-vec2(0.,.60))/vec2(.66,.36));g=mix(g,pale,.80*smoothstep(1.05,.15,bowl));
 float cres=smoothstep(.70,.80,r)*smoothstep(.95,.88,r)*smoothstep(.30,.85,v.y);g=mix(g,mix(pale,vec3(1.),.35),cres*.55);
 vec2 pv=v-vec2(0.,-.02);float pu=length(pv/vec2(c.x,c.x*c.y));g=mix(g,mix(lit,mid,.35),.55*smoothstep(1.55,1.10,pu)*smoothstep(-.5,.2,v.y));g=mix(g,deep,smoothstep(1.05+wr/c.x,1.02-wr/c.x,pu));g=mix(g,mix(deep,mid,.55),.55*smoothstep(.62,.0,length((pv-vec2(0.,c.x*c.y*.55))/vec2(c.x*.72,c.x*.55)))); 
 float rim=smoothstep(.985,.86-.05*v.y,r);g=mix(mix(deep,dark,.35+.25*smoothstep(.2,1.,v.y)),g,mix(1.,rim,mix(1.,.80,smoothstep(.2,1.,v.y))));
 g=mix(g,mix(deep,dark,.3),.62*smoothstep(.55,.06,lid));
 vec2 m=vec2(v.x*s,v.y);for(int j=0;j<4;j++){if(float(j)>e.w)break;vec2 at=j==0?h.xy:j==1?vec2(.56,.50):j==2?vec2(-.60,.44):vec2(h.x+.36,h.y+.12);vec2 rr=j==0?vec2(h.z,h.z*1.12):j==1?vec2(h.w*1.25,h.w*.85):j==2?vec2(h.w*1.0,h.w*.62):vec2(h.w*.55);float a=(length((m-at)/rr)-1.)*rr.x;g=mix(g,vec3(1.),smoothstep(wr,-wr,a)*(j==0?1.:j==3?.85:.92));}
 return g;}
void eyeInk(inout vec4 o,vec2 p,int i,float w){
 float s=i==0?1.:-1.;vec4 a=uE0[i],b=uE1[i],c=uE2[i],h=uE3[i],e=uE4[i],f=uFix[i];if(f.w<.004)return; // a: gap, middle y, half width, depth of the shade
 vec2 q=vec2(p.x*s,p.y);q.x=(q.x-a.x-f.y*s)/f.x+a.x;float wi=w/min(f.x,1.);if(abs(q.x-a.x-40.)>318.||q.y<-398.||q.y>238.)return;
 vec3 box=vec3(a.x+${F(EYE_BOX[0])},${F(EYE_BOX[1])},${F(EYE_BOX[2])});vec2 tl=vec2(i==0?0.:1.,0.);
 float shut=uShut,cl=e.x+e.y*.6*(1.-pow(abs(q.x-a.x)/a.z,2.));vec2 k=q;if(shut>.001)k.y=q.y<-190.?q.y:cl+(q.y-cl)/max(1.-shut,.06); // a blink squeezes the eye towards the line where the lids meet
 vec4 d=(tile(k,box,tl)-.5)*${F(REACH * 2)};d.b=(tile(q,box,tl).b-.5)*${F(REACH * 2)};float op=shut>.9?0.:cov(d.r,wi);
 if(op>0.){float lid=(i==0?tile(k,box,vec2(1.)).r:tile(k,box,vec2(1.)).g)*2.-1.;vec3 w0=mix(vec3(1.,.98,.972),vec3(.773,.706,.741),clamp(1.-lid*${F(LID)}/a.w,0.,1.));
  vec2 v=(k-vec2(b.x+uIrisShift.x*s/f.x,b.y+uIrisShift.y))/b.zw;v.x*=mix(1.,f.x,.65);float r=length(v),wr=wi/b.z;float in_=cov((r-1.)*b.z,wi);
  if(in_>0.&&uArt>.5){w0=mix(w0,irisArt(v,s,c,h,e,wr,clamp(lid*${F(LID)}/b.w,0.,1.)),in_);w0=mix(w0,w0*vec3(.80,.74,.82),smoothstep(.30,.0,lid*${F(LID)}/a.w));}
  else if(in_>0.){vec3 g=irisC(v.y*.5+.5);float gl=length(v-vec2(0.,.93))/.72;g=mix(g,uC[8],gl<.3?mix(1.,.55,gl/.3):.55*clamp(1.-(gl-.3)/.7,0.,1.));
   if(c.w>.01){float an=atan(v.y,v.x);float fr=abs(fract(an*3.5014+.1)-.5)*2.;g=mix(g,uC[11],.5*c.w*smoothstep(.35,.1,1.-fr)*smoothstep(c.x*.9,c.x*1.1,r)*smoothstep(.88,.70,r));}
   float pu=length(v/vec2(c.x,c.x*c.y));g=mix(g,uC[9],1.-smoothstep(min(c.z,.97),1.,pu));g=mix(g,uC[8],gl<.45?mix(.9,.55,gl/.45):.55*clamp(1.-(gl-.45)/.55,0.,1.));
   g=mix(g,uC[10],smoothstep(.924-wr,.924+wr,r));
   vec2 m=vec2(v.x*s,v.y)*vec2(1.,b.w/b.z);if(e.w>.5){for(int j=0;j<3;j++){if(float(j)>=e.w)break;vec2 at=j==0?h.xy:j==1?-h.xy*vec2(1.11,1.2):h.xy*vec2(.9,-.95);at.y*=b.w/b.z;float rr=j==0?h.z:j==1?h.w:h.w*.5;vec2 z=(m-at)/rr;float dd;float form=j==0?e.z:(e.z==1.||e.z==4.)&&j==1?e.z:0.;
     if(form<.5)dd=length(z)-1.;else if(form<1.5){vec2 zz=abs(z)-.72;dd=length(max(zz,0.))+min(max(zz.x,zz.y),0.)-.22;}else if(form<2.5){float an=atan(z.y,z.x)+1.5708,sp=cos(an*4.)*.5+.5;dd=length(z)-mix(.42,1.28,pow(sp,1.6));}else if(form<3.5){float t=clamp((z.y+1.25)/1.6,0.,1.);dd=max(length(z-vec2(0.,.35))-.85,-9.);dd=min(dd,z.y<.35?abs(z.x)-.85*t:9.);}else{mat2 R=mat2(.877,-.479,.479,.877);vec2 zz=R*z;dd=length(zz/vec2(.72,1.25))-1.;}
     g=mix(g,vec3(1.),cov(dd*rr*b.z,wi)*(j==0?1.:j==1?.9:.85));}}
   w0=mix(w0,g,in_);}
  over(o,w0,op*f.w);}
 float open_=1.-smoothstep(.75,.95,shut);over(o,uC[14],cov(d.a,wi)*f.w*open_);over(o,uC[12],cov(d.g,wi)*f.w*open_);over(o,uC[13],cov(d.b,wi)*f.w);
 if(shut>.75){vec2 x=vec2((q.x-a.x)/a.z,q.y);float y=e.x+e.y*(1.-x.x*x.x)-uE0[i].y*.0-x.x*6.,t=clamp(x.x*.5+.5,0.,1.),th=.5*(5.+h.z*0.+c.z*0.+uFix[i].z*.55*sin(3.1416*min(.96,t*.9+.08)));float dd=(abs(q.y-y)-th)*.9;if(x.x>1.05||x.x<-.97)dd=9.;over(o,uC[12],cov(dd,wi)*f.w*smoothstep(.75,.95,shut));}
}
// Brows and lashes alone: drawn once more over hair that hangs in front of them.
vec4 browInk(vec2 p,float w){vec4 o=vec4(0.);for(int i=0;i<2;i++){float s=i==0?1.:-1.;vec4 a=uE0[i],e=uE4[i],f=uFix[i];vec2 q=vec2(p.x*s,p.y);q.x=(q.x-a.x-f.y*s)/f.x+a.x;if(f.w<.004||abs(q.x-a.x-40.)>318.||q.y<-398.||q.y>238.)continue;
 vec3 box=vec3(a.x+${F(EYE_BOX[0])},${F(EYE_BOX[1])},${F(EYE_BOX[2])});vec4 d=(tile(q,box,vec2(i==0?0.:1.,0.))-.5)*${F(REACH * 2)};over(o,uC[12],cov(d.g,w)*f.w*.55*(1.-smoothstep(.3,.6,uShut)));over(o,uC[13],cov(d.b,w)*f.w);}return o;}
vec4 faceInk(vec2 p,float w){vec4 o=vec4(0.);
 if(uBlush>0.)for(int i=0;i<2;i++){float s=i==0?1.:-1.;vec2 q=(p-vec2(s*uBlushAt.x+uFix[i].y*.6,uBlushAt.y))/vec2(180.,112.);float r=length(q);over(o,vec3(.94,.50,.47),uBlush*(r<.5?mix(1.,.55,r*2.):.55*max(0.,2.-2.*r)));}
 {float a=uN0.z;if(uArt>.5){vec2 q=p-vec2(uN0.w,uN0.x);float l=uM1.w;over(o,uC[18]*vec3(1.1,.9,.9),.30*(1.-smoothstep(0.,34.,length(q*vec2(1.,1.15)+vec2(0.,12.))))*(1.-smoothstep(20.,50.,l)));if(a>.01){float dn=seg(q,vec2(uN0.y*.25,-6.-l),vec2(uN0.y*.55,-1.));dn=min(dn,seg(q,vec2(uN0.y*.55,-1.),vec2(-uN0.y*.10,7.)));over(o,uC[18]*.86,cov(dn-2.9,w)*a);over(o,vec3(1.),cov(length(q-vec2(-5.,-26.))-4.4,w)*.75*(1.-smoothstep(10.,40.,l)));}}
 else if(a>.01){vec2 q=p-vec2(uN0.w,uN0.x);float l=uM1.w,dn=seg(q,vec2(uN0.y*.2,-34.-l),vec2(uN0.y*.95,-10.));dn=min(dn,seg(q,vec2(uN0.y*.95,-10.),vec2(-uN0.y*.3,5.)));over(o,uC[18],cov(dn-4.2,w)*a);}}
 eyeInk(o,p,0,w);eyeInk(o,p,1,w);
 {vec2 q=p;q.x=(q.x-uM0.x-uM1.x)/uM0.w+uM0.x;q.y=uM0.y+(q.y-uM0.y)/uM1.y;vec3 box=vec3(${F(MOUTH_BOX[0])},${F(MOUTH_BOX[1])},${F(MOUTH_BOX[2])});float al=uM1.z;if(al>.004&&abs(q.x)<218.&&q.y>322.&&q.y<758.){vec4 d=(tile(q,box,vec2(0.,1.))-.5)*${F(REACH * 2)},x=(tile(q,box,vec2(1.,1.))-.5)*${F(REACH * 2)};float wm=w;
  over(o,uC[17],cov(x.a,wm)*al);float in_=cov(d.g,wm);bool tout=uM0.z<0.;if(!tout){over(o,uC[16],in_*al);over(o,mix(uC[16],vec3(.91,.545,.557),1.)*1.,cov(d.a,wm)*in_*al);over(o,vec3(1.,.992,.985),cov(d.b,wm)*in_*al);}
  else{over(o,vec3(.91,.545,.557),cov(d.a,wm)*al);over(o,uC[15],cov(abs(d.a)-2.5,wm)*al*.9);}
  if(in_<.01&&!tout)over(o,vec3(1.,.992,.985),cov(d.b,wm)*al*step(.5,1.-in_)*step(d.b,-1.));
  vec3 lt=uC[15]+vec3(.133,.153,.137);over(o,lt,cov(x.b,wm)*al);float t=abs(q.x-uM0.x)/max(abs(uIrisShift.z),1.);over(o,mix(uC[15],lt,uIrisShift.w*smoothstep(.50,.34,t)),cov(d.r,wm)*al);}}
 return o;}
`;
/** Fills the uniforms of the face. fix: { eyes: [{width, shift, alpha} left, right], mouth: {width, shift, flat, alpha}, nose: {alpha, shift, line}, iris: [x, y] } */
export function faceUniforms(b, fix = {}) {
  const e = b.eyes, E = fix.eyes || [{}, {}], M = fix.mouth || {}, N = fix.nose || {}, c = b.colors, v = (f) => new Float32Array(e.flatMap(f));
  return { uE0: v(q => [q.gap, q.mid[1], q.half, q.shade]), uE1: v(q => [q.ix, q.iy, q.rx, q.ry]), uE2: v(q => [q.ps, q.pq, q.pk, q.ray]), uE3: v(q => [q.hx, q.hy, q.hr, q.hr2]), uE4: v(q => [q.shut, q.sag, q.hs, q.hn]), uFix: new Float32Array(e.flatMap((q, i) => [E[i].width ?? 1, E[i].shift ?? 0, q.lt, E[i].alpha ?? 1])),
    uM0: [b.mouth.x, b.mouth.y, b.mouth.out ? -1 : 1, M.width ?? 1], uM1: [M.shift ?? 0, M.flat ?? 1, M.alpha ?? 1, N.line ?? 0], uN0: [b.nose.y, b.nose.w, c.noseA * (N.alpha ?? 1), (N.shift ?? 0) + b.nose.x], uIrisShift: [fix.iris?.[0] ?? 0, fix.iris?.[1] ?? 0, b.mouth.half, b.mouth.mk], uC: new Float32Array([...c.iris.map(i => i[1]), c.glow, c.pupil, c.rim, c.rays, c.lash, c.brow, c.fold, c.line, c.inn, c.shadow, c.nose].flat()), uBlush: c.blush, uBlushAt: b.blush, uArt: b.art || 0 };
}
export { LINE, SIZE };
