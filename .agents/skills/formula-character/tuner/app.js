import {MODELS,SET,PARTS,TABS,COLORS,byN,REG,RID,OFMAT,loadModel,family,unpack,PARTS0} from './model.js';
import {KINDS,GLOBAL0,QUICK,GEM_HAIR_OFF,isHairKind} from './real.js';
import {hairRows,hairWake,hairClean,HAIR_Q,isHair} from './hair.js';
import {LINE_P,LINE_IN,LINE_STD,LINE_PRE} from './line.js';
import {shapePane,hasShape,mini} from './shapepane.js';
import {glassesPane,hasGlasses,need,ready,make} from './glassespane.js';
import {formPane,formAll,formHair,groupsAt} from './formpane.js';
import {stale,lockMark,tapLock,closeHair,lockOn,lockNow} from './hairpane.js';
import {need as needForm,ready as formReady,deco,hidden,wants,model as formModel,value,faceForm} from './form.js';
import {createCompare} from './compare.js';
import {createMarks} from './marks.js';
import {createTwin,otherOf} from './twin.js';
import {changes} from './diff.js';
import {phone,isWide,setWide,ratio,fine,LOWQ} from './wide.js';
import {F,isFace0} from './shape.js';
import {createStore} from './store.js';
import {STY,clone,fresh,base,clean,toText,fromText,modelOf,adopt,view,gemOld,lookOf,shadeAt,lineAt,hwLook,hwShade,hwLine,ownLook,ownShade,ownLine,owned,PH_P,PHG} from './state.js';
import {STYLES,NEW} from './styles.js';
import {BG0,pickBg,isBg,shotView,window0,toWorld} from './bg.js';
import * as photo from './photo.js';
import {isWorld,srcsOf,wClean} from './world.js';
import {worldPane,propPane,PARTS3} from './worldpane.js';
import {createGrab} from './worldgrab.js';
import {bgPane} from './bgpane.js';
import {createKnobs} from './knobs.js';
import {talkPane,stopTalk} from './talkpane.js';
import {sizePane,createSize} from './sizepane.js';
import {ergoBox,ergoReset} from './ergopane.js';
import {sdfPane,sdState,useTimes,forgetTimes} from './sdfpane.js';
import {sdSleep,sdSame,sdNow} from './sdf.js';
import {USES,useOf,effect,heavy,rest,cam as sdCam} from './sduse.js';
import {CAM0,SHOT,isCam,camClean,lensOf,poseOf,shotOf,viewOf,highOf,sideOf,turn as turn180} from './campose.js';
import {gate} from './physcam.js';
import {camPane,syncCam} from './campane.js';
import {createPrep} from './prep.js';
import {SH0,SH_P,SH_CAST,SH_TWO,SH_PEN,SH_RED,WAYS} from './shade.js';
const $=s=>document.querySelector(s),el=(t,o={},...c)=>{const e=Object.assign(document.createElement(t),o);e.append(...c);return e};
const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}},nap=ms=>new Promise(r=>setTimeout(r,ms));
// 保存の場所はモデルごと。少女Vは前の版からの場所をそのまま使う
const KEYM='tune-model-2',own0=()=>SET.id=='banko',keyOf=id=>id=='banko'?'banko-tune-1':`tune-${id}-1`,KEYU=()=>`tune-ui-${SET.id}-1`,KEYP=()=>own0()?'banko-tune-presets-1':`tune-${SET.id}-presets-1`,docOf=id=>id=='banko'?'state/last':'state/last-'+id,mine=d=>family(d.model||'banko')==family(SET.id),here=d=>(d.model||'banko')==SET.id,
 sim=()=>!!SET.form?.values;
const start0=async id=>{await loadModel(id);if(sim())await needForm()};
// 最後の状態: この端末とアカウントの新しい方。アカウントの答えを少し待ってから開き、間に合わない時は、届いた時に合わせる(late0)
const same=(a,b)=>JSON.stringify(clean(a||{},true))==JSON.stringify(clean(b||{},true));
const Z=createStore({load,keep,key:keyOf,doc:docOf,models:MODELS.map(m=>m.id),modelKey:KEYM,same:(a,b)=>{const j=JSON.stringify;return j(a)==j(b)||same(a,b)}});
let db=null;const link=(async()=>{try{db=await Promise.race([Promise.resolve(globalThis.claude?.use?.('db')??null),nap(60000).then(()=>null)])}catch{db=null}try{Z.connect(db)}catch{db=null;Z.connect(null)}return db})();
await Promise.race([link.then(d=>d&&Z.ready),nap(load(KEYM)?2500:8000)]);
await start0(Z.lastModel('banko_f'));
// ---- 状態 ----
const BASE=[['セミリアル（基本）',()=>fresh('real')],['セル塗り（基本）',()=>fresh('cel')],...NEW.map(k=>[STY[k]+'（基本）',()=>fresh(k)]),['漫画調 白黒（基本）',()=>fresh('toon')],['漫画調 カラー（基本）',()=>fresh('toon',s=>s.g.toon.color=1)]];
/** 前の報告の版(少女Vだけ) */
const old=()=>fresh('cel',s=>{s.g.cel.sat=1;s.g.cel.pop=0;s.g.az=-24;s.g.el=34;s.h.cel.sm=0;ownShade(s,'31').cel.gap=1;s.s.glasses={id:'now',on:1,p:{},m:1}});
/** 「髪全体」を選んだときの番号。髪の細部は、部位の番号 */
const HW=-1,hairG=()=>SET.groups.find(g=>g[0]=='髪'&&g[1]),hairNs=()=>(hairG()?.[1]||[]).filter(n=>byN[n]),inHair=n=>isHair(byN[n]?.mat);
const ui0=()=>({sel:0,scope:'one',gtab:sim()?'shape':'mat',tab:TABS[0].id,cmap:false,h:.57,ptab:'',line:.5});
let st=fresh('real'),ui=ui0(),cmp=false,S3=null,base0=null,logAt=0,ed=0;   // base0=開いた時の値, logAt=編集の途中の控えの時刻, ed=開いてから変えた回数
/** まだ何も変えていない時の値。数式版は、作り込んだ版の最後の質感と影と線を受け継ぐ */
const first=()=>{const b=sim()&&Z.best(family(SET.id),fresh('real'));return b?sdSleep(clean(adopt(b.st),true)):fresh('real')};
/** 最後の状態を読む。画面の状態(選んだ部位、絵、線)は別に持つ */
function recall(){const f=first(),b=Z.best(SET.id,f),o=load(KEYU())||load(keyOf(SET.id))?.ui;st=b?sdSleep(clean(b.st,true)):f;{const q=b&&gemOld(b.st);if(q)Z.log(SET.id,'Gemini の質感だった時',q)}if(b)Z.settle(SET.id,b);base0=b?clone(st):null;logAt=0;ed=0;
 ui={...ui0(),line:ui.line,h:ui.h,cmap:ui.cmap,gtab:ui.gtab};if(!sim()&&ui.gtab=='shape')ui.gtab='mat';if(o){if(byN[o.sel]||o.sel==HW&&hairNs().length)ui.sel=o.sel;if(o.line>=0&&o.line<=1)ui.line=o.line;if(TABS.some(t=>t.id==o.tab))ui.tab=o.tab;ui.cmap=o.cmap===true;if(o.h>=.3&&o.h<=.86)ui.h=o.h;if(/^(shape|mat|shade|line|phys)$/.test(o.ptab))ui.ptab=o.ptab;ui.hz=o.hz===true}}
const keepUi=()=>keep(KEYU(),ui);
recall();
let hist=[],pend=0,rough=false;
const snap=()=>{hist.push(clone(st));if(hist.length>60)hist.shift();$('#undo').disabled=false};
// ---- SDF と写真のカメラの、この場だけの様子 ----
let lensOn=false,lensMsg='';/* カメラの写り。保存しない。開いた時は必ず切 */
let sdOn=false,sdMsg='',sdOpen=false;const sdDrop=new Set();
// ---- 写真のカメラ。値は st.c、計算は campose.js ----
let camKey='',camT=0,camMove=false,camFly=false,quick=false;
const aspect=()=>{const[w,h]=area();return w/h},lens=()=>lensOf(st.c,aspect()),POSE=['x','y','z','dist','yaw','pitch'],kc=c=>POSE.map(k=>c[k]).join()+lens()?.t,r4=v=>Math.round(v*1e4)/1e4;
/** 値 → 見方。開いた時、戻した時、つまみで変えた時 */
function camGive(){const L=lens();if(!L){if(camKey){camKey='';shotKey='';const V=C.V;V.pitch=isBg(st.b)?0:Math.max(-15,Math.min(80,V.pitch));V.span=Math.max(.06,Math.min(3.2,V.span));views()}return}camT=L.t;if(!camKey)views();const k=kc(st.c);if(k==camKey)return;camKey=k;const v=viewOf(st.c,L);C.jump(v.at,v.yaw,v.pitch,v.span)}
/** 見方 → 値。回した、寄った、動かした時。変わったら true */
function camStep(){const L=lens();if(!L||!camKey)return false;const V=C.V,c=st.c;if(Math.abs(camT-L.t)>1e-9){V.span=c.dist*L.t;camT=L.t;return false}const n={x:V.at[0],y:V.at[1],z:V.at[2],dist:V.span/L.t,yaw:V.yaw,pitch:V.pitch};if(POSE.every(k=>Math.abs(n[k]-c[k])<1e-4))return false;for(const k of POSE)c[k]=r4(n[k]);camKey=kc(c);if(!camFly)for(const h of hist)if(isCam(h.c))for(const k of POSE)h.c[k]=c[k];return true}
function camNote(){if(!ui.sel&&ui.gtab=='cam'&&!saving&&!aux)syncCam();clearTimeout(pend);pend=setTimeout(()=>{badge();if(diffOn)diffPane();else count();autosave()},700)}
/** 今の見え方と同じに写る、写真のカメラの値 */
function camOf(){const V=C.V,S=S3?.shot,c={...CAM0,on:1,yaw:r4(V.yaw)};if(isBg(st.b)&&S){const o=window0(S,V.at,V.span,V.yaw),f=c.sensorY/(S.t*o.W),x=o.u/o.W*c.sensorY/c.sensorX,y=(o.v-S.h)/o.W;if(f<=300&&f>=10&&Math.abs(x)<=1&&Math.abs(y)<=1){const[X,Y,Z]=toWorld([S.cx,S.eye,0],V.yaw);return camClean({...c,focalLength:r4(f),shiftX:r4(x),shiftY:r4(y),x:r4(X),y:r4(Y),z:r4(Z),dist:r4(S.d)})}c.focalLength=Math.min(300,Math.max(10,c.sensorY/S.t))}
 return camClean({...c,pitch:r4(V.pitch),x:r4(V.at[0]),y:r4(V.at[1]),z:r4(V.at[2]),dist:r4(V.span*c.focalLength/c.sensorY)})}
const camNow=()=>{if(isCam(st.c))return st.c;const c=camOf();if(!st.c||isBg(st.b))return c;const q={...c};for(const k of['focalLength','sensorX','sensorY','gateFit','shiftX','shiftY','roll','keep',...SHOT])q[k]=st.c[k];q.dist=C.V.span*q.focalLength/gate(q,aspect())[1];return camClean(q)};
/** 一部を変える。high=カメラの高さ side=横の位置。レンズを変えた時は、keep なら体の大きさを、でなければ距離を保つ */
function camPut(o,only){const c={...camNow()},h=()=>gate(c,aspect())[1]/c.focalLength,t0=h();if(o.high!==undefined)c.y+=o.high-highOf(c);if(o.side!==undefined){const d=o.side-sideOf(c),y=c.yaw*Math.PI/180;c.x+=Math.cos(y)*d;c.z-=Math.sin(y)*d}for(const k in o)if(k in CAM0)c[k]=o[k];if(c.keep&&!('dist'in o))c.dist*=t0/h();if(!only||isCam(st.c)){const was=isCam(st.c);c.on=1;for(const k of POSE)c[k]=r4(c[k]);c.focusDistance=r4(c.focusDistance);c.shutter=+c.shutter.toPrecision(5);st.c=camClean(c);camT=0;camKey=camKey||'-';camGive();if(!was){views();bar();setTimeout(adj)}}else st.c=camClean({...c,on:0})}
function camTurn(v){snap();if(v)st.c=st.c?{...st.c,on:1}:camOf();else{st.c={...st.c,on:0}}camKey=v?'-':camKey;changed();views();adj();bar()}
/** すぐ選べる位置。写す所は向きを、向きは写す所を変えない */
function camGo(n){const H=SET.live?.r?.height||SET.height,V=C.V,y=SET.eye[1]/SET.height*H,F={全身:[H*.498,H*1.085],上半身:[H*.72,H*.56],顔:[y+.014,.40],足もと:[H*.12,H*.30]}[n],D={真正面:0,斜め:35,横:SET.align?.side?.yaw??90,後ろ:180}[n];if(isCam(st.c)){snap();if(F)camPut({shiftX:0,shiftY:0,roll:0});camFly=true}F?fly([0,F[0],0],V.yaw,V.pitch,F[1]):fly([0,V.at[1],0],D,0,V.span,true)}
/** 顔の場所[m](静止姿勢) */
const faceAt=()=>{const H=SET.live?.r?.height||SET.height;return[0,SET.eye[1]/SET.height*H,.07*H/1.58]};
const lensNow=()=>{const L=lens();return lensOn&&L&&!cmp&&!prep.lite?shotOf(st.c,poseOf(C.V,L),faceAt()):null};
function lensTurn(v){if(v&&prep.lite){toast('軽い塗りの間は使えません。「全体」の「表示の重さ」で戻せます');return}lensOn=sdCam.on=!!v;lensMsg='';if(v&&!isCam(st.c))camTurn(true);show(st);draw();bar();camRedo()}
const camRedo=()=>{if(!ui.sel&&!aux&&!saving&&ui.gtab=='cam')all()};
const lensSay=()=>!lensOn?lensMsg:!isCam(st.c)?'「写真のカメラ」にすると効きます。':prep.lite?'軽い塗りの間は休んでいます。':S3?.lensWait!==false?'式を準備しています。終わるまでは、写りなしの絵です。':'';
/** 写真風フィギュア: 塗り、撮影台、カメラ、写り、SDF を一度に入れる。個別に決めた部位は変えない */
function photoFig(){if(prep.lite){toast('軽い塗りの間は使えません。「全体」の「表示の重さ」で戻せます');return}snap();const H=SET.live?.r?.height||SET.height,a=aspect();st.g.style='fig';/* 首や脚の影が赤く寄りすぎないよう、樹脂の透けと影の塗装を弱める(人が変えていない時だけ) */if(st.g.fig.ss==STYLES.fig.d.ss&&st.g.fig.sp==STYLES.fig.d.sp)st.g.fig={...st.g.fig,ss:.25,sp:.35};st.l.g={...LINE_STD.fig};const b0=isBg(st.b)?st.b:{...BG0};st.b={...pickBg(b0,'desk'),blur:0,turn:0,rot:0};const c={...CAM0,on:1,focalLength:85,aperture:2,scale:7,af:1,yaw:22,pitch:2,y:r4(H*.575)};const L=lensOf(c,a);c.dist=r4(H*1.2*Math.max(1,.62/a)/L.t);st.c=camClean(c);camKey='-';camT=0;lensOn=sdCam.on=true;lensMsg='';if(sim()){st.sd={...sdNow(st.sd),q:0};sdOn=true;sdMsg='';sdDrop.clear()}changed();camGive();views();refresh();bar();toast('写真風フィギュアにしました。「1つ戻す」で前に戻ります')}
const camBox=()=>camPane({el,lx:lensOn&&isCam(st.c),lxNote:lensSay(),lxTurn:lensTurn,look:photoFig,focus:()=>lensNow()?.c.focusDistance??st.c?.focusDistance??3,seg,c:camNow,on:isCam(st.c),back:isBg(st.b),asp:aspect,snap,put:camPut,live(){camMove=true;draw();syncCam()},done(){camMove=false;changed()},turn:camTurn,go:camGo,redo:()=>{if(!ui.sel&&ui.gtab=='cam')all()},reset(){snap();delete st.c;changed();if(!isBg(st.b))goTab(TABS[0]);adj()}});
// ---- 背景 ----
/** 描く側に渡す値。手持ちの画像は、届いていれば付ける */
const see=(s,twin)=>{const v=view(s);if(sdOn&&!twin&&!cmp&&!prep.lite)v.sd=effect(s.sd,sdDrop);else delete v.sd;if(s.b?.k=='img'){const id=s.b.img,c=photo.get(id);v.b={...s.b,pic:c};if(!c&&!photo.gone(id))photo.need(id).then(()=>{T2.again();show(st);draw();if(!ui.sel&&ui.gtab=='bg')all()})}if(s.w){wNeed(s.w);if(prep.lite||wSlow)v.w={...s.w,way:'lite'}}return v};
// ---- 3Dの背景と小物(値は st.w。欄は worldpane.js、描く係は stage.js の中の worldgl.js) ----
let WK=null,wm='both',wSel=-1,wStand=false,wSlow=false,wBake=0;const wk=()=>Promise.all([import('./worldkeep.js'),import('three')]).then(([m,t])=>{m.init(t);return WK=m}),bgT=()=>ui.bgt||'pic',wRedo=()=>{if(!ui.sel&&ui.gtab=='bg')all()};
/** まだ読み込んでいないファイルを読み込み、届いたら描き直す */
const wNeed=w=>{for(const id of srcsOf(w))if(!WK||!WK.get(id)&&!WK.gone(id))wk().then(m=>m.need(id)).then(()=>{S3?.worldArrived();if(T2.ready)T2.S.worldArrived();show(st);draw();wRedo()},()=>{})};
const wTools=()=>({el,seg,slider,colorRow,snap,live(){rough=true},done(){rough=false;changed();bar()},redo:wRedo,style:st.g.style,cam:isCam(st.c),camOn(quiet){if(quiet!==true)snap();st.c=st.c?{...st.c,on:1}:camOf();camKey='-';changed();views();bar();if(quiet!==true)adj()},bg2d:isBg(st.b),lite:prep.lite,slow:wSlow,slowOff(){wSlow=false;show(st);draw();wRedo()},
 files:WK,need:wk,used:id=>new Set([...docs,...mem()].filter(d=>srcsOf(d.st?.w).includes(id)).map(d=>d.id)).size,world:S3?.world,swap(a,b){if(!st.w)return;if(st.w.src==a)st.w.src=b;for(const p of st.w.p)if(p.src==a)p.src=b;changed()},
 sel:wSel,pick(i){wSel=i;draw()},stand:wStand,setStand(v){wStand=v;wRedo()},at(){const a=C.V.yaw*Math.PI/180,P=st.w?.p||[];for(let k=0;k<12;k++){const r=.75+Math.floor(k/4)*.7,t=a+[1.35,-1.35,2.2,-2.2][k%4],x=+(Math.sin(t)*r).toFixed(2),z=+(Math.cos(t)*r).toFixed(2);if(!P.some(p=>Math.hypot(p.x-x,p.z-z)<.5))return[x,z]}return[.8,0]},
 floor(i){const p=st.w?.p[i],y=p&&st.w.k&&S3?.world?.groundAt(p.x,p.z,2.5,i);if(y){p.y=+y.toFixed(3);changed()}},width(i){const c=S3?.world?.cornersOf(i);return c?c[1][0]-c[0][0]+.05:0}});
