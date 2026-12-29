# 出典と許諾：Editorial Tri-Tone 日本語版

- 元の名前：Editorial Tri-Tone（`editorial-tri-tone`）
- 作者：Zara Zhang（beautiful-html-templates）
- URL：https://github.com/zarazhangrui/beautiful-html-templates/tree/main/templates/editorial-tri-tone
- 取得した版：e5e204fb1f3b06290846e7dcd7aceddabeceec8c
- 許諾：MIT License（Copyright (c) 2026 Zara Zhang）
- 写し：同梱の `LICENSE`。
- 書体：Google Fonts から読み込み、ファイルは同梱していない。書体の許諾は、Google Fonts の各書体のページにある。
- 写真：使っていない。図とグラフはすべてコードで描いた。出どころのわからない画像はない。

## 変えた点

- 題材を架空の深夜の本屋「夜ふかし&本」に替え、5枚にした（元は8枚の見本。ダミー文が残っていた）。
- 日本語の太字を RocknRoll One、飾りの明朝を Zen Antique にした。RocknRoll One は太さが1種類なので、文字の縁を少し太らせて元の重さに近づけた。
- グラフは軸と形が合う数字で描き直した（元は見本の曲線）。
- 年表の目印の丸は、元では隠されていたものを表示した。
- `deck-stage.js` は使わず、同じ操作のできる小さな処理に置き換えた。
- 配色を2つ足した（`?theme=a` 薄荷と柿と紺、`?theme=b` 藤と若葉と夜）。
- 画面の大きさに合わせて変わる単位を、固定の紙面の px に直し、紙面ごと縮小・拡大するようにした。
- 元のCSSは、使っていない構図も含めて `index.html` に残した。画面の幅による並べ替えと印刷用の指定は外した。
- スマホ用の送りボタンと、動きを減らす設定への対応を足した。書体の読み込みを待たずに表示する。
- 390px幅のスマホ向けに「拡大」ボタンを足した。紙面を2.8倍にし、縦と横に動かして読む。送りのボタンは紙面の外にあり、重ならない。

## 架空の例について

店、サービス、商品、人名、場所、数字、料金はすべて架空です。画面の中にもそう書いています。
