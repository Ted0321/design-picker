# 出典と許諾：Voronoi Cells 日本語版

- 元の名前：Voronoi Cells（`webgl-voronoi-cells`）
- 作者：OpenDesign
- URL：https://github.com/nexu-io/open-design/tree/main/plugins/_official/examples/webgl-voronoi-cells
- 取得した版：43b970b4769fb848cb8e551e2b03a8d587cf3cfb
- 許諾：MIT（個別表示）／Apache-2.0（リポジトリ全体）
- 写し：`LICENSE-MIT` と `LICENSE-Apache-2.0`。元のリポジトリ全体は Apache-2.0 で、この見本の情報欄には MIT、作者 OpenDesign とある。どちらの条件も満たせるように、両方の全文を置いた。情報欄に著作権者の行は無いので、足していない。
- 元になった計算：マスの縁までの距離の計算は、Inigo Quilez が公開した方法（https://iquilezles.org/articles/voronoilines/）と同じ形。公開元に、技術の短いコードは MIT とある。写しは `LICENSE-inigo-quilez`。
- 書体：Train One、New Tegomin、Murecho。Google Fonts から読み込み、ファイルは同梱していない。書体の許諾は、Google Fonts の各書体のページにある。
- 画像：使っていない。絵とグラフは、すべてこの日本語版のためにコードで描いた。元の画像、ロゴ、音も使っていない。
- 外から読むもの：Google Fonts だけ。

## 変えた点

- 題材を架空のステンドグラス修復工房「いろつぎ」の案内に替え、5枚にまとめた。
- 元の、点の近さで模様を分ける計算と、カーソルでまわりが動く性質を残した。式は書き直し、線の太さをそろえた。
- 暗い紫と青緑のくすんだ色を、ガラスの筋と光を入れた明るい6色にした。
- 1画面の見本を5枚の資料にした。文字の置き場を同じ計算の中に入れ、読みやすくした。
- 棒グラフは、数字どおりの高さの色ガラスにした。
- 元の構図、色、図形の決まりを手がかりに、HTMLとCSSは新しく書いた。元のCSSは入っていない。
- 日本語の見出し書体を選び直し、本文をおおむね20px以上（1440×810のとき）にした。見出しの改行は手で決めた。
- 配色を2つ足した（`?theme=a` 淡い乳白と紺、`?theme=b` 炎の色と黒）。
- ページ送り（矢印、Home/End、スペース、ボタン、横になぞる操作）と、動きを減らす設定への対応を入れた。

## 架空の例について

店、会社、催し、場所、数字、料金はすべて架空です。画面の中にもそう書いています。
