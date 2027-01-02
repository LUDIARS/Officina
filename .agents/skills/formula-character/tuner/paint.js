// 絵の具の塗り(厚塗り、水彩など)で使う、筆の跡と紙の目。どれも静止姿勢の場所から作るので、回しても動かしても体の上を滑らない。
// 遠くや近くでは、2倍ずつ大きい模様へなだらかに移り、画面の上での細かさをそろえる(ちらつき止め)。
export const PAINT=`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float pxm(){return length(fwidth(vRest))*.6+1e-6;} // 1画素の大きさ[m]
// 画面の上で、およそ px 画素の細かさの模様(0〜1)
float solid(float px,float w){float k=log2(w*px*3000.),i=floor(k),f=k-i;float s=3000./exp2(i);float a=n3(vRest*s),b=n3(vRest*s*.5+7.3);return .5+(mix(a,b,f)-.5)/sqrt(f*f+(1.-f)*(1.-f));}
// 筆を置く面の座標[m]。毛は流れに沿い、ほかは面の向きで選んだ2軸(境目は模様で崩して目立たせない)
vec2 canvasUv(float w){
 #if defined(HAIR)&&RK==13
 return vHair.xy+vec2(vHair.w*3.7,0.);
 #else
 vec3 a=abs(normalize(vRestN))+(n3(vRest*24.)-.5)*.16;return a.y>max(a.x,a.z)+.12?vRest.xz:a.x>a.z?vRest.zy+3.:vRest.xy;
 #endif
}
mat2 rot2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
// 筆の跡を1層。q=座標 z=筆の長さ[m] → (番号の乱数, 覆う濃さ, 毛の筋, 端の盛り上がり)
vec4 dab(vec2 q,float z,float ang,float seed){vec2 p=rot2(ang)*q/vec2(z,z*.40);p.x+=.5*mod(floor(p.y),2.)+hash21(vec2(floor(p.y),seed))*.7;vec2 i=floor(p),f=p-i-.5;vec2 r=hash22(i+seed*17.3),r2=hash22(i*1.7+seed*5.1);f=rot2((r.x-.5)*.55)*f+(r2-.5)*vec2(.16,.18);
 float b=vnoise(vec2(f.y*8.+r.y*40.,f.x*1.1+r.x*9.)),e=abs(f.x)+(b-.5)*.34;float m=(1.-smoothstep(.40,.56,e))*(1.-smoothstep(.36,.54,abs(f.y)));return vec4(r.y,m,b,smoothstep(.20,.46,abs(f.y))*m);}
// 3層重ねた筆の跡 → (値の乱数 -.5〜.5, 毛の筋 -.5〜.5, 端の盛り上がり 0〜1)
vec3 strokes(vec2 q,float z,float ang){vec3 o=vec3(0.,0.,0.);for(int i=0;i<3;i++){float k=float(i);vec4 d=dab(q+k*vec2(.37,.21)*z,z*(1.-.18*k),ang+(k-1.)*.5,k+1.);o=mix(o,vec3(d.x-.5,d.z-.5,d.w),d.y);}return o;}
vec3 brush(float size,float ang,float w){vec2 q=canvasUv(w);float k=log2(max(w*16./size,1.)),i=floor(k),f=k-i;float z=size*exp2(i);vec3 a=strokes(q,z,ang);if(f<.02)return a;return mix(a,strokes(q,z*2.,ang),f);}
// 高さ h(画面の上の変化)から、面の向きを少し傾ける
vec3 bumpH(vec3 N,float h,float k){vec3 P=-vV,dx=dFdx(P),dy=dFdy(P);vec3 r1=cross(dy,N),r2=cross(N,dx);float dt=dot(dx,r1);vec3 g=k*sign(dt)*(dFdx(h)*r1+dFdy(h)*r2);float m=length(g),q=abs(dt)*1.3;if(m>q)g*=q/m;return normalize(abs(dt)*N-g+N*1e-9);} // 傾きに上限を付け、形の端で暴れないようにする
// 手で引いた線の重なり(0〜1, 高いほど線の芯)。px=線の間隔(画素) ang=向き。線は途中で切れ、太さも変わる
float hatch1(vec2 q,float s,float ang,float seed){vec2 p=rot2(ang)*q*s;p.y+=(vnoise(vec2(p.x*.22,p.y*.9+seed))-.5)*1.1;float i=floor(p.y),f=p.y-i-.5,r=hash21(vec2(i,seed));float wd=.22+.24*r+.16*(vnoise(vec2(p.x*.13+r*40.,i))-.5);float cut=smoothstep(.18,.42,vnoise(vec2(p.x*.07+r*71.,i*3.1+seed)));return (1.-smoothstep(wd*.55,wd+.16,abs(f)))*cut;}
float hatch(vec2 q,float w,float px,float ang,float seed){float k=log2(w*px*2500.),i=floor(k),f=k-i,s=2500./exp2(i);return mix(hatch1(q,s,ang,seed),hatch1(q,s*.5,ang,seed+9.),smoothstep(.25,.75,f));}
#ifdef OVER
#define FACEK .35
#else
#define FACEK 1.
#endif
`;
