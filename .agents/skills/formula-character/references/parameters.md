# All values

Written by `scripts/list.mjs` from `params.js`; don't edit it. In a file, 100 % is 1 and a height is in metres. "adult": only for `figure: "adult"`. Labels are what a page shows.

## `body` 体形

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `height` | 身長 | 150 cm to 195 cm | 166 cm |  |
| `heads` | 頭身 | 6 頭身 to 8.2 頭身 | 6.9 頭身 |  |
| `build` | 全体の体格 | -1 to 1 | 0 |  |
| `shoulder` | 肩幅 | 82 % to 122 % | 100 % |  |
| `bust` | 胸の大きさ | 0 % to 100 % | 35 % | adult, and only while nothing makes the figure look younger |
| `chest` | 胸の厚み | 88 % to 115 % | 100 % | adult |
| `waist` | ウエスト | 84 % to 128 % | 100 % | adult |
| `hip` | 腰まわり | 88 % to 120 % | 100 % | adult |
| `thigh` | 太もも | 84 % to 128 % | 100 % | adult |
| `calf` | ふくらはぎ | 84 % to 122 % | 100 % | adult |
| `arm` | 腕の太さ | 82 % to 130 % | 100 % | adult |
| `neck` | 首の長さ | 70 % to 135 % | 100 % |  |
| `neckW` | 首の太さ | 85 % to 120 % | 100 % |  |
| `legs` | 足の長さ | 94 % to 107 % | 100 % | adult |
| `arms` | 腕の長さ | 92 % to 107 % | 100 % | adult |
| `hand` | 手の大きさ | 85 % to 118 % | 100 % |  |
| `foot` | 足の大きさ | 88 % to 115 % | 100 % |  |

## `face` 顔

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `width` | 顔の幅 | 88 % to 114 % | 100 % |  |
| `crown` | 頭の高さ | 80 % to 110 % | 100 % |  |
| `jaw` | あごの形 | -1 to 1 | -0.15 |  |
| `jawW` | えらの張り | 90 % to 114 % | 100 % |  |
| `chin` | あごの長さ | 70 % to 135 % | 100 % |  |
| `chinW` | あご先の幅 | 60 % to 170 % | 100 % |  |
| `chinOut` | あご先の出 | 0 % to 200 % | 100 % |  |
| `cheek` | 頬のふくらみ | 0 % to 100 % | 50 % |  |
| `eyeLine` | 目の高さ | 92 % to 110 % | 100 % |  |
| `back` | 後頭部の丸み | 90 % to 112 % | 100 % |  |
| `bridge` | 目もとの彫り | 0 % to 180 % | 100 % |  |
| `lip` | 唇の厚み | 0 % to 220 % | 100 % |  |
| `ear` | 耳の大きさ | 70 % to 140 % | 100 % |  |
| `earPoint` | 耳の長さ（とがり） | 0 % to 160 % | 0 % |  |
| `skin` | 肌の色 | colour | `#fde6d8` |  |
| `blush` | 頬の赤み | 0 % to 200 % | 80 % |  |
| `earY` | 耳の上下の位置 | -70 to 70 | 0 |  |
| `earZ` | 耳の前後の位置 | -70 to 70 | 0 |  |
| `blushY` | 頬の赤みの上下の位置 | -110 to 110 | 0 |  |
| `blushX` | 頬の赤みの左右の位置 | -110 to 110 | 0 |  |

## `nose` 鼻

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `noseH` | 高さ | 30 % to 180 % | 100 % |  |
| `noseW` | 幅 | 60 % to 180 % | 100 % |  |
| `noseL` | 長さ（位置） | 78 % to 124 % | 100 % |  |
| `noseTip` | 先の向き | -1 to 1 | 0.2 |  |
| `noseLine` | 描く線の濃さ | 0 % to 150 % | 100 % |  |
| `noseX` | 左右の位置 | -60 to 60 | 0 |  |

