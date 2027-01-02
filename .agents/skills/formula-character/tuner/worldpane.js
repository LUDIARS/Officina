// 「全体」の「背景」の中の、「3Dの背景」と「小物」の欄。値の決まりは world.js、ファイルの置き場所は worldkeep.js。
import {W0,PLACES,SKIES,WAYS,PROPS,W_P,PP,MAXP,isWorld,wClean,pickPlace,pickSky,newProp,baked,lights} from './world.js';
const MB=b=>b>=1e5?(b/1e6).toFixed(1)+' MB':Math.max(1,Math.round(b/1e3))+' KB',WHERE={page:'このページの中',device:'この端末の中だけ',tmp:'開いている間だけ'};
/** キャラの塗り → 合う描き方 */
export const suits=s=>/^(toon|sumi)$/.test(s)?'ink':/^(cel|retro|comic|hanga)$/.test(s)?'cel':/^(water|pencil|oil)$/.test(s)?'art':'bake';
let S={note:'',files:null,usage:null,wait:'',del:'',last:null,open:{}},undoDel=0;
export const say=t=>{S.note=t};export const refreshFiles=()=>{S.files=null};
/** つまみの端。大きな街などで端を超えている時は、今の値のまわりにする */
const span=([k,,lo,hi],v)=>k=='s'?(v<.05||v>hi?[+(v/10).toPrecision(2),+(v*10).toPrecision(2)]:[lo,hi]):v<lo||v>hi?[Math.round(v)-(hi-lo)/2,Math.round(v)+(hi-lo)/2]:[lo,hi];
/** 絵のある選ぶボタン */
const pick=(el,k,name,src,on,f,dim)=>{const e=el('button',{title:name,onclick:f},src?el('img',{src,alt:'',loading:'lazy'}):el('i',{}),name);e.dataset.k=k;e.setAttribute('aria-pressed',on);if(dim)e.disabled=true;return e};
const fold=(el,k,title,...kids)=>el('details',{className:'owns',open:!!S.open[k],ontoggle(e){S.open[k]=e.target.open}},el('summary',{textContent:title}),...kids);
/** K={el,seg,slider,colorRow,snap,live,done,redo,
 *  style=キャラの塗り, cam=写真のカメラか, camOn()=写真のカメラにする, bg2d=1枚絵の背景があるか, lite=軽い塗りか, slow=自動で軽くしているか, slowOff(),
 *  files=worldkeep.js の中身(読み込み前は null), need()=それを読み込む, used(id)=使っている保存の数, world=描く係(無ければ null), swap(前の番号,新しい番号),
 *  sel, pick(i)=選ぶ小物, stand=立つ場所を選んでいるか, setStand(v), at()=新しい小物を置く場所} */
const note=(el,t,o={})=>el('p',{className:'note',textContent:t,...o});
/** ファイルを選ぶボタン。one=まとめて1つの背景にする */
function loader(K,id,label,one,got){const{el}=K,ph=Math.min(globalThis.screen?.width||999,globalThis.screen?.height||999)<600,input=el('input',{type:'file',multiple:true,id,hidden:true,...(ph?{}:{accept:'.glb,.gltf,.bin,.png,.jpg,.jpeg,.webp'})});/* iPhone は知らない種類を選べなくするので、種類を絞らない */
 input.onchange=async()=>{const L=[...input.files||[]];if(!L.length)return;S.wait='読み込み中';S.note='';K.redo();try{const F=await K.need(),E=await F.add(L,{one,say(t){S.wait=t;const e=document.getElementById(id+'b');if(e)e.textContent=t}});S.note=[...new Set(E.flatMap(e=>e.note))].join(' ');S.wait='';got(E);
   for(const e of E){const was=e.id;S.wait='残しています';K.redo();const n=await F.keep(was);S.wait='';if(n.id!=was)K.swap(was,n.id);S.files=null;if(n.where!='page')S.note=[S.note,n.why,n.where=='device'?'この端末の中だけに残しました。別の端末では出ません。':'今開いている間だけ使えます。開き直すと消えます。'].filter(Boolean).join(' ')}K.redo()}catch(e){S.wait='';S.note=e?.said?e.message:'読み込めませんでした。';if(!e?.said)console.error(e);K.redo()}};
 return[el('button',{id:id+'b',textContent:S.wait||label,disabled:!!S.wait,onclick:()=>input.click()}),input]}
