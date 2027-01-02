// 絵の塗りで使う、見た目の明るさと色みの計算(OKLab)。色を混ぜても、途中がにごらない。
export const LAB=`
vec3 okl(vec3 c){c=max(c,vec3(1e-5));vec3 m=pow(vec3(dot(c,vec3(.4122214708,.5363325363,.0514459929)),dot(c,vec3(.2119034982,.6806995451,.1073969566)),dot(c,vec3(.0883024619,.2817188376,.6299787005))),vec3(1./3.));
 return vec3(dot(m,vec3(.2104542553,.7936177850,-.0040720468)),dot(m,vec3(1.9779984951,-2.4285922050,.4505937099)),dot(m,vec3(.0259040371,.7827717662,-.8086757660)));}
vec3 unl(vec3 c){vec3 m=vec3(c.x+dot(c.yz,vec2(.3963377774,.2158037573)),c.x-dot(c.yz,vec2(.1055613458,.0638541728)),c.x-dot(c.yz,vec2(.0894841775,1.2914855480)));m=max(m,vec3(0.));m=m*m*m;
 return clamp(vec3(dot(m,vec3(4.0767416621,-3.3077115913,.2309699292)),dot(m,vec3(-1.2684380046,2.6097574011,-.3413193965)),dot(m,vec3(-.0041960863,-.7034186147,1.7076147010))),0.,1.);}
vec2 turn(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
#if RK==12
#define SKIN 1.
#define SKINI 1
#elif defined(ATLAS)||defined(FACE)||defined(OVER)
#define SKIN 1.
#define SKINI 1
#else
#define SKIN 0.
#define SKINI 0
#endif
// 地の色 b と影の色 t から、絵の具として自然な影の色(Lab)。k=濃さ z=色みの強さ
vec3 shadeLab(vec3 b,vec3 t,float k,float z){vec3 a=okl(b),s=okl(b*t);float C=length(a.yz);s.x=mix(a.x,min(s.x,a.x*.90),k);s.yz*=1.+.35*z*(1.-.6*SKIN);
 vec2 cool=vec2(.012,-.062)*(1.-smoothstep(.03,.16,C)),warm=vec2(.020,.012);s.yz+=z*mix(cool,warm,SKIN)*(.35+.65*a.x);
 s.yz=turn(s.yz,z*.22*(1.-SKIN)*(s.z>0.?-1.:1.)*smoothstep(.02,.08,C));{float q=length(s.yz);s.yz*=min(1.,(.11+.06*smoothstep(.11,.30,q))/max(q,1e-4)*step(.11,q)+step(q,.11));}return s;}
// 選んだ色 p(線形)の色みを乗せる
vec3 dye(vec3 s,vec3 p,float k){vec3 q=okl(p);return vec3(mix(s.x,s.x*.72+q.x*.28,k),mix(s.yz,s.yz*.25+q.yz*1.05,k));}
`;
