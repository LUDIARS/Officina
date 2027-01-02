// 眼鏡を式と値から作る部品。画面も通信も使わない。長さの値はモデルの mm。
// build(値, 顔の数字) → {glasses:{pos,nor,col,idx}, lens:{…}, props, front} 。骨は head だけに 100% で付ける。
(function(root){
'use strict';
const V0={lw:57,lh:42,rt:.5,rb:.7,tp:.06,ti:1,cut:0,pl:0,rim:0,w:1.7,em:0,d:2,bt:0,bw:17,bh:.66,ba:2.5,bk:1.6,pad:1,tt:2,th:.72,mt:0,gc:'#b04477',lc:'#ffffff',lo:.1,gy:0,gs:0,gd:3.2,wr:11,
 kd:0,wo:0,brow:0,dbl:0,es:0,ts:0,tw:0,tr:0,tip:0,pat:0,orn:0,fx:0,bv:1,fac:0,lt:1.9,ea:.5,ref:1,lg:0,pn:6,wg:0,ed:0,c2:'#d8b06a',c3:'#f3e3e4',ec:'#a9c4cf',gm:'#f0a9c4'};
// 形の名前は一般的な分類。数字は自分で決めた物で、特定の商品の寸法ではない
const LIST=[
 {id:'now',n:'今の眼鏡',d:'太めで、外の上がとがった今の枠です。',p:{}},
 {id:'boston',n:'細いボストン',d:'丸みのある逆三角。やわらかく知的で、顔になじみます。',p:{lw:57,lh:48,rt:.78,rb:1,tp:.19,ti:.5,w:1.4,bw:19.5,bh:.7,ba:3,bk:1.3,tt:1.6,th:0.82}},
 {id:'boslin',n:'ボスリントン',d:'ボストンとウェリントンの中間。角が少しだけ残ります。',p:{lw:58,lh:44,rt:.5,rb:.88,tp:.12,ti:1,w:2,mt:1,d:2.6,bw:17,bh:.7,bk:2.2,tt:2.8,pad:0,th:0.86}},
 {id:'welling',n:'ウェリントン',d:'上が少し広い四角。まじめで落ち着いた定番です。',p:{lw:59,lh:42,rt:.3,rb:.55,tp:.1,ti:1.2,w:2.1,mt:1,d:2.6,bw:16,bh:.72,bk:2.3,tt:3,pad:0,th:0.88}},
 {id:'round',n:'ラウンド',d:'ほぼ真円。おおらかで、少し古風です。',p:{lw:51,lh:50,rt:1,rb:1,tp:0,ti:0,w:1.3,bw:25,bh:.66,ba:4,bk:1.3,tt:1.5,th:0.78}},
 {id:'oval',n:'オーバル',d:'横長の楕円。やさしく、控えめに見えます。',p:{lw:58,lh:39,rt:1,rb:1,tp:0,ti:1,w:1.4,bw:18.5,bh:.6,ba:2.5,bk:1.3,tt:1.6,th:0.8}},
 {id:'square',n:'スクエア',d:'横長の四角。きりっと引き締まります。',p:{lw:60,lh:37,rt:.22,rb:.34,tp:.04,ti:1.2,w:1.6,bw:16,bh:.7,ba:1.8,bk:1.5,tt:1.8,th:0.88}},
 {id:'crown',n:'クラウンパント',d:'丸いレンズの上をまっすぐ切った形。個性が出ます。',p:{lw:56,lh:46,rt:.9,rb:1,tp:.06,cut:.78,ti:.6,w:1.8,mt:1,d:2.4,bw:19.5,bh:.8,ba:1.2,bk:2,tt:2.6,pad:0,th:0.86}},
 {id:'hexa',n:'六角',d:'ゆるい多角形。細い金属で軽く、今風です。',p:{lw:57,lh:46,rt:1,rb:1,tp:0,pl:.62,ti:0,w:1.3,bw:19,bh:.68,ba:3,bk:1.3,tt:1.5,th:0.8}},
 {id:'half',n:'ハーフリム',d:'上だけ枠がある形。すっきりして、目元を隠しません。',p:{rim:1,lw:59,lh:38,rt:.32,rb:.6,tp:.06,ti:1.4,w:1.9,bw:16.5,bh:.78,ba:2,bk:1.5,tt:1.9,th:0.9}},
 {id:'under',n:'アンダーリム',d:'下だけ枠がある形。上まつ毛と目尻がよく見えます。',p:{rim:2,lw:57,lh:35,rt:.5,rb:.62,tp:.05,ti:.6,w:1.7,bw:19,bh:.6,ba:3.2,bk:1.4,tt:1.8,th:0.84,gy:-1}},
 {id:'rimless',n:'縁なし',d:'枠のない形。いちばん軽く、素顔に近く見えます。',p:{rim:3,lw:57,lh:38,rt:.5,rb:.7,tp:.06,ti:1,w:1.2,bw:19,bh:.64,ba:2.5,bk:1.3,tt:1.5,th:0.8,lo:.14}},
 {id:'fox',n:'細いフォックス',d:'目尻側が上がった形を細い線で。今の枠に近い印象です。',p:{lw:58,lh:40,rt:.5,rb:.9,tp:.12,ti:5,gy:-2,w:1.5,bw:18,bh:.62,ba:2.5,bk:1.4,tt:1.7,th:0.95}},
 // --- 女性用 ---
 {id:'w_cat',s:'女性用',n:'オーバルキャット',d:'目尻側がふわりと上がる細い金属枠。つるの付け根は流れるような線、つる先は透ける薄桃です。',p:{kd:1,wg:3.2,lw:56.5,lh:41,rt:.78,rb:1,tp:.1,ti:2,w:1.15,em:0.55,wo:1.3,d:1.5,gc:'#eab7a8',c2:'#eab7a8',bw:19,bh:.66,ba:2.4,bk:1.25,tt:1.5,th:0.9,es:1,ts:1,tw:1.5,tip:1,c3:'#f6dfdd',gy:-.6}},
 {id:'w_bekko',s:'女性用',n:'べっ甲と金のボストン',d:'薄いべっ甲の枠の内側に金の線。橋とつるは細い金。',p:{kd:1,lw:55.5,lh:45,rt:.74,rb:1,tp:.15,ti:1.2,w:2.3,em:.22,wo:.3,d:2.3,mt:1,pat:1,gc:'#c98a45',c2:'#dcb469',bw:19.5,bh:.7,ba:2.6,bk:1.4,tt:1.5,th:0.88,es:0,ts:0,tw:.6,tip:1,c3:'#a8672f'}},
 {id:'w_brow',s:'女性用',n:'細いブロウ',d:'上だけマゼンタの樹脂、下は髪のように細い金。三面図の色と、目尻の上がりを残した形。',p:{kd:1,wg:2.6,lw:57,lh:41,rt:.6,rb:1,tp:.14,ti:2.6,w:2.0,em:.3,wo:1.0,d:2.2,mt:1,brow:1,gc:'#b04477',c2:'#dfbb7c',bw:18.5,bh:.74,ba:1.8,bk:1.3,tt:1.5,th:0.9,es:1,ts:0,tw:.8,tip:1,c3:'#b04477',gy:-.8}},
 {id:'w_clear',s:'女性用',n:'クリアピンク',d:'透ける薄桃の枠。つるの中に金の芯が通ります。',p:{kd:1,wg:1.2,lw:56.5,lh:42.5,rt:.5,rb:.86,tp:.13,ti:1.8,w:2.5,em:.2,wo:.35,d:2.4,mt:1,pat:2,gc:'#f0b9c4',c2:'#dfb873',bw:18,bh:.72,ba:2.2,bk:1.5,tt:2.1,th:0.9,es:0,ts:0,tw:.5,tr:2}},
 {id:'w_line',s:'女性用',n:'二重線のラウンド',d:'丸いレンズの上に、細い線がもう一本。銀で、つるの付け根は二本に分かれます。',p:{kd:1,lw:53.5,lh:46,rt:1,rb:1,tp:.05,ti:.8,w:1.0,em:.1,wo:.15,d:1.3,dbl:1,gc:'#c4c6d2',c2:'#c4c6d2',bw:22,bh:.66,ba:3.4,bk:1.15,tt:1.3,th:0.84,es:3,ts:2,tw:.4,tip:1,c3:'#dfe3ee'}},
 {id:'w_mag',s:'女性用',n:'マゼンタの華奢メタル',d:'三面図と同じ赤紫を、細い金属で。つるの付け根は小さな葉の形です。',p:{kd:1,wg:3.8,lw:56,lh:40,rt:.64,rb:1,tp:.13,ti:2.2,w:1.2,em:0.6,wo:1.35,d:1.5,gc:'#b8487f',c2:'#e2b680',bw:19,bh:.68,ba:2.2,bk:1.3,tt:1.5,th:0.91,es:4,ts:1,tw:1.3,tip:1,c3:'#8e2f5f',orn:0,gy:-1.2}},
 // --- フレームレス ---
 {id:'r_oval',s:'フレームレス',n:'金のオーバル',d:'いちばん素直な縁なし。楕円のレンズを、両端の小さなねじで留めます。',p:{kd:1,rim:3,lw:57,lh:39,rt:.92,rb:1,tp:.05,ti:1.2,w:1,d:1.8,gc:'#dcb469',c2:'#dcb469',bw:19,bh:.64,ba:2.4,bk:1.25,tt:1.35,th:0.84,es:1,ts:1,tw:1.1,tip:1,c3:'#f3e6d8',lo:.07,fx:0,bv:1}},
 {id:'r_cat',s:'フレームレス',n:'色縁のキャット',d:'つり上がりのレンズ。ふちだけ赤紫に染まり、金具は桃がかった金。',p:{kd:1,ed:0.8,wg:3.4,rim:3,lw:57,lh:40,rt:.55,rb:1,tp:.14,ti:2.4,w:1,d:1.8,gc:'#eab7a8',c2:'#eab7a8',bw:19,bh:.68,ba:2.2,bk:1.25,tt:1.4,th:0.88,es:1,ts:1,tw:1.3,tip:1,c3:'#c9648f',lo:.06,bv:1.25,ec:'#cf4f8d',ea:0.8,gy:-1}},
 {id:'r_cut',s:'フレームレス',n:'多面カット',d:'ふちを宝石のように面で落とした角の丸い四角。角度で光が動きます。',p:{kd:1,rim:3,lw:57.5,lh:39,rt:.34,rb:.62,tp:.1,ti:1.8,w:1,d:1.8,gc:'#c3c6d4',c2:'#c3c6d4',bw:18.5,bh:.7,ba:1.8,bk:1.2,tt:1.35,th:0.86,es:3,ts:0,tw:.7,tip:1,c3:'#dde3f0',lo:.07,bv:2.6,fac:16,ec:'#a9bfdc',ea:0.75,fx:1}},
 {id:'r_cheek',s:'フレームレス',n:'チークのボストン',d:'丸い逆三角。レンズの下だけ薄桃に染まり、頬に色が乗って見えます。',p:{kd:1,ed:0.25,rim:3,lw:55.5,lh:45,rt:.76,rb:1,tp:.16,ti:1,w:1,d:1.8,gc:'#eab7a8',c2:'#eab7a8',bw:20,bh:.68,ba:2.8,bk:1.2,tt:1.35,th:0.86,es:4,ts:0,tw:.9,tip:1,c3:'#f6dfdd',lo:.06,lc:'#f08aa4',lg:1,bv:.95,ec:'#d9a3b4',ea:.55}},
 {id:'r_octa',s:'フレームレス',n:'八角',d:'ゆるい八角のレンズを、切り欠きの金具ではさみます。今風で軽い形。',p:{kd:1,rim:3,lw:55,lh:44,rt:1,rb:1,tp:.03,pl:1,pn:8,ti:.6,w:1,d:1.8,gc:'#dcb469',c2:'#dcb469',bw:20.5,bh:.6,ba:2.6,bk:1.2,tt:1.35,th:0.74,es:0,ts:2,tw:.4,tip:1,c3:'#f3e6d8',lo:.06,fx:2,bv:1.15}},
 {id:'r_drop',s:'フレームレス',n:'しずく飾り',d:'横長のやわらかい形。つるの付け根に小さなしずくが下がります。',p:{kd:1,wg:1.4,rim:3,lw:58,lh:37.5,rt:.7,rb:1,tp:.12,ti:2.4,w:1,d:1.8,gc:'#c9ccd8',c2:'#c9ccd8',bw:18.5,bh:.68,ba:2,bk:1.2,tt:1.35,th:0.86,es:1,ts:1,tw:1.2,tip:1,c3:'#f0dbe3',lo:.06,bv:1.05,ec:'#b9c6da',orn:3,gm:'#ef8fb8'}},
 {id:'none',s:'なし',n:'外す',d:'眼鏡を掛けません。',p:{}},
];
const LIM={lw:[36,68],lh:[22,58],rt:[0,1],rb:[0,1],tp:[-.1,.3],ti:[-6,12],cut:[0,1],pl:[0,1],rim:[0,3],w:[.6,6],em:[0,1.5],d:[1,5],bt:[0,3],bw:[8,34],bh:[.3,.95],ba:[-2,9],bk:[.6,5],pad:[0,1],tt:[.8,7],th:[.3,1],mt:[0,1],lo:[0,.5],gy:[-12,12],gs:[0,14],gd:[1,10],wr:[0,24],kd:[0,1],wo:[0,2],brow:[0,1],dbl:[0,1],es:[0,4],ts:[0,3],tw:[-4,4],tr:[0,2],tip:[0,1],pat:[0,3],orn:[0,3],fx:[0,2],bv:[0,4],fac:[0,24],lt:[.8,4],ea:[.05,1],ref:[0,2],lg:[0,1],pn:[4,12],wg:[0,8],ed:[0,1]};
// 調整項目。opts があれば選択肢(値は番号)。def は土台の初期値で、形を選ぶとその形の値が初期値になる
const PARAMS=[
 {g:'枠',id:'rim',n:'枠の囲み方',opts:['全部','上だけ','下だけ','なし']},{g:'枠',id:'w',n:'枠の太さ',min:.8,max:5,step:.1,unit:'mm'},{g:'枠',id:'em',n:'上側の強調',min:0,max:1.5,step:.05},{g:'枠',id:'d',n:'枠の厚み',min:1,max:5,step:.1,unit:'mm'},
 {g:'レンズ',id:'lw',n:'レンズの幅',min:42,max:64,step:.5,unit:'mm'},{g:'レンズ',id:'lh',n:'レンズの高さ',min:26,max:54,step:.5,unit:'mm'},{g:'レンズ',id:'rt',n:'上の角の丸み',min:0,max:1,step:.02},{g:'レンズ',id:'rb',n:'下の角の丸み',min:0,max:1,step:.02},{g:'レンズ',id:'tp',n:'下のすぼまり',min:-.1,max:.3,step:.01},{g:'レンズ',id:'ti',n:'つり上がり',min:-5,max:10,step:.2,unit:'mm'},{g:'レンズ',id:'cut',n:'上の直線',min:0,max:1,step:.02},{g:'レンズ',id:'pl',n:'六角の強さ',min:0,max:1,step:.02},
 {g:'橋とつる',id:'bt',n:'橋の形',opts:['アーチ','太い付け根','二本','まっすぐ']},{g:'橋とつる',id:'bw',n:'橋の幅',min:12,max:28,step:.5,unit:'mm'},{g:'橋とつる',id:'bh',n:'橋の高さ',min:.35,max:.92,step:.01},{g:'橋とつる',id:'ba',n:'橋の反り',min:-1,max:8,step:.2,unit:'mm'},{g:'橋とつる',id:'bk',n:'橋の太さ',min:.8,max:4.5,step:.1,unit:'mm'},{g:'橋とつる',id:'pad',n:'鼻あて',opts:['なし','あり']},{g:'橋とつる',id:'tt',n:'つるの太さ',min:1,max:6,step:.1,unit:'mm'},{g:'橋とつる',id:'th',n:'つるの付く高さ',min:.45,max:.97,step:.01},
 {g:'素材と色',id:'mt',n:'素材',opts:['金属','樹脂']},{g:'素材と色',id:'gc',n:'枠の色',color:true,swatches:['#b04477','#8e2f4f','#c9a25e','#b9bac6','#6a6874','#3a3438','#7a4a30','#d9a0b4','#3c4a78']},{g:'素材と色',id:'lc',n:'レンズの色',color:true,swatches:['#ffffff','#f3d9a8','#e8b4c6','#b9d4ea','#8a8792']},{g:'素材と色',id:'lo',n:'レンズの濃さ',min:0,max:.5,step:.02},
 {g:'掛け方',id:'gy',n:'掛ける高さ',min:-8,max:6,step:.2,unit:'mm'},{g:'掛け方',id:'gs',n:'鼻先への寄り',min:0,max:12,step:.2,unit:'mm'},{g:'掛け方',id:'gd',n:'顔からの距離',min:2,max:9,step:.2,unit:'mm'},{g:'掛け方',id:'wr',n:'正面の反り',min:4,max:20,step:.5,unit:'mm'},
 // ここから下は「女性用」と「フレームレス」の形だけに効く(fine)
 {g:'細工',fine:1,id:'wg',n:'目尻側のはね',min:0,max:6,step:.1,unit:'mm'},{g:'細工',fine:1,id:'wo',n:'目尻側の太り',min:0,max:1.8,step:.05},{g:'細工',fine:1,id:'es',n:'つるの付け根の形',opts:['素直','流れる線','段','二本の線','葉']},{g:'細工',fine:1,id:'ts',n:'つるの形',opts:['細い','波','透かし','先細り']},{g:'細工',fine:1,id:'tw',n:'つるの波',min:0,max:3,step:.1,unit:'mm'},{g:'細工',fine:1,id:'tip',n:'つる先のカバー',opts:['なし','あり']},{g:'細工',fine:1,id:'orn',n:'飾り',opts:['なし','小さな石','粒の並び','しずく']},{g:'細工',fine:1,id:'pat',n:'樹脂の柄',opts:['無地','べっ甲','透明','上から下へ薄く']},{g:'細工',fine:1,id:'c2',n:'金具の色',color:true,swatches:['#dcb469','#eab7a8','#c4c6d2','#6a6874','#b8487f']},{g:'細工',fine:1,id:'c3',n:'つる先の色',color:true,swatches:['#f6dfdd','#f3e6d8','#dfe3ee','#b04477','#a8672f','#3a3438']},
 {g:'レンズのふち',fine:1,id:'fx',n:'縁なしの留め方',opts:['ねじ','二点','はさむ']},{g:'レンズのふち',fine:1,id:'bv',n:'面取りの幅',min:.4,max:3.5,step:.05,unit:'mm'},{g:'レンズのふち',fine:1,id:'fac',n:'カットの面の数',min:0,max:20,step:1},{g:'レンズのふち',fine:1,id:'ec',n:'ふちの色',color:true,swatches:['#a9c4cf','#cf4f8d','#d9a3b4','#a9bfdc','#8a8792']},{g:'レンズのふち',fine:1,id:'ea',n:'ふちの濃さ',min:.1,max:1,step:.02},{g:'レンズのふち',fine:1,id:'ref',n:'映り込みの帯',min:0,max:1.8,step:.05},{g:'レンズのふち',fine:1,id:'lg',n:'下だけ色づく',min:0,max:1,step:.05}];
for(const q of PARAMS)q.def=V0[q.id];
// 保存する形は {id, p}。p は選んだ形との差だけ。知らない項目、範囲の外、変な色はここで捨てる
function clean(x){const o={id:'now',p:{}};if(!x||typeof x!=='object')return o;if(LIST.some(b=>b.id===x.id))o.id=x.id;if(o.id==='now'||o.id==='none')return o;const b=params(o.id);if(x.p&&typeof x.p==='object')for(const k in V0){if(!Object.hasOwn(x.p,k))continue;const v=x.p[k];if(typeof V0[k]==='string'){if(/^#[0-9a-f]{6}$/i.test(v)&&v.toLowerCase()!==b[k])o.p[k]=v.toLowerCase()}else if(Number.isFinite(v)){const[l,h]=LIM[k],q=Math.max(l,Math.min(h,v));if(Math.abs(q-b[k])>1e-6)o.p[k]=q}}return o}
const byId=i=>LIST.find(b=>b.id===i)||LIST[0];
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)},lerp=(a,b,t)=>a+(b-a)*t;
// 顔の面の前後。範囲の外は null
function depthAt(f,x,y){const d=f.depth,u=(Math.abs(x)-d.x0)/d.step,v=(y-d.y0)/d.step,i=Math.floor(u),j=Math.floor(v);if(i<0||j<0||i>=d.nx-1||j>=d.ny-1)return null;const q=[[0,0],[1,0],[0,1],[1,1]].map(([a,b])=>d.z[(j+b)*d.nx+i+a]);if(q.some(z=>z==null))return null;const a=u-i,b=v-j;return lerp(lerp(q[0],q[1],a),lerp(q[2],q[3],a),b)}
// レンズの輪郭(片方、中心が原点、外向きが +x、上が +y)。mm
const M=64;
function outline(p,M=64){const a=p.lw/2,b=p.lh/2,nt=lerp(7,2,Math.pow(p.rt,.55)),nb=lerp(7,2,Math.pow(p.rb,.55)),raw=[],K=M>64?1536:360,pw=(v,n)=>Math.sign(v)*Math.pow(Math.abs(v),2/n);
 for(let i=0;i<K;i++){const t=i/K*Math.PI*2,c=Math.cos(t),s=Math.sin(t),k=.5+.5*Math.tanh(s*3),n=lerp(nb,nt,k);let x=a*pw(c,n),y=b*pw(s,n);
  if(p.pl>0){const q=p.pn||6,st=Math.PI*2/q,w=(((t+(q%4?0:st/2))%st)+st)%st-st/2,r=Math.cos(st/2)/Math.cos(w)*1.06;x=lerp(x,a*r*c,p.pl);y=lerp(y,b*r*s/.92,p.pl)}
  if(p.cut>0){const m=b*lerp(1,.62,p.cut),e=b*.05;if(y>m-e*2)y=m-e*Math.log(1+Math.exp(-(y-m)/e))}
  x*=1+p.tp*y/b;y+=p.ti*x/a*(.35+.65*(y>0?1:.25));if(p.wg>0){const q=Math.atan2(s,c)-.56,e=Math.exp(-q*q/.11)*p.wg;x+=e*.62;y+=e*.78}raw.push([x,y])}
 // 等間隔に取り直す
 let L=[0];for(let i=1;i<=K;i++){const u=raw[i%K],v=raw[i-1];L.push(L[i-1]+Math.hypot(u[0]-v[0],u[1]-v[1]))}let o=[],j=0;for(let i=0;i<M;i++){const s=L[K]*i/M;while(L[j+1]<s)j++;const t=(s-L[j])/((L[j+1]-L[j])||1);o.push([0,1].map(q=>lerp(raw[j][q],raw[(j+1)%K][q],t)))}
 const sm=(p.pl>0?2:1)+(M>64?2:0);for(let k=0;k<sm;k++)o=o.map((v,i)=>{const u=o[(i+M-1)%M],w=o[(i+1)%M];return[0,1].map(q=>(u[q]+2*v[q]+w[q])/4)});
 const yy=o.map(v=>v[1]),m=(Math.max(...yy)+Math.min(...yy))/2,h=(Math.max(...yy)-Math.min(...yy))/2;return{pts:o.map(v=>[v[0],v[1]-m]),h}}
function mesh(){return{pos:[],nor:[],col:[],idx:[]}}
// 道すじに沿って断面を動かす。pts は m。size(i)=[横の半分, 縦の半分]、axis(i)=[横の向き, 縦の向き]
function sweep(m,pts,axis,size,{closed=false,sq=2,shade=0,n=10}={}){const N=pts.length,base=m.pos.length/3;
 for(let i=0;i<N;i++){const[A,B]=axis(i),[a,b]=size(i);for(let k=0;k<n;k++){const t=(k+.5)/n*Math.PI*2,c=Math.cos(t),s=Math.sin(t),f=v=>Math.sign(v)*Math.pow(Math.abs(v),2/sq),x=a*f(c),y=b*f(s),q=nrm(add(A.map(v=>v*Math.sign(c)*Math.pow(Math.abs(c),2-2/sq)/a),B.map(v=>v*Math.sign(s)*Math.pow(Math.abs(s),2-2/sq)/b)));m.pos.push(...add(add(pts[i],A,x),B,y));m.nor.push(...q);const g=1-shade*Math.max(0,.25-q[1])*.55;m.col.push(g,g,g,1)}}
 const S=closed?N:N-1;for(let i=0;i<S;i++)for(let k=0;k<n;k++){const a=base+i*n+k,b=base+i*n+(k+1)%n,c=base+((i+1)%N)*n+k,d=base+((i+1)%N)*n+(k+1)%n;m.idx.push(a,b,c,b,d,c)}
 if(!closed)for(const[i,f]of[[0,1],[N-1,-1]]){const c=m.pos.length/3,T=nrm(sub(pts[i],pts[i+f]));m.pos.push(...add(pts[i],T,size(i)[0]*.3));m.nor.push(...T);m.col.push(1,1,1,1);for(let k=0;k<n;k++){const a=base+i*n+k,b=base+i*n+(k+1)%n;f>0?m.idx.push(c,b,a):m.idx.push(c,a,b)}}}
function curve(P,n){const o=[];for(let i=0;i<P.length-1;i++){const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(P.length-1,i+2)];for(let k=0;k<n;k++){const t=k/n;o.push([0,1,2].map(q=>.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(3*b[q]-a[q]-3*c[q]+d[q])*t*t*t)))}}o.push(P[P.length-1]);return o}
function transport(pts,up){const ax=[];let U=up;pts.forEach((p,i)=>{const T=nrm(sub(pts[Math.min(pts.length-1,i+1)],pts[Math.max(0,i-1)]));U=nrm(add(U,T,-dot(U,T)));ax.push([cross(U,T),U])});return i=>ax[i]} // [横, 縦]、横×縦=-T
const mirror=m=>{const o={pos:m.pos.map((v,i)=>i%3?v:-v),nor:m.nor.map((v,i)=>i%3?v:-v),col:m.col.slice(),idx:[]};for(let i=0;i<m.idx.length;i+=3)o.idx.push(m.idx[i],m.idx[i+2],m.idx[i+1]);return o};
const join=(a,b)=>{const k=a.pos.length/3;a.pos.push(...b.pos);a.nor.push(...b.nor);a.col.push(...b.col);a.idx.push(...b.idx.map(i=>i+k));return a};
const shadeHex=(h,k,t)=>'#'+[1,3,5].map((i,j)=>Math.max(0,Math.min(255,Math.round(parseInt(h.substr(i,2),16)*k[j]+t[j]))).toString(16).padStart(2,'0')).join('');
// ---- 作り込んだ眼鏡(女性用とフレームレス)。太さの強弱、智、飾り、留め具、厚みのあるレンズを作る ----
// 部品は5つ: glasses=枠, lens=レンズの面, more=[gmetal 金具, ledge レンズのふち, lshine セル塗りだけの光]
const linc=h=>[1,3,5].map(i=>{const v=parseInt(h.substr(i,2),16)/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)}),hex=c=>'#'+c.map(v=>{v=Math.max(0,Math.min(1,v));v=v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055;return Math.round(v*255).toString(16).padStart(2,'0')}).join(''),mixc=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t)),sst=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const KEY=nrm([.34,.66,.67]);
// 決まった並びの乱数から作る、なめらかなむら(べっ甲の斑)
const h3=(x,y,z)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)},noise=(x,y,z)=>{const i=[x,y,z].map(Math.floor),f=[x-i[0],y-i[1],z-i[2]].map(v=>v*v*(3-2*v));let o=0;for(let a=0;a<8;a++){const q=[a&1,a>>1&1,a>>2&1];o+=h3(i[0]+q[0],i[1]+q[1],i[2]+q[2])*q.reduce((s,v,k)=>s*(v?f[k]:1-f[k]),1)}return o};
function tube(m,pts,axis,size,col,{closed=false,sq=2,n=10,cap=.35}={}){const N=pts.length,base=m.pos.length/3,pw=v=>Math.sign(v)*Math.pow(Math.abs(v),2/sq),dn=v=>Math.sign(v)*Math.pow(Math.abs(v),2-2/sq);
 const put=(p,q,i)=>{m.pos.push(...p);m.nor.push(...q);m.col.push(...col(q,i,p),1)};
 for(let i=0;i<N;i++){const[A,B]=axis(i),[a,b]=size(i);for(let k=0;k<n;k++){const t=(k+.5)/n*Math.PI*2,c=Math.cos(t),s=Math.sin(t),q=nrm(add(A.map(v=>v*dn(c)/a),B.map(v=>v*dn(s)/b)));put(add(add(pts[i],A,a*pw(c)),B,b*pw(s)),q,i)}}
 for(let i=0;i<(closed?N:N-1);i++)for(let k=0;k<n;k++){const a=base+i*n+k,b=base+i*n+(k+1)%n,c=base+((i+1)%N)*n+k,d=base+((i+1)%N)*n+(k+1)%n;m.idx.push(a,b,c,b,d,c)}
 if(!closed)for(const[i,f]of[[0,1],[N-1,-1]]){const c=m.pos.length/3,T=nrm(sub(pts[i],pts[i+f]));put(add(pts[i],T,Math.min(...size(i))*cap),T,i);for(let k=0;k<n;k++){const a=base+i*n+k,b=base+i*n+(k+1)%n;f>0?m.idx.push(c,b,a):m.idx.push(c,a,b)}}}
