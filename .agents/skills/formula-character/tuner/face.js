// 顔を描く式。座標は v5 の顔の画像(2048×2048)そのまま。ページと書き出しの道具が同じこのファイルを使う。
(function(root){
'use strict';
const CX=1024,TAU=Math.PI*2;
// ---- 目の初期値 =「今の少女V」----
const EYE0={gap:333,ey:1275,w:175,tilt:80,up:46,upx:.45,rnd:.36,dn:146,dnx:.44,
 lt:50,li:5,lp:1.1,n:2,tl:40,td:1,tb:.42,iw:1,od:0,bn:0,bl:26,
 cr:1,ch:92,lo:1,lg:20,
 ir:125,iq:1.152,ix:4,gz:0,iy:0,cv:.215,ps:.5,pq:1.15,pk:.65,ray:0,
 hs:0,hn:2,hx:-.352,hy:-.326,hr:.272,hr2:.144,
 by:0,ba:0,bt:1,bc:1,bl2:1,bx:0};
const MOUTH0={mx:0,my:1752,mw:94.5,mc:26,ma:0,mo:0,mq:.45,mv:0,ml:9,mk:1,ms:1,mg:52,te:0,tb2:0,tg:0,fg:0,to:0,tp:0,tx:0};
const COLOR0={iris:'#a13c5d',lash:'#3c1526',brow:'#b596a4',line:'#a55c58',inn:'#8c3a47',tongue:'#e88b8e',blush:1};
// ---- ベース。分類と考え方だけを参考にし、形は自分で決めた数字 ----
const EYES=[
 {id:'now2',n:'今の少女V',d:'いまモデルに入っている目。いつでもここへ戻れます。',p:{tilt:51,up:30,upx:0.5,rnd:0.8,dn:103,dnx:0.5,lt:40,lp:0.8,li:7,tl:36,td:-8,cv:0.33,ir:82,hr:0.31,od:0.4,bn:1,bl:20,bc:0.65,ch:33,bl2:0.86,bt:0.95,bx:-2,by:74,cr:0.5,ey:1274,gap:310,hn:3,hs:4,hx:-0.37,iq:1.24,pk:0.48,ray:0.28,w:152}},
 {id:'now',n:'前の少女V',d:'直線でつり上がる、きりっとした前の目。',p:{}},
 {id:'tsuri',n:'つり目',d:'勝ち気で強い。怒って見えたら眉の内側を上げます。',p:{tilt:96,up:82,upx:.5,rnd:.8,dn:112,dnx:.42,lt:44,lp:1.3,tl:54,td:24,tb:.9,od:.2,cv:.17,ir:122,ba:5}},
 {id:'tare',n:'たれ目',d:'穏やかで優しい。眠そうなら上まぶたの真ん中を上げます。',p:{tilt:-34,up:104,upx:.42,rnd:1,dn:96,dnx:.6,lt:36,lp:.9,li:9,iw:0,tl:44,td:-20,tb:.5,od:.5,bn:2,bl:22,cv:.16,ir:126,ba:-8,by:-4}},
 {id:'maru',n:'丸目',d:'幼く親しみやすい。幼すぎたら縦を少し縮めます。',p:{w:166,tilt:16,up:128,upx:.48,rnd:1,dn:118,dnx:.5,lt:32,lp:.8,li:10,iw:0,tl:32,td:10,tb:.8,od:.5,bn:3,bl:20,cv:.1,ir:130,ps:.52,hr:.31,hr2:.17,by:-16,bc:1.3}},
 {id:'kire',n:'切れ長',d:'落ち着いて威厳がある。横に長く、瞳は小さめ。',p:{w:200,gap:338,tilt:58,up:58,upx:.5,rnd:.85,dn:66,dnx:.46,lt:34,lp:1.4,li:6,tl:46,td:12,n:1,cv:.24,ir:104,ps:.46,hr:.2,hr2:.1,ba:4,bc:.7,ch:66}},
 {id:'jito',n:'ジト目',d:'あきれた、疑う感じ。上まぶたを平らに下ろします。',p:{tilt:4,up:20,upx:.5,rnd:.35,dn:128,dnx:.5,lt:34,lp:.5,li:8,tl:34,td:-4,n:2,cv:.4,ir:124,lo:1.2,ch:60,hr:.2,hr2:.11,bc:.3,by:10}},
 {id:'rin',n:'凛とした目',d:'真面目で涼しげ。横を伸ばし、目尻を細く上げます。',p:{w:188,tilt:70,up:78,upx:.46,rnd:.75,dn:94,dnx:.42,lt:38,lp:1.35,tl:60,td:18,tb:.7,cv:.2,ir:116,hr:.24,hr2:.12,bc:.8,ba:3,ch:78}},
 {id:'otona',n:'大人の目',d:'化粧をした大人っぽさ。細長く、まつ毛を多めに。',p:{w:194,tilt:48,up:74,upx:.55,rnd:.9,dn:80,dnx:.5,lt:46,lp:1.1,n:4,tl:54,td:20,tb:.9,od:.6,bn:3,bl:24,cr:1.5,cv:.24,ir:108,ps:.46,hr:.22,ch:70}},
 {id:'nemu',n:'物静かな目',d:'まぶたが降りた、おとなしい目。感情を読ませません。',p:{tilt:14,up:52,upx:.5,rnd:.8,dn:124,dnx:.5,lt:40,lp:.8,li:7,tl:36,td:-8,cv:.33,ir:124,hr:.22,od:.4,bn:1,bl:20,bc:.6,ch:74}},
 {id:'tsubu',n:'つぶらな瞳',d:'小さくくりっとして温和。白目はほとんど見せません。',p:{w:122,gap:322,tilt:4,up:106,upx:.5,rnd:1,dn:104,dnx:.5,lt:20,lp:.5,li:12,n:0,tl:12,td:-10,iw:0,cv:.06,ir:110,iq:1.14,ps:.66,pk:.8,hr:.3,hr2:.15,cr:.5,ch:56,lo:0,by:6,bl2:.8}},
];
const MOUTHS=[
 {id:'now2',n:'今の少女V',d:'いまモデルに入っている口。いつでもここへ戻れます。',p:{ma:6,mc:7,ml:9.5,mv:6,mw:89,my:1740}},
 {id:'now',n:'前の少女V',d:'口角を上げた、前のほほえみ。',p:{}},
 {id:'hohoemi',n:'閉じた微笑み',d:'口角をしっかり上げた、やわらかい笑み。',p:{mw:108,mc:40,ml:9,mk:.6}},
 {id:'ichi',n:'真一文字',d:'まじめ、緊張。感情を抑えた口。',p:{mw:70,mc:0,mk:.5,ms:.8}},
 {id:'he',n:'への字',d:'不満、がまん。口角を下げます。',p:{mw:74,mc:-24,mk:.15,my:1742,ms:1.2,mg:46}},
 {id:'kobiraki',n:'小さく開く',d:'話しかけ、はっとした時。',p:{mw:50,mc:5,mo:34,mq:.62,my:1738,to:.35,ms:.8,mg:30}},
 {id:'warai',n:'大きく笑う',d:'口を大きく開けた笑い。上の歯を少し見せます。',p:{mw:112,mc:14,mo:92,mq:.66,my:1722,te:.2,to:.42,ms:.5,mg:26}},
 {id:'omega',n:'ω',d:'いたずらっぽい猫の口。',p:{mw:66,mc:4,mv:20,mk:0,ms:.5,my:1738,mg:44}},
 {id:'subome',n:'すぼめ',d:'小さな「お」の口。驚き、口笛。',p:{mw:24,mc:-20,mo:42,mq:1,my:1728,ms:.8,mg:26,ml:8}},
 {id:'ha',n:'歯を見せる',d:'にっと食いしばる笑い。',p:{mw:104,mc:22,mo:40,mq:.8,my:1732,te:1,tg:1,ms:.6,mg:30}},
 {id:'pero',n:'舌を出す',d:'口の端から舌をのぞかせます。',p:{mw:84,mc:24,tp:.8,tx:.32,mk:0,ms:0}},
 {id:'niyari',n:'片側で笑う',d:'片方の口角だけ上げた、不敵な笑み。',p:{mw:84,mc:6,ma:26,mk:.3,ms:.8}},
 {id:'yaeba',n:'八重歯',d:'開けた笑いに、とがった歯をひとつ。',p:{mw:92,mc:16,mo:58,mq:.66,my:1730,te:.14,fg:1,to:.4,ms:.5,mg:26}},
];
const byId=(a,i)=>a.find(b=>b.id===i)||a[0];
// ---- 色 ----
const rgb=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));
const hex=a=>'#'+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const rgba=(h,a)=>{const c=rgb(h);return`rgba(${c[0]},${c[1]},${c[2]},${a})`};
function hsl(h){let[r,g,b]=rgb(h).map(v=>v/255);const M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2,d=M-m;if(!d)return[0,0,l];
 return[((M===r?(g-b)/d+6:M===g?(b-r)/d+2:(r-g)/d+4)%6)/6,d/(1-Math.abs(2*l-1)),l]}
