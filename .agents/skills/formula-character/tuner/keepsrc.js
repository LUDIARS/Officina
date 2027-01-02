// 塗りの式の元の文を覚えておく係。組み立てが済むと読めなくなるブラウザがあるので、舞台を作った直後に1度呼ぶ。使うのは figout.js(Ergo への書き出し)だけ。描き方は変わらない。
export const SRC=new WeakMap();
export function keepSource(R){const g=R.getContext();if(g.__fig)return;g.__fig=1;const f=g.shaderSource;g.shaderSource=function(s,t){if(s)SRC.set(s,t);return f.call(g,s,t)}}
