# Changelog

## 1.3.0 (2027-01-02)

- New way to choose: click the picture you like, ten times. The agent reads your taste, shows a proposal on the same screen, and builds a new design once you agree. Works for slide decks, web pages and app screens
- Three sliders on the proposal (darker–brighter, thinner–bolder, calmer–livelier) change the picture at once. What you leave them at is what gets built
- You can also answer in the chat ("OK", or what to change), even after closing the screen
- Picking from the finished designs is still there: say 「見本から」 before or during the ten choices
- The ten choices need Node.js 22 or later and Chrome or Edge. Without them, the finished designs open instead
- Works in the normal Codex sandbox: it asks once to open your browser, or gives you a link if you say no. If the agent stops waiting, the screen tells you to send 「続けて」
- 14 new designs, 146 in total: 7 slide decks and reports, 7 web pages and app screens. They appear in the ten choices too

日本語

- 新しい選び方「2択」。好きなほうの画像を10回押すと、AIが好みを読み、同じ画面に提案を出す。OK すると、新しいデザインで作る。資料、Webページ、アプリ画面に使える
- 提案の画面に3つのつまみ（明るさ、文字の太さ、にぎやかさ）。動かすと絵がすぐ変わり、その見た目で作る
- チャットに「OK」や直したい所を書いても進む。画面を閉じた後でもよい
- 完成した見本から選ぶ方法も残した。始める前でも途中でも「見本から」と言えば切り替わる
- 2択には Node.js 22以上と、Chrome か Edge が要る。なければ、見本から選ぶ画面が開く
- Codex のふだんの囲いの中で動く。ブラウザを開く許可を1回だけ求め、断ればリンクを出す。AIが待つのをやめた時は、画面が「続けて」と送るよう案内する
- 見本を14種追加し、全部で146種（資料7、Web UI 7）。2択にも出る

## 1.2.0 (2026-12-31)

- 13 new designs: 7 slide decks and reports, 6 web pages and app screens

日本語

- 見本を13種追加（資料7、Web UI 6）

## 1.1.0 (2026-12-29)

- 12 new designs: 7 slide decks and reports, 5 web pages and app screens
- 28 earlier slide decks now have a zoom button on phones, so the body text is large enough to read. Drag the page to move around, and turn pages while zoomed in
- Tests: the browser test no longer fails on a busy computer

日本語

- 見本を12種追加（資料7、Web UI 5）
- 前からある資料28種に、スマホ用の「拡大」ボタンを追加。本文を読める大きさにし、指で動かして読める。拡大したままページも送れる
- 点検の直し：PC が混んでいる時に、画面の試験が落ちないようにした

## 1.0.0 (2026-12-28)

First public version.

- Picker with slide decks, reports, web pages, dashboards and app screens, each in several color themes
- Installs as a Claude Code plugin, as a Codex plugin, or by copying one folder
- Scripts to open the picker, draw a design at random, list numbered options, copy a design, find leftover sample text and take screenshots
