// The drawn part of the face: eyes, brows, mouth and nose as distance fields made from numbers. A square of 2048 x 2048 units lies on the
// front of the head; x counts from its middle, y downwards from the height of the eyes (LINE). Lengths of the values are such units.
// Curves from the values become outlines, outlines become small tables of distances (4 tiles of 192 x 192), and a shader draws from those:
// sharp at any size, and every feature can be moved and widened while the camera turns. `shade` is the same drawing for the processor.
export const LINE = 1228.8, SIZE = 2048;
const TAU = Math.PI * 2, BASE_IRIS = '#a13c5d';
export const EYE0 = { gap: 322, ey: 0, w: 168, tilt: 22, up: 102, upx: .47, rnd: .95, dn: 108, dnx: .5, lt: 34, li: 7, lp: 1.05, n: 2, tl: 34, td: 10, tb: .7, iw: .2, od: .35, bn: 1, bl: 18, cr: .9, ch: 84, lo: .7, lg: 18, ir: 122, iq: 1.16, ix: 2, gz: 0, iy: 0, cv: .15, ps: .5, pq: 1.15, pk: .6, ray: .25, hs: 0, hn: 2, hx: -.34, hy: -.34, hr: .27, hr2: .14, by: 0, ba: 0, bt: 1, bc: 1, bl2: 1, bx: 0, art: 0 };
export const MOUTH0 = { mx: 0, my: 470, mw: 76, mc: 15, ma: 0, mo: 0, mq: .45, mv: 0, ml: 8.5, mk: .6, ms: .9, mg: 46, te: 0, tb2: 0, tg: 0, fg: 0, to: 0, tp: 0, tx: 0 };
export const COLOR0 = { iris: '#3f7f86', lash: '#2e2024', brow: '', line: '#a55c58', inn: '#8c3a47', tongue: '#e88b8e', blush: .8, nose: 1 };
// ---- starting points: families of eyes and mouths, each with numbers of its own ----
export const EYES = [
 { id: 'plain', n: '標準', d: 'くせのない目。ここから変えます。', p: {} },
 { id: 'tsuri', n: 'つり目', d: '勝ち気で強い目。', p: { tilt: 92, up: 82, upx: .5, rnd: .8, dn: 110, dnx: .42, lt: 42, lp: 1.3, tl: 52, td: 24, tb: .9, od: .2, cv: .17, ir: 120, ba: 5 } },
 { id: 'tare', n: 'たれ目', d: '穏やかで優しい目。', p: { tilt: -34, up: 102, upx: .42, rnd: 1, dn: 94, dnx: .6, lt: 34, lp: .9, iw: 0, tl: 42, td: -20, tb: .5, od: .5, bn: 2, bl: 22, cv: .16, ir: 124, ba: -8, by: -4 } },
 { id: 'maru', n: '丸目', d: '幼く親しみやすい目。', p: { w: 164, tilt: 14, up: 126, upx: .48, rnd: 1, dn: 116, lt: 31, lp: .8, li: 9, iw: 0, tl: 30, tb: .8, od: .5, bn: 3, bl: 20, cv: .1, ir: 128, hr: .31, hr2: .17, by: -16, bc: 1.3 } },
 { id: 'kire', n: '切れ長', d: '落ち着いた、横に長い目。', p: { w: 192, gap: 332, tilt: 56, up: 58, upx: .5, rnd: .85, dn: 66, dnx: .46, lt: 33, lp: 1.4, li: 6, tl: 44, td: 12, n: 1, cv: .24, ir: 102, ps: .46, hr: .2, hr2: .1, ba: 4, bc: .7, ch: 64 } },
 { id: 'jito', n: 'ジト目', d: 'あきれた、疑う目。', p: { tilt: 4, up: 20, upx: .5, rnd: .35, dn: 124, lt: 33, lp: .5, tl: 32, td: -4, cv: .4, ir: 120, lo: 1.2, ch: 58, hr: .2, hr2: .11, bc: .3, by: 10 } },
 { id: 'rin', n: '凛とした目', d: '真面目で涼しげな目。', p: { w: 182, tilt: 68, up: 76, upx: .46, rnd: .75, dn: 92, dnx: .42, lt: 36, lp: 1.35, tl: 58, td: 18, cv: .2, ir: 114, hr: .24, hr2: .12, bc: .8, ba: 3, ch: 76 } },
 { id: 'otona', n: '大人の目', d: '化粧をした、細長い目。', p: { w: 186, tilt: 46, up: 72, upx: .55, rnd: .9, dn: 78, lt: 44, lp: 1.1, n: 4, tl: 52, td: 20, tb: .9, od: .6, bn: 3, bl: 23, cr: 1.5, cv: .24, ir: 106, ps: .46, hr: .22, ch: 68 } },
 { id: 'nemu', n: '物静かな目', d: 'まぶたが降りた、おとなしい目。', p: { tilt: 14, up: 52, upx: .5, rnd: .8, dn: 120, lt: 38, lp: .8, tl: 34, td: -8, cv: .33, ir: 120, hr: .22, od: .4, bc: .6, ch: 72 } },
 { id: 'tsubu', n: 'つぶらな瞳', d: '小さくくりっとした目。', p: { w: 118, gap: 314, tilt: 4, up: 102, upx: .5, rnd: 1, dn: 100, lt: 20, lp: .5, li: 12, n: 0, tl: 12, td: -10, iw: 0, cv: .06, ir: 106, iq: 1.14, ps: .66, pk: .8, hr: .3, hr2: .15, cr: .5, ch: 54, lo: 0, by: 6, bl2: .8 } },
 { id: 'sumi', n: '澄んだ目', d: '描き込んだ目。まつ毛の束、二重、瞳の層を持つ、静かな目。', p: { art: 1, gap: 304, w: 150, tilt: 20, up: 100, upx: .46, rnd: .92, dn: 100, dnx: .52, lt: 40, li: 11, lp: .7, n: 3, tl: 46, td: 7, od: .46, bn: 3, bl: 15, cr: .95, ch: 62, lo: .5, lg: 15, ir: 112, iq: 1.18, cv: .18, ps: .36, pq: 1.28, ray: .5, hn: 3, hx: -.26, hy: -.42, hr: .215, hr2: .10, by: 38, bt: 1, bl2: .86, bc: .9, ba: 2 } },
 { id: 'kagayaki', n: '輝く目', d: '描き込んだ目。大きく丸く、光の多い目。', p: { art: 1, gap: 306, w: 150, tilt: 8, up: 116, upx: .48, rnd: 1, dn: 104, dnx: .5, lt: 40, li: 11, lp: .65, n: 3, tl: 42, td: 4, od: .42, bn: 3, bl: 15, cr: .95, ch: 58, lo: .5, lg: 15, ir: 120, iq: 1.15, cv: .14, ps: .37, pq: 1.22, ray: .5, hn: 3, hx: -.26, hy: -.42, hr: .235, hr2: .11, by: 28, bt: 1.1, bl2: .84, bc: 1.25, ba: 1 } },
];
export const MOUTHS = [
 { id: 'plain', n: 'ふつう', d: '力の抜けた、閉じた口。', p: {} },
 { id: 'hohoemi', n: '微笑み', d: '口角を上げた、やわらかい笑み。', p: { mw: 100, mc: 36 } },
 { id: 'ichi', n: '真一文字', d: 'まじめ、緊張。', p: { mw: 66, mc: 0, mk: .5, ms: .8 } },
 { id: 'he', n: 'への字', d: '不満、がまん。', p: { mw: 70, mc: -22, mk: .15, my: 462, ms: 1.2 } },
 { id: 'kobiraki', n: '小さく開く', d: '話しかけ、はっとした時。', p: { mw: 48, mc: 5, mo: 32, mq: .62, my: 458, to: .35, ms: .8, mg: 30 } },
 { id: 'warai', n: '大きく笑う', d: '口を大きく開けた笑い。', p: { mw: 106, mc: 14, mo: 86, mq: .66, my: 444, te: .2, to: .42, ms: .5, mg: 26 } },
 { id: 'omega', n: 'ω', d: 'いたずらっぽい猫の口。', p: { mw: 64, mc: 4, mv: 19, mk: 0, ms: .5, my: 460, mg: 42 } },
 { id: 'subome', n: 'すぼめ', d: '小さな「お」の口。', p: { mw: 23, mc: -19, mo: 40, mq: 1, my: 450, ms: .8, mg: 26, ml: 8 } },
 { id: 'ha', n: '歯を見せる', d: 'にっと食いしばる笑い。', p: { mw: 98, mc: 22, mo: 38, mq: .8, my: 454, te: 1, tg: 1, ms: .6, mg: 30 } },
 { id: 'pero', n: '舌を出す', d: '口の端から舌をのぞかせます。', p: { mw: 80, mc: 23, tp: .8, tx: .32, mk: 0, ms: 0 } },
 { id: 'niyari', n: '片側で笑う', d: '片方の口角だけ上げた笑み。', p: { mw: 80, mc: 6, ma: 25, mk: .3, ms: .8 } },
 { id: 'yaeba', n: '八重歯', d: '開けた笑いに、とがった歯をひとつ。', p: { mw: 88, mc: 16, mo: 54, mq: .66, my: 452, te: .14, fg: 1, to: .4, ms: .5, mg: 26 } },
];
// ---- colours and curves ----
const byId = (a, i) => a.find(b=>b.id===i)||a[0];
// ---- colours ----
const rgb=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));
const hex=a=>'#'+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const rgba=(h,a)=>{const c=rgb(h);return`rgba(${c[0]},${c[1]},${c[2]},${a})`};
function hsl(h){let[r,g,b]=rgb(h).map(v=>v/255);const M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2,d=M-m;if(!d)return[0,0,l];
 return[((M===r?(g-b)/d+6:M===g?(b-r)/d+2:(r-g)/d+4)%6)/6,d/(1-Math.abs(2*l-1)),l]}