/** 読み込んである物の一覧 */
function shelf(K,cur,use){const{el}=K,box=el('div',{className:'wfiles',id:'wfiles'}),fill=()=>{box.replaceChildren(...S.files.map(f=>{const on=cur.has(f.id),n=K.used(f.id),d=S.del==f.id;return el('div',{className:'wf'},(()=>{const b=el('button',{className:'dr',onclick:()=>use(f)},el('b',{textContent:f.name}),el('span',{textContent:[MB(f.bytes),WHERE[f.where],on?'使用中':n?`保存 ${n}件で使用`:''].filter(Boolean).join('、')}));b.setAttribute('aria-pressed',on);return b})(),...(on||n?[]:[el('button',{className:'x',textContent:d?'消す？':'消す',ariaLabel:`${f.name}を消す`,onclick:async()=>{if(!d){S.del=f.id;return fill()}S.del='';try{await K.files.remove(f.id);S.note=''}catch{S.note='消せませんでした。'}S.files=null;K.redo()}})]))}),...(S.usage?[note(el,`ページの置き場所: ${MB(S.usage.bytes)} / ${MB(S.usage.maxBytes)}（${S.usage.files} / ${S.usage.maxFiles} 個。写真の背景もふくむ）`)]:[]));box.hidden=!S.files.length&&!S.usage};
 if(S.files)fill();else{box.hidden=true;K.need().then(F=>F.list()).then(r=>{S.files=r.files;S.usage=r.usage;if(box.isConnected!==false)fill()},()=>{})}return box}
