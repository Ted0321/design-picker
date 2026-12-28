# デザインの説明：ゲーム風モバイル 日本語版

スマホ3台で見せる、日課の冒険。

土台は `index.html`。値はすべてこのファイルのコードから拾ったもの。出典は `SOURCE.md`。

## 色
`--stage #0E0D0C` `--stage-ink #F5EFE4` `--stage-mut #A99F90` `--shell #050403` `--cover #1A1714` `--cover2 #2A241D` `--cover-ink #FEF9EE` `--cover-mut #BDB3A2` `--paper #FFFFFF` `--ink #1A1714` `--muted #6C6660` `--line #EBE6DD` `--dark #1A1714` `--dark2 #2B251F`

## 配色の切り替え
- 何も付けない：夜の焚き火（上の「色」の値）
- `index.html?theme=a`：晴れの草原（`--stage #9FD9EE` `--stage-ink #10382F` `--stage-mut #1F5247` `--shell #FFFFFF` `--cover #12604C` `--cover2 #0C4B3B` `--cover-ink #FFFBE6` `--cover-mut #C4E2CF` `--paper #FFFDF2` `--ink #10382F` `--muted #4F6D62` `--line #DDE6CF` `--dark #12604C` `--dark2 #1C7E5F` ほか）
- `index.html?theme=b`：夜の遊技場（`--stage #140634` `--stage-ink #FFEAFB` `--stage-mut #BFA6EC` `--shell #05010F` `--cover #2A0C63` `--cover2 #3D1690` `--cover-ink #FFF0FC` `--cover-mut #D3BDF7` `--paper #1B0C44` `--ink #FBEFFF` `--muted #BBA6E6` `--line #3A2577` `--dark #FF4FA8` `--dark2 #A63BFF` ほか）

配色はCSS変数で、`[data-theme=a]` と `[data-theme=b]` に差し替える値がまとまっている。片方を最初から使うときは、`<html lang="ja">` を `<html lang="ja" data-theme="a">` に変える。新しい色を作るときも変数だけを替え、文字と地の明るさの差を保つ。

## 書体
Kaisei Decol（見出し、斜めに傾ける）、Zen Kaku Gothic Antique（本文）、IBM Plex Mono（点数）。代替は Hiragino Sans、Yu Gothic UI、Meiryo など。

「A → B」は、欧文と数字がA、日本語がBで表示されるという意味。

## 文字の大きさ
表紙54px ／ クエストの見出し約30px ／ 札の題16px ／ 本文14〜15px ／ 札の説明13px前後

## 余白
スマホ1台 364×728px（枠を含む）、間32px。札の間10px、角丸18px

## 構図の種類
表紙（山道の進みぐあい）、今日の6つの札と称号、クエストの詳細と小分け。スマホの幅では縦に並ぶ

## 見出しの字数
表紙は1行5字まで・3行。クエストは1行7字まで・2行。

## 使いどころ
習慣、学び、健康のアプリの提案。

## してはいけないこと
- 札の色を1色にそろえる
- 点数を画面の主役にする
- 称号の演出を何度も出す
- 3台を別々の作りにする

## ClaudeやCodexが別の題材で作るとき
1. このフォルダを丸ごと複製し、`index.html` を直接書き換える。一から書き直さない。
2. 先に、その画面で人が何をするかを1つ決める。見出し、いちばん目立つボタン、見本の中身をそれに合わせる。
3. 6つの札を題材の行動に替える。1つは4つまでに小分けし、点数の合計を合わせる。
4. 表紙の山道は進みぐあいと連動している。形を変えても、6つの点は残す。
5. 見出しは意味の切れ目で折る。押せる見た目のものは必ず動かし、動かないものはボタンの形にしない。
6. 1440×810 と 390px 幅で画像を撮り、3つの配色、キーボード操作、「動きを減らす」設定でも確かめる。

頼み方の例：「このフォルダの DESIGN.md を読み、index.html を複製して、（題材）の画面を作ってください。構図と文字の大きさの差は変えないでください。」
