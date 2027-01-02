// 見比べるための、もう1つの舞台。「前の値」か、同じキャラの「もう一方の版」を、別の canvas に同じ向きで描く。要る時だけ作り、要らなくなったら捨てる。
import {SET,MODELS,setModel,family} from './model.js';
import {need as needForm,deco,hidden,wants} from './form.js';
import {need as needGlasses,make} from './glassespane.js';
import {view as view0,clean} from './state.js';
/** set の番号や名前の下で f を走らせ、すぐ今のモデルに戻す(待つ処理は入れない) */
const within=(set,f)=>{const s=SET;if(s===set)return f();setModel(set);try{return f()}finally{setModel(s)}};
export const otherOf=id=>id.endsWith('_f')?family(id):id+'_f';
/** host: {canvas()=新しい canvas, vals(st)=数式モデルに渡す値, done()=描き直す, note(文字)} */
export function createTwin(host){const view=host.view||view0;let S=null,set=null,id='',key='',gen=0,busy=false,wish=null,err='',clip=null;
 const free=()=>{gen++;S?.lose();S=null;set=null;id='';key=''};
 /** to=出すモデルの id、get()=その時の値(そのモデルの下で呼ぶ)。k=値の目印 */
 async function want(to,k,get){if(!busy&&S&&id==to&&key==k)return;/* 同じ物なら何もしない。描き直しを頼むと、毎コマ描き続けてしまう */wish=[to,k,get];if(busy)return;busy=true;try{while(wish){const[to,k,get]=wish;wish=null;if(S&&id==to&&key==k)continue;const my=gen;
   if(!S||id!=to){S?.lose();S=null;host.note('見比べる物を組み立て中');const s=to==SET.id&&!SET.live?SET:(await MODELS.find(m=>m.id==to).load()).SET,mod=await import('./stage.js');if(s.form)await within(s,needForm);if(my!=gen)continue;const buf=s.source?null:await(await fetch(s.glb)).arrayBuffer();await new Promise(r=>setTimeout(r,20));
    if(s.live)s.live.m=within(s,()=>host.vals(clean(get())));const c=host.canvas(),n=await mod.createStage({canvas:c,glb:buf,shadow:1024,set:s,source:s.source});if(my!=gen){n.lose();continue}S=n;S.onSd?.(()=>host.done());S.warm.onChange(w=>{if(w.ready)host.done()});if(host.lite?.())S.warm.setLite(true);set=s;id=to;clip=null}
   const v=within(set,()=>clean(get())),g=v.s.glasses,own=!set.live&&g.id!='now'&&(set.ownGlasses||g.on);if(own)await needGlasses();
   if(set.live){const p=within(set,()=>S.reform(host.vals(v)));await p}else{within(set,()=>{S.setGlasses(own?make(g):null);if(set.form)S.extras(wants(v.m)?deco(v.m,S.body()):[],hidden(v.m))});S.show(['glasses','lens'],g.on!==0)}
   if(my!=gen)continue;within(set,()=>S.apply(view(v)));key=k;err=''}
  }catch(e){err='見比べる物を作れませんでした。通信を確かめて、もう一度選んでください。';console.error(e);free()}finally{busy=false;host.note(err);host.done()}}
 return{want,free,/** 同じ値でも、もう一度反映する(画像が届いた時) */again(){key=''},get ready(){return!!S&&!busy},get S(){return S},
  /** 動きを合わせる */play(n){const k=n&&S.clips.includes(n)?n:null;if(k!==clip){clip=k;S.play(k)}}}}
