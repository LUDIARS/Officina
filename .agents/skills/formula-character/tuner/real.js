// リアル寄りの質感。画像は使わず、糸・編み目・革のしぼを高さの式で作り、傾き、光、つやを計算する。
// 座標は静止姿勢の布の実寸[m]。部品の座標を持たない物は、静止姿勢の位置を面の向きで平らに写す。
// cel.js(セル塗りの質感)の乱数 hash21 / vnoise / vnoiseL / cellsAt / fwv / toL を使う。

import {HAIR_P,HAIR_D} from './hair.js';
import {GEM} from './gem_src.js';
import {GEM2} from './gem2_src.js';
// 質感の種類。p: [項目, 名前, 最小, 最大, 刻み]。項目の意味: size=模様の大きさ[mm] depth=凹凸 rough=粗さ gloss=つや fuzz=毛羽 vary=色むら sheen=布の光 ao=溝の影
const P={size:(n,a,b,s=.05)=>['size',n,a,b,s],depth:(b=2)=>['depth','凹凸',0,b,.02],rough:['rough','粗さ',.05,1,.01],gloss:(n='つや')=>['gloss',n,0,1.5,.01],fuzz:['fuzz','毛羽',0,1.5,.01],vary:['vary','色むら',0,1.5,.01],sheen:['sheen','ふちの光',0,1.5,.01],ao:['ao','溝の影',0,1,.01],fold:['fold','しわ',0,2,.01],stitch:['stitch','縫い目の厚み',0,2,.01],hair:['stray','飛び出した毛',0,1.5,.01]};
const CL=(n,a,b)=>[P.size(n,a,b),P.depth(),P.fuzz,P.hair,P.fold,P.stitch,P.sheen,P.vary,P.ao,P.gloss('糸のつや'),P.rough];
export const KINDS={
 twill:{id:1,name:'綾織り',p:CL('糸の太さ mm',.5,3),d:{size:.9,depth:.62,fuzz:.9,stray:1,fold:1,stitch:1,sheen:.5,vary:.6,ao:.6,gloss:.25,rough:.75}},
 serge:{id:2,name:'起毛サージ',p:CL('糸の太さ mm',.5,3),d:{size:.9,depth:.75,fuzz:1,stray:.6,fold:.8,stitch:1,sheen:.75,vary:.6,ao:.45,gloss:.12,rough:.85}},
 plain:{id:3,name:'平織り',p:CL('糸の太さ mm',.3,3),d:{size:.55,depth:.6,fuzz:.15,stray:.1,fold:1,stitch:1,sheen:.25,vary:.25,ao:.4,gloss:.2,rough:.7}},
 satin:{id:4,name:'サテン',p:CL('糸の太さ mm',.2,2),d:{size:.25,depth:.3,fuzz:.02,stray:0,fold:1,stitch:.6,sheen:.35,vary:.25,ao:.25,gloss:1,rough:.38}},
 rib:{id:5,name:'リブ編み',p:CL('編み目の幅 mm',1,8),d:{size:2.6,depth:1,fuzz:.7,stray:.8,fold:.8,stitch:.6,sheen:.55,vary:.5,ao:.65,gloss:.12,rough:.85}},
 leather:{id:6,name:'しぼのある革',p:[P.size('しぼの大きさ mm',.5,6),P.depth(),P.gloss(),P.rough,P.vary,P.ao],d:{size:1.5,depth:.8,gloss:.6,rough:.48,vary:.5,ao:.5}},
 glossy:{id:7,name:'ガラス革',p:[P.size('毛穴の大きさ mm',.4,4),P.depth(),P.gloss(),P.rough,P.vary,P.ao],d:{size:.9,depth:.35,gloss:.8,rough:.34,vary:.5,ao:.3}},
 resin:{id:8,name:'樹脂',p:[P.gloss(),P.rough,['trans','透ける深さ',0,1.5,.01],['hinge','金具の強さ',0,1,.01],P.size('うねりの大きさ mm',1,20,.1),P.depth(),P.vary],d:{size:6,depth:.3,gloss:1,rough:.25,vary:.2,trans:.5,hinge:1}},
 metal:{id:9,name:'金属',p:[P.gloss('反射'),P.rough,P.size('磨きの筋 mm',.1,2),P.depth(),P.vary],d:{size:.35,depth:.5,gloss:1,rough:.3,vary:.4}},
 rubber:{id:10,name:'ゴム',p:[P.size('粒の大きさ mm',.3,5),P.depth(),P.rough,P.gloss(),P.vary,P.ao],d:{size:1,depth:.8,rough:.8,gloss:.2,vary:.5,ao:.4}},
 glass:{id:11,name:'レンズ',p:[P.gloss('反射'),P.rough,['coat','膜の色',0,1.5,.01]],d:{gloss:1,rough:.05,coat:.7}},
 skin:{id:12,name:'肌',p:[P.size('きめの大きさ mm',.3,3),P.depth(),P.gloss(),P.rough,P.vary],d:{size:.8,depth:.3,gloss:.45,rough:.48,vary:.5}},
 hair:{id:13,name:'髪',p:HAIR_P.map(r=>r.slice(0,5)),d:{...HAIR_D}},
};
// Gemini 作の質感(gem_src.js)。項目は5つ。値の意味は作者の表のまま。最初の値も同じ(サテンのざらつきとボアの凹凸だけ、このページの光に合わせた)。髪だけは、髪のつまみ(hair.js)の値から作る
const PG=(n,a,b,s,d=2)=>[P.size(n,a,b,s),['depth','凹凸',0,d,.01],P.gloss(),P.rough,P.vary],G=(id,name,fn,p,d,o)=>({id,name:name+'（Gemini）',gem:fn,p,d:Object.fromEntries(['size','depth','gloss','rough','vary',...(o?['fold']:[])].map((k,i)=>[k,d[i]??o])),...(fn=='metal'?{sub:id-23}:{})}),FO=[P.fold];
Object.assign(KINDS,{
 g_hair:{id:21,name:'髪（Gemini）',gem:'hair',p:HAIR_P.map(r=>r.slice(0,5)),d:{...HAIR_D}},
 g_skin:G(22,'肌','skin',PG('きめの大きさ mm',.2,2,.05),[.45,.7,.65,.52,.4]),
 g_silver:G(23,'銀','metal',PG('磨きの筋 mm',.1,2,.05),[.35,.75,1.05,.16,.45]),
 g_brass:G(24,'真鍮','metal',PG('磨きの筋 mm',.1,2,.05),[.4,.9,1,.24,.65]),
 g_gold:G(25,'金','metal',PG('磨きの筋 mm',.1,2,.05),[.3,.7,1.08,.14,.35]),
 g_cotton:G(26,'綿の平織り','cotton',[...PG('糸の太さ mm',.2,3,.05),...FO],[.55,.9,.2,.85,.5],1),
 g_satin:G(27,'サテン・絹','satin',[...PG('糸の太さ mm',.1,2,.05),...FO],[.25,.45,1.1,.12,.4],1),
 g_iris:G(28,'虹彩','iris',PG('直径 mm',4,30,.5).slice(1),[12,1,.85,.25,.75]),
 g_resin:G(29,'眼鏡の樹脂','glasses_resin',PG('うねりの大きさ mm',.2,5,.05),[.5,.35,1.15,.14,.45]),
 g_wire:G(30,'眼鏡の細い金属枠','glasses_wire',PG('枠の太さ mm',.3,4,.05),[1,.4,1.1,.18,.35]),
 g_lens:G(31,'眼鏡のレンズ','lens',[P.gloss('反射'),P.rough,P.vary],[1,0,.9,.08,.5]),
 g_knit:G(32,'太いニット','knit',PG('編み目の幅 mm',2,14,.1),[6.5,1.1,.65,.85,.55]),
 g_boa:G(33,'ボア','boa',PG('房の大きさ mm',2,16,.1),[7,.75,.85,.88,.5]),
 g_leather:G(34,'革','leather',PG('しぼの大きさ mm',.5,6,.05),[2,.95,.8,.34,.5]),
 g_rubber:G(35,'ゴム','rubber',PG('粒の大きさ mm',.2,4,.05),[.45,.7,.18,.88,.45])});
