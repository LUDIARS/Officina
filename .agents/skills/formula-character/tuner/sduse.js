// SDF を使う物の一覧。大元のスイッチ(app.js の sdOn)は保存しない。使う物を足す時は、USES に1行足すだけで、一覧、まとめて入、重い順に外す、時間の測り方に加わる。
import {SD0,SD_P} from './sdf.js';
/** k=st.sd の中の名前 on=まとめて入れた時の値 w=重さの順(大きい物から外す。GPU なしで測った順) mute=測る時と外す時に、強さを0にする値 */
export const USES=[
 {k:'ao',on:1,w:2,n:'AO',d:'すき間と接触の暗さ',mute:{ak:0}},
 {k:'sh',on:1,w:1,n:'やわらかい影',d:'前髪やあごの影をやわらかく足す',mute:{sk:0},pick:[[1,'今の影に足す'],[2,'今の影の代わり']]},
 {k:'env',on:1,w:4,n:'環境光と照り返し',d:'空いた向きの光と、近くの色を足す',mute:{ek:0,bk:0},note:'色を使わない塗り（漫画調、アメコミ、水墨、版画）では効きません。'},
 {k:'tr',on:1,w:3,n:'透け',d:'後ろから光が当たる手や髪が透ける',mute:{tk:0},note:'光が後ろにある時だけ見えます。光の向きの左右を130より大きくしてください。'}];
for(const u of USES)u.P=SD_P[u.k]||[];
/** 使う物 k の今の値。人が1つずつ選んだ後(pk=1)はその選び、それまでは全部入 */
export const useOf=(sd,u)=>sd?.pk?sd[u.k]||0:sd?.[u.k]||u.on;
/** 大元が入の時に、描く側へ渡す値。drop=重くて外した物('q' は、体に合わせる計算を粗くした印) */
export function effect(sd,drop){const o={...SD0,...sd};if(drop?.has('q'))o.q=0;for(const u of USES)o[u.k]=drop?.has(u.k)?0:useOf(sd,u);return o}
/** 1つだけ入り切りした値 */
export function choose(sd,u,v){const o={...SD0,...sd};for(const q of USES)o[q.k]=useOf(sd,q);o[u.k]=v;o.pk=1;return USES.every(q=>o[q.k]==q.on)?{...o,pk:0,...Object.fromEntries(USES.map(q=>[q.k,0]))}:o}
/** 次に外す物(重い順)。無ければ null。T=測った時間 {名前:ms} */
export const heavy=(sd,drop,T)=>USES.filter(u=>!drop.has(u.k)&&useOf(sd,u)).sort((a,b)=>(T?.[b.k]??b.w)-(T?.[a.k]??a.w))[0]||null;
