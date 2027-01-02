# 測る項目と、平均とばらつきの表

`node scripts/list.mjs` が `data/norms.json` から書き出したページ。手で直さず、データを直してからもう一度書き出す。

## 読み方

- 平均は崩れを見つける物差しで、正しい顔ではない。
- **太字 ± 数字** は平均と標準偏差（SD）。`a–b` は平均 ± 2 SD を丸めた幅で、表をそのまま載せられない資料はこの形だけにした。
- `*` は別の出典の値。同じ項目でも出典で平均が大きく違う時があり、どれかの幅に入れば崩れとはしない。
- 集団は混ざっている。多くは香港の中国系、次が日本と韓国。眼球はイスラエル、成長の割合は米国。1つの集団の平均顔にはならない。
- 「—」は、確かめられた数字がない所。子どもの mm は、大人の平均に成長の割合を掛けた推定で補い、推定と表示する。体では補わない。
- 子どもは顔と身長の目安だけ。体の細かい寸法は使わない。

## 印（ランドマーク）

真ん中の線: `v` 頭のてっぺん、`op` 後頭部の一番後ろ、`g` 眉間、`n` 鼻根、`prn` 鼻先、`sn` 鼻の下、`ls` 上くちびるの縁、`sto` 口の合わせ目、`li` 下くちびるの縁、`sm` 下くちびるの下のくぼみ、`pg` あごの一番前、`gn` あご先の下

横: `eu` 頭の一番広い所、`zy` ほお骨の一番外、`go` 下あごの角、`al` 小鼻の一番外、`ch` 口の端、`en` 目頭、`ex` 目尻、`ps` 瞳の上の上まぶた、`pi` 瞳の下の下まぶた、`pu` 瞳の中心、`sa` 耳の上端、`sba` 耳の下端、`pra` 耳の前、`pa` 耳の後ろ、`na` 鼻の穴の奥の端、`nb` 鼻の穴の外の端、`nc` 鼻の穴の内側、`nd` 鼻の穴の外側、`brow` 眉の真ん中（キャラの左側。右側は後ろに `_r`）

## 頭と輪郭

| 項目 | 測り方 | 単位 | 男 17-40 | 女 17-40 | 男 11-13 | 女 11-13 |
|---|---|---|---|---|---|---|
| 頭の奥行き `headL` | 眉間gから後頭部の一番後ろまで、前後 | mm | 174–197 [head-cn] | 162–192 [head-cn] | 171–190 [head-child] | 161–188 [head-child] |
| 頭の幅 `headB` | 耳の上での一番広い所 | mm | 147–168 [head-cn] | 136–165 [head-cn] | 148–165 [head-child] | 142–163 [head-child] |
| ほお骨の幅 `faceW` | 鼻根から鼻の下までの高さで、耳の前の一番広い所 | mm | 138–157 [head-cn] | 127–152 [head-cn] | — | — |
| あごの角の幅 `jawW` | 左右の下あごの角。印がないモデルでは、口の高さの輪郭の幅を使う（少し広めに出る） | mm | 102–136 [head-cn] | 93–135 [head-cn] | — | — |
| 顔の高さ `ngn` | 鼻根nからあご先の下gnまで | mm | 106–128 [head-cn] | 96–125 [head-cn] | 92–113 [head-child] | 91–101 [head-child] |

## 目

