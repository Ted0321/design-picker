# 出典と許諾：Raymarched Hero 日本語版

- 元の名前：Raymarched Hero（webgl-raymarched-hero）
- 作者：OpenDesign（nexu-io）
- URL：https://github.com/nexu-io/open-design/tree/main/plugins/_official/examples/webgl-raymarched-hero
- 取得した版：43b970b4769fb848cb8e551e2b03a8d587cf3cfb
- 許諾：MIT（個別表示）／Apache-2.0（リポジトリ全体）
- 写し：`LICENSE-MIT` と `LICENSE-Apache-2.0`。元のリポジトリ全体は Apache-2.0 で、この見本の情報欄には MIT、作者 OpenDesign とある。どちらの条件も満たせるように、両方の全文を置いた。情報欄に著作権者の行は無いので、足していない。
- 元になった計算：形をなめらかにつなぐ計算と、やわらかい影の計算は、Inigo Quilez が公開した方法（https://iquilezles.org/articles/smin/、https://iquilezles.org/articles/rmshadows/）と同じ形。公開元に、技術の短いコードは MIT とある。写しは `LICENSE-inigo-quilez`。
- 書体：Google Fonts から読み込み、ファイルは同梱していない。使用書体はいずれも Google Fonts で公開されているもの。書体の許諾は、Google Fonts の各書体のページにある。
- 写真：使っていない。

## 変えた点

- 1画面の見本を、表紙と3つの節がある縦長のページにした。
- 日本語に Murecho（800）を足した。元は Albert Sans の読み込み指定がなかったため、読み込むようにした。
- 3Dの計算に「位置・散らばり・くっつき・距離」の4つの値を足し、スクロールに合わせて、混ざる→散らばる→集まる→1つになる、と変わるようにした。球の数と大きさ、光の当て方は元のまま。数字の節では、球を小さく集めてグラフに重ねない。
- fps の表示を「動きを止める」ボタンに替えた。動きを減らす設定では静止画になり、画面が隠れている間は計算を止める。3Dが使えない環境では静止した光の球を出す。
- 文字の後ろに薄い暗がりを敷いた。
- 配色を2種（夕焼けの赤、朝の空）足した。直書きの色は変数に置き換え、構図は変えていない。
- 書体の読み込みを後回しにし、書体を待たずに手元の書体で表示と操作ができるようにした。

## 架空の例について

「みちる」、人名、チーム、数字、期間、料金はすべて架空です。画面の中にもそう書いています。
