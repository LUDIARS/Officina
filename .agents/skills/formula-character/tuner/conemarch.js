// f値に合わせた写像で、レイマーチのサンプルを取る。
// 画素ごとに、レンズの円を底、ピントの点を頂点にする円すいを作り、中を細い円すい J 本に分ける。点はレンズの上で面積が均等(physcam.js の hole と同じ形)。
// 細い円すいの太さ r(z)=レンズの半径・|z-ピント|/ピント/√J + 画素の大きさ。歩幅と、SDF の段(1,2,4倍の目)を r で決める。J はタイルごとの一番大きいぼけで決め、ぼけも人も来ない所は歩かない。
// 共通の SDF(sdfshare.js)を受け取って読むだけ。出す物: x=隠れた割合 y=隠した物に当たる主な光(割合込み) w=SDF を読んだ回数
import * as THREE from 'three';const v=x=>({value:x});
export const LENSMAP=`uniform vec4 uBl;uniform vec3 uBr;uniform vec2 uSq; // uBl=(羽根の数, 角ばり, 0, 0) uBr=(鏡筒の半径, ずれ/画面の位置, 0)
float lR[25];float lA[25];vec2 lO;bool lPlain;
float blR(float th){if(uBl.y<=0.)return 1.;float q=6.2831853/uBl.x,a=mod(th,q)-q*.5;return 1.+(cos(q*.5)/cos(a)-1.)*uBl.y;}
float rc(vec2 o,float r,vec2 u){float b=dot(o,u),q=b*b-(dot(o,o)-r*r);return q<0.?0.:-b+sqrt(q);}
/** f=画面の位置(中央0、縦の端±1) */
void lensInit(vec2 f){vec2 b=f*uBr.y;float d=length(b);lPlain=uBl.y<=0.&&d+1.<=uBr.x;if(lPlain)return;lO=vec2(0.);if(d>1e-5&&d+1.>uBr.x){float lo=max(-1.,d-uBr.x),hi=min(1.,d+uBr.x);lO=b/d*(lo>=hi?lo:(lo+hi)*.5);}
 lA[0]=0.;for(int i=0;i<25;i++){float th=float(i)/24.*6.2831853;vec2 u=vec2(cos(th),sin(th));float hi=rc(lO,1.,u),lo=0.;if(uBl.y>0.){if(dot(lO,lO)<1e-8)hi=blR(th);else{for(int k=0;k<8;k++){float m=(lo+hi)*.5;vec2 p=lO+u*m;if(length(p)<=blR(atan(p.y,p.x)))lo=m;else hi=m;}hi=lo;}}lR[i]=min(hi,uBr.x>1e5?9.:max(0.,rc(lO-b,uBr.x,u)));if(i>0)lA[i]=lA[i-1]+(lR[i-1]*lR[i-1]+lR[i-1]*lR[i]+lR[i]*lR[i])/3.*.1308997;}}
/** 0〜1 の2つの数 → レンズの円の上の点。面積が均等 */
vec2 lensAt(vec2 s){if(lPlain){float a=s.y*6.2831853;return sqrt(s.x)*vec2(cos(a),sin(a))*uSq;}float w=s.y*lA[24];int i=0;for(int k=0;k<24;k++)if(lA[k+1]<w)i=k+1;i=min(i,23);float k=(w-lA[i])/max(lA[i+1]-lA[i],1e-7),a=lR[i]*lR[i],b=lR[i+1]*lR[i+1],t=abs(b-a)<1e-5?k:(-a+sqrt(a*a+k*(b*b-a*a)))/(b-a),th=(float(i)+t)/24.*6.2831853;return (lO+sqrt(s.x*(a+(b-a)*t))*vec2(cos(th),sin(th)))*uSq;}`;
const F_=(glsl)=>`precision highp float;precision highp int;
${glsl}
${LENSMAP}
uniform mat4 uIV;uniform vec3 uEye,uFw,uRt,uUp,uKC;uniform vec2 uSz;uniform vec4 uCn,uZ,uQ;uniform sampler2D uTl;uniform int uMode,uJ,uFr;out vec4 o0;
// uCn=(レンズの半径, ピントの奥行き, 1画素の大きさ÷奥行き, 光の半径の正接) uZ=(手前, 奥) uQ=(1画素のぼけあたりの本数, 一番多い本数)
float cover(float d,float r){float x=clamp(d/r,-1.,1.);return .5-(x*sqrt(max(0.,1.-x*x))+asin(x))/3.14159265;}
int nr;float S(vec3 p,int l){nr++;return sdL(p,l);}
// 当たった所に、主な光が届く割合 × 面の向き
float lit(vec3 p,float r,bool map){int l=map?sdLevel(r*.4):0;float h=map?max(sdCell()*.6,r*.5):sdCell()*.6;vec2 e=vec2(h,0.);vec3 N=normalize(vec3(S(p+e.xyy,l)-S(p-e.xyy,l),S(p+e.yxy,l)-S(p-e.yxy,l),S(p+e.yyx,l)-S(p-e.yyx,l))+1e-9);float nl=dot(N,uKC);if(nl<=0.)return 0.;vec3 o=p+N*(.010+r*.35);float t=.02+r*.3,m=1.;for(int i=0;i<24;i++){float w=t*uCn.w+(map?r*.5:0.)+.003;float d=S(o+uKC*t,map?sdLevel(w*.4):0);m=min(m,d/w);if(m<-1.||t>1.2)break;t+=map?clamp(d*.9,w*.5,.5):clamp(d*.65,.008,.12);}m=clamp(m*.5+.5,0.,1.);return nl*m*m*(3.-2.*m);}
void main(){vec2 uv=gl_FragCoord.xy/uSz*2.-1.;bool map=uMode==1,rf=uMode==2;int J=uJ;nr=0;if(map){float c=texelFetch(uTl,ivec2(gl_FragCoord.xy)/16,0).x;if(c<=0.){o0=vec4(0.);return;}J=clamp(int(ceil(c*uQ.x)),1,int(uQ.y));}
 vec4 a=uIV*vec4(uv,-1.,1.),c=uIV*vec4(uv,1.,1.);vec3 D0=normalize(c.xyz/c.w-a.xyz/a.w),q=uEye+D0*(uCn.y/dot(D0,uFw));if(uMode>0)lensInit(vec2(uv.x*uSz.x/uSz.y,uv.y));
 float rot=uMode>0?fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))+float(uFr)*.61803399):0.,rr=uMode>0?fract(rot*7.13+float(uFr)*.7548777):0.;
 float A=0.,E=0.,sj=1./sqrt(float(J));
 for(int j=0;j<J;j++){vec2 s=vec2(map&&J==1?0.:(float(j)+(uMode>0?rr:.5))/float(J),fract(float(j)*.38196601+rot)),l=uMode>0?lensAt(s):sqrt(s.x)*vec2(cos(s.y*6.2831853),sin(s.y*6.2831853));vec3 o=uEye+(l.x*uRt+l.y*uUp)*uCn.x,D=normalize(q-o);float cz=dot(D,uFw),t=uZ.x/cz,al=0.,rh=0.;vec3 ph=o;
  for(int i=0;i<140;i++){float z=t*cz;if(z>uZ.y||al>.995)break;float r=rf?uCn.z*z*.6:uCn.x*(map?uQ.z:1.1)*sj*abs(z-uCn.y)/uCn.y+uCn.z*z*.6;vec3 p=o+D*t;float d=S(p,map?sdLevel(r*.4):0)-.004,cv=cover(d,r);if(cv>al){if(al<.5){ph=p;rh=r;}al=cv;}t+=rf?clamp(d*.9,.003,.8):map?max(d*.9,r*.5+.002):clamp(d*.85+r*.1,.008,.8);}
  if(al>.02){A+=al;if(uZ.z>0.)E+=al*lit(ph,rh,map);}}
 o0=vec4(A/float(J),E/float(J),float(J),float(nr));}`;