/** 測って作成(gem2_src.js): 画像から測った凹凸を数式に置きかえた6種。式の番号 id は同じ種類の Gemini 作と共通で、m2 の印で式と計算の仕方を替える。cost=今の質感とくらべた重さの目安 */
const M2=(k,name,fn,p,d,cost)=>{const o=G(k,name,fn,p,d);return{...o,name:name+'（測って作成）'+(cost>=6?' 重い':''),gem:fn+'2',fn,m2:true,cost}};
Object.assign(KINDS,{
 m_leather:M2(34,'革','leather',PG('しぼの大きさ mm',.5,6,.05),[1.75,1,1,.4,.5],7),
 m_boa:M2(33,'ボア','boa',PG('房の大きさ mm',2,16,.1),[6,1,1,.85,.5],10),
 m_rubber:M2(35,'ゴム','rubber',PG('粒の大きさ mm',.2,4,.05),[.55,1,1,.55,.5],4),
 m_skin:M2(22,'肌','skin',PG('きめの大きさ mm',.2,2,.05),[.6,1,1,.45,.5],2.5),
 m_knit:M2(32,'太いニット','knit',PG('編み目の幅 mm',2,14,.1),[6.5,1.1,.65,.85,.85],4),
 m_hair:{id:21,name:'髪（測って作成）',gem:'hair2',fn:'hair',m2:true,cost:2,p:HAIR_P.map(r=>r.slice(0,5)),d:{...HAIR_D}}});
/** 素材 → Gemini 作の質感。無い素材は、これまでの質感のまま。金具だけはモデルで違う(SET.gem) */
const GEMOF={face:'g_skin',skin:'g_skin',hair:'g_hair',hairin:'g_hair',metal:'g_silver',shirt:'g_cotton',shorts:'g_cotton',bow:'g_satin',dress:'g_satin',sash:'g_satin',flower:'g_satin',iris:'g_iris',glasses:'g_resin',gmetal:'g_wire',lens:'g_lens',scarf:'g_knit',fur:'g_boa',boot:'g_leather',strap:'g_leather',bag:'g_leather',sole:'g_rubber'};
export const gemOf=(n,set)=>set?.gem?.[n]||GEMOF[n]||'',isHairKind=k=>k=='hair'||k=='g_hair'||k=='m_hair';
/** Gemini の髪で効かない項目 */
export const GEM_HAIR_OFF=['dens','lock','lkd','thv','g2','jag'];
/** 質感 K の式を、描く式の穴に入れる */
export const gemGlsl=K=>!K.gem?'':(K.sub===undefined?'':`#define METAL_KIND ${K.sub}\n`)+(K.m2?'#define GEM2 1\n':'')+`#define MATFN mat_${K.fn||K.gem}\nstruct MatIn{vec3 P,Nr;vec2 uv;vec3 N,T,V,L,base;float px,size,depth,gloss,rough,vary;};struct MatOut{float h;vec3 albedo,spec;float ao,alpha;};\n`+(K.m2?GEM2:GEM)[K.gem]+'\n';
// 部品によく使う組み合わせ(名前, 質感の種類, 値)。眼鏡は細い枠でも使える値
export const QUICK={glasses:[['細い金属枠','metal',{rough:.2,size:.3,depth:.3,vary:.2,gloss:1.1}],['細い樹脂枠','resin',{rough:.12,trans:.7,hinge:0,size:5,depth:.1,vary:.3,gloss:1.3}]],lens:[['薄い膜のレンズ','glass',{gloss:.9,rough:.05,coat:.5}],['映り込み弱め','glass',{gloss:.3,rough:.05,coat:.12}]]};
// 全体の値
export const GLOBAL0={style:'real',az:-34,el:36,
 cel:{sat:1.1,pop:.45,weave:1},
 toon:{color:0,dot:3.4,hatch:.55,black:.34,ink:1},
 real:{key:1,amb:1,env:1,film:.55,face:.8}};