## `eye` 目と眉

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `type` | 目のベース | `plain` `tsuri` `tare` `maru` `kire` `jito` `rin` `otona` `nemu` `tsubu` `sumi` `kagayaki` | `plain` |  |
| `eyeSize` | 大きさ | 70 % to 122 % | 100 % |  |
| `w` | 幅 | 90 to 220 | 168 | start depends on `type` |
| `tilt` | 目尻の上がり | -90 to 150 | 22 | start depends on `type` |
| `up` | 上まぶたの高さ | 0 to 160 | 102 | start depends on `type` |
| `dn` | 下まぶたの深さ | 20 to 170 | 108 | start depends on `type` |
| `rnd` | 直線と弧 | 0 to 1 | 0.95 | start depends on `type` |
| `upx` | 山の位置 | 0.25 to 0.75 | 0.47 | start depends on `type` |
| `gap` | 左右の間隔 | 270 to 385 | 322 | start depends on `type` |
| `ey` | 上下の位置 | -60 to 70 | 0 | start depends on `type` |
| `lt` | まつ毛の太さ | 6 to 75 | 34 | start depends on `type` |
| `n` | 毛先の本数 | 0 to 6 | 2 | start depends on `type` |
| `tl` | 毛先の長さ | 0 to 90 | 34 | start depends on `type` |
| `td` | 毛先の向き | -50 to 60 | 10 | start depends on `type` |
| `bn` | 下まつ毛の本数 | 0 to 5 | 1 | start depends on `type` |
| `cr` | 二重の濃さ | 0 to 2 | 0.9 | start depends on `type` |
| `ch` | 二重の高さ | 30 to 130 | 84 | start depends on `type` |
| `ir` | 瞳の大きさ | 60 to 150 | 122 | start depends on `type` |
| `iq` | 瞳の縦長 | 0.9 to 1.4 | 1.16 | start depends on `type` |
| `cv` | 瞳の隠れる量 | -0.05 to 0.6 | 0.15 | start depends on `type` |
| `gz` | 視線の左右 | -60 to 60 | 0 | start depends on `type` |
| `iy` | 視線の上下 | -35 to 35 | 0 | start depends on `type` |
| `ps` | 瞳孔の大きさ | 0.15 to 0.9 | 0.5 | start depends on `type` |
| `ray` | 光の筋 | 0 to 1 | 0.25 | start depends on `type` |
| `hs` | 光の形 | `0` `1` `2` `3` `4` | `0` | start depends on `type` |
| `hn` | 光の数 | `0` `1` `2` `3` | `2` | start depends on `type` |
| `hr` | 光の大きさ | 0.08 to 0.45 | 0.27 | start depends on `type` |
| `by` | 眉の高さ | -90 to 120 | 0 | start depends on `type` |
| `ba` | 眉の角度 | -30 to 30 | 0 | start depends on `type` |
| `bt` | 眉の太さ | 0 to 2.6 | 1 | start depends on `type` |
| `bc` | 眉の反り | -0.6 to 2.6 | 1 | start depends on `type` |
| `bl2` | 眉の長さ | 0.5 to 1.3 | 1 | start depends on `type` |
| `dnx` | 下まぶたのふくらみの位置 | 0.2 to 0.8 | 0.5 | start depends on `type` |
| `li` | 目頭側の太さ | 1 to 30 | 7 | start depends on `type` |
| `lp` | まつ毛の太くなり方 | 0.3 to 2.2 | 1.05 | start depends on `type` |
| `tb` | 上の毛先 | 0 to 1.4 | 0.7 | start depends on `type` |
| `iw` | 目頭のはね | 0 to 1.5 | 0.2 | start depends on `type` |
| `od` | 目尻から下の線 | 0 to 1 | 0.35 | start depends on `type` |
| `bl` | 下まつ毛の長さ | 8 to 50 | 18 | start depends on `type` |
| `lo` | 下まぶたの線 | 0 to 2.2 | 0.7 | start depends on `type` |
| `lg` | 下の線の位置 | 8 to 45 | 18 | start depends on `type` |
| `ix` | 瞳の寄りと離れ | -45 to 45 | 2 | start depends on `type` |
| `pq` | 瞳孔の縦長 | 0.8 to 2.4 | 1.15 | start depends on `type` |
| `pk` | 瞳孔のふち | 0.15 to 0.96 | 0.6 | start depends on `type` |
| `hx` | 光の左右 | -0.7 to 0.7 | -0.34 | start depends on `type` |
| `hy` | 光の上下 | -0.7 to 0.7 | -0.34 | start depends on `type` |
| `hr2` | 下の光の大きさ | 0.04 to 0.3 | 0.14 | start depends on `type` |
| `bx` | 眉の左右 | -45 to 45 | 0 | start depends on `type` |
| `iris` | 瞳の色 | colour | `#3f7f86` |  |
| `lash` | まつ毛の色 | colour | `#2e2024` |  |
| `brow` | 眉の色（空なら髪に合わせる） | colour | from the hair |  |
| `ez` | 前後の位置 | -30 to 30 | 0 |  |

