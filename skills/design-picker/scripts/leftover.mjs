#!/usr/bin/env node
// 見本の文、名前、数字が残っていないかを、元のデザインと照らして探す。
//   node leftover.mjs broadside ./my-deck
import fs from 'node:fs';
import path from 'node:path';
import { PICKER, say, fail, parse } from './lib.mjs';
const [ref, dir] = process.argv.slice(2), c = parse(ref); if (!c || !dir) fail('使い方：node leftover.mjs <id> <作った場所>');
const from = path.join(PICKER, 'designs', c.d.folder), old = fs.readFileSync(path.join(from, 'index.html'), 'utf8'), now = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
// 画面に出る文の切れ端。書式の指定と注釈は除き、タグ・引用符・改行で区切る
const bits = s => new Set(s.replace(/<style[\s\S]*?<\/style>/gi, '\n').replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, '\n').replace(/(^|[\s;{}])\/\/.*$/gm, '$1').split(/<[^>]*>|["'`{}<>\n]|\\n/).map(x => x.replace(/&[a-z]+;/g, ' ').trim()).filter(x => x.length > 1 && x.length < 400));
const a = bits(old), b = [...bits(now)], same = b.filter(x => a.has(x)), jp = /[\u3040-\u30ff\u3400-\u9fff]/;
const text = now.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
const names = [...new Set([...fs.readFileSync(path.join(from, 'SOURCE.md'), 'utf8').matchAll(/「([^」\n]{2,20})」/g)].map(m => m[1]))].filter(n => jp.test(n) && !/^(見出し|本文|表紙|元の色|拡大|全体|次へ|前へ|閉じる)/.test(n) && old.includes(n));
// 元の作者の許諾と出典。作ったものと一緒に残す
const lost = fs.readdirSync(from).filter(f => /^LICENSE/.test(f) || f === 'SOURCE.md').filter(f => !fs.existsSync(path.join(dir, f)) || /^LICENSE/.test(f) && fs.readFileSync(path.join(dir, f), 'utf8') !== fs.readFileSync(path.join(from, f), 'utf8'));
const out = {
  '消えたか変わった許諾の文（見本から写し直す）': lost,
  '見本の名前': names.filter(n => text.includes(n)),
  '見本と同じ文': same.filter(x => jp.test(x) && x.length >= 8),
  '見本と同じ短い言葉': same.filter(x => jp.test(x) && x.length < 8),
  '見本と同じ数字': same.filter(x => !jp.test(x) && /^[¥$+\-−]?\d[\d,.:\/–-]*\s?(%|％|h|min|pt|x)?$/i.test(x) && !/^\d$/.test(x)),
  '架空の断り書き': b.filter(x => /架空|見本の画面|サンプル/.test(x)),
};
say({ status: Object.values(out).some(x => x.length) ? 'found' : 'clean', note: '「次へ」のような操作の言葉や、題材でも正しい言葉は残してよい。ほかは直す', ...out });