function bead(m,c,r,col,{tilt=0,n=8,q=6}={}){const k=m.pos.length/3,ca=Math.cos(tilt),sa=Math.sin(tilt),rot=s=>[s[0]*ca+s[2]*sa,s[1],-s[0]*sa+s[2]*ca];for(let i=0;i<=q;i++)for(let j=0;j<n;j++){const a=i/q*Math.PI,b=j/n*Math.PI*2,v=[Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)],w=rot(nrm(v.map((x,i)=>x/r[i])));m.pos.push(...add(c,rot(v.map((x,i)=>x*r[i])),.001));m.nor.push(...w);m.col.push(...col(w,0,c),1)}for(let i=0;i<q;i++)for(let j=0;j<n;j++){const a=k+i*n+j,b=k+i*n+(j+1)%n;m.idx.push(a,b,a+n,b,b+n,a+n)}}
// 頂点の色(明るさそのまま)を、部品の地の色と掛ける色に分ける
function split(m){const mx=[1e-4,1e-4,1e-4];for(let i=0;i<m.col.length;i+=4)for(let k=0;k<3;k++)mx[k]=Math.max(mx[k],m.col[i+k]);for(let i=0;i<m.col.length;i+=4)for(let k=0;k<3;k++)m.col[i+k]/=mx[k];return hex(mx)}
function fine(p,f){const mm=.001,M=128,o=outline(p,M),h=o.h,noRim=p.rim===3,metal=p.mt<.5,N=M,pts=o.pts,nn=pts.map((v,i)=>{const a=pts[(i+M-1)%M],b=pts[(i+1)%M],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[1]-a[1])/l,-(b[0]-a[0])/l]});
 const R=mesh(),T=mesh(),L=mesh(),E=mesh(),S=mesh(); // 枠, 金具, レンズ, ふち, 光
 const main=linc(p.gc),acc=linc(p.c2),tip=linc(p.c3);
 // 色: 金属は上向きの面に細い照り、下に落ちた色。樹脂はべっ甲の斑、透明、上下の濃淡
 const metalCol=c=>q=>{const k=dot(q,KEY),hi=mixc(c,[1,1,1],.72),lo=c.map((v,i)=>v*[.52,.46,.5][i]);return k>.9?hi:k>.55?c:mixc(lo,c,sst(-.55,.5,k))};
 const resinCol=c=>(q,i,pt)=>{let v=c;if(p.pat===1){const s=pt.map(x=>x/mm),a=noise(s[0]*.15+7,s[1]*.19,s[2]*.13),b=noise(s[0]*.5,s[1]*.55+3,s[2]*.3),t=sst(.40,.60,a*.78+b*.22);v=mixc(c.map((x,k)=>x*[.15,.085,.07][k]+[.006,.002,.002][k]),c,t)}if(p.pat===3){const y=(pt[1]/mm-cy)/h;v=mixc(mixc(c,[1,.97,.97],.78),c,sst(-.5,.75,y))}const k=dot(q,KEY);if(p.pat===2){const e=Math.pow(1-Math.abs(q[2]),1.4);return k>.9?[1,1,1]:mixc(mixc(c,[1,1,1],.55),c.map((v,i)=>v*[.86,.62,.68][i]),e)}return k>.93?mixc(v,[1,1,1],.38):v};
 const mc=metalCol(metal?main:acc),ac=metalCol(acc),rc=metal?mc:resinCol(main),tc=q=>dot(q,KEY)>.92?mixc(tip,[1,1,1],.4):tip;
 const G=metal?R:T; // 金属の枠なら金具も枠と同じ部品に入れる
 // 枠の太さ: 上(em)と、外の上の角(wo)で太く、鼻の側と下で細く
 const ang=i=>Math.atan2(pts[i][1]/h,pts[i][0]/(p.lw/2)),wAt=i=>{const y=pts[i][1]/h,a=ang(i)-.62;return noRim?0:p.w*(1+p.em*sst(-.1,.9,y)+p.wo*Math.exp(-a*a/.16))*(1-.28*sst(.2,1,-pts[i][0]/(p.lw/2))*sst(.6,-.4,y))};
 const cx=(p.bw+p.lw)/2+(noRim?0:p.w*.7),cy=f.eyeY/mm+p.gy-p.gs,bend=x=>-p.wr*Math.pow(x/78,2);
 const lens=pts.map(v=>[v[0]+cx,v[1]+cy]),mid=pts.map((v,i)=>[v[0]+cx+nn[i][0]*wAt(i)/2,v[1]+cy+nn[i][1]*wAt(i)/2]);
 const side=(sgn,t)=>{let b=0,bd=1e9;const y=(t-.5)*2*h;pts.forEach((v,i)=>{if(v[0]*sgn>0&&Math.abs(v[1]-y)<bd){bd=Math.abs(v[1]-y);b=i}});return b};
 const ib=side(-1,p.bh),it=side(1,p.th),inset=noRim?2.9:0,half=mid[ib][0]+inset,by=mid[ib][1];
 const TH=noRim?p.lt:1.2,rise=p.bt===3?0:p.ba;
 let z0=-1e9;const chk=(x,y,g)=>{const d=depthAt(f,x*mm,y*mm);if(d!=null)z0=Math.max(z0,d/mm+g-bend(x))};mid.forEach(v=>chk(v[0],v[1],p.gd+(noRim?TH/2+.9:p.d/2)));for(let i=0;i<=6;i++)chk(half*i/6,by+rise*(1-i*i/36),1.3+p.bk/2+(noRim?TH/2+.5:0));
 const at=(x,y,dz=0)=>[x*mm,y*mm,(z0+bend(x)+dz)*mm],zN=x=>nrm([2*p.wr*x/(78*78),0,1]),fr=i=>{const v=nn[i],Z=zN(mid[i][0]),A=nrm(add([v[0],v[1],0],Z,-dot([v[0],v[1],0],Z)));return[A,Z]};
 const run=f2=>{let s=0;while(s<M&&f2(s%M))s++;while(s<2*M&&!f2(s%M))s++;const r=[];for(let i=s;r.length<M&&f2(i%M);i++)r.push(i%M);return r},all=[...Array(M).keys()];
 const ring=(m,ids,closed,w,d,col,off=0,dz=0,e=1)=>{const P=ids.map(i=>add(at(mid[i][0],mid[i][1],dz),fr(i)[0],off(i)*mm));tube(m,P,k=>{const[A,Z]=fr(ids[k]);return[A,Z.map(x=>-x)]},k=>{const t=closed?1:Math.pow(Math.sin(Math.PI*Math.max(.02,Math.min(.98,k/(ids.length-1)))),e);return[Math.max(.12,w(ids[k])*t)/2*mm,Math.max(.25,d*(closed?1:.45+.55*t))/2*mm]},col,{closed,sq:metal?2.2:3.2,n:12})};
 const zero=()=>0;
 // ---- 枠 ----
 let cut=0;
 if(p.rim===0){
  if(p.brow>0){ // 眉のような上の枠: 下は細い金属の線
   ring(G,all,true,()=>.95,1.1,metal?mc:ac,i=>-wAt(i)/2+.45);
   const ids=run(i=>{const a=ang(i);return a>-.02&&a<2.72});ring(R,ids,false,i=>p.w*(1+p.em*.5+p.wo*Math.exp(-Math.pow(ang(i)-.72,2)/.22)),p.d,rc,i=>(p.w*(.5+p.wo*.5*Math.exp(-Math.pow(ang(i)-.72,2)/.22)))-wAt(i)/2+.25,.25,.42);
  }else{ring(R,all,true,wAt,p.d,rc,zero);
   if(!metal&&p.pat!==2)ring(T,all,true,()=>.75,p.d*.72,ac,i=>-wAt(i)/2-.05,.35); // 内側の金属の線
   if(metal&&p.dbl>0){const ids=run(i=>pts[i][1]>-.15*h);ring(R,ids,false,()=>.7,.8,mc,i=>1.5*p.dbl*sst(-.15,.75,pts[i][1]/h),.2,.3)}}
 }else if(!noRim){cut=p.rim===1?-.05*h:.56*h;ring(R,run(i=>p.rim===1?pts[i][1]>cut:pts[i][1]<cut),false,wAt,p.d,rc,zero,0,.3)}
 // ---- レンズ: 前に少しふくらんだ面 ----
 const disc=(m,z,flip,cols,n=5)=>{const b=m.pos.length/3;m.pos.push(...at(cx,cy,z(0)));m.nor.push(...zN(cx).map(v=>flip?-v:v));m.col.push(...cols(0,0),1);for(let r=1;r<=n;r++)for(let i=0;i<M;i++){const s=r/n,x=cx+pts[i][0]*s*edge(i),y=cy+pts[i][1]*s*edge(i),q=nrm(add(zN(x),[pts[i][0]*s*.0045,pts[i][1]*s*.0045,0]));m.pos.push(...at(x,y,z(s)));m.nor.push(...q.map(v=>flip?-v:v));m.col.push(...cols(s,pts[i][1]*s/h),1)}
  for(let i=0;i<M;i++){const j=(i+1)%M,w=(a,c,d)=>flip?m.idx.push(a,d,c):m.idx.push(a,c,d);w(b,b+1+i,b+1+j);for(let r=0;r<n-1;r++){const a=b+1+r*M+i,c=b+1+r*M+j;w(a,a+M,c);w(c,a+M,c+M)}}};
 const bevel=noRim||p.rim?p.bv:0,Fn=noRim&&p.fac>2?Math.round(p.fac):0,E1=(()=>{const e=pts.map(v=>1-bevel/Math.max(8,Math.hypot(v[0],v[1])));if(!Fn)return e;const b0=pts.map(v=>1-bevel*.42/Math.hypot(v[0],v[1]));return e.map((_,i)=>{const g=Math.floor(i/M*Fn),a=Math.round(g*M/Fn)%M,b=Math.round((g+1)*M/Fn)%M,A=pts[a].map(v=>v*b0[a]),B=pts[b].map(v=>v*b0[b]),d=[B[0]-A[0],B[1]-A[1]],q=pts[i],t=(A[0]*d[1]-A[1]*d[0])/((q[0]*d[1]-q[1]*d[0])||1);return Math.min(b0[i],Math.max(.5,t))})})(),edge=i=>E1[i],dome=s=>TH/2+.7*(1-s*s);
 const lt=linc(p.lc),lw3=[1,1,1];disc(L,dome,false,()=>lw3);
 if(p.lg>0){const b=E.pos.length/12;disc(E,s=>dome(s)+.05,false,()=>lt,8);const q=E.pos.length/3;for(let i=E.pos.length/3-8*M-1;i<q;i++){const y=(E.pos[i*3+1]/mm-cy)/h;E.col[i*4+3]=p.lg*sst(.25,-.75,y)*.62}}
 // ---- 枠のない縁: 面取り、側面、裏の面取り。面ごとに明るさを変える ----
 const ec=linc(p.ec),tone=(q,k=1)=>{const d=dot(nrm(q),KEY);return mixc(ec.map(v=>v*.62),mixc(ec,[1,1,1],.85),sst(.15,.95,d)*k)};
 if(bevel>0){const on=i=>noRim||(p.rim===1?pts[i][1]<cut+1:pts[i][1]>cut-1),F=Fn,fade=(i,inn)=>{const a=ang(i),k=.30+.55*Math.pow(.5+.5*Math.cos(a+1.25),2)+.35*Math.pow(.5+.5*Math.cos(a-2.5),6);return Math.min(1,F?.55+.45*k:k*(inn?.55:1)+p.ed*.35)},band=(i,j,a,b,q0,q1)=>{const k=E.pos.length/3,t=[[i,a,q0],[j,a,q1],[i,b,q0],[j,b,q1]];for(const[u,w,q]of t){E.pos.push(...w(u));E.nor.push(...q);E.col.push(...tone(q),fade(u,w===inr||w===inb))}E.idx.push(k,k+2,k+1,k+1,k+2,k+3)};
  const inr=i=>at(cx+pts[i][0]*edge(i),cy+pts[i][1]*edge(i),TH/2),inb=i=>at(cx+pts[i][0]*edge(i),cy+pts[i][1]*edge(i),-TH/2),of=i=>at(lens[i][0],lens[i][1],TH*.18),ob=i=>at(lens[i][0],lens[i][1],-TH*.18),sl=(i,k)=>{const A=[nn[i][0],nn[i][1],0];return nrm(add(A.map(v=>v*.62),zN(lens[i][0]),k))};
  const nf=i=>{if(!F)return i;const g=Math.floor(i/M*F);return Math.round((g+.5)*M/F)%M};
  for(const step of[2,1,0])for(let i=0;i<M;i++){if(!on(i))continue;const j=(i+1)%M,a=nf(i),b=F?a:j,A=[nn[a][0],nn[a][1],0],B=[nn[b][0],nn[b][1],0];step===0?band(i,j,inr,of,sl(a,.78),sl(b,.78)):step===1?band(i,j,of,ob,A,B):band(i,j,ob,inb,sl(a,-.78),sl(b,-.78))}
  if(p.ed>0){const k0=E.pos.length/3,W=[0,1.2,2.8,5],al=[.55,.30,.11,0];for(let r=0;r<4;r++)for(let i=0;i<M;i++){const l=Math.hypot(pts[i][0],pts[i][1]),s=edge(i)*(1-W[r]/l);E.pos.push(...at(cx+pts[i][0]*s,cy+pts[i][1]*s,r?dome(s)+.03:TH/2));E.nor.push(...zN(cx));E.col.push(...ec,al[r]*p.ed*(.55+.45*Math.sin(ang(i)*1+2.4)))}for(let r=0;r<3;r++)for(let i=0;i<M;i++){const j=(i+1)%M,a=k0+r*M+i,b=k0+r*M+j;E.idx.push(a,a+M,b,b,a+M,b+M)}}
  // セル塗りの光: 外の上と、内の下に、先の細い白い線
  const arc=(c,w,t)=>{const ids=run(i=>Math.abs(((ang(i)-c+9.4248)%6.2832)-3.1416)<w&&on(i)),n=ids.length;for(let k=0;k<n-1;k++){const b=S.pos.length/3;for(const u of[k,k+1]){const i=ids[u],s=Math.sin(Math.PI*u/(n-1)),m2=bevel*.5;for(const e of[-1,1]){const r=-m2+e*t*s/2;S.pos.push(...add(at(lens[i][0]+nn[i][0]*r,lens[i][1]+nn[i][1]*r,TH/2+.25),[0,0,0]));S.nor.push(...zN(cx));S.col.push(1,1,1,1)}}S.idx.push(b,b+1,b+2,b+2,b+1,b+3)}};
  arc(.9,.5,bevel*.75);arc(2.6,.22,bevel*.55);arc(-2.1,.34,bevel*.6);arc(-.5,.2,bevel*.5)}
 // レンズの映り込み: 斜めの帯を2本、外の上に寄せて
 if(p.ref>0)for(const[a,b]of[[.30,.30+.17*p.ref],[.30+.25*p.ref,.30+.31*p.ref]]){const u=nrm([.80,.60,0]),W=p.lw/2;let P=pts.map(v=>[v[0]*.86,v[1]*.84]);const clip=(d,c)=>{const q=[];P.forEach((v,i)=>{const w=P[(i+1)%P.length],s=d[0]*v[0]+d[1]*v[1]-c,t=d[0]*w[0]+d[1]*w[1]-c;if(s>=0)q.push(v);if(s*t<0)q.push([lerp(v[0],w[0],s/(s-t)),lerp(v[1],w[1],s/(s-t))])});P=q};clip([u[0],u[1]],a*W);clip([-u[0],-u[1]],-b*W);if(P.length<3)continue;const k=S.pos.length/3;for(const v of P){S.pos.push(...at(cx+v[0],cy+v[1],dome(Math.hypot(v[0]/W,v[1]/h))+.3));S.nor.push(...zN(cx));S.col.push(1,1,1,1)}for(let i=1;i<P.length-1;i++)S.idx.push(k,k+i,k+i+1)}
 // ---- 智(枠とつるのつなぎ)とつる ----
 const ae=noRim?[lens[it][0],lens[it][1]]:[mid[it][0],mid[it][1]],hx=Math.max(f.hingeX/mm,ae[0]+(noRim?1.6:wAt(it)*.5)+.9),back=noRim?-TH/2-.55:0,tt=p.tt,sgnUp=[0,1,0],ear=f.temple.find(t=>t[1]!=null);
 const hy=ae[1]+(p.es===1?.5:p.es===2?-3.2:0),e0=noRim?at(ae[0]-inset,ae[1],back):at(ae[0]-.3,ae[1]),hz=(z0+bend(hx))*mm;
 const wire=(m,P,n,size,col,o={})=>{const q=curve(P,n),ax=transport(q,sgnUp);tube(m,q,ax,i=>size(i/(q.length-1)),col,{sq:2.3,n:8,...o});return q};
 const H=(dy,dz)=>[hx*mm,(hy+dy)*mm,hz-dz*mm],mixp=(a,b,t,dy=0,dz=0)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)+dy*mm,lerp(a[2],b[2],t)+dz*mm];
 const w0=noRim?1.1:Math.max(.9,Math.min(wAt(it)*.8,metal||p.brow?1.7:2.6)),thin=.62,end=H(0,6.5),Ecol=metal||noRim?mc:ac,sz=(a,b,c)=>t=>{const s=(t<.5?lerp(a,b,sst(0,.5,t)):lerp(b,c,sst(.5,1,t)))/2*mm;return[Math.max(.45*mm,s*thin),s]};
 const e1=at(ae[0]+(hx-ae[0])*.55,ae[1],back*.6);
 if(p.es===0)wire(G,[e0,mixp(e0,e1,.6),e1,H(0,1.9),end],6,sz(w0,Math.max(w0,tt*.9),tt),Ecol);
 if(p.es===1)wire(G,[e0,[e1[0]-.0002,e1[1]+.0007,e1[2]],H(.75,1.9),H(.4,4.0),end],7,sz(w0*.9,tt*1.4,tt*1.06),Ecol); // 流れるように上がって下りる
 if(p.es===2)wire(G,[e0,[e1[0]-.0004,e1[1]+.0002,e1[2]],H(2.3,1.5),H(.6,2.6),H(-.1,4.4),end],6,sz(w0,w0*1.05,tt),Ecol); // 一段下がる
 if(p.es===3){ // 細い線が二本に分かれて、また合わさる
  const i2=side(1,Math.max(.3,p.th-.26)),d=noRim?[lens[i2][0]-inset,lens[i2][1]]:mid[i2],e2=at(d[0]-(noRim?0:.2),d[1],back);wire(G,[e0,[e1[0],e1[1]+.0009,e1[2]],H(1.0,1.9),end],7,sz(w0*.8,1.05,tt*.9),Ecol);wire(G,[e2,[lerp(e2[0],hx*mm,.62),e2[1]+.0006,lerp(e2[2],hz,.5)],H(-2.3,2.1),end],7,sz(.9,1.0,tt*.8),Ecol)}
 if(p.es===4){wire(G,[e0,[e1[0]-.0002,e1[1]+.0005,e1[2]],H(.3,1.8),end],8,t=>{const s=(w0+(3.1-w0)*Math.exp(-Math.pow((t-.5)/.19,2)))*lerp(1,tt/w0,sst(.72,1,t))/2*mm;return[Math.max(.42*mm,s*.42),s]},Ecol)} // 葉のかたち
 // つる
 const tail=f.temple,path=[end],amp=p.tw,L0=end[2]-ear[2],out=Math.max(0,tt*.5-.75)+(p.ts===2?.15:0),yAt=z=>{const k=(end[2]-z)/L0;return k};
 for(const t of tail){if(t[2]>end[2]-.004)continue;const k=yAt(t[2]);path.push([Math.max(t[0],hx*mm)+out*mm,t[1]==null?lerp(end[1],ear[1]+.0004,sst(0,1,k)*.75+k*.25)+amp*mm*Math.sin(Math.PI*2*Math.min(1,k*1.05))*(1-k*.5):t[1]+.0005,t[2]])}
 const tp=curve(path,7),ax=transport(tp,sgnUp),K=tp.map(v=>(end[2]-v[2])/L0),front=p.ts===3?2.1:1,tsz=i=>{const k=K[i],s=tt*lerp(front,1,sst(0,.75,k))*(k>.92?lerp(1,1.12,sst(.92,1.05,k)):1)*(i>tp.length-4?.8:1)/2*mm;return[Math.max(.42*mm,s*thin),s]};
 const iT=K.findIndex(k=>k>.86),temCol=p.tr>0?(p.pat===2?q=>dot(q,KEY)>.9?[1,1,1]:mixc(main,[1,1,1],.5):rc):Ecol,body=(a,b)=>tube(p.tr>0&&!metal?R:G,tp.slice(a,b),i=>ax(i+a),i=>tsz(i+a),(q,i,pt)=>temCol(q,i,pt),{sq:2.4,n:8});
 if(p.ts===2){const a=2,b=K.findIndex(k=>k>.5);for(const s of[1,-1]){const P=tp.slice(0,b+1).map((v,i)=>{const t=Math.max(0,Math.min(1,(i-a)/(b-a)));return[v[0],v[1]+s*1.55*mm*Math.pow(Math.sin(Math.PI*t),.9),v[2]]}),x=transport(P,sgnUp);tube(G,P,x,i=>[.45*mm,(i<a?tt*.5:.48)*mm],Ecol,{n:8})}body(b-1,iT+2)}else body(0,iT+2); // 透かし
 {const P=tp.slice(iT);tube(p.tip>0?R===G?R:R:G,P,i=>ax(i+iT),i=>{const[a,b]=tsz(i+iT),k=p.tip>0?1+.55*sst(0,3,i):1;return[a*k*1.15,b*k]},p.tip>0?tc:temCol,{sq:2.2,n:10})}
 if(p.tr===2){const a=0,b=iT+4;tube(T,tp.slice(a,b),i=>ax(i+a),()=>[.4*mm,.42*mm],ac,{n:8})} // 透明なつるの中の金の芯
 // 丁番のねじ
 bead(G,add(H(0,5.2),[1,0,0],tt*thin*.5*mm),[.3,.6,.62],Ecol);
 // ---- 飾り ----
 const gem=(q,i,pt)=>{const k=dot(q,KEY);return k>.82?[1,1,1]:mixc(linc(p.gm),[1,1,1],.15+.55*sst(-.2,.8,k))};
 if(p.orn===1){for(let k=0;k<3;k++){const t=.35+k*.28,q=mixp(at(ae[0]+.2,ae[1]+(p.es===1?.6:0),(noRim?0:p.d/2)+.35),H(p.es===1?1.3:0,.3),t,0,.5);bead(G,add(q,[0,0,1],-.0003),[1.0,1.0,.5],Ecol);bead(T===G?T:S===G?S:R,add(q,[0,0,1],.00025),[.72,.72,.6],gem,{n:6,q:4})}}
 if(p.orn===2){const ids=run(i=>{const a=ang(i);return a>.25&&a<2.5});for(let k=3;k<ids.length-3;k+=2){const i=ids[k];bead(G,add(at(mid[i][0],mid[i][1],p.d/2*.9),fr(i)[0],0),[.42,.42,.35],ac,{n:6,q:4})}} // 粒の並び
 if(p.orn===3){const q=add(H(0,0),[0,0,1],.0003);bead(T,[q[0],q[1]-.0034,q[2]-.0012],[.95,1.5,.95],gem,{n:10,q:8});wire(G,[H(-.6,1.4),[q[0],q[1]-.0016,q[2]-.0012],[q[0],q[1]-.0022,q[2]-.0012]],3,()=>[.22*mm,.22*mm],Ecol)} // 小さなしずく
 // ---- 縁なしの留め具 ----
 const nut=(x,y,r=1.05)=>{const z=TH/2+.1+.0;tube(G,[at(x,y,z),at(x,y,z+.5)],()=>[[1,0,0],[0,1,0]].map((v,i)=>i?v:v),()=>[r*mm,r*mm],mc,{n:10,cap:.25});tube(G,[at(x,y,-TH/2-.75),at(x,y,-TH/2)],()=>[[1,0,0],[0,1,0]],()=>[r*.85*mm,r*.85*mm],mc,{n:8,cap:.1});tube(G,[at(x,y,-TH/2),at(x,y,TH/2+.1)],()=>[[1,0,0],[0,1,0]],()=>[.42*mm,.42*mm],mc,{n:6})};
 const clamp=(x,y,s)=>{for(const z of[TH/2+.3,-TH/2-.3])wire(G,[at(x+s*.5,y,z),at(x-s*1.4,y,z),at(x-s*3.1,y,z)],3,()=>[.3*mm,.85*mm],mc,{sq:4});wire(G,[at(x+s*.45,y,TH/2+.3),at(x+s*.6,y,0),at(x+s*.45,y,-TH/2-.3)],3,()=>[.3*mm,.85*mm],mc,{sq:4})};
 if(noRim){const put=(x,y,s,q)=>{if(p.fx===2)return clamp(x,y,s);nut(x-s*inset,y);if(p.fx===1){nut(x-s*inset*.95,y-2.7*q,.7);wire(G,[at(x-s*inset,y,back),at(x-s*inset*.95,y-2.7*q,back)],3,()=>[.4*mm,.55*mm],mc)}};put(lens[it][0],lens[it][1],1,1);put(lens[ib][0],lens[ib][1],-1,1)}
 // ---- 鼻あて ----
 if(p.pad>=.5){const px=f.padX/mm,py=f.padY/mm+4.6-p.gs*.5,pz=Math.max(...[-1,0,1].flatMap(a=>[-2.6,0,2.6].map(b=>(depthAt(f,f.padX+a*.0009,(py+b)*mm)||0)/mm-a*.55)))+1.15,i=side(-1,Math.max(.12,Math.min(.9,(py+3-cy)/(2*h)+.5))),to=[px*mm,py*mm,pz*mm],from=noRim?at(half-1.2,by-.3,back):at(mid[i][0],mid[i][1],-p.d*.3);bead(E,to,[.8,3.1,1.75],q=>mixc([.66,.60,.66],[1,1,1],sst(-.2,.9,dot(q,KEY))),{tilt:.5,n:12,q:8});const dx=from[0]-to[0];wire(G,[from,[from[0]-dx*.12,from[1]-.0014,lerp(from[2],to[2],.55)],[from[0]-dx*.5,lerp(from[1],to[1],.7),lerp(from[2],to[2],1.0)-.0006],[to[0]+.0009,to[1]+.0003,to[2]+.0005]],5,()=>[.24*mm,.24*mm],Ecol,{n:6});bead(G,add(to,[.85,.1,.4],mm),[.35,.8,.7],Ecol,{tilt:.5})}
 // ---- 橋: 付け根が太く、中央が細い ----
 const C=mesh(),arch=(y,up,thick,hw,z,zr,m)=>{const q=[],n=12;for(let i=-n;i<=n;i++){const t=i/n,e=1-Math.pow(Math.abs(t),2.4);q.push(at(hw*t,y+up*e,z*(noRim?sst(.45,1,Math.abs(t))*1:1)+zr*e))}tube(m,q,transport(q,sgnUp),i=>{const e=Math.abs(i-n)/n,s=thick*(.82+.5*Math.pow(e,3))/2*mm;return[s*.85,s]},metal||noRim||p.brow?mc:ac,{sq:2.3,n:10})};
 const Cm=mesh();arch(by,rise,p.bk,half+(noRim?0:.2),back,.9,Cm);if(p.bt===2){const i2=side(-1,Math.min(.97,p.bh+.25));arch(mid[i2][1],.5,p.bk*.8,mid[i2][0]+.2,0,.6,Cm)}
 const two=m=>join(m,mirror(m));two(R);two(T);two(L);two(E);two(S);join(G===R?R:T,Cm);
 const arr=m=>({pos:new Float32Array(m.pos),nor:new Float32Array(m.nor),col:new Float32Array(m.col),idx:new Uint16Array(m.idx)}),pr=(m,mt,tintc,o={})=>{const base=split(m);return{base,shade:shadeHex(base,mt?[.66,.6,.68]:[.72,.66,.76],[0,0,0]),line:shadeHex(hex(tintc),mt?[.62,.48,.5]:[.34,.26,.32],[10,4,10]),rim:mt?.55:.5,bias:mt?.04:0,lw:mt?.34:.45,...o}};
 const more=[],clear=p.pat===2,props=pr(R,metal,p.pat===1?main.map(v=>v*.35):main);if(clear){props.alpha=.52;props.line=null}
 if(T.idx.length)more.push({name:'gmetal',mesh:arr(T),props:pr(T,true,acc)});
 if(E.idx.length)more.push({name:'ledge',mesh:arr(E),props:{base:'#ffffff',alpha:p.ea,flat:1,double:1}});
 if(S.idx.length)more.push({name:'lshine',mesh:arr(S),props:{base:'#ffffff',alpha:.62,flat:1,double:1}});
 props.lensBase=p.lg>0?'#ffffff':p.lc;props.lensAlpha=Math.max(.02,p.lo);
 return{glasses:arr(R),lens:arr(L),more,anchors:{frame:at(cx,Math.min(...mid.map(v=>v[1])),p.d/2),corner:[hx*mm,hy*mm,hz],temple:tp[Math.round(tp.length*.35)],lens:at(cx,cy)},front:{lens,mid,w:pts.map((v,i)=>wAt(i)),half,bridge:[...Array(17).keys()].map(i=>{const t=(i-8)/8;return[half*t,by+rise*(1-Math.pow(Math.abs(t),2.4))]}),hinge:[ae,[hx,hy]],cutY:p.rim===1||p.rim===2?cy+cut:0,top:Math.max(...mid.map(v=>v[1])),z0},props}}
