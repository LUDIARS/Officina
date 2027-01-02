// 数式版のモデルの設定を作る。models/名前/set.js(作り込んだ版)の番号、三面図、質感を使い、形だけを formula/ の計算に替える。
import './lensfix.js'; // レンズの映り込みの割れを直す
import {pageSet,MAPS} from './formula/page_model.js';
import {lines} from './formlines.js';
const own=(id,o)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[`own.${id}.${k}`,v]));
const FLOWER={flower_flower:['flower',78],flower_flowerCore:['core',85],flower_leaf:['leaf',86]};
/** 数式の部品名 → [素材, 番号] */
const MAP={
 banko:{head:['face',1],ears:['skin',3],hands:['skin',47],arms:['skin',65],legs:['skin',53],feet:['skin',66],hairBangs:['hair',14],hairSides:['hair',15],hairBack:['hair',16],hairTail:['hair',63],hairInner:['hairin',17],hairties:['tie',64],hat:['hat',74],base:['shirt',67],top:['shirt',25],topTrim:['shirt',44],collar:['shirt',24],strings:['shirt',24],topButtons:['metal',26],outer:['blazer',31],lapel:['blazer',33],outerTrim:['blazer',70],belt:['blazer',70],outerButtons:['button',34],bottom:['skirt',50],lining:['skirt',50],waistband:['skirt',72],stripe:['skirt',52],stripeline:['trim',84],hemstars:['trim',84],sashline:['trim',84],collar_line:['trim',84],collar_bottomTrim:['shirt',24],legcuff:['skirt',72],legwear:['sock',54],legband:['sock',55],shoes:['shoe',56],laces:['shoe',73],strap:['shoe',83],strapbutton:['metal',26],bootstrap:['shoe',83],bootcuff:['fold',82],soles:['sole',61],neckwear:['bow',28],scarflines:['bow',80],fringe:['bow',80],sash:['bow',79],...FLOWER,...own('brooch',{base:['metal',27],stone:['stone',87]}),FALL:['shirt',25]},
 stargazer:{...MAPS.stargazer,...FLOWER,hairties:['tie',64],hat:['hat',74],neckwear:['neck',75],scarflines:['neck',75],fringe:['neck',75],outer:['outer',88],lapel:['outer',88],outerTrim:['outer',88],outerButtons:['metal',28],topButtons:['metal',28],bottom:['shorts',23],waistband:['shorts',23],legcuff:['shorts',23],laces:['shoe',73],bootcuff:['fold',82],bootstrap:['shoe',27],hairTail:['hair',63]},
 courier:{...MAPS.courier,...FLOWER,hat:['hat',74],topButtons:['metal',21],collar:['coat',19],belt:['coat',20],sash:['sash',79],sashline:['sash',79],stripe:['shorts',23],stripeline:['trim',84],hemstars:['trim',84],legwear:['sock',89],legband:['sock',89],laces:['strap',26]}};