const wBox=()=>{const t=bgT(),L=[['pic','1枚絵'],['w','3Dの背景'],['p','小物']],s=seg('背景の種類',L,t,()=>{});s.id='bgkind';[...s.children].forEach((b,i)=>b.onclick=()=>{ui.bgt=L[i][0];wStand=false;keepUi();all();draw()});return[s,...(t=='w'?worldPane(st,wTools()):t=='p'?propPane(st,wTools()):[])]};
/** 今のカメラで小物を押せるか */
const grabOn=()=>!ui.sel&&ui.gtab=='bg'&&bgT()=='p'&&!aux&&!saving&&!diffOn;
const G3=S=>createGrab({THREE:S.THREE,stage:$('#stage'),svg:$('#wbox'),on:grabOn,world:()=>S3==S&&S.world?.back.visible?S.world:null,cam:()=>S.eye(),size:area,front(x,y,d){const P=lens()&&poseOf(C.V,lens());return!!P&&P.D<d&&!!S.pick(x,y,...area())},props:()=>st.w?.p||[],sel(i){if(wSel!=i){wSel=i;wRedo()}draw()},
 start(){snap()},move(i,x,z){Object.assign(st.w.p[i],{x,z});rough=true;changed()},end(){rough=false;changed();wRedo()},stand:()=>wStand&&!!st.w?.k,stood([x,y,z]){wStand=false;snap();const r=v=>+v.toFixed(3),w=st.w;w.x=r(w.x-x);w.y=r(w.y-y);w.z=r(w.z-z);for(const p of w.p){p.x=r(p.x-x);p.y=r(p.y-y);p.z=r(p.z-z)}changed();wRedo()}});let grab3=null;
/** 構図が変わったら、その構図どおりに見る(開いた時、戻した時、位置のつまみを動かした時) */
let shotKey='';const home=()=>{const S=S3?.shot;if(S&&!lens()){const[w,h]=area(),v=shotView(S,st.b.turn,w/h);C.fly(v.at,st.b.turn,0,v.span,true)}};
function framed(s,quick){const b=isBg(s.b)?s.b:null,k=b?[b.s,b.x,b.f,b.h,b.fov,b.turn].join():'',was=shotKey;shotKey=k;if(k==was)return;views();if(!k||!S3?.shot||lens())return;if(quick||!was){const[w,h]=area(),v=shotView(S3.shot,b.turn,w/h);C.jump(v.at,b.turn,0,v.span)}else home()}
/** その画像を使っている保存の数 */
const usedBy=id=>new Set([...docs,...mem()].filter(d=>d.st?.b?.img==id).map(d=>d.id)).size+MODELS.filter(m=>Z.best(m.id,null)?.st?.b?.img==id&&m.id!=SET.id).length;
/** 地面の線と足の高さを、画面に出す */
function hzPos(){const e=$('#hz'),S=S3?.shot,on=S&&!lens()&&!ui.sel&&ui.gtab=='bg'&&ui.hz&&view3();e.hidden=!on;if(!on)return;const[,h]=area(),o=window0(S,C.V.at,C.V.span,C.V.yaw);[S.h,S.f].forEach((v,i)=>e.children[i].style.transform=`translateY(${(h/2-(v-o.v)/o.W*h).toFixed(1)}px)`)}
// 値を 3D へ。眼鏡の部品は、要るときだけ読み込む
let gkey='',gerr=false,at0={};
function show(s,r){if(!S3||outing)return;/* 書き出しの間は、終わってからまとめて入れる */camGive();if(sim()){reform(s,r);S3.apply(see(s),r);framed(s,r);return}const g=s.s.glasses,k=g.id=='now'||(!SET.ownGlasses&&!g.on)?'':JSON.stringify(g);
 if(k!=gkey){if(k&&!ready())need().then(()=>{show(st);draw()},()=>{gerr=true});else{gkey=k;const b=k?make(g):null;S3.setGlasses(b);M.reset();for(const[i,q]of['frame','corner','temple','lens'].entries()){const n=SET.glassNo[i];at0[n]??=byN[n].at;byN[n].at=b?.anchors?[...b.anchors[q]]:at0[n]}}}
 shapes(s);S3.show(['glasses','lens'],g.on!==0);S3.apply(see(s),r);framed(s,r);swing(s)}
// 数式で作る部品(花、ブローチ)。部品は要る時だけ読み込み、形の値が変わった時だけ作り直す
let fkey='',ferr=false,reMs=150,reAt=0,reT=0;
/** 数式モデルに渡す値: 形の値に、揺れの設定を足す */
const formVals=s=>{const m=structuredClone(formModel(s.m));for(const k of PHG){const a=s.ph[k];m.swing[k]=a.on!=2;m.swing[k+'Power']=a.strength;m.swing[k+'Weight']=a.weight;m.swing[k+'Damp']=a.damping}m.hair.ring=0;const g=s.s.glasses;if(!g.on)m.glasses.frame={id:'none'};else if(g.id!='now')m.glasses.frame={id:g.id,p:{...g.p}};else delete m.glasses.frame;return m};
const formKey=s=>JSON.stringify([s.m,s.ph,s.s.glasses.on,s.s.glasses.id,s.s.glasses.p]);
/** 形を作り直す。つまみを動かしている間は、かかった時間に合わせて間引く */
function reform(s,quick){if(formKey(s)==fkey){clearTimeout(reT);reT=0;return}if(quick){if(!reT)reT=setTimeout(()=>{reT=0;if(S3){remake(st);S3.apply(see(st),true);draw()}},Math.max(0,reAt+reMs*1.6-performance.now()));return}clearTimeout(reT);reT=0;remake(s)}
function remake(s){fkey=formKey(s);const t=performance.now(),id=SET.id,s3=S3;S3.reform(formVals(s)).then(re=>{if(S3!=s3||SET.id!=id)return;if(re){S3.apply(see(st));draw()}spots();rowsNow();if(!rough&&stale())adj()});reMs=performance.now()-t;reAt=performance.now();if(act)lastT0=0}
/** 部位の印の場所を、今の形とポーズに合わせる */
function spots(){M.reset();if(!S3?.live)return;const k=(S3.live.r.head.eyeY+S3.live.r.lift)/SET.eye[1];for(const p of PARTS){p.at00??=p.at;const g=p.mat=='face'?+RID[p.n]:p.n,auto=p.stuff=='数式で足した部位'||/^(flower|core|leaf|stone)$/.test(p.mat),n=SET.glassNo.includes(p.n)&&p.mat!='lens'?SET.glassNo[0]:g,q=S3.spot(n,auto?null:p.at00.map(v=>v*k),auto?null:p.dir);if(q){p.at=q.at;p.ref=q.ref;if(auto){const x=q.ref[0],z=q.ref[2],d=Math.hypot(x,z)||1;p.dir=[x/d,0,z/d]}}}draw()}
/** 今の形に無い足した部位は、一覧から隠す */
function rowsNow(){if(!S3?.live)return;const N=S3.nums;for(const n in rows){const p=byN[n];if(p?.stuff=='数式で足した部位'&&p.mat!='hat')rows[n].hidden=!N.has(+n)&&+n!=ui.sel}
 for(const h of $('#list').querySelectorAll('.gh'))if(!h.disabled){const a=[...h.nextSibling.querySelectorAll('[data-n]')].filter(b=>!b.hidden).map(b=>+b.dataset.n);h.hidden=!a.length;h.querySelector('small').textContent=runs(a.sort((a,b)=>a-b))}}
function shapes(s){if(!SET.form||SET.form.values)return;const on=wants(s.m),k=JSON.stringify(s.m);if(k==fkey)return;if(on&&!formReady()){const id=SET.id;needForm().then(()=>{if(SET.id==id){show(st);draw()}},()=>{ferr=true});return}
 fkey=k;const L=deco(s.m,S3.body());S3.extras(L,hidden(s.m));M.reset();for(const q of L){const p=byN[q.rid];if(p){p.at=q.at;p.dir=q.dir}}}
// 物理の部品は、入れた時だけ読み込む
let kit=null,kitP=null,kitErr=false,swayT=0;const phKey=s=>PHG.some(k=>s.ph?.[k].on);
function swing(s){if(!S3)return;const on=SET.physics&&phKey(s);if(on&&!kit){const id=SET.id;kitP??=Promise.all([Promise.reject(Error('no physics')),fetch(SET.physics.setup).then(r=>{if(!r.ok)throw Error(r.status);return r.json()})]).then(([mod,setup])=>{kitP=null;if(SET.id!=id)return;kit={mod,setup};kitErr=false;show(st);adj()},()=>{kitP=null;if(SET.id==id){kitErr=true;adj()}});return}
 const k=JSON.stringify([s.ph,on]);if(k==swing.k&&S3==swing.s)return;swing.k=k;swing.s=S3;S3.physics(s.ph,on?kit:null);swayT=performance.now()+4000;draw()}
function changed(){if(cmp)compare(false);show(st,rough);rough=false;draw();badge();Size.soon();if(diffOn)diffPane();else count();clearTimeout(pend);pend=setTimeout(autosave,700);if(res&&!res.now)res=null}
/** 人が値を変えた後だけ呼ぶ。最初の変更の前の値と、変え続けている間は10分ごとの値を、控えに残す */
function autosave(){clearTimeout(pend);if(!pend)return;pend=0;const id=SET.id,v=clone(st);if(!ed++&&base0&&!same(base0,v))Z.log(id,'開いた時の値',base0);const t=Date.now();if(!logAt)logAt=t;else if(t-logAt>6e5){logAt=t;Z.log(id,'編集の途中',v)}Z.edit(id,v,toText(v));keepUi();if(saving)stamp()}
const leave=()=>{autosave();Z.flush();prep.left()};addEventListener('pagehide',leave);document.addEventListener('visibilitychange',()=>document.hidden&&leave());
// ---- 保存(アカウント。使えないときはこの端末) ----
let docs=[],sets=[],where='探しています',serr='';
const faces=()=>{const o=[],seen=new Set();for(const s of[...sets,...docs.filter(d=>!mine(d))]){const f=s.face||s.st?.s?.face;if(!f)continue;const c=F.clean(f),k=F.encode(c);if(isFace0(c)||seen.has(k))continue;seen.add(k);o.push({name:s.name,f:c,at:s.at})}for(const q of o)if(o.some(r=>r!=q&&r.name==q.name)&&q.at)q.t=new Date(q.at).toLocaleTimeString('ja-JP',{hour:'numeric',minute:'2-digit'});return o.map(q=>({...q,name:q.t?`${q.name} ${q.t}`:q.name}))};
/** この端末の保存。数式版では、作り込んだ版で残した物も並べる */
const mem=()=>{const ok=l=>(l||[]).filter(s=>s&&s.id&&s.name),f=family(SET.id),o=f=='banko'?'banko-tune-presets-1':`tune-${f}-presets-1`,t=o==KEYP()?`tune-${f}_f-presets-1`:o;return[...ok(load(KEYP())),...ok(load(t)).map(s=>({...s,model:s.model||(t==o?f:f+'_f')}))]};
const sortSets=()=>sets.sort((a,b)=>(b.at||0)-(a.at||0));
/** アカウントと、この端末の保存を、今のモデルの分だけ合わせる */
function gather(){const c=docs.filter(mine),m=mem();sets=[...c,...m.filter(m=>!c.some(d=>d.id==m.id)).map(m=>({...m,local:true}))];sortSets();savePane()}
function localSets(){sets=mem();sortSets()}
localSets();
link.then(async()=>{
 if(!db){where='この端末だけ（この表示ではアカウントに保存できません）';return savePane()}
 where='アカウント（ほかの端末でも開けます）';
 try{db.collection('presets').onSnapshot(s=>{docs=s.docs.map(d=>({id:d.id,...d.data()})).filter(d=>d.name);gather()},()=>{serr='保存した設定を読めませんでした。開き直してください。';savePane()});
  if(!Z.synced){if(await Z.ready)late0();else throw 0}savePane();if(saving)readLogs()}catch(e){serr='アカウントの保存場所につながりませんでした。この端末に保存します。';db=null;where='この端末だけ';savePane()}});
