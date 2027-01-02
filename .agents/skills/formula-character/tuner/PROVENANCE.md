# 入っている物の出どころ

このツールに人の写真、他人の絵、商品の名前や写しは入っていません。

| 物 | 出どころ | 条件 |
|---|---|---|
| `*.js` `index.html` `formula/` `tools/` | このツールのために書いた物 | この repository と同じ |
| `cel.js`(セル塗りの時の布目、乱数と雑音) | ここで書いた物。元のページの同じ名前の部品とは中身が違う | 同上 |
| 体、顔、髪、服の形の計算 | `../scripts/formkit`(この repository に前からある物。写しは持たない) | 同上 |
| 星見の子、配達人の値 | `../example/stargazer.json` `../example/courier.json` | 同上 |
| 少女V の値、三面図、眼鏡の絵(`models/banko/` `glasses.png`) | LUDIARS のキャラクター | 持ち主の許可を得て入れた物。この skill を自分のキャラに使う時は、自分の物に替える |
| 星見の子、配達人の三面図(`models/*/sheet/`) | この repository の見本のために描いた物 | この repository と同じ |
| 背景の絵 `bg/*.jpg` | `bgscene.js` の式で描いた小さい見本 | 同上 |
| 3Dの背景4つと小物16種(`world*.js`)、その見本の絵(`bg3/*.jpg`) | 形も模様も光も、全部ここの式で作った物。形のファイルも写真も使っていない。見本の絵は、その式で描いた物 | 同上 |
| `gem_src.js`(Gemini 作の質感10種) | 公開の repository [LUDIARS/ergo](https://github.com/LUDIARS/ergo) の `shaders/character_materials/`。粒の切れ目を直し、注記を落とした | LUDIARS の物 |
| `gem2_src.js`(凹凸を測って式にした質感6種) | 下の表の画像から凹凸の大きさ、向き、高さの分布を測り、式に直した。画像そのものは入っていない | 下の表 |
| `physcam.js` `lens.js` `lenscone.js` `conemarch.js`(写真のカメラ、ぼけ) | 公開の光学の式から自作。項目の名前と範囲は Unity の説明書に合わせた。Unity のコードは見ていない | この repository と同じ |
| `figout.js` `facekeys.js` `glsl450.js`(Ergo への書き出し、口とまばたきと目線) | 自作。画面で使っている式を、その場で読んで直す仕組みだけで、塗りの式そのものは持たない | 同上 |
| three.js 0.188.0 | 入れていない。`index.html` が jsDelivr から読む | MIT |
| 書体 Zen Kaku Gothic New | 入れていない。Google Fonts から読む | SIL OFL 1.1 |

## 凹凸を測った元の画像

| 質感 | 元 | 条件 |
|---|---|---|
| 革2、ゴム2 | 飛行帽の法線、色、粗さの画像。Khronos glTF Sample Assets「Flight Helmet」 | CC0 |
| ボア2 | 猫の額の毛の写真。scikit-image の見本「chelsea」(撮影 Stefan van der Walt) | CC0 |
| 肌2 | 人の頭の走査の高さの画像。Lee Perry-Smith「Infinite, 3D Head Scan」(three.js の見本)。数式に直すために変更 | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| 髪2、ニット2 | Gemini 作の第2版(LUDIARS/ergo)の数値を調整した物。写真は使っていない | LUDIARS の物 |

肌の質感を使う画面や配布物には、Lee Perry-Smith の名前と条件を残してください。ツールの中では、その質感を選んだ時に表示されます。
