# Officina — Codex制作工房

ゲーム本体を丸ごと持ち込まず、必要な資料だけで制作・検証・受け渡しを行うためのスキル集です。Blenderモデリング、3Dキャラ、重いレンダリング、効果音、ビルド・テスト、学習を対象にします。

## 使い方

1. このリポジトリを作業場所として開き、`AGENTS.md` を読ませます。スキルの正本は `.agents/skills/` です。`.claude/skills/` にあるのは、Claude Code に見せるための案内だけです。
2. `templates/brief.md` をGit管理外の `work/<job-id>/brief.md` にコピーして、今回の依頼を記録します。未定の項目は未定のまま残し、その項目が必要な工程で確認します。
3. 次のように依頼します。

   > $production-workflow Tokyo2070向けのビルを一棟作って。資料と成果物はSynergos、使えなければ指定のGoogle Driveフォルダを使う。指定したDiscordスレッドで確認して。三面図・コンセプトアートがなければ要求し、反証役のレビューを受けて修正して。

4. モデル制作なら三面図やコンセプトアートを確認し、粗い形→途中画像→反証レビュー→修正→成果物返却と進みます。ビルドや学習には不要な画像資料を要求しません。

## スキル

| スキル | 担当 |
|---|---|
| `production-workflow` | 依頼ごとの条件、進行、確認と完了判定 |
| `model-reference` | 三面図・コンセプトアートの要求と読み取り、画像による品質確認 |
| `adversarial-review` | 独立したLLMによる反証、修正と再確認 |
| `artifact-exchange` | Synergos優先、Google Drive代替のデータ受け渡し |
| `discord-coordination` | 作業専用フォーラムスレッドでの進捗・画像・確認事項 |
| `lod-remodel` | 既存モデルの近・中・遠への作り直し、計測、シーンへの反映。複数のクラウド環境での分担 |
| `character-drawing` | 人物の設計、ポーズ、顔、髪、衣装、配色、立ち絵の添削 |
| `eye-drawing` | キャラクターの目の描き分け、表情差分、瞳の塗りと添削 |
| `sonus-se` | 録音を使わない効果音作り。WAVで音を決め、数式に直し、Sonusで鳴ることを確かめる |
| `character-modelling` | 三面図から動かせる3Dキャラを作る。体・顔・髪・服の形、UVとテクスチャ、骨、ウェイト、表情、短い動き、書き出しと検査 |
| `sheet-materials` | 三面図の材質を部品ごとに読み取り、どのスキルのどの手順で作るかを図と表にする。その表から、計算で作る質感を三面図と3Dモデルに付ける |
| `formula-character` | 3Dキャラを数キロバイトの値で持ち、読み込むときに体・顔・髪・服・骨を数式から組み立てる。体形、髪型、服、眼鏡、花、塗り、輪郭線、影を後から変えられる |
| `dynamic-motion` | 決まった動きに体の重さを足す「ダイナミックモード」。入/切できる。急に止まると一歩出して踏みとどまり、着地でひざが沈み、立っている足は滑らない。髪とスカートもブラウザで毎コマ揺れる |
| `anatomy-fit` | 顔と体のパーツを、解剖と人の寸法の統計に照らして測り、外れた所と直す量を出し、直して測り直す。画風と残す特徴を先に決めるので、誇張した顔を平均へ寄せない |

### キャラクターを描く

> $character-drawing 慎重な配達員が夜道で地図を確かめる立ち絵を描いて。小さく表示しても仕草が分かるように。

Claude Code では `/character-drawing` を使います。[キャラの作画手順](.agents/skills/character-drawing/SKILL.md)から、顔や衣装だけの練習にも進めます。

### 目を描き分ける

> $eye-drawing 同じキャラの通常・微笑み・怒りを描きたい。青い瞳の塗りと、表情を変えても残す特徴を教えて。

Claude Code では `/eye-drawing` で呼び出せます。[目の作画手順](.agents/skills/eye-drawing/SKILL.md)には、線画、視線、まつ毛、影、反射光の調整と添削の例があります。

### 近・中・遠の作り直しを並列で進める

> $lod-remodel この街の看板30件を近・中・遠に作り直して。今日のモデルは遠景に使う。クラウド3つで分担して。

