// 骨に付けた SDF の箱(sdf.js)を、毎コマ、今のポーズで1つの粗い SDF に溶け合わせる係と、それを読む式(AO、やわらかい影)。
// 合わせ方: 箱ごとに exp(-K・距離) を足し込み、最後に -log/K で距離へ戻す。足す順によらない、なめらかな「小さい方」なので、関節の継ぎ目が丸くつながる。
import {bake,BOX,LO,HI} from './sdf.js';
import {SDL_LOW,SDL_USE} from './sdflight.js';
const K=130,FAR=.118,REACH=.10,fl=v=>v.toFixed(4);
/** 塗りの式に差し込む。P=世界の点 N=面の向き。距離は m */
import {SDX_GLSL} from './worldsdf.js';
export const SDF_FS=`
#ifdef SDX
uniform highp sampler2D uSd;uniform vec3 uSdO,uSdV;uniform highp sampler2D uSdG;uniform sampler2D uSdL;uniform vec4 uSdN,uSdA,uSdS,uSdW,uSdZ,uSdB;uniform vec2 uSdQ;uniform sampler2D uSdK;uniform highp sampler2D uSdE,uSdC;vec3 sdBt,sdBn;float sdTh; // G=小さく描いた面の向きと奥行き L=そこで計算した AO と影 W=その大きさと、1/画面の大きさ Z=奥行きの向き / N=目の数と、横に並べた数 A=AO(濃さ,届く距離) S=影(濃さ,鋭さ,付け方)
#if SDX<2
float sdW(vec3 p){vec3 g=(p-uSdO)/uSdV,c=clamp(g,vec3(.5),uSdN.xyz-.5);float z=c.z-.5,k=floor(z);vec2 s=textureLod(uSd,(vec2(mod(k,uSdN.w),floor(k/uSdN.w))*uSdN.xy+c.xy)/vec2(textureSize(uSd,0)),0.).rg;return mix(s.x,s.y,z-k)+length((g-c)*uSdV);}
${SDX_GLSL}
// 見える面と粗い SDF のずれ。この分を引いてから比べるので、ずれた所が黒い点にならない
float sdBias(vec3 P,vec3 N){return clamp(sdW(P+N*.008)-.008,-.016,.010);}
// AO: 面の向きと、斜め4方向へ3歩ずつ。平らな面で見えるはずの距離より近ければ、その分ふさがっている
float sdAO(vec3 P,vec3 N){vec3 T=normalize(abs(N.y)<.92?vec3(-N.z,0.,N.x):vec3(0.,N.z,-N.y)),B=cross(N,T);float b=sdBias(P,N),o=0.;
 for(int i=0;i<5;i++){vec3 d=i==0?N:normalize(N*.62+(i==1?T+B:i==2?B-T:i==3?-T-B:T-B)*.5548);float c=i==0?1.:.62,v=1.;
  for(int j=1;j<4;j++){float h=uSdA.y*(j==1?.28:j==2?.58:1.);v=min(v,min(sdW(P+d*h)-b,sdX(P+d*h))/min(h*c,${fl(FAR-.01)})*1.12+.02);}
  o+=clamp(v,0.,1.)*(i==0?.28:.18);}
 return o;}
// 影: 離れた物は 5.5mm 太らせて、目より薄い布から光がもれないようにする。光の方へ歩き、途中の物の近さと遠さの比で、半影の幅を決める。歩幅を粗くすると縞になるので、近さの 65% ずつ進む
float sdShade(vec3 P,vec3 N,vec3 L){float b=sdBias(P,N),t=.016,m=1.;vec3 o=P+N*.010;
 for(int i=0;i<30;i++){float d=sdW(o+L*t)-b*max(0.,1.-t*8.)-.0055*smoothstep(.03,.09,t);m=min(m,d*uSdS.y/(t+.01));if(m<-1.||t>1.1)break;t+=clamp(d*.65,.008,.050);}
 m=clamp(m*.5+.5,0.,1.);return m*m*(3.-2.*m);}
${SDL_LOW}#endif
vec3 sdOct(vec2 e){vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);return normalize(n);}
#if SDX<2
/** x=AO y=影 */
vec4 sdGet(vec3 P,vec3 N,vec3 L,bool sw){return vec4(uSdA.x>.001?sdAO(P,N):1.,uSdS.x>.001&&sw?sdShade(P,N,L):1.,0.,0.);}
#else
// 小さく計算した結果を、周りの4画素から読む。面の傾きから「ここにあるはずの奥行き」を出し、それと違う画素、向きが違う画素は混ぜない。
// どれも合わない所(輪郭のきわ、細い髪)は、同じ4画素を、奥行きの近い順のゆるい決まりで使う。w=ゆるい方を使ったか
vec4 sdGet(vec3 P,vec3 N,vec3 L,bool sw){sdBt=N;sdBn=vec3(0.);sdTh=0.;if(uSdW.x<.5)return vec4(1.,1.,0.,0.);float z=dot(P,uSdZ.xyz)-uSdZ.w,w=0.;vec2 dz=clamp(vec2(dFdx(z),dFdy(z)),-.02,.02),r=1./(uSdW.xy*uSdW.zw),f=gl_FragCoord.xy*uSdW.zw*uSdW.xy-.5,b=floor(f),t=f-b;vec4 s=vec4(0.),s2=s;vec3 e1=s.xyz,e2=e1,c1=e1,c2=e1;float w2=0.,tol=.004+(abs(dz.x)*r.x+abs(dz.y)*r.y)*.7;ivec2 m=ivec2(uSdW.xy)-1;
 for(int i=0;i<4;i++){vec2 k=vec2(i&1,i>>1),p=b+k,h=mix(1.-t,t,k);ivec2 q=clamp(ivec2(p),ivec2(0),m);vec4 g=texelFetch(uSdG,q,0);
  float c=dot(sdOct(g.xy),N),e=g.w*(h.x*h.y+.02),a=e*clamp(1.5-abs(g.z-z-dot(dz,(p-f)*r))/tol,0.,1.)*smoothstep(.45,.85,c),a2=e*((.02+max(0.,c))*exp(-abs(g.z-z)*120.)+1e-5);vec4 l=texelFetch(uSdL,q,0);s+=l*a;w+=a;s2+=l*a2;w2+=a2;
  #ifdef SDE
  {vec3 v=texelFetch(uSdE,q,0).xyz;e1+=v*a;e2+=v*a2;v=texelFetch(uSdC,q,0).xyz;c1+=v*a;c2+=v*a2;}
  #endif
 }
 float k=clamp(w*30.-.5,0.,1.);if(w2<1e-8)return vec4(1.,1.,0.,1.);float i2=(1.-k)/w2,i1=k/max(w,1e-6);
 #ifdef SDE
 sdBt=e1*i1+e2*i2;sdBn=c1*i1+c2*i2;sdBn*=sdBn;
 #endif
 s=s*i1+s2*i2;sdTh=s.z;return vec4(s.xyz,1.-k);}
${SDL_USE}
#endif
#endif
`;
const MIXV=`in vec4 aR,a0,a1,a2;in vec3 aS,aT;in float aZ;out vec3 vW;flat out vec4 v0,v1,v2;flat out vec3 vS,vT;uniform vec3 uO,uV;uniform vec4 uN;uniform vec2 uA;
void main(){vec2 c=mix(aR.xy,aR.zw,position.xy);vW=uO+vec3(c,aZ+.5)*uV;v0=a0;v1=a1;v2=a2;vS=aS;vT=aT;vec2 t=vec2(mod(aZ,uN.w),floor(aZ/uN.w))*uN.xy;gl_Position=vec4((t+c)/uA*2.-1.,0.,1.);}`,
MIXF=`precision highp sampler3D;in vec3 vW;flat in vec4 v0,v1,v2;flat in vec3 vS,vT;out vec4 o;uniform sampler3D uVol;uniform vec3 uD;
#ifdef COL
uniform sampler3D uNear;uniform sampler2D uPal;vec3 pal(float i){return texelFetch(uPal,ivec2(int(i*255.+.5),0),0).rgb;}
#endif

float d2(vec3 v){return dot(v,v);}
float tri(vec3 p,vec3 a,vec3 b,vec3 c){vec3 ba=b-a,pa=p-a,cb=c-b,pb=p-b,ac=a-c,pc=p-c,n=cross(ba,ac);return sqrt(sign(dot(cross(ba,n),pa))+sign(dot(cross(cb,n),pb))+sign(dot(cross(ac,n),pc))<2.?min(min(d2(ba*clamp(dot(ba,pa)/d2(ba),0.,1.)-pa),d2(cb*clamp(dot(cb,pb)/d2(cb),0.,1.)-pb)),d2(ac*clamp(dot(ac,pc)/d2(ac),0.,1.)-pc)):dot(n,pa)*dot(n,pa)/max(d2(n),1e-12));}
void main(){if(vT.x<-.5){float e=.5*exp(-${fl(K)}*(tri(vW,v0.xyz,v1.xyz,v2.xyz)-.009));o=vec4(e,0.,0.,1.);
#ifdef COL
o.gba=pal(vT.y)*e;
#endif
return;} // 布
 vec4 w=vec4(vW,1.);vec3 l=vec3(dot(v0,w),dot(v1,w),dot(v2,w)),h=.5/vec3(${BOX}),q=clamp(l,h,1.-h);float d=texture(uVol,(vT+q)*uD).r*${fl(HI-LO)}+${fl(LO)}+length((l-q)*vS);o=vec4(exp(-${fl(K)}*d),0.,0.,1.);
#ifdef COL
o.gba=pal(texture(uNear,(vT+q)*uD).r)*o.r;
#endif
}`,
QV=`out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
LOGF=`precision highp sampler2D;uniform sampler2D uS;uniform vec4 uN;out vec4 o;float g(ivec2 p){return min(-log(max(texelFetch(uS,p,0).r,1e-7))/${fl(K)},${fl(FAR)})+.002;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy),N=ivec2(uN.xy),t=p/N,r=p-t*N;int z=t.y*int(uN.w)+t.x,y=min(z+1,int(uN.z)-1),w=int(uN.w);o=vec4(g(p),g(ivec2(y%w,y/w)*N+r),0.,1.);}`,
COLF=`precision highp sampler2D;uniform sampler2D uS;out vec4 o;void main(){vec4 t=texelFetch(uS,ivec2(gl_FragCoord.xy),0);o=vec4(sqrt(t.gba/max(t.r,1e-6)),1.);}`, // 色: 重みで割って戻す
SHOWF=`uniform mat4 uIV;in vec2 vU;out vec4 o;
void main(){vec4 a=uIV*vec4(vU*2.-1.,-1.,1.),b=uIV*vec4(vU*2.-1.,1.,1.);vec3 p=a.xyz/a.w,e=b.xyz/b.w,D=normalize(e-p);vec3 lo=uSdO+uSdV,hi=uSdO+uSdV*(uSdN.xyz-1.),i=(lo-p)/D,j=(hi-p)/D,x=min(i,j),y=max(i,j);float t=max(max(x.x,x.y),max(x.z,0.)),m=min(y.x,min(y.y,y.z));o=vec4(.078,.125,.18,1.);
 if(t<m)for(int k=0;k<90;k++){vec3 q=p+D*t;float d=sdW(q)-.001;if(d<.0012){vec2 h=vec2(.006,0.);vec3 n=normalize(vec3(sdW(q+h.xyy)-sdW(q-h.xyy),sdW(q+h.yxy)-sdW(q-h.yxy),sdW(q+h.yyx)-sdW(q-h.yyx))+1e-9);float l=dot(n,uL)*.5+.5;o.rgb=mix(vec3(.16,.26,.36),vec3(.72,.88,.97),l)*(.72+.28*clamp(dot(n,-D),0.,1.));return;}t+=max(d,.002);if(t>m)break;}}`;
/** 合わせた SDF の目の数(細かさ 0,1,2) */
const GRID=[[56,88,44,8],[80,120,64,8],[112,168,88,11]];
/** look=塗りの係、live=数式モデル、done()=焼き終わって描き直す時 */
export function createSdf({THREE,R,look,live,done,low,ready}){const V3=()=>new THREE.Vector3(),sh=look.sd,NB=THREE.NoBlending,raw=(vs,fs,u,o)=>new THREE.ShaderMaterial({defines:{},glslVersion:THREE.GLSL3,vertexShader:vs,fragmentShader:fs,uniforms:u,depthTest:false,depthWrite:false,blending:NB,toneMapped:false,...o}),cam=new THREE.Camera(),scene=new THREE.Scene(),tri=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)),
  quad=new THREE.Mesh(tri);quad.frustumCulled=false;const O={value:V3()},V={value:V3()},N={value:new THREE.Vector4()},A={value:new THREE.Vector2()};
 const mixM=raw(MIXV,MIXF,{uO:O,uV:V,uN:N,uA:A,uVol:{value:null},uD:{value:V3()},uNear:{value:null},uPal:{value:null}},{blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,transparent:true}),logM=raw(QV,LOGF,{uS:{value:null},uN:N}),colM=raw(QV,COLF,{uS:{value:null}}),showM=raw(QV,'#define SDX 1\nuniform vec3 uL;\n'+SDF_FS+SHOWF,{...sh,uL:{value:look.LIGHT},uIV:{value:new THREE.Matrix4()}});
 let wait=false,peek=0,all=false,set=null,B=null,vol=null,nearT=null,pal=null,T0=null,T1=null,T2=null,geo=null,was=null,job=0,key='',q=-1,err='';const stat={bake:0,parts:0,boxes:0,grid:0,pts:0,cells:0,stamp:0},off={v:false},grow={k:null,lo:V3(),hi:V3()};
 const ok=()=>{const g=R.getContext();return!!(g.getExtension('EXT_color_buffer_float')||g.getExtension('EXT_color_buffer_half_float'))};
 /** 焼く。画面を止めないよう、合間に休む */
 async function make(){const my=++job,r=live.r,sk=live.sk,inv=sk.boneInverses.map(m=>m.elements),rest=sk.boneInverses.map(m=>m.clone().invert().elements),g=bake(r,inv,rest);let x,t=performance.now(),run=0;for(;;){const a=performance.now();x=g.next();run+=performance.now()-a;if(x.done)break;if(performance.now()-t>24){await new Promise(f=>setTimeout(f,0));if(my!=job)return;t=performance.now()}}if(my!=job)return;
  B=x.value;was=r;const[X,Y,Z]=BOX,n=B.parts.length,C=4,D=4,E=Math.ceil(n/(C*D)),d=new Uint8Array(X*C*Y*D*Z*E);B.parts.forEach((p,i)=>{const a=i%C,b=Math.floor(i/C)%D,e=Math.floor(i/(C*D));p.tile=[a,b,e];for(let z=0;z<Z;z++)for(let y=0;y<Y;y++)d.set(B.data.subarray(((i*Z+z)*Y+y)*X,((i*Z+z)*Y+y)*X+X),((e*Z+z)*Y*D+b*Y+y)*X*C+a*X)});B.data=null;
  {const x=X/2,y=Y/2,z=Z/2,d=new Uint8Array(x*C*y*D*z*E);B.parts.forEach((p,i)=>{const[a,b,e]=p.tile;for(let k=0;k<z;k++)for(let j=0;j<y;j++)d.set(B.near.subarray(((i*z+k)*y+j)*x,((i*z+k)*y+j)*x+x),((e*z+k)*y*D+b*y+j)*x*C+a*x)});B.near=null;nearT?.dispose();nearT=new THREE.Data3DTexture(d,x*C,y*D,z*E);nearT.format=THREE.RedFormat;nearT.type=THREE.UnsignedByteType;nearT.minFilter=nearT.magFilter=THREE.NearestFilter;nearT.unpackAlignment=1;nearT.needsUpdate=true;mixM.uniforms.uNear.value=nearT;B.names=r.pieces.map(p=>p.name);stat.near=d.length}
  vol?.dispose();vol=new THREE.Data3DTexture(d,X*C,Y*D,Z*E);vol.format=THREE.RedFormat;vol.type=THREE.UnsignedByteType;vol.minFilter=vol.magFilter=THREE.LinearFilter;vol.unpackAlignment=1;vol.needsUpdate=true;mixM.uniforms.uVol.value=vol;mixM.uniforms.uD.value.set(1/C,1/D,1/E);Object.assign(stat,{bake:run,parts:n,boxes:d.length,pts:B.pts});key='';grow.k=null;if(set)grid();done()}
 function grid(){if(q==set.q)return;q=set.q;const[X,Y,Z,W]=GRID[q],H=Math.ceil(Z/W);T0?.dispose();T1?.dispose();T2?.dispose();T2=null;const o={type:THREE.HalfFloatType,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false,generateMipmaps:false};T0=new THREE.WebGLRenderTarget(X*W,Y*H,{...o,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});T1=new THREE.WebGLRenderTarget(X*W,Y*H,{...o,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  N.value.set(X,Y,Z,W);A.value.set(X*W,Y*H);sh.uSdN.value.copy(N.value);sh.uSd.value=T1.texture;logM.uniforms.uS.value=colM.uniforms.uS.value=T0.texture;stat.grid=X*W*Y*H*8*2;stat.cells=X*Y*Z;key='';grow.k=null}
 const M=new THREE.Matrix4(),S=new THREE.Matrix4(),W=new THREE.Matrix4(),p=V3(),lo=V3(),hi=V3(),bx=[];
 /** 2本の骨の動きの平均(静止姿勢の点 → 今の場所) */
 const H1=new THREE.Matrix4(),H2=new THREE.Matrix4(),half=b=>{const I=live.sk.boneInverses;H1.multiplyMatrices(live.bones[b.bone].matrixWorld,I[b.bone]);H2.multiplyMatrices(live.bones[b.two].matrixWorld,I[b.two]);for(let i=0;i<16;i++)H1.elements[i]=(H1.elements[i]+H2.elements[i])/2;return H1};
 /** 今の骨に合わせて、1つの SDF に組み直す。骨が動いていなければ何もしない */
 function update(force){if(!B||!set)return false;grid();let k='';for(const b of B.parts){if(b.two>=0)continue;const e=live.bones[b.bone].matrixWorld.elements;k+=(e[0]*7+e[5]*11+e[10]*13+e[12]*17+e[13]*19+e[14]*23+e[1]*5+e[6]*3).toFixed(5)+','}if(k==key&&!force)return false;key=k;
  lo.set(9,9,9);hi.set(-9,-9,-9);B.parts.forEach((b,i)=>{const o=bx[i]??={lo:V3(),hi:V3(),m:new THREE.Matrix4()},m=b.two<0?live.bones[b.bone].matrixWorld:half(b);o.lo.set(9,9,9);o.hi.set(-9,-9,-9);for(let c=0;c<8;c++){p.set(b.min[0]+(c&1?b.size[0]:0),b.min[1]+(c&2?b.size[1]:0),b.min[2]+(c&4?b.size[2]:0)).applyMatrix4(m);o.lo.min(p);o.hi.max(p)}lo.min(o.lo);hi.max(o.hi);
   W.makeTranslation(...b.min);S.makeScale(...b.size);o.m.copy(m).multiply(W).multiply(S).invert()});
  // 範囲: 動いている間は広げるだけ(目の大きさが毎コマ変わって、影がふるえるのを防ぐ)。大きく小さくなったら取り直す
  {const g=grow,s=.04,a=lo.clone().subScalar(.05),b=hi.clone().addScalar(.05),sn=(v,f)=>v.set(f(v.x/s)*s,f(v.y/s)*s,f(v.z/s)*s),v=x=>x.x*x.y*x.z;sn(a,Math.floor);sn(b,Math.ceil);if(!g.k||v(g.hi.clone().sub(g.lo))>1.9*v(b.clone().sub(a))){g.lo.copy(a);g.hi.copy(b);g.k=1}else{g.lo.min(a);g.hi.max(b)}}
  O.value.copy(grow.lo);V.value.copy(grow.hi).sub(grow.lo).divide(p.set(N.value.x,N.value.y,N.value.z));sh.uSdO.value.copy(O.value);sh.uSdV.value.copy(V.value);
  // 箱ごと、奥行きの1枚ごとに、届く所だけの四角を描く
  const L=[],[X,Y,Z]=N.value.toArray(),v=V.value,c0=(a,n)=>Math.max(0,Math.min(n,a));B.parts.forEach((b,i)=>{const o=bx[i],x0=c0(Math.floor((o.lo.x-REACH-O.value.x)/v.x),X),x1=c0(Math.ceil((o.hi.x+REACH-O.value.x)/v.x),X),y0=c0(Math.floor((o.lo.y-REACH-O.value.y)/v.y),Y),y1=c0(Math.ceil((o.hi.y+REACH-O.value.y)/v.y),Y),z0=c0(Math.floor((o.lo.z-REACH-O.value.z)/v.z),Z),z1=c0(Math.ceil((o.hi.z+REACH-O.value.z)/v.z),Z),e=o.m.elements;for(let z=z0;z<z1;z++)L.push(x0,y0,x1,y1,e[0],e[4],e[8],e[12],e[1],e[5],e[9],e[13],e[2],e[6],e[10],e[14],...b.size,...b.tile,z,0)});
  // スカートの粗い布: 今の骨で曲げて、三角形のまま書き込む
  if(B.film){const F=B.film,I=live.sk.boneInverses,M=new Map(),mt=j=>{let m=M.get(j);if(!m)M.set(j,m=new THREE.Matrix4().multiplyMatrices(live.bones[j].matrixWorld,I[j]).elements);return m},Q=new Float32Array(F.P.length);for(let i=0;i<F.P.length/3;i++)for(let k=0;k<4;k++){const w=F.W[i*4+k];if(!w)continue;const e=mt(F.J[i*4+k]),x=F.P[i*3],y=F.P[i*3+1],z=F.P[i*3+2];for(let c=0;c<3;c++)Q[i*3+c]+=w*(e[c]*x+e[4+c]*y+e[8+c]*z+e[12+c])}
   const o=O.value.toArray(),u=v.toArray(),m=[X,Y,Z],R=.065;for(let i=0;i<F.T.length;i+=3){const t=[0,1,2].map(k=>Q.subarray(F.T[i+k]*3,F.T[i+k]*3+3)),a=[],b=[];for(let c=0;c<3;c++){a[c]=c0(Math.floor((Math.min(t[0][c],t[1][c],t[2][c])-R-o[c])/u[c]),m[c]);b[c]=c0(Math.ceil((Math.max(t[0][c],t[1][c],t[2][c])+R-o[c])/u[c]),m[c])}for(let z=a[2];z<b[2];z++)L.push(a[0],a[1],b[0],b[1],...t[0],0,...t[1],0,...t[2],0,0,0,0,-1,F.piece/255,0,z,0)}}
  const n=L.length/24;{let c=0;for(let i=0;i<L.length;i+=24)c+=(L[i+2]-L[i])*(L[i+3]-L[i+1]);stat.fill=c}if(!geo||geo.cap<n){geo?.dispose();geo=new THREE.InstancedBufferGeometry();geo.cap=Math.ceil(n*1.4);geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,0,0,1,0,0,0,1,0,1,1,0]),3));geo.setIndex([0,1,2,2,1,3]);const d=geo.buf=new THREE.InstancedInterleavedBuffer(new Float32Array(geo.cap*24),24);d.setUsage(THREE.DynamicDrawUsage);[['aR',4,0],['a0',4,4],['a1',4,8],['a2',4,12],['aS',3,16],['aT',3,19],['aZ',1,22]].forEach(([k,s,o])=>geo.setAttribute(k,new THREE.InterleavedBufferAttribute(d,s,o)))}
  geo.buf.array.set(L);geo.buf.needsUpdate=true;geo.instanceCount=n;
  const rt=R.getRenderTarget(),cc=R.getClearColor(new THREE.Color()).clone(),ca=R.getClearAlpha(),ac=R.autoClear,sm=R.shadowMap.autoUpdate,draw=(g,m,t)=>{quad.geometry=g;quad.material=m;R.setRenderTarget(t);R.render(scene,cam)};R.shadowMap.autoUpdate=false;R.autoClear=true;R.setClearColor(0,0);scene.add(quad);draw(geo,mixM,T0);R.autoClear=false;draw(tri,logM,T1);if(set.env&&!set.mute?.env){if(!T2){T2=new THREE.WebGLRenderTarget(T1.width,T1.height,{depthBuffer:false,stencilBuffer:false,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});sh.uSdK.value=T2.texture}draw(tri,colM,T2)}R.setRenderTarget(rt);R.setClearColor(cc,ca);R.autoClear=ac;R.shadowMap.autoUpdate=sm;return true}
 /** 値を塗りの係へ。off=「SDF なし」を描く間だけ切る */
 const feed=()=>{const s=off.v||!B?null:set;sh.uSdA.value.set(s?.ao?s.ak:0,s?s.ar/100:.08,0,0);sh.uSdS.value.set(s?.sh?s.sk:0,s?26*Math.pow(.09,s.sf):8,s?.sh==2?1:0,s&&(peek==1?s.ao:peek==2?s.sh:peek==4?s.env:peek==5?s.tr:1)?peek:0);sh.uSdB.value.set(0,s?.env&&!s.mute?.env?s.ek:0,s?.env&&!s.mute?.env?s.bk:0,s?.tr&&!s.mute?.tr?s.tk:0);if(s)sh.uSdQ.value.set(0,s.tw/100)};
 /** 部品ごとの今の色の表(照り返しに使う)。色を変えても焼き直さない */
 const means=new WeakMap(),mean=g=>{let m=means.get(g);if(!m){const c=g.attributes.color,s=[0,0,0],n=c?.count||0,e=Math.max(1,n>>9);let k=0;for(let i=0;i<n;i+=e,k++){s[0]+=c.getX(i);s[1]+=c.getY(i);s[2]+=c.getZ(i)}means.set(g,m=k?s.map(v=>v/k):[1,1,1])}return m};
 function colours(){const col=new Map();for(const M of look.meshes){const t=M.m.uniforms.uTint.value,a=mean(M.geo);col.set(M.o.name,[M.base.r*t.x*a[0],M.base.g*t.y*a[1],M.base.b*t.z*a[2]])}const d=new Float32Array(256*4);B.names.forEach((n,i)=>{const c=col.get(n)||[.3,.3,.3];if(i<256)d.set([...c,1],i*4)});let k=0;for(const v of d)k=(k*31+v*997)%1e9;if(pal?.k==k)return;pal?.dispose();pal=new THREE.DataTexture(d,256,1,THREE.RGBAFormat,THREE.FloatType);pal.k=k;pal.needsUpdate=true;mixM.uniforms.uPal.value=pal;key=''}
 return{stat,/** 今の値(「SDF なし」を描く間は null) */get val(){return off.v||wait||!B?null:set},/** 焼くか、式の組み立ての途中 */get waiting(){return!!set&&(wait||was!==live.r)},/** 照り返しに使う部品の色(試験用) */palette:()=>B.names.map((n,i)=>[n,[...pal.image.data.slice(i*4,i*4+3)]]),get on(){return!!B&&!!set},get busy(){return!!set&&was!==live.r},get err(){return err},/** 0=仕上がり 1=AO だけ 2=影だけ 3=まわりの4画素で足りなかった所を赤く 4=照り返しだけ 5=透けだけ */peek(v){peek=v},get seen(){return peek},/** v=値(切なら null) */set(v){if(set?.mute?.env&&!v?.mute?.env)key='';set=v;err='';if(v&&!ok()){set=null;err='この端末では使えません（浮動小数の描画先が無いため）。';return}if(!set)look.sdUse(0);feed();if(set&&was!==live.r){const t=live.r;setTimeout(()=>{if(set&&live.r===t&&was!==t)make().catch(e=>{err='SDF を作れませんでした。';console.error(e);done()})},B?260:0)}},
  /** 描く直前に呼ぶ。c=カメラ */before(c){if(set&&B){const b=set.env||set.tr,n=set.ao||set.sh||b?(all?0:set.lr)||(b?1e5:0):0,c1=!!set.env;if(c1!=!!mixM.defines.COL){c1?mixM.defines.COL=1:delete mixM.defines.COL;mixM.needsUpdate=true;key=''}grid();/* 式がそろうまでは、SDF なしの絵のまま */const go=[[mixM,T0],[logM,T1],...(c1?[[colM,T1]]:[])].map(([m,t])=>ready(m,quad,cam,scene,t)),lo2=low.able(n,c,set);if(go.includes(false)||!lo2){wait=true;look.sdUse(0);sh.uSdW.value.x=0;return}wait=false;look.sdUse(!set.ao&&!set.sh&&!b?0:n?2:1,set,SDF_FS);if(c1)colours();if(update())stat.stamp++;feed();low.render(off.v?0:n,c,set)}else sh.uSdW.value.x=0},/** f を「全画素」で走らせる */full(f){all=true;try{f()}finally{all=false}},get low(){return set?.lr&&!all?low?.stat:null},/** 測る時に、値だけを替える */tune(v){set=v},/** f を「SDF なし」で走らせる */without(f){off.v=true;feed();try{f()}finally{off.v=false;feed()}},update,
  /** SDF の形そのものを描く */draw(c){if(!B||!set||!ready(showM,quad,cam,scene,null))return false;update();showM.uniforms.uIV.value.copy(c.projectionMatrix).premultiply(M.identity()).multiply(c.matrixWorldInverse).invert();const ac=R.autoClear;R.autoClear=true;quad.geometry=tri;quad.material=showM;scene.add(quad);R.render(scene,cam);R.autoClear=ac;return true},
  free(){job++;set=null;low?.free();vol?.dispose();T0?.dispose();T1?.dispose();T2?.dispose();nearT?.dispose();pal?.dispose();geo?.dispose();tri.dispose();for(const m of[mixM,logM,colM,showM])m.dispose()}}}
