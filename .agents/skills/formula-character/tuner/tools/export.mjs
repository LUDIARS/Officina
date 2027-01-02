#!/usr/bin/env node
// 手元の「モデル調整ツール」のページから、この folder へ書き出す。
//   node tools/export.mjs 元のフォルダ [--out 出す先] [--check]
// 決まり:
//  - 出すのは TAKE に名前を書いた物だけ。元に知らないファイルがあれば、止まる。足すか除くかを人が決めて、TAKE か SKIP に1行足す。
//  - KEEP は、ここで書いた物が正本。元に同じ名前があっても写さない。
//  - RULES の置き換えは、書いた回数ちょうどでなければ止まる。元が変わったのに気づかずに出さないため。
//  - 画像に付いた情報(撮影場所、作った道具の名前など)は、画素に触らずに外す。
//  - 最後に tools/names.mjs で、入れてはいけない言葉を探す。1つでもあれば失敗で終わる。
import {readdir,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {dirname,join,relative,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {bare} from './images.mjs';
import {scan} from './names.mjs';

const here=dirname(fileURLToPath(import.meta.url)),HOME=resolve(here,'..');
const js=n=>n.split(' ').map(f=>f+'.js');
/** 出す物 */
export const TAKE=new Set([...js('app backdrop bg bgpane bgscene campane campose clay comic compare conemarch diff ergopane face facekeys faceover fig figout form formlines formpane formset gem2_src gem_src glasses glassespane glbout glsl450 hair hairpane hanga keepsrc knobs lab lens lenscone lensfix line look marks model oil paint pbr pencil photo physcam prep ready real retro sdf sdfgl sdflight sdflow sdfpane sdfshare sduse shade shape shapepane size sizepane split stage state store styles sumi talk talkpane tone toon twin warm water wide wire world worldbake worldgeo worldgl worldgrab worldkeep worldload worldpane worldsdf worldsh'),
 'index.html','glasses.png','formula/face_three.js','formula/page_model.js','formula/page_parts.js',
 ...['banko','stargazer','courier'].map(m=>`models/${m}/set.js`),
 ...['day','desk','dusk','forest','night','plain','room'].map(b=>`bg/${b}.jpg`),
 ...['cyc','park','room','street',...'ball bench board chair cone crate cube desk fence lamp light plant stage step stool tree'.split(' ').map(p=>'p_'+p)].map(b=>`bg3/${b}.jpg`),
 ...['front','side','back','face','hand'].flatMap(v=>[`sheet/${v}.jpg`,`sheet/${v}_map.jpg`]),
 ...['stargazer','courier'].flatMap(m=>['front','side','back'].flatMap(v=>[`models/${m}/sheet/${v}.jpg`,`models/${m}/sheet/${v}_map.jpg`])),
 'formula/models/banko.json']);
/** 出さない物と、その理由 */
export const SKIP=[
 [/^cel\.js$/,'ここの cel.js が正本(KEEP)'],
 [/^physics\//,'形を作り込んだ版だけが使う物理。髪とスカートの揺れは formkit の計算を使う'],
 [/(^|\/)model\.glb$/,'形を作り込んだ版。数式版だけで動くので入れない'],
 [/^models\/banko\/brooch\.json$/,'形を作り込んだ版だけが使う。数式版の値の中に同じ物がある'],
 [/^formula\/formkit\//,'この repository の scripts/formkit を使う'],
 [/^formula\/models\/(stargazer|courier)\.json$/,'example/ の同じ名前の物を使う'],
 [/^(package\.json|[^/]+\.md)$/,'ここの package.json と README.md を使う'],
];
/** ここで書いた物が正本。写しもしないし、消しもしない */
export const KEEP=new Set(['cel.js','README.md','PROVENANCE.md','serve.mjs','package.json']);
/** 出す先の名前を変える物 */
export const PLACE=f=>f.replace(/^sheet\//,'models/banko/sheet/').replace(/^formula\/models\/banko\.json$/,'models/banko/values.json');
/** [元のファイル, 探す物, 置き換える物, 回数] */
export const RULES=[
 // formkit は1つだけ
 ['form.js',/\.\/formula\/formkit\//g,'../scripts/formkit/',2],
 ['formlines.js',/\.\/formula\/formkit\//g,'../scripts/formkit/',4],
 ['sdf.js',/\.\/formula\/formkit\//g,'../scripts/formkit/',1],
 ['warm.js',/\.\/formula\/formkit\//g,'../scripts/formkit/',1],
 ['size.js',/\.\/formula\/formkit\//g,'../scripts/formkit/',1],
 ['size.js',`fetch('formula/formkit/'+f)`,`fetch('../scripts/formkit/'+f)`,1],
 ['formula/face_three.js',/\.\/formkit\//g,'../../scripts/formkit/',5],
 ['formula/page_model.js',/\.\/formkit\//g,'../../scripts/formkit/',5],
 ['formula/page_parts.js',/\.\/formkit\//g,'../../scripts/formkit/',1],
 ['app.js',/\.\/formula\/formkit\//g,'../scripts/formkit/',1],
 ['facekeys.js',/\.\/formula\/formkit\//g,'../scripts/formkit/',2],
 ['lensfix.js',/\.\/formula\/formkit\//g,'../scripts/formkit/',1],
 // モデルは数式版の3体
 ['model.js',`'formula/models/banko.json'`,`'models/banko/values.json'`,1],
 ['model.js',`'formula/models/stargazer.json'`,`'../example/stargazer.json'`,1],
 ['model.js',`'formula/models/courier.json'`,`'../example/courier.json'`,1],
 ['model.js',/,\n \{id:'banko',name:[^\n]*\n \{id:'stargazer',name:[^\n]*\n \{id:'courier',name:[^\n]*\];/g,'];',1],
 ['model.js',/^\/\/ 数式版\(id が _f で終わる\)は[^\n]*\n/gm,`// ここにあるのは数式版(id が _f で終わる)だけ。models/名前/set.js の番号と質感に、formset.js で形の計算を差し込む。\n`,1],
 ['app.js',`other:[()=>sim()?'作り込んだ版':'数式版',()=>true]`,`other:[()=>sim()?'作り込んだ版':'数式版',()=>MODELS.some(m=>m.id==otherOf(SET.id))]`,1],
 ['app.js','box.replaceChildren(el(\'h2\',{textContent:\'モデル\'}),pick,ver,','box.replaceChildren(el(\'h2\',{textContent:\'モデル\'}),pick,...(MODELS.some(m=>!m.of)?[ver]:[]),',1],
 ['size.js','return+r.headers.get(\'content-length\')||null}','return r.ok&&+r.headers.get(\'content-length\')||null}',1],
 // 形を作り込んだ版の物理は持たない
 ['app.js',/import\('\.\/physics\/[a-z]+\.js'\)/g,`Promise.reject(Error('no physics'))`,1],
 ['app.js',/(`\$\{P\.name\}の) [A-Z][a-z] (の物理`)/g,(_,a)=>a+'物理`',1],
 ['stage.js',/kit = \{mod:[a-z]+\.js, setup:/g,'kit = {mod:物理の部品, setup:',1],
 // ページの中の Claude に頼む欄は、頼める所で開いた時だけ
 ['app.js',`$('#talkb').onclick=`,`$('#talkb').hidden=!globalThis.claude?.use;$('#talkb').onclick=`,1],
 ['index.html',/<meta name="claude:search"[^>]*>\n/g,'',1],
 // 名前
 ['state.js',/作り込んだバン.だけ/g,'作り込んだ少女Vだけ',1],
 ['formula/page_parts.js',/バン.の質感/g,'少女Vの質感',1],
 // Ergo へ書き出す: claude.ai の外では、ブラウザのふつうの保存を使う
 ['ergopane.js',`let D=null,asked=false`,`const LOCAL={async save({filename,data}){const a=document.createElement('a'),u=URL.createObjectURL(data);a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000)}};\nlet D=null,asked=false`,1],
 ['ergopane.js',`D=await globalThis.claude?.use?.('downloads')??null`,`D=globalThis.claude?.use?await globalThis.claude.use('downloads')??null:LOCAL`,1],
 ['ergopane.js','（.fig。数式版で7〜11 MB、作り込んだ版で40 MB ほど）','（.fig。7〜11 MB）',1],
 ['ergopane.js','数式版なら、口、まばたき、目線も','口、まばたき、目線も',1],
 ['figout.js','使い方と形式の説明は「ergo-settings/説明.md」。','形式の説明は、読む側の LUDIARS/ergo の ergo_figure にある。',1],
 // 読み込んだ3Dのファイル: claude.ai の外では、このブラウザの中にだけ残る
 ['worldkeep.js',`if(!store)why='この表示ではページに残せません。';`,`if(!store)why='';`,1],
 ['worldpane.js','中身はあなただけが見られるこのページの中に置き、外へは送りません。','中身はこのページかこのブラウザの中にだけ置き、外へは送りません。',1],
 // ここに無い道具の名前
 ['gem_src.js','page-tools/gem_build.py が作る。手で直さない。','手で直さない。',1],
 ['gem2_src.js','(凹凸を測る/式/ の .glsl から注記を落とした物)','(出典は PROVENANCE.md)',1],
 // cel.js の部品の名前と番号
 ['real.js',/voronoiLeather/g,'cellsAt',4],
 ['real.js',/PROC==10/g,'PROC==3',4],
 ['real.js',/PROC==11/g,'PROC==4',2],
];
/** モデルの設定: 数式版が使わない物を外し、場所を直す */
const setText=(f,t)=>{const at=t.indexOf('export const SET='),set=JSON.parse(t.slice(at+17).trim().replace(/;$/,''));delete set.glb;delete set.physics;delete set.compare;delete set.hairK;
 delete set.form;  // 形の値は数式のファイルにある
 set.sheets=`models/${set.id}/sheet/`;
 const one=(k,v)=>Array.isArray(v)&&v.length&&typeof v[0]=='object'?`"${k}":[\n${v.map(x=>' '+JSON.stringify(x)).join(',\n')}]`:`"${k}":${JSON.stringify(v)}`;
 return`// ${set.name}の設定: 部位の番号と名前、三面図の印、色分け、素材の最初の質感、出す項目。tools/export.mjs が書く\nexport const SET={\n${Object.entries(set).map(([k,v])=>one(k,v)).join(',\n')}};\n`};

const walk=async(d,b=d)=>(await Promise.all((await readdir(d,{withFileTypes:true})).map(e=>e.isDirectory()?walk(join(d,e.name),b):[relative(b,join(d,e.name)).replace(/\\/g,'/')]))).flat();
/** 元のフォルダ → Map(出す名前, 中身) */
export async function collect(from){const all=(await walk(from)).sort(),out=new Map(),errs=[],seen=new Set();
 for(const f of all){if(SKIP.some(([r])=>r.test(f)))continue;if(!TAKE.has(f)){errs.push(`知らないファイル: ${f}(TAKE か SKIP に足す)`);continue}seen.add(f);
  let b=await readFile(join(from,f));
  if(/\.(jpg|png)$/.test(f))b=bare(b);
  else{let t=b.toString('utf8').replace(/\r\n/g,'\n');for(const[g,a,z,n]of RULES){if(g!=f)continue;let c=0;t=typeof a=='string'?t.split(a).map((x,i)=>(i&&c++,x)).join(z):t.replace(a,(...m)=>{c++;return typeof z=='function'?z(...m):z});if(c!=n)errs.push(`置き換えの回数が違う: ${f} ${a} ${c}回(決まりは${n}回)`)}
   if(/^models\/\w+\/set\.js$/.test(f))t=setText(f,t);b=Buffer.from(t)}
  out.set(PLACE(f),b)}
 for(const f of TAKE)if(!seen.has(f))errs.push(`元に無い: ${f}`);
 return{out,errs,all}}
/** 元の formkit と、ここの formkit の違い */
export async function formkits(from){const a=join(from,'formula/formkit'),b=resolve(HOME,'../scripts/formkit'),A=await walk(a).catch(()=>[]),B=await walk(b),eq=[],ne=[];
 for(const f of A)if(B.includes(f))((await readFile(join(a,f),'utf8')).replace(/\r\n/g,'\n')==(await readFile(join(b,f),'utf8')).replace(/\r\n/g,'\n')?eq:ne).push(f);
 return{同じ:eq,違う:ne,元だけ:A.filter(f=>!B.includes(f)),ここだけ:B.filter(f=>!A.includes(f))}}

if(process.argv[1]&&import.meta.url==pathToFileURL(resolve(process.argv[1])).href){
 const arg=process.argv.slice(2),check=arg.includes('--check'),k=arg.indexOf('--out'),to=k<0?HOME:resolve(arg[k+1]),from=arg.find((a,i)=>!a.startsWith('--')&&i!=k+1||(k<0&&!a.startsWith('--')));
 if(!from){console.error('使い方: node tools/export.mjs 元のフォルダ [--out 出す先] [--check]');process.exit(2)}
 const{out,errs}=await collect(resolve(from));
 const bad=[...out].flatMap(([f,b])=>scan(f,b));for(const x of bad)errs.push(`入れてはいけない言葉: ${x}`);
 if(errs.length){console.error(errs.join('\n'));console.error('\n何も書きませんでした');process.exit(1)}
 if(check){let n=0;for(const[f,b]of out){const c=await readFile(join(to,f)).catch(()=>null);if(!c||!c.equals(b)){n++;console.log('違う: '+f)}}console.log(n?`${n} ファイルが違います`:'同じです')}
 else{ // 前に書き出して、もう元に無い物を消す。KEEP と tools/ は残す
  const old=(await walk(to).catch(()=>[])).filter(f=>!KEEP.has(f)&&!f.startsWith('tools/')&&!out.has(f));for(const f of old)await rm(join(to,f));
  for(const[f,b]of out){await mkdir(dirname(join(to,f)),{recursive:true});await writeFile(join(to,f),b)}
  console.log(`${out.size} ファイル、${[...out.values()].reduce((s,b)=>s+b.length,0)} バイトを書きました${old.length?`。消した物: ${old.join(', ')}`:''}`)}
 for(const[n,l]of Object.entries(await formkits(resolve(from))))console.log(`formkit ${n}: ${l.join(' ')||'なし'}`);
}
