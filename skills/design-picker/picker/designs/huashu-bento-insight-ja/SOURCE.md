# 出典と許諾：Bento Insight 日本語版

- 元の名前：Bento Insight（`huashu-bento-insight`）
- 作者：花叔（alchaincyf）
- URL：https://github.com/alchaincyf/huashu-design（取得元: https://github.com/nexu-io/open-design/tree/main/plugins/_official/examples/huashu-bento-insight）
- 取得した版：43b970b4769fb848cb8e551e2b03a8d587cf3cfb
- 許諾：見本フォルダの表示は MIT License（Copyright (c) 2026 alchaincyf（花叔 · 花生））。
- 許諾の食い違い：取得元の open-design はリポジトリ全体を Apache-2.0 としていて、個別の MIT と表記が異なる。両方の写しを同梱した。
- 写し：`LICENSE`（見本フォルダの写し）、`LICENSE-open-design`（取得元全体の写し）。
- 書体：Google Fonts から読み込み、ファイルは同梱していない。書体の許諾は、Google Fonts の各書体のページにある。
- 写真：使っていない。図とグラフはすべてコードで描いた。出どころのわからない画像はない。

## 変えた点

- 文章を「みちる」の紹介5枚に差し替えた（元は10枚の見本。競合との比較になっていた内容は外した）。
- 日本語を IBM Plex Sans JP にし、数字は等幅の Geist Mono から Geist に替えて、ゼロの斜線をなくした。
- 14px だった箱の題名を 20〜23px に、数字を約1.5倍に上げた。
- 4枚目の箱に、実際の画面の様子（メモ、担当の抜け、残り件数）を入れた。
- 細い字と太い字を混ぜる見出しは、日本語でも同じやり方で残した。棒が伸びる動きとページ送りのボタンを足した。
- 配色を2つ足した（`?theme=a` 夜の発表会、`?theme=b` 果実の皿）。
- 画面の大きさに合わせて変わる単位を、固定の紙面の px に直し、紙面ごと縮小・拡大するようにした。
- 元のCSSは、使っていない構図も含めて `index.html` に残した。画面の幅による並べ替えと印刷用の指定は外した。
- スマホ用の送りボタンと、動きを減らす設定への対応を足した。書体の読み込みを待たずに表示する。

## 架空の例について

店、サービス、商品、人名、場所、数字、料金はすべて架空です。画面の中にもそう書いています。
