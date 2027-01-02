// 最後の状態と、自動の控え。この端末とアカウントの両方に残し、開いた時は新しい方を使う。画面には触らない。
// 決まり:
//  - 値を残すのは、人が値を変えた時だけ(edit)。開いただけ、部位や絵を選んだだけでは、何も書かない。
//  - アカウントの今の値を読み終わる(synced)まで、アカウントには書かない。読んだ後に、時刻の新しい方へそろえる。
//  - ほかの端末の値を上書きする時と、一度に大きく変わる操作の前には、控えを残す。控えはモデルごとに LOGS 個まで。
// アカウントの場所: state/last(-モデル)=最後の状態, state/open=最後に開いたモデル, state/hist-モデル/log/…=控え
export const LOGS=10;
const wait=ms=>new Promise(r=>setTimeout(r,ms)),now=()=>Date.now(),rid=()=>now().toString(36)+Math.random().toString(36).slice(2,6);
/** load/keep: この端末の読み書き。key(id), doc(id): モデルごとの場所。same(a,b): 同じ値か */
export function createStore({load,keep,key,doc,models,modelKey,same,gap=4000}){
 const id0=load('tune-device')||rid();keep('tune-device',id0);
 const acct=new Map(),want={},busy={},last={},logs={},seen={},base={};let db=null,synced=false,fire;
 const S={dev:id0,ready:new Promise(r=>fire=r),state:'wait',get synced(){return synced},get db(){return db}};
 const docOf=id=>doc(id).split('/')[1],A=id=>acct.get(docOf(id)),L=id=>{const o=load(key(id));return o?.st?o:null};
 /** アカウントにつなぎ、最後の状態を全部読む。写し(fromCache)ではなく、確かな答えを待つ */
 S.connect=d=>{db=d;if(!d){S.state='local';fire(false);return}
  d.collection('state').onSnapshot(s=>{if(s.metadata?.hasPendingWrites&&!synced)return;acct.clear();for(const q of s.docs)acct.set(q.id,q.data());if(!synced&&!s.metadata?.fromCache){synced=true;S.state='ok';for(const id in logs)delete logs[id];fire(true);for(const id in want)push(id)}},()=>{S.state='err';fire(false)})};
 // ---- 最後に開いたモデル ----
 S.lastModel=d=>{const o=load(modelKey),C=[typeof o=='string'?{model:o,at:0}:o,acct.get('open'),...models.map(id=>A(id)?.st&&{model:id,at:A(id).at||0})].filter(c=>c&&models.includes(c.model));return C.sort((a,b)=>(b.at||0)-(a.at||0))[0]?.model||d};
 S.opened=id=>{const o={model:id,at:now(),dev:id0};keep(modelKey,o);openDoc=o;pushOpen()};
 let openDoc=null;const pushOpen=()=>{if(!db||!synced||!openDoc)return;const o=openDoc;openDoc=null;db.doc('state/open').set(o).catch(()=>{})};S.ready.then(()=>pushOpen());
 // ---- 最後の状態 ----
 /** モデル id の、今ある中で一番新しい値 {st,at,from} (無ければ null)。first=まだ何も変えていない時の値: 前の版のページは、開いただけでこれを端末に書いていた */
 S.best=(id,first)=>{const d=L(id),a=A(id)?.st?A(id):null;if(!d&&!a)return null;
  if(d&&!d.at){const empty=same(d.st,first);if(!a)return empty?null:{st:d.st,at:0,from:'device'};if(!empty&&!same(d.st,a.st))S.log(id,'この端末に残っていた値',d.st);return{st:a.st,at:a.at||1,from:'account'}}
  if(!a||d&&d.at>=(a.at||0))return{st:d.st,at:d.at,from:'device'};return{st:a.st,at:a.at||1,from:'account'}};
 /** 選んだ値を、この端末にもそろえる */
 S.settle=(id,b)=>{if(b?.from=='account'){base[id]=b.at;keep(key(id),{st:b.st,at:b.at})}else if(b?.at&&synced&&(A(id)?.at||0)<b.at&&!want[id])S.send(id,b)};
 /** 人が値を変えた */
 S.edit=(id,st,text)=>{const o={st,at:now(),text};S.saved=keep(key(id),{st,at:o.at});S.send(id,o);return o.at};
 S.send=(id,o)=>{want[id]=o;push(id)};
 async function push(id,hurry){if(!db||!synced||busy[id]||!want[id])return;busy[id]=true;
  try{while(want[id]){const w=(last[id]||0)+gap-now();if(w>0&&!S.hurry&&!hurry)await Promise.race([wait(w),new Promise(r=>S['go'+id]=r)]);const o=want[id];delete want[id];last[id]=now();const a=A(id);
    if(a?.st&&a.dev!=id0&&(a.at||0)!=seen[id]&&!same(a.st,o.st)){seen[id]=a.at||0;if(a.at!==base[id])S.log(id,'ほかの端末の値',a.st,a.at)}
    try{await db.doc(doc(id)).set({st:o.st,text:o.text||'',at:o.at,dev:id0});S.sent=o.at}catch(e){S.state='err';want[id]??=o;break}}}finally{busy[id]=false}}
 /** ページを離れる時: 待たずに書く */
 S.flush=()=>{S.hurry=true;for(const id in want){S['go'+id]?.();push(id,true)}setTimeout(()=>S.hurry=false,500)};
 S.pending=id=>!!want[id]||!!busy[id];
 // ---- 控え ----
 const hk=id=>'tune-hist-'+id,col=id=>db.collection(`state/hist-${id}/log`),order=l=>l.sort((a,b)=>b.at-a.at||b.n-a.n);
 const fetchLogs=async id=>{const mem=(load(hk(id))||[]).map(x=>({...x,local:true}));if(!db||!synced)return order(mem);try{const s=await col(id).get();return order([...s.docs.map(d=>({id:d.id,...d.data()})),...mem])}catch{return order(mem)}};
 /** 控えの一覧(新しい順) */
 S.logs=async(id,again)=>{if(again||!logs[id])logs[id]=fetchLogs(id);return(await logs[id]).filter(x=>x.st)};
 let line=Promise.resolve(),n=0;
 /** 控えを1つ残す。1つ前の控えと同じ値なら残さない。at: 値が作られた時刻 */
 S.log=(id,why,st,at)=>{st=JSON.parse(JSON.stringify(st));const t=now(),o={id:rid(),why,st,at:t,n:n++,...(at?{of:at}:{}),dev:id0};
  return line=line.then(async()=>{if(db&&!synced)await Promise.race([S.ready,wait(8000)]);const l=await S.logs(id);if(l[0]&&same(l[0].st,st))return;l.unshift(o);logs[id]=Promise.resolve(l);const{id:k,...d}=o;let ok=false;
   if(db&&synced)try{await col(id).doc(k).set(d);ok=true}catch{}
   if(!ok){o.local=true;keep(hk(id),l.filter(x=>x.local).slice(0,LOGS).map(({local,...x})=>x))}
   for(const x of l.splice(LOGS)){if(x.local)keep(hk(id),(load(hk(id))||[]).filter(y=>y.id!=x.id));else try{await col(id).doc(x.id).delete()}catch{}}}).catch(()=>{})};
 S.settled=()=>line;
 return S}
