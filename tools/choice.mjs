// 2択で使う、見本の特徴の表を作る。色と余白は表紙の画像から、動きは HTML から測り、残りは choice.tsv（目で付けた点）を合わせる。
//   node tools/choice.mjs           全部の見本を測り直す（Node 22 以上と Chrome か Edge）。点のない見本は飛ばし、何を足すかを出す
//   node tools/choice.mjs --check   書かずに、表が今の見本とそろっているかだけを見る（古ければ終了番号 1。点のない見本は知らせるだけ）
// 作る物：skills/design-picker/ab/screen/ の features.js、features-ui.js（2択に出す資料と Web UI）、look.json（明るさの配置と配色）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ROOT, SKILL, DESIGNS, loadDesigns, text } from './lib.mjs';
import { chrome, MEASURE } from '../skills/design-picker/ab/scripts/chrome.mjs';

const die = m => { console.error(m); process.exit(1); }, designs = () => loadDesigns().map(d => ({ ...d, dir: path.join(DESIGNS, d.folder) }));
const SHOW = { html: 'features.js', ui: 'features-ui.js' }, SCREEN = path.join(SKILL, 'ab', 'screen'), TSV = path.join(ROOT, 'tools', 'choice.tsv'), bare = id => id.replace(/-ja$/, ''), clip = v => Math.round(Math.max(-1, Math.min(1, v)) * 100) / 100;
const LEAD = ['scene', 'object', 'texture', 'pattern', 'chart', 'type'], FACE = { m: '明朝', g: 'ゴシック', h: '手書き・丸文字', b: '筆', d: '飾り文字' }, SCORE = ['art', 'depth', 'weight', 'lively', 'dense'];

// 点の表を読む。書き間違いは、黙って使わずに止める
export function eyes() {
  const rows = text(TSV).split(/\r?\n/).filter(l => l.trim() && l[0] !== '#').map(l => l.trim().split('\t')), head = rows.shift(), out = {}, bad = [];
  for (const r of rows) { const e = Object.fromEntries(head.map((h, i) => [h, r[i]])), id = bare(r[0]); if (r.length !== head.length || !LEAD.includes(e.lead) || !FACE[e.face] || SCORE.some(k => !/^(-?[12]|0)$/.test(e[k]))) bad.push(`${r[0]}：項目の数か値が違う`); if (out[id]) bad.push(`${r[0]}：2行ある`); out[id] = e; }
  if (bad.length) die('tools/choice.tsv を直す：\n' + bad.join('\n')); return out;
}
const scored = () => new Set(Object.values(SHOW).flatMap(f => { try { const g = {}; new Function('globalThis', text(path.join(SCREEN, f)))(g); return g.FEATURES.map(f => f.id); } catch { return []; } }));
async function measure(ds) {
  const cards = ds.flatMap(d => d.themes.map(t => ({ d, t, f: path.join(d.dir, t.id ? `thumb-${t.id}.webp` : 'thumb.webp') }))), none = cards.filter(c => !fs.existsSync(c.f)); if (none.length) die('表紙の画像がない（先に shots.mjs）：' + none.map(c => c.f).join('、'));
  const b = await chrome();
  try { await Promise.all([0, 1, 2, 3].map(async k => { const p = await b.tab(800, 600); await p.go(pathToFileURL(cards[0].f).href); await p.ev(MEASURE); for (let i = k; i < cards.length; i += 4) cards[i].m = await p.ev(`measure(${JSON.stringify(pathToFileURL(cards[i].f).href)})`); })); } finally { await b.quit(); }
  return cards;
}
const motion = d => { const html = text(path.join(d.dir, 'index.html')); return /requestAnimationFrame/.test(html) ? 1 : /animation:[^;}"]*infinite/.test(html) ? 0 : -1; };
const ask = ids => `点の付いていない見本 ${ids.length}種：${ids.join('、')}\n  表紙（thumb.webp）を見て、tools/choice.tsv に1種1行を足し、もう一度動かす。点の付け方は、そのファイルの頭にある。それまでは2択に出ないだけで、ほかは動く`;

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const eye = eyes(), all = designs(), miss = all.filter(d => !eye[bare(d.id)]).map(d => d.id);
  if (process.argv.includes('--check')) {
    const has = scored(), look = fs.existsSync(path.join(SCREEN, 'look.json')) ? new Set(JSON.parse(text(path.join(SCREEN, 'look.json'))).map(l => l.ref)) : new Set(), ids = new Set(all.filter(d => SHOW[d.kind]).map(d => d.id)), refs = all.flatMap(d => d.themes.map(t => d.id + ':' + t.id));
    const old = [...[...ids].filter(x => !has.has(x) && !miss.includes(x)), ...[...has].filter(x => !ids.has(x)), ...refs.filter(r => !look.has(r)), ...[...look].filter(r => !refs.includes(r))];
    if (miss.length) console.log(ask(miss)); if (old.length) console.log('表が古い。node tools/choice.mjs で作り直す：' + [...new Set(old)].join('、')); if (!miss.length && !old.length) console.log(`そろっている：見本 ${all.length}種、2択に出る見本 ${has.size}種`); process.exit(old.length ? 1 : 0);
  } else {
    const cards = await measure(all), move = Object.fromEntries(all.map(d => [d.id, motion(d)])), rows = [];
    for (const { d, t, m } of cards) { const e = eye[bare(d.id)]; if (!e) continue; rows.push({ kind: d.kind, f: { id: d.id, theme: t.id, name: d.name + '／' + t.name, img: `designs/${d.folder}/${path.basename(t.id ? `thumb-${t.id}.webp` : 'thumb.webp')}`, lead: e.lead, face: e.face, x: { light: clip((m.L - .56) / .34), vivid: clip((m.chroma - .085) / .085), hues: clip((m.hues - 3.5) / 2.5), warm: clip(m.warm), art: e.art / 2, depth: e.depth / 2, weight: e.weight / 2, lively: e.lively / 2, dense: clip(e.dense / 2 * .75 + (.62 - m.blank) * .6), motion: move[d.id] } } }); }
    const show = kind => rows.filter(r => r.kind === kind).map(r => JSON.stringify(r.f)), keys = Object.keys(rows[0].f.x);
    for (const [kind, f] of Object.entries(SHOW)) fs.writeFileSync(path.join(SCREEN, f), '// tools/choice.mjs が作る。手で直さない\nglobalThis.FEATURES = [\n' + show(kind).join(',\n') + '\n];\n');
    fs.writeFileSync(path.join(SCREEN, 'look.json'), '[\n' + cards.map(({ d, t, m }) => JSON.stringify({ ref: d.id + ':' + t.id, name: d.name + '／' + t.name, palette: m.palette, grid: m.grid })).join(',\n') + '\n]\n');
    console.log(`測った見本 ${all.length}種（${cards.length}枚）。表 ${rows.length}行、2択に出る物 ${Object.keys(SHOW).map(k => show(k).length).join('、')}枚`); if (miss.length) console.log(ask(miss));
  }
}
