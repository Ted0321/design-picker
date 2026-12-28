# design-picker

[English](README.md)

**出来上がったデザインをブラウザで選ぶと、それを土台にAIが資料やWebページを作ります。**

![見本30種を並べた画像。資料、LP、ダッシュボード、アプリ画面](docs/images/samples.jpg)

Claude Code と Codex で使う[スキル](https://agentskills.io)です。完成したHTMLの見本が<!--n:total-->107<!--/n-->種入っています。資料・報告書が<!--n:html-->60<!--/n-->、Webページ・ダッシュボード・アプリ画面が<!--n:ui-->47<!--/n-->で、それぞれに色違いがあります。選ぶ間はAIを使いません。見て、押すだけです。AIは白紙からではなく、選んだHTMLから作り始めます。

**見本の文章、選ぶ画面、スキルの説明はすべて日本語です。** ほかの言語では試していません。

![デザインと色を選び、出来上がった資料をめくるところ](docs/images/demo.gif)

選ぶ画面は本物を動かして撮りました。AIが作っている時間は省いています。最後の資料は、このスキルを使って Claude が作ったものです（題材は架空の図書室）。[docs/example](docs/example/index.html) にあります。

## 入れ方

[Node.js](https://nodejs.org) 18以上と、ブラウザが要ります。npm で入れるものはありません。

**Claude Code**

```
/plugin marketplace add Ted0321/design-picker
/plugin install design-picker@design-picker
```

**Codex**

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

## 頼み方

| 頼み方の例 | 起きること |
|---|---|
| 「この内容で資料を作って」 | 選ぶ画面が開く。デザインと色を選ぶ |
| 「この数字で報告書を作って」 | 図やグラフの多い見本から並ぶ |
| 「デザインはおまかせで、LPを作って」 | AIが1つ引いて作る |
| 「候補を番号で見せて」 | 6つの候補が会話に出る。PCの前にいないとき向け |

出来上がりは、`index.html` の入ったフォルダです。そのまま開けて、直せて、どこにでも置けます。PowerPoint や Google スライドのファイルにはなりません。

一度出た見本は、同じ種類の残りがひと回りするまで出ません。

## 知っておいてほしいこと

- **Google Fonts を使います。** 選ぶ画面、見本、作ったページを開くと、ブラウザが Google に書体を取りに行きます（IPアドレスが Google に伝わります）。つながらないときは、手元の書体で出ます。
- **スクリプトがほかに送るものはありません。** 選ぶ画面は、このPCの中（`127.0.0.1`）だけで動く小さなサーバーが出します。番地には毎回変わる合言葉が入ります。選ぶ、やめる、閉じる、時間切れ（30分）のどれかで止まります。AIに話した内容は、いつもどおりAIの提供元に送られます。
- **スキルの外に残すファイルは1つです。** `~/.design-picker/seen.json` に、前に出した見本と色を記録します。選んだ結果は、一時フォルダに1日ほど残ります。
- **スマホで資料を見るとき。** 1ページが画面の幅に縮むので、小さな字は読みにくくなります。ほとんどの資料は「拡大」ボタンで大きくできます。
- **画像での確認。** Node.js 22以上と Chrome か Edge があれば、AIが出来上がりを画像で確かめます。置き換えるのは自分が前に撮った画像だけで、ほかのファイルは上書きしません。

### 確かめた環境

**人やAIが実際に使って確かめたもの：** Windows 11、Node.js 24 と 26、Chrome と Edge。手元のフォルダから入れる操作は、Claude Code 2.1 と Codex CLI 0.180 で確かめました。Claude では、資料1つと管理画面1つを最初から最後まで作りました。Codex では、デザインをおまかせにして、資料1つ（3枚）を最初から最後まで作りました。

**自動の試験だけで確かめたもの：** GitHub の Windows、macOS、Ubuntu で[自動の試験](.github/workflows/test.yml)が通っています。命令は Node.js 18、22、24 で、選ぶ画面の操作と画像の撮影は Node.js 22 と Chrome で試しています。Ubuntu では全部の見本をパソコンの幅で開き、元の色はスマホの幅でも開いています。

**確かめていないもの：** Safari と Firefox、実物のスマホ、選ぶ画面で選んだデザインから Codex に作らせること。macOS と Linux では、まだ誰も実際には使っていません。うまく動かなければ教えてください。

## 消し方

- Claude Code：`/plugin uninstall design-picker@design-picker`
- Codex：`codex plugin remove design-picker@design-picker`
- フォルダを写した場合：スキルの置き場所から `design-picker` フォルダを消す

記録も消すなら、ホームフォルダの `.design-picker` フォルダを消してください。スキルは残して記録だけ消すなら、AIに「前に出した見本の記録を消して」と頼んでください。

## 許諾

許諾は、2つの部分で別です。

- **選ぶ画面、スクリプト、文書**は [MIT](LICENSE) です。
- **見本**は、ほかの人が公開しているデザインを作り替えたもので、元の許諾（MIT、Apache-2.0、またはその両方）のままです。作者、元の場所、変えたことは [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) にあります。

元の作者や、許諾一覧に出てくる会社や製品とは関係ありません。見本の会社、人、数字は架空です。AIで生成した画像をもとにした絵を使う見本が、いくつかあります（その見本の `SOURCE.md` に書いてあります）。

見本から作ったものを公開するときは、フォルダにある、`LICENSE` で始まるファイル全部と `SOURCE.md` を残してください。

見本の足し方と試験は [CONTRIBUTING.md](CONTRIBUTING.md)、変更の記録は [CHANGELOG.md](CHANGELOG.md) にあります。