function unhsl(h,s,l){h=((h%1)+1)%1*12;const a=s*Math.min(l,1-l);return hex([0,8,4].map(n=>{const k=(n+h)%12;return 255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))}))}
// 瞳の色を1つ選ぶと、今の瞳の濃淡の関係を保ったまま全体の色をずらす
function shifter(pick){if(pick.toLowerCase()===COLOR0.iris)return c=>c;const a=hsl(COLOR0.iris),b=hsl(pick),ds=b[1]/a[1],g=Math.log(Math.max(.03,Math.min(.97,b[2])))/Math.log(a[2]);
 return c=>{const q=hsl(c);return unhsl(q[0]+b[0]-a[0],Math.min(1,q[1]*ds),Math.pow(q[2],g))}}
// ---- 曲線 ----
const lerp=(a,b,t)=>a+(b-a)*t,mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
const bez=(a,b,c,d,t)=>{const u=1-t,k=[u*u*u,3*u*u*t,3*u*t*t,t*t*t];return[0,1].map(i=>k[0]*a[i]+k[1]*b[i]+k[2]*c[i]+k[3]*d[i])};
const N=26;
// I→P→O を通る線。r=0 で直線、1 で弧
function lid(I,P,O,r,end,slope){const out=[],seg=(a,b,c1,c2,from)=>{for(let i=from;i<=N;i++)out.push(bez(a,mix(mix(a,b,1/3),c1,r),mix(mix(a,b,2/3),c2,r),b,i/N))};
 const m=(O[1]-I[1])/(O[0]-I[0])*slope,a=P[0]-I[0],b=O[0]-P[0];
 seg(I,P,[I[0]+a*end,I[1]+(P[1]-I[1])*.6],[P[0]-a*.5,P[1]-a*.5*m],0);
 seg(P,O,[P[0]+b*.5,P[1]+b*.5*m],[O[0]-b*end,O[1]-(O[1]-P[1])*.6],1);
 for(let k=0;k<Math.round(10*(1-r));k++){const q=out.map(v=>v.slice());for(let i=1;i<q.length-1;i++)for(const j of[0,1])out[i][j]=(q[i-1][j]+2*q[i][j]+q[i+1][j])/4}
 return out}