function params(id,diff){return Object.assign({},V0,byId(id).p,diff||{})}
function build(p,f){if(p.kd>=.5)return fine(p,f);const mm=.001,o=outline(p),cx=(p.bw+p.lw)/2+(p.rim===3||p.rim===2?0:p.w),cy=f.eyeY/mm+p.gy-p.gs,h=o.h,metal=p.mt<.5,sq=metal?2.2:3.6;
 const bend=x=>-p.wr*Math.pow(x/78,2); // 正面の反り
 // 枠の中心線(レンズの縁から外へ半分)
 const pts=o.pts,nn=pts.map((v,i)=>{const a=pts[(i+M-1)%M],b=pts[(i+1)%M],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return[(b[1]-a[1])/l,-(b[0]-a[0])/l]}),wAt=i=>p.w*(1+p.em*Math.max(0,pts[i][1]/h));
 const lens=pts.map(v=>[v[0]+cx,v[1]+cy]),mid=pts.map((v,i)=>[v[0]+cx+nn[i][0]*wAt(i)/2,v[1]+cy+nn[i][1]*wAt(i)/2]);
 const side=(sgn,t)=>{let b=0,bd=1e9;const y=(t-.5)*2*h;pts.forEach((v,i)=>{if(v[0]*sgn>0&&Math.abs(v[1]-y)<bd){bd=Math.abs(v[1]-y);b=i}});return b};
 const ib=side(-1,p.rim===2?Math.min(p.bh,.62):p.bh),it=side(1,p.rim===2?Math.min(p.th,.84):p.th),by=mid[ib][1],half=mid[ib][0];
 // 橋
 const bridgeY=x=>{const t=1-Math.pow(x/half,2);return by+(p.bt===3?0:p.ba)*t};
 // 顔に当たらず、いちばん近い前後の位置
 let z0=-1e9;const chk=(x,y,g)=>{const d=depthAt(f,x*mm,y*mm);if(d!=null)z0=Math.max(z0,d/mm+g-bend(x))};mid.forEach(v=>chk(v[0],v[1],p.gd+p.d/2));for(let i=0;i<=6;i++)chk(half*i/6,bridgeY(half*i/6),1.2+p.bk/2);
 const at=(x,y,dz=0)=>[x*mm,y*mm,(z0+bend(x)+dz)*mm],R=mesh(),C=mesh(),L=mesh(),Sh=metal?.55:.2;
 const zN=x=>nrm([2*p.wr*x/(78*78),0,1]);
 const rimAxis=ids=>k=>{const i=ids[k],v=nn[i],Z=zN(mid[i][0]),A=nrm(add([v[0],v[1],0],Z,-dot([v[0],v[1],0],Z)));return[A,Z.map(x=>-x)]};
 const full=[...Array(M).keys()];
 const rim=(ids,closed,w)=>sweep(R,ids.map(i=>at(mid[i][0],mid[i][1])),k=>{const[A,Z]=rimAxis(ids)(k);return[A,Z]},k=>{const e=closed?1:Math.min(1,.35+Math.min(k,ids.length-1-k)*.25);return[(w||wAt(ids[k]))/2*mm*e,(w?w:p.d)/2*mm*e]},{closed,sq,shade:Sh,n:metal?8:10});
 const part=f2=>{let s=0;while(f2(s%M))s++;while(!f2(s%M))s++;const r=[];for(let i=s;f2(i%M);i++)r.push(i%M);return r};
 if(p.rim===0)rim(full,true);
 else{const cutY=p.rim===1?-.05*h:.56*h;if(p.rim===1)rim(part(i=>pts[i][1]>cutY),false);if(p.rim===2)rim(part(i=>pts[i][1]<cutY),false);
  // 枠のない縁は、レンズの厚みだけの細い線
  rim(p.rim===3?full:part(i=>p.rim===1?pts[i][1]<=cutY+4:pts[i][1]>=cutY-4),p.rim===3,.45)}
 // 丁番からつる
 const hx=Math.max(f.hingeX/mm,mid[it][0]+p.w*.5+.8),hy=mid[it][1],e0=at(mid[it][0]-.2,hy),ez=e0[2],ear=f.temple.find(t=>t[1]!=null),path=[e0,[lerp(e0[0],hx*mm,.72),hy*mm,ez+bend(hx)*mm*.02-.0006],[hx*mm,hy*mm,ez-.0055]];
 for(const t of f.temple){if(t[2]>ez-.012)continue;const k=(path[2][2]-t[2])/(path[2][2]-ear[2]);path.push([Math.max(t[0],hx*mm*(t[2]>.03?1:0))+Math.max(0,p.tt*(metal?.72:.5)/2-.75)*mm,t[1]==null?lerp(hy*mm,ear[1]+(p.tt*.5)*mm*.6,k):t[1]+p.tt*.3*mm,t[2]])}
 const tp=curve(path,5),thin=metal?.72:.5;sweep(R,tp,transport(tp,[0,1,0]),i=>{const k=i<7?Math.min(1,i/7+.0):1,s=Math.max(Math.min(p.w,p.tt),lerp(Math.max(p.w,p.bk),p.tt,k))/2*mm;return[s*(i<4?.9:thin),s*(i>tp.length-10?1.15:1)]},{sq,shade:Sh,n:8});
 // 縁なしの留め具
 if(p.rim===3)for(const i of[ib,it])ball(R,at(mid[i][0]+(i===ib?1.6:-1.6),mid[i][1],.5),[.9,.9,.7]);
 // 鼻あて
 if(p.pad>=.5){const px=f.padX/mm,py=f.padY/mm-p.gs*.5,pz=(depthAt(f,f.padX,py*mm)||.1)/mm+.5,i=side(-1,Math.max(.12,Math.min(.9,(py+1.5-cy)/(2*h)+.5)));const from=at(mid[i][0],mid[i][1],-p.d*.3),to=[px*mm,py*mm,pz*mm];ball(L,to,[.7,2.8,1.6],.5);const arm=curve([from,[lerp(from[0],to[0],.35),from[1]+.0006,lerp(from[2],to[2],.75)],[to[0]+.0008,to[1],to[2]+.0006]],4);sweep(R,arm,transport(arm,[0,1,0]),()=>[.28*mm,.28*mm],{n:6})}
 // 橋(左右をまたぐ)
 const arch=(y,rise,thick,hw,z)=>{const q=[];for(let i=-8;i<=8;i++){const x=hw*i/8,t=1-i*i/64;q.push(at(x,y+rise*t,z+t*.8))}sweep(C,q,transport(q,[0,1,0]),i=>{const e=Math.abs(i-8)/8,k=metal?1:1+.7*Math.pow(e,3)*(p.bt===1?2:1);return[thick/2*mm*(metal?1:.9),thick/2*mm*k]},{sq,shade:Sh,n:8})};
 arch(by,p.bt===3?0:p.ba,p.bk,half,0);if(p.bt===2){const i2=side(-1,Math.min(.97,p.bh+.24));arch(mid[i2][1],.6,p.bk*.85,mid[i2][0],0)}
 function ball(m,c,r,tilt=0){const k=m.pos.length/3,n=8,q=5,ca=Math.cos(tilt),sa=Math.sin(tilt);for(let i=0;i<=q;i++)for(let j=0;j<n;j++){const a=i/q*Math.PI,b=j/n*Math.PI*2,v=[Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)],u=[v[0]*r[0],v[1]*r[1],v[2]*r[2]],w=nrm([v[0]/r[0],v[1]/r[1],v[2]/r[2]]),rot=s=>[s[0]*ca+s[2]*sa,s[1],-s[0]*sa+s[2]*ca];m.pos.push(...add(c,rot(u),mm));m.nor.push(...rot(w));m.col.push(1,1,1,1)}for(let i=0;i<q;i++)for(let j=0;j<n;j++){const a=k+i*n+j,b=k+i*n+(j+1)%n;m.idx.push(a,b,a+n,b,b+n,a+n)}}
 // レンズ
 {const k=L.pos.length/3,c=at(cx,cy);L.pos.push(...c);L.nor.push(...zN(cx));L.col.push(1,1,1,1);lens.forEach(v=>{L.pos.push(...at(v[0],v[1]));L.nor.push(...zN(v[0]));L.col.push(1,1,1,1)});for(let i=0;i<M;i++)L.idx.push(k,k+1+i,k+1+(i+1)%M)}
 const G=join(join(R,mirror(R)),C),Ln=join(L,mirror(L));
 const arr=m=>({pos:new Float32Array(m.pos),nor:new Float32Array(m.nor),col:new Float32Array(m.col),idx:new Uint16Array(m.idx)});
 return{glasses:arr(G),lens:arr(Ln),anchors:{frame:at(cx,mid.reduce((a,v)=>Math.min(a,v[1]),1e9),p.d/2),corner:[hx*mm,hy*mm,ez],temple:tp[Math.round(tp.length*.35)],lens:at(cx,cy)},front:{lens,mid,w:pts.map((v,i)=>wAt(i)),half,bridge:[...Array(17).keys()].map(i=>{const x=half*(i-8)/8;return[x,bridgeY(x)]}),hinge:[[mid[it][0],hy],[hx,hy]],cutY:p.rim===1?cy-.05*h:p.rim===2?cy+.56*h:0,top:Math.max(...mid.map(v=>v[1])),z0},
  props:{base:p.gc,shade:shadeHex(p.gc,metal?[.58,.55,.64]:[.7,.65,.75],[0,0,0]),line:shadeHex(p.gc,[.46,.38,.48],[6,2,6]),rim:metal?.9:.6,bias:metal?-.06:0,lw:Math.max(.3,Math.min(.55,p.w*.2)),lensBase:p.lc,lensAlpha:Math.max(.02,p.lo)}}}
