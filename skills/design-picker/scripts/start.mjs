#!/usr/bin/env node
// 選んだデザインを作業先へ写し、選んだ配色を既定にする。原本は変えない。
//   node start.mjs broadside:a ./my-deck
import fs from 'node:fs';
import path from 'node:path';
import { PICKER, slash, say, fail, parse } from './lib.mjs';
const [ref, to] = process.argv.slice(2), c = parse(ref); if (!c) fail(`そのデザインはない：${ref}`); if (!to) fail('作る場所を指定する');
const from = path.join(PICKER, 'designs', c.d.folder), dest = path.resolve(to), rel = path.relative(path.resolve(PICKER, '..'), dest);
if (!rel || !rel.startsWith('..') && !path.isAbsolute(rel)) fail('スキルのフォルダの中には作らない。使う人の作業フォルダを指定する');
if (fs.existsSync(dest) && fs.readdirSync(dest).length) fail(`空でないフォルダには写さない：${slash(dest)}`);
// 見本用の画像と meta.json は、いちばん上の階層のものだけを除く。filter に届く場所の書き方は Node の版で違う（Windows の Node 18 は頭に \\?\ が付く）ので、場所は比べず、名前で選んでから写す
// filter を外さない。外すと、Windows の Node 24 は日本語を含む場所への写しで落ちる
fs.mkdirSync(dest, { recursive: true });
for (const f of fs.readdirSync(from)) if (!/^((thumb(-\w+)?|pages)\.webp|meta\.json)$/.test(f)) fs.cpSync(path.join(from, f), path.join(dest, f), { recursive: true, filter: () => true });
const at = path.join(dest, 'index.html'); let html = fs.readFileSync(at, 'utf8');
if (c.theme.id) { const was = html; html = html.replace(/<html\b([^>]*)>/i, `<html$1 data-theme="${c.theme.id}">`); if (html === was) fail('配色を既定にできなかった。DESIGN.md の「配色」を読んで手で直す'); fs.writeFileSync(at, html); }
say({ status: 'ready', folder: slash(dest), index: slash(at), theme: c.theme.name, sections: (html.match(/<section\b/g) || []).length, read_first: slash(path.join(dest, 'DESIGN.md')), files: fs.readdirSync(dest) });
