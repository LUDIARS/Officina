// 「光を焼く」: 背景のまわりを粗い格子に分け、目ごとに、空がどの向きにどれだけ見えるか(tV)と、照り返しの色(tB)を1度だけ計算する。
// 空の半球を N 個の向きに分け、向きごとに背景を真上からのように平行に描き、格子の目がそれより手前にあれば「見えている」と数える。
// 当たった面の色は、点として格子に足し、まわりの目へ広げて照り返しにする(幅を 1,2,4,8 目と変えながら。面のある目 tO は通さない)。太陽も灯りも同じように足す。
// 呼ぶ側が next() で少しずつ進める。できるまでは前の格子のまま。形も絵も外へは出さない。
import {COMMON,VOL} from './worldsh.js';
const v=x=>({value:x});
export function createBake({THREE:T,R,U,safe,quad,depthAll,rt,dtex,near,mk,all,GRID,phone}){
 const LAMP=5,GAIN=1.5,ND=phone?48:96,DS=phone?256:512,NP=phone?48:80,F16={type:T.HalfFloatType,format:T.RGBAFormat};
 const add={blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor,transparent:true};
 const G={uGo:v(new T.Vector3()),uGn:v(new T.Vector3()),uGc:v(new T.Vector2()),uM:v(new T.Matrix4()),uMi:v(new T.Matrix4()),tD:v(null),tC:v(null),uDr:v(new T.Vector4()),uL:v(new T.Vector3()),uOc:v(0),uJ:v(new T.Vector3()),uNp:v(NP)};
 const cell=`uniform vec3 uGo,uGn;uniform vec2 uGc;vec3 cellOf(vec2 f){vec2 t=floor(f/uGn.xz),c=f-t*uGn.xz;return vec3(c.x,t.y*uGc.y+t.x+.5,c.y);}`;
 const visM=mk(`${COMMON}${cell}uniform mat4 uM;uniform sampler2D tD;uniform vec4 uDr;uniform vec3 uJ;out vec4 o;
void main(){vec3 c=cellOf(gl_FragCoord.xy);if(c.y>uGn.y)discard;float s=0.;for(int i=0;i<2;i++){vec3 j=i==0?uJ:-uJ.zxy,p=uGo+(c+j)*uGc.x;vec3 q=(uM*vec4(p,1.)).xyz;vec2 a=abs(q.xy-.5);if(max(a.x,a.y)>.5){s+=.5;continue;}s+=step(q.z-.0008,texture(tD,q.xy).r)*.5;}o=vec4(s,uDr.xyz*s)*uDr.w;}`,{...G},add);
 const ptM=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:`precision highp float;precision highp sampler2D;in vec3 position;${cell}uniform mat4 uMi;uniform sampler2D tD,tC;uniform vec3 uL;uniform vec4 uDr;uniform float uNp,uOc;out vec4 vL;
#ifdef LAMP
in vec4 aL;
#endif

void main(){gl_PointSize=1.;
#ifdef LAMP
float d=0.;vL=vec4(aL.rgb/(uGc.x*uGc.x),0.);vec3 g=(position-uGo)/uGc.x;
#else
float i=float(gl_VertexID);vec2 u=(vec2(mod(i,uNp),floor(i/uNp))+.5)/uNp;float d=texture(tD,u).r;vec3 c=texture(tC,u).rgb;vL=mix(vec4(c*c*uL,0.),vec4(0.,0.,0.,1.),uOc);vec4 p=uMi*vec4(u,d,1.);vec3 g=(p.xyz/p.w+uDr.xyz*uGc.x*(uOc>.5?-.05:1.5)-uGo)/uGc.x;
#endif
if(d>=1.||any(lessThan(g,vec3(0.)))||any(greaterThanEqual(g,uGn))){gl_Position=vec4(2.,2.,0.,1.);return;}vec3 f=floor(g);vec2 a=vec2(mod(f.y,uGc.y),floor(f.y/uGc.y))*uGn.xz+f.xz+.5;vec2 s=vec2(uGn.x*uGc.y,uGn.z*ceil(uGn.y/uGc.y));gl_Position=vec4(a/s*2.-1.,0.,1.);}`,fragmentShader:`precision highp float;in vec4 vL;out vec4 o;void main(){o=vL;}`,uniforms:G,depthTest:false,depthWrite:false,...add});
 const blurU={tB:v(null),tO:v(null),uK:v(0)},blurM=mk(`${COMMON}${cell}uniform sampler2D tB,tO;uniform float uK;out vec4 o;bool inn(vec3 c){return c.y>=0.&&c.y<uGn.y&&c.x>=0.&&c.x<uGn.x&&c.z>=0.&&c.z<uGn.z;}ivec2 ad(vec3 c){return ivec2(vec2(mod(c.y,uGc.y),floor(c.y/uGc.y))*uGn.xz+c.xz);}vec3 me;
bool oc(vec3 c){return texelFetch(tO,ad(c),0).a>.5;}
#ifdef FILL
void main(){vec3 c=floor(cellOf(gl_FragCoord.xy));if(c.y>=uGn.y)discard;if(!oc(c)){o=vec4(texelFetch(tB,ad(c),0).rgb,1.);return;}vec3 s=vec3(0.);float w=0.;for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 e=c+vec3(x,y,z);if(inn(e)&&!oc(e)){s+=texelFetch(tB,ad(e),0).rgb;w+=1.;}}o=vec4(s/max(w,1.),1.);}
#else
vec3 go(vec3 c,vec3 d){int n=int(uK);for(int j=1;j<=n;j++){vec3 e=c+d*float(j);if(!inn(e))return vec3(0.);if(oc(e))return j>n/2+1?texelFetch(tB,ad(e-d),0).rgb*.75:me*.75;}return texelFetch(tB,ad(c+d*float(n)),0).rgb;}
void main(){vec3 c=floor(cellOf(gl_FragCoord.xy));if(c.y>=uGn.y)discard;if(oc(c)){o=vec4(0.);return;}me=texelFetch(tB,ad(c),0).rgb;o=vec4(me*.16+(go(c,vec3(1,0,0))+go(c,vec3(-1,0,0))+go(c,vec3(0,1,0))+go(c,vec3(0,-1,0))+go(c,vec3(0,0,1))+go(c,vec3(0,0,-1)))*.14,1.);}
#endif`,{...G,...blurU}),sumM=mk(`${COMMON}uniform sampler2D tB;uniform float uK;out vec4 o;void main(){o=vec4(texelFetch(tB,ivec2(gl_FragCoord.xy),0).rgb*uK,0.);}`,blurU,add);
 const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(new Float32Array(NP*NP*3),3));const pts=new T.Points(pg,ptM),ps=new T.Scene(),pc=new T.Camera();pts.frustumCulled=false;ps.add(pts);
 const fillM=blurM.clone();fillM.uniforms=blurM.uniforms;fillM.defines={FILL:1};const lampM=ptM.clone();lampM.uniforms=G;lampM.defines={LAMP:1};const lg=new T.BufferGeometry(),lp=new T.Points(lg,lampM),ls=new T.Scene();lp.frustumCulled=false;ls.add(lp);
 /** 灯り(材質の「光る強さ」のある面)を点にする */
 function lamps(){const P=[],C=[],a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3(),q=G.uGc.value.x;for(const{o,b:m}of all()){const r=m.raw,k=m.fac||[1,1,1,1];if(!r.hasEm)continue;for(let i=0;i<r.idx.length;i+=3){const i0=r.idx[i],e=r.mat[i0*4+2]/255;if(!e)continue;const pt=r.mat[i0*4+3]/16>9.5?.22+.78*U.uAm.value.z:1;a.fromArray(r.pos,i0*3).applyMatrix4(o.matrixWorld);b.fromArray(r.pos,r.idx[i+1]*3).applyMatrix4(o.matrixWorld);c.fromArray(r.pos,r.idx[i+2]*3).applyMatrix4(o.matrixWorld);n.crossVectors(b.clone().sub(a),c.clone().sub(a));const A=n.length()/2;if(!A)continue;n.normalize();const N=Math.min(64,Math.max(1,Math.ceil(A/(q*q)*2)));for(let j=0;j<N;j++){let u=((j+.5)*.7548)%1,v=((j+.5)*.5698)%1;if(u+v>1){u=1-u;v=1-v}P.push(a.x+(b.x-a.x)*u+(c.x-a.x)*v+n.x*q*1.5,a.y+(b.y-a.y)*u+(c.y-a.y)*v+n.y*q*1.5,a.z+(b.z-a.z)*u+(c.z-a.z)*v+n.z*q*1.5);for(let h=0;h<3;h++)C.push((r.col[i0*4+h]/255)**2.2*(k[h]??1)*e*pt*LAMP*A/N);C.push(1)}if(P.length>6e5)return}}
  lg.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));lg.setAttribute('aL',new T.BufferAttribute(new Float32Array(C),4));return P.length>0}
 const cam=new T.OrthographicCamera(),BI=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);let D=null,V=[null,null],S=[null,null],X=[null,null],O=null,k=0,size='',B={fresh:false};
 const aim=(c,r,d,far)=>{cam.left=cam.bottom=-r;cam.right=cam.top=r;cam.near=0;cam.far=far*2;cam.position.copy(c).addScaledVector(d,far);cam.up.set(0,Math.abs(d.y)>.95?0:1,Math.abs(d.y)>.95?1:0);cam.lookAt(c);cam.updateProjectionMatrix();cam.updateMatrixWorld();G.uM.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).premultiply(BI);G.uMi.value.copy(G.uM.value).invert()};
 /** b=背景の入る箱 L=光(world.js の lights) H=体の高さ */
 function*start(b,L,H){const lo=b.min.clone(),hi=b.max.clone(),R0=phone?9:12;lo.x=Math.max(lo.x-.2,-R0);lo.z=Math.max(lo.z-.2,-R0);hi.x=Math.min(hi.x+.2,R0);hi.z=Math.min(hi.z+.2,R0);lo.y=Math.max(lo.y-.15,-1.5);hi.y=Math.min(hi.y+.4,lo.y+Math.max(4.5,H*2.4));if(hi.x<=lo.x||hi.z<=lo.z){lo.set(-3,-.2,-3);hi.set(3,3,3)}
  for(const{o,b:m}of all())if(m.raw.vol){const z=new T.Box3(new T.Vector3(...m.raw.vol[0]),new T.Vector3(...m.raw.vol[1])).applyMatrix4(o.matrixWorld);lo.max(z.min);hi.min(z.max)}
  const s=hi.clone().sub(lo),c=Math.max(.085,s.x/GRID[0],s.z/GRID[2],s.y/GRID[1]),n=[s.x,s.y,s.z].map(x=>Math.max(4,Math.ceil(x/c))),cols=Math.max(1,Math.min(n[1],Math.floor(2040/n[0]),Math.ceil(Math.sqrt(n[1]*n[2]/n[0])))),W=n[0]*cols,HH=n[2]*Math.ceil(n[1]/cols),sk=[W,HH].join();
  if(sk!=size){for(const t of[...V,...S,...X,O])t?.dispose();O=rt(W,HH,near);V=[0,1].map(()=>rt(W,HH,F16));S=[0,1].map(()=>rt(W,HH,F16));X=[0,1].map(()=>rt(W,HH,F16));size=sk;U.uGon.value=0}D??=rt(DS,DS,{depthBuffer:true,depthTexture:dtex(DS,DS),...near});const i=1-k;
  G.uGo.value.copy(lo);G.uGn.value.set(...n);G.uGc.value.set(c,cols);G.tD.value=D.depthTexture;G.tC.value=D.texture;
  const clear=(t)=>safe(()=>{R.setClearColor(0,0);R.setRenderTarget(t);R.clear()});clear(V[i]);clear(X[0]);clear(S[i]);clear(O);blurU.tO.value=O.texture;
  const ctr=lo.clone().add(hi).multiplyScalar(.5),rad=s.length()/2+.05,far=Math.min(300,b.getSize(new T.Vector3()).length()+rad+2),area=(2*rad/NP)**2/(c*c),d=new T.Vector3(),skyL=e=>{const c=L.hor.map((h,j)=>(h+(L.top[j]-h)*Math.min(1,e*1.5))*L.amb),m=.2126*c[0]+.7152*c[1]+.0722*c[2];return c.map(x=>m+(x-m)*.35)}/* 照り返しは色を弱める(worldsh.js の am と同じ理由) */;
  const pass=(rgb,w,vis)=>{aim(ctr,rad,d,far);safe(()=>depthAll(cam,D));G.uDr.value.set(d.x,d.y,d.z,w);if(vis)safe(()=>quad(visM,V[i]));G.uL.value.set(...rgb);safe(()=>{R.autoClear=false;G.uOc.value=0;R.setRenderTarget(X[0]);R.render(ps,pc);G.uOc.value=1;R.setRenderTarget(O);R.render(ps,pc)})};
  for(let j=0;j<ND;j++){const y=(j+.5)/ND,a=j*2.39996+.7,r=Math.sqrt(1-y*y);d.set(Math.cos(a)*r,y,Math.sin(a)*r);const q=(p)=>((j*p)%1+1)%1-.5;G.uJ.value.set(q(.7548),q(.5698),q(.3247));pass(skyL(y).map(x=>x*2/ND*area),1/ND,true);yield(j+1)/(ND+12)}
  d.set(...L.dir);pass(L.key.map(x=>x*area),0,false);yield(ND+1)/(ND+12);
  // 広げる: まわりの目へ配るのを繰り返し、途中を全部足す(離れるほど弱い)
  if(lamps())safe(()=>{R.autoClear=false;R.setRenderTarget(X[0]);R.render(ls,pc)});
  let x=0,j=0;for(const st of[1,2,4,8])for(let m=0;m<4;m++,j++){blurU.tB.value=X[x].texture;blurU.uK.value=st;safe(()=>{R.autoClear=true;quad(blurM,X[1-x])});x=1-x;blurU.tB.value=X[x].texture;blurU.uK.value=.38*st*GAIN;safe(()=>quad(sumM,S[i]));if(m==3)yield(ND+2+j/16*10)/(ND+12)}
  for(let m=0;m<2;m++){blurU.tB.value=S[i].texture;safe(()=>quad(fillM,X[0]));const t=S[i];S[i]=X[0];X[0]=t}
  k=i;U.tV.value=V[k].texture;U.tB.value=S[k].texture;U.uGo.value.copy(lo);U.uGn.value.set(...n);U.uGc.value.set(c,cols);U.uGon.value=1;B.fresh=true;B.info={n,c,bytes:W*HH*8*6}}
 return Object.assign(B,{start,able(ready,t){const q=new T.Mesh(pg,visM);let ok=true;const s=new T.Scene();s.add(q);for(const m of[visM,blurM,fillM,sumM]){q.material=m;if(!ready(m,q,pc,s,t))ok=false}if(!ready(ptM,pts,pc,ps,t)||!ready(lampM,lp,pc,ls,t))ok=false;return ok},free(){for(const t of[...V,...S,...X,O,D])t?.dispose();D?.depthTexture?.dispose();lg.dispose();for(const m of[visM,ptM,blurM,fillM,lampM,sumM])m.dispose();pg.dispose()}})}
