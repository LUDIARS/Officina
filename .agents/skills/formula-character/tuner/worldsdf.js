// 背景と小物を、共通の SDF に加える係。体の SDF を焼き直すのではなく、床と、小物を表す箱を式で足す。
//  体の側: AO を測る時に、床と箱も一緒に見る(足の裏、座った時の太ももの裏)。  背景の側: 体の SDF を読み、床や壁や小物に落ちる接触の暗さと、やわらかい影を出す。
/** 塗りの式(SDF_FS)に足す。uSdX[0]=(床の高さ, 箱の数) 続いて1箱2つずつ: (真ん中, 向きの cos) (半分の大きさ, 向きの sin) */
export const MAXB=8,SDX_GLSL=`uniform vec4 uSdX[${MAXB*2+1}];
float sdX(vec3 p){float d=p.y-uSdX[0].x;for(int i=0;i<${MAXB};i++){if(float(i)>=uSdX[0].y)break;vec4 a=uSdX[1+i*2],b=uSdX[2+i*2];vec3 q=p-a.xyz;q=abs(vec3(a.w*q.x-b.w*q.z,q.y,b.w*q.x+a.w*q.z))-b.xyz;d=min(d,length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.));}return d;}`;
/** 小物の形の箱 [真ん中 x,下の高さ,真ん中 z, 幅,高さ,奥行き](worldgeo.js と同じ寸法) */
const B={chair:[[0,.42,0,.40,.022,.38],[0,.56,-.19,.38,.22,.018]],desk:[[0,.70,0,.65,.022,.45],[0,.57,0,.56,.12,.36]],stool:[[0,.42,0,.31,.034,.31]],bench:[[0,.42,.005,1.5,.03,.42],[0,.54,-.262,1.5,.305,.03]],stage:[[0,0,0,1.1,.12,1.1]],cube:[[0,0,0,.5,.5,.5]],crate:[[0,0,0,.60,.45,.42]],ball:[[0,.02,0,.19,.2,.19]],step:[[0,0,.25,1.1,.18,.25],[0,0,0,1.1,.36,.25],[0,0,-.25,1.1,.54,.25]],cone:[[0,0,0,.38,.03,.38],[0,.03,0,.18,.45,.18]]};
/** uSdX を入れる。w=st.w(無ければ null) floor=床の高さ(無ければ null)。体に近い箱から選ぶ */
export function feed(U,w,floor){const L=[];if(w)for(const q of w.p)for(const b of B[q.t]||[]){const a=q.ry*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=q.x+(c*b[0]+s*b[2])*q.s,z=q.z+(-s*b[0]+c*b[2])*q.s,y=q.y+(b[1]+b[4]/2)*q.s,h=[b[3],b[4],b[5]].map(v=>v*q.s/2),r=Math.hypot(x,z)-Math.hypot(h[0],h[2]);if(r<1.2&&y-h[1]<2.2)L.push([r,x,y,z,c,...h,s])}L.sort((a,b)=>a[0]-b[0]);const n=Math.min(MAXB,L.length);U[0].set(floor??-99,n,0,0);for(let i=0;i<n;i++){const[,x,y,z,c,hx,hy,hz,s]=L[i];U[1+i*2].set(x,y,z,c);U[2+i*2].set(hx,hy,hz,s)}return n}
/** 背景に重ねる板(worldsh.js の BACK)に足す式。x=接触の暗さ y=影 */
export const BODY_GLSL=`uniform highp sampler2D uSd;uniform vec3 uSdO,uSdV;uniform vec4 uSdN;uniform vec4 uSf; // uSf: 届く距離[m], 影の鋭さ
float bsd(vec3 p){vec3 g=(p-uSdO)/uSdV,c=clamp(g,vec3(.5),uSdN.xyz-.5);float z=c.z-.5,k=floor(z);vec2 s=textureLod(uSd,(vec2(mod(k,uSdN.w),floor(k/uSdN.w))*uSdN.xy+c.xy)/vec2(textureSize(uSd,0)),0.).rg;return mix(s.x,s.y,z-k)+length((g-c)*uSdV);}
vec2 sdfWorld(vec3 P,float rot){vec3 lo=uSdO-P,hi=P-uSdO-uSdV*uSdN.xyz;float far=length(max(max(lo,hi),0.));if(far>1.6)return vec2(0.);vec3 N=normalize(cross(dFdx(P),dFdy(P)));if(dot(N,cross(dFdx(P),dFdy(P)))<0.)N=-N;
 float oc=0.;if(far<uSf.x){vec3 T=normalize(abs(N.y)<.92?vec3(-N.z,0.,N.x):vec3(0.,N.z,-N.y)),B=cross(N,T);for(int i=0;i<5;i++){vec3 d=i==0?N:normalize(N*.62+(i==1?T+B:i==2?B-T:i==3?-T-B:T-B)*.5548);float c=i==0?1.:.62,v=1.;for(int j=1;j<4;j++){float h=uSf.x*(j==1?.15:j==2?.45:1.);v=min(v,bsd(P+d*h)/(h*c)*1.1+.02);}oc+=(1.-clamp(v,0.,1.))*(i==0?.28:.18);}}
 float t=.02+.02*fract(rot),m=1.;vec3 L=uLd;if(dot(N,L)>0.)for(int i=0;i<28;i++){float d=bsd(P+N*.006+L*t);m=min(m,d*uSf.y/(t+.02));if(m<-1.||t>2.6)break;t+=clamp(d*.8,.012,.16);}m=clamp(m*.5+.5,0.,1.);return vec2(oc,1.-m*m*(3.-2.*m));}`;