const atX=(c,x)=>{const s=c[0][0]<c[c.length-1][0]?1:-1;for(let i=1;i<c.length;i++)if((c[i][0]-x)*s>=0){const a=c[i-1],b=c[i],t=(x-a[0])/((b[0]-a[0])||1e-6);return lerp(a[1],b[1],Math.max(0,Math.min(1,t)))}return c[c.length-1][1]};
const normal=(c,i)=>{const a=c[Math.max(0,i-1)],b=c[Math.min(c.length-1,i+1)],x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y)||1;return[y/l,-x/l]};// 左から右へ進む線の上側
const arc3=(a,b,c,n)=>{// 3点を通る放物線(横位置は単調)
 const out=[];for(let i=0;i<=n;i++){const x=lerp(a[0],c[0],i/n),L=(p,q,r)=>p[1]*(x-q[0])*(x-r[0])/((p[0]-q[0])*(p[0]-r[0]));out.push([x,L(a,b,c)+L(b,a,c)+L(c,a,b)])}return out};
const poly=(g,c)=>{g.beginPath();c.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]))};
function ribbon(g,c,wf,col){const u=[],d=[],n=c.length-1;c.forEach((p,i)=>{const m=normal(c,i),w=wf(i/n)/2;u.push([p[0]+m[0]*w,p[1]+m[1]*w]);d.push([p[0]-m[0]*w,p[1]-m[1]*w])});
 g.fillStyle=col;poly(g,u.concat(d.reverse()));g.closePath();g.fill();for(const[i,t]of[[0,0],[n,1]]){g.beginPath();g.arc(c[i][0],c[i][1],Math.max(.1,wf(t)/2),0,TAU);g.fill()}}
// ---- 目の骨組み(顔の中心から外向きが + の座標) ----
function eyeGeo(p){const I=[p.gap-p.w,p.ey+p.tilt/2],O=[p.gap+p.w,p.ey-p.tilt/2],ch=t=>mix(I,O,t),a=ch(p.upx),b=ch(p.dnx),P=[a[0],a[1]-p.up],Q=[b[0],b[1]+p.dn];
 const U=lid(I,P,O,p.rnd,.14,.6),D=lid(I,Q,O,1,.02,.2);
 const ix=p.gap+p.ix,ry=p.ir*p.iq;return{I,O,P,Q,U,D,ch,ix,ry,ly:atX(U,ix)}}
const irisAt=(p,G,s)=>{const x=G.ix+p.gz*s;return[x,atX(G.U,Math.max(G.I[0],Math.min(G.O[0],x)))+G.ry-2*G.ry*p.cv+p.iy]};
const browPts=p=>{const c=[382.5+p.bx,1012+p.by],r=-p.ba*Math.PI/180,R=(x,y)=>[c[0]+x*Math.cos(r)-y*Math.sin(r),c[1]+x*Math.sin(r)+y*Math.cos(r)];
 return[R(-181.5*p.bl2,6),R(13.5*p.bl2,-19*p.bc+(1-p.bc)*0),R(181.5*p.bl2,-5)]};
const spike=(g,a,b,t)=>{const m=mix(a,b,.5);g.beginPath();g.moveTo(a[0],a[1]);g.quadraticCurveTo(lerp(m[0],t[0],.35)+(a[0]-m[0])*.3,lerp(m[1],t[1],.35)+(a[1]-m[1])*.3,t[0],t[1]);g.quadraticCurveTo(lerp(m[0],t[0],.35)+(b[0]-m[0])*.6,lerp(m[1],t[1],.35)+(b[1]-m[1])*.6,b[0],b[1]);g.closePath();g.fill()};
function highlight(g,shape,x,y,rx,ry){g.beginPath();
 if(shape===1){const k=rx*.3;g.moveTo(x-rx+k,y-ry);g.lineTo(x+rx,y-ry*.86);g.lineTo(x+rx*.94,y+ry*.9);g.lineTo(x-rx,y+ry);g.lineTo(x-rx,y-ry+k);g.closePath()}
 else if(shape===2){for(let i=0;i<8;i++){const a=i*Math.PI/4-Math.PI/2,r=i%2?.4:1.25;g[i?'lineTo':'moveTo'](x+Math.cos(a)*rx*r,y+Math.sin(a)*ry*r)}g.closePath()}
 else if(shape===3){g.moveTo(x,y-ry*1.25);g.bezierCurveTo(x+rx*.5,y-ry*.5,x+rx,y,x+rx,y+ry*.35);g.ellipse(x,y+ry*.35,rx,ry*.75,0,0,Math.PI);g.bezierCurveTo(x-rx,y,x-rx*.5,y-ry*.5,x,y-ry*1.25)}
 else if(shape===4)g.ellipse(x,y,rx*.72,ry*1.25,.5,0,TAU);
 else g.ellipse(x,y,rx,ry,0,0,TAU);g.fill()}
