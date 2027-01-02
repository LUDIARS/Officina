// 3Dの背景と小物の値。作る、直す、文字列にする。画面にも three.js にも触らない。
// 値は st.w(背景も小物も無ければ st.w 自体が無い)。文字列では「@w=」(背景)と「@p=」(小物)。初めの値から変えた所だけを書く。
const num=(a,b)=>typeof b=='number'&&isFinite(b)?b:a,hex=v=>/^#[0-9a-f]{6}$/i.test(v||''),RAD=Math.PI/180;
/** k=背景の種類('' なし / 用意した場所の id / file)。src=読み込んだファイルの番号(worldkeep.js)。way=背景の描き方。sky=空と光の組
 *  x,y,z,ry,s=置く場所[m]、向き[度]、大きさ[倍]。az,el=太陽の向き(世界で固定)。kc,ac='' なら空の組の色。auto=明るさを自動で合わせる
 *  体へ: mix=色を合わせる強さ ex=体の明るさ wrap=ふちに回る光 cast=背景の影を体に落とす ls=体の光(0 背景の太陽 1 カメラについて回る) */
export const W0={k:'',src:'',way:'bake',sky:'noon',x:0,y:0,z:0,ry:0,s:1,cut:0,az:-38,el:46,sun:1,amb:1,kc:'',ac:'',lum:1,auto:1,sat:1,haze:.04,blur:0,gs:.8,gr:.3,gc:1,mix:.7,ex:0,wrap:.25,cast:1,ls:0,line:.6,brush:.5,p:[]};
/** 用意した場所(worldgeo.js が形を作る)。look=最初の立ち位置から見た時の、おすすめの値 */
export const PLACES={
 room:{name:'教室',sky:'noon',set:{az:-62,el:34,haze:0}},
 street:{name:'街角',sky:'noon',set:{az:-38,el:46,haze:.06}},
 park:{name:'公園',sky:'noon',set:{az:-44,el:40,haze:.08}},
 cyc:{name:'撮影室',sky:'white',set:{az:-34,el:44,haze:0}}};
/** 空と光の組。kc=太陽の色 top,hor,gnd=空の上、地平線、地面側の色 sun,amb=強さ */
export const SKIES={
 noon:{name:'昼',az:-38,el:46,kc:'#fff2dc',top:'#4f92d6',hor:'#cfe5f3',gnd:'#9c9890',sun:1.05,amb:.62,cloud:.5},
 cloud:{name:'くもり',az:-30,el:60,kc:'#eef2f6',top:'#a9b7c4',hor:'#dfe5ea',gnd:'#8f9092',sun:.25,amb:.95,cloud:1},
 dusk:{name:'夕方',az:-112,el:14,kc:'#ffad62',top:'#5a5c9c',hor:'#ffb98a',gnd:'#8a6f78',sun:1.1,amb:.5,cloud:.6},
 night:{name:'夜',az:-46,el:40,kc:'#9fb2ea',top:'#0c1230',hor:'#2d3566',gnd:'#1c1f34',sun:.35,amb:.55,cloud:.2},
 white:{name:'白い部屋',az:-34,el:44,kc:'#ffffff',top:'#f4f5f7',hor:'#eef0f2',gnd:'#d6d6d6',sun:.6,amb:.75,cloud:0}};
/** 背景の描き方。キャラの塗りとは別に選ぶ。w=重さの目安(1コマ。軽い1〜重い4)。prep=選んだ時に1度だけ準備がある */
export const WAYS={
 bake:{name:'光を焼く',d:'空の光、窓からの光、照り返しを1度だけ計算して持っておく。なじみが一番よい',w:2,prep:1},
 std:{name:'そのまま',d:'ファイルの材質、つや、影をその場で計算する',w:2},
 lite:{name:'軽い',d:'色と影だけ。大きな街や iPhone 向き',w:1},
 raw:{name:'ファイルの光',d:'光を足さない。光を焼き込んだファイル向き',w:1},
 cel:{name:'セル',d:'2段の影と輪郭。セル塗りのキャラに合う',w:2},
 art:{name:'背景美術',d:'焼いた光を、筆で塗った絵のようにまとめる',w:3,prep:1},
 ink:{name:'漫画',d:'白黒の線と網点。漫画調のキャラに合う',w:2}};