| 項目 | 測り方 | 単位 | 男 17-40 | 女 17-40 | 男 11-13 | 女 11-13 |
|---|---|---|---|---|---|---|
| 目頭の間 `enen` | 左右の目頭enの間。見えている裂け目の端 | mm | **40.6** ± 4.9 [eyes-hk]<br>32–44 [lids-kr]*<br>29–42 [eyes-kr]* | **38.3** ± 2.6 [eyes-hk]<br>33–44 [lids-kr]*<br>29–40 [eyes-kr]* | — | — |
| 目尻の間 `exex` | 左右の目尻exの間 | mm | **93** ± 5.6 [eyes-hk]<br>79–102 [eyes-kr]* | **88.4** ± 3.7 [eyes-hk]<br>77–98 [eyes-kr]* | — | — |
| 目の横幅 `pfl` | 目頭から目尻までの直線 | mm | **27.6** ± 1.7 [eyes-hk]<br>23.5–30.5 [lids-kr]* | **26** ± 1.8 [eyes-hk]<br>23.5–30 [lids-kr]* | — | — |
| 目の開き `pfh` | 瞳の中心を通る縦線で、上下のまぶたの間 | mm | 6–10 [lids-kr]<br>**11.6** ± 1.1 [eyes-hk]* | 6–10.5 [lids-kr]<br>**11.9** ± 1.2 [eyes-hk]*<br>8–12 [lids-kr20]* | — | — |
| 瞳の中心から上まぶた `mrd1` | 瞳の中心から上まぶたの縁まで、縦 | mm | — | 2.5–5.5 [lids-kr20]<br>1–4.5 [lids-kr20]* | — | — |
| 目の傾き `tilt` | 目頭から目尻への線と水平の角度。目尻が高いと正 | 度 | 3–12.5 [lids-kr]<br>5.5–16 [eyes-kr]* | 4–13.5 [lids-kr]<br>5.5–17.5 [eyes-kr]* | — | — |
| 瞳の間 `ipd` | 左右の瞳の中心の間 | mm | 59–70 [head-cn]<br>59–70 [lids-kr]* | 54–68 [head-cn]<br>58–69 [lids-kr]* | — | — |
| 黒目の直径 `iris` | 黒目の横の直径 | mm | 10–13.5 [eyes-kr] | 9.5–13 [eyes-kr] | — | — |
| 眼球の直径 `ball` | 角膜のふくらみを除いた球の横の直径 | mm | **24.2** ± 1.9 [globe-ct] | **24.2** ± 1.9 [globe-ct] | — | — |

## 鼻

| 項目 | 測り方 | 単位 | 男 17-40 | 女 17-40 | 男 11-13 | 女 11-13 |
|---|---|---|---|---|---|---|
| 鼻の高さ `nsn` | 鼻根nから鼻の下snまで | mm | 45–61 [nose-hk] | 44–57 [nose-hk] | — | — |
| 鼻筋の長さ `nprn` | 鼻根nから鼻先prnまで | mm | 37–53 [nose-hk] | 36–49 [nose-hk] | — | — |
| 鼻先の出 `snprn` | 鼻の下snから鼻先prnまで | mm | 14–23 [nose-hk] | 14–21.5 [nose-hk] | — | — |
| 小鼻の幅 `alal` | 左右の小鼻の一番外 | mm | 32–44 [nose-hk]<br>34–44 [head-cn]* | 28–39 [nose-hk]<br>30–42 [head-cn]* | — | — |
| 鼻の穴の長い軸 `nol` | 下から見る | mm | 9–15 [nostril-kr] | 8.5–13 [nostril-kr] | — | — |
| 鼻の穴の短い軸 `nos` | 下から見る | mm | 4.5–9 [nostril-kr] | 4–8 [nostril-kr] | — | — |
| 鼻の穴が開く角度 `noa` | 左右の鼻の穴の長い軸が作る角度 | 度 | 36–134 [nostril-kr] | 40–114 [nostril-kr] | — | — |
| 鼻柱の幅 `col` | 左右の鼻の穴の間の一番細い所 | mm | 6–9 [nostril-kr] | 6–8.5 [nostril-kr] | — | — |

## 口

