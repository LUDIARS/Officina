#!/usr/bin/env node
// モデル調整ツールを手元で開くための、小さな配信。入れる物は無い(Node 18 以上)。
//   node .agents/skills/formula-character/tuner/serve.mjs [番号]
// 見せるのは formula-character の中だけ。この機械の中からしか開けない。
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {dirname,extname,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const TYPE={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.md':'text/plain; charset=utf-8'};
export const server=()=>createServer(async(q,r)=>{const end=(c,t='')=>{r.writeHead(c,{'content-type':'text/plain; charset=utf-8'});r.end(t)};
 try{if(q.method!='GET'&&q.method!='HEAD')return end(405);
  const p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p=='/'){r.writeHead(302,{location:'/tuner/'});return r.end()}
  const f=resolve(ROOT,'.'+p+(p.endsWith('/')?'index.html':''));if(!f.startsWith(ROOT+sep)||!TYPE[extname(f)]||!(await stat(f)).isFile())return end(404,'ありません');
  const b=await readFile(f);r.writeHead(200,{'content-type':TYPE[extname(f)],'content-length':b.length,'cache-control':'no-cache'});r.end(q.method=='HEAD'?undefined:b)}
 catch(e){end(e.code=='ENOENT'||e.code=='ENOTDIR'?404:400,'ありません')}});
if(process.argv[1]&&import.meta.url==pathToFileURL(resolve(process.argv[1])).href){const port=+(process.argv[2]??8123);
 server().on('error',e=>{console.error(e.code=='EADDRINUSE'?`${port} 番は使われています。別の番号を付けてください: node serve.mjs ${port+1}`:e.message);process.exit(1)}).listen(port,'127.0.0.1',function(){console.log(`開く所: http://127.0.0.1:${this.address().port}/tuner/ (止める: Ctrl+C)`)})}
