// README の冒頭に置く「見本の並ぶ画像」を、いまある見本から作る。Node 22 以上と Chrome か Edge が要る。
//   node tools/images.mjs
// NEW に書いた見本を先に入れ、残りは雰囲気ごとに順番に拾う。色が続かないように並べる。使った見本は docs/images/samples.json に残り、試験が照らし合わせる。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, DESIGNS, chrome, loadDesigns } from './lib.mjs';
const COLS = 6, ROWS = 5, W = 320, G = 8, H = Math.round(W * 9 / 16), out = path.join(ROOT, 'docs', 'images');
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));

const groups = {}; for (const d of loadDesigns()) (groups[d.kind + (d.look || d.taste)] ??= []).push(d);
// 新しい版で足した見本のうち、画像に必ず入れるもの（フォルダ名）。版を上げるときに書き替える
const NEW = ['jx-paper-collage-ja', 'pa-noir-film-ja', 'omp-starlight-fireworks-ja', 'hs-ppt-07-ja', 'li-magazine-ja', 'cd-paper-world-ja', 'dio-florae-ja', 'gsk-wonderous-ja', 'hs-app-05-ja', 'hm-dose-ja'];
for (const f of NEW) if (!Object.values(groups).some(g => g.some(d => d.folder === f))) throw Error('NEW に書いた見本がない：' + f);
for (const g of Object.values(groups)) g.sort((a, b) => NEW.includes(b.folder) - NEW.includes(a.folder));
const queue = []; for (let i = 0; Object.values(groups).some(g => g[i]); i++) for (const g of Object.values(groups)) if (g[i]) queue.push(g[i]);
const cells = []; // 左と上の隣から、いちばん色の離れた見本と配色を選ぶ
while (cells.length < COLS * ROWS && queue.length) {
  const near = [cells.length % COLS && cells[cells.length - 1], cells[cells.length - COLS]].filter(Boolean); let best;
  for (const d of queue.slice(0, 9)) for (const t of d.themes) { const s = near.length ? Math.min(...near.map(c => far(c.t.tone, t.tone))) : far(t.tone, '#ffffff') ; if (!best || s > best.s) best = { d, t, s }; }
  cells.push(best); queue.splice(queue.indexOf(best.d), 1);
}
const br = await chrome(), rows = Math.ceil(cells.length / COLS), t = await br.tab(pathToFileURL(path.join(DESIGNS, cells[0].d.folder, cells[0].t.thumb)).href, { w: COLS * (W + G) + G, h: rows * (H + G) + G });
const html = `<body style="margin:0;padding:${G}px;background:#e9e9e6;display:grid;grid-template-columns:repeat(${COLS},${W}px);gap:${G}px">` + cells.map(c => `<img width="${W}" height="${H}" src="${pathToFileURL(path.join(DESIGNS, c.d.folder, c.t.thumb)).href}">`).join('');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dp-sheet-')), tmp = path.join(dir, 'sheet.html'); fs.writeFileSync(tmp, '<!doctype html>' + html);
await t.s('Page.navigate', { url: pathToFileURL(tmp).href }); await new Promise(r => setTimeout(r, 800)); await t.ev('Promise.all([...document.images].map(i=>i.decode()))');
fs.writeFileSync(path.join(out, 'samples.jpg'), await t.shot('jpeg', 88)); await fs.promises.rm(dir, { recursive: true, force: true });
fs.writeFileSync(path.join(out, 'samples.json'), JSON.stringify(cells.map(c => c.d.id)) + '\n');
await t.close(); await br.quit(); console.log(`${cells.length}種を並べました`);