function unhsl(h,s,l){h=((h%1)+1)%1*12;const a=s*Math.min(l,1-l);return hex([0,8,4].map(n=>{const k=(n+h)%12;return 255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))}))}
// one chosen colour of the iris carries the whole scale from dark to light with it
function shifter(pick){if(pick.toLowerCase()===BASE_IRIS)return c=>c;const a=hsl(BASE_IRIS),b=hsl(pick),ds=b[1]/a[1],g=Math.log(Math.max(.03,Math.min(.97,b[2])))/Math.log(a[2]);
 return c=>{const q=hsl(c);return unhsl(q[0]+b[0]-a[0],Math.min(1,q[1]*ds),Math.pow(q[2],g))}}
// ---- curves ----
const lerp=(a,b,t)=>a+(b-a)*t,mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
const bez=(a,b,c,d,t)=>{const u=1-t,k=[u*u*u,3*u*u*t,3*u*t*t,t*t*t];return[0,1].map(i=>k[0]*a[i]+k[1]*b[i]+k[2]*c[i]+k[3]*d[i])};
const N=26;
// a line through I, P and O; r = 0 straight, 1 an arc
function lid(I,P,O,r,end,slope){const out=[],seg=(a,b,c1,c2,from)=>{for(let i=from;i<=N;i++)out.push(bez(a,mix(mix(a,b,1/3),c1,r),mix(mix(a,b,2/3),c2,r),b,i/N))};
 const m=(O[1]-I[1])/(O[0]-I[0])*slope,a=P[0]-I[0],b=O[0]-P[0];
 seg(I,P,[I[0]+a*end,I[1]+(P[1]-I[1])*.6],[P[0]-a*.5,P[1]-a*.5*m],0);
 seg(P,O,[P[0]+b*.5,P[1]+b*.5*m],[O[0]-b*end,O[1]-(O[1]-P[1])*.6],1);
 for(let k=0;k<Math.round(10*(1-r));k++){const q=out.map(v=>v.slice());for(let i=1;i<q.length-1;i++)for(const j of[0,1])out[i][j]=(q[i-1][j]+2*q[i][j]+q[i+1][j])/4}
 return out}