// 正面の絵(平らな顔と、選ぶ所の小さな絵)。px(x mm, y mm)→絵の座標、k=1mm の大きさ
function draw2d(g,p,b,px,k){if(!b||b.none)return;const F=b.front,L=b.props;g.save();g.lineJoin='round';g.lineCap='round';const path=(a,c)=>{g.beginPath();a.forEach((v,i)=>{const q=px(v[0],v[1]);g[i?'lineTo':'moveTo'](q[0],q[1])});if(c)g.closePath()};
 for(const s of[1,-1]){path(F.lens.map(v=>[v[0]*s,v[1]]),true);g.globalAlpha=p.lo;g.fillStyle=p.lc;g.fill();g.globalAlpha=1}
 const segs=[];for(const s of[1,-1]){const m=F.mid.map(v=>[v[0]*s,v[1]]),N=m.length,on=i=>p.rim===0||(p.rim===1&&F.mid[i][1]>F.cutY)||(p.rim===2&&F.mid[i][1]<F.cutY);for(let i=0;i<N;i++){const j=(i+1)%N;segs.push([[m[i],m[j]],on(i)?F.w[i]:.5])}segs.push([F.hinge.map(v=>[v[0]*s,v[1]]),Math.max(p.w,p.tt*.8)])}segs.push([F.bridge,p.bk]);if(p.bt===2)segs.push([[[-F.half,F.bridge[0][1]+4],[F.half,F.bridge[0][1]+4]],p.bk*.85]);
 for(const[c,e]of[[L.line,.55],[L.base,0]])for(const[a,w]of segs){path(a);g.strokeStyle=c;g.lineWidth=(w+e)*k;g.stroke()}g.restore()}