Claude Code では `/lod-remodel` で呼び出せます。1つの環境が分担表を作り、各環境は空いている分から自動で受け持ちます。環境が途中で消えても、終わった分はそのまま使えます。架空の街で全工程を試すには、次を実行します（4コアで約2分）。

```bash
bash .agents/skills/lod-remodel/scripts/setup.sh
bash .agents/skills/lod-remodel/example/try.sh work/try
```

### 仕上がったサンプルを手本に、残りを改修する

先に作り終えて採用したサンプルがあるときは、`templates/refit-order.md`（作業票）を仕事のフォルダへ写して埋め、次のように頼みます。

> $lod-remodel work/<job-id>/order.md のとおり、サンプルを手本に残りを改修して。まず種類ごとに1件ずつ見せて。

手順は[サンプルからの改修指示書](.agents/skills/lod-remodel/references/from-samples.md)にあります。今のモデルを遠にするか近にするかの決め方、光る看板の扱い、別の作業者と分担するときの受け渡しの形、よそで作った近・中・遠の受け取り方まで書いてあります。分担の一覧は `templates/refit-ledger.tsv` を写して使います。

### 3Dキャラを作る

> $character-modelling work/<job-id>/order.md のキャラを作って。三面図は inputs/sheet.png。まず粗い形を見せて。

依頼は `templates/character-order.md`（作業票）を写して書きます。三面図を測る道具、形と骨と表情を組み立てる部品、できた `.glb` を開き直して調べる検査、正面・横・後ろ・表情・ポーズの画像を作る道具、キーポーズから短い動きを作る道具が入っています。作るのはアニメ調の人型です。ほかの道具で作ったキャラの `.glb` を検査だけすることもできます。

架空のキャラ2人（コートの配達人、長い髪とスカートの星見の子）で全工程を試すには、次を実行します（4コアで約3分）。

```bash
bash .agents/skills/lod-remodel/scripts/setup.sh
bash .agents/skills/character-modelling/example/try.sh work/try-character
```

`.blend` には手で動かすためのつかみ(色と形の違う制御用の骨)も入ります。ゲームエンジンへの読み込みと、髪や布の物理計算はまだ試していません。

### 三面図の材質を読み取り、質感を付ける

> $sheet-materials inputs/sheet.png の材質を小さな部品まで読み取って、どの手順で作るかを書き込んだ図を見せて。

三面図を部品に分け、材質、根拠、確信の度合い、作る手順を1つの表にまとめます。その表から、引き出し線で書き込んだ図と、スマホで読める大きさに分けた図が出ます。同じ表を使って、織り目、革のしぼ、髪の筋などを計算し、三面図と3Dモデルに付けます。元の色と模様は変えません。

人物だけでなく、建物や小物の図にも使える作りです(そちらは小さな試験図だけで確認)。キャラ制作の見本を作ったあとに、次で全工程を試せます（4コアで約2分）。

```bash
bash .agents/skills/sheet-materials/example/try.sh work/try-character work/try-materials
```

### キャラを数式と値で軽く持つ

> $formula-character inputs/sheet.png のキャラを数式モデルにして。身長、髪型、服をあとから変えられるように。

> $dynamic-motion この character.glb を歩かせて、途中で止めても足が滑らないようにして。入/切を並べて見せて。

三角形を並べたファイルの代わりに、身長、髪の長さ、服の種類などの値だけを持ち、表示するときに組み立てます。1人あたり約4キロバイトです。三面図の輪郭に値を合わせる道具、1つのファイルで開ける調整ページ、ほかのソフトへ渡す `.glb` の書き出しが入っています。目、鼻、口は式で描き、見る角度に合わせて形を直します。

見本3人(大人の素体、配達人、星見の子)を見るには、次で作ったファイルをブラウザーで開きます。

```bash
node .agents/skills/formula-character/scripts/page.mjs work/characters.html .agents/skills/formula-character/example/*.json
node .agents/skills/dynamic-motion/scripts/page.mjs work/dynamic.html .agents/skills/formula-character/example/stargazer.json .agents/skills/formula-character/example/courier.json
```

画家が手で付けた質感や、その服だけのしわは入りません。そういうモデルは `character-modelling` で作ります。

