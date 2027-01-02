// SDF の式の組み立てを、画面を止めずに頼んで、済んだかどうかだけを答える係(塗りの式は warm.js)。
/** createReady({R, done}) → ready(m=材質, o=その材質で描く物, c=カメラ, scene, rt=描く先) → 使ってよいか。まだなら頼んでおき、済んだら done() を1度呼ぶ */
export function createReady({R,done}){const ok=new WeakMap(),wait=new Map();let t=0,dead=false;
 const go=m=>{const p=R.properties.get(m).currentProgram;return!p||p.isReady()};
 const look=()=>{t=0;if(dead)return;let n=0;for(const[m,v]of wait)if(go(m)){wait.delete(m);ok.set(m,v)}else n++;if(n)t=setTimeout(look,16);else done()};
 const f=(m,o,c,scene,rt)=>{if(ok.get(m)===m.version||globalThis.__warmSync)return true;if(wait.get(m)===m.version)return false;const old=o.material,was=R.getRenderTarget();o.material=m;R.setRenderTarget(rt);try{R.compile(o,c,scene)}finally{o.material=old;R.setRenderTarget(was)}wait.set(m,m.version);if(!t)t=setTimeout(look,16);return false};
 f.free=()=>{dead=true;clearTimeout(t);wait.clear()};return f}
