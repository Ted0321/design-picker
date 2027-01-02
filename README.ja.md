# design-picker

[English](README.md)

**好きなほうの画像を10回押すだけ。AIがあなたの好みを読んで、資料やWebページをデザインします。**

![左は「どっちが好き？」の画面。右は「こういう感じで作ります」という提案と、明るさ・文字の太さ・にぎやかさのつまみ](docs/images/choice.jpg)

Claude Code と Codex で使う[スキル](https://agentskills.io)です。デザインの決め方は2つあります。

1. **2択で選ぶ。** 2枚の画像から好きなほうを10回押します。同じ画面に「こういう感じで作ります」という提案が出るので、つまみで明るさなどを変え、OK すると、AIが新しいデザインで作ります。
2. **見本から選ぶ。** 完成した見本を1つ選ぶと、AIがそのHTMLを土台に作ります。早く決めたいとき向けです。

![見本30種を並べた画像。資料、LP、ダッシュボード、アプリ画面](docs/images/samples.jpg)

完成したHTMLの見本が<!--n:total-->146<!--/n-->種入っています。資料・報告書が<!--n:html-->81<!--/n-->、Webページ・ダッシュボード・アプリ画面が<!--n:ui-->65<!--/n-->で、それぞれに色違いがあります。2択に出る画像も、この見本の表紙です。選ぶ間はAIを使いません。見て、押すだけです。

**見本の文章、選ぶ画面、スキルの説明はすべて日本語です。** ほかの言語では試していません。

見本から選ぶところは、こう動きます。

![デザインと色を選び、出来上がった資料をめくるところ](docs/images/demo.gif)

選ぶ画面は本物を動かして撮りました。AIが作っている時間は省いています。最後の資料は、このスキルを使って Claude が作ったものです（題材は架空の図書室）。[docs/example](docs/example/index.html) にあります。

## 入れ方

| 使い方 | 要るもの |
|---|---|
| 2択で選ぶ | [Node.js](https://nodejs.org) 22以上と、Chrome か Edge |
| 見本から選ぶだけ | Node.js 18以上と、ブラウザ |

npm で入れるものはありません。Node.js はあるけれど古い、または Chrome も Edge もないときは、AIがそう伝えて、2択の代わりに見本から選ぶ画面を開きます。Node.js がまったくないと、画面は開けません。そのときは `skills/design-picker/picker/index.html` を自分でブラウザで開いて選べます。

**Claude Code**（Claude との会話の中で打ちます。プラグインの説明が出たら「Install for you」を選びます）

```
/plugin marketplace add Ted0321/design-picker
/plugin install design-picker@design-picker
```

**Codex**（ターミナルで打ちます。Codex との会話の中ではありません）

```
codex plugin marketplace add Ted0321/design-picker
codex plugin add design-picker@design-picker
```

**フォルダを写すだけでも使えます。** 必要なのは `skills/design-picker` だけです。

```
git clone --depth 1 https://github.com/Ted0321/design-picker
cd design-picker
```

| | macOS / Linux | Windows（PowerShell） |
|---|---|---|
| Claude Code | `mkdir -p ~/.claude/skills && cp -r skills/design-picker ~/.claude/skills/` | `mkdir -Force "$HOME/.claude/skills"; Copy-Item -Recurse -Force skills/design-picker "$HOME/.claude/skills/"` |
| Codex | `mkdir -p ~/.agents/skills && cp -r skills/design-picker ~/.agents/skills/` | `mkdir -Force "$HOME/.agents/skills"; Copy-Item -Recurse -Force skills/design-picker "$HOME/.agents/skills/"` |

入れたら、新しい会話を始めてください。

**入れるのは、プラグインかフォルダの写しの、どちらか1つにしてください。** 両方あると、どちらの版が動くか分かりにくくなります。Claude Code で両方あるとき、プラグインの方を名指しするには、頼みの頭に `/design-picker:design-picker` と書きます（フォルダの写しは `/design-picker`）。

### 前の版から上げる

| | 打つもの |
|---|---|
| Claude Code（ターミナル） | `claude plugin marketplace update design-picker`、続けて `claude plugin update design-picker@design-picker` |
| Codex（ターミナル） | `codex plugin marketplace upgrade design-picker`、続けて `codex plugin add design-picker@design-picker` |
| フォルダの写し | スキルの置き場所の `design-picker` フォルダを消してから、上の表のとおりに写し直す |

上げた後も、新しい会話を始めてください。前に出した見本の記録は残ります。

## 頼み方

| 頼み方の例 | 起きること |
|---|---|
| 「この内容で資料を作って。デザインは2択で選びたい」 | 2択の画面が開く。10回押すと提案が出る |
| 「この内容でLPを作って。デザインは2択で選びたい」 | 同じ。Webサイトの見本だけが出る |
| 「この内容で資料を作って」 | 何も言わなければ、2択が開く |
| 「見本から選びたい」 | 見本の一覧が開く。2択の途中で言っても切り替わる |
| 「デザインはおまかせで、LPを作って」 | AIが1つ引いて作る |
| 「候補を番号で見せて」 | 6つの候補が会話に出る。PCの前にいないとき向け |

提案が出たら、画面の「これで作る」を押すか、チャットに「OK」と書いてください。違う所があれば、画面の「ちょっと違う」でも、チャットのひとことでも直せます。画面を閉じてしまっても、チャットで続けられます。

### Codex で使うとき

- **初めに1回、許可を聞かれます。** Codex の命令は、ふだん囲い（サンドボックス）の中で動き、そこからはブラウザを開けません。「デザインを選ぶ画面を、普段のブラウザで開きます」と聞かれたら、許可すると画面が開きます。
- **断っても使えます。** 会話に出るリンクを、同じPCのブラウザで開いてください。囲いを切る設定に変える必要はありません。
- **画面に「チャットで『続けて』と送ってください」と出たら、そのとおりに送ってください。** AIが先に待つのをやめた時に出ます。押した内容は残っているので、続きから進みます。
- **信用できない Codex の作業と、同時に使わないでください。** Codex では、2択の答えや OK の記録を一時フォルダに置きます。同じPCで動いている別の Codex の作業からも、読んだり書きかえたりできます。

出来上がりは、`index.html` の入ったフォルダです。そのまま開けて、直せて、どこにでも置けます。PowerPoint や Google スライドのファイルにはなりません。

見本の一覧では、一度出た見本は、同じ種類の残りがひと回りするまで出ません。2択では、前の回の見本をなるべく避けます（Webサイト用は数が少ないので、続けて使うと同じ物も出ます）。

## 知っておいてほしいこと

- **2択は、見本から選ぶより時間がかかります。** AIが提案の絵を描き、OK の後に新しいデザインを一から作るためです。使うAIの量も増えます。Claude で試した時は、10回目を押してから提案が出るまで約1分半、OK してから出来上がるまで4〜7分でした（資料とLPを1本ずつ）。出来はAIのモデルによって変わります。
- **Google Fonts を使います。** 選ぶ画面、見本、作ったページを開くと、ブラウザが Google に書体を取りに行きます（IPアドレスが Google に伝わります）。つながらないときは、手元の書体で出ます。
- **スクリプトがほかに送るものはありません。** 選ぶ画面は、このPCの中（`127.0.0.1`）だけで動く小さなサーバーが出します。番地には毎回変わる合言葉が入ります。選ぶ、やめる、閉じる、時間切れ（30分）のどれかで止まります。提案の絵を確かめるため、Chrome か Edge を裏で少しの間だけ動かします。普段使っている設定や履歴には触りません。AIに話した内容は、いつもどおりAIの提供元に送られます。
- **スキルの外に残すもの。** ホームフォルダの `.design-picker` に、前に出した見本の記録（`seen.json`）と、2択の答え、提案、その絵（`nitaku` フォルダ。30日たつと、次に使ったときに消えます）を置きます。Codex から使ったときは、2択の分を一時フォルダ（`design-picker-nitaku-` で始まるフォルダ）に置きます。どこにも送りません。見本から選んだ結果は、一時フォルダに1日ほど残ります。
- **スマホで資料を見るとき。** 1ページが画面の幅に縮むので、小さな字は読みにくくなります。ほとんどの資料は「拡大」ボタンで大きくできます。
- **画像での確認。** Node.js 22以上と Chrome か Edge があれば、AIが出来上がりを画像で確かめます。置き換えるのは自分が前に撮った画像だけで、ほかのファイルは上書きしません。

### 確かめた環境

**人やAIが実際に使って確かめたもの：** Windows 11、Node.js 24 と 26、Chrome と Edge。手元のフォルダから入れる操作は、Claude Code 2.1 と Codex CLI 0.180 で確かめました。Claude では、資料1つと管理画面1つを最初から最後まで作りました。Codex では、デザインをおまかせにして、資料1つ（3枚）を最初から最後まで作りました。

**自動の試験だけで確かめたもの：** GitHub の Windows、macOS、Ubuntu で[自動の試験](.github/workflows/test.yml)が通っています。命令は Node.js 18、22、24 で、選ぶ画面の操作と画像の撮影は Node.js 22 と Chrome で試しています。Ubuntu では全部の見本をパソコンの幅で開き、元の色はスマホの幅でも開いています。

2択は 1.3.0 で足しました。自動の試験は、Windows、macOS、Ubuntu のどれでも通っています（Node.js 22 と Chrome）。実際に使って確かめたのは Windows 11 だけです。Claude Code では、資料とLPを1本ずつ、2択から完成まで通しました。Codex CLI でも、ふだんの囲いのまま、資料（許可した時）とLP（断った時）を1本ずつ、2択から完成まで通しました。

**確かめていないもの：** macOS と Linux の、Codex の囲いの中での2択、Codex のデスクトップアプリ、Safari と Firefox、実物のスマホ、見本の一覧で選んだデザインから、Codex に最後まで作らせること。macOS と Linux では、2択も含めて、まだ誰も実際には使っていません。うまく動かなければ教えてください。

## 消し方

- Claude Code：`/plugin uninstall design-picker@design-picker`
- Codex：`codex plugin remove design-picker@design-picker`
- フォルダを写した場合：スキルの置き場所から `design-picker` フォルダを消す

記録も消すなら、ホームフォルダの `.design-picker` フォルダを消してください。Codex で使ったことがあれば、一時フォルダ（Windows は `%TEMP%`、macOS と Linux は `$TMPDIR` か `/tmp`）の、`design-picker-nitaku-` で始まるフォルダも消してください。スキルは残して記録だけ消すなら、AIに「前に出した見本の記録を消して」と頼んでください。

## 許諾

許諾は、2つの部分で別です。

- **選ぶ画面、2択の画面、スクリプト、文書**は [MIT](LICENSE) です。
- **見本**は、ほかの人が公開しているデザインを作り替えたもので、元の許諾（MIT、Apache-2.0、またはその両方）のままです。作者、元の場所、変えたことは [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) にあります。

元の作者や、許諾一覧に出てくる会社や製品とは関係ありません。見本の会社、人、数字は架空です。AIで生成した画像をもとにした絵を使う見本が、いくつかあります（その見本の `SOURCE.md` に書いてあります）。

作ったものを公開するときは、フォルダにある、`LICENSE` で始まるファイル全部と `SOURCE.md` を残してください。2択で作ったデザインも同じです。2択のデザインは見本を写さずに作りますが、ページ送りなどの土台（MIT）を使うことがあります。

見本の足し方と試験は [CONTRIBUTING.md](CONTRIBUTING.md)、変更の記録は [CHANGELOG.md](CHANGELOG.md) にあります。