| 項目 | 測り方 | 単位 | 男 17-40 | 女 17-40 | 男 11-13 | 女 11-13 |
|---|---|---|---|---|---|---|
| 口の幅 `chch` | 左右の口角chの間。力を抜いて閉じた口 | mm | 42–57 [mouth-hk]<br>45–59 [head-cn]* | 38–52 [mouth-hk]<br>41–59 [head-cn]* | — | — |
| 鼻の下から口 `snsto` | snから合わせ目stoまで | mm | 18–28.5 [mouth-hk] | 17.5–25.5 [mouth-hk] | — | — |
| 口からあごのくぼみ `stosl` | stoから下くちびるの下のくぼみsmまで | mm | 14.5–24.5 [mouth-hk] | 13.5–21.5 [mouth-hk] | — | — |
| 上くちびるの厚み `vermU` | lsからstoまで | mm | 6.5–14 [mouth-hk] | 5.5–12.5 [mouth-hk] | — | — |
| 下くちびるの厚み `vermL` | stoからliまで | mm | 8–14 [mouth-hk] | 6.5–13 [mouth-hk] | — | — |

## 横顔

| 項目 | 測り方 | 単位 | 男 17-40 | 女 17-40 | 男 11-13 | 女 11-13 |
|---|---|---|---|---|---|---|
| 額と鼻筋の角度 `nf` | g-n-prn | 度 | — | — | **143.9** ± 5 [profile12-hk] | **144.7** ± 4.5 [profile12-hk] |
| 額と鼻筋の角度（鼻筋の途中まで） `nfb` | g-n-鼻筋の途中 | 度 | 131–151 [nose-hk] | 133–154 [nose-hk] | — | — |
| 鼻筋の傾き `vn` | n-prnの線と垂直の線の角度 | 度 | — | — | **27** ± 3.7 [profile12-hk] | **26** ± 3.7 [profile12-hk] |
| 鼻柱と上くちびるの角度 `nl` | 鼻柱-sn-ls | 度 | 82–122 [nose-hk] | 86–125 [nose-hk] | **99** ± 11.5 [profile12-hk] | **99.1** ± 10.2 [profile12-hk] |
| 下くちびるとあごの角度 `lm` | li-sm-pg | 度 | 112–166 [mouth-hk] | 122–160 [mouth-hk] | **132.6** ± 12.5 [profile12-hk] | **135.3** ± 11.4 [profile12-hk] |
| 横顔のふくらみ（鼻を除く） `fc` | g-sn-pg | 度 | — | — | **168.1** ± 5.1 [profile12-hk] | **169.9** ± 4.8 [profile12-hk] |
| 横顔のふくらみ（鼻を含む） `tfc` | g-prn-pg | 度 | — | — | **147** ± 5.1 [profile12-hk] | **148.8** ± 4.6 [profile12-hk] |

## 耳

| 項目 | 測り方 | 単位 | 男 17-40 | 女 17-40 | 男 11-13 | 女 11-13 |
|---|---|---|---|---|---|---|
| 耳の長さ `earL` | 耳の一番上から耳たぶの一番下まで | mm | — | — | 49–65 [ear-child] | 49–65 [ear-child] |
| 耳の幅 `earW` | 耳の長い軸に直角な幅 | mm | — | — | 29–38 [ear-child] | 29–38 [ear-child] |
| 耳の軸と鼻筋の角度 `earA` | 耳の長い軸と、n-prnの線の角度 | 度 | 8–24 [ear-angle-jp] | 2.5–27 [ear-angle-jp] | 1–30.5 [ear-angle-jp] | 7–27 [ear-angle-jp] |

## 顔の比