const camBox=(K,w)=>K.cam||K.bg2d&&!w?.k?[]:[K.el('div',{className:'err',id:'wcam'},K.el('p',{textContent:'今は「今までの見え方」（遠近なし）なので、3Dの背景と小物は出ていません。'}),K.el('button',{textContent:'写真のカメラにして出す',onclick:K.camOn}))];
const common=(K,w)=>[...(S.note?[note(K.el,S.note,{id:'wnote',role:'status'})]:[]),...camBox(K,w),...(K.slow&&w?[K.el('div',{className:'err',id:'wslow'},K.el('p',{textContent:`動かすと遅いので、背景を自動で「軽い」で描いています。選んだ描き方（${WAYS[w.way].name}）は残っています。`}),K.el('button',{textContent:'選んだ描き方に戻す',onclick:K.slowOff}))]:K.lite&&w?[note(K.el,'「軽い塗りだけ」の間は、背景も「軽い」で描きます。')]:[])];
/** 3Dの背景の欄 */
export function worldPane(st,K){const{el}=K,w=isWorld(st.w)?st.w:null,own=w?.k?w:null,L=[],put=(n,o)=>{K.snap();if(st.w&&isWorld(st.w))S.last=st.w;if(isWorld(n))st.w=n;else delete st.w;if(n.k){delete st.b;if(!K.cam)K.camOn(true)}K.done(o);K.redo()},base=()=>wClean(st.w||S.last||{}),
 P=ks=>ks.map(r=>{const[k,n,,,s]=r,[lo,hi]=span(r,w[k]);return K.slider('w-'+k,n,w[k],lo,hi,s,v=>{w[k]=v;K.live()},()=>K.done())}),E=own?.k=='file'?K.files?.get(own.src):null;
 if(own?.k=='file'&&!K.files)K.need().then(()=>K.redo(),()=>{});
 L.push(...common(K,w),el('h3',{textContent:'3Dの背景を選ぶ'}),el('div',{className:'grid bgs',id:'wplaces'},pick(el,'','なし','',!own,()=>own&&put(wClean({...w,k:'',src:''}))),...Object.entries(PLACES).map(([k,s])=>pick(el,k,s.name,`bg3/${k}.jpg`,own?.k==k,()=>put(pickPlace({...base(),way:st.w||S.last?base().way:suits(K.style)},k))))),
  el('div',{className:'row'},...loader(K,'wfile','3Dのファイルを読み込む',true,([e])=>{const big=e.info.tris>(K.files?.phone?1.5e5:8e5),n=pickPlace(base(),'file',e.id);n.way=e.info.raw?'raw':big?'lite':n.way=='raw'||n.way=='lite'&&!S.last?'bake':n.way;put(n)})),
  note(el,'.glb か .gltf です。.gltf は、.bin と画像も一緒に選んでください。.glb を何個も選ぶと、置いてあった位置のまま1つの背景になります。中身はこのページかこのブラウザの中にだけ置き、外へは送りません。'),shelf(K,new Set([own?.src]),f=>{const n=pickPlace(base(),'file',f.id);put(n)}));
 if(own?.k=='file'&&K.files?.gone(own.src))L.push(el('p',{className:'err',id:'wmiss',textContent:'この設定で使っていた3Dのファイルが、ここには見つかりません。もう一度読み込むか、別の背景を選んでください。'}));
 if(!own){if(K.bg2d)L.push(note(el,'選ぶと、今の1枚絵の背景は外れます。「1つ戻す」で戻せます。'));return L}
 if(E){const s=E.info.size.map(v=>v*own.s),f=v=>v>=10?v.toFixed(0):v.toFixed(2);L.push(note(el,`${E.name}: 幅 ${f(s[0])} m、高さ ${f(s[1])} m、奥行き ${f(s[2])} m。三角 ${(E.info.tris/1e4).toFixed(E.info.tris<1e5?1:0)}万${E.info.tex?`、画像 ${E.info.tex}枚`:''}。${E.info.copy?`出典: ${E.info.copy}`:''}`,{id:'winfo'}))}
 const way=(k,f)=>{K.snap();w.way=k;K.done();K.redo()},rec=suits(K.style);
 L.push(el('h3',{textContent:'背景の描き方'}),note(el,'キャラの塗りとは別に選べます。'),(()=>{const d=el('div',{className:'seg sg',id:'wways',role:'group',ariaLabel:'背景の描き方'},...Object.entries(WAYS).map(([k,x])=>{const b=el('button',{textContent:x.name+(k==rec?' ◎':''),title:x.d,onclick:()=>way(k)});b.setAttribute('aria-pressed',k==w.way);return b}));return d})(),note(el,`${WAYS[w.way].d}。${K.world?.stat.bake>0&&K.world.stat.bake<1&&baked(w.way)?`光を計算しています（${Math.round(K.world.stat.bake*100)}%）。`:''}◎は、今のキャラの塗りに合う描き方です。`,{id:'wwayd'}),...P(W_P[w.way]||[]),
  el('h3',{textContent:'空と光'}),(()=>{const d=el('div',{className:'seg sg',id:'wskies',role:'group',ariaLabel:'空と光'},...Object.entries(SKIES).map(([k,s])=>{const b=el('button',{textContent:s.name,onclick(){K.snap();Object.assign(w,pickSky(w,k));K.done();K.redo()}});b.setAttribute('aria-pressed',k==w.sky);return b}));return d})(),...P(W_P.sun),
  K.colorRow('w-kc',w.kc||SKIES[w.sky].kc,v=>{w.kc=v},'太陽の色',['空に合わせる',!!w.kc]),K.colorRow('w-ac',w.ac||SKIES[w.sky].hor,v=>{w.ac=v},'空の光の色',['空に合わせる',!!w.ac]),
  el('h3',{textContent:'置く場所'}),el('div',{className:'row'},(()=>{const b=el('button',{id:'wstand',textContent:K.stand?'床を押してください（やめる）':'立つ場所をビューで選ぶ',onclick:()=>K.setStand(!K.stand)});b.setAttribute('aria-pressed',!!K.stand);return b})(),el('button',{id:'wfloor',textContent:'足を床に合わせる',onclick(){const y=K.world?.groundAt(0,0,2.5)??K.world?.groundAt(0,0);if(y==null){S.note='足の下に床が見つかりません。「床の高さ」で合わせてください。';return K.redo()}K.snap();w.y=+(w.y-y).toFixed(3);S.note='';K.done();K.redo()}})),
  ...(w.k=='file'?[el('div',{className:'seg n4',id:'wscale',role:'group',ariaLabel:'大きさを大きく変える'},...[[.01,'1/100'],[.1,'1/10'],[10,'10倍'],[100,'100倍']].map(([f,n])=>el('button',{textContent:n,onclick(){K.snap();w.s=+(w.s*f).toPrecision(4);K.done();K.redo()}})))]:[]),...P(W_P.place),...P(W_P.cut),note(el,'「手前を切る」は、壁や物がカメラの前に来る時に、近い所だけを消します。'),
  el('h3',{textContent:'背景の見た目'}),...P(W_P.look),
  el('h3',{textContent:'キャラをなじませる'}),K.seg('体に当たる光',[[0,'背景の太陽'],[1,'カメラに付いて回る']],w.ls,v=>{w.ls=v}),...P(W_P.blend),check(el,'w-auto','部屋の中など、暗い所では背景を自動で明るくする',w.auto,v=>{K.snap();w.auto=v;K.done()}),check(el,'w-cast','背景と小物の影を、体にも落とす',w.cast,v=>{K.snap();w.cast=v;K.done()}),
  el('h3',{textContent:'足元の影'}),...P(W_P.foot),el('div',{className:'row'},el('button',{id:'wreset',textContent:'3Dの背景の値を初期に戻す',onclick(){put(pickPlace({...wClean({}),p:w.p,way:w.way},w.k,w.src))}})));
 return L}
