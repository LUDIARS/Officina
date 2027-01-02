// The paint "art": a drawn look for models that carry their detail in the shape. Two tones with a soft edge, shade that changes its hue, hair with fine
// strands and a broken band of light, thin coloured lines. Plain GLSL without textures; a program with shaders of its own can take artColor as it is.
/** artColor: c: colour of the surface as displayed; N, V, L: normal, to the eye, to the light; seen: 0 in a thrown shadow .. 1; kind: 0 cloth, 1 hair, 2 skin,
 *  3 leather, 4 metal; A, uv: aux and uv of the piece; rest: place at rest; mid: middle of the head (w: its height). look: soft, depth, gloss, strands. */
export const ART_GLSL = `
float aH(float x){return fract(sin(x*127.1+3.7)*43758.5453);}
float aN(float x){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(aH(i),aH(i+1.),f);}
vec3 aSat(vec3 c,float k){return mix(vec3(dot(c,vec3(.3,.59,.11))),c,k);}
// colour of the shade: darker, more saturated, turned towards violet; skin turns to rose, white to lavender
vec3 artShade(vec3 c,float d,int kind){float l=dot(c,vec3(.3,.59,.11)),m=max(c.r,max(c.g,c.b)),s=(m-min(c.r,min(c.g,c.b)))/max(m,.01);
 vec3 k=kind==2?mix(vec3(.975,.875,.875),vec3(.89,.70,.72),d):mix(mix(vec3(.80,.74,.84),vec3(.56,.48,.66),d),mix(vec3(.90,.88,.96),vec3(.74,.70,.86),d),smoothstep(.45,.0,s)*smoothstep(.45,.85,l));if(kind==1)k=mix(k,mix(vec3(.96,.80,.76),vec3(.84,.60,.56),d),smoothstep(.02,.35,c.r-c.b));return clamp(aSat(c*k,kind==2?1.02:1.14),0.,1.);}
// strands across a lock: x dark lines, y light ones, z a value per strand. u -1..1 across, t 0..1 along
vec3 artStrand(float u,float t,float id,float n){float a=u*n*.5+aH(id*9.1)*7.+.10*sin(t*5.+id*40.),w=max(fwidth(a),1e-4),i=floor(a),f=a-i-.5;float o=0.,li=0.;
 for(int k=-1;k<2;k++){float j=i+float(k),c=(aH(j+id*31.)-.5)*.62+float(k),s=aH(j*1.7+id*17.),e=aH(j*2.3+id*5.);float a0=-.1+.55*s,a1=a0+.35+.75*e,q=clamp((t-a0)/(a1-a0),0.,1.);float th=.085*sin(3.14159*q)*(.35+.65*aH(j*3.1+id));float v=smoothstep(th+w*.9,th-w*.2,abs(f-c));if(s>.30)o=max(o,v*step(.001,q)*step(q,.999)*min(1.,th/(w*.35)));else li=max(li,v*min(1.,th/(w*.35)));}
 return vec3(o,li,aH(i+id*31.))*vec3(smoothstep(.9,.30,w),smoothstep(.9,.30,w),1.);}
vec3 artColor(vec3 c,vec3 N,vec3 V,vec3 L,float seen,int kind,vec4 A,vec2 uv,vec3 rest,vec4 mid,vec4 look,vec3 tip,float gloss){
 float nl=dot(N,L),nv=max(dot(N,V),0.),soft=look.x,depth=look.y;vec3 o;
 if(kind==1){
  float id=A.z,t=clamp(uv.y,0.,1.),u=clamp(A.y,-1.,1.),n=clamp(3.+uv.x*85.+2.*aH(id*4.),2.,12.);vec3 st=artStrand(u,t,id,n);
  vec3 d=normalize(rest-mid.xyz);float y=(rest.y-mid.y)/mid.w; 
  c*=1.+.04*(aH(id*6.3)-.5)+.03*(st.z-.5);c=mix(c,c*1.06+vec3(.02),smoothstep(.55,1.,t)*.6);
  float x=.5+.5*(nl*.62+(nv-.45)*.62)+.02*(aH(id*2.2)-.5)+.02*(st.z-.5)-.03*smoothstep(.55,1.,abs(u));float lit=smoothstep(.40-soft,.40+soft*1.6,x)*mix(.45,1.,max(smoothstep(.1,.9,seen),smoothstep(.10,-.15,nl)));
  vec3 s1=artShade(c,.05+.4*depth,1),s2=artShade(c,.38+.5*depth,1);o=mix(mix(s2,s1,smoothstep(.05,.45,x)),c,lit);
  o=mix(o,artShade(c,.8,1),smoothstep(.25,.0,nv)*.35);
  o=mix(o,o*mix(vec3(.56,.50,.60),vec3(.66,.58,.64),lit),st.x*look.w*.30);o=mix(o,mix(o,min(c*1.35+.05,vec3(1.)),.6),st.y*look.w*.55*lit);
  if(A.w>.1&&A.w<.24)o=mix(o,artShade(c,.95,1)*.92,smoothstep(.50,1.,abs(u))*.75); // the grooves of a braid
  // band of light: a low arc over the forehead that climbs to the sides, broken into pointed teeth that follow the strands
  vec2 hp=vec2(length(rest.xz-mid.xz)/mid.w,y);float ang=atan(rest.x-mid.x,rest.z-mid.z),fx=abs(sin(ang))*.40,arc=mix(.335+1.05*fx*fx,.43,smoothstep(.3,-.4,cos(ang)))+.030*dot(V,vec3(0.,1.,0.))+.016*(aH(id*3.3)-.5);
  float q=(u*.5+.5)*n*1.15+id*7.,cell=floor(q),fr=abs(fract(q)-.5)*2.,r1=aH(cell+id*53.),r0=aN(q*.33+id*19.);float e=y-arc,top=.046*(.5+.8*r1)*(.45+.55*r0),low=.074*(.45+.9*aH(cell*1.7+id))*(.40+.60*r0),z=e>0.?e/top:-e/low;
  float aa=max(fwidth(q)*2.,.06),band=smoothstep(aa,-aa,fr-.80*(1.-pow(min(z,1.),1.5)))*step(z,1.)*smoothstep(1.02,.84,abs(u))*smoothstep(.10,.20,r0+.35*r1);
  float face=smoothstep(.16,.50,nv);vec3 hi=mix(min(c*1.35+.06,vec3(1.)),tip,.80);o=mix(o,hi,band*face*look.z*mix(.25,.90,lit));
  // a second, soft sheen where long hair turns outwards
  float sh=pow(max(dot(normalize(N+vec3(0.,.25,0.)),normalize(L+V*1.2)),0.),22.);o=mix(o,min(c*1.25+.05,vec3(1.)),sh*.28*look.z*lit*(.4+.6*st.z));
  return o;}
 float x=.5+.5*(nl*.72+(nv-.45)*.45);seen=max(seen,smoothstep(.05,-.25,nl)*.9);
 if(kind==2){x=mix(x,.5+.5*dot(normalize(N+vec3(0.,.10,.35)),L),.5);float lit=smoothstep(.43-soft,.43+soft*1.4,x)*smoothstep(.15,.85,seen);vec3 s1=artShade(c,.10+.55*depth,2),s2=artShade(c,.45+.6*depth,2);o=mix(mix(s2,s1,smoothstep(.12,.42,x)),c,lit);
  float e=abs(lit-.5)*2.;o=mix(o,o*vec3(1.02,.90,.88),(1.-e)*.5);o=mix(o,o*vec3(1.01,.90,.89),smoothstep(.55,.05,nv)*.55);o+=vec3(.05,.045,.04)*smoothstep(.86,.98,x)*lit*.5;return o;}
 float fold=A.z;x-=(1.-fold)*.56;float lit=smoothstep(.42-soft,.42+soft*1.4,x)*smoothstep(.12,.88,seen);vec3 s1=artShade(c,.25+.5*depth,0),s2=artShade(c,.65+.5*depth,0);
 o=mix(mix(s2,s1,smoothstep(.06,.40,x+(fold-1.)*.2)),c*(1.+.045*smoothstep(.6,.95,x)),lit);o=mix(o,s1,smoothstep(.45,.0,nv)*.35);
 if(kind==4){float ry=dot(reflect(-V,N),vec3(.25,.95,.2))*.5+.5;o=mix(artShade(c,.9,0),c,smoothstep(.30,.55,ry));o=mix(o,min(c*1.25+vec3(.16,.14,.08),vec3(1.)),smoothstep(.80,.90,ry)*.9);o=mix(o,artShade(c,.6,0),smoothstep(.60,.64,ry)*smoothstep(.70,.66,ry)*.7);return o;}
 if(gloss>.3){float s=dot(N,normalize(L+V));float g=smoothstep(.955,.975,s)+.45*smoothstep(.80,.93,s);o=mix(o,mix(c,vec3(1.),.62),clamp(g,0.,1.)*lit*min(1.,gloss*.85));o=mix(o,mix(c,vec3(.80,.86,1.),.35),pow(1.-nv,3.)*.35*gloss);}
 return o;}
`;
