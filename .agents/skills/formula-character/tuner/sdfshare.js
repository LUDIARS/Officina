// 共通の SDF。1コマに1回だけ焼いて合わせた SDF を受け取り、どの使い道からも同じ口で読ませる。自分では SDF を組まない。
// 受け取る物(1人ぶん、今のページの look.sd の値そのまま): uSd=距離の画(rg=この段と次の段) uSdK=色の画 uSdO=箱の角[m] uSdV=目の大きさ[m] uSdN=(目の数 x,y,z, 横に並べた数)
// 粗い段(2倍、4倍の目)は update() で1コマに1回だけ作り、全部の使い道で分け合う
import * as THREE from 'three';const v=x=>({value:x}),R_=n=>[...Array(n).keys()];
export const LEVELS=3;
/** 読む式。n=人数。sdL(p,段) 段は 0〜2 の小数(間はまぜない。近い方を使う)。箱の外は箱までの距離(歩きすぎない値)。sdColor(p)=一番近い物の色 */
export const shareGLSL=n=>`precision highp sampler2D;
${R_(n).map(i=>`uniform sampler2D uSs${i}[${LEVELS}],uSk${i};uniform vec3 uSo${i},uSv${i};uniform vec4 uSn${i}[${LEVELS}];
float sdb${i}(vec3 p,int l){vec4 N=uSn${i}[l];vec3 v=uSv${i}*(uSn${i}[0].xyz/N.xyz),g=(p-uSo${i})/v,c=clamp(g,vec3(.5),N.xyz-.5);float o=length((g-c)*v);if(o>.25)return o;float z=c.z-.5,k=floor(z);vec2 q=vec2(mod(k,N.w),floor(k/N.w))*N.xy+c.xy,s;if(l==0)s=textureLod(uSs${i}[0],q/vec2(textureSize(uSs${i}[0],0)),0.).rg;else if(l==1)s=textureLod(uSs${i}[1],q/vec2(textureSize(uSs${i}[1],0)),0.).rg;else s=textureLod(uSs${i}[2],q/vec2(textureSize(uSs${i}[2],0)),0.).rg;float m=mix(s.x,s.y,z-k);return o>0.?max(o,m):m;}`).join('\n')}
float sdL(vec3 p,int l){float d=9.;${R_(n).map(i=>`d=min(d,sdb${i}(p,l));`).join('')}return d;}
/** 目の大きさ[m](段0)。円すいの太さから段を選ぶのに使う */
float sdCell(){return ${n>1?'min(':''}max(uSv0.x,max(uSv0.y,uSv0.z))${n>1?`,max(uSv1.x,uSv1.y))`:''};}
int sdLevel(float r){return clamp(int(floor(log2(max(r/sdCell(),1e-3))+.5)),0,${LEVELS-1});}`;
const FS='void main(){gl_Position=vec4(position.xy,0.,1.);}';
const DOWN=`precision highp float;precision highp sampler2D;uniform sampler2D uS;uniform vec4 uA,uB;out vec4 o;
float f(vec3 g){float z=g.z-.5,k=clamp(floor(z),0.,uA.z-1.);vec2 s=textureLod(uS,(vec2(mod(k,uA.w),floor(k/uA.w))*uA.xy+g.xy)/vec2(textureSize(uS,0)),0.).rg;return mix(s.x,s.y,z-k);}
void main(){vec2 p=gl_FragCoord.xy,t=floor(p/uB.xy);float z=t.y*uB.w+t.x;vec2 c=p-t*uB.xy;vec3 k=uA.xyz/uB.xyz;if(z>=uB.z){o=vec4(.12);return;}vec3 g=vec3(c,z+.5)*k,h=vec3(c,min(z+1.,uB.z-1.)+.5)*k;o=vec4(f(g),f(h),0.,1.);}`; // 8つの目の真ん中を補間で読む = 平均
export function createShare({R,list}){const n=list.length,U={},rts=list.map(()=>[]),sc=new THREE.Scene(),q=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3))),cam=new THREE.Camera(),m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:FS,fragmentShader:DOWN,uniforms:{uS:v(null),uA:v(new THREE.Vector4()),uB:v(new THREE.Vector4())},depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false});q.material=m;q.frustumCulled=false;sc.add(q);
 list.forEach((s,i)=>{U['uSs'+i]=v([]);U['uSn'+i]=v(R_(LEVELS).map(()=>new THREE.Vector4()));U['uSo'+i]=s.uSdO;U['uSv'+i]=s.uSdV;U['uSk'+i]=s.uSdK});let was=NaN;
 return{n,U,mat:m,glsl:shareGLSL(n),/** stamp=SDF を焼き直した回数。同じなら何もしない */update(stamp=NaN){if(stamp===was)return false;was=stamp;const rt=R.getRenderTarget(),ac=R.autoClear;R.autoClear=false;list.forEach((s,i)=>{const N=U['uSn'+i].value,T=U['uSs'+i].value;N[0].copy(s.uSdN.value);T[0]=s.uSd.value;for(let l=1;l<LEVELS;l++){const a=N[l-1],b=N[l];b.set(Math.ceil(a.x/2),Math.ceil(a.y/2),Math.ceil(a.z/2),Math.max(2,Math.round(a.w/1.5)));const w=b.x*b.w,h=b.y*Math.ceil(b.z/b.w);let t=rts[i][l];if(!t||t.width!=w||t.height!=h){t?.dispose();t=rts[i][l]=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false,depthBuffer:false})}m.uniforms.uS.value=T[l-1];m.uniforms.uA.value.copy(a);m.uniforms.uB.value.copy(b);R.setRenderTarget(t);R.render(sc,cam);T[l]=t.texture}});R.setRenderTarget(rt);R.autoClear=ac;return true},free(){rts.flat().forEach(t=>t?.dispose());m.dispose()}}}