| 項目 | 測り方 | 単位 | 男 17-40 | 女 17-40 | 男 11-13 | 女 11-13 |
|---|---|---|---|---|---|---|
| 鼻の幅 ÷ 鼻の高さ `r_nasal` | al-al / n-sn × 100 | % | — | — | **77.1** ± 5.7 [front12-hk] | **74** ± 6.5 [front12-hk] |
| 鼻の幅 ÷ 口の幅 `r_nosemouth` | al-al / ch-ch × 100 | % | — | — | **86.2** ± 7 [front12-hk] | **84.7** ± 7 [front12-hk] |
| 目頭の間 ÷ 鼻の幅 `r_eyenose` | en-en / al-al × 100 | % | — | — | **95.2** ± 6.7 [front12-hk] | **95.4** ± 7.8 [front12-hk] |
| 鼻の高さ ÷ 顔の高さ `r_noseface` | n-sn / n-gn × 100 | % | — | — | **43.3** ± 2.4 [front12-hk] | **44.8** ± 2.6 [front12-hk] |
| 顔の下の部分 ÷ 顔の高さ `r_lowerface` | sn-gn / n-gn × 100 | % | — | — | **56.8** ± 2.4 [front12-hk] | **55.3** ± 2.6 [front12-hk] |
| 口からあご先 ÷ 顔の高さ `r_chinface` | sto-gn / n-gn × 100 | % | — | — | **36.7** ± 2.6 [front12-hk] | **36.1** ± 2.4 [front12-hk] |
| 鼻の下から口 ÷ 鼻の高さ `r_lipnose` | sn-sto / n-sn × 100 | % | — | — | **46.5** ± 5 [front12-hk] | **43.1** ± 5.3 [front12-hk] |
| 鼻根から口 ÷ 目尻の間 `r_upperbiocular` | n-sto / ex-ex × 100 | % | — | — | **85.3** ± 5 [front12-hk] | **86.9** ± 4.5 [front12-hk] |

## 体

| 項目 | 測り方 | 単位 | 男 17-40 | 女 17-40 | 男 11-13 | 女 11-13 |
|---|---|---|---|---|---|---|
| 身長 `stature` | 床から頭のてっぺんまで。髪と靴底を除く | mm | **1696.7** ± 65.4 [body-jp] | **1578.3** ± 43.5 [body-jp] | **1540** ± 81.1 [stature-jp] | **1523** ± 58.1 [stature-jp] |
| 首の付け根の高さ `cervH` | 床から首の後ろの骨の出っ張りまで | mm | **1439.8** ± 61.4 [body-jp] | **1332.3** ± 40.5 [body-jp] | — | — |
| 股の高さ `crotchH` | 床から股まで | mm | **754.9** ± 41.8 [body-jp] | **701.2** ± 27.6 [body-jp] | — | — |
| ひざの高さ `kneeH` | 床からひざの皿の中央まで | mm | **448.9** ± 22.3 [body-jp] | **412.7** ± 18.2 [body-jp] | — | — |
| 上腕の長さ `armUp` | 肩先からひじまで | mm | **315.5** ± 16.5 [body-jp] | **292.4** ± 11.9 [body-jp] | — | — |
| 前腕の長さ `armLow` | ひじから手首まで | mm | **250.8** ± 11.5 [body-jp] | **226.9** ± 8.6 [body-jp] | — | — |
| 手の長さ `handL` | 手首のしわから中指の先まで | mm | **185.1** ± 8.6 [hand-jp] | **170.6** ± 7.7 [hand-jp] | — | — |
| 中指の長さ `fingerL` | 付け根のしわから先まで | mm | **79.5** ± 3.9 [hand-jp] | **74.1** ± 3.6 [hand-jp] | — | — |

身長はほかの年齢の行もある: 男18-40歳 1696.7、男5歳 1106、男6歳 1167、男7歳 1226、男8歳 1285、男9歳 1340、男10歳 1397、男11歳 1460、男12歳 1540、男13歳 1611、男14歳 1661、男15歳 1686、男16歳 1699、男17歳 1708、女18-40歳 1578.3、女5歳 1096、女6歳 1158、女7歳 1218、女8歳 1277、女9歳 1341、女10歳 1411、女11歳 1478、女12歳 1523、女13歳 1550、女14歳 1564、女15歳 1571、女16歳 1577、女17歳 1580（mm）。

## 大人を100とした時の大きさ（%）