## `mouth` 口

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `type` | 口のベース | `plain` `hohoemi` `ichi` `he` `kobiraki` `warai` `omega` `subome` `ha` `pero` `niyari` `yaeba` | `plain` |  |
| `mw` | 幅 | 12 to 160 | 76 | start depends on `type` |
| `mo` | 開き | 0 to 130 | 0 | start depends on `type` |
| `mc` | 口角の上がり | -50 to 60 | 15 | start depends on `type` |
| `ma` | 片側の口角 | -45 to 45 | 0 | start depends on `type` |
| `mv` | ωの形 | 0 to 40 | 0 | start depends on `type` |
| `my` | 上下の位置 | 400 to 535 | 470 | start depends on `type` |
| `te` | 上の歯 | 0 to 1 | 0 | start depends on `type` |
| `fg` | 八重歯 | 0 to 1.4 | 0 | start depends on `type` |
| `to` | 舌 | 0 to 1 | 0 | start depends on `type` |
| `ml` | 線の太さ | 4 to 18 | 8.5 | start depends on `type` |
| `ms` | 下唇の影 | 0 to 2 | 0.9 | start depends on `type` |
| `mx` | 左右の位置 | -60 to 60 | 0 | start depends on `type` |
| `mq` | 下の丸み | 0.25 to 1 | 0.45 | start depends on `type` |
| `mk` | 中央の薄さ | 0 to 1 | 0.6 | start depends on `type` |
| `mg` | 影の位置 | 16 to 80 | 46 | start depends on `type` |
| `tb2` | 下の歯 | 0 to 0.6 | 0 | start depends on `type` |
| `tg` | 歯の合わせ目 | 0 to 1 | 0 | start depends on `type` |
| `tp` | 舌を出す | 0 to 1.5 | 0 | start depends on `type` |
| `tx` | 舌の左右 | -0.7 to 0.7 | 0 | start depends on `type` |
| `line` | 口の線の色 | colour | `#a55c58` |  |
| `inn` | 口の中の色 | colour | `#8c3a47` |  |
| `tongue` | 舌の色 | colour | `#e88b8e` |  |
| `mz` | 前後の位置 | -40 to 40 | 0 |  |

