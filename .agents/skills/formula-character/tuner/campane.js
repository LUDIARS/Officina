// 「全体」の「カメラ」の欄。値の決まりは campose.js、レンズの式は physcam.js。
import {CAM0,LIM,FITS,BODY,AF,SCALE,isCam,camClean,angle,highOf,sideOf,turn} from './campose.js';
import {gate} from './physcam.js';
const fix=(v,d)=>{const s=(+v).toFixed(d);return d>1?s.replace(/0$/,''):s};
/** つまみと数の入力が並んだ行。log=端ほど細かく動く目盛り。unit=単位。get()=今の値、set(v)=入れる */
function row(el,K,id,name,lim,unit,get,set,log){const[a,b,st,d]=lim,N=1000,to=v=>log?Math.round(Math.log(v/a)/Math.log(b/a)*N):v,of=x=>log?a*(b/a)**(x/N):x,r=el('input',{type:'range',id:'c-'+id,min:log?0:a,max:log?N:b,step:log?1:st,value:to(get())}),n=el('input',{type:'number',id:'cn-'+id,min:a,max:b,step:'any',inputMode:'decimal',value:fix(get(),d),ariaLabel:`${name}を数で入れる`});let first=true;
 const go=v=>{if(first){K.snap();first=false}set(Math.max(a,Math.min(b,v)));K.live()};r.oninput=()=>{go(of(+r.value));n.value=fix(get(),d)};r.onchange=()=>{first=true;K.done()};
 n.onchange=()=>{const v=parseFloat(n.value);if(!isFinite(v)){n.value=fix(get(),d);return}first=true;go(v);first=true;K.done();r.value=to(get());n.value=fix(get(),d)};
 const e=el('div',{className:'cm'},el('label',{htmlFor:'c-'+id},name),r,el('span',{},n,el('i',{textContent:unit})));e.sync=()=>{if(document.activeElement!=n)n.value=fix(get(),d);if(document.activeElement!=r||!r.matches(':active'))r.value=to(get())};return e}
