// 見本の画像（thumb*.webp、pages.webp）を撮り、配色ごとの代表の色（tone）を meta.json に書く。
// 新しい見本を足したときと、見た目を直したときに動かす。Node 22 以上と Chrome か Edge が要る。
//   node tools/shots.mjs my-design-ja
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGNS, FONTS, chrome, sleep, text } from './lib.mjs';

const folder = process.argv[2], dir = path.join(DESIGNS, folder || '-'), at = path.join(dir, 'meta.json');
if (!folder || !fs.existsSync(at)) { console.error('使い方：node tools/shots.mjs <designs の中のフォルダ名>（先に meta.json を書く）'); process.exit(1); }
const m = JSON.parse(text(at)), br = await chrome(), deck = m.kind === 'html', src = pathToFileURL(path.join(dir, 'index.html')).href, W = 1440, H = 810;
const url = buf => `data:image/png;base64,${buf.toString('base64')}`;
async function open(theme) { const t = await br.tab(src + (theme && '?theme=' + theme), { w: W, h: H }); if (!await t.ev(FONTS())) console.warn('書体が届かないまま撮りました'); await sleep(1800); return t; }

// 縮めて WebP で保存し、いちばん広い色を返す（色を32段ずつに分け、いちばん多い組の平均）
async function save(name, buf, w, h) {
  const t = await br.tab('', { w: 800, h: 600 });
  const r = await t.ev(`(async()=>{const i=new Image();i.src=${JSON.stringify(url(buf))};await i.decode();const c=document.createElement('canvas');c.width=${w};c.height=${h};const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(i,0,0,${w},${h});const d=x.getImageData(0,0,${w},${h}).data,b={};for(let p=0;p<d.length;p+=16){const k=(d[p]>>5)+','+(d[p+1]>>5)+','+(d[p+2]>>5),e=b[k]??=[0,0,0,0];e[0]++;for(let j=0;j<3;j++)e[j+1]+=d[p+j]}const [n,...s]=Object.values(b).sort((a,b)=>b[0]-a[0])[0];return [c.toDataURL('image/webp',.9).split(',')[1],'#'+s.map(v=>Math.round(v/n).toString(16).padStart(2,'0')).join('')]})()`);
  await t.close(); fs.writeFileSync(path.join(dir, name), Buffer.from(r[0], 'base64')); return r[1];
}

for (const th of m.themes) { const t = await open(th.id); th.tone = await save(th.id ? `thumb-${th.id}.webp` : 'thumb.webp', await t.shot(), 1200, 675); await t.close(); }

// 中身の一覧：資料は全ページ、Web UI は上から下まで
const t = await open(''), n = deck ? await t.ev(`document.querySelectorAll('section').length`) : Math.min(6, Math.ceil(await t.ev('document.documentElement.scrollHeight') / H)), shots = [await t.shot()];
for (let i = 1; i < n; i++) {
  if (deck) for (const type of ['keyDown', 'keyUp']) await t.s('Input.dispatchKeyEvent', { type, key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); else await t.ev(`scrollTo({top:${i * H},behavior:'instant'})`);
  await sleep(1700); shots.push(await t.shot());
}
await t.close();
const cols = n > 4 ? 3 : n > 1 ? 2 : 1, cw = 800, ch = 450, g = 10, w = cols * (cw + g) + g, h = Math.ceil(n / cols) * (ch + g) + g, sheet = await br.tab('', { w, h });
await sheet.ev(`(async()=>{document.body.style.cssText='margin:0;padding:${g}px;background:#ddd;display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:${g}px';for(const s of ${JSON.stringify(shots.map(url))}){const i=new Image(${cw},${ch});i.src=s;await i.decode();document.body.append(i)}})()`);
await save('pages.webp', await sheet.shot(), w, h); await sheet.close();
fs.writeFileSync(at, JSON.stringify(m, null, 2) + '\n');
await br.quit(); console.log(`${folder}: 配色 ${m.themes.length}、中身 ${n}枚を撮りました。次は node tools/build.mjs`);
