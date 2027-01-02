# Contributing

[日本語は下にあります](#見本を足す)

## Add a design

1. Check the license of the original. MIT, Apache-2.0 or similar only.
2. Make a folder `skills/design-picker/picker/designs/<name>-ja/` with:
   - `index.html` that works on its own, and changes color with `?theme=a` and `?theme=b`. Decks are 1440×810, one `<section>` per page, turned with the arrow keys.
   - `meta.json`: copy one from another design and edit it. Use an existing `taste` if one fits.
   - `DESIGN.md` (how to reuse it), `SOURCE.md` (original, author, license, what you changed) and the full text of every license of the original, in files starting with `LICENSE`.
   - In `meta.json`, `source.revision` is the git commit you took the design from. If the design uses someone else's part (a script, a shader, a stylesheet), list it in `parts` with its own `LICENSE-<part>` file.
   - Copy copyright lines exactly. If the original has none, write "no copyright line" in the license file instead of making one up.
3. Run these. The build stops if a license, a copyright line or a source is missing. They need Node.js 22 or later and Chrome or Edge.

```
node tools/shots.mjs <name>-ja    # thumbnails, page overview, colors
node tools/build.mjs              # picker list, counts in the READMEs, notices
node tools/choice.mjs             # tables for the ten choices (add a line to tools/choice.tsv first)
node tests/all.mjs                # all tests, a few minutes
```

To remove a design, delete its folder and run `node tools/build.mjs`. If a test says the README pictures still show it, run `node tools/images.mjs`, `node tools/demo.mjs` (needs ffmpeg) or `node tools/choice-image.mjs`. Then run `node tools/choice.mjs`.

`tools/choice.tsv` holds a few scores for each cover, given by eye; the top of the file explains them. A design without a line still works in the picker, but does not appear in the ten choices.

Do not edit `picker/data.js` or `THIRD_PARTY_NOTICES.md` by hand. A new `taste` or `look` also goes into the list in `skills/design-picker/SKILL.md`; a test reminds you.

## 見本を足す

1. 元のデザインの許諾を確かめる。MIT、Apache-2.0 など、作り替えて配れるものだけ。
2. `skills/design-picker/picker/designs/<名前>-ja/` を作り、次を入れる。
   - `index.html`：これだけで動くもの。`?theme=a` と `?theme=b` で色が替わる。資料は 1440×810、1ページが `<section>` 1つ、矢印キーで送る。
   - `meta.json`：ほかの見本から写して直す。`taste`（雰囲気）は、合うものがあれば今ある名前を使う。
   - `DESIGN.md`（使い方）、`SOURCE.md`（元のデザイン、作者、許諾、変えた点）、元の許諾の全文（`LICENSE` で始まる名前。許諾が2つなら2つ）。
   - `meta.json` の `source.revision` は、取得した版（git の40桁）。ほかの人の部品（スクリプト、シェーダー、CSS）を使うなら、`parts` に書き、許諾を `LICENSE-<部品>` に入れる。
   - 著作権の行は、元のとおりに写す。元にないときは作らず、許諾のファイルに `no copyright line` と書く。
3. `tools/choice.tsv` に1行足す（表紙を見て付ける点。付け方はファイルの頭にある）。なくても見本の一覧には出るが、2択には出ない。
4. 上の命令を順に動かす。許諾の全文、著作権の行、出典が欠けていると止まる。Node.js 22以上と Chrome か Edge が要る。

外すときは、フォルダを消して `node tools/build.mjs`。README の画像に残っていると試験に言われたら、`node tools/images.mjs`、`node tools/demo.mjs`（ffmpeg が要る）、`node tools/choice-image.mjs` のうち、その画像を作る物を動かす。続けて `node tools/choice.mjs` も動かす。

`picker/data.js` と `THIRD_PARTY_NOTICES.md` は手で直さない。新しい `taste` や `look` は、`skills/design-picker/SKILL.md` の一覧にも書く（忘れると試験が知らせる）。
