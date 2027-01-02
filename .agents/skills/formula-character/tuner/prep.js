// 開くまでの段階と時間を画面に出し、重い端末では「軽い塗り」で開く係。組み立てそのものは warm.js。
//  - 軽い塗り: 塗りは1種だけ。影、輪郭線、布目、SDF は出さない。調整と保存は、いつもと同じようにできる。
//  - 前に開いた時、準備が終わらないまま閉じていたら、次は軽い塗りで開く。GPU を使っていないブラウザでも同じ。本人が選んだら、その方を使う。
const LITE='tune-lite',MARK='tune-boot',s1=ms=>(ms/1000).toFixed(1)+'秒',now=()=>performance.now();
/** o={el, seg, load, keep, box=出す場所, draw(), relight()=値を入れ直す, ready()=準備が済んだ, redo()=欄を書き直す} */
export function createPrep(o){const{el}=o,pick=o.load(LITE),mark=o.load(MARK);let S=null,T={},t0=now(),at='load',gpu='',soft=false,why=pick===1?'pick':pick!==0&&mark?'stuck':'',lite=!!why,tm=0,shut=false,first=true,line='',done=false;
 const btn=(t,f)=>el('button',{textContent:t,onclick:f}),say=(t,...b)=>{line=t;o.box.hidden=!t;const sp=o.box.firstElementChild;if(!b.length&&sp&&o.box.children.length==1){sp.textContent=t;return}o.box.replaceChildren(...(t?[el('span',{textContent:t}),...b]:[]))};
 const close=()=>{shut=true;say('')};
 const WHY={pick:'軽い塗りで出しています。',stuck:'前に開いた時、塗りの準備が終わっていなかったので、軽い塗りで開きました。',soft:'このブラウザは GPU を使わずに描いているので、軽い塗りで開きました。'};
 const set=v=>{o.keep(LITE,v?1:0);lite=v;why=v?'pick':'';shut=false;o.keep(MARK,null);S?.warm.setLite(v);if(v)say('');else o.keep(MARK,{at:Date.now()});o.relight();note();o.redo()};
 let key='';
 function note(){if(!S)return;const w=S.warm.stat;if(lite){clearTimeout(tm);if(!done){done=true;T.total=now()-t0;o.keep(MARK,null);o.ready()}if(!shut&&key!='lite'){key='lite';say(WHY[why]||WHY.pick,btn('いつもの塗りにする',()=>set(false)),btn('閉じる',close))}return}
  if(!w.ready){done=false;if(shut)return;const t=(w.total?`塗りを準備中 ${w.done}/${w.total}（${s1(w.ms)}）`:'塗りを準備中')+(first?'。今は軽い塗りです。動かせます。':'');if(key!='prep'){if(!first&&w.ms<500)return;key='prep';o.box.replaceChildren();say(t,btn('軽い塗りのままにする',()=>set(true)))}else{line=t;o.box.firstElementChild.textContent=t}return}
  if(!done){done=true;if(first){T.warm=w.ms;T.freeze=w.freeze;T.n=w.total;T.total=now()-t0}o.keep(MARK,null);o.draw();o.ready();
   if(first&&!shut&&T.total>4000){key='end';const q=btn('閉じる',close);o.box.replaceChildren();say(`準備が済みました（${words()}）`,q);clearTimeout(tm);tm=setTimeout(()=>{if(key=='end')say('')},15000)}else{say('')}key=key=='end'?'end':'';first=false;shut=false;o.redo()}}
 const words=()=>`部品 ${s1(T.load||0)}、形 ${s1(T.build||0)}、塗り ${s1(T.warm||0)}${T.freeze>300?`、一番長い止まり ${s1(T.freeze)}`:''}`;
 return{get lite(){return lite},get times(){return T},get line(){return line},get gpu(){return gpu},
  begin(){S=null;T={};t0=now();at='load';key='';first=true;done=false;shut=false;say('');if(!lite)o.keep(MARK,{at:Date.now()})},
  step(k){T[at]=now()-t0-Object.values(T).reduce((a,b)=>a+b,0);at=k;if(k=='warm')note()},
  attach(s){S=s;const g=s.R.getContext();try{const d=g.getExtension('WEBGL_debug_renderer_info');gpu=String(g.getParameter(d?d.UNMASKED_RENDERER_WEBGL:g.RENDERER)||'')}catch{}soft=/swiftshader|llvmpipe|softpipe|basic render|software/i.test(gpu);if(soft&&!lite&&pick!==0){lite=true;why='soft';s.warm.setLite(true)}s.warm.onChange(note)},
  fail(){o.keep(MARK,null)},/** 閉じた時: 画面が固まっていなければ、途中でも「終わらなかった」とは数えない */left(){o.keep(MARK,null)},
  /** 「全体」に置く欄 */pane(){const r=o.seg('表示の重さ',[[0,'いつもの塗り'],[1,'軽い塗り']],lite?1:0,v=>set(!!v));r.id='lite';return[el('h3',{textContent:'表示の重さ'}),r,el('p',{className:'note',id:'bootnote',textContent:`軽い塗りは、影、輪郭線、布目を出さずに描きます。調整と保存は同じようにできます。${T.total?`今回は開くまでに、${lite?`${s1(T.total)}（軽い塗り）`:words()}かかりました。`:''}${gpu?`描いている物: ${gpu.slice(0,90)}${soft?'（GPU を使っていません）':''}`:''}`})]}}}