/** 足す部位: 番号 → [名前, 色分け, 素材, 見出し] */
const NEW={63:['結んだ髪','髪','hair','髪'],64:['髪どめ','リボン布','tie','髪'],65:['腕の肌','肌','skin','肌'],66:['足の肌','肌','skin','肌'],67:['下地','布','shirt','足した服'],70:['上着のふち','布','blazer','足した服'],72:['腰の帯','布','skirt','足した服'],73:['靴ひも','革','shoe','足した服'],74:['頭の小物','布','hat','足した服'],75:['首もと','布','neck','足した服'],79:['腰に結ぶ帯','布','sash','足した服'],80:['マフラーの縞','布','bow','足した服'],82:['ブーツの折り返し','布','fold','足した服'],83:['靴のベルト','革','shoe','足した服'],84:['細い飾り線','布','trim','足した服'],88:['上着','布','outer','足した服'],89:['靴下','布','sock','足した服']};
const KIND={tie:'satin',hat:'twill',trim:'satin',fold:'plain',neck:'rib',outer:'twill',sash:'satin',sock:'rib',stone:'glossy'},NAME={tie:'髪どめ',hat:'頭の小物',trim:'飾り線',fold:'折り返し',neck:'首もとの布',outer:'上着の布',sash:'帯の布',sock:'靴下の編み地'};
/** 服の部品 → 服装の項目の分け方(form.js の WEAR) */
const W={top:'top',topTrim:'top',collar:'top',strings:'top',topButtons:'top',base:'top',collar_bottomTrim:'top',collar_line:'top',outer:'outer',lapel:'outer',outerTrim:'outer',outerButtons:'outer',belt:'outer',bottom:'bottom',lining:'bottom',waistband:'bottom',stripe:'bottom',stripeline:'bottom',hemstars:'bottom',legcuff:'bottom',legwear:'legs',legband:'legs',shoes:'shoes',laces:'shoes',strap:'shoes',strapbutton:'shoes',bootstrap:'shoes',bootcuff:'shoes',soles:'shoes',neckwear:'neck',scarflines:'neck',fringe:'neck',sash:'sash',sashline:'sash'};
const GR={head:['place','face'],ears:['place','face'],arms:['body'],hands:['body'],legs:['body'],feet:['body'],hairBangs:['area.bangs'],hairSides:['area.left','area.right'],hairBack:['area.rear'],hairTail:['area.tail','hair/tail'],hairInner:['hair/in'],hairties:['hair/tail'],hat:['items'],flower_flower:['flower'],flower_flowerCore:['flower'],flower_leaf:['flower']};
/** 顔の番号 → 組。見出しと名前から決める */
const faceOf=(name)=>/まゆ|目|まつ毛|虹彩|瞳|二重|光|描き線/.test(name)?['eye','place']:/口/.test(name)?['mouth','place']:/鼻/.test(name)?['nose','place','face']:['place','face'];
/** 動きの並び: 歩く、座るを先に、そのモデルだけの動きは後に */
const order=c=>Object.fromEntries([...['walk','sit','look','raise','bow','think','wave','hip','stand'].filter(k=>k in c),...Object.keys(c)].map(k=>[k,c[k]]));
/** base=作り込んだ版の SET、values=数式の値、glasses=glasses.js の部品(24種の眼鏡) */
export function formSet(THREE,base,values,glasses){values.pose={pose:'a',...values.pose};const id=base.id,map=MAP[id],mat0={...base.mats},S0={...base,id:id+'_f'};
 const PS=pageSet(THREE,{...base},values,{map,glasses}),facep=Object.keys(base.face?.parts||{}).map(Number),used={},at={};
 // 顔の上の番号(目、口など)は、頭の部品と一緒に扱う
 const isFace=p=>['face','iris','eyewhite','lash','mouth'].includes(p.mat)&&p.n!=map.head[1];
 for(const k in map){if(k=='FALL')continue;const[m,n]=map[k];used[n]=m;const o=/^own\.(\w+)/.exec(k),g=o?['own.'+o[1]]:GR[k]||(W[k]?['wear/'+W[k]]:null);if(g)at[n]=[...new Set([...(at[n]||[]),...g])]}
 for(const n of base.glassNo)used[n]=base.parts.find(p=>p.n==n).mat,at[n]=['glasses'];
 const cut=q=>{const{sub,...r}=q;return r},parts=[];for(const p of base.parts){if(isFace(p)){at[p.n]=faceOf(p.name);parts.push(cut({...p,mat:'face'}))}else if(used[p.n])parts.push(cut({...p,mat:used[p.n]}))}
 const heads={};for(const n in used)if(!parts.some(p=>p.n==n)&&NEW[n]){const[name,cls,,h]=NEW[n],m=used[n];parts.push({n:+n,name,cls:base.colors[cls]?cls:Object.keys(base.colors).find(c=>/布/.test(c)),stuff:'数式で足した部位',mat:m,at:[0,1,.1],dir:[0,0,1]});(heads[h]??=[]).push(+n);}
 parts.sort((a,b)=>a.n-b.n);const has=new Set(parts.map(p=>p.n)),face1=map.head[1],fn=parts.filter(p=>p.mat=='face').map(p=>p.n);
 const hairNo=map.hairBack[1],armNo=map.hands[1],groups=[];for(const g of base.groups){if(!g[1]){groups.push(g);continue}let ns=g[1].filter(n=>has.has(n));if(ns.includes(hairNo))ns=ns.concat(heads['髪']||[]);if(ns.includes(armNo))ns=ns.concat(heads['肌']||[]);if(ns.length)groups.push([g[0],ns])}
 if(heads['足した服']){const i=groups.findIndex(g=>g[0]=='このモデル専用');groups.splice(i<0?groups.length:i,0,['ほかの服と小物',heads['足した服']])}
 const mats={...mat0},matNames={...base.matNames};for(const p of parts){mats[p.mat]??=KIND[p.mat]||'plain';matNames[p.mat]??=NAME[p.mat]||p.name}
 mats.hair=['hair',{rg:values.hair?.ring??.7}];mats.hairin='hair'; // 天使の輪は、数式の値ではなく髪の質感で描く
 const regions=[[face1,...fn.filter(n=>n!=face1)]],gl=base.glassNo;for(const p of parts)if(p.mat!='face'&&!gl.includes(p.n))regions.push([p.n]);regions.push([gl[0],gl[1],gl[2]],[gl[3]]);
 const P=base.physics||{},sk=map.bottom[1],drop=new Set(['glb','compare','physics']);
 const out={...S0,...PS,id:id+'_f',name:base.name,base:id,glb:undefined,compare:0,head:'head',align:base.alignForm,mats,matNames,parts,groups,regions,glasses:{id:'now',on:1,p:{},m:1},glassNo:gl,ownGlasses:0,hairK:0,weave:base.weave,inner:[],face:undefined,lines:(r,m)=>lines(r,m,n=>map[n]?.[1]??(n=='lens'?gl[3]:/^glass/.test(n)?gl[0]:/^own\./.test(n)?map[n]?.[1]??0:0)),clips:order(PS.clips),
  tabs:base.tabs.map(t=>({...t,pins:t.pins.filter(p=>has.has(p[0]))})),
  physics:{sim:1,hair:{name:'髪',what:'髪',mats:['hair','hairin','flower','core','leaf']},skirt:{name:'スカート',what:'スカートや服のすそ',mats:[used[sk]].filter(m=>m!='coat'),parts:[...new Set(['bottom','stripe','waistband','lining','top'].map(k=>map[k]?.[1]).filter(n=>n&&at[n]?.includes('wear/bottom')))]}},
  form:{values,at,all:['body','place','face','nose','eye','mouth','hair/all','hair/back','hair/sides','hair/tail','hair/in','area.bangs','area.left','area.right','area.rear','area.tail','wear/top','wear/sash','wear/outer','wear/bottom','wear/legs','wear/shoes','wear/neck','wear/seam','items','flower','glasses',...(values.parts||[]).map(p=>'own.'+p.id),'auto','pose'],hide:['body.bust','hair.ring'],hair:['hair/all','hair/back','hair/sides','hair/tail','hair/in']}};
 return out}
