// 水彩: 白い紙に、透き通る絵の具をのせた塗り。暗い所は色を重ねて濃くし、塗りの端に色が溜まる。
import {LAB} from './lab.js';import {PAINT} from './paint.js';
export const WATER={
 name:'水彩',bg:'cel',hair:'c',line:'tone',shade:'tone',
 note:'白い紙に透き通る絵の具をのせた塗りです。塗りの端に色が溜まり、ところどころにじみます。',
 d:{wt:.35,bl:.85,pool:.95,gz:.65,gr:.5,wh:.5,vio:.5,sat:1.1,c1:'',c3:''},
 P:[['wt','水の多さ',0,1,.01],['bl','にじみ',0,1.5,.01],['pool','端の色の溜まり',0,1.5,.01],['gz','影の重ね塗り',0,1.5,.01],['gr','紙の目',0,1.5,.01],['wh','紙の白の残し方',0,1.5,.01],['vio','影の色づき',0,1.5,.01],['sat','鮮やかさ',.5,1.6,.01]],
 C:[['c1','紙の色','#fdfbf5'],['c3','影の色','#6a78b8']],
 sh:{dk:1,col:'',pos:0,soft:.3,sm:.8,recv:1,cast:1,gap:1},shP:['dk','pos','soft','sm'],
 lineStd:{w:.45,pen:.9,fix:1,col:'#6a5a5e',ia:.45,ih:.2,ip:.8},
 set(u,p){u.uS1.value.set(p.wt,p.bl,p.pool,p.gz);u.uS2.value.set(p.gr,p.wh,p.vio,p.sat);u.uC1.value.set(p.c1||'#fdfbf5');u.uC3.value.set(p.c3||'#000');u.uS3.value.set(0,0,p.c3?1:0,0)},
 glsl:LAB+PAINT+`
// 絵の具を n 回のせた色。紙の白を、地の色の分だけ吸い取る
vec3 glaze(vec3 b,float n){return pow(clamp(b,vec3(.012),vec3(.995)),vec3(n));}
vec4 styColor(vec3 N0,vec3 Nd,vec3 V,vec3 L,vec3 b0,vec3 tint,float d,float dd,float shm,float sh,float fold){
 float w=pxm(),nv=max(dot(N0,V),0.);vec3 A=okl(b0);A.yz*=uS2.w;vec3 base=unl(A),paper=uC1;
 // にじみ: 大きい模様と細かい模様で、塗りの境目を揺らす
 float n1=n3(vRest*vec3(17.,13.,17.)),n2=n3(vRest*46.+5.),n4=n3(vRest*130.+11.),wob=((n1-.5)*.9+(n2-.5)*.5+(n4-.5)*.22)*uS1.y*FACEK;
 float g=solid(2.6,w)*.6+solid(5.5,w)*.4,gp=(g-.5)*uS2.x; // 紙の目
 float gz=smoothstep(0.,.28,dot(Nd,L)),k=mix(1.,sh,gz),x=min(dd,mix(.20,1.,k))*mix(.94,1.,k)+wob*.17+gp*.035;
 // 1回目: 全体に薄く。光の当たる所は紙が残る
 float hw=mix(.012,.16,clamp(uH1.z*.5+max(wob,0.)*.9,0.,1.)),lt=smoothstep(.70,1.02,x+wob*.15),D=mix(1.12,.62,uS1.x)*(1.-lt*.55*uS2.y)*(1.+wob*.55)*(1.+gp*.55);
 // 2回目: 影の形に重ねる。乾いた端は色が溜まって濃い線になる
 float e1=1.-smoothstep(.5-hw,.5+hw,x),e2=1.-smoothstep(.26-hw,.26+hw,x),ed=exp(-pow((x-(.5-hw*.6))/(.018+hw*.35),2.))*step(x,.5+hw)*(1.-clamp(max(wob,0.)*2.2,0.,1.));
 vec3 S=shadeLab(base,tint,uH1.x,uS2.z);if(uS3.z>.5)S=dye(S,uC3,.85);if(uH4.y>.5)S=dye(S,uHc,.7);vec3 wash=clamp(unl(vec3(min(S.x/max(A.x,.05),1.)*.97,S.yz*.55+vec2(.004,-.020)*uS2.z)),.05,1.);
 D+=ed*.30*uS1.z;
 // 形の端(輪郭)に溜まる色
 float rimD=smoothstep(.55,.06,nv+(n2-.5)*.25*uS1.y),thin=smoothstep(.10,.34,nv);D+=rimD*.42*uS1.z*mix(.55,1.,n1);
 D=max(D,.12);vec3 pig=glaze(base,D);pig*=mix(vec3(1.),wash,e1*uS1.w*(.85+.3*n2))*mix(vec3(1.),wash*.5+.5,e2*uS1.w*.8);
 // 色の移り: 乾く前に混ざった別の色
 {vec3 q=okl(pig);q.yz+=(vec2(n1,n3(vRest*21.+19.))-.5)*.045*uS1.y*(1.-.5*SKIN);q.yz+=vec2(.022,.010)*SKIN*e1;pig=unl(q);}
 // 粒の残り(顔料が紙のくぼみに溜まる)
 pig*=1.-max(gp,0.)*.28*(1.-dot(pig,vec3(.3,.6,.1)))-max(-gp,0.)*.05;
 vec3 col=pig*paper;float wl=0.;
 #if defined(HAIR)&&RK==13
 {vec2 hq=hWave(vHair.xy);col*=mix(vec3(1.),mix(vec3(.72,.70,.80),vec3(1.06),smoothstep(.25,.75,hLock(hq)+wob*.3)),.55*uVary);
  // つや: 塗り残した明るい帯。水でぼかすので、毛先のようなぎざぎざは付けず、束ごとにゆるく揺らしてにじませる
  float g0=max(uHr2.y,.01),p=normalize(vRest-uHrC).y-.66-uHr2.z*.3+uHr3.x*(vnoise(vec2(hq.x/uHr1.y*.55,4.))-.5)*.11+(n2-.5)*.035*uS1.y+(n4-.5)*.02*uS1.y;
  wl=smoothstep(.088*g0,.022*g0,abs(p))*smoothstep(.15,.5,nv)*min(1.,uS2.y*.9+uHr4.z*.8)*smoothstep(.4,.75,x)*(.66+.3*n1);}
 #else
 {float nh=max(dot(N0,normalize(L+V)),0.);
  #if RK==4||RK==6||RK==7
  wl=smoothstep(.94,.975,nh+wob*.02)*.7;
  #elif RK==8||RK==9||RK==11
  wl=smoothstep(.965,.985,nh);
  #endif
  #if RK==9
  {float ry=reflect(-V,N0).y*.5+.5;col*=mix(1.15,.55,smoothstep(.40,.50,ry)*(1.-smoothstep(.52,.66,ry)));}
  #endif
  wl*=uS2.y*1.5;}
 #endif
 col=mix(col,paper*mix(vec3(.99),unl(vec3(max(.90,A.x),A.yz*.30)),float(RK==13)),clamp(wl,0.,1.));
 return vec4(col,uAlpha);}
`};