const atX=(c,x)=>{const s=c[0][0]<c[c.length-1][0]?1:-1;for(let i=1;i<c.length;i++)if((c[i][0]-x)*s>=0){const a=c[i-1],b=c[i],t=(x-a[0])/((b[0]-a[0])||1e-6);return lerp(a[1],b[1],Math.max(0,Math.min(1,t)))}return c[c.length-1][1]};
const normal=(c,i)=>{const a=c[Math.max(0,i-1)],b=c[Math.min(c.length-1,i+1)],x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y)||1;return[y/l,-x/l]};// the upper side of a line that runs from left to right
const arc3=(a,b,c,n)=>{// parabola through three points
 const out=[];for(let i=0;i<=n;i++){const x=lerp(a[0],c[0],i/n),L=(p,q,r)=>p[1]*(x-q[0])*(x-r[0])/((p[0]-q[0])*(p[0]-r[0]));out.push([x,L(a,b,c)+L(b,a,c)+L(c,a,b)])}return out};
const poly=(g,c)=>{g.beginPath();c.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]))};
function ribbon(g,c,wf,col){const u=[],d=[],n=c.length-1;c.forEach((p,i)=>{const m=normal(c,i),w=wf(i/n)/2;u.push([p[0]+m[0]*w,p[1]+m[1]*w]);d.push([p[0]-m[0]*w,p[1]-m[1]*w])});
 g.fillStyle=col;poly(g,u.concat(d.reverse()));g.closePath();g.fill();for(const[i,t]of[[0,0],[n,1]]){g.beginPath();g.arc(c[i][0],c[i][1],Math.max(.1,wf(t)/2),0,TAU);g.fill()}}
// ---- frame of an eye: + is away from the middle of the face ----
function eyeGeo(p){const I=[p.gap-p.w,p.ey+p.tilt/2],O=[p.gap+p.w,p.ey-p.tilt/2],ch=t=>mix(I,O,t),a=ch(p.upx),b=ch(p.dnx),P=[a[0],a[1]-p.up],Q=[b[0],b[1]+p.dn];
 const U=lid(I,P,O,p.rnd,.14,.6),D=lid(I,Q,O,1,.02,.2);
 const ix=p.gap+p.ix,ry=p.ir*p.iq;return{I,O,P,Q,U,D,ch,ix,ry,ly:atX(U,ix)}}
const irisAt=(p,G,s)=>{const x=G.ix+p.gz*s;return[x,atX(G.U,Math.max(G.I[0],Math.min(G.O[0],x)))+G.ry-2*G.ry*p.cv+p.iy]};
const browPts=p=>{const c=[p.gap*1.03+42+p.bx,-252+p.by],r=-p.ba*Math.PI/180,R=(x,y)=>[c[0]+x*Math.cos(r)-y*Math.sin(r),c[1]+x*Math.sin(r)+y*Math.cos(r)];
 return[R(-181.5*p.bl2,6),R(13.5*p.bl2,-19*p.bc+(1-p.bc)*0),R(181.5*p.bl2,-5)]};