// 'now' は null(元の部品をそのまま使う)。'none' は空の部品と none:true(眼鏡を外す)
const empty=()=>({pos:new Float32Array(0),nor:new Float32Array(0),col:new Float32Array(0),idx:new Uint16Array(0)});
const make=(x,f)=>{const c=clean(x);if(c.id==='now')return null;if(c.id==='none')return{none:true,glasses:empty(),lens:empty(),more:[],props:{base:'#ffffff',shade:'#ffffff',line:null,rim:0,bias:0,lw:0,lensBase:'#ffffff',lensAlpha:.02},front:null,anchors:null};return build(params(c.id,c.p),f)};
// 眼鏡だけの設定の読み書き(顔の設定とは別)。服装や装飾の欄から使う
const encode=x=>'BG1-'+JSON.stringify(clean(x)),decode=t=>{const m=/BG1-(\{[^\n]*\})/.exec(String(t||''));if(!m)return null;try{const o=JSON.parse(m[1]);return LIST.some(b=>b.id===o.id)?clean(o):null}catch(e){return null}};
const api={encode,decode,fine,make,clean,PARAMS,V0,LIST,LIM,byId,params,build,outline,draw2d,depthAt};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Glasses=api;
})(typeof globalThis!=='undefined'?globalThis:this);
