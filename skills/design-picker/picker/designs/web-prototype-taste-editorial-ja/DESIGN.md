# デザインの説明：エディトリアル 日本語版

白い紙に大きな明朝。余白で読ませ、色は小さな印だけ。

土台は `index.html`。値はすべてこのファイルのコードから拾ったもの。出典は `SOURCE.md`。

## 色
`--canvas #FBFBFA` `--surface #FFFFFF` `--ink #1A1A19` `--muted #6E6D69` `--quiet #8E8C86` `--hairline #E6E5E2` `--btn #1A1A19` `--on-btn #FBFBFA` `--red-bg #FDEBEC` `--red-fg #9F2F2D` `--blue-bg #E1F3FE` `--blue-fg #1F6C9F` `--green-bg #EDF3EC` `--green-fg #346538`

## 配色の切り替え
- 何も付けない：白と墨、赤い栞（上の「色」の値）
- `index.html?theme=a`：夜の書庫（`--canvas #10241D` `--surface #162D25` `--ink #F3EBD8` `--muted #AFC0B0` `--quiet #8FA695` `--hairline #2C473C` `--btn #E9C98A` `--on-btn #10241D` `--red-bg #4A2A26` `--red-fg #F5B7A8` `--blue-bg #1F4250` `--blue-fg #A9DCEB` `--green-bg #27503C` `--green-fg #B5E3BE` ほか）
- `index.html?theme=b`：葡萄酒の紙（`--canvas #F7E3DC` `--surface #FCF0EA` `--ink #541227` `--muted #86495A` `--quiet #985F6C` `--hairline #E8C4BB` `--btn #8E1B3A` `--on-btn #FFF1EA` `--red-bg #F6C9C4` `--red-fg #8E1B2E` `--blue-bg #DDDCEF` `--blue-fg #43407F` `--green-bg #DFE3C8` `--green-fg #4B5720` ほか）

配色はCSS変数で、`[data-theme=a]` と `[data-theme=b]` に差し替える値がまとまっている。片方を最初から使うときは、`<html lang="ja">` を `<html lang="ja" data-theme="a">` に変える。新しい色を作るときも変数だけを替え、文字と地の明るさの差を保つ。

## 書体
Instrument Serif → Hina Mincho（見出し）。本文は Inter Tight → Zen Kaku Gothic New 400／500／700。代替は Hiragino Sans、Yu Gothic UI、Meiryo など。

「A → B」は、欧文と数字がA、日本語がBで表示されるという意味。

## 文字の大きさ
表紙 `clamp(42px,7.1vw,104px)` ／ 節の見出し `clamp(33px,3.9vw,56px)` ／ 本文 14〜18px ／ 小さな字 13px 前後。明朝は太くしない

## 余白
幅1120px。節の間は約85pxずつ空け、1pxの薄い線で区切る。影はほとんど使わない

## 構図の種類
浮いた案内、表紙と栞の紐、6枚の札（中央は動く見本）、やらない・やるの対比表、3つの料金、申し込みの小窓

## 見出しの字数
表紙は1行11字まで・2行（スマホは3行）。節は1行10字まで。

## 使いどころ
文章の道具、出版、相談業の紹介ページ。

## してはいけないこと
- 見出しを太いゴシックにする
- 札に濃い影や大きな角丸をつける
- 薄い色の印を大きな面に広げる
- 栞を2本以上たらす

## ClaudeやCodexが別の題材で作るとき
1. このフォルダを丸ごと複製し、`index.html` を直接書き換える。一から書き直さない。
2. 先に、その画面で人が何をするかを1つ決める。見出し、いちばん目立つボタン、見本の中身をそれに合わせる。
3. 表紙の灰色の語は「いまの困りごと」、墨色の語は「変わった姿」にする。
4. 中央の札は、題材に合う小さな体験に作り替える。作れないなら札ごと消す。
5. 見出しは意味の切れ目で折る。押せる見た目のものは必ず動かし、動かないものはボタンの形にしない。
6. 1440×810 と 390px 幅で画像を撮り、3つの配色、キーボード操作、「動きを減らす」設定でも確かめる。

頼み方の例：「このフォルダの DESIGN.md を読み、index.html を複製して、（題材）の画面を作ってください。構図と文字の大きさの差は変えないでください。」