let rows=[],head=null;
/** マウスで回した後などに、欄を作り直さずに値だけを直す */
export function syncCam(){for(const r of rows)r.sync();head?.()}
/** K={el,seg,c()=今の値(切の時は今の見え方から作った値),on,asp(),snap(),put(変える所)=値を入れて入にする,live(),done(),turn(v)=入り切り,go(名前)=すぐ選べる位置,lx=写りが入か,lxNote=写りの今の様子,lxTurn(v)=写りの入り切り,look()=写真風フィギュア,focus()=今のピントの距離,reset(),back=背景があるか} */
export function camPane(K){const{el}=K,P=k=>v=>K.put({[k]:v}),g=k=>()=>K.c()[k],R=(id,n,u,get,set,log)=>row(el,K,id,n,LIM[id],u,get,set,log);rows=[];
 const info=el('p',{className:'note',id:'camfov'});head=()=>{const c=K.c(),f=angle(c,K.asp());info.textContent=`写る角度は、縦 ${f.v.toFixed(1)}度、横 ${f.h.toFixed(1)}度です。`};head();
 const sw=K.seg('カメラの種類',[[0,'今までの見え方'],[1,'写真のカメラ']],K.on?1:0,()=>{});sw.id='camsw';[...sw.children].forEach((b,i)=>b.onclick=()=>K.turn(!!i));
 const quick=(id,L)=>el('div',{className:'seg n4',id,role:'group',ariaLabel:'すぐ選べる位置'},...L.map(n=>el('button',{textContent:n,onclick:()=>K.go(n)})));
 const c0=K.c(),name=Object.keys(BODY).find(k=>BODY[k][0]==c0.sensorX&&BODY[k][1]==c0.sensorY)||'',body=el('select',{id:'cambody'},...(name?[]:[el('option',{value:'',textContent:'数で入れた大きさ',selected:true})]),...Object.keys(BODY).map(k=>el('option',{value:k,textContent:`${k} ${BODY[k].join(' × ')} mm`,selected:k==name})));
 body.onchange=()=>{const b=BODY[body.value];if(!b)return;K.snap();K.put({sensorX:b[0],sensorY:b[1]});K.live();K.done();K.redo()};
 const fit=el('select',{id:'camfit'},...Object.entries(FITS).map(([k,n])=>el('option',{value:k,textContent:n,selected:k==c0.gateFit})));fit.onchange=()=>{K.snap();K.put({gateFit:fit.value});K.live();K.done();K.redo()};
 const keep=el('input',{type:'checkbox',id:'camkeep',checked:!!c0.keep});keep.onchange=()=>{K.snap();K.put({keep:keep.checked?1:0},true);K.done()};
 const fl=R('focalLength','焦点距離','mm',g('focalLength'),P('focalLength'),1),pos=[R('dist','距離','m',g('dist'),P('dist'),1),R('high','高さ','m',()=>highOf(K.c()),v=>K.put({high:v})),R('side','横の位置','m',()=>sideOf(K.c()),v=>K.put({side:v}))],
  dir=[R('yaw','左右の向き','度',g('yaw'),P('yaw')),R('pitch','上下の向き','度',g('pitch'),P('pitch')),R('roll','傾き','度',g('roll'),P('roll'))],sh=[R('shiftX','左右のずらし','',g('shiftX'),P('shiftX')),R('shiftY','上下のずらし','',g('shiftY'),P('shiftY'))],sz=[R('sensorX','センサーの幅','mm',g('sensorX'),P('sensorX')),R('sensorY','センサーの高さ','mm',g('sensorY'),P('sensorY'))];rows=[fl,...pos,...dir,...sh,...sz];
 const put=(k,v)=>{K.snap();K.put({[k]:v});K.live();K.done();K.redo()},pick=(id,label,O,k,ks)=>{const s=K.seg(label,ks.map(x=>[x,O[x]]),K.c()[k],()=>{});s.id=id;[...s.children].forEach((b,i)=>b.onclick=()=>put(k,ks[i]));return s},note=t=>el('p',{className:'note',textContent:t}),
  lsw=K.seg('レンズの写り',[[0,'切'],[1,'入']],K.lx?1:0,()=>{});lsw.id='lxsw';[...lsw.children].forEach((b,i)=>b.onclick=()=>K.lxTurn(!!i));const lens=[el('h3',{textContent:'レンズの写り（ぼけ、明るさ）'}),lsw,...(K.lxNote?[el('p',{className:'note',id:'lxnote',role:'status',textContent:K.lxNote})]:[])];
 if(K.lx){const c=K.c(),f=R('aperture','f値','',g('aperture'),P('aperture'),1),d=R('focusDistance','ピントの距離','m',()=>K.focus(),v=>{K.put({focusDistance:v,af:0})},1),bl=R('bladeCount','羽根の数','枚',g('bladeCount'),v=>K.put({bladeCount:Math.round(v)})),c1=R('curvatureMin','丸く開く f値','',g('curvatureMin'),P('curvatureMin'),1),c2=R('curvatureMax','角が全部出る f値','',g('curvatureMax'),P('curvatureMax'),1),bc=R('barrelClipping','端の丸ぼけの欠け','',g('barrelClipping'),P('barrelClipping')),an=R('anamorphism','横長レンズ','',g('anamorphism'),P('anamorphism')),ev=R('compensation','露出の補正','段',g('compensation'),P('compensation')),
   sh=row(el,K,'shutter','シャッター',[1,8000,1,0],'分の1秒',()=>1/K.c().shutter,v=>K.put({shutter:1/Math.max(1,v)}),1),is=row(el,K,'iso','ISO',[25,25600,1,0],'',g('iso'),v=>K.put({iso:Math.round(v)}),1);rows.push(f,d,bl,c1,c2,bc,an,ev,...(c.ae?[]:[sh,is]));
  lens.push(f,note('小さくするほど、ピントの前と後ろが大きくぼけます。'),el('h4',{textContent:'ピントを合わせる所'}),pick('lxaf','ピントを合わせる所',AF,'af',[1,2,0]),d,el('h4',{textContent:'大きさの見立て'}),pick('lxsc','大きさの見立て',SCALE,'scale',[1,7]),note('小さな人形を近くから撮ると、同じ f値でもぼけが大きくなります。'),
   el('h4',{textContent:'明るさ'}),pick('lxae','明るさ',{1:'いつもの明るさ',0:'カメラの値どおり'},'ae',[1,0]),...(c.ae?[]:[sh,is,note('f値、シャッター、ISO で明るさが変わります。f値 2.8、125分の1秒、ISO 200 が、いつもの明るさです。')]),ev,el('details',{className:'owns',id:'lxiris'},el('summary',{textContent:'絞りの形と、ぼけの形'}),bl,c1,c2,bc,an,note('羽根の数は、f値が「丸く開く f値」より大きい時に、丸ぼけの角として出ます。')))}
 else lens.push(note('ピントの合う所の前と後ろがぼけ、画面の端が少し暗くなります。開いた時は必ず切です。'));
 const fig=el('button',{className:'dr',id:'photofig',onclick:K.look},el('b',{textContent:'写真風フィギュア'}),el('span',{textContent:'フィギュアの塗り、撮影台、写真のカメラ、ぼけ、SDF をまとめて入れます'}));
 return[el('h3',{textContent:'カメラ'}),sw,el('p',{className:'note',textContent:K.on?'遠近のつく、本物のカメラと同じ写り方です。ビューを回す、寄る、動かすと、下の数にも出ます。':'今は、三面図と同じ、遠近のつかない写り方です。下のつまみを動かすと「写真のカメラ」になります。'}),
  el('h4',{textContent:'写す所'}),quick('camgo',['全身','上半身','顔','足もと']),el('h4',{textContent:'向き'}),quick('camdir',['真正面','斜め','横','後ろ']),
  fig,...lens,el('h3',{textContent:'レンズ'}),fl,el('label',{className:'ck'},keep,el('span',{textContent:'焦点距離を変えても、体の大きさを保つ（カメラの方が前後に動きます）'})),el('label',{className:'cs'},el('span',{textContent:'センサー'}),body),el('label',{className:'cs'},el('span',{textContent:'画面との合わせ方'}),fit),info,el('details',{className:'owns'},el('summary',{textContent:'センサーの大きさを数で入れる'}),...sz),
  el('h3',{textContent:'場所'}),...pos,el('h3',{textContent:'向き'}),...dir,...(K.back?[el('p',{className:'note',textContent:'背景がある間は、左右の向きを変えると体の方が回ります。写真の背景は、上下の向きと傾きには付いてきません。'})]:[]),
  el('h3',{textContent:'レンズのずらし'}),...sh,el('p',{className:'note',textContent:'カメラを動かさずに、写す範囲だけをずらします。センサーの何倍かで入れます。遠近は変わりません。'}),
  el('div',{className:'row'},el('button',{id:'camreset',textContent:'カメラを初期に戻す',onclick:K.reset}))]}