## `hair` 髪全体

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `style` | 髪型 | `down` `pony` `twin` `sidetail` `half` `braid` `braids` `bun` `buns` `traced` `short` `bob` `medium` `hime` `wolf` `loose` `curly` `ponyHigh` `ponyLow` `halftwin` `sideflow` `topDown` `topShort` `pompadour` `rolls` | `down` |  |
| `rear` | 後ろ髪の型 | `auto` `down` `pony` `twin` `sidetail` `half` `braid` `braids` `bun` `buns` `traced` `short` `bob` `medium` `hime` `wolf` `loose` `curly` `ponyHigh` `ponyLow` `halftwin` `sideflow` `topDown` `topShort` `pompadour` `rolls` | `auto` |  |
| `traceLength` | 長さ | 40 % to 150 % | 100 % |  |
| `length` | 後ろ髪の長さ | 0 % to 100 % | 42 % |  |
| `tailLength` | 結んだ髪の長さ | 10 % to 100 % | 50 % |  |
| `volume` | 量（ふくらみ） | 0 % to 160 % | 40 % |  |
| `swell` | 横と後ろのふくらみ | -1 to 1 | 0 |  |
| `topHeight` | 頭頂の高さ | 30 % to 160 % | 100 % |  |
| `fit` | 頭と体へのフィット率 | 0 % to 100 % | 50 % |  |
| `many` | 束の数 | 50 % to 250 % | 100 % |  |
| `wide` | 束の太さ | 50 % to 180 % | 100 % |  |
| `traceThick` | 束の厚み | 50 % to 180 % | 100 % |  |
| `fat` | 束の厚み | 40 % to 200 % | 100 % |  |
| `taper` | 毛先の細さ | -1 to 1 | 0 |  |
| `rand` | 長さのばらつき | -1 to 1 | 0 |  |
| `open` | 束が分かれ始める位置 | -1 to 1 | 0 |  |
| `gap` | 束のすき間 | 0 % to 100 % | 0 % |  |
| `twist` | 束のねじれ | -1 to 1 | 0 |  |
| `bend` | 束の左右の曲がり | -1 to 1 | 0 |  |
| `curl` | 内巻き・外はね | -1 to 1 | 0 |  |
| `wavy` | ウェーブの強さ | 0 % to 100 % | 0 % |  |
| `waven` | ウェーブの数 | 0.5 to 6 | 2 |  |
| `wave` | ウェーブの強さ | 0 % to 100 % | 8 % |  |
| `waves` | ウェーブの数 | 0.5 to 5 | 2 |  |
| `flare` | 外はね・内巻き | -1 to 1 | 0.08 |  |
| `split` | 後ろ髪の分割（束の数） | 5 to 30 | 14 |  |
| `splitAt` | 分かれ始める位置 | 20 % to 92 % | 58 % |  |
| `sharp` | 毛先の細さ | 0 % to 100 % | 70 % |  |
| `uneven` | 毛先のばらつき | 0 % to 100 % | 50 % |  |
| `layers` | 段（レイヤー） | 0 % to 100 % | 20 % |  |
| `spread` | 長い後ろ髪の横の広がり | 0 % to 100 % | 0 % |  |
| `side` | サイドの型 | `straight` `blunt` `tuft` `none` `own` | `straight` |  |
| `sides` | 横の房の数 | 0 to 3 | 1 |  |
| `sideLength` | 横の房の長さ | 0 % to 100 % | 22 % |  |
| `sideBack` | 横の房の前後 | -1 to 1 | 0 |  |
| `sideWidth` | 横の房の太さ | 40 % to 240 % | 100 % |  |
| `ahoge` | アホ毛 | 0 % to 100 % | 0 % |  |
| `sideBraid` | 横の細い三つ編み | `none` `left` `right` `both` | `none` |  |
| `sideBraidLength` | 細い三つ編みの長さ | 20 % to 100 % | 50 % |  |
| `sideBraidWidth` | 細い三つ編みの太さ | 50 % to 180 % | 100 % |  |
| `tailVolume` | 結んだ髪の量 | 0 % to 100 % | 50 % |  |
| `tailHeight` | 結ぶ高さ | 0 % to 100 % | 60 % |  |
| `tailFront` | 結んだ髪を前へ | true, false | `false` |  |
| `tie` | 髪どめ | `band` `ribbon` `none` | `band` |  |
| `tieSize` | リボンの大きさ | 60 % to 180 % | 100 % |  |
| `bangs` | 前髪の型 | `natural` `blunt` `center` `side` `spiky` `thin` `none` `own` | `natural` |  |
| `traceBangs` | 前髪の長さ | 40 % to 150 % | 100 % |  |
| `bangsLength` | 前髪の長さ | 0 % to 100 % | 50 % |  |
| `bangsSplit` | 前髪の分割 | 3 to 16 | 9 |  |
| `bangsSide` | 分け目の向き | `left` `right` | `left` |  |
| `bangsWidth` | 前髪の幅 | 70 % to 115 % | 100 % |  |
| `bangsCurl` | 前髪の丸み | -1 to 1 | 0.05 |  |
| `bangsMix` | 前髪のグラデの量 | 0 % to 100 % | 40 % |  |
| `root` | 根元の色 | colour | `#5a3f38` |  |
| `tip` | 毛先の色 | colour | `#8a5f4c` |  |
| `mixAt` | グラデの始まり | 0 % to 95 % | 50 % |  |
| `mixSoft` | グラデのぼかし | 5 % to 100 % | 50 % |  |
| `sideMix` | 写した横の房のグラデの量 | 0 % to 100 % | 100 % |  |
| `inner` | 内側の色 | colour | `#43302c` |  |
| `streaks` | 毛束の色むら | 0 % to 100 % | 35 % |  |
| `ring` | つやの輪 | 0 % to 150 % | 70 % |  |

