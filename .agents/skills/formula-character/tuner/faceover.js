// 顔の絵を1枚で持たないモデル(見本など)の、目と口の差し替え。face.js の絵を、正面から写す向きで顔の色に重ねる(影や光は顔と同じに付く)。元の目と口の部品は、その間だけ隠す。
import * as THREE from 'three';
import {FACE0,sameEye,sameMouth} from './shape.js';
import {twin} from './split.js';
/** set.face = {map:0, mouth:口の大きさの倍率, eyeHalf:目の幅の半分 [m], mouthAt:[0,口の高さ px], colors}、set.eye = 目の中心 [m] */
export function createFace({set,look,F}){
 const M=look.meshes.find(m=>m.name=='face'),p0=F.eyeP(FACE0,1),S=p0.gap/set.eye[0],Z=set.face.eyeHalf*S/p0.w,tx={};let key='',bare=false;
 // 画素 = 1024 + S*x, p0.ey - S*(y - 目の高さ)
 look.overlay(null,[S/2048,.5,-S/2048,(p0.ey+S*set.eye[1])/2048]);
 const tex=rough=>{const n=rough?1024:2048;if(tx[n])return tx[n];const c=document.createElement('canvas');c.width=c.height=n;const t=tx[n]=new THREE.CanvasTexture(c);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=rough?1:8;t.premultiplyAlpha=false;return t};
 const skin='#'+M.base.getHexString();
 function patch(g,x,y,rx,ry,c=skin,a='ff'){const k=g.createRadialGradient(0,0,0,0,0,1);k.addColorStop(0,c+a);k.addColorStop(.78,c+a);k.addColorStop(1,c+'00');g.save();g.translate(x,y);g.scale(rx,ry);g.fillStyle=k;g.beginPath();g.arc(0,0,1,0,7);g.fill();g.restore()}
 function draw(f,rough){const eye=!sameEye(f,FACE0),mouth=!sameMouth(f,FACE0),b=f.c?.blush??1,k=eye||mouth||b!=1?JSON.stringify(f)+(rough?'~':''):'';if(k==key)return;key=k;
  look.show(['iris','eyewhite'],!eye);socket(eye);look.show(['mouth'],!mouth);lids(eye);if(!k)return look.overlay(null);
  f={...f,c:{...set.face.colors,...f.c}};const t=tex(rough),n=t.image.width,g=t.image.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,n,n);g.setTransform(n/2048,0,0,n/2048,0,0);
  if(b>1)for(const s of[-1,1])patch(g,1024+s*p0.gap*1.18,p0.ey+235*Z,125*Z,75*Z,'#f08a80',Math.round((b-1)*.35*255).toString(16).padStart(2,'0'));
  if(eye)for(const s of[-1,1]){const x=1024+s*p0.gap;g.save();g.translate(x,p0.ey);g.scale(Z,Z);g.translate(-x,-p0.ey);patch(g,x,p0.ey-25,240,225);F.drawEye(g,F.eyeP(f,s),s,F.colorP(f));g.restore()}
  if(mouth){const y=set.face.mouthAt[1],z=set.face.mouth;g.save();g.translate(1024,y);g.scale(z,z);g.translate(-1024,-F.MOUTH0.my);patch(g,1024,F.MOUTH0.my+10,150,80);F.drawFace(g,f,{skin:false,eyes:false});g.restore()}
  t.needsUpdate=true;look.overlay(t)}
 /** まつ毛と眉は目の絵に入っているので、元の線は形ごと外す */
 const L=look.meshes.find(m=>m.name=='lash'),g0=L?.geo,none=()=>{const q=new THREE.BufferGeometry();for(const k in g0.attributes)q.setAttribute(k,g0.attributes[k]);q.setIndex([]);return q};
 function lids(on){if(L&&on!=bare){bare=on;look.reshape('lash',on?none():g0)}}
 // 顔の目の所は穴になっている。白目の面を、顔の一部(向きはまわりの顔に合わせる)として張って埋める
 let fill=null;function socket(on){if(!on)return look.hold(fill?.part,true);if(!fill){const W=look.meshes.find(m=>m.name=='eyewhite');if(!W)return;const a=W.geo.attributes,b=M.geo.attributes,n=a.position.count,g=new THREE.BufferGeometry();for(const k in a)g.setAttribute(k,a[k]);const E=new Float32Array(n*3),cx=set.face.eyeC,N=new Float32Array(n*3),Q=new Int8Array(n*4),rid=b._smn.getW(0),v=[0,0,0],m=b.position.count;
   for(let i=0;i<n;i++){const x=a.position.getX(i),y=a.position.getY(i),s=x<0?-1:1;E[i*3]=s*cx[0]+(x-s*cx[0])*1.1;E[i*3+1]=cx[1]+(y-cx[1])*1.14;E[i*3+2]=a.position.getZ(i)-.0006;v.fill(0);for(let j=0;j<m;j++){if(b.position.getZ(j)<0)continue;const d=(b.position.getX(j)-x)**2+(b.position.getY(j)-y)**2;if(d>.0016)continue;const w=Math.exp(-d/.0003);v[0]+=b._smn.getX(j)*w;v[1]+=b._smn.getY(j)*w;v[2]+=Math.max(.05,b._smn.getZ(j))*w}const l=Math.hypot(...v)||1;for(let k=0;k<3;k++){N[i*3+k]=v[k]/l;Q[i*4+k]=Math.round(v[k]/l*127)}Q[i*4+3]=Math.round(rid*127)}
   g.setAttribute('position',new THREE.BufferAttribute(E,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('_smn',new THREE.BufferAttribute(Q,4,true));g.setIndex(W.geo.index);const o=twin(M.o,g,new THREE.MeshBasicMaterial());look.add(o,'face',{...M.e,line:undefined},M.map);fill={part:look.meshes.at(-1)}}look.hold(fill.part,false)}
 return{set:draw,free(){Object.values(tx).forEach(t=>t.dispose())}}}