const IRIS=[[0,'#57193a'],[.236,'#692244'],[.361,'#832a4e'],[.486,'#a13c5d'],[.611,'#c95773'],[.73,'#de7689'],[.82,'#eb9ba4'],[1,'#f6b9ba']];
function drawEye(g,p,s,c){ // s=+1 画面右の目、-1 画面左の目
 const G=eyeGeo(p),{I,O,U,D}=G,sh=shifter(c.iris),[ix,iy]=irisAt(p,G,s),rx=p.ir,ry=G.ry;
 g.save();g.translate(CX,0);g.scale(s,1);g.lineJoin='round';g.lineCap='round';
 const white=U.concat(D.slice().reverse());
 // 白目と影
 g.save();poly(g,white);g.closePath();g.clip();g.fillStyle='#fffaf8';g.fill();
 const K=26,sd=Math.min(95,(p.up+p.dn)*.5);g.strokeStyle='#c5b4bd';poly(g,U);for(let k=1;k<=K;k++){g.globalAlpha=Math.min(1,(1/K)/(1-(k-1)/K));g.lineWidth=Math.max(1,2*sd*(1-(k-1)/K));if(k<K)g.stroke()}g.globalAlpha=1;
 // 瞳
 g.save();g.translate(ix,iy);g.scale(rx,ry);
 let gr=g.createLinearGradient(0,-1,0,1);for(const[t,h]of IRIS)gr.addColorStop(t,sh(h));g.fillStyle=gr;g.beginPath();g.arc(0,0,1,0,TAU);g.fill();
 gr=g.createRadialGradient(0,.93,0,0,.93,.72);const lt=sh('#fdd5cf');gr.addColorStop(0,rgba(lt,1));gr.addColorStop(.3,rgba(lt,.55));gr.addColorStop(1,rgba(lt,0));g.fillStyle=gr;g.beginPath();g.arc(0,0,1,0,TAU);g.fill();
 if(p.ray>0){g.strokeStyle=rgba(sh('#f6b9ba'),.5*p.ray);for(let i=0;i<22;i++){const a=i/22*TAU+.07,r0=p.ps*.95,r1=.86-(i%3)*.08;g.lineWidth=i%2?.018:.03;g.beginPath();g.moveTo(Math.cos(a)*r0,Math.sin(a)*r0);g.lineTo(Math.cos(a)*r1,Math.sin(a)*r1);g.stroke()}}
 // 瞳孔
 g.save();g.scale(p.ps,p.ps*p.pq);gr=g.createRadialGradient(0,0,0,0,0,1);const pc=sh('#4a1031');gr.addColorStop(0,rgba(pc,1));gr.addColorStop(Math.min(.98,p.pk),rgba(pc,1));gr.addColorStop(1,rgba(pc,0));g.fillStyle=gr;g.beginPath();g.arc(0,0,1,0,TAU);g.fill();g.restore();
 gr=g.createRadialGradient(0,.93,0,0,.93,.72);gr.addColorStop(0,rgba(lt,.9));gr.addColorStop(.45,rgba(lt,.55));gr.addColorStop(1,rgba(lt,0));g.fillStyle=gr;g.beginPath();g.arc(0,0,1,0,TAU);g.fill();
 g.restore();
 g.strokeStyle=sh('#5b1d3e');g.lineWidth=rx*.076;g.beginPath();g.ellipse(ix,iy,rx-g.lineWidth/2,ry-g.lineWidth/2,0,0,TAU);g.stroke();
 // 光。左右とも同じ側から当てる
 if(p.hn>0){g.save();g.beginPath();g.ellipse(ix,iy,rx*1.02,ry*1.02,0,0,TAU);g.clip();g.translate(ix,iy);g.scale(s,1);g.fillStyle='#fff';const r=p.hr*rx;highlight(g,p.hs,p.hx*rx,p.hy*ry,r,r*1.03);
  if(p.hn>1){g.globalAlpha=.9;const q=p.hr2*rx;highlight(g,p.hs===4?4:p.hs===1?1:0,-p.hx*1.11*rx,-p.hy*1.2*ry,q,q*1.1)}
  if(p.hn>2){g.globalAlpha=.85;const q=p.hr2*rx*.5;highlight(g,0,p.hx*.9*rx,-p.hy*.95*ry,q,q)}g.restore()}
 g.restore();
 // 二重と下まぶた
 if(p.cr>0){const q=[.125,.565,.99].map((t,i)=>{const x=lerp(I[0],O[0],t);return[x,Math.min(atX(U,x),G.P[1]+62)-p.ch*[1.15,1,.76][i]]}),m=(q[0][1]+q[2][1])/2;if(q[1][1]>m-6)q[1][1]=m-6;ribbon(g,arc3(q[0],q[1],q[2],30),t=>(1.5+6*Math.sin(Math.PI*Math.pow(t,.8)))*p.cr,'#c48a86')}
 if(p.lo>0){const q=[];for(let i=0;i<=20;i++){const x=lerp(I[0],O[0],lerp(.365,.9,i/20));q.push([x,atX(D,x)+p.lg*(1+.9*Math.pow(i/20,2))])}ribbon(g,arc3(q[0],q[9],q[20],24),t=>(3+4.5*Math.sin(Math.PI*Math.pow(t,.8)))*p.lo,'#c48a86')}
 // 上まつ毛
 g.fillStyle=c.lash;const n=U.length-1,L=[],th=t=>p.li+(p.lt-p.li)*Math.pow(t,p.lp);
 const T=U.map((v,i)=>{const t=(v[0]-I[0])/(O[0]-I[0]),m=normal(U,i),k=th(Math.max(0,t)),f=Math.min(1,t*1.2);return[v[0]+m[0]*k*(1-f*.8),v[1]-k*lerp(-m[1],1,f)]});
 const A=T[n],dir=(d,l)=>{const a=d*Math.PI/180;return[Math.cos(a)*l,-Math.sin(a)*l]},plus=(a,b)=>[a[0]+b[0],a[1]+b[1]];
 g.beginPath();U.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));
 if(p.n<=1){const t=plus(mix(O,A,.55),dir(p.td,p.tl));g.quadraticCurveTo(lerp(O[0],t[0],.5),lerp(O[1],t[1],.3),t[0],t[1]);g.quadraticCurveTo(lerp(A[0],t[0],.45),lerp(A[1],t[1],.3),A[0],A[1])}
 else{const t2=plus(mix(O,A,.3),dir(p.td,p.tl)),t1=plus(A,dir(p.td*1.1,p.tl*p.tb)),nt=plus(mix(O,A,.43),dir(p.td,-p.tl*.27));
  g.lineTo(t2[0],t2[1]);g.quadraticCurveTo(lerp(nt[0],t2[0],.25),lerp(nt[1],t2[1],.12)+3,nt[0],nt[1]);g.quadraticCurveTo(lerp(nt[0],t1[0],.15),lerp(nt[1],t1[1],.45),t1[0],t1[1]);g.lineTo(A[0],A[1])}
 for(let i=n;i>=0;i--)g.lineTo(T[i][0],T[i][1]);g.closePath();g.fill();
 for(let k=0;k<p.n-2;k++){const i=n-3-k*5,a=T[Math.max(2,i-2)],b=T[Math.max(3,i+2)];spike(g,a,b,plus(mix(a,b,.6),dir(p.td+24+k*12,p.tl*(.62-k*.08))))}
 if(p.iw>0){const k=Math.min(8,Math.round(n*.14)),e=mix(U[k],T[k],.5);ribbon(g,[0,.5,1].map(t=>[lerp(I[0]-12,e[0],t),lerp(Math.min(e[1]-3,I[1]-26),e[1],t)+Math.sin(Math.PI*t)*3]),t=>.4+4*t*p.iw,c.lash)}
 // 目尻から下へ回る線、下まつ毛
 const dn=D.length-1;
 if(p.od>0){const m=Math.max(3,Math.round(dn*.5*p.od)),q=[];for(let i=0;i<=m;i++)q.push(D[dn-i]);ribbon(g,q,t=>lerp(Math.min(16,p.lt*.34),1,t),c.lash)}
 for(let k=0;k<p.bn;k++){const r=Math.max(.3,p.od)*.5*(k+.55)/p.bn,v=D[Math.round(dn*(1-r))],w=4.5;spike(g,[v[0]-w,v[1]-w*.8],[v[0]-w*.4,v[1]+w*1.3],[v[0]+p.bl*(1-k*.14),v[1]+p.bl*(.42+k*.24)])}
 // 眉
 const b=browPts(p);if(p.bt>0)ribbon(g,arc3(b[0],b[1],b[2],30),t=>(t<.55?lerp(4,12,Math.sin(t/.55*Math.PI/2)):lerp(4.5,12,Math.cos((t-.55)/.45*Math.PI/2)))*p.bt,c.brow);
 g.restore()}
