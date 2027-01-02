// 画面の広さと、3Dを描く細かさ。iPhone だけ、画面を縦横2倍の広さと見なして組み、全体を半分に縮めて出す。
// ページは枠の中で開くので、viewport の指定ではなく、body を 2倍に作って transform で縮める。押した場所は ratio() で直す。
export const phone=/iPhone|iPod/.test(globalThis.navigator?.userAgent||'');
const KEY='tune-wide';let on=phone;try{if(phone&&localStorage.getItem(KEY)==='0')on=false}catch{}
const put=()=>document.documentElement.classList.toggle('wide',on);put();
export const isWide=()=>on;
export function setWide(v){on=phone&&!!v;try{localStorage.setItem(KEY,on?'1':'0')}catch{}put()}
/** 組んだ目盛り ÷ 見た目の大きさ。広い画面では 2 */
export const ratio=e=>{const w=e.getBoundingClientRect().width;return w>0&&e.offsetWidth>0?e.offsetWidth/w:1};
/** 描く細かさ。iPhone は、見た目の1目盛りあたり縦横4画素(前は2)まで。画素の合計の上限は、メモリ不足で消えないための物 */
const K=phone?{k:2,max:3.2e6}:{k:1,max:1.15e6};
/** area=[組んだ幅, 高さ] q=動いている間の粗さ → {d: 組んだ1目盛りの画素, px: 見た目の1目盛りの画素, pen: 輪郭線の太さの倍率(0=前からの決め方)} */
export function fine([w,h],q=1,share=1){const s=on?.5:1,d=Math.max(.4,Math.min(Math.min(globalThis.devicePixelRatio||1,2)*K.k*s,Math.sqrt(K.max*share/(w*h)))*q);return{d,px:d/s,pen:phone?d/s/2:0}}
export const LOWQ=.45/K.k;