const check=(el,id,t,v,f)=>{const i=el('input',{type:'checkbox',id,checked:!!v});i.onchange=()=>f(i.checked?1:0);return el('label',{className:'ck'},i,el('span',{textContent:t}))};
/** 小物の名前 */
export const propName=(q,F)=>q.t=='file'?F?.get(q.src)?.name||'読み込んだ物':PROPS[q.t].name;
/** 小物の欄 */
export function propPane(st,K){const{el}=K,w=isWorld(st.w)?st.w:null,ps=w?.p||[],i=K.sel>=0&&K.sel<ps.length?K.sel:-1,q=ps[i],L=[],full=ps.length>=MAXP;
 const edit=f=>{K.snap();const n=wClean(st.w||S.last&&{...S.last,k:'',src:'',p:[]}||{});f(n.p,n);if(isWorld(n))st.w=n;else delete st.w;K.done();K.redo()},
  add=(t,o={})=>{if(full)return;const[x,z]=K.at();edit(p=>{p.push(newProp(t,{x,z,y:0,...o}));K.pick(p.length-1)});if(!K.cam&&!K.bg2d)K.camOn(true);K.floor?.(st.w.p.length-1)};
 L.push(...common(K,w));
 L.push(el('h3',{textContent:'小物を足す'}),el('div',{className:'grid bgs',id:'wadd'},...Object.entries(PROPS).map(([k,p])=>pick(el,k,p.name,`bg3/p_${k}.jpg`,false,()=>add(k),full))),el('div',{className:'row'},...loader(K,'wpfile','3Dのファイルを小物にする',false,E=>{for(const e of E)add('file',{src:e.id})})),shelf(K,new Set(ps.map(p=>p.src)),f=>add('file',{src:f.id})));
 if(full)L.push(note(el,`小物は ${MAXP}個までです。`));if(!ps.length){L.push(note(el,'押すと、体のそばに置きます。置いた後は、ビューの中で押して動かせます。'));return L}
 L.push(el('h3',{textContent:`置いてある小物 ${ps.length}`}),el('div',{className:'row',id:'wlist'},...ps.map((p,n)=>{const b=el('button',{textContent:`${n+1} ${propName(p,K.files)}`,onclick:()=>{K.pick(n==i?-1:n);K.redo()}});b.setAttribute('aria-pressed',n==i);return b})),note(el,'この欄を開いている間は、ビューの小物を押すと選べて、押したままずらすと床の上を動きます。'));
 if(!q)return L;
 const R=PP.map(r=>{const[k,n,,,s]=r,[lo,hi]=span(r,q[k]);return K.slider('wp-'+k,n,q[k],lo,hi,s,v=>{st.w.p[i][k]=v;K.live()},()=>K.done())}),turn=d=>edit(p=>{p[i].ry=(p[i].ry+d+540)%360-180});
 L.push(el('h3',{id:'wsel',textContent:`${i+1} ${propName(q,K.files)}`}),el('div',{className:'row'},el('button',{id:'wdup',textContent:'複製',disabled:full,onclick:()=>edit(p=>{const a=p[i].ry*Math.PI/180,d=K.width?.(i)||.6;p.push({...p[i],x:+(p[i].x+Math.cos(a)*d).toFixed(3),z:+(p[i].z-Math.sin(a)*d).toFixed(3)});K.pick(p.length-1)})}),el('button',{textContent:'左へ45°',onclick:()=>turn(45)}),el('button',{textContent:'右へ45°',onclick:()=>turn(-45)}),el('button',{id:'wdrop',textContent:'下の面に置く',onclick:()=>{const y=K.world?.groundAt(q.x,q.z,q.y+2,i);edit(p=>{p[i].y=+(y??0).toFixed(3)})}}),el('button',{id:'won',textContent:'キャラを上に乗せる',onclick:()=>{const t=K.world?.cornersOf(i);if(!t)return;const y=Math.max(...t.map(c=>c[1]));edit((p,n)=>{/* 体は動かさず、背景と小物を下げて、選んだ物を足の下へ持ってくる */const dx=p[i].x,dz=p[i].z;n.y=+(n.y-y).toFixed(3);n.x-=dx;n.z-=dz;for(const o of p){o.x-=dx;o.z-=dz;o.y=+(o.y-y).toFixed(3)}})}}),el('button',{id:'wdel',textContent:'消す',onclick:()=>{edit(p=>{p.splice(i,1)});K.pick(-1);K.redo()}})),...R,...(q.t=='file'?[]:[K.colorRow('wp-c',q.c||PROPS[q.t].c,v=>{st.w.p[i].c=v},'色',['元の色',!!q.c])]));
 if(!w.k)L.push(el('h3',{textContent:'小物の描き方'}),(()=>{const W=Object.entries(WAYS).filter(([k,x])=>!x.prep),now=baked(w.way)?'std':w.way,d=el('div',{className:'seg sg',role:'group',ariaLabel:'小物の描き方'},...W.map(([k,x])=>{const b=el('button',{textContent:x.name,onclick(){K.snap();w.way=k;K.done();K.redo()}});b.setAttribute('aria-pressed',k==now);return b}));return d})(),note(el,'1枚絵の背景や、背景なしの時の描き方です。光は体と同じ向きから当たります。'));
 return L}
/** ビューの上の「統合 / 背景だけ / キャラだけ」 */
export const PARTS3={both:'統合',bg:'背景だけ',fig:'キャラだけ'};