// ---- 口 ----
function mouthGeo(m){const x0=CX+m.mx,A=[x0-m.mw,m.my-m.mc+Math.max(0,-m.ma)*0],B=[x0+m.mw,m.my-m.mc-m.ma],M=m.my,thru=(mid,k)=>{const c=(mid-.125*(A[1]+B[1]))/.75,o=[];for(let i=0;i<=48;i++)o.push(bez(A,[x0-m.mw*k,c],[x0+m.mw*k,c],B,i/48));return o};
 const up=thru(M,m.mo>0?(m.mc<0?m.mq:.45):.6);if(m.mv)up.forEach((v,i)=>{v[1]+=m.mv*Math.pow(Math.abs(Math.sin(i/48*TAU)),.85)*Math.min(1,1)});
 let lo=up;if(m.mo>0){lo=thru(M+m.mo,m.mq);if(m.mv)lo.forEach((v,i)=>{const u=up[i][1];if(v[1]<u)v[1]=u})}
 return{x0,A,B,up,lo}}
function drawMouth(g,m,c){const G=mouthGeo(m),{up,lo,x0}=G,dark=c.line,light=hex(rgb(c.line).map((v,i)=>v+(rgb('#c7837b')[i]-rgb(COLOR0.line)[i])));g.save();g.lineCap='round';g.lineJoin='round';
 const open=m.mo>1.5,bot=Math.max(...lo.map(v=>v[1]),...up.map(v=>v[1]));
 if(m.ms>0){const w=Math.min(44,Math.max(16,m.mw*.335)),y=(open?m.my+m.mo:m.my+(m.mv||0)*.6)+m.mg+2;ribbon(g,arc3([x0-w,y-6],[x0,y],[x0+w,y-6],16),()=>12*Math.min(1.5,m.ms),'#ecb7ab')}
 const tongue=(x,y,w,h)=>{g.beginPath();g.moveTo(x-w,y);g.bezierCurveTo(x-w*1.02,y+h*1.3,x+w*1.02,y+h*1.3,x+w,y);g.closePath()};
 if(m.tp>0){const i=Math.round(24+m.tx*48/2),v=lo[Math.max(6,Math.min(42,i))],w=m.mw*.27,h=54*m.tp;tongue(v[0],v[1],w,h);g.fillStyle=c.tongue;g.fill();g.strokeStyle=dark;g.lineWidth=m.ml*.7;g.stroke();g.beginPath();g.moveTo(v[0],v[1]+h*.18);g.lineTo(v[0],v[1]+h*.55);g.lineWidth=m.ml*.45;g.globalAlpha=.5;g.stroke();g.globalAlpha=1}
 if(open){const shape=up.concat(lo.slice().reverse());g.save();poly(g,shape);g.closePath();g.clip();g.fillStyle=c.inn;g.fill();
  const H=m.mo;if(m.to>0){g.fillStyle=c.tongue;g.beginPath();const ty=bot-H*m.to*.9,w=m.mw*.72;g.ellipse(x0,ty+H*.55,w,H*.55,0,0,TAU);g.fill()}
  if(m.te>0||m.tb2>0){g.fillStyle='#fffdfb';if(m.te>0){const d=m.te>=1?H*2:H*m.te,q=up.map(v=>[v[0],v[1]+d*(m.te>=1?1:Math.pow(Math.max(0,1-Math.pow((v[0]-x0)/m.mw,4)),.6))]);poly(g,up.concat(q.reverse()));g.closePath();g.fill()}
   if(m.tb2>0){const d=H*m.tb2,q=lo.map(v=>[v[0],v[1]-d]);poly(g,lo.concat(q.reverse()));g.closePath();g.fill()}
   if(m.tg>0){const q=up.map((v,i)=>[v[0],(v[1]+lo[i][1])/2]);ribbon(g,q,()=>m.ml*.5,light)}}
  if(m.fg>0){g.fillStyle='#fffdfb';const i=35,a=up[i-3],b=up[i+3],k=H*(.34+m.te)*Math.min(1.4,m.fg);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo((a[0]+b[0])/2,(a[1]+b[1])/2+k);g.lineTo(b[0],b[1]);g.fill()}
  g.restore();
  ribbon(g,lo,t=>m.ml*(.78),light);ribbon(g,up,()=>m.ml,dark)}
 else{ // 閉じた線。中央だけ薄くできる
  const k=Math.max(0,Math.min(1,m.mk)),gr=g.createLinearGradient(G.A[0],0,G.B[0],0),q=hex(rgb(dark).map((v,i)=>lerp(v,rgb(light)[i],k)));for(const[t,h]of[[0,dark],[.27,dark],[.33,q],[.67,q],[.73,dark],[1,dark]])gr.addColorStop(t,h);ribbon(g,up,t=>m.ml*lerp(1,1.15,Math.min(1,Math.abs(t-.5)*4)),gr)
  if(m.fg>0){const a=up[32],b=up[38];g.fillStyle='#fffdfb';g.strokeStyle=dark;g.lineWidth=m.ml*.5;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo((a[0]+b[0])/2,(a[1]+b[1])/2+24*m.fg);g.lineTo(b[0],b[1]);g.fill();g.stroke()}}
 g.restore()}
