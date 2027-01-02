// 数式の眼鏡のレンズの直し。レンズは2つの輪だけでできた浅い円すいで、まん中の輪の面の向きが角度ごとに違い、映り込みがまん中から放射状に割れて見えた。
// まん中の輪を1点に寄せ(小さな穴もふさがる)、面の向きを平均にそろえる。ふちの輪、頂点の数、三角、骨は変えない。formula/ は書き換えない。
import {Piece} from '../scripts/formkit/mesh.js';
const finish=Piece.prototype.finish;
Piece.prototype.finish=function(...a){const r=finish.apply(this,a);if(r.name=='lens'&&r.pos.length/3%4==0){const n=r.pos.length/12;for(let s=0;s<2;s++)smooth(r,s*2*n,n)}return r};
function smooth(r,at,n){const avg=(A,k)=>{const o=[0,0,0];for(let i=at;i<at+n-1;i++)for(let j=0;j<3;j++)o[j]+=A[i*3+j]/(n-1);if(k){const l=Math.hypot(...o)||1;for(let j=0;j<3;j++)o[j]/=l}return o},p=avg(r.pos),q=avg(r.nor,1);for(let i=at;i<at+n;i++)for(let j=0;j<3;j++){r.pos[i*3+j]=p[j];r.nor[i*3+j]=q[j]}}