| 部分 | 男 3-6 | 男 7-12 | 男 13-15 | 男 16-18 | 女 3-6 | 女 7-12 | 女 13-15 | 女 16-18 |
|---|---|---|---|---|---|---|---|---|
| 頭 | 88.1 | 93.8 | 97.8 | 99.7 | 90.8 | 96.6 | 100.2 | 99.9 |
| 顔 | 80.3 | 88.1 | 95.2 | 99 | 83.7 | 92.3 | 97.3 | 99.2 |
| 目 | 86.1 | 93.5 | 98.6 | 100.1 | 88.4 | 95.8 | 100.4 | 101.1 |
| 鼻 | 73.6 | 83.1 | 93 | 99.8 | 77.7 | 88.4 | 98.3 | 99.7 |
| 口 | 78.6 | 85.5 | 94.5 | 100.3 | 81.9 | 90.2 | 95.1 | 97.8 |

出典: [growth-us]。子どもは顔の下、とくに鼻が先に小さい。頭と目は早く育つ。

## 画風の幅（平均に対する倍率）

頭の幅を平均にそろえてから比べる。この幅はこの道具の目安で、出典はない。写実は倍率ではなく ±2 SD で見る。

| 項目 | セミリアル | セル・漫画 |
|---|---|---|
| 頭の奥行き | 0.93–1.08 | 0.88–1.1 |
| ほお骨の幅 | 0.93–1.1 | 0.92–1.25 |
| あごの角の幅 | 0.85–1.08 | 0.8–1.2 |
| 顔の高さ | 0.85–1.06 | 0.74–1.06 |
| 目頭の間 | 0.8–1.12 | 0.65–1.15 |
| 目尻の間 | 0.94–1.25 | 1–1.75 |
| 瞳の間 | 0.94–1.2 | 1–1.6 |
| 目の横幅 | 0.95–1.4 | 1–2.9 |
| 目の開き | 0.9–1.9 | 1–4.5 |
| 瞳の中心から上まぶた | 0.8–1.9 | 0.9–4 |
| 黒目の直径 | 0.95–1.5 | 1–3.2 |
| 目の傾き | -7〜+7度 | 見ない |
| 鼻の高さ | 0.82–1.08 | 0.65–1.1 |
| 鼻筋の長さ | 0.82–1.08 | 0.55–1.1 |
| 鼻先の出 | 0.6–1.1 | 0.45–1.1 |
| 小鼻の幅 | 0.55–1.08 | 0.3–1.05 |
| 口の幅 | 0.65–1.08 | 0.2–1.1 |
| 鼻の下から口 | 0.6–1.12 | 0.5–1.2 |
| 上くちびるの厚み | 0.45–1.15 | 0.3–1.15 |
| 下くちびるの厚み | 0.45–1.15 | 見ない |
| 耳の長さ | 0.85–1.12 | 0.7–1.15 |
| 耳の幅 | 0.85–1.12 | 0.7–1.15 |
| 身長 | 0.94–1.07 | 0.85–1.1 |
| 首の付け根の高さ | 0.96–1.05 | 0.93–1.06 |
| 股の高さ | 0.95–1.1 | 0.93–1.18 |
| ひざの高さ | 0.95–1.1 | 0.93–1.18 |
| 上腕の長さ | 0.88–1.08 | 0.84–1.1 |
| 前腕の長さ | 0.9–1.08 | 0.84–1.1 |

## 出典

使ってよい範囲: 「平均とばらつき」は条件が開いている資料で、値をそのまま載せた。「幅だけ」は、数字を丸めた幅と出典だけを載せた。元の表や図は写していない。