// ---- 顔の下地 ----
const SKIN=[[0,'#edb9b0'],[560,'#edb9b0'],[640,'#eebcb2'],[720,'#f0bfb5'],[800,'#f1c2b8'],[880,'#f2c6bc'],[920,'#f4c9be'],[960,'#f6d2c7'],[1000,'#f8dace'],[1040,'#fae0d4'],[1080,'#fce5d8'],[1130,'#fdeadd'],[2048,'#fdeadd']];
function drawSkin(g,c){const gr=g.createLinearGradient(0,0,0,2048);for(const[y,h]of SKIN)gr.addColorStop(y/2048,h);g.fillStyle=gr;g.fillRect(0,0,2048,2048);
 if(c.blush>0)for(const x of[630,1418]){g.save();g.translate(x,1548);g.scale(185,118);const r=g.createRadialGradient(0,0,0,0,0,1);r.addColorStop(0,`rgba(246,158,148,${Math.min(1,.45*c.blush)})`);r.addColorStop(1,'rgba(246,158,148,0)');g.fillStyle=r;g.fillRect(-1,-1,2,2);g.restore()}
 g.strokeStyle='#b9766a';g.lineWidth=10;g.lineCap='round';g.beginPath();g.moveTo(1028,1520);g.bezierCurveTo(1035,1537,1038,1552,1020,1561.5);g.stroke()}
