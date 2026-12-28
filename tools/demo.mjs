// README の動く画像（docs/images/demo.gif）を撮り直す。画面を直したときに動かす。
// Node 22 以上、Chrome か Edge、ffmpeg が要る。選ぶ画面は本物を動かして撮る。出来上がりは docs/example/ の資料。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT, SKILL, FONTS, chrome, loadDesigns, sleep } from './lib.mjs';

const PICK = 'coral-ja', THEME = 'a', W = 1280, H = 800, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dp-demo-')), frames = [], shown = new Set();
const env = { ...process.env, DESIGN_PICKER_HOME: path.join(tmp, 'home'), DESIGN_PICKER_BROWSER: JSON.stringify([process.execPath, '-e', '0']) };
const pick = (...a) => JSON.parse(spawnSync(process.execPath, [path.join(SKILL, 'scripts', 'pick.mjs'), ...a], { env, encoding: 'utf8' }).stdout);
const br = await chrome(), t = await br.tab('', { w: W, h: H });
const snap = async (sec, tab = t) => { const f = path.join(tmp, String(frames.length).padStart(3, '0') + '.png'); fs.writeFileSync(f, await tab.shot()); frames.push([f, sec * .75]); if (tab === t) for (const id of await t.ev(`[...document.querySelectorAll('img[src^="designs/"],iframe[src^="designs/"]')].map(x=>x.getAttribute('src').split('/')[1])`)) shown.add(id); };
const card = async (big, small, sec) => { const c = await br.tab('', { w: W, h: H }); await c.ev(`document.body.style.cssText='margin:0;height:100vh;display:grid;place-content:center;gap:18px;text-align:center;background:#1b1b1a;color:#f7f7f5;font:700 44px/1.5 "Hiragino Sans","Yu Gothic UI",sans-serif',document.body.innerHTML=${JSON.stringify(`<div>${big}</div><div style="font-size:26px;font-weight:400;color:#c9c9c4">${small}</div>`)}`); await snap(sec, c); await c.close(); };
// 押す場所に印を出してから押す
const press = async (sel, sec = .7) => {
  await t.ev(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(),m=document.createElement('div');m.id='demo-dot';m.style.cssText='position:fixed;z-index:99;width:46px;height:46px;border-radius:50%;background:rgba(230,60,40,.55);border:4px solid #fff;box-shadow:0 2px 12px rgba(0,0,0,.4);left:'+(r.left+r.width/2-27)+'px;top:'+(r.top+r.height/2-27)+'px';document.body.append(m)})()`);
  await snap(sec); await t.ev(`document.querySelector('#demo-dot').remove();document.querySelector(${JSON.stringify(sel)}).click()`);
};
const settle = async ms => { await sleep(ms); await t.ev(FONTS(4000)); };

await card('「夜だけ開く図書室の提案資料を作って」', '“Make a proposal deck for a night-only library”', 1.8);
const o = pick('open', '--kind', 'html', '--for', '夜の図書室の提案'), ds = loadDesigns(), one = ds.find(d => d.folder === PICK);
if (!one) throw Error('動画に使う見本がない：' + PICK);
await t.s('Page.navigate', { url: o.url }); await settle(1500); await snap(1.5); await press('[data-go=deal]');
// 2回目の並びに、出来上がりと同じ見本を入れておく（ふだんは毎回ちがう6つが並ぶ）
const hand = ['editorial-forest-ja', 'hs-info-02-ja', 'broadside-ja', PICK, 'retro-zine-ja', 'hs-ppt-15-ja'].map(f => ds.find(d => d.folder === f)).filter(Boolean).map((d, i) => `${d.id}:${d === one ? THEME : d.themes[i % 3].id}`);
await t.ev(`location.hash='#k=html&s=${hand.join()}'`); await settle(900); await snap(1.5);
await press(`.card:nth-child(${hand.indexOf(one.id + ':' + THEME) + 1}) .pick`); await settle(2600); await snap(1.1);
await press(`.hues .pick[data-v="b"]`, .6); await settle(1800); await snap(.9); await press(`.hues .pick[data-v="${THEME}"]`, .6); await settle(600);
await press('[data-go=t]'); await settle(2600); await snap(1); await press('[data-go=copy]'); await sleep(600); await snap(1.3);
if (pick('result', o.session, '--wait', '5').status !== 'picked') throw Error('選んだ結果が届かない');
await card('AIが中身を入れて作ります', 'The agent fills in the content (time cut)', 1.7);
await t.s('Page.navigate', { url: pathToFileURL(path.join(ROOT, 'docs', 'example', 'index.html')).href }); await settle(2200);
const n = await t.ev(`document.querySelectorAll('section').length`);
for (let i = 1; i <= n; i++) { await snap(i === n ? 2.2 : 1.2); for (const type of ['keyDown', 'keyUp']) await t.s('Input.dispatchKeyEvent', { type, key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(1700); }
await br.quit();

const list = path.join(tmp, 'list.txt'), gif = path.join(ROOT, 'docs', 'images', 'demo.gif');
fs.writeFileSync(list, frames.map(([f, s]) => `file '${f.replace(/\\/g, '/')}'\nduration ${s}`).join('\n') + `\nfile '${frames.at(-1)[0].replace(/\\/g, '/')}'\n`);
const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'scale=880:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=none', '-fps_mode', 'vfr', gif], { stdio: 'inherit' });
if (r.status) throw Error('ffmpeg で GIF にできない');
// 写っている見本を残す。外した見本が写ったままなら、試験が知らせる
fs.writeFileSync(path.join(ROOT, 'docs', 'images', 'demo.json'), JSON.stringify([...shown].map(f => ds.find(d => d.folder === f).id)) + '\n');
fs.rmSync(tmp, { recursive: true, force: true }); console.log(`${frames.length}枚、${frames.reduce((a, [, s]) => a + s, 0).toFixed(1)}秒、${(fs.statSync(gif).size / 2 ** 20).toFixed(1)}MB`);
