# 出典と許諾：スイスグリッド

- 元の名前：Pentagram Grid（`huashu-pentagram-grid`）
- 作者：花叔（alchaincyf）
- URL：https://github.com/alchaincyf/huashu-design（取得元: https://github.com/nexu-io/open-design/tree/main/plugins/_official/examples/huashu-pentagram-grid）
- 取得した版：43b970b4769fb848cb8e551e2b03a8d587cf3cfb
- 許諾：見本フォルダの表示は MIT License（Copyright (c) 2026 alchaincyf（花叔 · 花生））。
- 許諾の食い違い：取得元の open-design はリポジトリ全体を Apache-2.0 としていて、個別の MIT と表記が異なる。両方の写しを同梱した。
- 写し：`LICENSE`（見本フォルダの写し）、`LICENSE-open-design`（取得元全体の写し）。
- 書体：Google Fonts から読み込み、ファイルは同梱していない。書体の許諾は、Google Fonts の各書体のページにある。
- 写真：使っていない。図とグラフはすべてコードで描いた。出どころのわからない画像はない。

## 変えた点

- 文章を「みちる」の8週間の試用報告5枚に差し替えた（元は10枚の見本）。元の見本にあった製品名は外した。
- Helvetica と手元の書体だけだった指定を、数字は Archivo、日本語は Zen Kaku Gothic Antique にした。
- 11〜13px だった注記を 19〜26px に上げた。
- 元の「使う前と後」の棒は、長さと数字が合っていなかった（9.4点が11%の長さ）。使わず、3列の棒を正しい長さで作り直した。
- ページ送りのボタンを上の帯に入れ、棒が伸びる動きを足した。元の「画面のどこを押しても進む」動きは、誤操作を避けるため外した。
- 配色を2つ足した（`?theme=a` 工事標識の黄、`?theme=b` 青焼き）。
- 画面の大きさに合わせて変わる単位を、固定の紙面の px に直し、紙面ごと縮小・拡大するようにした。
- 元のCSSは、使っていない構図も含めて `index.html` に残した。画面の幅による並べ替えと印刷用の指定は外した。
- スマホ用の送りボタンと、動きを減らす設定への対応を足した。書体の読み込みを待たずに表示する。

## 架空の例について

店、サービス、商品、人名、場所、数字、料金はすべて架空です。画面の中にもそう書いています。