// ---- 設定 ----
const same=(a,b)=>typeof a==='number'&&typeof b==='number'?Math.abs(a-b)<1e-6:a===b;
const blank=()=>({eye:'now2',mouth:'now2',e:{},l:{},r:{},m:{},c:{}}); // e=両目、l/r=画面の左だけ/右だけ、m=口、c=色。初期値との差だけを持つ
function eyeP(st,s){return Object.assign({},EYE0,byId(EYES,st.eye).p,st.e,s<0?st.l:st.r)}
const mouthP=st=>Object.assign({},MOUTH0,byId(MOUTHS,st.mouth).p,st.m),colorP=st=>Object.assign({},COLOR0,st.c);
function drawFace(g,st,o={}){const c=colorP(st);if(o.skin!==false)drawSkin(g,c);if(o.eyes!==false){drawEye(g,eyeP(st,-1),-1,c);drawEye(g,eyeP(st,1),1,c)}if(o.mouth!==false)drawMouth(g,mouthP(st),c)}
// 読み込んだ設定はここで必ず形を確かめる(知らない項目、数でない値、変な色を捨てる)
const LIM={gap:[240,430],ey:[1180,1380],w:[70,250],tilt:[-140,190],up:[0,220],upx:[.15,.85],rnd:[0,1],dn:[4,220],dnx:[.2,.8],lt:[3,90],li:[1,40],lp:[.2,2.5],n:[0,6],tl:[0,120],td:[-60,80],tb:[0,1.6],iw:[0,1.6],od:[0,1],bn:[0,5],bl:[5,60],cr:[0,2.5],ch:[24,150],lo:[0,2.5],lg:[6,50],ir:[40,180],iq:[.8,1.5],ix:[-60,60],gz:[-90,90],iy:[-60,60],cv:[-.15,.75],ps:[.1,.95],pq:[.7,2.6],pk:[.1,.98],ray:[0,1],hs:[0,4],hn:[0,3],hx:[-.8,.8],hy:[-.8,.8],hr:[.05,.55],hr2:[.03,.35],by:[-90,110],ba:[-35,35],bt:[0,3],bc:[-1,3],bl2:[.4,1.4],bx:[-60,60],
 mx:[-80,80],my:[1660,1830],mw:[10,190],mc:[-70,80],ma:[-60,60],mo:[0,170],mq:[.2,1],mv:[0,50],ml:[3,22],mk:[0,1],ms:[0,2],mg:[14,90],te:[0,1],tb2:[0,.6],tg:[0,1],fg:[0,1.4],to:[0,1],tp:[0,1.5],tx:[-.8,.8],blush:[0,2.5]};