/** アカウントの答えが、開いた後に届いた。まだ何も変えていなければ、新しい方に合わせる */
async function late0(){if(ed||pend||hist.length)return;const m=Z.lastModel(SET.id);if(m!=SET.id&&!busy&&S3)return useModel(m,true);const a=clone(st);recall();if(!same(a,st)){show(st);adj();badge();draw()}}
async function put(s){if(s.st){saved=clone(s.st);setTimeout(()=>{bar();draw()})}const d=s.face?{name:s.name,face:clone(s.face),code:F.encode(s.face),model:SET.id,at:Date.now()}:{name:s.name,st:clone(s.st),text:toText(s.st),model:SET.id,at:Date.now()};serr='';
 if(db){try{await db.doc('presets/'+s.id).set(d);const l=(load(KEYP())||[]).filter(x=>x.id!=s.id);keep(KEYP(),l);return say('保存しました')}catch(e){serr='アカウントに保存できませんでした。この端末に残しました。'}}
 const l=(load(KEYP())||[]).filter(x=>x.id!=s.id);l.push({id:s.id,...d});if(!keep(KEYP(),l)){serr='保存できませんでした。「設定をコピー」で控えてください。';return savePane()}
 if(!db)localSets();else sets=[...sets.filter(x=>x.id!=s.id),{id:s.id,...d,local:true}],sortSets();say(serr?'':'この端末に保存しました')}
async function drop(s){serr='';const l=(load(KEYP())||[]).filter(x=>x.id!=s.id);keep(KEYP(),l);if(db&&!s.local){try{await db.doc('presets/'+s.id).delete()}catch{serr='削除できませんでした。';return savePane()}}sets=sets.filter(x=>x.id!=s.id);say('削除しました')}
let told='';function say(t){told=t;savePane();clearTimeout(say.t);say.t=setTimeout(()=>{told='';savePane()},4000)}
// ---- 部品を選ぶ ----
function select(n,o={}){if(n&&!byN[n]&&!(n==HW&&hairNs().length))return;openAux('');if(n==HW&&o.zoom)o={...o,to:byN[hairNs()[0]]};openDiff(false);if(n!=ui.sel||!touch){touch=clone(st);if(cp.prev=='touch')count()}ui.sel=n;if(saving)openSave(false);const p=byN[n];
 if(p&&!TABS.find(t=>t.id==ui.tab).pins.some(q=>q[0]==n)){const b=TABS.filter(t=>t.pins.some(q=>q[0]==n));if(b.length)ui.tab=(b.find(t=>t.box[2]<.95||t.img=='face'||t.img=='hand')||b[0]).id}
 mark();sheet();adj();keepUi();if(!S3)return;if(p){if(o.zoom)focus(p);pulse(p)}else{if(o.to)focus(o.to);glowT=0;S3.glow('',null,0);draw()}}
// ---- 左の一覧 ----
const runs=a=>{const o=[];for(const n of a){const l=o.at(-1);if(l&&l[1]==n-1)l[1]=n;else o.push([n,n])}return o.map(([a,b])=>a==b?a:b==a+1?a+'、'+b:a+'〜'+b).join('、')};
const lum=c=>(parseInt(c.slice(1,3),16)*.3+parseInt(c.slice(3,5),16)*.59+parseInt(c.slice(5,7),16)*.11)/255;
let rows={};
function list(){const L=$('#list'),b=el('button',{textContent:'全体',id:'allrow',onclick:()=>select(0)});rows={0:b};L.replaceChildren(b);
 for(const[name,ns]of SET.groups){if(ns===undefined){L.append(el('p',{className:'sup',textContent:name}));continue}if(ns===null){L.append(el('button',{className:'gh',disabled:true},el('span',{textContent:name}),el('small',{textContent:'準備中'})));continue}
  const hair=name=='髪';if(hair){const b=el('button',{className:'wh',id:'hairall',onclick:()=>select(HW,{zoom:true})},el('span',{textContent:'髪全体'}),el('em',{textContent:'◆',title:'個別',hidden:true}));rows[HW]=b;L.append(b)}
  const h=el('button',{className:'gh'},el('span',{textContent:hair?'髪の細部':name}),el('em',{textContent:'◆',hidden:true}),el('small',{textContent:runs([...ns].sort((a,b)=>a-b))})),d=el('div',{className:'gb'});h.setAttribute('aria-expanded',false);h.onclick=()=>fold(h,h.getAttribute('aria-expanded')!='true');
  const ms=[...new Set(ns.map(n=>byN[n].mat))];for(const m of ms){const mine=ns.filter(n=>byN[n].mat==m);if(mine.length>1)d.append(el('p',{textContent:`${SET.matNames[m]||m}`}));
   for(const n of mine){const p=byN[n],c=COLORS[p.cls],b=el('button',{onclick:()=>select(n,{zoom:true})},el('i',{textContent:n,className:lum(c)<.42?'dk':'',style:`background:${c}`}),el('span',{textContent:p.name}),el('em',{textContent:'◆',title:'個別',hidden:true}));b.dataset.m=m;b.dataset.n=n;rows[n]=b;d.append(b)}}
  d.hidden=true;L.append(h,d)}}
/** 個別の部位の印 */
function badge(){const o=owned(st);for(const n in rows)if(+n){const e=rows[n].querySelector('em'),t=+n==HW?hwOwned():o[RID[n]];e.hidden=!t?.length;rows[n].title=t?.length?`個別: ${t.join('、')}`:''}for(const h of $('#list').querySelectorAll('.gh'))if(!h.disabled)h.querySelector('em').hidden=![...h.nextSibling.querySelectorAll('em')].some(e=>!e.hidden);
 const p=$('#own');if(p&&ui.sel)ownNote(p)}
function fold(h,on){h.setAttribute('aria-expanded',on);h.nextSibling.hidden=!on}
function mark(){const L=$('#list'),b=rows[ui.sel],m=RID[ui.sel];for(const n in rows){rows[n].setAttribute('aria-current',+n==ui.sel);rows[n].classList.toggle('mate',!!m&&+n!=ui.sel&&RID[n]==m)}
 for(const h of L.querySelectorAll('.gh'))h.classList.toggle('has',!h.disabled&&h.nextSibling.contains(b));if(!ui.sel){L.scrollTop=0;return}if(ui.sel!=HW)fold(b.parentNode.previousSibling,true);const t=b.offsetTop-L.offsetTop,top=rows[0].offsetHeight||48;if(t<L.scrollTop+top||t+b.offsetHeight>L.scrollTop+L.clientHeight)L.scrollTop=t-L.clientHeight/2+b.offsetHeight/2}
// ---- 三面図とモデルを重ねて見比べる。線の左が三面図、右がモデル ----
/** 見比べる物: 名前と、今のモデルで出せるか */
const ITEMS={sheet:['三面図',()=>true],model:['モデル',()=>true],wire:['ワイヤーフレーム',()=>true],form:['数式ワイヤー',sim],prev:['前の値',()=>true],nosd:['SDF なし',()=>sim()&&sdOn],sdfull:['SDF 全画素',()=>sim()&&sdOn&&(st.sd?.lr??480)>0],sdform:['SDF の形',()=>sim()&&sdOn],other:[()=>sim()?'作り込んだ版':'数式版',()=>MODELS.some(m=>m.id==otherOf(SET.id))]},iname=k=>{const n=ITEMS[k][0];return typeof n=='function'?n():n};
const PREV={saved:'保存した時',touch:'この部位をさわる前',init:'初期の値',mark:'覚えた値'},WAY={line:'スライダー',fade:'フェード',mix:'透明度'};
/** 見比べ方。モデルを替えても同じ物を使う */
const cp=(()=>{const o=load('tune-compare')||{},ok=(k,d)=>ITEMS[k]?k:d;const c={a:ok(o.a,'sheet'),b:ok(o.b,'model'),way:WAY[o.way]?o.way:'line',m:o.m>=0&&o.m<=1?o.m:.5,sec:o.sec>=.5&&o.sec<=6?o.sec:2,prev:PREV[o.prev]?o.prev:'saved',pins:o.pins!==false};if(c.a==c.b)c.b=c.a=='model'?'sheet':'model';return c})(),keepCp=()=>keep('tune-compare',cp);
const gone=k=>!ITEMS[k][1](),own2=k=>k=='prev'||k=='other';
/** 今の組。上に重ねるのは、三面図、別の舞台、左の物の順 */
function plan(){const flat=!AL(tabOf().img),fix=(k,o)=>gone(k)?(o=='model'?'sheet':'model'):k,a=fix(cp.a,cp.b),b=fix(cp.b,a),top=a=='sheet'?'a':b=='sheet'?'b':own2(a)?'a':own2(b)?'b':'a';return{flat,a,b,top,sheet:a=='sheet'?'a':b=='sheet'?'b':null,way:cp.way,m:cp.m,sec:cp.sec,names:[iname(a),iname(b)]}}
/** 今見えている物(三面図のほか) */
const shownNow=P=>{if(P.flat)return[];const l=C.line;return[...new Set([P.way!='line'||l>0||(P.sheet=='b'&&C.dim)?P.a:'',P.way!='line'||l<1||(P.sheet=='a'&&C.dim)?P.b:''])].filter(k=>k&&k!='sheet')};
let late=null,mir=false; // mir: 横の絵を左右反対にして、反対側から見たときに使う
const tabOf=()=>TABS.find(t=>t.id==ui.tab)||TABS[0],AL=im=>{const A=SET.align?.[im];return A&&mir&&im=='side'?{...A,yaw:-A.yaw,cx:1-A.cx}:A},basic=()=>TABS.filter(t=>t.box[2]>.95&&t.box[3]>.95&&AL(t.img)&&/^(front|side|back)$/.test(t.img));
/** その向きに一番近い三面図 [タブ, 左右反対か] */
const near=yaw=>basic().flatMap(t=>{const y=SET.align[t.img].yaw,d=a=>Math.abs(((yaw-a)%360+540)%360-180);return t.img=='side'?[[d(y),t,false],[d(-y),t,true]]:[[d(y),t,false]]}).sort((a,b)=>a[0]-b[0])[0]?.slice(1)||[null,false];
const C=createCompare({stage:$('#stage'),paper:$('#paper'),pic:$('#pic'),line:$('#line')},{area:()=>area(),lens:()=>lens(),shot:()=>isCam(st.c)?null:S3?.shot,sheet(){const t=tabOf(),A=AL(t.img);return{A,ar:t.ar*t.box[3]/t.box[2],flat:!A,box:t.box}},plan:()=>plan(),alone:()=>!!act},
 {draw:()=>draw(),tap:(x,y,k)=>k=='sheet'?tapSheet(x,y):tapModel(x,y),face(yaw){const[t,m]=near(yaw);if(t&&(t.img!=tabOf().img||m!=mir)){ui.tab=t.id;mir=m;sheet()}},
  line(v,end){ui.line=v;lay();if(end)keepUi();if(view3()&&late){late=null;glowT=performance.now()}},move(v){moving=v}},matchMedia('(prefers-reduced-motion:reduce)').matches);
const view3=()=>shownNow(plan()).length>0;
function setLine(v){C.setLine(v,true)}
/** 線や濃さだけが変わった時: 3Dは描き直さず、重ね方だけを直す */
function lay(){if(!raf)raf=requestAnimationFrame(tick)}
$('#fitb').onclick=()=>{if(act)$('#acts button')?.click();C.snap()};
// ---- ビューと調整の欄の境目(縦の画面) ----
function high(v){ui.h=v;$('#app').style.setProperty('--a',v+'fr');$('#app').style.setProperty('--b',(1-v)+'fr')}
{const e=$('#grab');let on=0,y=0,v0=0,H=1;const stop=()=>{if(on){on=0;moving=false;keepUi();draw()}};e.addEventListener('pointerdown',a=>{if(!a.isPrimary)return;on=1;y=a.clientY;v0=ui.h;H=Math.max(1,($('#view').offsetHeight+$('#side').offsetHeight)/ratio($('#view')));e.setPointerCapture(a.pointerId)});
 e.addEventListener('pointermove',a=>{if(on){moving=true;high(Math.max(.3,Math.min(.86,v0+(a.clientY-y)/H)));draw()}});e.addEventListener('pointerup',stop);e.addEventListener('pointercancel',stop);e.addEventListener('keydown',a=>{const d={ArrowUp:-.05,ArrowDown:.05}[a.key];if(d){a.preventDefault();high(Math.max(.3,Math.min(.86,ui.h+d)));keepUi();draw()}})}
// ---- シート ----
let ids={};const idmap=v=>ids[v]??=unpack(v);
const stabs=()=>$('#stabs').replaceChildren(...TABS.map(t=>el('button',{textContent:t.name,onclick(){goTab(t)}})));
/** 三面図の向きと場所へ。切り抜きのタブは、その場所を拡大する */
function goTab(t){mir=false;const A=AL(t.img);ui.tab=t.id;sheet();keepUi();if(!A)return C.touch(),draw();const ar=t.ar*t.box[3]/t.box[2],[bx,by,bw,bh]=t.box,full=bw>.95&&bh>.95,[w,h]=area(),[x0,x1]=full?wideOf(t.img):[bx,bx+bw],wm=A.h*ar*(x1-x0),hm=A.h*bh;C.fly(onSheet(A,ar,(x0+x1)/2,by+bh/2),A.yaw,0,Math.max(hm*(full?1.0:1.06),wm*1.06*h/w),true)}
/** 全身の絵で、体が占める左右の幅(割合)。余白を除いて、縦長の画面でも大きく出す */
const wides={};function wideOf(im){const k=SET.sheets+im;if(wides[k])return wides[k];if(!SET.ids[im])return[0,1];const{w,h,d}=idmap(im);let a=w,b=0;for(let y=0;y<h;y+=2)for(let x=0;x<w;x++)if(d[y*w+x]){if(x<a)a=x;if(x>b)b=x}return wides[k]=b>a?[a/w,(b+1)/w]:[0,1]}
/** 絵の中の場所(割合) → 世界の点 */
function onSheet(A,ar,x,y){const r=(x-A.cx)*A.h*ar,a=A.yaw*Math.PI/180;return[Math.cos(a)*r,(A.by-y)*A.h,-Math.sin(a)*r]}
/** その絵に付ける印: 今のタブ、同じ絵の大きい図、切り抜きの順。[番号,x,y] は絵全体に対する割合 */
function pinsOf(t){const M=new Map();for(const q of[t,...TABS.filter(q=>q.img==t.img&&q!=t)])for(const[n,x,y]of q.pins)if(!M.has(n))M.set(n,[n,q.box[0]+x*q.box[2],q.box[1]+y*q.box[3]]);return[...M.values()]}
let pins=[];const pins0=t=>pinsOf(t);
const M=createMarks($('#marks'),{parts:()=>PARTS,color:p=>COLORS[p.cls],dark:p=>lum(COLORS[p.cls])<.42,sel:()=>ui.sel,area:()=>area(),project:f=>C.project(f),rid:p=>RID[p.n],no:p=>SET.live?(p.mat=='face'?+RID[p.n]:SET.glassNo.includes(p.n)&&p.mat!='lens'?SET.glassNo[0]:p.n):+RID[p.n],gone:p=>!!rows[p.n]?.hidden,S:()=>S3,
 sheets(p){const o=[];for(const t of basic()){const q=pins0(t).find(q=>q[0]==p.n);if(!q)continue;const A=SET.align[t.img],ar=t.ar*t.box[3]/t.box[2],P=onSheet(A,ar,q[1],q[2]),y=A.yaw*Math.PI/180,d=[Math.sin(y),0,Math.cos(y)];o.push([P,d]);if(t.img=='side'){const B={...A,yaw:-A.yaw};o.push([[-P[0],P[1],P[2]],[-d[0],0,d[2]]])}}return o},
 view(){const y=C.V.yaw*Math.PI/180,p=C.V.pitch*Math.PI/180;return[Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)]},
 onSheet:x=>{const k=C.itemAt(x);return k=='sheet'||k=='both'},sheet(){const P=plan();if(!P.sheet&&!P.flat||!P.flat&&(C.off()>2.5||act))return null;const[l,t,w,h]=C.place();return new Map(pins.map(p=>[p.n,[l+p.x*w,t+p.y*h]]))}});