export function createConeMarch({R,share}){const V3=()=>new THREE.Vector3(),U={...share.U,uIV:v(new THREE.Matrix4()),uEye:v(V3()),uFw:v(V3()),uRt:v(V3()),uUp:v(V3()),uKC:v(V3()),uSz:v(new THREE.Vector2()),uCn:v(new THREE.Vector4()),uZ:v(new THREE.Vector4(3,10.5,1,0)),uQ:v(new THREE.Vector4(.6,24,0,0)),uTl:v(null),uMode:v(1),uJ:v(8),uFr:v(0),uBl:v(new THREE.Vector4(5,0,0,0)),uBr:v(new THREE.Vector3(1e6,0,0)),uSq:v(new THREE.Vector2(1,1))};
 const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:F_(share.glsl),uniforms:U,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false}),sc=new THREE.Scene(),q=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)),m),cam=new THREE.Camera();q.frustumCulled=false;sc.add(q);
 return{U,mat:m,/** L=Lens(shoot.js) tiles=タイルごとの一番大きいぼけ[画素]の画(0=何も来ない) */render(L,rt,{mode=1,J=8,per=.6,max=24,fr=0,tiles=null,light=1,soft=.85,key}={}){const c=L.at(0,0);U.uIV.value.copy(c.projectionMatrix).multiply(c.matrixWorldInverse).invert();U.uEye.value.copy(c.position);U.uFw.value.copy(L.fw);U.uRt.value.copy(L.r);U.uUp.value.copy(L.u);U.uKC.value.copy(key);U.uSz.value.set(rt.width,rt.height);U.uCn.value.set(L.A,L.zf,1/L.px*L.w/rt.width,.23);U.uZ.value.z=light;U.uMode.value=mode;U.uJ.value=J;U.uQ.value.set(per,max,soft,0);U.uFr.value=fr;U.uTl.value=tiles;const k=R.getRenderTarget(),ac=R.autoClear;R.autoClear=false;R.setRenderTarget(rt);R.render(sc,cam);R.setRenderTarget(k);R.autoClear=ac},free(){m.dispose()}}}