function clean(x){const o=blank();o.eye=o.mouth='now'; // 名前が無い設定は、前に保存した物なので前の顔が土台
 if(!x||typeof x!=='object')return o;if(EYES.some(b=>b.id===x.eye))o.eye=x.eye;if(MOUTHS.some(b=>b.id===x.mouth))o.mouth=x.mouth;
 const num=(src,ref,to)=>{if(src&&typeof src==='object')for(const k in ref)if(typeof ref[k]==='number'&&Object.hasOwn(src,k)&&Number.isFinite(src[k])){const[a,b]=LIM[k];to[k]=Math.max(a,Math.min(b,src[k]))}};
 num(x.e,EYE0,o.e);num(x.l,EYE0,o.l);num(x.r,EYE0,o.r);num(x.m,MOUTH0,o.m);num(x.c,COLOR0,o.c);
 if(x.c&&typeof x.c==='object')for(const k in COLOR0)if(k!=='blush'&&/^#[0-9a-f]{6}$/i.test(x.c[k]))o.c[k]=x.c[k].toLowerCase();
 // 両目の値はベースと同じなら省く。片側の値は両目と違うときだけ残す
 const eb=Object.assign({},EYE0,byId(EYES,o.eye).p),mb=Object.assign({},MOUTH0,byId(MOUTHS,o.mouth).p);for(const k in o.e)if(same(o.e[k],eb[k]))delete o.e[k];const ee=Object.assign({},eb,o.e);for(const s of['l','r'])for(const k in o[s])if(same(o[s][k],ee[k]))delete o[s][k];for(const k in o.m)if(same(o.m[k],mb[k]))delete o.m[k];for(const k in o.c)if(same(o.c[k],COLOR0[k]))delete o.c[k];
 return o}
// 貼れる短い文字列。BF1- のあとは英数字と - . だけ
function encode(st){const s=clean(st),o={};for(const k in s)if(typeof s[k]==='string'?s[k]!=='now':Object.keys(s[k]).length)o[k]=typeof s[k]==='string'?s[k]:Object.fromEntries(Object.entries(s[k]).map(([a,b])=>[a,typeof b==='number'?+b.toFixed(3):b]));
 return'BF1-'+(typeof btoa==='function'?btoa:x=>Buffer.from(x).toString('base64'))(JSON.stringify(o)).replace(/\+/g,'-').replace(/\//g,'.').replace(/=+$/,'')}
function decode(t){const m=/BF1-([A-Za-z0-9.\-]+)/.exec(String(t).replace(/\s+/g,''));if(!m)return null;try{const b=m[1].replace(/-/g,'+').replace(/\./g,'/');return clean(JSON.parse((typeof atob==='function'?atob:x=>Buffer.from(x,'base64').toString())(b)))}catch(e){return null}}
// ---- 調整項目 [名前, 表示, 最小, 最大, 刻み, 表示の倍率]。最小の所が配列なら選択肢 ----
const EYE_TABS=[['base','ベース'],['shape','形'],['lash','まつ毛'],['fold','まぶた'],['iris','瞳'],['light','光'],['brow','眉']];
const EYE_P={
 shape:[['w','幅',90,230,1],['tilt','目尻の上がり',-110,170,1],['up','上まぶたの高さ',0,170,1],['dn','下まぶたの深さ',10,190,1],['rnd','直線と弧',0,1,.01,100],['upx','山の位置',.2,.8,.01,100],['dnx','下のふくらみ',.2,.8,.01,100],['gap','左右の間隔',260,410,1],['ey','上下の位置',1200,1360,1]],
 lash:[['lt','太さ',6,80,1],['li','目頭側の太さ',1,30,.5],['lp','太くなり方',.3,2.2,.05,10],['n','毛先の本数',0,6,1],['tl','毛先の長さ',0,100,1],['td','毛先の向き',-50,70,1],['tb','上の毛先',0,1.4,.02,100],['iw','目頭のはね',0,1.5,.05,100],['od','目尻から下の線',0,1,.02,100],['bn','下まつ毛の本数',0,5,1],['bl','下まつ毛の長さ',8,50,1]],
 fold:[['cr','二重の濃さ',0,2.2,.05,100],['ch','二重の高さ',30,140,1],['lo','下まぶたの線',0,2.2,.05,100],['lg','下の線の位置',8,45,1]],
 iris:[['ir','大きさ',60,165,1],['iq','縦の長さ',.9,1.4,.01,100],['cv','隠れる量',-.1,.65,.01,100],['gz','視線の左右',-70,70,1],['ix','寄りと離れ',-45,45,1],['iy','上下',-40,40,1],['ps','瞳孔の大きさ',.15,.9,.01,100],['pq','瞳孔の縦長',.8,2.4,.02,100],['pk','瞳孔のふち',.15,.96,.01,100],['ray','光の筋',0,1,.02,100]],
 light:[['hs','形',['丸','四角','星','しずく','ななめ']],['hn','数',['なし','1','2','3']],['hr','大きさ',.08,.5,.01,100],['hx','左右',-.7,.7,.01,100],['hy','上下',-.7,.7,.01,100],['hr2','下の光の大きさ',.04,.3,.01,100]],
 brow:[['by','高さ',-80,90,1,-1],['ba','角度',-30,30,1],['bt','太さ',0,2.6,.05,100],['bc','反り',-.6,2.6,.05,100],['bl2','長さ',.5,1.3,.02,100],['bx','左右',-45,45,1]]};
const MOUTH_TABS=[['base','ベース'],['shape','形'],['in','歯と舌'],['line','線と影']];
const MOUTH_P={
 shape:[['mw','幅',12,170,1],['mo','開き',0,150,1],['mc','口角の上がり',-60,70,1],['ma','片側の口角',-50,50,1],['mv','ωの形',0,42,1],['mq','下の丸み',.25,1,.01,100],['my','上下の位置',1680,1810,1],['mx','左右の位置',-60,60,1]],
 in:[['te','上の歯',0,1,.02,100],['tb2','下の歯',0,.6,.02,100],['tg','歯の合わせ目',0,1,1],['fg','八重歯',0,1.4,.05,100],['to','舌',0,1,.02,100],['tp','舌を出す',0,1.5,.05,100],['tx','舌の左右',-.7,.7,.02,100]],
 line:[['ml','線の太さ',4,20,.5],['mk','中央の薄さ',0,1,.02,100],['ms','下唇の影',0,2,.05,100],['mg','影の位置',16,80,1]]};
const COLORS=[['iris','瞳',['#a13c5d','#a8323f','#b9692f','#a88a2a','#4f8a4a','#2f7f8f','#3f63a8','#7350a8','#6d6470']],['lash','まつ毛',['#3c1526','#2a1a1e','#4a2a20','#3a2a4a','#1f2438']],['brow','眉',['#b596a4','#a58ab5','#8a6a78','#9a7a68','#6d5a66']],['line','口の線',['#a55c58','#8a3f45','#b8705f','#7a4540']],['inn','口の中',['#8c3a47','#6e2433','#a5525a','#5a2230']],['tongue','舌',['#e88b8e','#d9737c','#f2a7a2']]];
// ---- 画面を使わずに形だけを取り出す。値を渡すと、線の点の列と大きさが返る ----
const toModel=p=>[(p[0]/2048-.5)/3.79746837,(5.97115380-p[1]/2048)/3.79746837]; // 画像の点 → モデルの正面から見た x, y (m)。奥行きは顔の面に合わせる
function eyeShape(st,s){const p=eyeP(st,s),G=eyeGeo(p),X=q=>[CX+s*q[0],q[1]],ic=irisAt(p,G,s);return{side:s<0?'left':'right',params:p,inner:X(G.I),outer:X(G.O),peak:X(G.P),lowest:X(G.Q),upper:G.U.map(X),lower:G.D.map(X),iris:{center:X(ic),rx:p.ir,ry:G.ry,pupil:p.ps,covered:p.cv},brow:browPts(p).map(X)}}
function mouthShape(st){const m=mouthP(st),G=mouthGeo(m);return{params:m,left:G.A,right:G.B,upper:G.up,lower:G.lo,open:m.mo}}
const shape=x=>{const st=clean(x);return{eyes:{left:eyeShape(st,-1),right:eyeShape(st,1)},mouth:mouthShape(st),colors:colorP(st)}};
const PARAMS={eye:{tabs:EYE_TABS,items:EYE_P},mouth:{tabs:MOUTH_TABS,items:MOUTH_P},colors:COLORS};
const api={PARAMS,shape,toModel,EYE0,MOUTH0,COLOR0,EYES,MOUTHS,LIM,CX,byId,blank,clean,encode,decode,eyeP,mouthP,colorP,eyeGeo,irisAt,browPts,mouthGeo,drawFace,drawEye,drawMouth,drawSkin,atX,same};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BankoFace=api;
})(typeof globalThis!=='undefined'?globalThis:this);