## `area.*` 髪の細部（場所ごと）

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `length` | 後ろ髪の長さ | 0 % to 100 % | 42 % |  |
| `layers` | 段（レイヤー） | 0 % to 100 % | 20 % |  |
| `len` | 長さ | 30 % to 180 % | 100 % |  |
| `fit` | フィット率 | 0 % to 100 % | 50 % |  |
| `many` | 束の数 | 50 % to 250 % | 100 % |  |
| `wide` | 太さ | 40 % to 200 % | 100 % |  |
| `fat` | 厚み | 40 % to 200 % | 100 % |  |
| `taper` | 毛先の細さ | -1 to 1 | 0 |  |
| `rand` | 長さのばらつき | -1 to 1 | 0 |  |
| `open` | 分かれ始める位置 | -1 to 1 | 0 |  |
| `gap` | すき間 | 0 % to 100 % | 0 % |  |
| `twist` | ねじれ | -1 to 1 | 0 |  |
| `bend` | 左右の曲がり | -1 to 1 | 0 |  |
| `curl` | 内巻き・外はね | -1 to 1 | 0 |  |
| `wavy` | ウェーブの強さ | 0 % to 100 % | 0 % |  |
| `waven` | ウェーブの数 | 0.5 to 6 | 2 |  |

## `lock.*` 髪の細部（束1本）

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `off` | この束を消す | true, false | `false` |  |
| `len` | 長さ | 30 % to 180 % | 100 % |  |
| `fit` | フィット率 | 0 % to 100 % | 50 % |  |
| `wide` | 太さ | 40 % to 200 % | 100 % |  |
| `fat` | 厚み | 40 % to 200 % | 100 % |  |
| `taper` | 毛先の細さ | -1 to 1 | 0 |  |
| `open` | 分かれ始める位置 | -1 to 1 | 0 |  |
| `twist` | ねじれ | -1 to 1 | 0 |  |
| `bend` | 左右の曲がり | -1 to 1 | 0 |  |
| `curl` | 内巻き・外はね | -1 to 1 | 0 |  |
| `wavy` | ウェーブの強さ | 0 % to 100 % | 0 % |  |
| `waven` | ウェーブの数 | 0.5 to 6 | 2 |  |
| `lean` | 向き（左右） | -1 to 1 | 0 |  |
| `lift` | 向き（内外） | -1 to 1 | 0 |  |
| `turn` | 位置（頭のまわり） | -1 to 1 | 0 |  |

