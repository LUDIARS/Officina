// 「変わった項目」: 2つの値を比べて、[場所, 項目, 前, 今, 部位の番号, 欄] の列にする。画面には触らない。
import {SET,REG,byN,PARTS0} from './model.js';
import {KINDS,isHairKind} from './real.js';
import {LINE_P,LINE_IN} from './line.js';
import {HAIR_P} from './hair.js';
import {SH_P,SH_CAST,SH_TWO,SH_PEN,SH_RED,WAYS} from './shade.js';
import {STYLES,NEW} from './styles.js';
import {EYE_P,MOUTH_P,COL,BLUSH} from './shape.js';
import {STY,lookOf,shadeAt,lineAt,hwLook,hwShade,hwLine,PH_P,PHG} from './state.js';
import {BG0,BG_P,SCENES,isBg} from './bg.js';
import {isWorld,wDiff} from './world.js';
import {SD0,SD_P,sdNow} from './sdf.js';
import {USES,useOf} from './sduse.js';
import {CAM0,FITS,AF,SCALE,isCam,highOf} from './campose.js';
import {ready,items,value,home,touched} from './form.js';
const num=(v,s)=>typeof v=='number'?String(Math.round(v*(s>=1?1:100))/(s>=1?1:100)):v===true?'あり':v===false?'なし':v===''||v===undefined||v===null?'元のまま':String(v),yes=v=>v?'あり':'なし';
/** 部位の値: セミリアルの全体の値だけは持たない */
const noR=({real,...o})=>o;
const SH=[...SH_P.cel,...SH_P.toon,...SH_P.real,...SH_CAST,...SH_TWO,...SH_PEN,SH_RED],find=(L,k)=>L.find(r=>r[0]==k);
/** stys: 塗りごとの項目の表(app.js の STY_P)、glass: 眼鏡の id → 名前 */
export function changes(a,b,{stys,glass=x=>x,worn=s=>s.s.glasses.on}){const out=[],add=(where,name,x,y,n=0,tab='mat')=>{if(x!==y)out.push([where,name,x,y,n,tab])};
 const style=(w,x,y,n)=>{for(const e of['cel','toon','real',...NEW])for(const k in y[e]||{})if(x[e]&&x[e][k]!==y[e][k]){const r=find([...stys[e]||[],...STYLES[e].own||[],...STYLES[e].C||[]],k);add(w,r?`${STY[e]} ${r[1]}`:k=='weave'?'布目':k=='color'?'白黒とカラー':k,v0(x[e][k],r),v0(y[e][k],r),n)}},v0=(v,r)=>typeof v=='string'?v||'自動':v===-1&&r?.[2]>=0?'最初の値':num(v,r?.[4]);
 const shade=(w,x,y,n)=>{for(const e of['cel','toon','real',...NEW])for(const k in y[e])if(x[e][k]!==y[e][k]){const r=find(SH,k),f=v=>k=='way'?WAYS.find(q=>q[0]==v)?.[1]:k=='two'?(v?'2影まで':'1影だけ'):/^col/.test(k)?v||'元のまま':num(v,r?.[4]);add(w,`影（${STY[e]}） ${k=='way'?'付け方':k=='two'?'段数':k=='col'?'影の色':k=='col2'?'2影の色':r?.[1]||k}`,f(x[e][k]),f(y[e][k]),n,'shade')}};
 const line=(w,x,y,n)=>{for(const k in y)if(x[k]!==y[k]){const r=find(LINE_P,k),q=find(LINE_IN,k);add(w,k=='out'?'外側の線':k=='inn'?'内側の線':k=='fix'?'線の色の決め方':k=='col'?'線の色':r?`外側の線 ${r[1]}`:`内側の線 ${q?.[1]||k}`,k=='out'||k=='inn'?yes(x[k]):k=='fix'?(x[k]?'固定の色':'部位の色に合わせる'):num(x[k],.01),k=='out'||k=='inn'?yes(y[k]):k=='fix'?(y[k]?'固定の色':'部位の色に合わせる'):num(y[k],.01),n,'line')}};
 // 形(数式)
 if(SET.form&&ready()){const G=SET.form.all||[...new Set(Object.values(SET.form.at).flat())],seen=new Set();for(const g of G){if(g.startsWith('area.')&&!touched(a.m,g).length&&!touched(b.m,g).length)continue;const r=home(g),I=new Map();for(const x of[a.m,b.m])for(const i of items(x,g)?.items||[])I.set(i.k,i);const name=(items(b.m,g)||items(a.m,g))?.name;
   for(const i of I.values()){const id=r+'.'+i.k;if(seen.has(id))continue;let x,y;try{x=value(a.m,g,i.k);y=value(b.m,g,i.k)}catch{continue}if(x===y||(typeof x=='number'&&typeof y=='number'&&Math.abs(x-y)<1e-6))continue;seen.add(id);const f=v=>i.t=='c'?i.v[v]??String(v):i.t=='b'?yes(v):i.t=='col'?v||'元のまま':i.pc?Math.round(v*100)+'%':i.f?Math.round(v*i.f*10)/10+(i.unit||''):Math.round(v*1000)/1000+(i.unit||'');const n=SET.form.hair?.includes(g)?-1:Object.entries(SET.form.at).find(([,L])=>L.includes(g))?.[0];add(name,i.l,f(x),f(y),+n||0,'shape')}}
  const K=new Set([...Object.keys(a.m),...Object.keys(b.m)].filter(k=>k.startsWith('lock.'))),J=q=>!q?'なし':q.off?'消した':'あり',hn=+(Object.entries(SET.form.at).find(([,L])=>L.includes('area.rear'))?.[0]||0);let c=0;for(const k of K)if(JSON.stringify(a.m[k])!==JSON.stringify(b.m[k])){const x=J(a.m[k]),y=J(b.m[k]);add('髪の細部',`束の変更 ${++c}`,x,x==y?'別の値':y,hn,'shape')}}
 // 眼鏡、目と口
 {const x=a.s.glasses,y=b.s.glasses,n=SET.glassNo[0];{add('眼鏡','掛け外し',worn(a)?'掛ける':'外す',worn(b)?'掛ける':'外す',n,'shape');add('眼鏡','形',glass(x.id),glass(y.id),n,'shape');if(x.id==y.id)for(const k of new Set([...Object.keys(x.p),...Object.keys(y.p)]))add('眼鏡',glass(k,1),num(x.p[k],.01),num(y.p[k],.01),n,'shape')}}
 if(SET.face){const x=a.s.face,y=b.s.face,L=[...Object.values(EYE_P).flat(),...Object.values(MOUTH_P).flat(),...Object.values(COL).flat(),BLUSH],nm=k=>L.find(r=>r[0]==k)?.[1]||k,no=w=>+(Object.entries(SET.face.parts).find(([,v])=>v[0]==w)?.[0]||0),walk=(w,p,q,n)=>{for(const k in q||{})if(q[k]&&typeof q[k]=='object')walk(w,p?.[k]||{},q[k],n);else add(w,nm(k),num(p?.[k],.01),num(q[k],.01),n,'shape')};for(const k in y)walk(k=='m'?'口':'目',x[k]&&typeof x[k]=='object'?x[k]:{[k]:x[k]},y[k]&&typeof y[k]=='object'?y[k]:{[k]:y[k]},no(k=='m'?'mouth':'eye'))}
 // 全体
 add('全体','塗り',STY[a.g.style],STY[b.g.style]);style('全体',a.g,b.g,0);{const d=PARTS0.hair||{};for(const r of HAIR_P){const k=r[0],x=a.hq?.[k]??d[k],y=b.hq?.[k]??d[k];add('髪全体',r[1]+(r[6]=='c'?'（セル塗り）':r[6]=='t'?'（漫画調）':''),num(x,r[4]),num(y,r[4]),-1)}
  const A=a.hw||{},B=b.hw||{},W='髪全体';if(A.mat||B.mat){const x=hwLook(a),y=hwLook(b);add(W,'塗りの個別',yes(A.mat),yes(B.mat),-1);add(W,'塗り',STY[x.style],STY[y.style],-1);style(W,noR(x),noR(y),-1);add(W,'実写の強さ',num(x.mix,.01),num(y.mix,.01),-1);add(W,'色',x.color||'元の色',y.color||'元の色',-1)}if(A.shade||B.shade){add(W,'影の個別',yes(A.shade),yes(B.shade),-1,'shade');shade(W,hwShade(a),hwShade(b),-1)}if(A.line||B.line){add(W,'輪郭線の個別',yes(A.line),yes(B.line),-1,'line');line(W,hwLine(a),hwLine(b),-1)}}add('全体','光の左右',num(a.g.az,1),num(b.g.az,1),0,'shade');add('全体','光の高さ',num(a.g.el,1),num(b.g.el,1),0,'shade');shade('全体',a.h,b.h,0);line('全体',a.l.g,b.l.g,0);
 // SDF の AO と影
 {const B=q=>({...sdNow(q),...Object.fromEntries(USES.map(u=>[u.k,useOf(q,u)]))}),x=B(a.sd),y=B(b.sd),P=Object.values(SD_P).flat(),f={ao:v=>yes(v),env:v=>yes(v),tr:v=>yes(v),lf:v=>yes(v),sh:v=>['なし','今の影に足す','今の影の代わり'][v],q:v=>['粗い','標準','細かい'][v],lr:v=>v?v+'p':'全画素'},N={ao:'SDF の AO',sh:'SDF の影',q:'SDF の細かさ',lr:'SDF を計算する解像度',env:'SDF の環境光と照り返し',tr:'SDF の透け',lf:'SDF のレンズの採光'};for(const k in SD0){if(k=='pk')continue;const r=P.find(r=>r[0]==k);add('全体',r?'SDF '+r[1]:N[k],r?num(x[k],r[4]):f[k](x[k]),r?num(y[k],r[4]):f[k](y[k]),0,'')}}
 // カメラ
 {const x=isCam(a.c)?a.c:null,y=isCam(b.c)?b.c:null,d=v=>(Math.round(v*100)/100)+'',W=(n,f)=>add('カメラ',n,f(x),f(y),0,'cam');if(x||y){add('カメラ','種類',x?'写真のカメラ':'今までの見え方',y?'写真のカメラ':'今までの見え方',0,'cam');if(x&&y){W('焦点距離',c=>d(c.focalLength)+' mm');W('センサー',c=>`${d(c.sensorX)} × ${d(c.sensorY)} mm`);W('画面との合わせ方',c=>FITS[c.gateFit]);W('距離',c=>d(c.dist)+' m');W('高さ',c=>d(highOf(c))+' m');W('左右の向き',c=>Math.round(c.yaw)+'度');W('上下の向き',c=>Math.round(c.pitch)+'度');W('傾き',c=>Math.round(c.roll)+'度');W('左右のずらし',c=>d(c.shiftX));W('上下のずらし',c=>d(c.shiftY));W('f値',c=>'f/'+d(c.aperture));W('ピント',c=>c.af?AF[c.af]:d(c.focusDistance)+' m');W('大きさの見立て',c=>SCALE[c.scale]);W('明るさ',c=>c.ae?'いつもの明るさ':`1/${Math.round(1/c.shutter)}秒、ISO ${c.iso}`);W('露出の補正',c=>d(c.compensation)+' 段');W('羽根の数',c=>c.bladeCount+' 枚');W('丸く開く f値',c=>'f/'+d(c.curvatureMin));W('角が全部出る f値',c=>'f/'+d(c.curvatureMax));W('端の丸ぼけの欠け',c=>d(c.barrelClipping));W('横長レンズ',c=>d(c.anamorphism))}}}
 // 3Dの背景と小物
 if(isWorld(a.w)||isWorld(b.w))for(const[n,x,y]of wDiff(a.w,b.w))add('3Dの背景と小物',n,x,y,0,'bg');
 // 背景
 {const x=isBg(a.b)?a.b:null,y=isBg(b.b)?b.b:null,f=q=>!q?'なし':q.k=='img'?'手持ちの画像':SCENES[q.k].name,P=Object.values(BG_P).flat(),C={col:'無地の色',kc:'光の色',sc:'影の色'};if(x||y){add('背景','背景',f(x),f(y),0,'bg');if(x&&y){if(x.k=='img'&&y.k=='img')add('背景','画像',x.img==y.img?'同じ画像':'前の画像',x.img==y.img?'同じ画像':'別の画像',0,'bg');for(const k in BG0){const r=P.find(r=>r[0]==k);if(r)add('背景',r[1],num(x[k],r[4]),num(y[k],r[4]),0,'bg');else if(C[k])add('背景',C[k],x[k]||'背景に合わせる',y[k]||'背景に合わせる',0,'bg')}}}}
 // 個別の部位
 const keys=f=>[...new Set([...Object.keys(f(a)),...Object.keys(f(b))])].filter(r=>REG[r]).sort((x,y)=>x-y),nm=r=>`${r} ${byN[r].name}`;
 for(const r of keys(s=>s.o)){const x=lookOf(a,r),y=lookOf(b,r),w=nm(r);add(w,'個別の質感',yes(a.o[r]),yes(b.o[r]),+r);add(w,'塗り',STY[x.style],STY[y.style],+r);style(w,noR(x),noR(y),+r);add(w,'質感の種類',KINDS[x.q.kind].name,KINDS[y.q.kind].name,+r);add(w,'実写の強さ',num(x.q.mix,.01),num(y.q.mix,.01),+r);add(w,'色',x.q.color||'元の色',y.q.color||'元の色',+r);if(x.q.kind==y.q.kind||isHairKind(x.q.kind)&&isHairKind(y.q.kind))for(const p of KINDS[y.q.kind].p)add(w,p[1],num(x.q[p[0]]??0,p[4]),num(y.q[p[0]]??0,p[4]),+r)}
 for(const r of keys(s=>s.ho)){add(nm(r),'個別の影',yes(a.ho[r]),yes(b.ho[r]),+r,'shade');shade(nm(r),shadeAt(a,r),shadeAt(b,r),+r)}
 for(const r of keys(s=>s.l.o)){add(nm(r),'個別の輪郭線',yes(a.l.o[r]),yes(b.l.o[r]),+r,'line');line(nm(r),lineAt(a,r),lineAt(b,r),+r)}
 if(SET.physics)for(const k of PHG){const P=SET.physics[k];if(!P)continue;const x=a.ph[k],y=b.ph[k],f=v=>['作った揺れ','入','揺れなし'][v];add(`${P.name}の揺れ`,'切り替え',f(x.on),f(y.on),0,'phys');for(const[q,n]of PH_P)add(`${P.name}の揺れ`,n,num(x[q],.01),num(y[q],.01),0,'phys')}
 return out}