const spike=(g,a,b,t)=>{const m=mix(a,b,.5);g.beginPath();g.moveTo(a[0],a[1]);g.quadraticCurveTo(lerp(m[0],t[0],.35)+(a[0]-m[0])*.3,lerp(m[1],t[1],.35)+(a[1]-m[1])*.3,t[0],t[1]);g.quadraticCurveTo(lerp(m[0],t[0],.35)+(b[0]-m[0])*.6,lerp(m[1],t[1],.35)+(b[1]-m[1])*.6,b[0],b[1]);g.closePath();g.fill()};
function highlight(g,shape,x,y,rx,ry){g.beginPath();
 if(shape===1){const k=rx*.3;g.moveTo(x-rx+k,y-ry);g.lineTo(x+rx,y-ry*.86);g.lineTo(x+rx*.94,y+ry*.9);g.lineTo(x-rx,y+ry);g.lineTo(x-rx,y-ry+k);g.closePath()}
 else if(shape===2){for(let i=0;i<8;i++){const a=i*Math.PI/4-Math.PI/2,r=i%2?.4:1.25;g[i?'lineTo':'moveTo'](x+Math.cos(a)*rx*r,y+Math.sin(a)*ry*r)}g.closePath()}
 else if(shape===3){g.moveTo(x,y-ry*1.25);g.bezierCurveTo(x+rx*.5,y-ry*.5,x+rx,y,x+rx,y+ry*.35);g.ellipse(x,y+ry*.35,rx,ry*.75,0,0,Math.PI);g.bezierCurveTo(x-rx,y,x-rx*.5,y-ry*.5,x,y-ry*1.25)}
 else if(shape===4)g.ellipse(x,y,rx*.72,ry*1.25,.5,0,TAU);
 else g.ellipse(x,y,rx,ry,0,0,TAU);g.fill()}
// ---- mouth ----
function mouthGeo(m){const x0=m.mx,A=[x0-m.mw,m.my-m.mc+Math.max(0,-m.ma)*0],B=[x0+m.mw,m.my-m.mc-m.ma],M=m.my,thru=(mid,k)=>{const c=(mid-.125*(A[1]+B[1]))/.75,o=[];for(let i=0;i<=48;i++)o.push(bez(A,[x0-m.mw*k,c],[x0+m.mw*k,c],B,i/48));return o};
 const up=thru(M,m.mo>0?(m.mc<0?m.mq:.45):.6);if(m.mv)up.forEach((v,i)=>{v[1]+=m.mv*Math.pow(Math.abs(Math.sin(i/48*TAU)),.85)*Math.min(1,1)});
 let lo=up;if(m.mo>0){lo=thru(M+m.mo,m.mq);if(m.mv)lo.forEach((v,i)=>{const u=up[i][1];if(v[1]<u)v[1]=u})}
 return{x0,A,B,up,lo}}
const IRIS=[[0,'#57193a'],[.236,'#692244'],[.361,'#832a4e'],[.486,'#a13c5d'],[.611,'#c95773'],[.73,'#de7689'],[.82,'#eb9ba4'],[1,'#f6b9ba']];