| 名前 | 資料 | 集団 | 人数 | 年齢 | 測り方 | 条件 | 使った範囲 | 注意 |
|---|---|---|---|---|---|---|---|---|
| **eyes-hk** | Jayaratne, Deutsch, Zwahlen. Normative findings for periocular anthropometric measurements among Chinese young adults in Hong Kong. BioMed Research International 2013 <https://pmc.ncbi.nlm.nih.gov/articles/PMC3730197/> | 香港の中国系、健康な若い大人 | 男51 女52 | 18-35 | 3D写真 | CC BY | 平均とばらつき | 本文に単位の記載がない。値からmmと読んだ。目の開きは上下のまぶたの一番離れた所どうしで、瞳の上で測る資料より大きい |
| **nose-hk** | Jayaratne, Deutsch, Zwahlen. Nasal morphology of the Chinese: three-dimensional reference values for rhinoplasty. 2014 <https://repository.hku.hk/bitstream/10722/196268/1/Content.pdf> | eyes-hkと同じ人たち | 男51 女52 | 18-35 | 3D写真 | CCの表示なし | 幅だけ |  |
| **mouth-hk** | Jayaratne, Deutsch, Zwahlen. A 3D anthropometric analysis of the orolabial region in Chinese young adults. Br J Oral Maxillofac Surg 51(8), 2013 <https://pmc.ncbi.nlm.nih.gov/articles/PMC4104960/> | eyes-hkと同じ人たち | 男51 女52 | 18-35 | 3D写真 | CCの表示なし | 幅だけ |  |
| **head-cn** | Du et al. Head-and-face anthropometric survey of Chinese workers. Ann Occup Hyg 52(8), 2008 <https://stacks.cdc.gov/view/cdc/189638/cdc_189638_DS1.pdf> | 中国の働く人 | 男2026 女974 | 18-66 | ノギス。年齢と職種で重み付け | CCの表示なし | 幅だけ | 若い大人だけの値ではない |
| **lids-kr** | Park et al. Anthropometry of Asian eyelids by age. Plast Reconstr Surg 121(4), 2008（抄録） <https://pubmed.ncbi.nlm.nih.gov/18349663/> | アジア人の大人 | 男234 女264（全年齢の数） | 大人 | 写真 | 抄録だけを読んだ | 幅だけ |  |
| **lids-kr20** | Jung et al. Comparison of eye measurements between young Korean women with inborn double eyelids and those with single eyelids. Arch Aesthetic Plast Surg 26(1), 2020 <https://e-aaps.org/journal/view.php?number=691> | 韓国の20代の女性 | 二重62 一重58 | 20-29 | 写真 | CC BY-NC | 幅だけ |  |
| **eyes-kr** | A photogrammetric study of the eyes in Korean youths. 2007（抄録） <https://koreascience.or.kr/article/JAKO200710103448005.page?lang=en> | 韓国の若者 | 男622 女827 | 若者（抄録に年齢の数字なし） | 正面の写真 | 抄録だけを読んだ | 幅だけ |  |
| **nostril-kr** | Morphometry of nasal bases and nostrils in Koreans. 1998（抄録） <https://search.bvsalud.org/gim/resource/en/wpr-127154> | 韓国の大人 | 男176 女89 | 大人（抄録に年齢の数字なし） | 鼻を下から | 抄録だけを読んだ | 幅だけ |  |
| **globe-ct** | Bekerman, Gottlieb, Vaiman. Variations in eyeball diameters of the healthy adults. J Ophthalmol 2014:503645 <https://pmc.ncbi.nlm.nih.gov/articles/PMC4238270> | イスラエルの病院でCTを撮った大人（集団の記載なし） | 250 | 18-93 | CT | CC BY | 平均とばらつき | 東アジアの資料ではない。男女の差はないと書いてある |
| **profile12-hk** | Leung et al. Angular photogrammetric analysis of the soft tissue profile in 12-year-old southern Chinese. Head & Face Medicine 10:56, 2014 <https://pmc.ncbi.nlm.nih.gov/articles/PMC4298958/> | 香港の12歳、無作為に選ばれた学校 | 男166 女112 | 12 | 横顔の写真 | CC BY | 平均とばらつき | 鼻の下とあごの角度は測り手による差が大きい |
| **front12-hk** | Frontal facial proportions of 12-year-old southern Chinese: a photogrammetric study. Head & Face Medicine 11, 2015 <https://head-face-med.biomedcentral.com/articles/10.1186/s13005-015-0084-7/tables/2> | 香港の12歳 | 男133 女137 | 12 | 正面の写真 | CC BY | 平均とばらつき | 比だけで、mmはない |
| **head-child** | Fu, Luximon. Head and face anthropometric study for Chinese children. IEMS 18(4), 2019 <https://ira.lib.polyu.edu.hk/bitstream/10397/105439/1/Fu_Head_Face_Anthropometric.pdf> | 香港の中国系の子ども | 男57 女45（1つの年齢の枠は4から19人） | 5-12 | ノギスと3D | CCの表示なし | 幅だけ | 女子の11-12歳は4人しかいないので、9-10歳（14人）の行を12歳まで使う。顔の高さの2項目は、鼻根からと眉間からの名前が入れ替わっていると読んだ（眉間からの方が短くなってしまうため） |
| **ear-child** | Fu, Luximon, Shah. A growth study of Chinese ears using 3D scanning. 2018 <https://ira.lib.polyu.edu.hk/bitstream/10397/105108/1/Fu_Growth_Study_Chinese.pdf> | 香港の中国系の子ども | 各20（男女10ずつ） | 5-13 | 3D | 出版社の条件つき公開 | 幅だけ | 男女をまとめた値 |
| **ear-angle-jp** | Gyotoku. Age-related changes of the angle of the auricular long axis line to the nasal dorsal line in Japanese. 昭和医学会雑誌 46(5), 1986（抄録） <https://www.jstage.jst.go.jp/article/jsma1939/46/5/46_5_663/_article/-char/en> | 日本人 | 305（各枠の人数は抄録にない） | 5、10、15、20 | 横顔の写真 | 抄録だけを読んだ | 幅だけ |  |
| **growth-us** | Kesterke et al. Using the 3D Facial Norms Database to investigate craniofacial sexual dimorphism in healthy children, adolescents, and adults. Biol Sex Differ 7:23, 2016 <https://pmc.ncbi.nlm.nih.gov/articles/PMC4841054/table/Tab4> | 米国のヨーロッパ系 | 男646 女909 | 3-25 | 3D写真 | CC BY | 平均とばらつき | 東アジアの子どもではない。大人（22-25歳）を100とした割合だけを使う |
| **body-jp** | AIST/HQL 人体寸法・形状データベース 2003（産業技術総合研究所）統計量 <https://www.airc.aist.go.jp/dhrt/fbodydb/2003_Statistics.pdf> | 日本の若い大人 | 男49 女48 | 男 平均24.6 女 平均27.5 | 手で計測 | 統計量は申請なしで使える。出典を書く | 平均とばらつき |  |
| **hand-jp** | AIST 日本人の手の寸法データ（産業技術総合研究所） <https://www.airc.aist.go.jp/dhrt/hand/data/all.pdf> | 日本の大人 | 男327 女203 | ページに記載なし | ノギス | 統計量は申請なしで使える。出典を書く | 平均とばらつき |  |
| **stature-jp** | 文部科学省 学校保健統計調査 令和6年度、全国の身長（奈良県の発表資料の第2表から） <https://www.pref.nara.jp/secure/8895/R6narakenkekka.pdf> | 日本の児童と生徒 | 全国の標本 | 5-17 | 身体測定 | 政府の統計 | 平均とばらつき |  |

## 探したが、確かめられず入れていない物

- 若い大人の頭身の平均とばらつき。頭の縦の長さを同じ人で測った資料が見つからなかった。
- 指の骨ごとの長さ。中指と手全体の長さだけがある。
- 眉の位置、くちびるの山の形、東アジアの大人の耳の大きさ（ばらつきつき）。
- 出典の分からない「理想の比率」は入れない。