## `wear` 服装

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `top` | トップス | `none` `tee` `shirt` `knit` `hoodie` `dress` | `shirt` |  |
| `topFit` | ゆったり感 | 0 % to 100 % | 20 % |  |
| `topLength` | 丈 | 0 % to 100 % | 60 % |  |
| `topSleeve` | 袖の長さ | 0 % to 100 % | 100 % |  |
| `puff` | 袖のふくらみ | 0 % to 100 % | 0 % |  |
| `neckline` | えりぐりの深さ | 0 % to 100 % | 10 % |  |
| `collarSize` | えりの大きさ | 60 % to 150 % | 100 % |  |
| `tuck` | すそを入れる | true, false | `true` |  |
| `collar` | ワンピースのえり | true, false | `true` |  |
| `collarType` | ワンピースのえりの形 | `flat` `sailor` | `flat` |  |
| `sash` | 腰の帯の結び目 | `none` `left` `right` `front` `back` | `none` |  |
| `outer` | 上着 | `none` `blazer` `cardigan` `coat` `cape` | `none` |  |
| `outerFit` | 上着のゆとり | 0 % to 100 % | 15 % |  |
| `outerLength` | 上着の丈 | 0 % to 100 % | 60 % |  |
| `outerV` | 前の開きの深さ | 0 % to 100 % | 40 % |  |
| `outerFlare` | 上着の広がり | 0 % to 100 % | 30 % |  |
| `outerClosed` | 前を閉じる | true, false | `true` |  |
| `outerPuff` | 上着の袖のふくらみ | 0 % to 100 % | 0 % |  |
| `trim` | 上着のふち飾り | 0 % to 100 % | 0 % |  |
| `outerWave` | 上着のすその波 | 0 % to 100 % | 0 % |  |
| `outerVent` | 上着の後ろの切れ込み | 0 % to 100 % | 0 % |  |
| `outerFlap` | 上着のふた付きポケット | true, false | `false` |  |
| `outerButton` | 上着のボタンの大きさ | 60 % to 180 % | 100 % |  |
| `outerBell` | 上着の広がりをすそに寄せる | 0 % to 100 % | 0 % |  |
| `front` | 服の前の厚み | 0 % to 100 % | 0 % |  |
| `bottom` | ボトムス | `none` `pleats` `flare` `tight` `pants` `wide` `shorts` `bloomer` | `flare` |  |
| `bottomLength` | ボトムスの丈 | 0 % to 100 % | 50 % |  |
| `bottomFlare` | 広がり・太さ | 0 % to 100 % | 40 % |  |
| `pleats` | ひだの数 | 10 to 36 | 22 |  |
| `rise` | 腰の位置 | 0 % to 100 % | 50 % |  |
| `belt` | ベルトの太さ | 0 % to 100 % | 40 % |  |
| `stripe` | すその線 | 0 % to 100 % | 0 % |  |
| `stripeUp` | すその線を上げる | 0 % to 100 % | 0 % |  |
| `stripeLine` | すその線の上の細い線 | true, false | `false` |  |
| `hemWave` | すその波 | 0 % to 100 % | 0 % |  |
| `hemStars` | すその線の星の数 | 0 to 40 | 0 |  |
| `gather` | 寄せひだの深さ | 0 % to 100 % | 0 % |  |
| `skirtBack` | スカートの後ろの張り | 0 % to 100 % | 0 % |  |
| `legs` | 靴下 | `none` `ankle` `crew` `knee` `over` `tights` | `crew` |  |
| `shoes` | 靴 | `none` `loafer` `sneaker` `boots` `pumps` `strap` | `loafer` |  |
| `bootHeight` | ブーツの高さ | 0 % to 100 % | 30 % |  |
| `bootWidth` | ブーツの太さ | 0 % to 100 % | 0 % |  |
| `bootCuff` | ブーツの折り返し | 0 % to 100 % | 0 % |  |
| `bootRound` | ブーツのつま先の丸み | 0 % to 100 % | 0 % |  |
| `bootStrap` | ブーツのベルト | true, false | `false` |  |
| `legBand` | 靴下の口の色を変える | true, false | `false` |  |
| `sole` | 靴底の厚み | 0.2 cm to 4 cm | 1.2 cm |  |
| `neck` | 首もと | `none` `ribbon` `tie` `scarf` `choker` | `none` |  |
| `neckSize` | 首もとの大きさ | 60 % to 150 % | 100 % |  |
| `neckBack` | マフラーの端を後ろへ | true, false | `false` |  |
| `neckLines` | マフラーの端の縞 | true, false | `false` |  |
| `neckFringe` | マフラーの房 | true, false | `false` |  |
| `neckTail` | マフラーの端の長さ | 30 % to 200 % | 100 % |  |
| `seams` | 縫い目の線 | `none` `line` `stitch` | `line` |  |
| `seamWidth` | 縫い目の太さ | 40 % to 250 % | 100 % |  |