/** 焼いた光を使う描き方か */
export const baked=way=>!!WAYS[way]?.prep;
/** 最初から使える小物。c=最初の色 h=高さ[m](置く時の目安) */
export const PROPS={
 chair:{name:'椅子',c:'#c8935a',h:.8},desk:{name:'机',c:'#d2a26c',h:.72},stool:{name:'丸椅子',c:'#b98d5c',h:.45},bench:{name:'ベンチ',c:'#a9744a',h:.8},
 stage:{name:'丸い台',c:'#e8e4de',h:.12},cube:{name:'箱',c:'#d9d2c6',h:.5},crate:{name:'木箱',c:'#b88a58',h:.45},ball:{name:'ボール',c:'#d8553f',h:.24},
 lamp:{name:'街灯',c:'#4a4f57',h:3.1},plant:{name:'植木',c:'#4f8a4a',h:1.1},tree:{name:'木',c:'#5b9150',h:3.6},cone:{name:'三角コーン',c:'#e8622c',h:.7},
 board:{name:'立て看板',c:'#3f6b5c',h:1.1},step:{name:'階段',c:'#cfcac2',h:.54},fence:{name:'柵',c:'#8a8f96',h:1},light:{name:'撮影ライト',c:'#2c2e33',h:1.9}};
export const MAXP=40;
/** つまみ: [項目, 名前, 最小, 最大, 刻み, 両端の名前] */
export const W_P={
 place:[['x','左右の位置（m）',-20,20,.01],['z','前後の位置（m）',-20,20,.01],['y','床の高さ（m）',-5,5,.01],['ry','背景の向き',-180,180,1],['s','背景の大きさ',.01,20,.01]],
 cut:[['cut','手前を切る（m）',0,12,.05]],
 sun:[['az','太陽の左右',-180,180,1],['el','太陽の高さ',3,88,1],['sun','太陽の強さ',0,2.5,.01],['amb','空の光の強さ',0,2.5,.01]],
 look:[['lum','背景の明るさ',.2,3,.01],['sat','背景の鮮やかさ',0,1.6,.01],['haze','空気のかすみ',0,1,.01],['blur','背景のぼかし',0,1,.01]],
 cel:[['line','線の太さ',0,2,.01]],ink:[['line','線の太さ',0,2,.01]],art:[['brush','筆の大きさ',0,1,.01],['line','線の強さ',0,2,.01]],
 foot:[['gs','体の影の濃さ',0,1,.01],['gr','体の影のやわらかさ',0,1,.01],['gc','足元の接地の影',0,1.5,.01]],
 blend:[['mix','色を合わせる強さ',0,1.5,.01],['ex','体の明るさ',-1.5,1.5,.05],['wrap','ふちに回る背景の光',0,1.5,.01]]};
/** 小物1つのつまみ */
export const PP=[['x','左右（m）',-12,12,.01],['z','前後（m）',-12,12,.01],['y','高さ（m）',-3,6,.01],['ry','向き',-180,180,1],['s','大きさ',.1,10,.01]];
export const LIM=Object.fromEntries(Object.values(W_P).flat().map(r=>[r[0],r])),PLIM=Object.fromEntries(PP.map(r=>[r[0],r]));
/** 場所と大きさは、つまみの端より広く受け付ける(大きな街の中を動く時) */
const FAR={x:[-5000,5000],z:[-5000,5000],y:[-500,500],s:[.0005,2000]},lim=(L,k,v)=>{const[a,b]=FAR[k]||[L[k][2],L[k][3]];return Math.min(b,Math.max(a,v))};
/** 読み込んだファイルの番号として使える形か。a…=ページに残した物(assets の番号) d-…=この端末 t-…=開いている間だけ */
export const okSrc=v=>/^[\w-]{8,64}$/.test(v||'');
export const isWorld=w=>!!w&&(!!w.k||!!w.p?.length);
/** 太陽の向き(世界座標) */
export const sunDir=w=>{const a=-w.az*RAD,e=w.el*RAD;return[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)]};
export const newProp=(t,o={})=>({t,src:'',x:0,y:0,z:0,ry:0,s:1,c:'',...o});
function propClean(q){if(!q||typeof q!='object'||!(PROPS[q.t]||q.t=='file'&&okSrc(q.src)))return null;const o=newProp(q.t);for(const[k]of PP)o[k]=lim(PLIM,k,num(o[k],q[k]));if(q.t=='file')o.src=q.src;if(hex(q.c))o.c=q.c;return o}
export function wClean(x){const o={...W0,p:[]};if(!x||typeof x!='object')return o;
 for(const k in o)if(LIM[k])o[k]=lim(LIM,k,num(o[k],x[k]));
 o.k=x.k=='file'?(okSrc(x.src)?'file':''):PLACES[x.k]?x.k:'';o.src=o.k=='file'?x.src:'';if(WAYS[x.way])o.way=x.way;if(SKIES[x.sky])o.sky=x.sky;
 for(const k of['kc','ac'])if(hex(x[k]))o[k]=x[k];for(const k of['auto','cast','ls'])o[k]=x[k]===undefined?W0[k]:x[k]?1:0;
 o.p=(Array.isArray(x.p)?x.p:[]).map(propClean).filter(Boolean).slice(0,MAXP);return o}