function sheet(){const t=tabOf(),pic=$('#pic');[...$('#stabs').children].forEach((b,i)=>{const on=TABS[i]==t;b.setAttribute('aria-pressed',on);if(on){const c=$('#stabs');c.scrollLeft=b.offsetLeft-c.clientWidth/2+b.clientWidth/2}});
 const src=`${SET.sheets}${t.img}${ui.cmap?'_map':''}.jpg`;let im=pic.querySelector('img');if(!im||im.getAttribute('src')!=src)im=el('img',{src,alt:`三面図 ${t.name}`,draggable:false});
 pins=pinsOf(t).map(([n,x,y])=>{if(mir&&t.img=='side')x=1-x;return{n,x,y}});
 im.style.transform=mir&&t.img=='side'?'scaleX(-1)':'';if(pic.firstChild!=im)pic.replaceChildren(im);$('#map').setAttribute('aria-pressed',ui.cmap);C.touch();draw()}
function tapMark(x,y){const n=cp.pins&&M.hit(x,y,16*(isWide()?1.3:1));if(n)select(n,{zoom:true});return n}
function tapSheet(px,py){if(tapMark(px,py))return;const t=tabOf(),[l,tp,w,h]=C.place(),x=(px-l)/w,y=(py-tp)/h,ds=pins.map(p=>[Math.hypot((p.x-x)*w,(p.y-y)*h),p.n]).sort((a,b)=>a[0]-b[0]); const m=x>=0&&x<1&&y>=0&&y<1&&SET.ids[t.img]&&idmap(t.img);if(m){const k=m.d[(y*m.h|0)*m.w+((mir&&t.img=='side'?1-x:x)*m.w|0)],c=Object.keys(COLORS)[k-1];if(c){const n=ds.find(d=>byN[d[1]].cls==c)?.[1]??PARTS.find(p=>p.cls==c)?.n;if(n)return select(n,{zoom:true})}}
 if(ds[0]?.[0]<34)select(ds[0][1],{zoom:true})}
function tapModel(x,y){const mk=cp.pins&&M.hit(x,y,16*(isWide()?1.3:1));if(mk&&!(mk==ui.sel&&lockOn())||!S3){tapMark(x,y);return}const n=hit(x,y);if(n&&n==ui.sel&&tapLock(S3.pick(x,y,...area())?.at)){adj();draw();return}if(n)select(n);else draw()}
$('#map').onclick=()=>{ui.cmap=!ui.cmap;sheet();keepUi()};
// ---- つまみ ----
function slider(id,name,v,a,b,step,on,end){const o=el('output',{textContent:fmt(v,step)}),i=el('input',{type:'range',id,min:a,max:b,step,value:v});let first=true;i.oninput=()=>{if(first){snap();first=false}o.textContent=fmt(+i.value,step);on(+i.value);changed()};i.onchange=()=>{first=true;end&&end()};return el('label',{className:'sl',htmlFor:id},el('span',{textContent:name}),i,o)}
const fmt=(v,s)=>(+v).toFixed(s>=1?0:s>=.1?1:2);
function seg(label,opts,v,on){const d=el('div',{className:opts.length>3?'seg n4':'seg',role:'group',ariaLabel:label});d.append(...opts.map(([k,n])=>{const b=el('button',{textContent:n,onclick(){snap();on(k);changed()}});b.setAttribute('aria-pressed',k==v);return b}));return d}
/** 塗りの選択。数が多いので、升目に並べる */
function stySeg(label,opts,v,on){const d=seg(label,opts,v,on);d.className='seg sg'+(opts.length>8?' many':'');return d}
/** 塗り e のつまみと色。w=今の値、set(k,v) */
function styCtl(id,e,w,set,end){return[...STY_P[e].map(([k,n,a,b,s])=>slider(id+k,n,w[k],a,b,s,v=>set(k,v),end)),...(STYLES[e].C||[]).map(([k,n,c])=>colorRow(id+k,w[k]||c,v=>set(k,v),n,['自動',!!w[k]]))]}
const isLens=m=>m=='lens';
function colorRow(id,v,on,name='色',auto){const i=el('input',{type:'color',id,value:v});let f=true;i.oninput=()=>{if(f){snap();f=false}on(i.value);changed()};i.onchange=()=>{f=true;if(auto)adj()};return el('div',{className:'row'},el('label',{htmlFor:id,textContent:name}),i,...(auto?[el('button',{textContent:auto[0],disabled:!auto[1],onclick(){snap();on('');changed();adj()}})]:[]))}
const eq=(a,b)=>Object.keys(b).every(k=>a[k]==b[k]),re=()=>setTimeout(adj);
/** 輪郭線のつまみ。q=今の値、set(k,v)=変える */
function lineCtl(id,q,m,set){const all=!m,inn=all?SET.inner.length:SET.inner.includes(m),hair=m=='hair'||m=='skin',sl=([k,n,a,b,s])=>slider(id+k,n,q[k],a,b,s,v=>set(k,v),all?0:adj);
 return[el('h4',{textContent:'外側の線'}),seg('外側の線',[[1,'あり'],[0,'なし']],q.out,k=>{set('out',k);re()}),...(q.out?LINE_P.map(sl):[]),
  ...(inn?[el('h4',{textContent:all?'内側の線（縫い目、折り目、髪の筋）':'内側の線'}),seg('内側の線',[[1,'あり'],[0,'なし']],q.inn,k=>{set('inn',k);re()}),...(q.inn?LINE_IN.filter(r=>all||r[0]!=(hair?'ia':'ih')).map(sl):[])]:[]),
  el('h4',{textContent:'線の色'}),seg('線の色',[[0,'部位の色に合わせる'],[1,'固定の色']],q.fix,k=>{set('fix',k);re()}),...(q.fix?[colorRow(id+'col',q.col,v=>set('col',v))]:[])]}
/** 影のつまみ。q=塗り sy の今の値 */
function shadeCtl(id,q,sy,m,set){const all=!m,sl=([k,n,a,b,s])=>slider(id+k,n,q[k],a,b,s,v=>set(k,v),all?0:adj),skin=all||m=='skin'||m=='face',col=sy!='toon'||st.g.toon.color||(m&&(ui.sel==HW?hwLook(st):lookOf(st,RID[ui.sel])).toon.color);
 if(m=='lens')return[el('p',{className:'note',textContent:'レンズに影は付きません。'})];
 return[...(sy=='toon'?[el('h4',{textContent:'影の付け方'}),seg('影の付け方',WAYS,q.way,k=>{set('way',k);re()}),...(q.way!=1?SH_PEN.filter(r=>r[0]!='ang'||q.way!=3).map(sl):[])]:[]),
  el('h4',{textContent:`影の形と濃さ（${STY[sy]}）`}),...SH_P[sy].map(sl),...(STYLES[sy].bg=='real'&&skin?[sl(SH_RED)]:[]),...(col?[colorRow(id+'col',q.col||'#8c6a72',v=>set('col',v),'影の色',['部位の色に合わせる',!!q.col])]:[]),
  ...(sy=='cel'?[el('h4',{textContent:'影の段数'}),seg('影の段数',[[0,'1影だけ'],[1,'2影まで']],q.two,k=>{set('two',k);re()}),...(q.two?[...SH_TWO.map(sl),colorRow(id+'col2',q.col2||'#a88f9c',v=>set('col2',v),'2影の色',['標準の色',!!q.col2])]:[])]:[]),
  el('h4',{textContent:'落ちる影とすき間'}),...SH_CAST.map(sl)]}
/** 髪の欄: その塗りで効く物だけを、細かさ、つや、濃さの順に。q=今の値、set(値の組)、reset=[文字, 押したとき] */
/** 別に作った質感の、効く塗り、重さ、出どころ */
const gemNote=(K,e)=>[...(e!='real'?[el('p',{className:'note',id:'gemonly',textContent:'この質感が見えるのは、塗りが「セミリアル」の時だけです。'})]:[]),...(K.m2?[el('p',{className:'note',id:'gemcost',textContent:`画像から凹凸を測って、数式に直した質感です（画像は使っていません）。計算の量は、標準の質感の約${K.cost}倍です。${K.cost>=6?'動きが重い時は、せまい部位だけにしてください。':''}`})]:[]),...(K.fn=='skin'&&K.m2?[el('p',{className:'note',id:'gemby'},'肌の凹凸は Lee Perry-Smith「Infinite, 3D Head Scan」から測りました（',el('a',{href:'https://creativecommons.org/licenses/by/3.0/',target:'_blank',rel:'noopener',textContent:'CC BY 3.0'}),'、数式に直すために変更）。')]:[])];
/** 髪の毛の描き方(部位ごと): 標準 / Gemini 作 / 測って作成 */
const hairSet=(on,f)=>{const s=seg('毛の描き方',[['hair','標準'],['g_hair','Gemini'],['m_hair','測って作成']],on,k=>{f(k);re()});s.id='hairset';return s};
function hairCtl(id,q,style,set,reset){const one=([k,n,a,b,s,,,,ends])=>{const r=slider(id+k,n,q[k],a,b,s,v=>{set({[k]:v,...hairWake(style,k,q)})},adj);if(ends)r.firstChild.append(el('small',{textContent:`${ends[0]} ↔ ${ends[1]}`}));return r},NM={細かさ:'毛の細かさ',つや:'つやと質感',濃さ:'根元と毛先'};
 return[el('div',{className:'row',id:id+'quick'},...HAIR_Q.map(([n,o])=>el('button',{textContent:n,onclick(){snap();set({...o});changed();adj()}})),...(reset?[el('button',{textContent:reset[0],onclick(){snap();reset[1]();changed();adj()}})]:[])),...hairRows(style).map(([g,L])=>[g,style=='real'&&q.kind!='hair'?L.filter(r=>!GEM_HAIR_OFF.includes(r[0])):L]).flatMap(([g,L])=>L.length?[el('h4',{textContent:NM[g]}),...L.map(one)]:[])]}
/** PBR の部位の値: 地の色のほかは、質感の種類の最初の値から始まる。模様(凹凸、溝の影など)は下に続く */
const PBR_OFF=['rough','gloss','sheen'];
function ownMat(e,w,setS,K){const X=STYLES[e],v=X.at(w[e],w.q),lens=w.q.kind=='glass',L=X.own.filter(([k])=>lens?k=='rough':k!='sheen'||K.id<=5);return[el('h4',{textContent:'素材の値'}),...L.map(([k,n,a,b,s])=>slider('pb-'+k,n,v[k],a,b,s,x=>setS(k,x),adj)),...(L.some(([k])=>w[e][k]>=0)?[el('div',{className:'row'},el('button',{id:'pb-reset',textContent:'この質感の最初の値に戻す',onclick(){snap();for(const[k]of X.own)setS(k,-1);changed();adj()}}))]:[]),el('h4',{textContent:'模様'}),...(w.q.kind=='glass'||w.q.kind=='metal'?[slider('p-gloss','反射の強さ',w.q.gloss,0,1.5,.01,x=>edit('mat',o=>o.q.gloss=x),adj)]:[])]}
// ---- 全体から切り離す ----
const scope=()=>!inHair(ui.sel)&&OFMAT[REG[RID[ui.sel]].mat].length>1?ui.scope:'one',rids=()=>scope()=='all'?OFMAT[REG[RID[ui.sel]].mat]:[RID[ui.sel]];
/** 種類: [個別の入れ物, 切り離す関数] */
const BOX={mat:[()=>st.o,ownLook],shade:[()=>st.ho,ownShade],line:[()=>st.l.o,ownLine]};
const edit=(k,f)=>{for(const r of rids())f(BOX[k][1](st,r),r)},free=k=>{for(const r of rids())delete BOX[k][0]()[r]};
let tabNow='mat';
function ownNote(p){if(ui.sel==HW){const on=!!st.hw[tabNow];p.classList.toggle('on',on);p.textContent=on?'◆ 髪だけの値です。全体を変えても、髪は変わりません。':'全体に従っています。値を動かすと、髪だけの値になります。';const s=$('#osw');if(s)[...s.children].forEach((b,i)=>b.setAttribute('aria-pressed',(tabNow=='mat'?(i?on&&st.hw.mat.style==Object.keys(STY)[i-1]:!on):!!i==on)));return}const on=!!BOX[tabNow][0]()[RID[ui.sel]],W=inHair(ui.sel)?'髪全体':'全体';p.classList.toggle('on',on);p.textContent=on?`◆ 個別です。${W}を変えても、ここは変わりません。`:`${W}に従っています。値を動かすと、ここだけ個別になります。`;const s=$('#osw');if(s)[...s.children].forEach((b,i)=>b.setAttribute('aria-pressed',(tabNow=='mat'?(i?on&&lookOf(st,RID[ui.sel]).style==Object.keys(STY)[i-1]:!on):!!i==on)))}
function adj(){closeHair();if(!ui.sel)return all();if(ui.sel==HW)return hairAll();const p=byN[ui.sel],hr0=hairNs().includes(ui.sel),r=RID[p.n],R0=REG[r],m=p.mat,box=$('#adj'),top=box.scrollTop,gl=hasGlasses(ui.sel),fm=!!groupsAt(ui.sel),has=gl||fm||hasShape(ui.sel),pg=hr0?null:phOf(p),T=(ui.ptab=='shape'&&!has)||(ui.ptab=='phys'&&!pg)?'mat':ui.ptab||(has?'shape':'mat'),mk=ui.sel+T,same=box.dataset.m==mk;box.dataset.m=mk;tabNow=T=='shape'||T=='phys'?'mat':T;const L=[];
 const tl=[...(has?[['shape','形']]:[]),['mat','質感'],['shade','影'],['line','輪郭線'],...(pg?[['phys','揺れ']]:[])],tabs=seg('変えるもの',tl,T,()=>{});[...tabs.children].forEach((b,i)=>b.onclick=()=>{ui.ptab=tl[i][0];keepUi();adj()});tabs.id='ptab';tabs.className='seg';
 if(T=='shape'){const u={el,snap,seg,redo:adj,live(){rough=true;changed()},done(){changed()},faces,plain:()=>value(st.m,'glasses','type')=='none'};if(gl)L.push(...glassesPane(ui.sel,st.s.glasses,u));if(!gl||fm&&formReady()&&st.s.glasses.on&&st.s.glasses.id=='now'&&!u.plain())L.push(...(fm?formPane:shapePane)(ui.sel,fm?st:st.s.face,u))}
 else if(T=='phys')L.push(...physCtl(pg));
 else{const sw=(opts,on)=>{const s=(opts.length>3?stySeg:seg)('この部位の設定',opts,null,on);s.id='osw';return s},same0=isHair(m)?'髪全体と同じ':'全体と同じ',two=sw([['',same0],['own','個別']],k=>{k?edit(T,()=>{}):free(T);re()}),own=el('p',{className:'own',id:'own'});
  if(OFMAT[m].length>1&&!isHair(m))L.push((()=>{const d=seg('変える範囲',[['one','この番号だけ'],['all','同じ素材の全部']],scope(),()=>{});[...d.children].forEach((b,i)=>b.onclick=()=>{ui.scope=i?'all':'one';keepUi();adj()});d.id='scope';return d})());
  if(scope()=='all')L.push(el('p',{className:'note',textContent:`番号 ${runs(OFMAT[m].flatMap(r=>REG[r].ns).sort((a,b)=>a-b))} をまとめて変えます。`}));else if(R0.ns.length>1)L.push(el('p',{className:'note',textContent:`番号 ${runs(R0.ns)} は一緒に変わります。`}));
  if(T=='mat'){const w=lookOf(st,r),q=w.q,K=KINDS[q.kind],e=w.style,set=(k,v)=>edit('mat',o=>o.q[k]=v),setS=(k,v)=>edit('mat',o=>o[e][k]=v);
   const kind=el('select',{id:'kind'},...[['質感',v=>!v.gem],['Gemini の質感',v=>v.gem&&!v.m2],['測って作った質感',v=>v.m2]].map(([t,f])=>el('optgroup',{label:t},...Object.entries(KINDS).filter(([,v])=>f(v)&&(v.gem!='iris'||m=='iris')).map(([k,v])=>el('option',{value:k,textContent:v.name,selected:k==q.kind})))));kind.onchange=()=>{snap();edit('mat',o=>o.q={...base(m,kind.value),mix:o.q.mix,color:o.q.color});changed();adj()};
   L.push(sw([['',same0],...Object.entries(STY)],k=>{k?edit('mat',o=>o.style=k):free('mat');re()}),own);
   if(e=='toon')L.push(seg('色',[[0,'白黒'],[1,'カラー']],w.toon.color,k=>{setS('color',k);re()}));if(e=='cel'&&SET.weave)L.push(seg('布目',[[1,'布目あり'],[0,'布目なし']],w.cel.weave,k=>{setS('weave',k);re()}));
   const hr=isHair(m)&&isHairKind(q.kind);if(hr)L.push(...(e=='real'?[slider('p-mix','実写の強さ',q.mix,0,1,.01,v=>set('mix',v),adj)]:STYLES[e].own?[]:styCtl('ps-',e,w[e],setS,adj)),el('h3',{textContent:'髪の質感'}),...hairCtl('p-',q,e,o=>edit('mat',x=>Object.assign(x.q,o))),...(e=='real'?[hairSet(q.kind,k=>edit('mat',x=>{x.q.kind=k}))]:[]));
   else if(!STYLES[e].tex)L.push(...styCtl('ps-',e,w[e],setS,adj));
   else L.push(el('h3',{textContent:'質感の種類'}),kind,...(QUICK[m]?[el('div',{className:'row'},...QUICK[m].map(([n,k,o])=>el('button',{textContent:n,onclick(){snap();edit('mat',x=>x.q={...base(m,k),mix:x.q.mix,color:x.q.color,...o});changed();adj()}})))]:[]),
    ...(STYLES[e].own?ownMat(e,w,setS,K):[slider('p-mix','実写の強さ',q.mix,0,1,.01,v=>set('mix',v),adj)]),...K.p.filter(r=>!STYLES[e].own||!PBR_OFF.includes(r[0])).map(([k,n,a,b,s])=>slider('p-'+k,n,q[k]??0,a,b,s,v=>set(k,v),adj)));
   if(K.gem)L.push(...gemNote(K,e));
   L.push(colorRow('color',q.color||'#'+(S3?.mats[m]?.base.getHexString()||'888888'),v=>set('color',v),'色',['元の色',!!q.color]),el('p',{className:'note',textContent:`材質の読み: ${p.stuff}${p.sure?`（${p.sure}）。${p.why}`:''}。`}))}
  else if(T=='shade'){const sy=lookOf(st,r).style;L.push(two,own,...shadeCtl('h-',shadeAt(st,r)[sy],sy,m,(k,v)=>edit('shade',(o,x)=>o[lookOf(st,x).style][k]=v)))}
  else if(isLens(m))L.push(el('p',{className:'note',textContent:'レンズに輪郭線はありません。'}));
  else L.push(two,own,...lineCtl('pl-',lineAt(st,r),m,(k,v)=>edit('line',o=>o[k]=v)))}
 box.replaceChildren(...(hr0?hairHead():[]),el('h2',{textContent:`${p.n} ${p.name}`}),tabs,...L);{const o=$('#own');if(o)ownNote(o)}
 if(same)box.scrollTop=top;else box.scrollTop=0}
