// SDF を光の計算に使う試作2つの式。小さい画面で計算する側(SDL_LOW)と、塗りの式で使う側(SDL_USE)。どれも初期は切で、切の間は式ごと入らない。
// SDE=空いている向きの環境光と、近くの部品の色の照り返し SDT=光の向きの厚みによる透け
/** 塗りの式で、材料ごとに透ける色(線形)。無い物は透けない */
const SKIN=[1.1,.30,.17],THIN=[.30,.27,.24];
const THRU={face:SKIN,skin:SKIN,hair:[.75,.66,.62],hairin:[.75,.66,.62],shirt:THIN,bow:THIN,skirt:THIN,skirtband:THIN,dress:THIN,scarf:THIN,cape:THIN};
export const thruOf=n=>THRU[n]||[0,0,0];
export const SDL_LOW=`
#ifdef SDE
vec3 sdC(vec3 p){vec3 c=clamp((p-uSdO)/uSdV,vec3(.5),uSdN.xyz-.5);float k=floor(c.z);vec3 q=textureLod(uSdK,(vec2(mod(k,uSdN.w),floor(k/uSdN.w))*uSdN.xy+c.xy)/vec2(textureSize(uSdK,0)),0.).rgb;return q*q;}
// 色は、ぶつかる少し手前で読む(中で読むと、下に着ている物の色を拾う)。
// AO と同じ5方向で、空いている向き(B)と、ふさいでいる物の色(C)も一緒に出す。ふさぐ面はこちらを向いているので、光の当たり方は -d で見る
float sdEnv(vec3 P,vec3 N,vec3 L,out vec3 B,out vec3 C){vec3 T=normalize(abs(N.y)<.92?vec3(-N.z,0.,N.x):vec3(0.,N.z,-N.y)),U=cross(N,T);float b=sdBias(P,N),o=0.;B=vec3(0.);C=vec3(0.);
 for(int i=0;i<5;i++){vec3 d=i==0?N:normalize(N*.62+(i==1?T+U:i==2?U-T:i==3?-T-U:T-U)*.5548);float c=i==0?1.:.62,v=1.,w=i==0?.28:.18,at=uSdA.y;
  for(int j=1;j<4;j++){float h=uSdA.y*(j==1?.28:j==2?.58:1.),e=(sdW(P+d*h)-b)/min(h*c,${(.108).toFixed(4)})*1.12+.02;if(e<v){v=e;at=h;}}
  v=clamp(v,0.,1.);o+=v*w;B+=d*v*w;if(v<.97)C+=sdC(P+d*at*.62)*(1.-v)*w*(.22+.78*max(0.,dot(-d,L)));}
 return o;}
#endif
#ifdef SDT
// 透け: 裏に頭や胴のような太い物がある所は、初めから透けないとする(髪の下の頭など)。残りは、面の裏から光の方へ進み、物の中を通る長さを足す。先に別の物があれば、それも足されて暗くなる
float sdThru(vec3 P,vec3 N,vec3 L){float back=smoothstep(.25,-.5,dot(N,L));if(back<.001)return 0.;float q=0.;for(int i=0;i<4;i++)q=min(q,sdW(P-N*(.02+float(i)*.026)));back*=1.-smoothstep(.012,.022,-q);if(back<.001)return 0.;float b=sdBias(P,N),t=.002,s=0.;vec3 o=P-N*.003;
 for(int i=0;i<16;i++){float e=i<9?.005:.03;s+=e*clamp(.5-(sdW(o+L*(t+e*.5))-b)/.006,0.,1.);t+=e;if(s>.09)break;}
 return exp(-s/uSdQ.y)*back;}
#endif
`;
export const SDL_USE=`
#ifdef SDE
// 環境光: 空いている向きが上なら空の青み、下なら地面の暖かみ。光の当たらない所ほど効く。照り返し: 近くの部品の色を足す
vec3 sdAmbient(vec3 col,vec3 al,float s){float h=clamp(sdBt.y/max(length(sdBt),.05)*.5+.5,0.,1.);vec3 e=mix(vec3(1.16,.97,.80)*.90,vec3(.90,1.,1.17)*1.10,smoothstep(.1,.9,h));return col*mix(vec3(1.),e,uSdB.y*(1.-.65*s))+al*sdBn*uSdB.z*1.9*(1.-.7*s);}
#endif
`;
