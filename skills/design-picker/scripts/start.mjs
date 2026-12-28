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
// filter を外さない。外すと、Windows の Node 24 は日本語を含む場所への写しで落ちる
fs.cpSync(from, dest, { recursive: true, filter: f => path.dirname(f) !== from || !/^((thumb(-\w+)?|pages)\.webp|meta\.json)$/.test(path.basename(f)) });
const at = path.join(dest, 'index.html'); let html = fs.readFileSync(at, 'utf8');
if (c.theme.id) { const was = html; html = html.replace(/<html\b([^>]*)>/i, `<html$1 data-theme="${c.theme.id}">`); if (html === was) fail('配色を既定にできなかった。DESIGN.md の「配色」を読んで手で直す'); fs.writeFileSync(at, html); }
say({ status: 'ready', folder: slash(dest), index: slash(at), theme: c.theme.name, sections: (html.match(/<section\b/g) || []).length, read_first: slash(path.join(dest, 'DESIGN.md')), files: fs.readdirSync(dest) });