// ---- 髪: 「髪全体」と「髪の細部」の2つの画面 ----
const hwOwned=()=>[['mat','塗り'],['shade','影'],['line','輪郭線']].filter(([k])=>st.hw[k]).map(x=>x[1]).concat(Object.keys(st.hq).length?['髪の質感']:[]);
let hairLast=0;
/** 2つの画面の切り替えと、細部の場所 */
function hairHead(){const N=hairNs().filter(n=>!rows[n]?.hidden),d=ui.sel!=HW;if(d)hairLast=ui.sel;const s=seg('髪の画面',[['a','髪全体'],['d','髪の細部']],d?'d':'a',()=>{}),o=owned(st);s.id='hmode';s.children[0].onclick=()=>select(HW,{zoom:true});s.children[1].onclick=()=>select(N.includes(hairLast)?hairLast:N[0],{zoom:true});
 return[s,...(d?[el('div',{className:'chips in',id:'hplace'},...N.map(n=>{const b=el('button',{textContent:byN[n].name+(o[RID[n]]?' ◆':''),onclick:()=>select(n,{zoom:true})});b.setAttribute('aria-pressed',n==ui.sel);return b}))]:[])]}
/** 「全体」から髪の画面へ */
const toHair=()=>hairNs().length?el('button',{className:'dr',id:'tohair',onclick:()=>select(HW,{zoom:true})},el('b',{textContent:'髪'}),el('span',{textContent:'毛の細かさ、つや、天使の輪は「髪全体」で変えます'})):'';
/** 「髪全体」の欄 */
function hairAll(){const box=$('#adj'),top=box.scrollTop,ph=SET.physics?.hair,sh=sim()&&!!SET.form.hair,T=(ui.ptab=='shape'&&!sh)||(ui.ptab=='phys'&&!ph)||!ui.ptab&&!sh?'mat':ui.ptab||'shape',mk='H'+T,kept=box.dataset.m==mk,L=[];box.dataset.m=mk;tabNow=T=='shape'||T=='phys'?'mat':T;
 const tl=[...(sh?[['shape','形']]:[]),['mat','質感'],['shade','影'],['line','輪郭線'],...(ph?[['phys','揺れ']]:[])],tabs=seg('変えるもの',tl,T,()=>{});[...tabs.children].forEach((b,i)=>b.onclick=()=>{ui.ptab=tl[i][0];keepUi();adj()});tabs.id='ptab';tabs.className='seg';
 const W=st.hw,sw=(o,on)=>{const s=(o.length>3?stySeg:seg)('髪全体の設定',o,null,on);s.id='osw';return s},own=el('p',{className:'own',id:'own'}),two=(k,f)=>[sw([['','全体と同じ'],['own','髪だけ']],v=>{v?W[k]??=clone(f(st)):delete W[k];re()}),own],M=()=>W.mat??=clone(hwLook(st)),cut=hairNs().filter(n=>owned(st)[RID[n]]);
 if(cut.length)L.push(el('details',{className:'owns'},el('summary',{className:'own on',textContent:`◆ 個別の場所 ${new Set(cut.map(n=>RID[n])).size} か所`}),el('p',{className:'note',textContent:'髪全体を変えても変わりません。'}),el('div',{className:'row'},el('button',{id:'hairfree',textContent:'まとめて髪全体と同じに戻す',onclick(){snap();for(const n of cut)for(const o of[st.o,st.ho,st.l.o])delete o[RID[n]];changed();adj()}}))));
 if(T=='shape')L.push(...formHair(st,{el,snap,seg,redo:adj,live(){rough=true;changed()},done(){changed()}}));
 else if(T=='phys')L.push(...physCtl('hair'));
 else if(T=='mat'){const w=hwLook(st),e=w.style,setS=(k,v)=>{M()[e][k]=v};
  L.push(sw([['','全体と同じ'],...Object.entries(STY)],k=>{k?M().style=k:delete W.mat;re()}),own,...(e=='toon'?[seg('色',[[0,'白黒'],[1,'カラー']],w.toon.color,k=>{setS('color',k);re()})]:[]),
   el('h3',{textContent:'髪の質感'}),...hairCtl('gq-',{...PARTS0.hair,...st.hq,kind:'hair'},e,o=>{for(const k in o){if(Math.abs(o[k]-PARTS0.hair[k])<1e-6)delete st.hq[k];else st.hq[k]=o[k]}st.hq=hairClean(st.hq)},['髪の質感を初期に戻す',()=>{st.hq={}}]),
   el('h3',{textContent:`髪の塗り（${STY[e]}）`}),...(e=='real'?[slider('hw-mix','実写の強さ',w.mix,0,1,.01,v=>M().mix=v,adj)]:STYLES[e].own?[]:styCtl('hw-',e,w[e],setS,adj)),
   ...(sh?[]:[colorRow('hw-color',w.color||'#'+(S3?.mats.hair?.base.getHexString()||'888888'),v=>M().color=v,'色',['元の色',!!w.color])]))}
 else if(T=='shade'){const sy=hwLook(st).style;L.push(...two('shade',hwShade),...shadeCtl('hws-',hwShade(st)[sy],sy,'hair',(k,v)=>{(W.shade??=clone(hwShade(st)))[sy][k]=v}))}
 else L.push(...two('line',hwLine),...lineCtl('hwl-',hwLine(st),'hair',(k,v)=>{(W.line??=clone(hwLine(st)))[k]=v}));
 box.replaceChildren(...hairHead(),el('h2',{textContent:'髪全体'}),tabs,...L);{const o=$('#own');if(o)ownNote(o)}box.scrollTop=kept?top:0}
/** 素材 → 物理の組(髪 / スカート) */
const phOf=p=>SET.physics&&PHG.find(k=>{const a=SET.physics[k];return a&&(a.parts?a.parts.includes(p.n):a.mats.includes(p.mat))});
const PHO=()=>SET.physics.sim?[[1,'入'],[2,'揺れなし']]:[[1,'入'],[0,'作った揺れ'],[2,'揺れなし']],PHT=P=>SET.physics.sim?`${P.name}の揺れ`:`${P.name}の物理`;
function physCtl(k){const a=st.ph[k],P=SET.physics[k],s=seg(PHT(P),PHO(),a.on,v=>{a.on=v;re()});s.id='ph-'+k;
 return[el('h3',{textContent:PHT(P)}),s,el('p',{className:'note',textContent:a.on==1?(SET.physics.sim?`${P.what}の揺れを毎コマ計算します。「動き」を再生すると分かりやすくなります。`:kitErr?'物理の部品を読み込めませんでした。通信を確かめて、もう一度「入」を押してください。':!kit?'物理の部品を読み込み中':`${P.what}の揺れを毎コマ計算します。「動き」を再生すると分かりやすくなります。`):a.on?`${P.what}は揺れません。体に付いて動くだけになります。`:SET.physics.note||`切っています。${P.what}は、前もって作った揺れで動きます。`}),...(a.on==1?PH_P.map(([q,n,lo,hi,stp])=>slider(`ph-${k}-${q}`,n,a[q],lo,hi,stp,v=>a[q]=v)):[]),...(a.on==1&&PH_P.some(([q])=>a[q]!=1)?[el('div',{className:'row'},el('button',{textContent:'揺れの値を初期に戻す',onclick(){snap();for(const[q]of PH_P)a[q]=1;changed();adj()}}))]:[])]}
