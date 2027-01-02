#!/usr/bin/env node
// 新しい表紙が見本に似すぎていないかを測る（Node 22 以上と Chrome か Edge）。
//   node nearest.mjs a.png b.png …        色と構図が近い見本を、案ごとに返す
//   node nearest.mjs sheet <置く場所>       見本の表紙を全部並べた一覧画像を作る（主役が同じ物がないかを目で見る用）
// 構図は明るさの配置（16×9の升）の似かた、色は6色の配分の距離。数字は目安で、合否は並べて目で見て決める。
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { say, fail, slash, HERE, thumbOf, designs } from './lib.mjs';
import { chrome, MEASURE } from './chrome.mjs';
if (process.argv[2] === 'sheet') {
  const out = path.resolve(process.argv[3] || fail('使い方：node nearest.mjs sheet <置く場所>')), all = designs().map(d => ({ name: d.name, f: thumbOf(d, d.themes[0]) })).filter(d => fs.existsSync(d.f)), N = 30, made = []; fs.mkdirSync(out, { recursive: true }); const b = await chrome(), t = await b.tab(1600, 1158);
  for (let i = 0; i < all.length; i += N) { const page = path.join(out, `_all-${i}.html`), f = path.join(out, `all-${i / N + 1}.png`); fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>body{margin:0;display:grid;grid-template-columns:repeat(5,320px);font:600 12px/13px sans-serif}img{display:block;width:320px;height:180px;object-fit:cover}p{margin:0;height:13px;overflow:hidden;padding-left:4px}</style>` + all.slice(i, i + N).map(d => `<div><img src="${pathToFileURL(d.f).href}"><p>${d.name}</p></div>`).join('')); await t.go(pathToFileURL(page).href); await t.until(`[...document.images].every(i=>i.complete&&i.naturalWidth)`); await t.shot(f); fs.unlinkSync(page); made.push(slash(f)); }
  await b.quit(); say({ status: 'done', count: all.length, sheets: made }); process.exit(0);
}
const files = process.argv.slice(2).map(f => path.resolve(f)); if (!files.length || files.some(f => !fs.existsSync(f))) fail('使い方：node nearest.mjs <表紙の画像>…');
const LOOK = JSON.parse(fs.readFileSync(path.join(HERE, '../screen/look.json'), 'utf8')), b = await chrome(), t = await b.tab(400, 300); await t.go(pathToFileURL(files[0]).href); await t.ev(MEASURE);
const got = []; for (const f of files) got.push(await t.ev(`measure(${JSON.stringify(pathToFileURL(f).href)})`)); await b.quit();
const r2 = v => Math.round(v * 100) / 100, one = (p, q) => p.reduce((s, a) => s + a[3] * Math.min(...q.map(c => Math.hypot(a[0] - c[0], (a[1] - c[1]) * 1.6, (a[2] - c[2]) * 1.6) + .06 * Math.max(0, 1 - c[3] / .08))), 0), colour = (p, q) => (one(p, q) + one(q, p)) / 2;
const layout = (a, c) => { const m = a.reduce((s, v) => s + v, 0) / 144, n = c.reduce((s, v) => s + v, 0) / 144; let x = 0, y = 0, z = 0; a.forEach((v, i) => { x += (v - m) * (c[i] - n); y += (v - m) ** 2; z += (c[i] - n) ** 2; }); return x / Math.sqrt(y * z || 1); };
const ds = designs(), img = ref => { const [id, th] = ref.split(':'), d = ds.find(x => x.id === id); return d && slash(thumbOf(d, d.themes.find(x => x.id === th))); };
say({ status: 'done', guide: { layout: '1に近いほど配置が同じ。0.8以上は構図を変える、0.6以上は並べて見る', colour: '0に近いほど配色が同じ。0.04未満は配色を変える' }, covers: files.map((f, i) => { const g = got[i], rows = LOOK.map(l => ({ ref: l.ref.replace(/:$/, ''), name: l.name, layout: r2(layout(g.grid, l.grid)), colour: Math.round(colour(g.palette, l.palette) * 1000) / 1000 })), near = k => rows.toSorted((a, c) => k === 'layout' ? c.layout - a.layout : a.colour - c.colour).slice(0, 3).map(o => ({ ...o, image: img(o.ref.includes(':') ? o.ref : o.ref + ':') }));
  const L = near('layout'), C = near('colour'); return { image: slash(f), flag: L[0].layout >= .8 ? '構図が近すぎる' : C[0].colour < .04 ? '配色が近すぎる' : null, layout: L, colour: C }; }) });