## `glasses` 眼鏡

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `type` | 眼鏡の形 | `none` `boston` `welling` `round` `oval` `square` `fox` `half` `under` `brow` `rimless` | `none` |  |
| `w` | レンズの幅 | 0.75 to 1.25 | 1 | start depends on `type` |
| `h` | レンズの高さ | 0.55 to 1.3 | 1 | start depends on `type` |
| `top` | 上の角（丸い→四角い） | 0 to 1 | 0.4 | start depends on `type` |
| `bot` | 下の角（丸い→四角い） | 0 to 1 | 0.3 | start depends on `type` |
| `taper` | 下のすぼまり | -0.1 to 0.4 | 0.05 | start depends on `type` |
| `cat` | 端の上がり | -1 to 1.2 | 0.1 | start depends on `type` |
| `thick` | 枠の太さ | 0.3 to 2.2 | 0.8 | start depends on `type` |
| `bridge` | 橋の高さ | 0 to 1 | 0.5 | start depends on `type` |
| `drop` | 掛ける高さ（下へ） | -0.3 to 1 | 0 | start depends on `type` |
| `rim` | 枠の囲み方 | `full` `top` `bottom` `brow` `none` | `full` | start depends on `type` |

## `flower` 髪の花

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `kind` | 花の種類 | `none` `small` `daisy` `sakura` `camellia` `rose` `lily` `ball` | `none` |  |
| `place` | 付ける位置 | `left` `right` `both` `front` `back` `top` `tie` `tail` | `left` |  |
| `count` | 花の数 | 1 to 7 | 1 |  |
| `size` | 大きさ | 40 % to 220 % | 130 % |  |
| `vary` | 大きさの差 | 0 % to 100 % | 60 % |  |
| `spread` | 間隔 | 50 % to 160 % | 100 % |  |
| `up` | 位置の上下（結んだ髪では根元から毛先） | -100 % to 100 % | 0 % |  |
| `turn` | 回転 | -180 度 to 180 度 | 0 度 |  |
| `tilt` | 向きの上下 | -100 % to 100 % | 0 % |  |
| `open` | 開き具合 | 0 % to 100 % | 80 % |  |
| `petals` | 花びらの数（0は種類のまま） | 0 to 16 | 0 |  |
| `leaves` | 葉の数 | 0 to 4 | 2 |  |

## `items` 頭の小物

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `hat` | 頭の小物 | `none` `beret` `cap` `band` `pin` `bow` | `none` |  |
| `hatSize` | 頭の小物の大きさ | 70 % to 140 % | 100 % |  |

## `auto` 角度の自動補正

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `on` | 自動補正を使う | true, false | `true` |  |
| `eyeW` | 目の幅（自動の強さ） | 0 % to 200 % | 100 % |  |
| `eyeWAdd` | 目の幅（手で足す） | -0.3 to 0.3 | 0 |  |
| `eyeX` | 目の位置（自動の強さ） | 0 % to 200 % | 100 % |  |
| `eyeXAdd` | 目の位置（手で足す） | -0.5 to 0.5 | 0 |  |
| `mouth` | 口の幅と位置（自動の強さ） | 0 % to 200 % | 100 % |  |
| `mouthAdd` | 口の幅と位置（手で足す） | -0.4 to 0.4 | 0 |  |
| `nose` | 鼻の線（自動の強さ） | 0 % to 200 % | 100 % |  |
| `noseAdd` | 鼻の線（手で足す） | -0.6 to 0.6 | 0 |  |
| `iris` | 瞳の寄り（自動の強さ） | 0 % to 200 % | 100 % |  |
| `irisAdd` | 瞳の寄り（手で足す） | -0.6 to 0.6 | 0 |  |
| `chin` | 正面のあごの細さ（自動の強さ） | 0 % to 200 % | 100 % |  |
| `chinAdd` | 正面のあごの細さ（手で足す） | -0.1 to 0.15 | 0 |  |
| `glass` | 眼鏡の追従（自動の強さ） | 0 % to 200 % | 100 % |  |
| `glassAdd` | 眼鏡の追従（手で足す） | -0.6 to 0.6 | 0 |  |
| `body` | 体も角度で直す | true, false | `false` |  |
| `bodyK` | 体の補正の強さ | 0 % to 150 % | 100 % |  |