const STY_P={cel:[['sat','鮮やかさ',.6,1.6,.01],['pop','光の強さ',0,1.5,.01]],toon:[['dot','網点の大きさ',2,8,.1],['hatch','斜線の濃さ',0,1,.01],['black','ベタの範囲',0,.8,.01],['ink','インクの濃さ',.2,1,.01]],real:[['face','顔の実写の強さ',0,1,.01],['key','主な光',0,2,.01],['amb','まわりの光',0,2.5,.01],['env','映り込み',0,2,.01],['film','映画調の階調',0,1,.01]],...Object.fromEntries(NEW.map(k=>[k,STYLES[k].P]))};
let ownOpen=false;
/** SDF の欄が出ている時だけ作り直す */
const sdRedo=()=>{bar();if(!ui.sel)all()};
// ---- SDF の大元のスイッチ。入は保存しない(開いた時は必ず切)。使う物は sduse.js ----
const sdX=()=>({on:sdOn,sim:sim(),lite:prep.lite,S:S3,msg:sdMsg,drop:sdDrop,any:USES.some(u=>!rest(u)&&useOf(st.sd,u)&&!sdDrop.has(u.k))});
function sdTurn(v){sdOn=!!v&&sim()&&!prep.lite;sdMsg='';sdDrop.clear();if(sdOn)sdOpen=true;show(st);draw();sdRedo()}
/** 遅すぎた時: 重い物から1つずつ外し、残りが無ければ大元を切る */
function sdSlow(ms,b){const s=v=>(v/1000).toFixed(1)+'秒';if(!sdOn){if(lensOn){lensTurn(false);lensMsg=`1枚に${s(ms)}かかるので、写りを自動で切にしました（切なら${s(b)}）。`;camRedo();toast(lensMsg)}return}if(!sdDrop.has('q')&&(st.sd?.q??1)>0){sdDrop.add('q');show(st);draw();sdRedo();toast(`1枚に${s(ms)}かかるので、SDF を粗くしました`);return}const u=heavy(st.sd,sdDrop,useTimes()),left=USES.filter(q=>!rest(q)&&useOf(st.sd,q)&&!sdDrop.has(q.k)).length;if(u&&left>1){sdDrop.add(u.k);show(st);draw();sdRedo();toast(`1枚に${s(ms)}かかるので、SDF の「${u.n}」を外しました`);return}sdTurn(false);sdMsg=`1枚に${s(ms)}かかるので、自動で切にしました（切なら${s(b)}）。`;sdRedo();toast(sdMsg)}
const sdGo=()=>{sdOpen=true;ui.sel?select(0):all();$('#adj').scrollTop=0;$('#sdsw')?.scrollIntoView?.({block:'nearest'})};
const sdBox=()=>sdfPane({el,seg,slider,st,X:sdX(),open:sdOpen,setOpen(v){sdOpen=v},turn:sdTurn,put(n){snap();if(sdSame(n))delete st.sd;else st.sd=n;changed();sdRedo()},take(k){k?sdDrop.delete(k):sdDrop.clear();show(st);draw();sdRedo()},draw,redo:sdRedo,compare(k){cp.a=k;cp.b='model';cp.way='line';keepCp();bar();C.touch();setLine(.5);draw()}});
function all(){const g=st.g,box=$('#adj'),T=ui.gtab,mk='*'+T,same=box.dataset.m==mk,top=box.scrollTop;box.dataset.m=mk;const L=[];
 const tl=[...(sim()?[['shape','形']]:[]),['mat','質感'],['shade','影'],['line','輪郭線'],['cam','カメラ'],['bg','背景'],...(SET.physics?[['phys','揺れ']]:[])],tabs=seg('変えるもの',tl,T,()=>{});tabs.className='seg n6'+(tl.length>6?' n7':'');[...tabs.children].forEach((b,i)=>b.onclick=()=>{ui.gtab=tl[i][0];keepUi();all();draw()});tabs.id='ptab';
 const ow=owned(st),n=Object.keys(ow).length,reset=(t,f)=>el('button',{textContent:t,onclick(){snap();f();changed();adj()}});
 const own=n?[el('details',{className:'owns',open:ownOpen,ontoggle(e){ownOpen=e.target.open}},el('summary',{className:'own on',textContent:`◆ 個別の部位 ${n} か所`}),el('p',{className:'note',textContent:'全体を変えても変わりません。押すとその部位を開きます。'}),el('div',{className:'row'},...Object.entries(ow).map(([r,t])=>el('button',{textContent:`${r} ${byN[r].name}（${t.join('、')}）`,onclick:()=>select(+r,{zoom:true})}))),
  el('div',{className:'row'},el('button',{id:'freeall',textContent:'まとめて全体と同じに戻す',onclick(){snap();st.o={};st.ho={};st.l.o={};changed();adj()}})))]:[];
 if(T=='shape')L.push(el('p',{className:'note',textContent:'数式版です。値から形を作ります。眼鏡の24種は「眼鏡の枠」で選べます。'}),...formAll(st,{el,snap,seg,redo:adj,hair:()=>select(HW,{zoom:true}),live(){rough=true;changed()},done(){changed()}}));
 else if(T=='mat'){const sty=stySeg('全体の塗り',Object.entries(STY),g.style,k=>{g.style=k;setTimeout(refresh)});sty.id='styles';
  L.push(el('h3',{textContent:'塗り'}),sty,el('button',{className:'dr',id:'photofig2',onclick:photoFig},el('b',{textContent:'写真風フィギュア'}),el('span',{textContent:'フィギュアの塗り、撮影台、写真のカメラ、ぼけ、SDF をまとめて入れます'})),...(STYLES[g.style].note?[el('p',{className:'note',textContent:STYLES[g.style].note})]:[]),...(eq(st.l.g,LINE_STD[g.style])?[]:[el('div',{className:'row'},el('button',{id:'stdline2',textContent:'この塗りに合う輪郭線にする',onclick(){snap();st.l.g={...LINE_STD[g.style]};changed();adj()}}))]),...(g.style=='toon'?[seg('色',[[0,'白黒'],[1,'カラー']],g.toon.color,k=>{g.toon.color=k;re()})]:[]),...(g.style=='cel'&&SET.weave?[seg('布目',[[1,'布目あり'],[0,'布目なし']],g.cel.weave,k=>{g.cel.weave=k;re()})]:[]),
   ...styCtl('g-',g.style,g[g.style],(k,v)=>g[g.style][k]=v),el('div',{className:'row'},reset('全体の質感を初期に戻す',()=>{const{style,az,el}=g;st.g={...clone(GLOBAL0),style,az,el}}),el('button',{textContent:'部位もふくめて全部を初期に戻す',onclick(){snap();Z.log(SET.id,'全部を初期に戻す前',st);st=fresh(g.style);changed();refresh()}})),toHair())}
 else if(T=='bg')L.push(...wBox(),...bgT()!='pic'?[]:bgPane(st,{el,slider,colorRow,snap,live(){rough=true},done(){rough=false;changed()},redo:()=>{if(!ui.sel&&ui.gtab=='bg')all()},used:usedBy,home,cam:isCam(st.c)?()=>{ui.gtab='cam';all()}:null,line:{on:!!ui.hz,set(v){ui.hz=v;keepUi();draw()}}}));if(T=='bg'&&isBg(st.b)&&st.w?.k){/* 1枚絵を選んだら、3Dの背景は外す(小物は残す) */st.w=wClean({...st.w,k:'',src:''});if(!isWorld(st.w))delete st.w;changed()}
 else if(T=='shade')L.push(el('h3',{textContent:'光の向き'}),...(isBg(st.b)?[el('button',{className:'dr',id:'tobg',onclick(){ui.gtab='bg';all()}},el('b',{textContent:'背景の光'}),el('span',{textContent:'背景がある間は、光の向きを「背景」で変えます'}))]:[]),slider('g-az','左右',g.az,-170,170,1,v=>g.az=v),slider('g-el','高さ',g.el,-10,85,1,v=>g.el=v),el('p',{className:'note',textContent:'光はカメラについて回ります。個別の部位にも効きます。'}),el('button',{className:'dr',id:'tosd',onclick:sdGo},el('b',{textContent:'SDF の AO と影'}),el('span',{textContent:'一番上の「SDF」にまとめました。押すと開きます'})),
   el('h3',{textContent:`影（${STY[g.style]}）`}),...shadeCtl('gh-',st.h[g.style],g.style,'',(k,v)=>st.h[g.style][k]=v),...(STYLES[g.style].bg!='real'?[el('p',{className:'note',textContent:SET.note+'、標準では影を受けません。部位の「影」で受けるようにできます。'})]:[]),
   el('div',{className:'row'},reset('全体の影を初期に戻す',()=>{st.h[g.style]=clone(SH0[g.style]);g.az=GLOBAL0.az;g.el=GLOBAL0.el})));
 else if(T=='cam')L.push(...camBox());
 else if(T=='phys'){const both=PHG.filter(k=>SET.physics[k]),v=both.every(k=>st.ph[k].on==st.ph[both[0]].on)?st.ph[both[0]].on:null,s=seg('まとめて切り替える',PHO(),v,x=>{for(const k of both)st.ph[k].on=x;re()});s.id='ph-all';L.push(el('h3',{textContent:'まとめて切り替える'}),s,...both.flatMap(physCtl))}
 else{const std=LINE_STD[g.style],pre=Object.entries(LINE_PRE).find(([,[,v]])=>eq(st.l.g,v))?.[0];
  L.push(el('p',{className:'note',textContent:'塗りとは別の設定です。塗りを変えても、ここは変わりません。'}),seg('輪郭線の組み合わせ',Object.entries(LINE_PRE).map(([k,[n]])=>[k,n]),pre,k=>{st.l.g={...LINE_PRE[k][1]};re()}),
   ...(eq(st.l.g,std)?[]:[el('div',{className:'row'},el('button',{id:'stdline',textContent:`${STY[g.style]}の標準の線にする`,onclick(){snap();st.l.g={...std};changed();adj()}}))]),...lineCtl('l-',st.l.g,'',(k,v)=>st.l.g[k]=v))}
 const F=MODELS.filter(m=>m.of),f=family(SET.id),sw=(id,label,opts,v,to)=>{const d=seg(label,opts,v,()=>{});d.id=id;[...d.children].forEach((b,i)=>{b.disabled=busy;b.onclick=()=>useModel(to(opts[i][0]))});return d},pick=sw('models','モデル',F.map(m=>[m.of,m.name]),f,k=>k+(sim()?'_f':'')),ver=sw('version','モデルの版',[['_f','数式版'],['','作り込んだ版']],sim()?'_f':'',k=>f+k);box.replaceChildren(el('h2',{textContent:'モデル'}),pick,...(MODELS.some(m=>!m.of)?[ver]:[]),el('h2',{textContent:'全体'}),...sdBox(),tabs,...own,...L,...prep.pane(),...(phone?[wideRow()]:[]));box.scrollTop=same?top:0;}
/** 画面の広さ(iPhone だけ) */
function wideRow(){const s=seg('画面の広さ',[[1,'2倍の広さ'],[0,'元の広さ']],isWide()?1:0,()=>{});s.id='wide';[...s.children].forEach((b,i)=>b.onclick=()=>{setWide(!i);cur=0;C.touch();all();sheet();goTab(tabOf())});return el('div',{},el('h3',{textContent:'画面の広さ'}),s)}
let ren=null,del=null;
/** 値を入れ替える。n=何に戻すか、own=この版の値そのもの(違えば、受け取れる所だけ) */
function use(n,{st:f,face,own=true,keep:k}){const a=clone(st);snap();Z.log(SET.id,`「${n}」に戻す前`,a);if(face){if(sim())Object.assign(st.m,faceForm(F.clean(face),F));else st.s.face=F.clean(face)}else st=sdSleep(clean(own?f:{b:st.b,w:st.w,...adopt(f),s:st.s,m:st.m,ph:st.ph,c:st.c,sd:st.sd}));if(k)saved=clone(st);
 res={n,a,L:rows2(a,st),now:1};changed();bar();autosave();adj();openSave(true);res.now=0;toast(res.L.length?`「${n}」に戻しました（${res.L.length}か所）`:`「${n}」は今と同じ値です`)}
