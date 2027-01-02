// 塗りの一覧。塗りを足す時は、ここに1つ足す(式、つまみ、標準の影と線は、その塗りのファイルに書く)。画面にも three.js にも触らない。
// n=式の番号(3から先は look.js が STY として式を差し替える) / d=最初の値 / P=全体と部位のつまみ / own=部位だけのつまみ / C=色のつまみ / tex=質感の模様を使う塗り
import {PBR} from './pbr.js';
import {TONE} from './tone.js';
import {OIL} from './oil.js';
import {WATER} from './water.js';
import {FIG} from './fig.js';
import {PENCIL} from './pencil.js';
import {COMIC} from './comic.js';
import {RETRO} from './retro.js';
import {SUMI} from './sumi.js';
import {HANGA} from './hanga.js';
import {CLAY} from './clay.js';
/** 画面に出す順 */
export const STYLES={
 cel:{n:0,name:'セル塗り',bg:'cel',hair:'c'},
 tone:{n:4,...TONE},
 pbr:{n:3,...PBR},
 real:{n:2,name:'セミリアル',bg:'real',hair:'r',tex:true},
 toon:{n:1,name:'漫画調',bg:'toon',hair:'t'},
 oil:{n:5,...OIL},
 water:{n:6,...WATER},
 fig:{n:7,...FIG},
 pencil:{n:8,...PENCIL},
 comic:{n:9,...COMIC},
 retro:{n:10,...RETRO},
 sumi:{n:11,...SUMI},
 hanga:{n:12,...HANGA},
 clay:{n:13,...CLAY}};
/** 名前の一覧 */
export const STY=Object.fromEntries(Object.entries(STYLES).map(([k,s])=>[k,s.name]));
/** 1月1日までの3つより後に足した塗り */
export const NEW=Object.keys(STYLES).filter(k=>STYLES[k].n>2);
/** 質感の模様と値(種類、粗さなど)を使う塗りか */
export const textured=k=>!!STYLES[k]?.tex;
export const NEW0=Object.fromEntries(NEW.map(k=>[k,STYLES[k].d]));