export const REAL_PARS=`
#ifdef REAL
uniform float uReal,uMix,uSize,uDepth,uRough,uGloss,uFuzz,uVary,uSheenR,uAO,uFold,uStitch,uStray,uTrans,uHinge,uCoat,uKey,uAmb,uEnv,uFilm;uniform vec3 uTint;uniform vec2 uEye;
#ifdef GUV
varying vec2 vGuv;
#endif
#if RK==28
uniform vec4 uIris;
#endif

float sat(float x){return clamp(x,0.,1.);}
// 環境の光: 空と床のぼかしに、上の大きな面光源と、横の細い窓を足した撮影室。rough が大きいほどぼける
vec3 envL(vec3 r,float rough,vec3 L){
 float k=mix(.03,.75,rough);vec3 c=mix(vec3(.30,.27,.26),vec3(.62,.66,.72),smoothstep(-k-.1,k+.1,r.y));c=mix(c,vec3(.95,.97,1.),smoothstep(.2-k,.95+k*.4,r.y)*.55);
 vec3 s=normalize(vec3(-L.z,0.,L.x));float a=dot(r,s),f=dot(r,L);
 float pane=1.;
 #if RK!=11
 if(rough<.11){vec2 g=vec2(a*3.2,(r.y-L.y)*3.2);float m=smoothstep(.02,.05,abs(fract(g.x+.5)-.5))*smoothstep(.02,.05,abs(fract(g.y+.5)-.5));pane=mix(m,1.,smoothstep(.05,.11,rough));}
 #endif
 float box=pane*smoothstep(.80-k*.9,.90+k*.5,f)*mix(3.6,.9,sqrt(rough));
 float win=(1.-smoothstep(.10,.16+k*.7,abs(a+.72)))*smoothstep(-.35-k,.1+k,r.y)*mix(1.8,.35,sqrt(rough));
 return c*.55+(box*vec3(1.,.97,.92)+win*vec3(.86,.93,1.));}
float ggx(float nh,float nl,float nv,float r){float a=r*r;a=max(a,.004);float a2=a*a,d=nh*nh*(a2-1.)+1.;float k=(r+1.)*(r+1.)/8.;return a2/(PI*d*d)*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
// 織り: N 本で一巡、L 本浮く、列ごとに s 本ずれる。戻り値 = 高さ, 糸ごとの乱数, 向き(1=たて糸), 糸の上の位置
vec4 weave(vec2 u,float N,float Ln,float s){
 vec2 i=floor(u),f=u-i;float val=mod(i.y-s*i.x,N);bool up=val<Ln;
 float along=up?(val+f.y)/Ln:((N-1.-val)+f.x)/(N-Ln),ac=up?f.x:f.y,len=up?u.y:u.x;float a=2.*ac-1.;
 float prof=pow(max(1.-a*a,0.),.62),arch=.18+.82*pow(max(sin(PI*clamp(along,0.,1.)),0.),.62);
 float id=up?hash21(vec2(mod(i.x,977.),3.7)):hash21(vec2(mod(i.y,977.),91.3));id=mix(id,vnoise(vec2(len*.9,id*57.)),.55);
 float h=prof*arch+.07*prof*sin(6.2832*(len*1.7+ac*1.1));
 return vec4(h,id,up?1.:0.,a);}
float fibre(vec2 q){ // 寝た毛: 向きの違う細長い乱数を2枚
 vec2 a=mat2(.94,-.34,.34,.94)*q,b=mat2(.72,.69,-.69,.72)*q;return max(vnoiseL(a*vec2(700.,6500.)),vnoiseL(b*vec2(6500.,900.)))*.7+vnoiseL(q*vec2(2600.,2600.)+3.)*.3-.60;}
// 布から飛び出した細い毛。升ごとに1本の弧。w=1画素の幅[m]
float strayHair(vec2 q,float w){float o=0.;float fade=1.-smoothstep(.00012,.00030,w);if(fade<=0.)return 0.;
 for(int k=0;k<3;k++){vec2 c=q*(k==0?330.:k==1?270.:420.)+float(k)*17.3;vec2 i=floor(c),f=fract(c)-.5;vec2 h=hash22(i+float(k)*31.);if(h.x<.42)continue;float an=h.y*6.2832;vec2 d=mat2(cos(an),-sin(an),sin(an),cos(an))*(f-(h-.5)*.22);
  float y=d.y-(h.x-.7)*2.2*d.x*d.x;float wd=.010+.35*w*330.;o=max(o,(1.-smoothstep(wd*.4,wd*1.3,abs(y)))*(1.-smoothstep(.20,.36,abs(d.x)))*mix(.5,1.,h.x));}
 return o*fade;}
#if RK<=5||RK==26||RK==27
// しわの高さ[m]。p=静止姿勢の位置、u=部品の中の位置、pr=布の種類
float foldH(vec3 p,vec2 u,vec2 q,float pr){float h=0.;
 #if defined(CLOTH)&&defined(PROC)&&PROC==3
 if(pr<.1){ // 身ごろ: ボタンへの引きつり、脇の下、腰の横じわ、全体のたわみ
  vec2 b=p.xy-vec2(-.006,1.087);float r=length(b),th=atan(b.y,abs(b.x)+.004);h+=sin(th*9.+vnoise(vec2(th*3.,r*20.))*3.)*exp(-pow((r-.055)/.045,2.))*.0011*step(0.,p.z);
  b=p.xy-vec2(-.006,.985);r=length(b);th=atan(b.y,abs(b.x)+.004);h+=sin(th*10.+vnoise(vec2(th*3.,r*20.+5.))*3.)*exp(-pow((r-.06)/.05,2.))*.0012*step(0.,p.z);
  vec2 a=vec2(abs(p.x)-.125,p.y-1.185);h+=sin((a.x*.55+a.y*.9)*150.+vnoise(p.xy*26.)*4.)*exp(-dot(a,a)/.0030)*.0020;
  float wy=p.y-1.015;h+=sin(wy*190.+vnoise(vec2(p.x*22.,p.y*7.)+3.)*5.)*exp(-wy*wy/.0022)*smoothstep(.05,.12,abs(p.x))*.0012;
  h+=(vnoise(vec2(u.x*26.,p.y*6.))-.5)*.0030+(vnoise(vec2(u.x*60.,p.y*15.)+9.)-.5)*.0010;
 }else if(pr<.3){ // 袖: ひじの集まったしわ、二の腕のねじれ、袖口のたまり
  float y=u.y,c=u.x*6.2832,s=sign(p.x);float e=exp(-pow((y-.53)/.085,2.)),inn=.5+.5*cos(c);
  h+=(1.-abs(sin(y*62.+sin(c+.6)*1.7+vnoise(vec2(c*1.1,y*9.)+s*3.)*2.6)))*e*(.35+.65*inn)*.0042;
  h+=(vnoise(vec2(c*.9+y*5.5,y*7.)+s*7.)-.5)*.0046*smoothstep(.02,.18,y)+(vnoise(vec2(c*2.1-y*9.,y*17.)+s*5.)-.5)*.0016;
  h+=sin(y*120.+vnoise(vec2(c*1.4,4.))*4.)*exp(-pow((y-.90)/.07,2.))*.0010;
 }else h+=(vnoise(q*vec2(38.,24.))-.5)*.0012;
 if(pr>.9&&pr<1.1){h=(vnoise(vec2(u.x*58.,p.y*9.))-.5)*.0030+(vnoise(vec2(u.x*150.,p.y*26.))-.5)*.0009;}
 #elif defined(CLOTH)&&defined(PROC)&&PROC==4
 {float y=p.y;float e=exp(-pow((y-.105)/.030,2.)),c=u.x*6.2832;h+=(1.-abs(sin(y*260.+sin(c)*1.6+vnoise(vec2(c,y*30.))*3.)))*e*.0019+(vnoise(vec2(c*1.3,y*26.))-.5)*.0016;}
 #elif defined(CLOTH)&&defined(SATIN)
 {vec2 b=p.xy-vec2(0.,1.2415);b.x=abs(b.x);float r=length(b),th=atan(b.y,b.x);float g=exp(-pow(max(r-.006,0.)/.034,2.));h+=((.5+.5*sin(th*11.+vnoise(vec2(th*2.5,r*18.))*2.2))*.75+(.5+.5*sin(th*23.+2.1+vnoise(vec2(th*3.,r*26.))*2.))*.25*exp(-r/.020))*g*.0019+(vnoiseL(vec2(th*3.2,r*11.))-.5)*.0014*smoothstep(.006,.03,r);}
 #elif defined(CLOTH)&&defined(PLAIN)
 {float sx=p.x+sign(p.x)*(p.y-1.20)*.22;h+=(.5+.5*sin(sx*118.+vnoise(vec2(p.x*9.,p.y*13.))*5.))*.0021*smoothstep(.006,.022,abs(p.x))*(.55+.45*smoothstep(1.26,1.18,p.y))+(vnoise(vec2(p.x*24.,p.y*11.)+p.z*9.)-.5)*.0030;}
 if(p.z>.03&&p.y<1.26&&p.y>1.)h+=.0011*(1.-smoothstep(.0118,.0130,abs(p.x-.002)));
 #else
 h+=(vnoise(vec2(p.x*46.,p.y*15.)+p.z*12.)-.5)*.0026+(vnoise(vec2(p.x*100.,p.y*42.))-.5)*.0008;
 #endif
 return h;}
#endif
struct Surf{float h;float tone;float id;float dir;float m;};
// q[m] での高さ(0〜1 くらい)と明暗。w = 1画素の幅[m]
Surf surf(vec2 q,float w){
 Surf s;s.h=.5;s.tone=0.;s.id=.5;s.dir=1.;s.m=0.;vec2 u=q/uSize;float px=w/uSize,kp=1.-smoothstep(.20,.62,px);
 #if RK==1||RK==2||RK==3||RK==4
 #if RK==3
 vec4 y=weave(u,2.,1.,1.);const float per=2.;
 #elif RK==4
 vec4 y=weave(u,5.,4.,2.);y.x=mix(.8,y.x,.35)+.22*(vnoiseL(vec2(u.x*1.,u.y*.03))-.5);const float per=5.;
 #else
 vec4 y=weave(u,4.,2.,1.);const float per=4.;
 #endif
 float soft=1.;
 #if RK==2
 soft=.45;
 #endif
 float slub=vnoiseL(y.z>.5?vec2(floor(u.x)*7.3,u.y*.12):vec2(u.x*.12,floor(u.y)*5.1))-.5;
 s.h=mix(.55,y.x,kp*soft);s.id=mix(.5,y.y,kp);s.dir=y.z;
 #if RK==1||RK==2
 float ln=sin(6.2832*(u.y-u.x)/per);float kl=1.-smoothstep(.22,.70,px*1.15/per*2.);s.h+=ln*.20*kl*(1.-kp*.35)*soft;s.m=ln*kl;
 #endif
 float kf=1.-smoothstep(.10,.38,px);vec2 yl=y.z>.5?vec2(u.y*.55+u.x*.35,u.x*7.):vec2(u.x*.55+u.y*.35,u.y*7.);float fb=(vnoise(yl*vec2(3.,1.))*.5+vnoise(yl*vec2(7.,2.3)+5.)*.3+vnoise(q*9000.)*.2-.5)*kf;s.h=mix(s.h,.55,.22*kf)+fb*.34;s.id=mix(s.id,fract(s.id+fb*1.6+1.),.7*kf);
 s.tone=((s.id-.5)*.30+slub*.24*kp+s.m*.05+fb*.55)*uVary+(fbm4(q*55.)-.5)*.16*uVary;
 #if RK==1||RK==2
 {float m1=vnoiseL(q*380.)-.5,m2=vnoiseL(q*820.+7.)-.5,m3=vnoiseL(q*1700.+3.)-.5;s.tone+=(m1*.11+m2*.22+m3*.20)*uVary*(1.-kf*.7);s.h+=(m1*.30+m2*.55+m3*.50)*(1.-kp*.8);} // 離れても残る、毛織物のざらつき
 #endif
 #elif RK==5
 // 編み目: 1目 = V 字の2本の足。2目ごとに畝が立つ
 float c=u.x,f=fract(c)*2.-1.,row=u.y/.72+abs(f)*.62;float rr=fract(row),a=abs(f);
 float leg=sqrt(max(1.-pow((a-.52)/.50,2.),0.)),loop=leg*(.45+.55*sqrt(max(sin(PI*rr),0.)));
 float rib=.5+.5*cos(6.2832*u.x/2.+PI*.5);float kr=1.-smoothstep(.28,.85,px*.5*2.);
 s.h=mix(.55,loop,kp)*.62+rib*.55*kr+(1.-kr)*.27;s.id=mix(.5,hash21(vec2(mod(floor(c),613.),mod(floor(row),701.))),kp);
 s.tone=(s.id-.5)*.10*uVary+(fbm4(q*vec2(120.,260.))-.5)*.30*uVary;s.m=rib*kr;
 #elif RK==6
 vec2 wq=u+.35*(vec2(vnoise(u*.6),vnoise(u*.6+37.))-.5);vec3 v=cellsAt(wq);float big=fbm4(q*70.);
 float cell=smoothstep(.0,.42,v.y);float fine=vnoiseL(u*5.);
 s.h=mix(.7,cell*(.82+.18*v.z)+.10*(fine-.5),kp)+(big-.5)*.5;s.id=mix(.5,v.z,kp);s.tone=((s.id-.5)*.08+(big-.5)*.34)*uVary;
 #elif RK==7
 vec3 v=cellsAt(u);float pore=1.-smoothstep(.05,.30,v.x);float big=fbm4(q*46.),mid=fbm4(q*170.+9.);
 s.h=.7-pore*.35*kp+(big-.5)*.9+(mid-.5)*.28;s.tone=((big-.5)*.30+(mid-.5)*.10-pore*.05*kp)*uVary;
 #elif RK==8
 float big=fbm4(u*1.3);s.h=big;s.tone=(big-.5)*.20*uVary;
 #elif RK==9
 float br=vnoiseL(vec2(u.x*1.,u.y*.03))*.6+vnoiseL(vec2(u.x*2.7,u.y*.07+5.))*.4;float big=fbm4(q*300.);s.h=br*.7+big*.5;s.tone=((br-.5)*.25+(big-.5)*.25)*uVary;
 #elif RK==10
 float g=vnoiseL(u*1.6),big=fbm4(q*80.);s.h=g+.5*(big-.5);s.tone=((g-.5)*.14+(big-.5)*.30)*uVary;
 #elif RK==12
 vec3 v=cellsAt(u);float big=fbm4(q*40.);s.h=mix(.7,smoothstep(0.,.5,v.y),kp);s.m=fbm4(q*95.+11.);s.tone=((big-.5)*.10+(s.m-.5)*.10-(1.-smoothstep(0.,.35,v.y))*.05*kp)*uVary;
 #elif RK==13
 #ifdef HAIR
 q=hWave(q);float st=hStrand(q,w,uSize,1.7),lock=hLock(q);s.h=.5+(st-.5)*.75+(lock-.5)*.25*max(uHr1.z,.2);float ct=1.+.35*max(log2(uSize/.0011),0.);s.tone=((st-.5)*.75*ct+(lock-.5)*.5*uHr1.z-.12)*uVary;s.id=st;s.m=lock;
 #else
 float st=vnoiseL(vec2(u.x,u.y*.012))*.6+vnoiseL(vec2(u.x*.27,u.y*.006+3.))*.4;float lock=vnoiseL(vec2(u.x*.07,u.y*.003+9.));s.h=st*.75+lock*.25;s.tone=((st-.5)*.75+(lock-.5)*.5-.12)*uVary;
 #endif
 #endif
 return s;}
#if RK==1||RK==2||RK==5
const float DM=.34;
#elif RK==3
const float DM=.26;
#elif RK==4
const float DM=.14;
#elif RK==13||RK==9
const float DM=.10;
#elif RK==12||RK==7
const float DM=.05;
#elif RK==8
const float DM=.03;
#else
const float DM=.16;
#endif
float kp4(float w){return 1.-smoothstep(.0002,.0009,w);}
#define HX .0845
#define HY 1.4125
#define HZ .098
#define HB .088
#endif
`;
// 仕上げ: 横からの弱い光、影の濃さと色、階調
const TAIL=` #if RK!=11&&RK!=31
 {vec3 K=normalize(vec3(-L.x*.9-L.z*.25,.35,-L.z*.9+L.x*.25));float k=sat(dot(N,K))*sat(dot(N0,K)+.3);col+=al*k*vec3(.80,.90,1.)*.42*uKey*fo*(.4+.6*pow(1.-nv,1.5));}
 #endif
 #if RK!=11&&RK!=31
 {float sd=1.-sat(nl*1.3+.1)*sh;vec3 ht=vec3(pow(.5,uH1.x-1.));if(uH4.y>.5)ht*=mix(vec3(1.),uHc/max(max(uHc.r,max(uHc.g,uHc.b)),.05),.85);col*=mix(vec3(1.),ht,sd);} // 影の濃さと色
 #endif
 // 階調: 明るい所をなだらかに丸め、uFilm で暗部を締めて少し色を落とす(映画調)
 vec3 fl=col*.66;fl=fl*(2.51*fl+.03)/(fl*(2.43*fl+.59)+.14)*1.16;float lm=dot(fl,vec3(.2126,.7152,.0722));fl=mix(vec3(lm),fl,.90)*mix(vec3(.96,1.,1.05),vec3(1.03,1.,.96),sat(lm*1.6));
 col=mix(mix(col,1.-exp(-col*1.25),smoothstep(.55,1.3,max(col.r,max(col.g,col.b)))*.8),fl,uFilm);
`;
/** 布、髪、静止姿勢のどれかから、模様の座標 q[m] とその画素ごとの差 qx, qy */
export const COORD=` #if defined(HAIR)&&(RK==13||RK==21)
 vec2 q=vHair.xy,qx=dFdx(q),qy=dFdy(q);
 #elif defined(CLOTH)
 vec2 q=vUVm,qx=dFdx(vUVm),qy=dFdy(vUVm);
 if(vParam>1.5&&vParam<2.5)q=vec2(0.);
 #elif defined(TEX)&&!defined(ATLAS)
 vec2 q=vUv2*vec2(.30,.60),qx=dFdx(q),qy=dFdy(q);
 #elif defined(ATLAS)&&(RK==13||RK==21)
 vec2 hp=vec2(abs(vRest.x),vRest.z+.005);vec3 rx=dFdx(vRest),ry=dFdy(vRest);float hr=max(dot(hp,hp),.0004),hs=vRest.x<0.?-1.:1.; // 髪: 頭の軸のまわりの角度と高さ。毛がつむじから毛先へ流れる
 vec2 q=vec2(atan(hp.x,hp.y)*.095,vRest.y),qx=vec2((hp.y*rx.x*hs-hp.x*rx.z)/hr*.095,rx.y),qy=vec2((hp.y*ry.x*hs-hp.x*ry.z)/hr*.095,ry.y);
 #else
 vec3 an=abs(vRestN),rx=dFdx(vRest),ry=dFdy(vRest);vec2 q,qx,qy; // 面の向きで選んだ2軸。つなぎ目で傾きが暴れないよう、微分は位置から取る
 if(an.y>an.x&&an.y>an.z){q=vRest.xz;qx=rx.xz;qy=ry.xz;}else if(an.x>an.z){q=vRest.zy;qx=rx.zy;qy=ry.zy;}else{q=vRest.xy;qx=rx.xy;qy=ry.xy;}
 #endif
`;
/** 模様の高さ、しわ、縫い目から、細かい向き N を作る */
export const RELIEF=` #if RK<=5
 q+=(vec2(vnoise(q*55.),vnoise(q*55.+31.))-.5)*.0011; // 糸の通りの、わずかなゆらぎ
 #endif
 Surf s=surf(q,w);
 #if RK==13
 float hx=dFdx(s.h),hy=dFdy(s.h); // 髪は画素どうしの差から傾きを取る(3回の計算を1回に)
 #else
 float hx=surf(q+qx,w).h-s.h,hy=surf(q+qy,w).h-s.h;
 #endif
 float nap=0.;
 #if RK==1||RK==2||RK==3||RK==5
 {float e=fibre(q);hx+=(fibre(q+qx)-e)*.55*uFuzz;hy+=(fibre(q+qy)-e)*.55*uFuzz;nap=e;}
 #endif
 // 縫い目と布の端: 沈んだ線、両側のふくらみ、引きつり。しわも同じ傾きに足す(単位は m)
 float seam=0.,thread=0.,fx=0.,fy=0.,ridge=0.;
 #if RK<=5
 {vec2 un=vec2(0.),ux=vec2(0.),uy=vec2(0.);float pr=9.;
  #ifdef CLOTH
  un=vUVn;ux=dFdx(vUVn);uy=dFdy(vUVn);pr=vParam;
  #endif
  vec3 dx=dFdx(vRest),dy=dFdy(vRest);float f0=foldH(vRest,un,q,pr);fx=(foldH(vRest+dx,un+ux,q+qx,pr)-f0)*uFold;fy=(foldH(vRest+dy,un+uy,q+qy,pr)-f0)*uFold;
  #if defined(CLOTH)&&defined(PLAIN)
  if(vRest.z>.03&&vRest.y<1.26&&vRest.y>1.){float a=abs(vRest.x-.002),ln=exp(-pow((a-.0096)/.0004,2.))*smoothstep(.12,.22,abs(fract(vRest.y*330.)-.5));seam=max(exp(-pow((a-.0128)/.0008,2.)),ln*.5)*min(uStitch,1.);}
  #endif
  #if defined(CLOTH)&&defined(PROC)&&(PROC==3||PROC==4)
  // sd: 縫い目までの距離[m]、tp: 糸の線までの距離、al2: 縫い目に沿う長さ
  vec2 sdv=vec2(1.),ex=vec2(1.);float al2=q.y;
  #if PROC==3
  if(pr<.1){float a=abs(un.x);sdv=vec2(min(abs(a-.25),abs(a-.5))*.72,1.);ex=vec2(un.y*.49,1.);}
  else if(pr<.3){float a=abs(un.x);sdv=vec2(abs(a-.25)*.246,1.);ex=vec2((1.-un.y)*.50,1.);}
  else if(pr>.9&&pr<1.1){ex=vec2((1.-un.y)*.30,1.);}
  #else
  ex=vec2(un.y*.314,1.);
  #endif
  #define RID(d) (-exp(-pow((d)/.0008,2.))*.0007+exp(-pow(((d)-.0032)/.0028,2.))*.0005)
  float pk=sin(al2*900.+vnoise(vec2(al2*120.,2.))*4.)*.00022;
  float d0=sdv.x,dX=d0+dFdx(d0),dY=d0+dFdy(d0);float h0=RID(d0)+pk*exp(-d0/.006);
  fx+=(RID(dX)-RID(d0)+(sin((al2+qx.y)*900.+vnoise(vec2((al2+qx.y)*120.,2.))*4.)*.00022-pk)*exp(-d0/.006))*uStitch;fy+=(RID(dY)-RID(d0)+(sin((al2+qy.y)*900.+vnoise(vec2((al2+qy.y)*120.,2.))*4.)*.00022-pk)*exp(-d0/.006))*uStitch;
  seam=exp(-pow(d0/.0009,2.))*min(uStitch,1.);
  // 裾: 折り返しの厚みと、内側 9mm の縫い糸
  float e0=ex.x,eX=e0+dFdx(e0),eY=e0+dFdy(e0);
  #define EDG(e) (.0011*(1.-exp(-max(e,0.)/.0016))-.0006*smoothstep(.0075,.0105,e))
  fx+=(EDG(eX)-EDG(e0))*uStitch*.8;fy+=(EDG(eY)-EDG(e0))*uStitch*.8;ridge=exp(-max(e0,0.)/.0014)*min(uStitch,1.);
  #if PROC==3
  {float st=abs(e0-.0085),dash=smoothstep(.18,.30,abs(fract(q.x*260.)-.5));thread=(1.-smoothstep(.00022,.00055,st))*dash*(1.-smoothstep(.0004,.0011,w))*min(uStitch,1.);}
  #endif
  #endif
 }
 #endif
 float dep=uDepth*DM*uSize;                                     // 高さ[m]
 vec3 R1=cross(py,N0),R2=cross(N0,px);float det=dot(px,R1);vec3 g=sign(det)*((hx*R1+hy*R2)*dep+fx*R1+fy*R2);
 float sl=length(g)/max(abs(det),1e-12);g*=min(1.,1.15/max(sl,1e-4));          // 傾きの上限(粒立ち止め)
 vec3 N=normalize(abs(det)*N0-g);if(dot(N,V)<.02)N=normalize(N+V*(.03-dot(N,V)));
`;
// base: 線形の地の色, sh: 落ち影(1=光)。戻り値は線形の色(a はレンズの濃さ)
export const REAL_FS=`
#ifdef REAL
/*GEM<*/ /*GEM>*/
vec4 realColor(vec3 N0,vec3 V,vec3 L,vec3 base,float sh,float fold){
 fold=sat(mix(1.,fold,uH2.x));float wp=uH3.w;vec3 P=-vV,px=dFdx(P),py=dFdy(P);
${COORD} #if defined(GUV)&&RK>20
 q=vGuv;qx=dFdx(q);qy=dFdy(q);
 #endif
 float w=sqrt(max(dot(qx,qx),dot(qy,qy)))+1e-7;
 #if RK>20
 {
 #ifdef HAIR
 q=hWave(q);
 #endif
 MatIn m;m.P=vRest;m.Nr=normalize(vRestN);m.uv=q;m.N=N0;m.V=V;m.L=L;m.base=base;m.px=w;m.size=uSize*1000.;m.depth=uDepth;m.gloss=uGloss;m.rough=uRough;m.vary=uVary;
 vec3 R1=cross(py,N0),R2=cross(N0,px);float det=dot(px,R1);m.T=(px*qy.y-py*qx.y)*sign(qx.x*qy.y-qx.y*qy.x);m.T=normalize(dot(m.T,m.T)<1e-22?px:m.T*1e5);
 #if RK==21
  #ifdef GEM2
  #define HVAR 1.31
  #else
  #define HVAR 1.08
  #endif
  #ifdef HAIR
  {vec3 D=normalize(vHd.xyz+N0*uHr2.z*.55);m.T=cross(D,N0);m.N=N0;m.size*=4.;m.depth*=1.25;m.gloss*=1.25;m.rough*=.8*mix(1.,uHr2.y,.6);m.vary*=HVAR;} // 髪のつまみの最初の値が、作者の最初の値になる倍率
  #else
  m.size*=4.;m.depth*=1.25;m.gloss*=1.25;m.rough*=.8;m.vary*=HVAR;
  #endif
 #elif RK==27
 m.T=cross(N0,m.T);
 #elif RK==28
 {float sd=vRest.x<0.?-1.:1.;m.uv=vec2(vRest.x-sd*uIris.x,vRest.y-uIris.y)/uIris.zw;m.T=vec3(1.,0.,0.);m.size=uIris.z*2000.;m.base=uBase*uTint;}
 #endif
 MatOut o;
 #if defined(GEM2)&&RK!=21
 // 測って作成: しわは静止姿勢の位置 P からも作るので、隣の点では P もずらす。模様が画素より細かくなる遠くでは、隣の点を計算せず、画素どうしの差ですませる
 o=MATFN(m);float hx=dFdx(o.h),hy=dFdy(o.h);{vec3 Px=dFdx(vRest),Py=dFdy(vRest);if(w<uSize*.45){MatIn a=m;a.uv=q+qx;a.P=m.P+Px;hx=MATFN(a).h-o.h;a.uv=q+qy;a.P=m.P+Py;hy=MATFN(a).h-o.h;}}
 #elif RK==22||RK==28||RK==31||RK==21
 o=MATFN(m);float hx=dFdx(o.h),hy=dFdy(o.h);
 #else
 o=MATFN(m);float hx,hy;{MatIn a=m;a.uv=q+qx;hx=MATFN(a).h-o.h;a.uv=q+qy;hy=MATFN(a).h-o.h;} // 画素どうしの差だと升目が出る質感は、隣の点の高さを計算する
 #endif
 #if RK==26||RK==27
 {vec2 un=vec2(0.),ux=vec2(0.),uy=vec2(0.);float pr=9.;
  #ifdef CLOTH
  un=vUVn;ux=dFdx(vUVn);uy=dFdy(vUVn);pr=vParam;
  #endif
  float f0=foldH(vRest,un,q,pr);hx+=(foldH(vRest+dFdx(vRest),un+ux,q+qx,pr)-f0)*uFold;hy+=(foldH(vRest+dFdy(vRest),un+uy,q+qy,pr)-f0)*uFold;}
 #endif
 vec3 g=sign(det)*(hx*R1+hy*R2);float sl=length(g)/max(abs(det),1e-12);g*=min(1.,1.15/max(sl,1e-4));
 vec3 N=normalize(abs(det)*N0-g);if(dot(N,V)<.02)N=normalize(N+V*(.03-dot(N,V)));m.N=N;
 #if RK==21&&defined(HAIR)
 m.N=normalize(mix(N0,N,.5));
 #endif
 o=MATFN(m);
 #if RK==27
 vec3 al0=o.albedo;o.spec*=1.9*mix(vec3(1.),al0/max(max(al0.r,max(al0.g,al0.b)),.05),.45);o.albedo*=.80; // 帯の光がこの光の強さでは沈むので、持ち上げる
 #endif
 float nv=sat(dot(N,V)),nl=dot(N,L)-uH1.y*.5,nl0=dot(N0,L)-uH1.y*.5,nv0=sat(dot(N0,V)),fo=mix(.40,1.,fold),alpha=1.;vec3 al=clamp(o.albedo,0.,1.);
 vec3 skyD=mix(vec3(.50,.45,.44),vec3(.94,.97,1.03),N.y*.5+.5)*uAmb*.27,key=vec3(1.,.965,.92)*uKey*.95,col;
 #if RK==22
 {float wl=sat((nl+.42+wp)/(1.42+wp));vec3 dif=pow(vec3(wl),vec3(1.10,1.10+.65*uH4.x,1.10+.9*uH4.x));col=al*(skyD*1.1*fo+key*dif*mix(.25,1.,sh))*o.ao+o.spec*uKey*mix(.35,1.,sh);}
 #elif RK>=23&&RK<=25||RK==30
 col=al*(skyD*fo+key*sat(nl)*sh)+o.spec*uEnv*1.45*mix(.62,1.,sh)*mix(.6,1.,fold); // 反射が主役。落ち影では少し暗く
 #elif RK==31
 {vec3 rf=o.spec*uEnv;float lum=max(rf.r,max(rf.g,rf.b));alpha=sat(o.alpha+lum);col=(al*(skyD+key*.5)*o.alpha+rf)/max(alpha,.02);col=min(col,vec3(1.1));}
 #elif RK==28
 {float hi=smoothstep(.50,.56,min(base.r,min(base.g,base.b)));al=mix(al,base,hi);col=al*(skyD*1.2+key*sat((nl0+.5)/1.5)*mix(.5,1.,sh))*mix(1.,o.ao,1.-hi)+o.spec*uKey*mix(.4,1.,sh)*(1.-hi);} // 絵の白い光の点は残す
 #else
 {
  #if RK==21
  float wr=.35+wp;
  al=clamp(mix(vec3(dot(al,vec3(.3,.59,.11))),al,1.28),0.,1.)*.88;
  #ifdef INNER
  al*=.42;o.spec*=.25;
  #endif
  sh*=mix(.55,1.,fold);
  #elif RK==33
  float wr=.40+wp;
  #elif RK==26||RK==27||RK==32
  float wr=.22+wp;
  #else
  float wr=.10+wp;
  #endif
  float dif=sat((nl+wr)/(1.+wr))*mix(.72,1.,fold);col=al*(skyD*fo+key*dif*mix(.12,1.,sh))*o.ao+o.spec*uKey*mix(.28,1.,sh)*mix(.6,1.,fold);}
 #if RK==21&&defined(HAIR)
 if(uHr3.y>.001){vec3 lt=al/max(max(al.r,max(al.g,al.b)),.08);lt=mix(lt,vec3(1.),.25)*sqrt(max(max(al.r,max(al.g,al.b)),.01));float ed=pow(1.-nv0,2.2);col+=uHr3.y*lt*lt*key*(.50*sat(.25-nl0)*(.5+.5*ed)+.42*ed*(.45+.55*vHair.z)+.25*pow(sat(dot(V,-L)),4.));}
 #endif
 #endif
${TAIL} return vec4(max(col,0.),alpha);}
 #else
${RELIEF} float nv=sat(dot(N,V)),nl=dot(N,L)-uH1.y*.5,nl0=dot(N0,L)-uH1.y*.5,nv0=sat(dot(N0,V));vec3 H=normalize(L+V);float nh=sat(dot(N,H)),vh=sat(dot(V,H));
 float cav=mix(1.,sat(.22+s.h*1.28),uAO)*(1.-seam*.45*uAO);
 vec3 al=base*(1.+s.tone)*(1.+nap*.55*uFuzz);al=clamp(al,0.,1.);
 #if RK<=5
 float str=uStray>.01?strayHair(q,w)*uStray:0.;al=mix(al,al*.35+.42,str*.62);al=mix(al,al*1.18+.03,thread*.7);al*=1.+ridge*.10;
 al*=mix(vec3(1.),vec3(1.)+(vec3(s.id,fract(s.id*7.1),fract(s.id*13.7))-.5)*vec3(.16,.09,.12),uVary);  // 糸ごとの色の違い
 #endif
 vec3 skyD=mix(vec3(.50,.45,.44),vec3(.94,.97,1.03),N.y*.5+.5)*uAmb*.27;
 float rim=pow(1.-nv0,4.);vec3 R=reflect(-V,N);vec3 key=vec3(1.,.965,.92)*uKey*.95;
 float fo=mix(.40,1.,fold);                                     // v5 に焼いてある、ひだや重なりの暗さ
 vec3 col=vec3(0.);float alpha=1.;
 #if RK<=5
 // 布: 回り込む拡散、毛羽の光(Charlie)、糸に沿う細長いつや
 float wr=.18+.22*sat(uFuzz)+wp;float dif=sat((nl+wr)/(1.+wr))*mix(1.,sat((nl0+wr)/(1.+wr)),.35);
 dif*=mix(.72,1.,fold);
 #if RK==3
 al*=.84;
 #endif
 col=al*(skyD*cav*fo+key*dif*sh*cav);
 float sr=mix(.35,.6,sat(uFuzz)),sinh2=sqrt(max(1.-nh*nh,0.)),Dc=(2.+1./sr)*pow(sinh2,1./sr)*.159,Vc=1./(4.*(sat(nl)+nv-sat(nl)*nv)+.12);
 vec3 shc=mix(vec3(1.),al/max(max(al.r,max(al.g,al.b)),.05),.55)*mix(.35,1.,sqrt(max(al.r,max(al.g,al.b))));
 col+=shc*uSheenR*(Dc*Vc*sat(nl)*sh*key*.55+pow(1.-nv,3.)*(skyD*.55)*(1.+nap*1.4*uFuzz))*cav;
 {vec3 Tu=normalize(px*qy.y-py*qx.y+1e-12),Tv=normalize(py*qx.x-px*qy.x+1e-12);vec3 T=s.dir>.5?Tv:Tu;T=normalize(T-N*dot(T,N));
  float th=dot(T,H),ex=mix(160.,7.,sqrt(uRough));float ks=pow(max(1.-th*th,0.),ex*.5)*smoothstep(-.1,.35,nl)*sh;
  float kn=pow(nh,ex*.35);vec3 er=envL(normalize(R+T*0.),sat(uRough*.9+.12),L);
  float F=.05+.5*pow(1.-nv,5.);
  #if RK==4
  #ifndef SATIN
  vec3 Tw=Tv;float st=(vnoiseL(vec2(q.x*900.,q.y*12.))-.5)*.5+(vnoiseL(vec2(q.x*2600.,q.y*30.))-.5)*.3*kp4(w); // 布のたて糸の向きの光
  #else
  vec2 rb=vRest.xy-vec2(0.,1.2415);rb/=max(length(rb),.004);vec3 Tw=normalize(Tu*rb.x+Tv*rb.y+1e-9); // リボン: 結び目から広がる向き
  float acr=dot(vRest.xy,vec2(-rb.y,rb.x)),ang=atan(rb.y,abs(rb.x)+1e-5);float rr=length(vRest.xy-vec2(0.,1.2415)),st=(vnoiseL(vec2(ang*150.,rr*26.))-.5)*.6+(vnoiseL(vec2(ang*420.,rr*60.))-.5)*.4*kp4(w);
  #endif
  vec3 Ns=normalize(mix(N0,N,.80));Tw=normalize(Tw-Ns*dot(Tw,Ns));vec3 Bw=cross(Ns,Tw);
  float NH=max(dot(Ns,H),.05),tH=dot(Tw,H)/NH,bH=(dot(Bw,H)+st*.16)/NH;float wid=mix(.05,.30,uRough);
  float a1=exp(-(tH*tH/.55+bH*bH/(wid*wid))),a2=exp(-(tH*tH/1.6+bH*bH/(wid*wid*9.)));
  float nls=smoothstep(-.15,.55,dot(Ns,L))*mix(.25,1.,sh);vec3 spc=mix(vec3(1.),al*2.6+.06,.66);
  float sky2=smoothstep(.15,1.,Ns.y+st*.35)*(1.-abs(dot(Tw,V))*.5),edg=smoothstep(.10,.34,nv0); // ふちは薄く暗く落とす
  col*=.66+.16*st;col=mix(col*.72,col,edg);
  col+=spc*uGloss*edg*((a1*.62+a2*.06)*(1.+st*1.5)*nls*key+al*sky2*.20*uEnv*(1.+st*1.2));
  #else
  col+=uGloss*(ks*kn*.20*key+er*F*.22*uEnv*mix(.5,1.,sh))*cav;
  #endif
 }
 #elif RK==6||RK==7||RK==8||RK==10
 // 革、樹脂、ゴム: 地の拡散 + 地のつや + 表面の膜(うすい透明の層)

 #if RK==6||RK==7
 al*=mix(vec3(.80),al*.8+.42,.6);
 #endif
 float dif=sat((nl+.10+wp)/(1.10+wp));col=al*(skyD*cav*fo+key*dif*sh*cav);
 #if RK==8

 { // 樹脂の奥行き: 中のむら、薄い縁ほど明るく透け、光の反対側へ抜ける光
  float cl=fbm4(vRest.xy*130.+vRest.z*90.)*.65+vnoise(vRest.xy*420.+vRest.zz*300.)*.35;vec3 deepc=al*al*1.5;
  float th=pow(nv0,1.15);vec3 glow=clamp(al*1.9+vec3(.10,.02,.05),0.,1.);vec3 body=mix(glow,deepc*.62,sat(smoothstep(.25,.95,th)*uTrans));body*=1.+(cl-.5)*.9*uTrans*uVary;
  vec3 Lt=normalize(-L+N0*.9);float back=pow(sat(dot(N0,-L)*.5+.5),2.)*.35+pow(sat(dot(V,Lt)),4.)*.5;
  col=mix(col,body*(skyD*fo*1.25+key*(dif*.62+.16)*mix(.55,1.,sh)),min(uTrans,1.)*.95)+glow*back*.50*uTrans*uKey*mix(.45,1.,sh);
  float el=smoothstep(.16,.30,nv0)*(1.-smoothstep(.34,.52,nv0));col+=mix(glow,vec3(1.,.93,.97),.55)*el*(.16+.52*sat(N0.y*.7+.45))*uGloss*uTrans*mix(.5,1.,sh)*uEnv;} // ふちの細い光
 #endif
 float r1=sat(uRough+.12+.25*uVary*(s.h-.6)*(RK==8?.0:1.));col+=(ggx(nh,sat(nl),nv,r1)*sat(nl)*sh*key*.045*3.14+envL(R,r1,L)*(.022+.16*pow(1.-nv,5.))*uEnv*cav*mix(.6,1.,sh))*mix(.5,1.,sat(uGloss));
 vec3 Nc=normalize(mix(N,N0,RK==8?.9:.72));float nhc=sat(dot(Nc,H)),nvc=sat(dot(Nc,V));float rc=max(uRough*.42,.05),Fc=.04+.96*pow(1.-nvc,5.);
 vec3 Rc=reflect(-V,Nc);float oc=mix(.35,1.,sh)*smoothstep(-.9,.1,Rc.y+.35);
 float cg=uGloss;
 #if RK==10
 cg*=.25;
 #endif
 col*=1.-Fc*cg*.6;col+=cg*(ggx(nhc,sat(dot(Nc,L)),nvc,rc)*sat(dot(Nc,L))*sh*key*.05*3.14+envL(Rc,rc,L)*Fc*uEnv*oc);
 #if RK==8
 {float hx2=abs(vRest.x);vec2 c=vec2(hx2-HX,vRest.y-HY);float pin=step(HZ,vRest.z)*(1.-smoothstep(.0013,.00155,min(length(c-vec2(0.,.0019)),length(c+vec2(0.,.0019)))));float bar=step(HX-.004,hx2)*smoothstep(.0004,.0002,abs(abs(vRest.z-HB)-.0016))*.0+step(HX-.004,hx2)*(1.-smoothstep(.0024,.0027,abs(vRest.z-HB)));float m=max(pin,bar)*uHinge*uTrans;
  if(m>.001){vec3 Nm=N0;vec3 Rm=reflect(-V,Nm);vec3 mc=vec3(.80,.78,.76)*(envL(Rm,.18,L)*uEnv*1.05+ggx(sat(dot(Nm,H)),sat(nl0),nv0,.2)*sat(nl0)*sh*key)*(1.-.55*(1.-smoothstep(.0002,.0005,abs(abs(vRest.z-HB)-.0008)))*bar);col=mix(col,mc,sat(m));}}
 #endif
 #elif RK==9
 vec3 F=al+(1.-al)*pow(1.-nv,5.);vec3 Rb=normalize(R+vec3(0.,(s.h-.5)*.25*uRough,0.));
 col=F*(envL(Rb,uRough,L)*uEnv*.95*uGloss*mix(.65,1.,sh)+ggx(nh,sat(nl),nv,max(uRough,.12))*sat(nl)*sh*key*1.1)+al*skyD*.25;
 #elif RK==11
 // ゆるい丸みのある薄い板。前と後ろの面の2つの映り込みと、膜の色(青緑から紫)
 vec3 Nb=normalize(N0+vec3(vRest.x-sign(vRest.x)*uEye.x,(vRest.y-uEye.y)*1.2,0.)*5.5);vec3 Rl=reflect(-V,Nb),R2b=reflect(-V,normalize(N0+vec3(vRest.x-sign(vRest.x)*uEye.x,(vRest.y-uEye.y)*1.2,0.)*-2.5));
 float nb=sat(dot(Nb,V)),F=.045+.955*pow(1.-nb,5.);vec3 e=(envL(Rl,uRough,L)+envL(R2b,uRough+.05,L)*.5)*uEnv;float hs=pow(sat(dot(Nb,H)),mix(2200.,80.,uRough))*3.;
 vec3 film=mix(vec3(1.),mix(vec3(.35,1.05,.80),vec3(.75,.45,1.15),sat((1.-nb)*2.6+vRest.y*0.)),min(uCoat,1.));
 vec3 Vl=normalize(V+vec3(0.));float bd=dot(normalize(vec3(-L.z,0.,L.x)),Rl)*1.3+Rl.y*.9;float streak=smoothstep(.0,.05,bd+.10)*(1.-smoothstep(.16,.24,bd+.10))+.55*smoothstep(.0,.03,bd-.20)*(1.-smoothstep(.05,.08,bd-.20));
 vec3 rf=(e*(F*2.6+.05)+hs*.8+streak*vec3(.9,.96,1.)*.17*uEnv)*film*uGloss;float lum=max(rf.r,max(rf.g,rf.b));alpha=sat(lum*1.25+.035*uGloss);col=rf/max(alpha,.02);col=min(col,vec3(1.1));
 #elif RK==12
 // 肌: 影の境目に血の色がにじむ
 al*=mix(vec3(1.,.90,.83),vec3(1.,.80,.72),sat((s.m-.42)*2.2)*uVary);float wl=sat((nl+.42+wp)/(1.42+wp));vec3 dif=pow(vec3(wl),vec3(1.10,1.10+.65*uH4.x,1.10+.9*uH4.x));col=al*(skyD*1.1*fo+key*dif*mix(.25,1.,sh));
 col+=uGloss*(ggx(nh,sat(nl),nv,sat(uRough))*sat(nl)*sh*key*.028*3.14*1.5*(.55+.9*s.m)+envL(R,sat(uRough+.1),L)*(.022+.22*pow(1.-nv,5.))*uEnv*.7);
 #elif RK==13
 {
  #ifdef HAIR
  vec3 Tv=normalize(vHd.xyz);
  #else
  vec3 Tv=normalize(py*qx.x-px*qy.x+1e-12);
  #endif
  vec3 T=normalize(Tv-N0*dot(Tv,N0));
  #ifdef HAIR
  float gj=(s.h-.5)*.5*uHr3.x+(s.m-.5)*.22*(uHr3.x-min(uHr3.x,1.)),gs=-uHr2.z*.55,gk=1./(uHr2.y*uHr2.y),g2=uHr2.w;
  #else
  float gj=(s.h-.5)*.5,gs=0.,gk=1.,g2=1.;
  #endif
  T=normalize(T+N0*gj);float dif=sat((nl0+.35+wp)/(1.35+wp));
  al=clamp(mix(vec3(dot(al,vec3(.3,.59,.11))),al,1.28),0.,1.);
  #ifdef INNER
  al*=.42;
  #endif
  sh*=mix(.55,1.,fold);col=al*.84*(skyD*fo*mix(.62,1.,sh)*(.55+.9*s.h)+key*dif*mix(.22,1.,sh));float ex=mix(260.,14.,sqrt(uRough))*gk;float a1=dot(normalize(T+N0*(.10+gs)),H),a2=dot(normalize(T-N0*(.12-gs)),H);
  col+=uGloss*smoothstep(-.15,.4,dot(N0,L))*(pow(max(1.-a1*a1,0.),ex*.5)*.16*key+pow(max(1.-a2*a2,0.),ex*.2)*.28*g2*al*key)*(.45+s.h)*mix(.4,1.,sh);
  #ifdef HAIR
  if(uHr3.y>.001){vec3 lt=al/max(max(al.r,max(al.g,al.b)),.08);lt=mix(lt,vec3(1.),.25)*sqrt(max(max(al.r,max(al.g,al.b)),.01));float ed=pow(1.-nv0,2.2);col+=uHr3.y*lt*lt*key*(.50*sat(.25-nl0)*(.5+.5*ed)+.42*ed*(.45+.55*vHair.z)+.25*pow(sat(dot(V,-L)),4.))*(.6+.8*s.h);}
  #endif
 }
 #endif
${TAIL} return vec4(max(col,0.),alpha);
 #endif
}
#endif
`;