## `swing` 揺れ（髪とスカート）

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `hair` | 髪を揺らす | true, false | `true` |  |
| `hairPower` | 髪の揺れの強さ | 0 % to 200 % | 100 % |  |
| `hairWeight` | 髪の重さ | 0 % to 200 % | 100 % |  |
| `hairDamp` | 髪の揺れの収まりやすさ | 30 % to 300 % | 100 % |  |
| `skirt` | スカートを揺らす | true, false | `true` |  |
| `skirtPower` | スカートの揺れの強さ | 0 % to 200 % | 100 % |  |
| `skirtWeight` | スカートの重さ | 0 % to 200 % | 100 % |  |
| `skirtDamp` | スカートの揺れの収まりやすさ | 30 % to 300 % | 100 % |  |

## `pose` ポーズ

| key | label | range or choices | start | note |
|---|---|---|---|---|
| `pose` | ポーズ | `stand` `a` `hip` `wave` `walk` `sit` `look` `raise` `think` `bow` | `stand` |  |
| `walk` | 歩き方 | `plain` `light` `graceful` `broad` | `light` |  |
| `walkStep` | 歩幅 | 60 % to 135 % | 100 % |  |
| `walkPace` | 歩く速さ | 60 % to 150 % | 100 % |  |
| `walkArms` | 歩く時の腕の振り | 0 % to 220 % | 100 % |  |
| `walkTrack` | 歩く時の左右の足の間 | 0 % to 300 % | 100 % |  |
| `turnHead` | 顔の向き | -100 % to 100 % | 0 % |  |
| `nod` | 顔の上下 | -100 % to 100 % | 0 % |  |
| `blink` | まばたき | true, false | `true` |  |
| `rest` | 基準の姿勢の腕の下げ角 | 30 度 to 78 度 | 48 度 |  |

## Surfaces

| slot | label | colour | kind |
|---|---|---|---|
| `top` | トップス | #f7f5f2 | plain |
| `topTrim` | えりと袖口 | #f7f5f2 | plain |
| `outer` | 上着 | #3d4a63 | twill |
| `outerTrim` | 上着のふち | #333d52 | twill |
| `bottom` | ボトムス | #6d7fa3 | serge |
| `bottomTrim` | 腰の帯とすその線 | #5d6e90 | serge |
| `legwear` | 靴下 | #4a4f5c | rib |
| `shoe` | 靴 | #5c3b2e | glossy |
| `shoeTrim` | 靴ひも | #f2f0ec | plain |
| `sole` | 靴底 | #3a2a24 | rubber |
| `neckwear` | 首もと | #b0343c | satin |
| `neckTrim` | マフラーの縞 | #c9812b | rib |
| `sash` | 腰の帯 | #5a4a8c | satin |
| `line` | 細い飾り線 | #e0b64e | satin |
| `legTrim` | 靴下の口 | #a8a2c4 | rib |
| `bootTrim` | ブーツの折り返し | #f2ead8 | plain |
| `strap` | 靴のベルト | #4a2f24 | leather |
| `topButton` | シャツのボタン | #e9e2d4 | resin |
| `button` | 上着のボタン | #e9e2d4 | resin |
| `tie` | 髪どめ | #b0343c | satin |
| `hat` | 頭の小物 | #b0343c | twill |
| `glasses` | 眼鏡の枠 | #4a3030 | resin |
| `glassMetal` | 眼鏡の金属 | #dfbb7c | metal |
| `lens` | レンズ | #dfeaf0 | glass |
| `flower` | 花びら | #f4b8c8 | satin |
| `flowerCore` | 花の中心 | #f0c24a | plain |
| `leaf` | 葉 | #5f9a58 | satin |
| `base` | 下地 | #c9ccd2 | plain |
| `hair` | 髪 | see `hair`, `face` | hair |
| `skin` | 肌 | see `hair`, `face` | skin |
