// つまみの台帳: 今のモデルと値で「動かしてよいつまみ」を、名前、範囲、今の値と、読み書きのしかたにして返す。画面には触らない。
// 言葉での調整(talk.js)が使う。ここに無い物は、言葉で頼まれても動かない。番号や名前はどのモデルの分も SET から読む。
// 項目 = {id, n:名前, t:'n'数|'c'選ぶ|'b'あり なし|'col'色, a,b,s:範囲と刻み, v:{値:名前}, e:両端の名前, auto:'' を選べる, get(), set(v)}
import {SET,PARTS,byN,RID,REG,OFMAT,PARTS0} from './model.js';
import {KINDS,GEM_HAIR_OFF,isHairKind} from './real.js';
import {HAIR_P,hairRows,hairWake,hairClean,isHair} from './hair.js';
import {LINE_P,LINE_IN,LINE_STD,LINE_PRE} from './line.js';
import {SH_P,SH_CAST,SH_TWO,SH_PEN,SH_RED,WAYS} from './shade.js';
import {STYLES} from './styles.js';
import {STY,clone,base,lookOf,shadeAt,lineAt,hwLook,hwShade,hwLine,ownLook,ownShade,ownLine,owned,PH_P,PHG} from './state.js';
import {BG0,BG_P,SCENES,isBg,pickBg,autoBg} from './bg.js';
import {ready as formReady,items,value,put,home,use as ownUse,setLock} from './form.js';
import {F,FACE0,EYE_P,MOUTH_P,COL,BLUSH,get as fget,put as fput,bases,baseOf,sameEye,sameMouth,copyEye,copyMouth} from './shape.js';
/** 出さない項目。胸の大きさは、形の設定の hide に加えて、ここでも必ず断る */
export const barred=id=>/bust/i.test(id)||!!SET.form?.hide?.some(h=>id=='m.'+h);
/** 名前だけでは向きが分からない項目の、両端 */
const ENDS={'m.eye.ba':['外側が下がる、優しい','外側が上がる、きつい'],'f.e.ba':['外側が下がる、優しい','外側が上がる、きつい'],'m.hair.traceLength':['前髪のほかの全部の束が短い','長い']};
const YN={1:'あり',0:'なし'},PBR_OFF=['rough','gloss','sheen'];
const row=(id,[k,n,a,b,s,e],get,set,x)=>({id,n,t:'n',a,b,s,...(Array.isArray(e)?{e}:{}),get,set,...x}),pick=(id,n,v,get,set)=>({id,n,t:'c',v,get,set}),col=(id,n,get,set,auto)=>({id,n,t:'col',get,set,auto});
const hairs=()=>PARTS.filter(p=>isHair(p.mat)),eqo=(a,b)=>Object.keys(b).every(k=>a[k]==b[k]);
/** つまみの係。P = 塗りごとの項目の表(app.js の STY_P)。hook = {color(番号,素材):元の色, lock():選んでいる束, guess(id):背景の画像の見積もり} */
export function createKnobs(P,hook={}){
 const sty=(pre,e,w,set)=>[...P[e].map(r=>row(pre+r[0],r,()=>w()[r[0]],v=>set(r[0],v))),...(STYLES[e].C||[]).map(([k,n])=>col(pre+k,n,()=>w()[k],v=>set(k,v),1)),...(e=='toon'?[pick(pre+'color','白黒かカラーか',{0:'白黒',1:'カラー'},()=>w().color,v=>set('color',+v))]:[]),...(e=='cel'&&SET.weave?[pick(pre+'weave','布目',YN,()=>w().weave,v=>set('weave',+v))]:[])];
 const shade=(pre,sy,q,m,set)=>{if(m=='lens')return[];const r=x=>row(pre+x[0],x,()=>q()[x[0]],v=>set(x[0],v)),all=!m,w=q();return[...(sy=='toon'?[pick(pre+'way','影の付け方',Object.fromEntries(WAYS),()=>q().way,v=>set('way',+v)),...(w.way!=1?SH_PEN.filter(x=>x[0]!='ang'||w.way!=3).map(r):[])]:[]),...SH_P[sy].map(r),...(STYLES[sy].bg=='real'&&(all||m=='skin'||m=='face')?[r(SH_RED)]:[]),col(pre+'col','影の色',()=>q().col,v=>set('col',v),1),...(sy=='cel'?[pick(pre+'two','影の段数',{0:'1影だけ',1:'2影まで'},()=>w.two,v=>set('two',+v)),...(w.two?[...SH_TWO.map(r),col(pre+'col2','2影の色',()=>q().col2,v=>set('col2',v),1)]:[])]:[]),...SH_CAST.map(r)]};
 const line=(pre,q,m,set)=>{if(m=='lens')return[];const w=q(),all=!m,inn=all?SET.inner.length:SET.inner.includes(m),hair=m=='hair'||m=='skin',r=(t,x)=>row(pre+x[0],[x[0],t+x[1],...x.slice(2)],()=>q()[x[0]],v=>set(x[0],v));return[pick(pre+'out','外側の線',YN,()=>w.out,v=>set('out',+v)),...(w.out?LINE_P.map(x=>r('外側の線の',x)):[]),...(inn?[pick(pre+'inn','内側の線(縫い目など)',YN,()=>w.inn,v=>set('inn',+v)),...(w.inn?LINE_IN.filter(x=>all||x[0]!=(hair?'ia':'ih')).map(x=>r('内側の線の',x)):[])]:[]),pick(pre+'fix','線の色の決め方',{0:'部位の色に合わせる',1:'固定の色'},()=>w.fix,v=>set('fix',+v)),...(w.fix?[col(pre+'col','線の色',()=>q().col,v=>set('col',v))]:[])]};
 const S={
  /** 全体の塗り */
  g:s=>[pick('g.style','全体の塗り',STY,()=>s.g.style,v=>s.g.style=v),...sty('g.',s.g.style,()=>s.g[s.g.style],(k,v)=>s.g[s.g.style][k]=v)],
  h:s=>{const e=s.g.style;return[...(isBg(s.b)?[]:[row('h.az',['','光の左右',-170,170,1],()=>s.g.az,v=>s.g.az=v),row('h.el',['','光の高さ',-10,85,1],()=>s.g.el,v=>s.g.el=v)]),...shade('h.',e,()=>s.h[e],'',(k,v)=>s.h[e][k]=v)]},
  l:s=>{const pre={std:['今の塗りの標準の線',LINE_STD[s.g.style]],...LINE_PRE};return[pick('l.set','輪郭線の組み合わせ',Object.fromEntries(Object.entries(pre).map(([k,[n]])=>[k,n])),()=>Object.keys(pre).find(k=>eqo(s.l.g,pre[k][1]))||'',v=>s.l.g={...pre[v][1]}),...line('l.',()=>s.l.g,'',(k,v)=>s.l.g[k]=v)]},
  /** 髪全体: 塗り、毛の質感、影、線 */
  hw(s){if(!hairs().length)return[];const e=hwLook(s).style,M=()=>s.hw.mat??=clone(hwLook(s)),L=()=>hwLook(s)[e],D=()=>PARTS0.hair||{},hq=k=>s.hq[k]??D()[k],setq=o=>{for(const k in o){if(Math.abs(o[k]-D()[k])<1e-6)delete s.hq[k];else s.hq[k]=o[k]}s.hq=hairClean(s.hq)};
   return[{...pick('hw.style','髪だけの塗り',{'':'全体と同じ',...STY},()=>s.hw.mat?.style||'',v=>{v?M().style=v:delete s.hw.mat})},...(e=='real'?[row('hw.mix',['','髪の実写の強さ',0,1,.01],()=>hwLook(s).mix,v=>M().mix=v)]:STYLES[e].own?[]:sty('hw.',e,L,(k,v)=>M()[e][k]=v)),...(SET.form?.values?[]:[col('hw.hue','髪の色',()=>hwLook(s).color,v=>M().color=v,1)]),
    ...hairRows(e).flatMap(([,R])=>R).map(r=>row('hq.'+r[0],[...r.slice(0,5),r[8]],()=>hq(r[0]),v=>setq({[r[0]]:v,...hairWake(e,r[0],Object.fromEntries(HAIR_P.map(([k])=>[k,hq(k)])))})))]},
  hws:s=>{if(!hairs().length)return[];const e=hwLook(s).style;return shade('hws.',e,()=>hwShade(s)[e],'hair',(k,v)=>{(s.hw.shade??=clone(hwShade(s)))[e][k]=v})},
  hwl:s=>hairs().length?line('hwl.',()=>hwLine(s),'hair',(k,v)=>{(s.hw.line??=clone(hwLine(s)))[k]=v}):[],
  /** 部位1つ。r=代表の番号 */
  part(s,r){const p='#'+r+'.',m=REG[r].mat,w=lookOf(s,r),q=w.q,e=w.style,X=STYLES[e],own=()=>ownLook(s,r),K=KINDS[q.kind]||KINDS.twill,S1=(k,v)=>own()[e][k]=v,Q=(k,v)=>own().q[k]=v,qr=x=>row(p+x[0],[...x.slice(0,5),x[8]],()=>lookOf(s,r).q[x[0]]??0,v=>Q(x[0],v)),hr=isHair(m)&&isHairKind(q.kind),L=[];
   L.push(pick(p+'style','塗り',{'':isHair(m)?'髪全体と同じ':'全体と同じ',...STY},()=>s.o[r]?.style||'',v=>{v?own().style=v:delete s.o[r]}));
   if(hr)L.push(...(e=='real'?[pick(p+'kind','毛の描き方',{hair:'標準',g_hair:'Gemini',m_hair:'測って作成'},()=>q.kind,v=>Q('kind',v))]:[]),...(e=='real'?[row(p+'mix',['','実写の強さ',0,1,.01],()=>q.mix,v=>Q('mix',v))]:X.own?[]:sty(p+'s.',e,()=>lookOf(s,r)[e],S1)),...hairRows(e).flatMap(([,R])=>R).filter(x=>!(e=='real'&&q.kind!='hair'&&isHairKind(q.kind)&&GEM_HAIR_OFF.includes(x[0]))).map(x=>row(p+x[0],[...x.slice(0,5),x[8]],()=>lookOf(s,r).q[x[0]],v=>{const o=own();Object.assign(o.q,{[x[0]]:v,...hairWake(e,x[0],o.q)})})));
   else{if(!X.tex)L.push(...sty(p+'s.',e,()=>lookOf(s,r)[e],S1));else{const lens=q.kind=='glass';
     L.push(pick(p+'kind','質感の種類',Object.fromEntries(Object.entries(KINDS).filter(([,v])=>v.gem!='iris'||m=='iris').map(([k,v])=>[k,v.name])),()=>q.kind,v=>{const o=own();o.q={...base(m,v),mix:o.q.mix,color:o.q.color}}));
     if(X.own){const at=()=>{const w=lookOf(s,r);return X.at(w[e],w.q)};L.push(...X.own.filter(([k])=>lens?k=='rough':k!='sheen'||K.id<=5).map(x=>row(p+'s.'+x[0],x,()=>at()[x[0]],v=>S1(x[0],v))),...(lens||q.kind=='metal'?[row(p+'gloss',['','反射の強さ',0,1.5,.01],()=>q.gloss,v=>Q('gloss',v))]:[]))}else L.push(row(p+'mix',['','実写の強さ',0,1,.01],()=>q.mix,v=>Q('mix',v)));
     L.push(...K.p.filter(x=>!X.own||!PBR_OFF.includes(x[0])).map(qr))}}
   L.push(col(p+'color','色',()=>lookOf(s,r).q.color,v=>Q('color',v),1));
   L.push(...shade(p+'h.',e,()=>shadeAt(s,r)[e],m,(k,v)=>ownShade(s,r)[e][k]=v),...line(p+'l.',()=>lineAt(s,r),m,(k,v)=>ownLine(s,r)[k]=v));
   if(s.o[r]||s.ho[r]||s.l.o[r])L.push({id:p+'same',n:'全体と同じに戻す',t:'b',get:()=>false,set:v=>{if(v)for(const o of[s.o,s.ho,s.l.o])delete o[r]}});return L},
  /** 形(数式)。g = form.js の組 */
  form(s,g){if(!SET.form||!formReady())return[];if(g=='glasses'&&(!s.s.glasses.on||s.s.glasses.id!='now'))return[];const own=g.startsWith('own.')&&!SET.form.values&&SET.form.own?.[g.slice(4)],x=s.m,pre='m.'+home(g)+'.',U=own?[pick(pre+'use',own.name,{now:'元の形',form:'形を選ぶ',off:'外す'},()=>ownUse(x,g.slice(4)),v=>{const q=x[g]??={};v=='now'?delete q.use:q.use=v;if(!Object.keys(q).length)delete x[g]})]:[];if(own&&ownUse(x,g.slice(4))!='form')return U;
   const G=items(x,g);if(!G)return U;const set=(k,v)=>put(x,g,k,v);return[...U,...G.items.filter(i=>!barred(pre+i.k)&&(i.k!='on'||SET.form.values)).map(i=>{const id=pre+i.k,get=()=>value(x,g,i.k),skip=SET.form.skip?.[g+'.'+i.k]||[];return i.t=='n'?{id,n:i.l,t:'n',a:i.a,b:i.b,s:i.s,...(i.ends?{e:i.ends}:{}),get,set:v=>set(i.k,v)}:i.t=='b'?{id,n:i.l,t:'b',get,set:v=>set(i.k,v)}:i.t=='c'?{id,n:i.l,t:'c',v:Object.fromEntries(Object.entries(i.v).filter(([k])=>!skip.includes(k))),get:()=>String(get()),set:v=>set(i.k,i.num?+v:v)}:{id,n:i.l,t:'col',get,set:v=>set(i.k,v)}})]},
  /** 選んでいる束1本 */
  lock(s){const l=hook.lock?.();if(!l)return[];setLock(l);return S.form(s,'lock.'+l.id)},
  /** 眼鏡 */
  gl(s){const X=globalThis.Glasses;if(!X)return[];const g=s.s.glasses,sim=!!SET.form?.values,plain=sim&&g.id=='now'&&value(s.m,'glasses','type')=='none',on=g.on&&!plain,mat=()=>{g.m=g.id=='now'||X.params(g.id,g.p).mt>=.5?1:0},L=[pick('gl.on','眼鏡',{1:'掛ける',0:'外す'},()=>on?1:0,v=>{g.on=+v;if(+v&&plain){g.id='w_brow';g.p={};mat()}}),pick('gl.id','眼鏡の形',Object.fromEntries(X.LIST.filter(b=>b.id!='none'&&(b.id!='now'||SET.ownGlasses||sim)).map(b=>[b.id,b.id=='now'&&sim?'数式の眼鏡':b.n])),()=>g.id,v=>{g.on=1;g.id=v;g.p={};mat()})];if(!on||g.id=='now')return L;
   const val=k=>X.params(g.id,g.p)[k],set=(k,v)=>{g.p[k]=v;const c=X.clean(g);g.id=c.id;g.p=c.p;if(k=='mt')mat()};return[...L,...X.PARAMS.filter(p=>!p.fine||X.byId(g.id).p?.kd).map(d=>{const id='gl.'+d.id,n=d.n;return d.opts?pick(id,n,{...d.opts},()=>Math.round(val(d.id)),v=>set(d.id,+v)):d.color?col(id,n,()=>val(d.id),v=>set(d.id,v)):row(id,['',n+(d.unit?' '+d.unit:''),d.min,d.max,d.step],()=>val(d.id),v=>set(d.id,v))})]},
  /** 目と口(顔の画像を描くモデル) */
  face(s){if(!SET.face)return[];const f=s.s.face,L=[],lock=w=>!SET.face.map&&(w=='eye'?sameEye:sameMouth)(f,FACE0);for(const[w,g,T,t]of[['eye','e',EYE_P,'目の'],['mouth','m',MOUTH_P,'口の']]){const B=bases(w);L.push(pick(`f.${g}.base`,t+'ベース',Object.fromEntries(B.map(b=>[b.id,b.n])),()=>baseOf(f,w).id,v=>(w=='eye'?copyEye:copyMouth)(f,B.find(b=>b.id==v).f)));if(lock(w))continue;
    for(const[sec,R]of Object.entries(T)){for(const r of R){const n=(sec=='brow'?'眉の':sec=='lash'?'まつ毛の':sec=='iris'?'瞳の':sec=='light'?'目の光の':t)+r[1];L.push(Array.isArray(r[2])?pick(`f.${g}.${r[0]}`,n,{...r[2]},()=>Math.round(fget(f,g,r[0])),v=>fput(f,g,r[0],+v)):row(`f.${g}.${r[0]}`,['',n,...r.slice(2,5)],()=>fget(f,g,r[0]),v=>fput(f,g,r[0],v)))}for(const[k,n]of COL[sec]||[])L.push(col('f.c.'+k,n,()=>f.c[k]||SET.face.colors?.[k]||fget(f,'c',k),v=>fput(f,'c',k,v)))}}
   L.push(row('f.c.blush',['','ほおの赤み',...BLUSH.slice(2,5)],()=>fget(f,'c','blush'),v=>fput(f,'c','blush',v)));return L},
  ph(s){if(!SET.physics)return[];const sim=SET.physics.sim;return PHG.filter(k=>SET.physics[k]).flatMap(k=>{const a=s.ph[k],n=SET.physics[k].name;return[pick(`ph.${k}.on`,n+'の揺れ',sim?{1:'揺らす',2:'揺れなし'}:{1:'毎コマ計算',0:'作った揺れ',2:'揺れなし'},()=>a.on,v=>a.on=+v),...(a.on==1?PH_P.map(r=>row(`ph.${k}.${r[0]}`,['',n+'の'+r[1],...r.slice(2)],()=>a[r[0]],v=>a[r[0]]=v)):[])]})},
  b(s){const b=isBg(s.b)?s.b:null,img=b?.k=='img',L=[pick('b.k','背景',{'':'なし',...Object.fromEntries(Object.entries(SCENES).map(([k,q])=>[k,q.name])),...(img?{img:'手持ちの画像'}:{})},()=>b?.k||'',v=>{if(!v)delete s.b;else s.b=pickBg(b||{...BG0},v)})];if(!b)return L;
   const r=x=>row('b.'+x[0],x,()=>s.b[x[0]],v=>s.b[x[0]]=v);return[...L,{id:'b.auto',n:'光と色を背景に自動で合わせる',t:'b',get:()=>false,set:v=>{if(v)s.b=autoBg(s.b,img?hook.guess?.(s.b.img):null)}},...BG_P.place.map(r),...(img?BG_P.pic.map(r):b.k=='plain'?[col('b.col','背景の色',()=>s.b.col,v=>s.b.col=v)]:BG_P.rot.map(r)),...BG_P.look.map(r),...BG_P.light.map(r),col('b.kc','光の色',()=>s.b.kc,v=>s.b.kc=v,1),col('b.sc','影の色(背景)',()=>s.b.sc,v=>s.b.sc=v,1),...BG_P.blend.map(r),...BG_P.foot.map(r)]}};
 const groups=()=>SET.form?SET.form.all||[...new Set(Object.values(SET.form.at).flat())]:[];
 const once=L=>{const seen=new Set();return L.filter(k=>!seen.has(k.id)&&seen.add(k.id))};
 /** 全部の欄 [[見出し, つまみの列]…]。sel=選んでいる部位(0=全体 -1=髪全体) */
 function sheet(s,sel=0){const r=RID[sel],out=[['全体の塗り',S.g(s)],['全体の影と光',S.h(s)],['全体の輪郭線',S.l(s)],['髪全体の質感',S.hw(s)],['髪全体の影',S.hws(s)],['髪全体の輪郭線',S.hwl(s)]];for(const g of groups()){const L=S.form(s,g);if(L.length)out.push(['形: '+(items(s.m,g)?.name||SET.form.own?.[g.slice(4)]?.name||g),L])}
  out.push(['選んでいる束',S.lock(s)],['眼鏡',S.gl(s)],['目と口',S.face(s)],['揺れ',S.ph(s)],['背景との合わせ',S.b(s)]);if(r)out.push([`選んでいる部位 ${byN[sel].n} ${byN[sel].name}`,S.part(s,r)]);const seen=new Set();return out.map(([t,L])=>[t,L.filter(k=>!barred(k.id)&&!seen.has(k.id)&&seen.add(k.id)).map(k=>ENDS[k.id]?{...k,e:ENDS[k.id]}:k)]).filter(x=>x[1].length)}
 /** id → つまみ(今の値で出してよい物だけ。無ければ null) */
 function find(s,id){if(typeof id!='string'||id.length>60||barred(id))return null;const at=L=>once(L).find(k=>k.id==id)||null,c=id.split('.')[0];
  if(c[0]=='#'){const r=RID[c.slice(1)];if(!r)return null;const k=id.slice(c.length+1);return S.part(s,r).find(q=>q.id==`#${r}.${k}`)||null}
  if(c=='m'){const g=id.slice(2,id.lastIndexOf('.'));if(g.startsWith('lock.'))return at(S.lock(s));return at(groups().filter(q=>home(q)==g).flatMap(q=>S.form(s,q)))}
  return Object.hasOwn({g:1,h:1,l:1,hws:1,hwl:1,gl:1,ph:1,b:1},c)?at(S[c](s)):c=='hw'||c=='hq'?at(S.hw(s)):c=='f'?at(S.face(s)):null}
 /** 値が、そのつまみで受け取れる物か。受け取れれば [値]、だめなら理由 */
 function check(k,v){if(k.t=='n'){if(typeof v=='string'&&/^-?\d+(\.\d+)?$/.test(v))v=+v;if(!Number.isFinite(v))return'数ではない値';if(v<k.a-1e-9||v>k.b+1e-9)return'範囲の外の値';return[Math.round(v*1e4)/1e4]}
  if(k.t=='b')return typeof v=='boolean'?[v]:v===1||v===0?[!!v]:'あり、なし以外の値';if(k.t=='c'){v=v===null?'':String(v);return Object.hasOwn(k.v,v)?[v]:'選べない値'}
  if(v===''||v===null)return k.auto?['']:'色ではない値';return/^#[0-9a-f]{6}$/i.test(v)?[String(v).toLowerCase()]:'色ではない値'}
 /** 部位の一覧 [[番号, 名前, 個別か, 今のおもな値]…] */
 const parts=s=>{const o=owned(s);return Object.entries(REG).map(([r,q])=>{const w=lookOf(s,r),K=new Map(S.part(s,r).map(k=>[k.id.slice(r.length+2),k])),c=w.q.color||hook.color?.(r,q.mat)||'',L=[['color',c]];for(const k of['kind','size','depth','gloss','rough','s.rough','s.gloss'])if(K.has(k)&&!isHair(q.mat))L.push([k,K.get(k).get()]);return[r,q.ns.map(n=>byN[n].name).join('、'),(o[r]||[]).join('、'),L.filter(x=>x[1]!=='').map(([k,v])=>`${k}=${typeof v=='number'?Math.round(v*1000)/1000:v}`).join(' ')]})};
 return{sheet,find,check,parts}}
