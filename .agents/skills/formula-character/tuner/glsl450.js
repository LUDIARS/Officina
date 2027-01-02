// three.js が組み立てた WebGL2 の式(GLSL ES 3.00)を、Vulkan の GLSL 4.50 に直す。式の中身は変えない。画面にも three.js にも触らない。
/** #if などを解いて、使わない枝を捨てる。#define は、値の分かる物だけ後ろに残す(中身は glslc が広げる) */
export function preprocess(src){
 const def=new Map([['GL_ES','1'],['__VERSION__','300']]),out=[],st=[];
 const val=(e,d=0)=>{ // #if の式を数にする
  e=e.replace(/defined\s*(?:\(\s*(\w+)\s*\)|(\w+))/g,(_,a,b)=>def.has(a||b)?'1':'0');
  for(let i=0;i<20&&/[A-Za-z_]\w*/.test(e);i++)e=e.replace(/\b[A-Za-z_]\w*\b/g,w=>{const v=def.get(w);return v===undefined||v.fn?'0':`(${v||'0'})`});
  const t=e.match(/\d+\.?\d*|\|\||&&|[=!<>]=|[()<>!+\-*/%]/g)||[];let i=0;
  const un=()=>{const k=t[i++];if(k=='!')return un()?0:1;if(k=='-')return-un();if(k=='+')return un();if(k=='('){const v=or();i++;return v}return+k||0};
  const L=(next,ops)=>()=>{let a=next();while(ops[t[i]]){const f=ops[t[i++]],b=next();a=f(a,b)}return a};
  const mul=L(un,{'*':(a,b)=>a*b,'/':(a,b)=>Math.trunc(a/b),'%':(a,b)=>a%b}),add=L(mul,{'+':(a,b)=>a+b,'-':(a,b)=>a-b}),rel=L(add,{'<':(a,b)=>+(a<b),'>':(a,b)=>+(a>b),'<=':(a,b)=>+(a<=b),'>=':(a,b)=>+(a>=b)}),eq=L(rel,{'==':(a,b)=>+(a==b),'!=':(a,b)=>+(a!=b)}),and=L(eq,{'&&':(a,b)=>+(a&&b)}),or=L(and,{'||':(a,b)=>+(a||b)});
  return or()};
 const on=()=>st.every(s=>s.on);
 src=src.replace(/\r/g,'').replace(/\\\n/g,' ').replace(/\/\*[^]*?\*\//g,m=>m.replace(/[^\n]/g,' ')).replace(/\/\/[^\n]*/g,'');
 for(const l of src.split('\n')){const m=l.match(/^\s*#\s*(\w+)\s*(.*?)\s*$/);if(!m){if(on()&&l.trim())out.push(l);continue}const[,k,r]=m;
  if(k=='if'||k=='ifdef'||k=='ifndef'){const up=on(),v=!up?false:k=='if'?!!val(r):def.has(r.split(/\s/)[0])==(k=='ifdef');st.push({on:v,hit:v||!up,up});continue}
  if(k=='elif'){const s=st[st.length-1],v=!s.hit&&!!val(r);s.on=v;s.hit||=v;continue}
  if(k=='else'){const s=st[st.length-1];s.on=!s.hit;s.hit=true;continue}
  if(k=='endif'){st.pop();continue}
  if(!on())continue;
  if(k=='define'){const d=r.match(/^(\w+)(\()?/);def.set(d[1],d[2]?{fn:1}:r.slice(d[1].length).trim());out.push('#define '+r)}
  else if(k=='undef'){def.delete(r);out.push('#undef '+r)}
 }
 return out.join('\n')}

const SIZE={float:[4,4,1],int:[4,4,1],uint:[4,4,1],bool:[4,4,1],vec2:[8,8,2],vec3:[12,16,3],vec4:[16,16,4],ivec2:[8,8,2],ivec3:[12,16,3],ivec4:[16,16,4],mat3:[48,16,9],mat4:[64,16,16]};
const up=(n,a)=>Math.ceil(n/a)*a;
/** 型 → 置き方(std140) */
export function sizeOf(type,structs){const s=SIZE[type];if(s)return{size:s[0],align:s[1]};const q=structs[type];if(!q)throw Error('知らない型 '+type);let at=0;q.at={};for(const f of q.fields){const z=sizeOf(f.type,structs),a=f.n?16:z.align;at=up(at,a);q.at[f.name]=at;at+=f.n?up(z.size,16)*f.n:z.size}return{size:up(at,16),align:16}}

/** 文の先頭が合う宣言を、行をまたいでも1つずつ取り出して消す */
const take=(src,re,f)=>src.replace(re,(...a)=>f(...a)??'');
const HEAD=/\b(?:layout\s*\([^)]*\)\s*)?uniform\s+(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+([^;{}]+);/g;
const BONE=/mat4\s+getBoneMatrix\s*\([^)]*\)\s*\{[^}]*\}/;
const names=s=>s.split(',').map(x=>x.trim().match(/^(\w+)\s*(?:\[\s*(\d+)\s*\])?$/)).map(m=>{if(!m)throw Error('読めない宣言 '+s);return{name:m[1],n:m[2]?+m[2]:0}});

/** vs, fs = gl.getShaderSource() の中身 → {vert, frag, es:[vert, frag](OpenGL 向け), block:{size, at:{名前:{o,type,n}}}, structs, samplers:[{name,type,n}], inputs:[{name,type}]}
 *  組0 の 0=値の塊(1つ)、1=骨の行列、2〜=画像 */
export function convert(vs,fs){
 const code=[vs,fs].map(s=>preprocess(s)),U=new Map(),S=new Map(),structs={},inputs=[],vary=new Map();
 const src=code.map((s,frag)=>{
  const gl=new Map();s=s.replace(/^#define (gl_\w+) (.*)$/gm,(_,a,b)=>{gl.set(a,b.trim());return''});for(const[a,b]of gl)s=s.replace(new RegExp('\\b'+a+'\\b','g'),b);
  s=s.replace(/^#(extension|version|pragma).*$/gm,'').replace(/^#define (varying|attribute) .*$/gm,'').replace(/\bvarying\b/g,frag?'in':'out').replace(/\battribute\b/g,'in').replace(/\bprecision\s+\w+\s+\w+\s*;/g,'').replace(/\b(highp|mediump|lowp)\b/g,'');
  for(const m of s.matchAll(/\bstruct\s+(\w+)\s*\{([^}]*)\}/g))structs[m[1]]={fields:m[2].split(';').map(x=>x.trim()).filter(x=>x).flatMap(x=>{const t=x.match(/^(\w+)\s+(.*)$/);return names(t[2]).map(q=>({...q,type:t[1]}))})};
  const mine=new Set();s=take(s,HEAD,(_,type,list)=>{for(const q of names(list)){mine.add(q.name);if(/sampler/.test(type)){if(q.name!='boneTexture'&&!S.has(q.name))S.set(q.name,{...q,type})}else if(!U.has(q.name))U.set(q.name,{...q,type})}});
  s=s.replace(BONE,'mat4 getBoneMatrix(const in float i){return FG_BONE(int(i));}');
  return s});
 const plain=[...src]; // OpenGL(ES 3.00)向け。受け渡しの番号と、Vulkan の向きへの直しが要らない
 // 受け渡しの番号
 let at=0;const LOC=t=>t=='mat4'?4:t=='mat3'?3:1,top=(s,f)=>{let d=0,o='',i=0;const r=/[{}]|\b(flat\s+)?(in|out)\s+(\w+)\s+([^;(){}]+);/g;let m;while(m=r.exec(s)){if(m[0]=='{'){d++;continue}if(m[0]=='}'){d--;continue}if(d)continue;o+=s.slice(i,m.index)+f(m);i=m.index+m[0].length}return o+s.slice(i)};
 src[0]=top(src[0],m=>{const[,fl='',dir,type,list]=m;return names(list).map(q=>{if(dir=='in'){const loc=inputs.length;inputs.push({name:q.name,type});return`layout(location=${loc}) in ${type} ${q.name};`}vary.set(q.name,at);const r=`layout(location=${at}) ${fl}out ${type} ${q.name}${q.n?`[${q.n}]`:''};`;at+=LOC(type)*(q.n||1);return r}).join(' ')});
 let outs=0;src[1]=src[1].replace(/layout\s*\(\s*location\s*=\s*\d+\s*\)\s*out\b/g,'out');src[1]=top(src[1],m=>{const[,fl='',dir,type,list]=m;return names(list).map(q=>dir=='out'?`layout(location=${outs++}) out ${type} ${q.name};`:vary.has(q.name)?`layout(location=${vary.get(q.name)}) ${fl}in ${type} ${q.name}${q.n?`[${q.n}]`:''};`:`const ${type} ${q.name}=${type}(0);`).join(' ')});
 // 使っていない頂点の値は捨てる
 // 値の塊
 U.set('fgTarget',{name:'fgTarget',n:0,type:'vec4'});const block={size:0,at:{}};let size=0;const used=new Set(src.join('\n').match(/[A-Za-z_]\w*/g)),rows=[];
 const order=[...U.values()].filter(u=>used.has(u.name)||u.name=='fgTarget'||u.name=='projectionMatrix');
 for(const u of order){const z=sizeOf(u.type,structs),a=u.n?16:z.align,st=u.n?up(z.size,16):0;size=up(size,a);block.at[u.name]={o:size,type:u.type,n:u.n,...(u.n?{s:st}:{})};rows.push(`layout(offset=${size}) ${u.type} ${u.name}${u.n?`[${u.n}]`:''};`);size+=u.n?st*u.n:z.size}
 block.size=up(size,16);
 const samplers=[...S.values()].filter(s=>used.has(s.name));
 const need=[...new Set(order.map(u=>u.type))].filter(t=>structs[t]),sdef=n=>`struct ${n}{${structs[n].fields.map(f=>`${f.type} ${f.name}${f.n?`[${f.n}]`:''};`).join('')}};\n`;
 const decl=f=>need.map(sdef).join('')+`layout(set=0,binding=0,std140) uniform FgValues{\n${rows.join('\n')}\n};\n`+samplers.map((s,i)=>`layout(set=0,binding=${i+2}) uniform ${s.type} ${s.name}${s.n?`[${s.n}]`:''};\n`).join('');
 const cut=s=>{for(const n of need)s=s.replace(new RegExp('\\bstruct\\s+'+n+'\\s*\\{[^}]*\\}\\s*;'),'');return s};
 const body=src.map((s,f)=>{s=cut(s);
  if(!f){const k=s.lastIndexOf('}');s=s.slice(0,k)+'\n gl_Position.y=-gl_Position.y;gl_Position.z=(gl_Position.z+gl_Position.w)*.5;\n}\n';return'#version 450\n'+decl()+'layout(set=0,binding=1,std430) readonly buffer FgBones{mat4 fgBones[];};\n#define FG_BONE(i) fgBones[i]\n'+s}
  s=s.replace(/\bgl_FragCoord\b/g,'fgFragCoord()');
  return'#version 450\n'+decl()+'vec4 fgFragCoord(){return vec4(gl_FragCoord.x,fgTarget.y-gl_FragCoord.y,gl_FragCoord.zw);}\n#define dFdy(x) (-dFdy(x))\n'+s});
 const es=plain.map((s,f)=>{s=cut(s);if(!f)s=top(s,m=>{const[,fl='',dir,type,list]=m;return names(list).map(q=>dir=='in'?`layout(location=${inputs.findIndex(i=>i.name==q.name)}) in ${type} ${q.name};`:`${fl}out ${type} ${q.name}${q.n?`[${q.n}]`:''};`).join(' ')});
  else{let o=0;s=s.replace(/layout\s*\(\s*location\s*=\s*\d+\s*\)\s*out\b/g,'out');s=top(s,m=>{const[,fl='',dir,type,list]=m;return names(list).map(q=>dir=='out'?`layout(location=${o++}) out ${type} ${q.name};`:vary.has(q.name)?`${fl}in ${type} ${q.name}${q.n?`[${q.n}]`:''};`:`const ${type} ${q.name}=${type}(0);`).join(' ')})}
  return'#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler2DShadow;\n'+need.map(sdef).join('')+`layout(std140) uniform FgValues{\n${rows.map(r=>r.replace(/^layout\(offset=\d+\) /,'')).join('\n')}\n};\n`+samplers.map(s=>`uniform ${s.type} ${s.name}${s.n?`[${s.n}]`:''};\n`).join('')+(f?'':'uniform sampler2D fgBones;\nmat4 FG_BONE(int i){return mat4(texelFetch(fgBones,ivec2(0,i),0),texelFetch(fgBones,ivec2(1,i),0),texelFetch(fgBones,ivec2(2,i),0),texelFetch(fgBones,ivec2(3,i),0));}\n')+s});
 return{vert:body[0],frag:body[1],es,block,structs:Object.fromEntries(need.map(n=>[n,structs[n].at])),samplers,inputs}}