/** 背景 k を選んだ時の値。小物と描き方は残し、場所と光は背景に合わせる */
export function pickPlace(w,k,src=''){const b=w||W0,P=PLACES[k],sky=P?.sky||(SKIES[b.sky]?b.sky:'noon');return wClean({...b,k,src,x:0,y:0,z:0,ry:0,s:1,cut:0,...(k?{sky,az:SKIES[sky].az,el:SKIES[sky].el,...P?.set}:{})})}
export const pickSky=(w,k)=>({...w,sky:k,az:SKIES[k].az,el:SKIES[k].el,kc:'',ac:''});
const r3=v=>typeof v=='number'?Math.abs(v)<.01?+v.toPrecision(3):Math.round(v*1000)/1000:v;
export const wText=w=>{const a=Object.keys(W0).filter(k=>k!='p'&&w[k]!==W0[k]).map(k=>k+'='+r3(w[k])).join(','),p=w.p.map(q=>[q.t=='file'?'file.'+q.src:q.t,r3(q.x),r3(q.y),r3(q.z),r3(q.ry),r3(q.s),q.c].join(':')).join('/');return[a,p]};
/** a=「@w=」の後ろ、p=「@p=」の後ろ。どちらかだけでもよい */
export function wFrom(a,p){const o={};for(const e of(a||'').split(',')){const i=e.indexOf('=');if(i<0)continue;const k=e.slice(0,i),v=e.slice(i+1);if(k in W0&&k!='p')o[k]=typeof W0[k]=='number'?parseFloat(v):v}
 if(p)o.p=p.split('/').filter(Boolean).map(e=>{const[t,x,y,z,ry,s,c]=e.split(':'),f=t.startsWith('file.');return{t:f?'file':t,src:f?t.slice(5):'',x:+x,y:+y,z:+z,ry:+ry,s:+s,c:c||''}});return o}
/** この値が使うファイルの番号 */
export const srcsOf=w=>!w?[]:[...new Set([w.k=='file'?w.src:'',...w.p.map(q=>q.src)].filter(Boolean))];
// ---- 色 ----
const L1=v=>{v=parseInt(v,16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};
export const lin=c=>[L1(c.slice(1,3)),L1(c.slice(3,5)),L1(c.slice(5,7))];
/** 描く側へ渡す光の値(線形の色) */
export function lights(w){const S=SKIES[w.sky],a=w.ac?lin(w.ac):null,mixA=c=>a?c.map((v,i)=>v*.25+a[i]*.75):c,m=S.amb*w.amb;return{key:lin(w.kc||S.kc).map(v=>v*S.sun*w.sun),top:mixA(lin(S.top)),hor:mixA(lin(S.hor)),gnd:mixA(lin(S.gnd)),amb:m,cloud:S.cloud,dir:sunDir(w)}}
/** 変わった項目の一覧(diff.js)に出す行 [名前, 前, 今] */
export function wDiff(a,b){const x=a?wClean(a):wClean(),y=b?wClean(b):wClean(),o=[],add=(n,p,q)=>p!==q&&o.push([n,p,q]),nm=w=>!w.k?'なし':w.k=='file'?'読み込んだファイル':PLACES[w.k].name,f=(v,s)=>s>=1?String(Math.round(v)):(+v).toFixed(2);
 add('3Dの背景',nm(x),nm(y));add('背景の描き方',WAYS[x.way].name,WAYS[y.way].name);add('空と光',SKIES[x.sky].name,SKIES[y.sky].name);for(const[k,n,,,s]of Object.values(W_P).flat())if(!o.some(r=>r[0]==n))add(n,f(x[k],s),f(y[k],s));add('小物の数',String(x.p.length),String(y.p.length));if(x.p.length==y.p.length&&JSON.stringify(x.p)!=JSON.stringify(y.p))o.push(['小物の場所や色','前の値','変えた値']);return o}