let res=null,auto=null,autoOf='';
function toast(t){const e=$('#done');e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,4500)}
const when=t=>t?new Date(t).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
const stampText=()=>`保存先: ${where}。自分で変えた値は自動で残り、次に開いた時に戻ります。`;
function stamp(){const e=$('#stamp');if(e)e.textContent=stampText()}
/** 自動の控えを読む。開いた時と、残した後 */
async function readLogs(){const id=SET.id;await Z.settled();const l=await Z.logs(id,!auto||autoOf!=id);if(id!=SET.id)return;auto=l.slice();autoOf=id;if(saving)savePane()}
/** ほかのモデルで保存した設定 */
const others=()=>docs.filter(d=>!mine(d)&&MODELS.some(m=>m.id==(d.model||'banko'))).sort((a,b)=>(b.at||0)-(a.at||0));
function savePane(){const box=$('#save'),old=document.activeElement?.id,keepv=$('#newname')?.value||'',kp=$('#paste')?.value||'',top=box.scrollTop;
 const name=el('input',{type:'text',id:'newname',placeholder:'例: 革を暗めに',maxLength:40,value:keepv}),ta=el('textarea',{id:'paste',placeholder:'コピーした文字列を貼る',value:kp}),out=el('textarea',{id:'out',readOnly:true,value:toText(st),ariaLabel:'今の設定の文字列'});
 box.replaceChildren(el('div',{className:'row'},el('h2',{textContent:`${SET.name}の保存と復元`,style:'flex:1;margin:0'}),el('button',{id:'closesave',textContent:'閉じる',onclick:()=>openSave(false)})),el('div',{className:'row'},name,el('button',{textContent:'名前を付けて保存',onclick(){const n=name.value.trim();if(!n){serr='名前を入れてください。';return savePane()}name.value='';put({id:'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),name:n,st})}})),
  el('p',{className:'note',id:'stamp',textContent:stampText()}),...(serr?[el('p',{className:'err',textContent:serr})]:[]),...(told?[el('p',{role:'status',textContent:told})]:[]),
  ...(res?[resBox()]:[]),el('h3',{textContent:'保存した設定'}),...(sets.length?[]:[el('p',{className:'note',textContent:`${SET.name}の保存はまだありません。`})]),...sets.map(s=>{const d=el('div',{className:'set'});
   if(ren==s.id){const i=el('input',{type:'text',id:'rename',value:s.name,maxLength:40});d.append(i,el('div',{className:'row'},el('button',{textContent:'決定',onclick(){const n=i.value.trim();ren=null;if(n)put({...s,name:n});else savePane()}}),el('button',{textContent:'やめる',onclick(){ren=null;savePane()}})))}
   else d.append(...(s.face?[mini(el,F.clean(s.face))]:[]),el('b',{textContent:s.name}),el('small',{textContent:`${s.face?'目と口だけ':STY[s.st?.g?.style]||''}　${s.at?new Date(s.at).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):''}${s.local&&db?'　この端末だけ':''}`}),
    del==s.id?el('div',{className:'row'},el('span',{textContent:'削除しますか？'}),el('button',{textContent:'削除する',onclick(){del=null;if(s.st)Z.log(SET.id,`「${s.name}」を削除する前の中身`,s.st,s.at);drop(s)}}),el('button',{textContent:'やめる',onclick(){del=null;savePane()}})):
    el('div',{className:'row'},el('button',{className:'go',textContent:s.face?'目と口を戻す':here(s)?'この設定に戻す':'質感だけ戻す',onclick:()=>use(s.name,{st:s.st,face:s.face,own:here(s),keep:!!s.st&&here(s)})}),...(here(s)?[el('button',{textContent:'今の値で上書き',onclick(){if(s.st)Z.log(SET.id,`「${s.name}」を上書きする前の中身`,s.st,s.at);put({...s,st,face:undefined})}}),el('button',{textContent:'名前の変更',onclick(){ren=s.id;savePane();$('#rename').focus()}}),el('button',{textContent:'削除',onclick(){del=s.id;savePane()}})]:[el('small',{textContent:`${sim()?'作り込んだ版':'数式版'}で保存した設定です。${s.face?'目と口を写します。':'質感、影、輪郭線だけを戻します。'}`})])));return d}),
  el('h3',{textContent:'自動の控え'}),el('p',{className:'note',textContent:'変え始める前、戻す前、上書きの前などの値を、自動で10個まで残します。'}),
  ...(auto&&autoOf==SET.id?auto.length?auto.map(x=>{const k=same(x.st,st)?0:rows2(st,clean(x.st)).length||1;return el('div',{className:'set log'},el('b',{textContent:when(x.at)}),el('small',{textContent:`${x.why}${x.of?`（${when(x.of)}の値）`:''}　${STY[x.st.g?.style]||''}　${k?`今と${k}か所ちがう`:'今と同じ'}${x.local&&db?'　この端末だけ':''}`}),...(k?[el('div',{className:'row'},el('button',{className:'go',textContent:'この時の値に戻す',onclick:()=>use(when(x.at),{st:x.st})}))]:[]))}):[el('p',{textContent:'まだありません。'})]:[el('p',{textContent:'読み込み中'})]),
  ...(others().length?[el('h3',{textContent:'ほかのモデルの保存'}),...others().map(s=>{const m=MODELS.find(m=>m.id==(s.model||'banko'));return el('div',{className:'set'},el('b',{textContent:s.name}),el('small',{textContent:`${m.name}${m.of?'':'（作り込んだ版）'}　${when(s.at)}`}),el('div',{className:'row'},el('button',{textContent:`${m.name}に替えて戻す`,disabled:busy,async onclick(){await useModel(m.id);if(SET.id==m.id)use(s.name,{st:s.st,face:s.face,keep:!!s.st})}})))})]:[]),
  el('h3',{textContent:'基本の設定'}),el('div',{className:'row'},...BASE.map(([n,f])=>el('button',{textContent:n,onclick:()=>use(n,{st:f()})}))),
  el('h3',{textContent:'Claude に渡す'}),el('p',{className:'note',textContent:'ここでの変更は Claude に自動では届きません。コピーしてチャットに貼ってください。'}),out,el('div',{className:'row'},el('button',{textContent:'設定をコピー',onclick(){copy(out)}})),
  el('h3',{textContent:'文字列から戻す'}),ta,el('div',{className:'row'},el('button',{textContent:'貼った設定を使う',onclick(){const fc=/BANKO\d/.test(ta.value)?null:F.decode(ta.value),x=fc||fromText(ta.value);if(!x){const o=MODELS.find(m=>m.id==modelOf(ta.value));serr=o&&family(o.id)!=family(SET.id)?`これは${o.name}の設定です。「全体」で${o.name}に切り替えてから貼ってください。`:'読めない文字列です。「設定をコピー」で出た全体を貼ってください。';return savePane()}serr='';ta.value='';use('貼った設定',fc?{face:fc}:{st:x})}})));
 box.scrollTop=top;if(old&&/^(newname|paste|rename)$/.test(old))$('#'+old)?.focus()}
/** 戻した結果: 何か所がどう変わったか */
function resBox(){const{n,a,L}=res,G=L.slice(0,40);return el('div',{id:'res',role:'status'},el('b',{textContent:L.length?`「${n}」に戻しました。${L.length}か所が変わりました。`:`「${n}」は今の値と同じでした。`}),...(L.length?[el('details',{},el('summary',{textContent:'変わった所を見る'}),...G.map(([w,t,x,y])=>el('p',{textContent:`${w} ${t}: ${x} → ${y}`})),...(L.length>40?[el('p',{textContent:`ほか${L.length-40}か所`})]:[])),el('div',{className:'row'},el('button',{textContent:'戻す前の値にする',onclick(){snap();st=clone(a);res=null;changed();adj();savePane();toast('戻す前の値にしました')}}),el('button',{textContent:'つまみを見る',onclick:()=>openSave(false)}))]:[]))}
function refresh(){adj();if(saving)savePane()}
let saving=false;
function openSave(v){if(v)openAux('');saving=v;$('#adj').hidden=v||diffOn||!!aux;$('#save').hidden=!v;const b=$('#saveb');b.setAttribute('aria-expanded',v);b.setAttribute('aria-pressed',v);if(v){$('#save').scrollTop=0;savePane();readLogs()}else res=null}
$('#saveb').onclick=()=>{openDiff(false);openSave(!saving)};
function copy(out){const t=toText(st),b=$('#copy'),done=()=>{b.textContent='コピーしました';clearTimeout(copy.t);copy.t=setTimeout(()=>b.textContent='設定をコピー',2200);if(saving)say('コピーしました')},no=()=>{if(!saving)openSave(true);const o=$('#out');o.value=t;o.focus();o.select();say('コピーできませんでした。上の文字列を長押しでコピーしてください')};try{navigator.clipboard.writeText(t).then(done,no)}catch{no()}}
$('#copy').onclick=()=>copy();
$('#undo').onclick=()=>{if(hist.length){st=hist.pop();changed();refresh()}$('#undo').disabled=!hist.length};
// ---- ビューの上のメニュー: 左右に出す物と、見比べ方 ----
function bar(){const B=$('#cbar'),sel=(id,label,v,opts,on)=>{const e=el('select',{id,ariaLabel:label},...opts.map(([k,t,off])=>el('option',{value:k,textContent:t,selected:k==v,disabled:!!off})));e.onchange=()=>{on(e.value);keepCp();bar();C.touch();draw()};return e},P=plan(),L=Object.keys(ITEMS).map(k=>[k,iname(k),gone(k)]),
  pick=(s,o)=>v=>{const A={a:P.a,b:P.b},was=A[s];A[s]=v;if(A[o]==v)A[o]=was;if(own2(A.a)&&own2(A.b))A[o]='model';cp.a=A.a;cp.b=A.b},rng=(id,label,a,b,stp,v,on)=>{const r=el('input',{type:'range',id,min:a,max:b,step:stp,value:v,ariaLabel:label});r.oninput=()=>{on(+r.value);C.touch();lay()};r.onchange=keepCp;return r};
 const[ss,sy,sk]=sdState(sdX()),sb=el('button',{id:'sdb',className:sk,textContent:'SDF '+ss,title:sy||'AO、やわらかい影、照り返し、透けをまとめて入り切りします',onclick(){sk=='no'||sk=='err'?toast(sy):sdTurn(!sdOn)}});sb.setAttribute('aria-pressed',sdOn);const sg=el('button',{id:'sdgo',textContent:'詳しく',ariaLabel:'SDF を詳しく',onclick:sdGo});B.replaceChildren(sel('ca','左に出す物',P.a,L,pick('a','b')),el('button',{id:'swap',textContent:'⇄',title:'左右を入れ替える',ariaLabel:'左右を入れ替える',onclick(){cp.a=P.b;cp.b=P.a;keepCp();bar();C.touch();draw()}}),sel('cb','右に出す物',P.b,L,pick('b','a')));const lb=el('button',{id:'lxb',className:lensOn?S3?.lensWait!==false?'wait':'on':'off',textContent:'写り '+(lensOn?S3?.lensWait!==false?'準備中':'入':'切'),title:'カメラのぼけと明るさを入り切りします',onclick:()=>lensTurn(!lensOn)});lb.setAttribute('aria-pressed',lensOn);$('#sdw').replaceChildren(...(sdOn||sk=='auto'?[sg]:[]),...(isCam(st.c)?[lb]:[]),sb);{const b=$('#wm'),on=isWorld(st.w)&&(isCam(st.c)||isBg(st.b))||isBg(st.b);if(!on)wm='both';b.hidden=!on;b.replaceChildren(...Object.entries(PARTS3).map(([k,n])=>{const e=el('button',{textContent:n,onclick(){wm=k;bar();draw()}});e.setAttribute('aria-pressed',k==wm);return e}))}$('#cwb').replaceChildren(sel('cway','見比べ方',cp.way,Object.entries(WAY),v=>cp.way=v));
 const X=$('#cx'),pv=P.a=='prev'||P.b=='prev',R=[];if(cp.way=='mix')R.push(el('label',{className:'cr',htmlFor:'cmix'},el('span',{textContent:iname(P.a)}),rng('cmix','左と右の濃さ',0,1,.01,cp.m,v=>cp.m=v),el('span',{textContent:iname(P.b)})));
 if(cp.way=='fade')R.push(el('label',{className:'cr',htmlFor:'csec'},el('span',{textContent:'速い'}),rng('csec','入れ替わる速さ',.5,6,.1,cp.sec,v=>cp.sec=v),el('span',{textContent:'遅い'})));
 if(pv)R.push(sel('cprev','前の値',cp.prev,Object.entries(PREV),v=>cp.prev=v),el('button',{id:'cmark',textContent:'覚える',title:'今の値を覚える',ariaLabel:'今の値を覚える',onclick(){marked=clone(st);keep(MK(),marked);cp.prev='mark';keepCp();bar();draw()}}),el('button',{id:'cdiff',ariaExpanded:diffOn,onclick:()=>openDiff(!diffOn)}));
 X.replaceChildren(...R);X.hidden=!R.length;$('#pins').setAttribute('aria-pressed',cp.pins);$('#la').textContent=iname(P.a);$('#lb').textContent=iname(P.b);count()}
$('#pins').onclick=()=>{cp.pins=!cp.pins;keepCp();$('#pins').setAttribute('aria-pressed',cp.pins);draw()};
// ---- 変わった項目 ----
let diffOn=false;const rowsOf=()=>rows2(prevSt(),st),rows2=(a,b)=>changes(a,b,{stys:STY_P,worn:s=>!!s.s.glasses.on&&!(sim()&&s.s.glasses.id=='now'&&value(s.m,'glasses','type')=='none'),glass:(k,p)=>{const X=globalThis.Glasses;return p?X?.PARAMS.find(q=>q.id==k)?.n||k:k=='now'?sim()?'数式の眼鏡':'今の眼鏡':X?.byId?.(k)?.n||k}});
let cntT=0;function count(){const b=$('#cdiff');if(!b)return;clearTimeout(cntT);cntT=setTimeout(()=>{let n='';try{n=rowsOf().length}catch(e){console.error(e)}const b=$('#cdiff');if(b)b.textContent=`変わった項目 ${n}`},b.textContent?180:0);if(!b.textContent)b.textContent='変わった項目'}
function openDiff(v){if(v==diffOn)return;if(v){openSave(false);openAux('')}diffOn=v;$('#diff').hidden=!v;$('#adj').hidden=v||saving||!!aux;$('#cdiff')?.setAttribute('aria-expanded',v);if(v){$('#diff').scrollTop=0;diffPane()}}
function diffPane(){const box=$('#diff'),L=rowsOf(),G=new Map();for(const r of L)(G.get(r[0])||G.set(r[0],[]).get(r[0])).push(r);const sw=v=>/^#[0-9a-f]{6}$/i.test(v)?[el('i',{className:'swt',style:`background:${v}`})]:[];
 box.replaceChildren(el('div',{className:'row'},el('h2',{textContent:`変わった項目 ${L.length}`,style:'flex:1;margin:0'}),el('button',{id:'closediff',textContent:'閉じる',onclick:()=>openDiff(false)})),el('p',{className:'note',textContent:`前=${PREV[cp.prev]}。押すと、その部位を開きます。`}),
  ...(L.length?[...G].flatMap(([g,R])=>[el('h4',{textContent:g}),...R.map(([,n,x,y,no,tab])=>el('button',{className:'dr',onclick(){if(no){ui.ptab=tab;select(+no,{zoom:true})}else{ui.gtab=tab;select(0)}}},el('b',{textContent:n}),el('span',{},...sw(x),x,' → ',...sw(y),el('strong',{textContent:y}))))]):[el('p',{textContent:'前の値と同じです。'})]));count()}
// ---- 「言葉で調整」と「最終容量」の欄。右の欄の上の2つのボタンで開く ----
let aux='';
function openAux(k){if(k==aux)return;if(k){openSave(false);openDiff(false)}aux=k;$('#adj').hidden=!!k||saving||diffOn;for(const[q,b]of[['talk','#talkb'],['size','#sizeb']]){$('#'+q).hidden=k!=q;$(b).setAttribute('aria-expanded',k==q);$(b).setAttribute('aria-pressed',k==q)}if(k){$('#'+k).scrollTop=0;auxPane()}}
$('#talkb').hidden=!globalThis.claude?.use;$('#talkb').onclick=()=>openAux(aux=='talk'?'':'talk');$('#sizeb').onclick=()=>openAux(aux=='size'?'':'size');
const K=createKnobs(STY_P,{lock:lockNow,color:(r,m)=>{const M=S3?.meshes.find(M=>M.rid==r&&M.name==m)||S3?.mats[m];return M?'#'+M.base.getHexString():''},guess:id=>photo.get(id)?.guess});
/** 書き出せない時の理由 */
const ergoWhy=()=>busy||!S3?'モデルを読み込んでいます。終わってから押してください。':prep.lite?'「軽い塗り」の間は書き出せません。「全体」の「表示の重さ」で、いつもの塗りに戻してください。':!globalThis.__warmSync&&!S3.warm.stat.ready?'塗りを準備しています。終わってから押してください。':'';
let outing=false;
/** 今の見た目を1つのファイルに。背景、SDF、写りは外して描くので、終わったら必ず画面を戻す */
async function ergoMake(step){const S=S3,my=gen,{exportFigure,cameraOf,spansOf}=await import('./figout.js'),MV=S.live?await import('../scripts/formkit/moves.js'):null;if(my!=gen)throw Error('モデルが替わった');const lx=lensOn&&isCam(st.c),v={...view(st)};if(sdOn)v.sd=effect(st.sd,sdDrop);else delete v.sd;outing=true;cancelAnimationFrame(raf);raf=0;S.setLens(null);const md=S.mode;S.only('both');/* 「背景だけ」の時も体を出す */S.aim(C.V,...area(),null);try{const{bytes,info}=await exportFigure(S,v,{name:SET.id,tool:'モデル調整ツール',...(MV?spansOf(MV,S.live.m):{}),camera:cameraOf(st.c,C.V),step});return{name:SET.id+'.fig',bytes,info,skipped:[...info.skipped.map(s=>s.startsWith('SDF')?'SDF':s),...(lx?['ぼけと明るさ']:[])]}}finally{outing=false;S.only(md);if(my==gen&&S3==S){cur=0;S.play(act);S.step(0);show(st);swayT=performance.now()+4000;draw();Size.soon()}}}
function auxPane(){if(!aux)return;const b=$('#'+aux),f=document.activeElement?.id,top=b.scrollTop,at=document.activeElement?.selectionStart;
 if(aux=='talk'){if(!globalThis.Glasses)need().then(()=>{},()=>{});if(SET.form&&!formReady())needForm().then(()=>{},()=>{});b.replaceChildren(...talkPane({el,K,P:STY_P,st:()=>st,sel:()=>ui.sel,same,diff:rows2,pics:portrait,redo:()=>{if(aux=='talk')auxPane()},close:()=>openAux(''),open(no,tab){if(no){ui.ptab=tab||ui.ptab;select(+no,{zoom:true})}else{if(tab)ui.gtab=tab;select(0)}},
   put(n,was,back){snap();st=clone(n);changed();refresh();if(back)toast('言葉で変える前の値に戻しました')}}))}
 else b.replaceChildren(...sizePane({el,size:Size,close:()=>openAux(''),extra:ergoBox({el,why:ergoWhy,make:ergoMake,redo:()=>{if(aux=='size')auxPane()}})}));b.scrollTop=top;if(f=='say'){const e=$('#say');e.focus();if(at>=0)e.setSelectionRange?.(at,at)}}
/** 今の見た目の画像: 今の見え方と、全身。読み込んだ背景の写真と、読み込んだ3Dのファイルは外して描く */
async function portrait(){if(!S3||!cam)return null;const[w,h]=area(),s=clone(st),V=C.V,keep={at:V.at.slice(),yaw:V.yaw,pitch:V.pitch,span:V.span},H=SET.live?.r?.height||SET.height,ph=s.b?.k=='img'||srcsOf(s.w).length>0,out=[];if(s.b?.k=='img')delete s.b;if(srcsOf(s.w).length){s.w=wClean({...s.w,...(s.w.k=='file'?{k:'',src:''}:{}),p:s.w.p.filter(p=>p.t!='file')});if(!isWorld(s.w))delete s.w}
 const take=()=>{S3.render();const c=S3.R.domElement,k=Math.min(1,760/Math.max(c.width,c.height)),o=el('canvas',{width:Math.max(1,Math.round(c.width*k)),height:Math.max(1,Math.round(c.height*k))}),g=o.getContext('2d');g.fillStyle='#c4c9cc';g.fillRect(0,0,o.width,o.height);g.drawImage(c,0,0,o.width,o.height);return new Promise(r=>o.toBlob(r,'image/jpeg',.86))};
 try{if(ph)S3.apply(see(s));S3.glow('',null,0);S3.markLock(null);const go=()=>{C.camera(cam);S3.aim(C.V,w,h,lens())};go();out.push(take());if(keep.span<H*.95||ph){const sh=!ph&&!lens()&&S3.shot,v=sh&&shotView(sh,st.b.turn,w/h);Object.assign(V,v?{at:v.at,yaw:st.b.turn,pitch:0,span:v.span}:{at:[0,H*.5,0],yaw:20,pitch:2,span:Math.max(H*1.1,H*.62*h/w)});go();out.push(take())}}
 finally{Object.assign(V,keep);if(ph)S3.apply(see(st));draw()}return(await Promise.all(out)).filter(Boolean)}
// ---- 表示の準備(開くまでの段階と時間、軽い表示) ----
const prep=createPrep({el,seg,load,keep,box:$('#prep'),draw:()=>draw(),relight(){if(prep.lite)sdOn=lensOn=sdCam.on=false;show(st);draw();bar()},ready(){Size.soon();if(aux=='size')auxPane()},redo:()=>{if(!ui.sel)adj()}});
// ---- 最終容量 ----
const Size=createSize({S3:()=>outing?null:S3,st:()=>st,base:()=>fresh(st.g.style),vals:formVals,key:s=>JSON.stringify([SET.id,s.m,s.ph,s.s,s.l.g.inn]),note(t){$('#sizeb').textContent=t;if(aux=='size')auxPane()}});
// ---- 3D ----
const VIEWS=()=>{const H=SET.height,y=SET.eye[1];return[['斜め',35,4,H*.498,H*1.085],['顔',18,2,y+.014,.40],['上半身',0,0,H*.72,H*.56],['足元',0,0,H*.12,H*.30]]};
let cam,dirty=true,raf=0,glowT=0,Q=1,slow=0,fast=0,lastF=0,moving=false,idle=0;
const pop=(b,p,o)=>$(b).onclick=()=>{const v=$(p).classList.toggle('open');$(b).setAttribute('aria-expanded',v);if(v)for(const[q,r]of o){$(r).classList.remove('open');$(q).setAttribute('aria-expanded',false)}};
pop('#vbtn','#views',[['#abtn','#acts']]);pop('#abtn','#acts',[['#vbtn','#views']]);
// ---- 動き ----
let act=null,hold=false,lastT0=0;
function acts(){if(!S3?.clips.length){$('#abtn').hidden=true;return}$('#abtn').hidden=false;$('#abtn').textContent=act?`動き: ${SET.clips[act]||act}`:'動き';const b=(t,on,f)=>{const e=el('button',{textContent:t,onclick:f});e.setAttribute('aria-pressed',on);return e};
 $('#acts').replaceChildren(b('静止',!act,()=>{act=null;hold=false;S3.play(null);swayT=performance.now()+4000;spots();acts();draw()}),...S3.clips.map(n=>b(SET.clips[n]||n,act==n,()=>{act=n;hold=false;lastT0=0;S3.play(n);acts();draw()})),...(act?[b(hold?'続きを再生':'一時停止',hold,()=>{hold=!hold;lastT0=0;acts();draw()})]:[]))}
const views=()=>$('#views').replaceChildren(...(isBg(st.b)&&!isCam(st.c)?[el('button',{id:'vhome',textContent:'構図',onclick:()=>home()})]:[]),...VIEWS().map(v=>el('button',{textContent:v[0],onclick(){fly([0,v[3],0],v[1],v[2],v[4])}})),...(SET.compare?[el('button',{id:'cmp',textContent:'前の版と比べる',onclick(){compare(!cmp)}})]:[]));
function compare(v){cmp=v;$('#cmp')?.setAttribute('aria-pressed',v);show(v?old():st);draw()}
const halo=matchMedia('(prefers-reduced-motion:reduce)').matches;
function draw(){dirty=true;if(!raf)raf=requestAnimationFrame(tick);const s=cmp?'cel':st.g.style,c=$('#stage').classList;for(const k of['cel','toon','real'])c.toggle(k,k==STYLES[s].bg)}
function area(){const e=$('#stage');return[e.clientWidth||1,e.clientHeight||1]}
let cur=0;function fit(full){const[w,h]=area(),f=fine([w,h],full?1:Q),d=f.d;if(Math.abs(d-cur)<.01&&fit.w==w&&fit.h==h)return;cur=d;fit.w=w;fit.h=h;S3.size(w,h,d,f)}
let seenKey='';
/** 別の舞台(前の値、もう一方の版) */
const T2=createTwin({view:s=>see(s,true),vals:s=>formVals(s),note(t){const e=$('#msg2');e.textContent=t;e.hidden=!t},lite:()=>prep.lite,done(){dirty=true;draw()},canvas(){const c=el('canvas',{id:'cv3'});$('#cv3').replaceWith(c);seenKey='';return c}});
/** 前の値 */
let touch=null,saved=null,marked=null;const MK=()=>keyOf(SET.id)+'-mark';
function prevSt(){const k=cp.prev;if(k=='touch')return touch||st;if(k=='mark')return marked??=(load(MK())?clean(load(MK())):null)||fresh(st.g.style);if(k=='saved'){if(saved)return saved;const s=sets.find(s=>s.st&&here(s));if(s)return clean(s.st)}return fresh('real')}
/** 左右の絵を、上と下の枠に割り当てる */
function layers(P,vis){const paper=$('#paper'),c3=$('#cv3'),t=P.flat?'sheet':P[P.top],u=P.flat?'':P[P.top=='a'?'b':'a'];$('#pic').hidden=t!='sheet';$('#cv2').hidden=t=='sheet'||own2(t);paper.classList.toggle('gl',t!='sheet');
 if(own2(t)){if(c3.parentNode!=paper)paper.append(c3)}else if(c3.parentNode==paper)paper.before(c3);c3.hidden=!own2(t)&&!own2(u);$('#cv').style.visibility=own2(u)||u=='sheet'||!u?'hidden':'';
 const k=vis.find(own2);if(k&&S3){const id=k=='prev'?SET.id:otherOf(SET.id);if(k=='prev'){const s=prevSt();T2.want(id,'p'+JSON.stringify(s),()=>sdSleep(s))}else T2.want(id,'o'+JSON.stringify([st.g,st.h,st.l,st.o,st.ho,st.b,st.w]),()=>{const o=family(id)=='banko'&&!sim2(id)?'banko-tune-1':`tune-${id}-1`;return{...clean(load(o)?.st||{}),...adopt(clone(st))}})}}
const sim2=id=>id.endsWith('_f');
/** 見えている物を描く */
function paint(P,vis){const[w,h]=area(),d=cur,tk=P[P.top],one=(S,k)=>k=='wire'||k=='form'?S.wire(k,{sel:SET.live||!ui.sel?ui.sel:+RID[ui.sel],w,h,dpr:d}):k=='nosd'||k=='sdform'||k=='sdfull'?S.sdView(k):S.render();C.camera(cam);S3.aim(C.V,w,h,lens(),quick);S3.only(wm);S3.setLens(lensNow());
 if(vis.includes(tk)&&!own2(tk)){one(S3,tk);const c=$('#cv2'),s=S3.R.domElement;if(c.width!=s.width||c.height!=s.height){c.width=s.width;c.height=s.height}const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.drawImage(s,0,0)}
 const bk=P[P.top=='a'?'b':'a'];if(vis.includes(bk)&&bk!='sheet'&&!own2(bk))one(S3,bk);
 if(vis.some(own2)&&T2.ready){const f=fine([w,h],cur/fine([w,h]).d,.5);T2.S.size(w,h,f.d,f);C.camera(T2.S.cam);T2.S.aim(C.V,w,h,lens(),quick);T2.S.only(wm);T2.S.render()}}
function tick(t){raf=0;if(outing)return;let go=C.tick(t);if(camStep())camNote();if(!go)camFly=false;const P=plan(),L=C.layout(),vis=shownNow(P),vk=vis.join()+P.top,on=S3&&vis.length;if(vk!=seenKey){seenKey=vk;dirty=true}layers(P,vis);$('#fitb').hidden=P.flat||!P.sheet||!act&&C.off()<=2.5;if(!on){dirty=true;$('#marks').hidden=!cp.pins;if(cp.pins)M.place();tagPos();if(go)draw();return}
 if(glowT){const k=(t-glowT)/1500,p=byN[ui.sel];if(k<1&&p){S3.glow(p.mat,p.sub,halo?.6*(1-k):(.35+.65*Math.abs(Math.cos(k*9.42)))*(1-k*k),+RID[p.n]);go=true}else{S3.glow('',null,0);glowT=0;dirty=true}}
 if(act?!hold:(S3.phys||S3.live)&&t<swayT){const dt=lastT0?Math.min(.1,(t-lastT0)/1000):0;S3.step(dt);if(T2.ready){T2.play(act);T2.S.step(dt)}lastT0=t;go=true}else lastT0=0;if(go||dirty){S3.markLock(act?null:lockMark());const m=go||moving;quick=m||camMove;fit(!m);paint(P,vis);if(m){const dt=t-lastF;if(lastF&&dt<1500){slow=slow*.8+dt*.2;if(slow>42&&Q>LOWQ){Q*=slow>80?.66:.82;slow=24;fast=0}else if(slow<15&&Q<1){if(++fast>24){Q=Math.min(1,Q*1.15);fast=0}}else fast=0}lastF=t;clearTimeout(idle);idle=setTimeout(()=>{lastF=0;draw()},160)}else{lastF=0;if(cp.pins)M.look()}dirty=false}
 $('#marks').hidden=!cp.pins;if(cp.pins)M.place();tagPos();grab3?.frame(grabOn()&&(isCam(st.c)||isBg(st.b))?wSel:-1);
 if(go&&!raf)raf=requestAnimationFrame(tick)}
const fly=(at,yaw,pitch,h,just)=>{const[t,m]=near(yaw);if(t){ui.tab=t.id;mir=m;sheet()}C.fly(at,yaw,pitch,h,just)};
const SIZE={flower:.3,core:.22,leaf:.3,stone:.14,button:.14,metal:.14,bow:.24,glasses:.26,lens:.26,face:.34,shoe:.30,sole:.30,sock:.46,shirt:.34,hair:.60,hairin:.60,skirt:.55,skin:.45,blazer:.58};
/** 部位を真ん中に。三面図に印があれば、その絵の向きと場所に合わせる */
function focus(p){if(isCam(st.c))return draw(); // 写真のカメラは、部位を選んでも動かさない
 const h=p.zoom||SIZE[p.mat]||.5,has=t=>t.pins.some(q=>q[0]==p.n),L=TABS.filter(t=>has(t)&&AL(t.img)),t=L.find(t=>t.id==ui.tab)||L.sort((a,b)=>a.box[3]*AL(a.img).h-b.box[3]*AL(b.img).h)[0];
 if(t){ui.tab=t.id;mir=false;sheet();const A=AL(t.img),[,x,y]=pinsOf(t).find(q=>q[0]==p.n),at=onSheet(A,t.ar*t.box[3]/t.box[2],x,y);return C.fly(at,A.yaw,0,h)}
 if(!AL(tabOf().img)&&has(tabOf()))return;const yaw=Math.atan2(p.dir[0],p.dir[2])*180/Math.PI,[b,m]=near(yaw);if(b){ui.tab=b.id;mir=m;sheet()}C.fly(p.at,b?AL(b.img).yaw:yaw,0,h)}
function pulse(p){if(view3())glowT=performance.now();else late=p;draw()}
function tagPos(){hzPos();const p=byN[ui.sel],g=$('#tag');if(!p||act||cp.pins&&!lockMark()||!view3()){g.hidden=true;return}const[w,h]=area(),y=C.V.yaw*Math.PI/180,see=q=>Math.sin(y)*q[0]+Math.cos(y)*q[2],lk=lockMark();let a=lk?lk.at:p.at,f=lk?1:see(p.dir);if(!lk&&f<.05&&Math.abs(p.at[0])>.02&&see([-p.dir[0],0,p.dir[2]])>.05){a=[-p.at[0],p.at[1],p.at[2]];f=1}
 const[x,z]=C.project(a);g.hidden=f<.05||z<0||x<0||x>w||z>h;g.classList.toggle('lk',!!lk);if(!g.hidden){g.textContent=lk?lk.text:p.n;g.style.transform=`translate(${Math.min(x+14,w-(lk?74:34))}px,${Math.max(2,z-34)}px)`}}
const at=p=>p.ref||p.at;
function hit(x,y){const[w,h]=area();let r=S3.pick(x,y,w,h);if(r?.mat=='lens'&&byN[ui.sel]?.mat=='lens')r=S3.pick(x,y,w,h,'lens')||r;if(!r)return 0;let b=0,bd=9;const c=r.rid?PARTS.filter(p=>RID[p.n]==r.rid):PARTS.filter(p=>p.mat==r.mat);for(const p of c){let d=Math.min(Math.hypot(at(p)[0]-r.at[0],at(p)[1]-r.at[1],at(p)[2]-r.at[2]),Math.hypot(-at(p)[0]-r.at[0],at(p)[1]-r.at[1],at(p)[2]-r.at[2])+.002);if(c.length>1&&p.n!=+RID[p.n])d+=.012;if(d<bd){bd=d;b=p.n}}return b}
let gen=0,busy=false,ro=null;
async function boot(){const msg=$('#msg'),cv=$('#cv'),my=++gen;msg.hidden=false;msg.textContent='3Dを読み込み中';prep.begin();
 try{if(!document.createElement('canvas').getContext('webgl2'))throw 0}catch{msg.textContent='この表示では3D（WebGL 2）が使えません。シートと値の調整、保存はこのまま使えます。';return}
 try{const[mod,buf]=await Promise.all([import('./stage.js'),SET.source?null:(async()=>{const r=await fetch(SET.glb);if(!r.ok)throw Error('モデルを取得できません（'+r.status+'）');if(!r.body?.getReader)return r.arrayBuffer();const rd=r.body.getReader(),b=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;b.push(value);n+=value.length;if(my==gen)msg.textContent=`3Dを読み込み中 ${(n/1048576).toFixed(1)} MB`}return new Blob(b).arrayBuffer()})()]);
  if(my!=gen)return;prep.step('build');msg.textContent='3Dを組み立て中';await new Promise(r=>setTimeout(r,30));const phone=Math.min(screen.width,screen.height)<600;if(SET.live){fkey=formKey(st);SET.live.m=formVals(st)}const s3=await mod.createStage({canvas:cv,glb:buf,shadow:phone?1536:2048,set:SET,source:SET.source,lite:prep.lite});if(my!=gen)return s3.lose();S3=s3;prep.attach(s3);forgetTimes();S3.onSd(()=>{draw();sdRedo();if(lensOn)camRedo()});S3.onSlow(sdSlow);grab3?.free();grab3=G3(S3);S3.onWorld(()=>{draw();const b=S3?.world?.stat.bake??1;if(b!=wBake){if(b==1||!wBake)wRedo();wBake=b}});S3.onWorldSlow(ms=>{if(wSlow)return;wSlow=true;show(st);draw();wRedo();toast(`背景を描くのに${(ms/1000).toFixed(1)}秒かかるので、自動で「軽い」にしました`)});cam=S3.cam;if(buf)await Size.seed(S3,buf);if(my!=gen)return;
  if(S3.live)S3.play(null);show(st);spots();rowsNow();fit(true);
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();if(my!=gen)return;msg.hidden=false;msg.textContent='3Dの表示が止まりました。ページを開き直してください。調整は残っています。'});
  ro?.disconnect();ro=new ResizeObserver(draw);ro.observe($('#stage'));msg.hidden=true;prep.step('warm');acts();draw();adj()}
 catch(e){if(my!=gen)return;prep.fail();msg.textContent='3Dを表示できませんでした。通信を確かめて開き直してください。（'+(e?.message||e)+'）';console.error(e)}}
/** モデルを替える。前のモデルの値は残し、3Dは捨ててから、選んだ物だけを読み込む */
async function useModel(id,auto0){if(busy||id==SET.id)return;busy=true;autosave();all();const back=SET.id,msg=$('#msg');msg.hidden=false;msg.textContent='モデルを替えています';
 try{await start0(id)}catch{busy=false;try{await start0(back)}catch{}msg.textContent='モデルの設定を読み込めませんでした。通信を確かめて、もう一度押してください。';all();return}
 if(!auto0)Z.opened(SET.id);res=null;auto=null;gen++;cancelAnimationFrame(raf);raf=0;C.stop();glowT=0;late=null;act=null;hold=false;cmp=false;wm='both';wSel=-1;wStand=wSlow=false;dirty=true;sdOn=false;sdMsg='';sdDrop.clear();lensOn=sdCam.on=false;lensMsg='';camKey='';T2.free();touch=saved=marked=null;openDiff(false);openAux('');stopTalk();Size.reset();ergoReset();S3?.lose();S3=null;cam=null;shotKey='';
 const a=$('#cv'),c=a.cloneNode(false);a.replaceWith(c);hist=[];$('#undo').disabled=true;gkey='';fkey='';cur=0;kit=null;kitP=null;kitErr=false;at0={};ids={};ownOpen=false;recall();ui.sel=0;name_();stabs();views();acts();list();mark();sheet();adj();badge();gather();high(ui.h);C.line=ui.line;M.build();bar();goTab(tabOf());camGive();busy=false;all();if(saving){savePane();readLogs()}await boot()}
const name_=()=>{$('#cv').setAttribute('aria-label',`3Dの${SET.name}。押すと部位が選ばれる`)};
document.fonts?.ready.then(()=>S3&&draw());
window.claude?.hot?.snapshot?.(()=>({st,ui,model:SET.id}));
const start=d=>{name_();stabs();views();list();if(d?.st&&d.model==SET.id){st=sdSleep(clean(d.st));ui={...ui,...d.ui}}mark();sheet();adj();badge();high(ui.h);C.line=ui.line;M.build();bar();goTab(tabOf());camGive();boot()};
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
window.__tune={view,owned,useModel,get SET(){return SET},get PARTS(){return PARTS},get TABS(){return TABS},get RID(){return RID},get REG(){return REG},get st(){return st},get ui(){return ui},get S3(){return S3},select,hit,toText,fromText,get sets(){return sets},area,draw,C,split:v=>setLine(v),goTab,setLine,tapSheet,tapModel,focus,cp,bar,M,T2,plan,prevSt,rowsOf,get cam(){return cam},Z,use,get res(){return res},get base0(){return base0},K,Size,openAux,portrait,get aux(){return aux},get sdOn(){return sdOn},get sdDrop(){return sdDrop},get lensOn(){return lensOn},get wm(){return wm},set wm(v){wm=v;bar();draw()},get wSel(){return wSel},get WK(){return WK},wk,lensTurn,photoFig,lensNow,ergoMake,ergoWhy,sdTurn,sdSlow,lens,camPut,camTurn,get camKey(){return camKey}};
