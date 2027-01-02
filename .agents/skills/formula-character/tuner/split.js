// 1つの部品を、部位の番号(頂点の _smn.w)ごとに描き分ける。頂点は共用し、三角形の並びだけ分ける。
import * as THREE from 'three';
const C=new WeakMap();
const info=g=>{let c=C.get(g);if(c)return c;const a=g.attributes._smn,I=g.index,b={};if(a&&I){for(let i=0;i<I.count;i+=3){const r=Math.round(a.getW(I.getX(i))*127);(b[r]??=[]).push(I.getX(i),I.getX(i+1),I.getX(i+2))}}C.set(g,c={by:b,ids:Object.keys(b),sub:{},rest:null});return c};
const like=(g,idx)=>{const n=new THREE.BufferGeometry();for(const k in g.attributes)n.setAttribute(k,g.attributes[k]);n.morphAttributes=g.morphAttributes;n.morphTargetsRelative=g.morphTargetsRelative;n.setIndex(new THREE.BufferAttribute(idx,1));return n};
/** この形が持つ部位の番号 */
export const regions=g=>info(g).ids;
/** 部位 r だけの形(使い回す) */
export const only=(g,r)=>{const c=info(g);return c.sub[r]??=like(g,Uint32Array.from(c.by[r]||[]))};
/** 部位 r を抜いた形(使い回す) */
export const drop=(g,r)=>{const c=info(g);return(c.drop??={})[r]??=like(g,Uint32Array.from(c.ids.filter(i=>i!=r).flatMap(i=>c.by[i])))};
/** 部位の集まり out を除いた残りの形。out が無ければ元の形 */
export function rest(g,out){const c=info(g),k=out.join();if(!k)return g;c.rest??={g:like(g,new Uint32Array(g.index.count)),k:''};const q=c.rest;if(q.k!=k){let n=0;for(const r of c.ids)if(!out.includes(r)){q.g.index.array.set(c.by[r],n);n+=c.by[r].length}q.g.index.needsUpdate=true;q.g.setDrawRange(0,n);q.k=k}return q.g}
/** o と同じ骨と場所に置く、形 g の部品 */
export function twin(o,g,m){const s=o.isSkinnedMesh?new THREE.SkinnedMesh(g,m):new THREE.Mesh(g,m);if(o.isSkinnedMesh)s.bind(o.skeleton,o.bindMatrix);else{s.position.copy(o.position);s.quaternion.copy(o.quaternion);s.scale.copy(o.scale)}if(o.morphTargetInfluences){s.morphTargetInfluences=o.morphTargetInfluences;s.morphTargetDictionary=o.morphTargetDictionary}s.frustumCulled=false;s.renderOrder=o.renderOrder;(o.parent||o).add(s);return s}
