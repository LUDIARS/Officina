#!/usr/bin/env node
// 公開してはいけない言葉が、ファイルの中身、名前、コミット文に混ざっていないかを探す。
//   node tools/names.mjs                    この folder を調べる
//   node tools/names.mjs ファイル…           そのファイルを調べる
//   git log -1 --format=%B | node tools/names.mjs -
//   node tools/names.mjs --add < 言葉の表    言葉(1行に1つ)を印にして names.json に足す
// この folder は公開なので、言葉そのものは書かない。names.json にあるのは [字数, 速く探すための印, 確かめるための印] だけ。
// 大文字と小文字、全角と半角は同じとみなす。見つけた時も、言葉は出さずに、何番の印がどこに何回あったかだけを言う。
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {dirname,join,resolve,relative} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url)),LIST=join(here,'names.json');
const flat=s=>s.normalize('NFKC').toLowerCase(),B=257,mul=Math.imul;
const quick=s=>{let h=0;for(let i=0;i<s.length;i++)h=mul(h,B)+s.charCodeAt(i)|0;return h&0xFFFF};
const sure=s=>createHash('sha256').update('officina-tuner:'+s).digest('hex').slice(0,24);
const list=()=>JSON.parse(readFileSync(LIST,'utf8'));
/** 形で分かる物。これは書いてよい */
const SHAPES=[['メールの宛先',/(?<![a-z0-9._+-])(?!noreply@)[a-z0-9._+-]{2,}@(?!types\/)[a-z0-9-]+\.[a-z]{2,}/gi],['手元の場所',/(?<![\w.])\/(mnt|home|root|Users)\/[\w.-]+/g],['鍵',/-----BEGIN [A-Z ]*PRIVATE KEY|\b(sk-[a-z]{2,}|gh[pousr]_|github_pat_|xox[abp]-|AKIA)[A-Za-z0-9_-]{12,}/g],['会話やページの番号',/\b(cmsg|cse|chan|session)_[0-9A-Za-z]{12,}|claude\.ai\/(artifact|chat|code|share)[/\w-]*/g]];
/** 名前と中身を調べる → 見つけた物の説明の列 */
export function scan(name,body){const out=[],b=Buffer.isBuffer(body)?body:Buffer.from(body),bin=b.subarray(0,8000).includes(0),L=list(),by=new Map();L.forEach(([n,q,s],i)=>by.set(n,[...(by.get(n)||[]),[q,s,i]]));
 const texts=bin?[['中身',b.toString('latin1')]]:[['中身',b.toString('utf8')]];texts.push(['名前',name]);
 for(const[where,raw]of texts){const t=flat(raw);
  for(const[n,W]of by){if(t.length<n)continue;const Q=new Set(W.map(w=>w[0])),hit={};let h=0,p=1;for(let i=1;i<n;i++)p=mul(p,B);
   for(let i=0;i<t.length;i++){if(i>=n)h=h-mul(t.charCodeAt(i-n),p)|0;h=mul(h,B)+t.charCodeAt(i)|0;if(i<n-1||!Q.has(h&0xFFFF))continue;const s=sure(t.slice(i-n+1,i+1));for(const[,z,k]of W)if(z==s)(hit[k]??=[]).push(t.slice(0,i).split('\n').length)}
   for(const k in hit)out.push(`${name} の${where}: 印 ${k} 番が ${hit[k].length} 回(${bin?'画像など':hit[k].slice(0,5).join(', ')+' 行目'})`)}
  if(!bin||where=='名前')for(const[n,r]of SHAPES){const m=raw.match(r);if(m)out.push(`${name} の${where}: ${n} ${m.length} 回`)}}
 return out}
const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(d,e.name)):[join(d,e.name)]);
if(process.argv[1]&&import.meta.url==pathToFileURL(resolve(process.argv[1])).href){const a=process.argv.slice(2);
 if(a[0]=='--add'){const L=list(),had=new Set(L.map(x=>x[2]));for(const w of readFileSync(0,'utf8').split('\n').map(flat).filter(Boolean)){if(w.length<4)throw Error('4字より短い言葉は、ほかの言葉に当たるので足せない');const s=sure(w);if(!had.has(s))L.push([w.length,quick(w),s]),had.add(s)}L.sort((x,y)=>x[2]<y[2]?-1:1);writeFileSync(LIST,'[\n'+L.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');console.log(L.length+' 個の印')}
 else{const bad=a[0]=='-'?scan('入力',readFileSync(0)):(a.length?a.map(f=>resolve(f)):walk(resolve(here,'..'))).flatMap(f=>scan(relative(process.cwd(),f).replace(/^(\.\.\/)+/,''),readFileSync(f)));
  if(bad.length){console.error(bad.join('\n'));process.exit(1)}console.log('0 件')}}
