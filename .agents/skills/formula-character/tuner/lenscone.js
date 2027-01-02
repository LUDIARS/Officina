// レンズの採光: ぼけた縁の画素ごとに、レンズの円のどれだけが体に隠れるかを、共通の SDF(sdfshare.js)から数える。数え方は conemarch.js(f値に合わせて、太さと本数を変える)。
// 画面の粒を、止まっている時は8回ためて消し、動かしている間は2回と、広げる時の混ぜ合わせで目立たなくする。sduse.js の一覧の1つで、カメラの「ぼけ」が入の時だけ動く。
import {createShare} from './sdfshare.js';
import {createConeMarch} from './conemarch.js';
import {edgy,squeeze} from './physcam.js';
/** list=SDF を持つ人の look.sd の列、add=足し合わせの材質(lens.js の ADD) */
export function createCone({THREE,R,list,ready,add}){const share=createShare({R,list}),C=createConeMarch({R,share}),key=new THREE.Vector3(0,1,0),z=new THREE.Vector3(),seen=new Set();add.blending=THREE.CustomBlending;add.blendEquation=THREE.AddEquation;add.blendSrc=add.blendDst=THREE.OneFactor;add.transparent=true;
 const stat={w:0,h:0,n:0};
 return{stat,/** 式がそろっているか */able(quad,cam,scene,t){return[C.mat,share.mat,add].map(m=>ready(m,quad,cam,scene,t)).every(x=>x)},
 /** stamp=SDF を組み直した回数。返り値=隠れた割合の画(x) */
 render({C:c,P,cam,w,h,q,quick,tile,rt,draw,A,stamp}){share.update(stamp);const k=Math.min(1,(quick?240:360)/Math.min(w,h)),W=Math.max(16,Math.round(w*k)),H=Math.max(16,Math.round(h*k)),B=16*w/W,near={minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter},lin={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter},t0=rt('c0',Math.ceil(W/16),Math.ceil(H/16)),t1=rt('c1',t0.width,t0.height),o=rt('cm',W,H,near),sum=rt('cs',W,H,lin),U=C.U,u=tile.uniforms;
  u.uT.value=q.texture;u.uSt.value=0;u.uBk.value=B;draw(tile,t0);u.uT.value=t0.texture;u.uSt.value=1;u.uBk.value=h*.08>2*B?4:16;draw(tile,t1);
  const e=edgy(c),sq=squeeze(c),kN=c.aperture/1.4;U.uBl.value.set(c.bladeCount,e,0,0);U.uBr.value.set(c.barrelClipping>0?Math.max(1,kN):1e6,c.barrelClipping*1.2*kN,0);U.uSq.value.set(...sq);U.uZ.value.set(Math.max(.05,P.D-1.3),P.D+1.3,0,0);
  const L={at:()=>cam,fw:z.set(-P.N[0],-P.N[1],-P.N[2]),r:P.R,u:P.U,A,zf:c.focusDistance,px:h/P.t,w},n=quick?2:8;L.r=new THREE.Vector3(...P.R);L.u=new THREE.Vector3(...P.U);Object.assign(stat,{w:W,h:H,n});
  for(let i=0;i<n;i++){C.render(L,o,{mode:1,per:k*1,max:quick?8:16,soft:.12,fr:i,tiles:t1.texture,light:0,key});add.uniforms.uF.value=o.texture;add.uniforms.uW.value=1/n;if(i==0){const a=R.autoClear;R.autoClear=true;R.setClearColor(0,0);draw(add,sum);R.autoClear=a}else draw(add,sum)}
  return sum.texture},free(){share.free();C.free();add.dispose()}}}