/** Stands in for a canvas: keeps outlines instead of painting them, sorted by the colour they would have had. */
class Ink {
  constructor() { this.layers = {}; this.fillStyle = this.strokeStyle = 'lash'; this.lineWidth = 1; this.P = []; }
  beginPath() { this.P = []; } moveTo(x, y) { this.P.push([[x, y]]); } get last() { return this.P[this.P.length - 1]; }
  lineTo(x, y) { if (!this.P.length) this.P.push([]); this.last.push([x, y]); } closePath() { }
  quadraticCurveTo(a, b, x, y) { const p = this.last[this.last.length - 1]; for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; this.last.push([u * u * p[0] + 2 * u * t * a + t * t * x, u * u * p[1] + 2 * u * t * b + t * t * y]); } }
  bezierCurveTo(a, b, c, d, x, y) { const p = this.last[this.last.length - 1]; for (let i = 1; i <= 12; i++) this.last.push(bez(p, [a, b], [c, d], [x, y], i / 12)); }
  ellipse(x, y, rx, ry, rot, a0, a1) { const q = []; for (let i = 0; i <= 28; i++) { const a = a0 + (a1 - a0) * i / 28; q.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry]); } this.P.push(q); } arc(x, y, r, a0, a1) { this.ellipse(x, y, r, r, 0, a0, a1); }
  fill() { (this.layers[this.fillStyle] ||= []).push(...this.P.filter(q => q.length > 2).map(q => ({ q }))); } stroke() { (this.layers[this.strokeStyle] ||= []).push(...this.P.filter(q => q.length > 1).map(q => ({ q, w: this.lineWidth / 2 }))); }
}
/** Distances to shapes (negative inside) on a grid of n x n over the square (x0, y0, size); nothing beyond `reach` is measured. */
export function distances(shapes, x0, y0, size, n, reach, open = false) {
  const D = new Float32Array(n * n).fill(reach), h = size / n, T = new Float32Array(n * n), at = (v, o, up) => Math.max(0, Math.min(n - 1, up ? Math.ceil((v - o) / h) : Math.floor((v - o) / h)));
  for (const { q, w } of shapes || []) {
    const line = open || w !== undefined, m = q.length, r = reach + (w || 0), R2 = r * r; let ax = 1e9, ay = 1e9, bx = -1e9, by = -1e9; for (const p of q) { ax = Math.min(ax, p[0]); bx = Math.max(bx, p[0]); ay = Math.min(ay, p[1]); by = Math.max(by, p[1]); }
    if (bx + r < x0 || ax - r > x0 + size || by + r < y0 || ay - r > y0 + size) continue; const I0 = at(ax - r, x0), I1 = at(bx + r, x0, 1), J0 = at(ay - r, y0), J1 = at(by + r, y0, 1); for (let j = J0; j <= J1; j++) T.fill(R2, j * n + I0, j * n + I1 + 1);
    for (let i = 0; i < (line ? m - 1 : m); i++) {
      const a = q[i], b = q[(i + 1) % m], dx = b[0] - a[0], dy = b[1] - a[1], l = 1 / (dx * dx + dy * dy || 1e-9), i0 = at(Math.min(a[0], b[0]) - r, x0), i1 = at(Math.max(a[0], b[0]) + r, x0, 1), j0 = at(Math.min(a[1], b[1]) - r, y0), j1 = at(Math.max(a[1], b[1]) + r, y0, 1);
      for (let j = j0; j <= j1; j++) { const py = y0 + (j + .5) * h - a[1]; let px = x0 + (i0 + .5) * h - a[0]; for (let k = j * n + i0, e = j * n + i1; k <= e; k++, px += h) { let t = (px * dx + py * dy) * l; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = px - dx * t, v = py - dy * t, d = u * u + v * v; if (d < T[k]) T[k] = d; } }
    }
    for (let j = J0; j <= J1; j++) {
      if (line) { const o = w || 0; for (let k = j * n + I0; k <= j * n + I1; k++) { const v = Math.sqrt(T[k]) - o; if (v < D[k]) D[k] = v; } continue; }
      const y = y0 + (j + .5) * h, X = []; for (let i = 0; i < m; i++) { const a = q[i], b = q[(i + 1) % m]; if ((a[1] <= y) !== (b[1] <= y)) X.push([a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]), b[1] > a[1] ? 1 : -1]); } if (X.length > 2) X.sort((a, b) => a[0] - b[0]); else if (X.length === 2 && X[0][0] > X[1][0]) X.reverse(); let c = 0, e = 0, x = x0 + (I0 + .5) * h; // inside by winding
      for (let k = j * n + I0; k <= j * n + I1; k++, x += h) { while (e < X.length && X[e][0] <= x) c += X[e++][1]; const d = Math.sqrt(T[k]), v = c ? -d : d; if (v < D[k]) D[k] = v; }
    }
  }
  return D;
}
export const TILE = 192, EYE_BOX = [-280, -400, 640], MOUTH_BOX = [-220, 320, 440], REACH = 40, LID = 120;
/** Eye of one side: s = +1 her left (right in the picture), -1 her right. eyeSize: one factor for the whole eye. */
export function eyeOf(f, s) { const e = { ...EYE0, ...byId(EYES, f.eye).p, ...f.eyes, ...(s > 0 ? f.left : f.right) }, k = f.eyeSize ?? 1; for (const q of ['w', 'up', 'dn', 'ir', 'lt', 'tl', 'ch', 'tilt']) e[q] *= k; return e; }
export const mouthOf = f => ({ ...MOUTH0, ...byId(MOUTHS, f.mouth).p, ...f.mouths });
/** A more carefully drawn eye: lashes as a band that swells outwards and ends in a wing, with single lashes of their own on it, a crease, a fine lower rim. */
function eyeArt(p) {
  const g = new Ink(), G = eyeGeo(p), { I, O, U, D } = G, k = p.w / 150, n = U.length - 1, dir = (d, l) => { const a = d * Math.PI / 180; return [Math.cos(a) * l, -Math.sin(a) * l]; }, plus = (a, b) => [a[0] + b[0], a[1] + b[1]], dn = D.length - 1;
  g.fillStyle = 'open'; poly(g, U.concat(D.slice().reverse())); g.fill();
  // crease: a long one that follows the lid, and a short soft one over the inner third
  if (p.cr > 0) { const q = [.10, .52, 1.02].map((t, i) => { const x = lerp(I[0], O[0], t); return [x, Math.min(atX(U, x), G.P[1] + 52) - p.ch * [1.02, 1, .74][i]]; }); ribbon(g, arc3(q[0], q[1], q[2], 30), t => (1.2 + 4.6 * Math.sin(Math.PI * t ** 1.25) ** 1.2) * p.cr, 'fold'); }
  // band of the upper lashes
  g.fillStyle = 'lash'; const fat = t => (p.li + (p.lt - p.li) * Math.sin(Math.PI / 2 * clampT(t / .86)) ** (1 + p.lp)) * (1 - .34 * Math.max(0, (t - .86) / .14)), T = U.map((v, i) => { const t = clampT((v[0] - I[0]) / (O[0] - I[0])), m = normal(U, i), f = Math.min(1, t * 1.3), h = fat(t); return [v[0] + m[0] * h * (1 - f * .75), v[1] - h * lerp(-m[1], 1, f)]; });
  const A = T[n], tip = plus(mix(O, A, .42), dir(p.td, p.tl)); g.beginPath(); U.forEach((v, i) => i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])); g.quadraticCurveTo(lerp(O[0], tip[0], .45), lerp(O[1], tip[1], .10), tip[0], tip[1]); g.quadraticCurveTo(lerp(A[0], tip[0], .30), lerp(A[1], tip[1], .22), A[0], A[1]); for (let i = n; i >= 0; i--) g.lineTo(T[i][0], T[i][1]); g.closePath(); g.fill();
  const lash = (t, l, a, w) => { const i = Math.round(t * n), q = T[i], c = normal(U, i), e = mix(U[i], q, .72), d = dir(a, l); spikeTo(g, [e[0] - c[1] * -w, e[1] + c[0] * -w], [e[0] + c[1] * -w, e[1] - c[0] * -w], plus(q, d), .22); };
  if (p.n > 0) lash(.90, p.tl * .66, p.td + 27, 7.5 * k); if (p.n > 1) lash(.78, p.tl * .50, p.td + 42, 6 * k); if (p.n > 2) lash(.64, p.tl * .30, p.td + 55, 4.6 * k); if (p.n > 3) lash(.50, p.tl * .22, p.td + 68, 4 * k); if (p.n > 4) lash(.36, p.tl * .18, p.td + 80, 3.6 * k);
  { const q = plus(I, dir(203, 17 * k)); ribbon(g, [I, mix(I, q, .5), q].map((v, i) => [v[0], v[1] + [0, 1.5, 0][i]]), t => lerp(p.li * .9, 1.2, t), 'lash'); } // the corner next to the nose runs out in a point
  // lower rim: a dark line from the outer corner, then only a few fine lashes
  if (p.od > 0) { const m = Math.max(3, Math.round(dn * p.od)), q = []; for (let i = 0; i <= m; i++) q.push([D[dn - i][0], D[dn - i][1] + 1]); ribbon(g, q, t => lerp(7.5 * k, 1.1, t ** .7), 'lash'); }
  for (let j = 0; j < p.bn; j++) { const t = [.80, .68, .57, .47, .38][j], v = D[Math.round(dn * t)], l = p.bl * (1 - .16 * j), a = -62 - 11 * j; spikeTo(g, [v[0] - 2.6 * k, v[1]], [v[0] + 2.6 * k, v[1]], plus(v, dir(a, l)), .2); }
  if (p.lo > 0) { const q = []; for (let i = 0; i <= 20; i++) { const x = lerp(I[0], O[0], lerp(.30, .74, i / 20)); q.push([x, atX(D, x) + 1.5]); } ribbon(g, q, t => .8 + 3.4 * Math.sin(Math.PI * t) * p.lo, 'fold'); }
  const b = browPts(p); if (p.bt > 0) ribbon(g, arc3(b[0], b[1], b[2], 30), t => (1.6 + 12.5 * Math.sin(Math.PI * Math.min(1, t * .86 + .10) ** 1.0) ** .8 * (1 - .55 * t)) * p.bt, 'brow');
  return { L: g.layers, G };
}
const clampT = t => Math.max(0, Math.min(1, t));
/** A single lash: from the base a-b to t, bent a little. */
const spikeTo = (g, a, b, t, bend) => { const m = mix(a, b, .5), o = [(t[1] - m[1]) * bend, -(t[0] - m[0]) * bend]; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(lerp(a[0], t[0], .5) + o[0] * .6, lerp(a[1], t[1], .5) + o[1] * .6, t[0], t[1]); g.quadraticCurveTo(lerp(b[0], t[0], .5) + o[0] * .9, lerp(b[1], t[1], .5) + o[1] * .9, b[0], b[1]); g.closePath(); g.fill(); };
function eyeInk(p) {
  if (p.art) return eyeArt(p);
  const g = new Ink(), G = eyeGeo(p), { I, O, U, D } = G; g.fillStyle = 'open'; poly(g, U.concat(D.slice().reverse())); g.fill();
 // fold of the lid and line below the eye
 if(p.cr>0){const q=[.125,.565,.99].map((t,i)=>{const x=lerp(I[0],O[0],t);return[x,Math.min(atX(U,x),G.P[1]+62)-p.ch*[1.15,1,.76][i]]}),m=(q[0][1]+q[2][1])/2;if(q[1][1]>m-6)q[1][1]=m-6;ribbon(g,arc3(q[0],q[1],q[2],30),t=>(1.5+6*Math.sin(Math.PI*Math.pow(t,.8)))*p.cr,'fold')}
 if(p.lo>0){const q=[];for(let i=0;i<=20;i++){const x=lerp(I[0],O[0],lerp(.365,.9,i/20));q.push([x,atX(D,x)+p.lg*(1+.9*Math.pow(i/20,2))])}ribbon(g,arc3(q[0],q[9],q[20],24),t=>(3+4.5*Math.sin(Math.PI*Math.pow(t,.8)))*p.lo,'fold')}
 // upper lashes
 g.fillStyle='lash';const n=U.length-1,L=[],th=t=>p.li+(p.lt-p.li)*Math.pow(t,p.lp);
 const T=U.map((v,i)=>{const t=(v[0]-I[0])/(O[0]-I[0]),m=normal(U,i),k=th(Math.max(0,t)),f=Math.min(1,t*1.2);return[v[0]+m[0]*k*(1-f*.8),v[1]-k*lerp(-m[1],1,f)]});
 const A=T[n],dir=(d,l)=>{const a=d*Math.PI/180;return[Math.cos(a)*l,-Math.sin(a)*l]},plus=(a,b)=>[a[0]+b[0],a[1]+b[1]];
 g.beginPath();U.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));
 if(p.n<=1){const t=plus(mix(O,A,.55),dir(p.td,p.tl));g.quadraticCurveTo(lerp(O[0],t[0],.5),lerp(O[1],t[1],.3),t[0],t[1]);g.quadraticCurveTo(lerp(A[0],t[0],.45),lerp(A[1],t[1],.3),A[0],A[1])}
 else{const t2=plus(mix(O,A,.3),dir(p.td,p.tl)),t1=plus(A,dir(p.td*1.1,p.tl*p.tb)),nt=plus(mix(O,A,.43),dir(p.td,-p.tl*.27));
  g.lineTo(t2[0],t2[1]);g.quadraticCurveTo(lerp(nt[0],t2[0],.25),lerp(nt[1],t2[1],.12)+3,nt[0],nt[1]);g.quadraticCurveTo(lerp(nt[0],t1[0],.15),lerp(nt[1],t1[1],.45),t1[0],t1[1]);g.lineTo(A[0],A[1])}
 for(let i=n;i>=0;i--)g.lineTo(T[i][0],T[i][1]);g.closePath();g.fill();
 for(let k=0;k<p.n-2;k++){const i=n-3-k*5,a=T[Math.max(2,i-2)],b=T[Math.max(3,i+2)];spike(g,a,b,plus(mix(a,b,.6),dir(p.td+24+k*12,p.tl*(.62-k*.08))))}
 if(p.iw>0){const k=Math.min(8,Math.round(n*.14)),e=mix(U[k],T[k],.5);ribbon(g,[0,.5,1].map(t=>[lerp(I[0]-12,e[0],t),lerp(Math.min(e[1]-3,I[1]-26),e[1],t)+Math.sin(Math.PI*t)*3]),t=>.4+4*t*p.iw,'lash')}
 // line around the outer corner, lower lashes
 const dn=D.length-1;
 if(p.od>0){const m=Math.max(3,Math.round(dn*.5*p.od)),q=[];for(let i=0;i<=m;i++)q.push(D[dn-i]);ribbon(g,q,t=>lerp(Math.min(16,p.lt*.34),1,t),'lash')}
 for(let k=0;k<p.bn;k++){const r=Math.max(.3,p.od)*.5*(k+.55)/p.bn,v=D[Math.round(dn*(1-r))],w=4.5;spike(g,[v[0]-w,v[1]-w*.8],[v[0]-w*.4,v[1]+w*1.3],[v[0]+p.bl*(1-k*.14),v[1]+p.bl*(.42+k*.24)])}
 // brow
 const b=browPts(p);if(p.bt>0)ribbon(g,arc3(b[0],b[1],b[2],30),t=>(t<.55?lerp(4,12,Math.sin(t/.55*Math.PI/2)):lerp(4.5,12,Math.cos((t-.55)/.45*Math.PI/2)))*p.bt,'brow');
  return { L: g.layers, G };
}
function mouthInk(m) {
  const g = new Ink(), G = mouthGeo(m), { up, lo, x0 } = G, open = m.mo > 1.5, bot = Math.max(...lo.map(v => v[1]), ...up.map(v => v[1]));
  if (m.ms > 0) { const w = Math.min(44, Math.max(16, m.mw * .335)), y = (open ? m.my + m.mo : m.my + (m.mv || 0) * .6) + m.mg + 2; ribbon(g, arc3([x0 - w, y - 6], [x0, y], [x0 + w, y - 6], 16), () => 12 * Math.min(1.5, m.ms), 'shadow'); }
  if (m.tp > 0) { const i = Math.round(24 + m.tx * 24), v = lo[Math.max(6, Math.min(42, i))], w = m.mw * .27, h = 54 * m.tp; g.fillStyle = 'tongue'; g.beginPath(); g.moveTo(v[0] - w, v[1]); g.bezierCurveTo(v[0] - w * 1.02, v[1] + h * 1.3, v[0] + w * 1.02, v[1] + h * 1.3, v[0] + w, v[1]); g.fill(); }
  if (open) {
    g.fillStyle = 'open'; poly(g, up.concat(lo.slice().reverse())); g.fill(); if (m.to > 0) { g.fillStyle = 'tongue'; g.beginPath(); g.ellipse(x0, bot - m.mo * m.to * .9 + m.mo * .55, m.mw * .72, m.mo * .55, 0, 0, TAU); g.fill(); } g.fillStyle = 'teeth';
    if (m.te > 0) { const d = m.te >= 1 ? m.mo * 2 : m.mo * m.te, q = up.map(v => [v[0], v[1] + d * (m.te >= 1 ? 1 : Math.max(0, 1 - ((v[0] - x0) / m.mw) ** 4) ** .6)]); poly(g, up.map(v => [v[0], v[1] - 20]).concat(q.reverse())); g.fill(); } if (m.tb2 > 0) { const d = m.mo * m.tb2, q = lo.map(v => [v[0], v[1] - d]); poly(g, lo.map(v => [v[0], v[1] + 20]).concat(q.reverse())); g.fill(); }
    if (m.fg > 0) { const a = up[32], b = up[38], k = m.mo * (.34 + m.te) * Math.min(1.4, m.fg); g.beginPath(); g.moveTo(a[0], a[1] - 4); g.lineTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + k); g.lineTo(b[0], b[1] - 4); g.fill(); } ribbon(g, lo, () => m.ml * .78, 'low'); if (m.tg > 0) ribbon(g, up.map((v, i) => [v[0], (v[1] + lo[i][1]) / 2]), () => m.ml * .5, 'low'); ribbon(g, up, () => m.ml, 'line');
  } else { ribbon(g, up, t => m.ml * lerp(1, 1.15, Math.min(1, Math.abs(t - .5) * 4)), 'line'); if (m.fg > 0) { const a = up[32], b = up[38]; g.fillStyle = 'teeth'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 24 * m.fg); g.lineTo(b[0], b[1]); g.fill(); } }
  return { L: g.layers, G };
}
/** Everything a drawing program needs: the atlas (RGBA, 384 x 384) and a few numbers per eye. f: values from faceOf. */
export function bakeFace(f, colors = {}, keep) {
  const c = { ...COLOR0, ...colors }, art = eyeOf(f, 1).art ? 1 : 0, n = art ? 320 : TILE, A = new Uint8Array(n * n * 16), put = (tx, ty, ch, D, r) => { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) A[((ty * n + j) * n * 2 + tx * n + i) * 4 + ch] = Math.max(0, Math.min(255, Math.round((.5 + D[j * n + i] / r * .5) * 255))); }, eyes = []; let twin = null;
  for (const s of [1, -1]) {
    const p = eyeOf(f, s), key = JSON.stringify(p), t = s > 0 ? 0 : 1; let e = twin && twin.key === key ? twin : null; if (!e) { const { L, G } = eyeInk(p), box = [p.gap + EYE_BOX[0], EYE_BOX[1], EYE_BOX[2]]; e = { key, G, D: ['open', 'lash', 'brow', 'fold'].map(k => distances(L[k], ...box, n, REACH)), lid: distances([{ q: G.U }], ...box, n, LID, true) }; twin = e; }
    e.D.forEach((d, ch) => put(t, 0, ch, d, REACH)); put(1, 1, t, e.lid, LID); const [ix, iy] = irisAt(p, e.G, s); eyes.push({ gap: p.gap, mid: [(e.G.I[0] + e.G.O[0]) / 2, (e.G.I[1] + e.G.O[1]) / 2], half: p.w, ix, iy, rx: p.ir, ry: e.G.ry, ps: p.ps, pq: p.pq, pk: p.pk, ray: p.ray, hs: p.hs, hn: p.hn, hx: p.hx, hy: p.hy, hr: p.hr, hr2: p.hr2, shade: Math.min(95, (p.up + p.dn) * .5), shut: p.ey + p.dn * .42, sag: p.dn * .26, lt: p.lt, tl: p.tl, tilt: p.tilt, bt: p.bt });
  }
  const m = mouthOf(f), M = mouthInk(m); ['line', 'open', 'teeth', 'tongue'].forEach((k, ch) => put(0, 1, ch, distances(M.L[k], ...MOUTH_BOX, n, REACH), REACH)); put(1, 1, 2, distances(M.L.low, ...MOUTH_BOX, n, REACH), REACH); put(1, 1, 3, distances(M.L.shadow, ...MOUTH_BOX, n, REACH), REACH);
  return { atlas: A, size: n * 2, art, eyes, mouth: { x: m.mx, y: m.my, half: m.mw, mk: m.mo > 1.5 ? 0 : m.mk, out: m.tp > 0 ? 1 : 0, ml: m.ml }, nose: { x: f.noseX ?? 0, y: f.noseY ?? 300, w: 12 * (f.noseW ?? 1) }, blush: [395 + (f.blushX ?? 0), 300 + (f.blushY ?? 0)], colors: palette(c) };
}
const lin = h => rgb(h).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
/** Colours as the drawing program uses them (0..1, as displayed). */
function palette(c) { const sh = shifter(c.iris), d = h => rgb(h).map(v => v / 255); return { iris: IRIS.map(([t, h]) => [t, d(sh(h))]), glow: d(sh('#fdd5cf')), pupil: d(sh('#4a1031')), rim: d(sh('#5b1d3e')), rays: d(sh('#f6b9ba')), lash: d(c.lash), brow: d(c.brow || '#7a5a50'), fold: d(c.fold || '#c48a86'), line: d(c.line), light: d(hex(rgb(c.line).map((v, i) => v + [34, 39, 35][i]))), inn: d(c.inn), tongue: d(c.tongue), shadow: d('#ecb7ab'), nose: d(c.skinLine || '#b9766a'), noseA: Math.min(1, .85 * c.nose), blush: .42 * c.blush }; }
export { eyeGeo, irisAt, browPts, mouthGeo, byId, shifter, lin };
