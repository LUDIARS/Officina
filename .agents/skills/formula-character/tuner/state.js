// 設定の値: 作る、直す、文字列にする。画面に触らない。
// st = {g:全体の塗り, h:{cel,toon,real}全体の影, l:{g:全体の輪郭線, o:{番号:輪郭線}}, o:{番号:部位の塗りと質感}, ho:{番号:部位の影}, s:{face:目と口の形, glasses:{id,on,p,m}}}
// ほかに b=背景との合わせ(選んでいなければ無い) / w=3Dの背景と小物(world.js。無ければ無い) / sd=SDF の値(初期のままなら無い) / c=写真のカメラ(入れた事が無ければ無い) / ph=髪とスカートの物理 / m=数式で作る形(花、ブローチ、数式モデル)を元から変えた所
// o / ho / l.o にある部位は「個別」。切り離した時の値を丸ごと持ち、全体を変えても変わらない。3つは別々に切り離せる。
import {KINDS,GLOBAL0,QUICK,gemOf} from './real.js';
import {F,FACE0,isFace0} from './shape.js';
import {LINE_STD,lineClean,lineFromOld} from './line.js';
import {isHair,hairClean} from './hair.js';
import {SH0,shade3,shadeClean} from './shade.js';
import {formClean,formText,formFrom} from './form.js';
import {SET,REG,OFMAT,PARTS0,family} from './model.js';
import {STY,STYLES,NEW} from './styles.js';
import {isBg,bgClean,bgText,bgFrom} from './bg.js';
import {isWorld,wClean,wText,wFrom} from './world.js';
import {sdClean,sdPlain,sdText,sdFrom} from './sdf.js';
import {camClean,camText,camFrom} from './campose.js';
export {STY};
const GL0=()=>({id:'now',on:1,p:{},m:1,...SET.glasses});
/** 物理: 髪とスカート別々。on: 0=作っておいた揺れ 1=毎コマ計算 2=揺れなし */
export const PH_P=[['strength','揺れの強さ',0,2,.05],['weight','重さ',0,2,.05],['damping','減衰',.3,3,.05]],PHG=['hair','skirt'];
const sim=()=>SET.physics?.sim?1:0,PH0=()=>({hair:{on:sim(),strength:1,weight:1,damping:1},skirt:{on:sim(),strength:1,weight:1,damping:1}}),phClean=x=>{const o=PH0();for(const g of PHG){const a=x?.[g];if(!a)continue;o[g].on=[0,1,2].includes(+a.on)?+a.on||sim():sim();for(const[k,,lo,hi]of PH_P)if(Number.isFinite(a[k]))o[g][k]=Math.min(hi,Math.max(lo,a[k]))}return o};
/** 文字列の先頭。少女Vは前からの形のまま、ほかのモデルは名前を付ける */
const HEAD=()=>SET.id=='banko'?'BANKO2':'TUNE2;model='+SET.id;
/** 文字列が、どのモデルの物か */
export const modelOf=t=>/TUNE2;model=([a-z0-9_]+)/i.exec(String(t).replace(/\s/g,''))?.[1]||(/BANKO[12]/.test(t)?'banko':'');
export const clone=o=>JSON.parse(JSON.stringify(o));
for(const k of NEW)GLOBAL0[k]??=clone(STYLES[k].d);
/** 部位ごとに持つ、塗りの値の最初の値(リアルの2つは質感 q が主なので、その塗りだけの項目を持つ) */
const PD={cel:GLOBAL0.cel,toon:GLOBAL0.toon,...Object.fromEntries(NEW.map(k=>[k,STYLES[k].dp||STYLES[k].d]))};
/** 塗りごとの値の写し。無い物は最初の値 */
export const copyS=x=>Object.fromEntries(Object.keys(PD).map(k=>[k,Object.fromEntries(Object.keys(PD[k]).map(q=>[q,x?.[k]?.[q]??PD[k][q]]))]));
/** 塗り style の標準の設定(線もその塗りの標準) */
export const fresh=(style,f)=>{const s={v:2,g:clone(GLOBAL0),h:clone(SH0),l:{g:clone(LINE_STD[style]),o:{}},o:{},ho:{},hq:{},hw:{},s:{face:clone(FACE0),glasses:GL0()},ph:PH0(),m:{}};s.g.style=style;f?.(s);return s};
/** 素材 n を質感 k にしたときの最初の値 */
export const base=(n,k)=>{const q=k==PARTS0[n]?.kind?clone(PARTS0[n]):{kind:k,mix:1,color:'',...KINDS[k].d,...(/^[gm]_hair$/.test(k)&&isHair(n)?{size:PARTS0[n].size}:{})};delete q.style;return q};
/** 素材の標準の質感。眼鏡だけは、選んだ形の素材(m: 0=金属 1=樹脂)に合わせる */
const fine=g=>/^[wr]_/.test(g.id),METAL={rough:.3,size:.3,depth:.3,vary:.2,gloss:1.5};   // 作り込んだ形(女性用、フレームレス)の金属
export function matBase(st,n){const g=st.s.glasses;if(n=='gmetal')return{kind:'metal',mix:1,color:'',...KINDS.metal.d,...METAL};if(isHair(n))return{...base(n,'hair'),...st.hq};if(n=='lens'&&fine(g))return{...base(n,'glass'),...QUICK.lens[1][2]};if(n!='glasses'||g.id=='now')return base(n,PARTS0[n].kind);const[,k,o]=QUICK.glasses[g.m?1:0];return{kind:k,mix:1,color:'',...KINDS[k].d,...o,...(fine(g)&&!g.m?METAL:{})}}
// ---- 今の値(個別ならその値、全体に従うなら全体から作った値) ----
/** 髪全体の塗り、影、輪郭線: st.hw={mat:{style,cel,toon,mix,color},shade,line}。無い物は「全体」に従う。毛の質感は st.hq。髪の部位は、個別でなければこれに従う */
export const hwLook=st=>st.hw?.mat||{style:st.g.style,...copyS(st.g),mix:1,color:''},hwShade=st=>st.hw?.shade||shade3('hair',st.h),hwLine=st=>st.hw?.line||{...st.l.g};
const hairR=(st,r)=>!!st.hw&&isHair(REG[r].mat);
export const lookOf=(st,r)=>st.o[r]||(({g})=>{const q=matBase(st,REG[r].mat);if(hairR(st,r)&&st.hw.mat){const w=st.hw.mat;return{style:w.style,...copyS(w),q:{...q,mix:w.mix,color:w.color}}}if(REG[r].mat=='face')q.mix=Math.round(q.mix*g.real.face*100)/100;return{style:g.style,...copyS(g),q}})(st);
export const shadeAt=(st,r)=>st.ho[r]||(hairR(st,r)&&st.hw.shade?clone(st.hw.shade):0)||shade3(REG[r].mat,st.h);
export const lineAt=(st,r)=>st.l.o[r]||(hairR(st,r)&&st.hw.line?{...st.hw.line}:0)||{...st.l.g};
/** 切り離す(もう個別ならそのまま)。返り値は書き換えてよい値 */
export const ownLook=(st,r)=>st.o[r]??=lookOf(st,r);
export const ownShade=(st,r)=>st.ho[r]??=shadeAt(st,r);
export const ownLine=(st,r)=>st.l.o[r]??=lineAt(st,r);
/** 個別の部位 → ['質感','影','輪郭線'] のうち個別の物 */
export function owned(st){const o={};for(const[k,t]of[[st.o,'質感'],[st.ho,'影'],[st.l.o,'輪郭線']])for(const r in k)(o[r]??=[]).push(t);return o}
/** 描く側(look.js)に渡す形 */
/** 髪全体の値は、個別でない髪の部位それぞれの値にして渡す */
export const view=st=>{const w=st.hw||{},R=w.mat||w.shade||w.line?Object.keys(REG).filter(r=>isHair(REG[r].mat)):[],put=(on,o,f)=>on?{...Object.fromEntries(R.map(r=>[r,f(st,r)])),...o}:o;return{...st,o:put(w.mat,st.o,lookOf),ho:put(w.shade,st.ho,shadeAt),l:{...st.l,o:put(w.line,st.l.o,lineAt)},p:Object.fromEntries([...Object.keys(PARTS0),'gmetal'].map(n=>[n,{style:'auto',...matBase(st,n)}]))}};
// 眼鏡の値は、部品を読み込む前でも形だけ確かめる(範囲は部品が確かめる)
/** 「今の眼鏡」を値に残すモデルか(数式版は、掛け外しもここに持つ) */
const ownG=()=>!!SET.ownGlasses||!!SET.form?.values;
const gclean=x=>{const o={id:/^[a-z0-9_]{2,16}$/i.test(x?.id)?x.id:'now',on:x?.on===0?0:1,p:{},m:x?.m===0?0:1};if(o.id!='now')for(const k in x.p||{})if(/^[a-z0-9]{1,6}$/i.test(k)&&(Number.isFinite(x.p[k])||/^#[0-9a-f]{6}$/i.test(x.p[k])))o.p[k]=x.p[k];return o};
const G3=['cel','toon','real',...NEW],num=(a,b)=>typeof b=='number'&&isFinite(b)?b:a,hexy=v=>v===''||/^#[0-9a-f]{6}$/i.test(v||''),fill=(d,x)=>{const o={...d};for(const k in o)o[k]=typeof o[k]=='string'?hexy(x?.[k])&&x[k]!==undefined?x[k]:o[k]:num(o[k],x?.[k]);return o},fillS=x=>Object.fromEntries(Object.keys(PD).map(k=>[k,fill(PD[k],x?.[k])]));
function qclean(n,a){const k=KINDS[a?.kind]?a.kind:PARTS0[n].kind,d=base(n,k);if(/^#[0-9a-f]{6}$/i.test(a?.color||''))d.color=a.color;for(const q of['mix',...KINDS[k].p.map(r=>r[0])])d[q]=num(d[q],a?.[q]);return d}
/** last=true: 名前の無い「最後の状態」。前の版のままの眼鏡なら、今のモデルの標準に替える
 *  読み込んだ値を、今ある項目だけに直す(項目が増えても減っても壊れない)。前の保存(素材ごとの値)は、同じ見た目の「個別」に直す */
export function clean(x,last){const s=fresh('real');if(!x||typeof x!='object')return s;const g=x.g||{};if(STY[g.style])s.g.style=g.style;for(const k of['az','el'])s.g[k]=num(s.g[k],g[k]);for(const k of G3)s.g[k]=fill(s.g[k],g[k]);
 // 髪: 前の版の保存は、毛の太さの目盛り(作り込んだ少女Vだけ SET.hairK 倍)と、形にあった「つやの輪」を、同じ見た目の今の値に直す
 const old0=x.hq===undefined,hk=(n,q)=>{if(!old0||!isHair(n)||!q)return q;const o={...q};if(SET.hairK&&Number.isFinite(o.size)&&(o.kind||'hair')=='hair')o.size=Math.min(3,Math.round(o.size*SET.hairK*100)/100);if(n=='hair'&&s.hq.rg!==undefined)o.rg??=s.hq.rg;return o};s.hq=hairClean(x.hq);{const w=x.hw||{};if(w.mat&&typeof w.mat=='object')s.hw.mat={style:STY[w.mat.style]?w.mat.style:s.g.style,...fillS(w.mat),mix:num(1,w.mat.mix),color:/^#[0-9a-f]{6}$/i.test(w.mat.color||'')?w.mat.color:''};if(w.shade)s.hw.shade=shadeClean(w.shade,shade3('hair',SH0));if(w.line)s.hw.line=lineClean(w.line,LINE_STD.cel)}
 if(isBg(x.b))s.b=bgClean(x.b);if(x.w&&typeof x.w=='object'){const q=wClean(x.w);if(isWorld(q))s.w=q}if(x.sd&&typeof x.sd=='object'){const q=sdClean(x.sd);if(!sdPlain(q))s.sd=q}if(x.c&&typeof x.c=='object'){const q=camClean(x.c);if(camText(q))s.c=q}s.ph=phClean(x.ph);s.m=formClean(x.m);if(s.m.hair&&'ring'in s.m.hair){if(old0)s.hq.rg=s.m.hair.ring;delete s.m.hair.ring;if(!Object.keys(s.m.hair).length)delete s.m.hair}if(x.h)s.h=shadeClean(x.h);if(x.s?.face)s.s.face=F.clean(x.s.face);const g0=x.s?.glasses,dull=!g0||(g0.id=='now'&&(g0.on!==0||!ownG()));if(!(dull&&(x.v==2?!g0||!ownG():last)))s.s.glasses=gclean({id:'now'});if(g0&&!(dull&&(x.v!=2?last:!ownG()))){s.s.glasses=gclean(x.s.glasses);if(x.s.glasses.m===undefined&&x.p?.glasses?.kind)s.s.glasses.m=x.p.glasses.kind=='metal'?0:1}
 for(const r in x.o||{})if(REG[r]){const a=x.o[r];s.o[r]={style:STY[a?.style]?a.style:s.g.style,...fillS(a),q:qclean(REG[r].mat,hk(REG[r].mat,a?.q))}}
 for(const r in x.ho||{})if(REG[r])s.ho[r]=shadeClean(x.ho[r],shade3(REG[r].mat,SH0));
 const old={};for(const n in x.p||{}){if(!PARTS0[n])continue;const a=hk(n,x.p[n]),d=qclean(n,a),b=matBase(s,n),sty=STY[a.style]?a.style:'';if(n=='glasses'&&s.s.glasses.id!='now'&&!sty&&!a.color&&num(1,a.mix)==1&&a.kind==b.kind)continue;if(sty)old[n]=sty;if(!sty&&Object.keys(b).every(k=>b[k]==d[k]))continue;
  if(n=='face')d.mix=Math.round(d.mix*s.g.real.face*100)/100;for(const r of OFMAT[n]||[])s.o[r]??={style:sty||s.g.style,...copyS(s.g),q:clone(d)}}
 const L=x.l||(x.g||x.p?lineFromOld(g,Object.fromEntries(Object.keys(old).map(n=>[n,{style:old[n]}]))):null);
 if(L){s.l.g=lineClean(L.g,LINE_STD[s.g.style]);for(const n in L.p||{})for(const r of OFMAT[n]||[])s.l.o[r]=lineClean(L.p[n],s.l.g);for(const r in L.o||{})if(REG[r])s.l.o[r]=lineClean(L.o[r],LINE_STD.cel)}
 return s}
/** 1月1日22:27の版で「Gemini の質感にする」を押した時の値 x を、その見た目のまま、部位ごとの個別に直した値。押していなければ null(控えに残すため) */
export function gemOld(x){if(!x?.g?.gem)return null;const s=clean(x,true);for(const r in REG){const n=REG[r].mat,k=isHair(n)&&x.g.gemh===0?'':gemOf(n=='glasses'&&s.s.glasses.id!='now'&&!s.s.glasses.m?'gmetal':n,SET),w=lookOf(s,r);if(k&&!s.o[r]&&w.style=='real')s.o[r]={...w,q:{...base(n,k),...(isHair(n)?s.hq:{}),mix:w.q.mix,color:w.q.color}}}return s}
// ---- 文字列での受け渡し: 初期値から変えた所だけ。「^」=影、「~」=輪郭線、「#番号」=個別の質感、「^番号」「~番号」=個別の影と輪郭線 ----
const r3=v=>typeof v=='number'?Math.round(v*1000)/1000:v,dif=(a,b,t='')=>Object.keys(b).filter(k=>a[k]!=b[k]).map(k=>`${t}${k}=${r3(a[k])}`),difS=a=>Object.keys(PD).flatMap(k=>dif(a[k]||PD[k],PD[k],k+'.'));
export function toText(s){const d=fresh(s.g.style),o=[HEAD(),'style='+s.g.style];for(const k of['az','el'])if(s.g[k]!=d.g[k])o.push(k+'='+r3(s.g[k]));for(const k of G3)o.push(...dif(s.g[k],d.g[k],k+'.'));
 const H=(a,b)=>G3.flatMap(k=>dif(a[k],b[k],k+'.')).join(','),h=H(s.h,SH0);if(h)o.push('^:'+h);o.push('~:'+dif(s.l.g,LINE_STD[s.g.style]).join(','));
 for(const r in s.o){const a=s.o[r],n=REG[r].mat;o.push(`#${r}:`+['style='+a.style,...(a.q.kind==PARTS0[n].kind?[]:['kind='+a.q.kind]),...dif(a.q,base(n,a.q.kind)),...difS(a)].join(','))}
 for(const r in s.ho)o.push(`^${r}:`+H(s.ho[r],shade3(REG[r].mat,SH0)));for(const r in s.l.o)o.push(`~${r}:`+dif(s.l.o[r],LINE_STD.cel).join(','));
 {const{mat:a,shade:b,line:c}=s.hw||{};if(a)o.push('#h:'+['style='+a.style,...(a.mix!=1?['mix='+r3(a.mix)]:[]),...(a.color?['color='+a.color]:[]),...difS(a)].join(','));if(b)o.push('^h:'+H(b,shade3('hair',SH0)));if(c)o.push('~h:'+dif(c,LINE_STD.cel).join(','))}
 if(!isFace0(s.s.face))o.push('@face='+F.encode(s.s.face));const g=s.s.glasses;if(g.id!=GL0().id||!g.on||Object.keys(g.p).length)o.push('@glasses='+[g.id,...(g.on?[]:['off']),...(g.m?[]:['metal']),...Object.keys(g.p).map(k=>k+'='+r3(g.p[k]))].join(','));for(const k of PHG){const a=s.ph[k],b=dif(a,PH0()[k]).filter(e=>!e.startsWith('on='));if(a.on||b.length)o.push(`@${k}=`+[['off','on','still'][a.on],...b].join(','))}o.push('@hq='+Object.keys(s.hq).map(k=>k+'='+r3(s.hq[k])).join(','));if(isBg(s.b))o.push('@bg='+bgText(s.b));if(isWorld(s.w)){const[a,p]=wText(s.w);if(a)o.push('@w='+a);if(p)o.push('@p='+p)}if(!sdPlain(s.sd))o.push('@sd='+sdText(s.sd));if(s.c&&camText(s.c))o.push('@cam='+camText(s.c));if(Object.keys(s.m).length)o.push('@m='+formText(s.m));return o.join(';')}
export function fromText(t){t=t.replace(/[\s　]/g,'').replace(/；/g,';').replace(/〜|～/g,'~');const from=modelOf(t);if(family(from)!=family(SET.id))return null;const other=from!=SET.id;t=t.replace(/TUNE2;model=[a-z0-9_]+/i,'BANKO2');const i=t.search(/BANKO[12]/);const x={v:t.startsWith('BANKO2',i)?2:1,g:Object.fromEntries(G3.map(k=>[k,{}])),p:{},o:{},ho:{}};
 const val=(k,v)=>/^(style|kind|color|col2?|c[1-6])$/.test(k.split('.').pop())?v:parseFloat(v),kv=(s,q)=>{for(const e of s.split(',')){const j=e.indexOf('=');if(j<0)continue;const k=e.slice(0,j),v=e.slice(j+1),[a,b]=k.split('.');if(b)(q[a]??={})[b]=val(b,v);else q[k]=val(k,v)}return q};
 for(const c of t.slice(i+6).split(';')){if(!c)continue;if(c.startsWith('@face=')){const f=F.decode(c);if(f)x.s={...x.s,face:f};continue}
  {const m=c.match(/^@(hair|skirt)=(.*)$/);if(m){(x.ph??={})[m[1]]={...kv(m[2],{}),on:Math.max(0,['off','on','still'].indexOf(m[2].split(',')[0]))};continue}}
  if(c.startsWith('@hq=')){x.hq=kv(c.slice(4),{});continue}
  if(c.startsWith('@bg=')){x.b=bgFrom(c.slice(4));continue}
  if(/^@[wp]=/.test(c)){x.w={...x.w,...(c[1]=='w'?wFrom(c.slice(3),''):wFrom('',c.slice(3)))};continue}
  if(c.startsWith('@cam=')){x.c=camFrom(c.slice(5));continue}
  if(c.startsWith('@sd=')){x.sd=sdFrom(c.slice(4));continue}
  if(c.startsWith('@m=')){x.m=formFrom(c.slice(3));continue}
  if(c.startsWith('@glasses=')){const[id,...r]=c.slice(9).split(','),p={};for(const e of r){const[k,v]=e.split('=');if(v)p[k]=v[0]=='#'?v:parseFloat(v)}x.s={...x.s,glasses:{id,on:r.includes('off')?0:1,p,...(t.startsWith('BANKO2',i)?{m:r.includes('metal')?0:1}:{})}};continue}
  const m=c.match(/^([~^#]?)([a-z]*|\d+):(.*)$/);if(m&&m[2]=='h'&&m[1]){(x.hw??={})[{'#':'mat','^':'shade','~':'line'}[m[1]]]=kv(m[3],{});continue}if(m){const[,k,n,b]=m;if(k=='~'){x.l??={g:{},p:{},o:{}};if(!n)kv(b,x.l.g);else if(REG[n])x.l.o[n]=kv(b,{});else if(PARTS0[n])x.l.p[n]=kv(b,{})}else if(k=='^'){if(!n)x.h=kv(b,{});else if(REG[n])x.ho[n]=kv(b,{})}else if(k=='#'){if(REG[n]){const q=kv(b,{}),o={style:q.style};delete q.style;for(const k in PD){o[k]=q[k];delete q[k]}x.o[n]={...o,q}}}else if(PARTS0[n])x.p[n]=kv(b,{kind:PARTS0[n].kind});continue}
  const j=c.indexOf('='),k=c.slice(0,j),[a,b]=k.split('.');if(b){if(x.g[a])x.g[a][b]=val(b,c.slice(j+1))}else if(j>0)x.g[a]=a=='style'?c.slice(j+1):parseFloat(c.slice(j+1))}
 if(!STY[x.g.style])return null;return clean(other?adopt(x):x)}
/** 同じキャラのもう一方の版の設定から、質感、影、輪郭線だけを受け取る(形、眼鏡、揺れは版ごとに違う) */
export const adopt=({v,g,h,l,o,ho,hq,hw,p,b,w})=>({v:v||2,g,h,l,o,ho,hq,hw,...(b?{b}:{}),...(w?{w}:{}),...(p?{p}:{})});
