// ビューの中で小物を押して選び、床の上をずらす係。立つ場所を床から選ぶ時にも使う。見え方を回す操作(compare.js)より先に受け取り、小物に当たらなければ何もしない。
/** o={THREE, stage=ビューの枠, ratio(e)=画面の1画素の大きさの比, on()=今使ってよいか, world()=描く係, cam()=今のカメラ, size()=[幅,高さ], clear(x,y)=体が手前にあるか, props()=st.w.p, sel(i), start()=動かし始め, move(i,x,z), end(i), stand()=立つ場所を選んでいるか, stood([x,y,z]), svg=枠の線を出す所} */
export function createGrab(o){const{THREE:T,stage}=o;let d=null,ray=null,dead=false;const v=new T.Vector2(),hit=new T.Vector3(),pl=new T.Plane();ray=new T.Raycaster();
 const at=e=>{const r=stage.getBoundingClientRect(),[w,h]=o.size();return[(e.clientX-r.left)/r.width*w,(e.clientY-r.top)/r.height*h]},aim=([x,y])=>{const[w,h]=o.size();v.set(x/w*2-1,1-y/h*2);ray.setFromCamera(v,o.cam());return ray.ray};
 const stop=e=>{e.stopPropagation();e.preventDefault()};
 const down=e=>{if(dead||e.target?.closest?.('button,input,select,a,.pop,#line'))return;const W=o.world();if(!W)return;if(d){/* 2本目の指: 動かすのをやめ、2本とも見え方の操作にも渡さない */stop(e);return}if(e.button||e.isPrimary===false)return;const p=at(e);
  if(o.stand()){const[w,h]=o.size(),q=W.probe(p[0],p[1],o.cam(),w,h);stop(e);d={none:1,id:e.pointerId};if(q)o.stood(q);return}
  if(!o.on())return;const r=aim(p),h=W.hitProp(r);if(h.i<0||o.front(p[0],p[1],h.d)){return}stop(e);const P=o.props()[h.i],y=r.origin.y+r.direction.y*h.d;/* 当たった高さの水平面の上で動かす。見下ろしていない時は、奥行きが飛ばないよう画面に平行な面にする */
  const flat=Math.abs(r.direction.y)<.12;if(flat){const n=o.cam().getWorldDirection(new T.Vector3());n.y=0;pl.setFromNormalAndCoplanarPoint(n.normalize(),new T.Vector3().copy(r.direction).multiplyScalar(h.d).add(r.origin))}else pl.set(new T.Vector3(0,1,0),-y);
  r.intersectPlane(pl,hit);d={id:e.pointerId,i:h.i,ox:P.x-hit.x,oz:P.z-hit.z,p,go:false};try{stage.setPointerCapture(e.pointerId)}catch{}o.sel(h.i)};
 const move=e=>{if(!d)return;stop(e);if(d.none||e.pointerId!=d.id)return;const p=at(e);if(!d.go){if(Math.hypot(p[0]-d.p[0],p[1]-d.p[1])<4)return;d.go=true;o.start()}const r=aim(p);if(!r.intersectPlane(pl,hit)||hit.distanceTo(r.origin)>60)return;const c=q=>Math.round(q*1000)/1000;o.move(d.i,c(hit.x+d.ox),c(hit.z+d.oz))};
 const up=e=>{if(!d)return;stop(e);if(e.pointerId!=d.id)return;const q=d;d=null;if(!q.none&&q.go)o.end(q.i)};
 const C={capture:true};stage.addEventListener('pointerdown',down,C);stage.addEventListener('pointermove',move,C);stage.addEventListener('pointerup',up,C);stage.addEventListener('pointercancel',up,C);
 const E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]],q=new T.Vector3();
 /** 選んでいる小物に枠を出す。i=-1 で消す */
 const frame=i=>{const s=o.svg,W=o.world(),c=i>=0&&W?.back.visible?W.cornersOf(i):null;if(!c){s.toggleAttribute('hidden',true);s.style.display='none';return}const cam=o.cam(),[w,h]=o.size(),P=c.map(a=>{q.fromArray(a).applyMatrix4(cam.matrixWorldInverse);if(q.z>-cam.near)return null;q.applyMatrix4(cam.projectionMatrix);return[(q.x+1)/2*w,(1-q.y)/2*h]});s.toggleAttribute('hidden',false);s.style.display='';s.setAttribute('viewBox',`0 0 ${w} ${h}`);s.firstElementChild.setAttribute('d',E.filter(([a,b])=>P[a]&&P[b]).map(([a,b])=>`M${P[a].map(v=>v.toFixed(1))}L${P[b].map(v=>v.toFixed(1))}`).join(''))};
 return{frame,get busy(){return!!d?.go},free(){dead=true;for(const[k,f]of[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up]])stage.removeEventListener(k,f,C)}}}