### 解剖と統計でパーツを整える

> $anatomy-fit このキャラの顔をセミリアルとして見て、外れている所を直して。切れ長の目は残して。

キャラの目、鼻、口、耳、輪郭、体の比率を測り、解剖の資料と人の寸法の統計と並べます。外れの大きい順に直す量が出て、数式モデルなら直した写しと前後の絵まで作ります。元のファイルは変えません。平均は崩れを見つける物差しで、正しい顔とは扱いません。数字だけでは合格にせず、絵で見る9項目を必ず埋めます。

```bash
node .agents/skills/anatomy-fit/scripts/anatomy.mjs fix .agents/skills/formula-character/example/lamplighter.json .agents/skills/anatomy-fit/example/lamplighter.intent.json --out work/fit
```

実在の人を測る使い方はできません。[測る項目と出典の表](.agents/skills/anatomy-fit/references/measures.md)に、資料ごとの集団、人数、使える範囲があります。

### 効果音を作る

> $sonus-se work/<job-id>/order.md の効果音を作って。まずWAVを出して、私が聴くまで止まって。

WAVを人が聴いて決めてから、数式（1音あたり数KBのテキスト）に直します。流れと、人が確認する所は[効果音の制作フロー](.agents/skills/sonus-se/references/flow.md)にあります。依頼は `templates/se-order.md`（作業票）を写して書きます。

Sonusは `third_party/sonus` に、版を固定したサブモジュールとして入っています。次の1行で、道具とSonusの用意、見本の3音での試運転まで進みます（4コアで約1分）。

```bash
bash .agents/skills/sonus-se/scripts/setup.sh && bash .agents/skills/sonus-se/example/try.sh
```

Sonusの版を上げるときは、`git -C third_party/sonus fetch origin main` のあと使う版を checkout し、上の1行が通ることを確かめてからコミットします。

## 実行環境に渡すもの

今回の仕事の説明、対象データ、受け渡し先、Discordのスレッドと回答者を渡します。接続資格は実行環境の秘密設定へ入れ、リポジトリや依頼本文には書きません。

- Synergos: 接続済みの専用共有領域、または管理側が発行する用途限定の取得・送信手段。
- Google Drive: Synergosが使えない場合の指定フォルダと、利用可能な接続ツール。共有範囲を勝手に公開へ変更しません。
- Discord: `CC_DISCORD_THREAD_ID` と、そのスレッドへの投稿手段。Webhookを使う場合は `CC_DISCORD_WEBHOOK_URL`。回答取得には別途Cc・Discord接続ツール、または人間による回答の中継が必要です。
- 反証役: 独立したLLMへの委託手段。利用できなければ自己レビューを独立レビューと偽らず、未実施とします。

Blender・GPU・ネットワーク接続は毎回実環境で確認します。環境名やログインだけで利用可能とは判定しません。

## データの置き方

`work/<job-id>/` に brief、inputs、source、previews、outputs、reviews、receipts を置きます。この領域はGit管理外です。大きなゲーム本体や学習データをこのリポジトリへ追加しません。対象・容量・成果物名は仕事ごとに決めます。

受け渡し用の記録は `templates/artifact-manifest.json`、反証役への依頼は `templates/critic-prompt.md`、人間への質問は `templates/question.md` を使えます。

## 導入と検証の区別

CcからCloudへ渡したWebhookとスレッドを、同梱の `scripts/discord-summary/tool.mjs bind` で登録できます。同じツールの `publish` で明示的に投稿でき、Claude CodeのStopフックも登録先へ最終応答を送ります。受け渡し契約と使い方は[ClaudeのDiscord報告](docs/claude-discord-summary.md)。返信の読み取りは含みません。

このリポジトリは**スキル・運用手順と任意の終了時投稿フック**を提供します。常駐サーバ、Google Drive認証、Synergos管理APIの新規実装は含みません。接続設定・実行環境への導入・実際の制作と配達は別途実環境で確認します。詳細は `spec/design.md` と `docs/connection-check.md`。

Codexの配置形式は[公式スキル資料](https://learn.chatgpt.com/docs/build-skills)と[AGENTS.md資料](https://learn.chatgpt.com/docs/agent-configuration/agents-md)に基づきます。
