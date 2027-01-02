// 番号の印。見比べ方や左右の中身に関係なく、画面の一番上に出す。三面図の上では絵の印の場所、それ以外ではモデルの部位に付いて動く。
const near=27;
/** layer=印を入れる要素。get: {parts(), color(p), dark(p), sel(), sheet()=Map(番号→[x,y]) か null, onSheet(x)=そこに三面図が見えているか, S()=舞台, rid(p), mat(p), area(), project(点), view()=[右,見る向き], ratio} */
export function createMarks(layer,get){let els={},at={},key='',hid=new Set(),pos=[],S0=null;
 function build(){els={};layer.replaceChildren(...get.parts().map(p=>{const b=document.createElement('b'),s=document.createElement('span');s.textContent=p.n;b.append(s);b.dataset.n=p.n;b.style.background=get.color(p);if(get.dark(p))b.className='dk';return els[p.n]=b}));key='';hid.clear();at={}}
 /** 形が変わったら、付ける頂点を取り直す */
 const reset=()=>{at={}};
 const mirror=(p,a)=>[-a[0],a[1],a[2]];
 /** 印を置ける所の候補: 三面図の印(正面、横、後ろ)から取った所、無ければ部位の代表の場所とその左右反対 */
 const spots=(S,p)=>at[p.n]??=(()=>{const L=[],no=get.no(p);for(const[q,d]of get.sheets(p)){const a=S.anchor(q,no,p.mat,d);if(a)L.push([a,d])}const r=p.ref||p.at,a=S.anchor(r,no,p.mat);L.push([a,p.dir,p.at]);if(Math.abs(r[0])>.02)L.push([S.anchor(mirror(p,r),no,p.mat),mirror(p,p.dir),mirror(p,p.at)]);return L})();
 const face=f=>{const V=get.view();return(f[3]*V[0]+f[4]*V[1]+f[5]*V[2])/(Math.hypot(f[3],f[4],f[5])||1)};
 const now=(S,[a,d,q])=>(a&&S.follow(a,d))||(q?[...q,...d]:null);
 /** 今の印の場所を決めて置く。隠れ具合は、最後に止まった時の物を使う */
 function place(){const S=get.S(),[w,h]=get.area(),sh=get.sheet(),sel=get.sel(),out=[];if(S!==S0){S0=S;at={}}
  for(const p of get.parts()){const e=els[p.n];if(!e)continue;let q=sh?.get(p.n),o=1;if(q&&!get.onSheet(q[0])&&S)q=null;
   if(!q&&S&&!get.gone(p)){for(const k of spots(S,p)){const f=now(S,k);if(!f)continue;const c=face(f),v=c>.12?1:c>-.02?.45:0;if(v&&(!q||v>o)){q=get.project(f);o=v;if(v==1)break}}
    if(q&&hid.has(p.n)&&p.n!=sel)q=null}
   if(!q||q[0]<-8||q[1]<-8||q[0]>w+8||q[1]>h+8){e.hidden=true;continue}out.push([p.n,q[0],q[1],o])}
  const on=[];pos=[];for(const[n,x,y,o]of out.sort((a,b)=>(b[0]==sel)-(a[0]==sel)||b[3]-a[3]||a[0]-b[0])){const e=els[n],ok=n==sel||!on.some(q=>Math.hypot(q[0]-x,q[1]-y)<near);if(ok)on.push([x,y]);e.hidden=false;e.classList.toggle('dot',!ok);e.classList.toggle('on',n==sel);e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;e.style.opacity=o<1?o:'';pos.push([n,x,y])}}
 /** ほかの部位に隠れている印を調べる(止まっている時だけ) */
 function look(){const S=get.S();if(!S)return;if(S!==S0){S0=S;at={}}const[w,h]=get.area(),m=S.who(w,h);hid=new Set();for(const p of get.parts()){if(get.gone(p))continue;let seen=false;for(const k of spots(S,p)){const f=now(S,k);if(!f||face(f)<-.02)continue;const[x,y]=get.project(f),no=get.no(p),r=Math.ceil(5*m.k)+1;for(let j=-r;j<=r&&!seen;j++)for(let i=-r;i<=r;i++){const X=Math.round(x*m.k)+i,Y=Math.round(y*m.k)+j;if(X<0||Y<0||X>=m.W||Y>=m.H)continue;const q=m.at(X/m.k,Y/m.k);if(q&&(q[1]?q[1]==no||+get.rid(p)==q[1]:q[0]==p.mat)){seen=true;break}}if(seen)break}if(!seen&&p.mat!='lens'&&p.mat!='glasses')hid.add(p.n)}}
 /** 押した所の印 */
 const hit=(x,y,r)=>{let b=null,d=r;for(const[n,a,c]of pos){const e=Math.hypot(a-x,c-y);if(e<d){d=e;b=n}}return b};
 return{build,reset,place,look,hit,get pos(){return pos},get hid(){return hid}}}
