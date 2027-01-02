// README に置く「2択の画像」（docs/images/choice.jpg）を、本物の画面を動かして撮る。画面を直したときに動かす。Node 22 以上と Chrome か Edge が要る。
//   node tools/choice-image.mjs
// 左は2択、右はつまみを動かした提案。提案の中身は tools/choice-sample/（架空の図書館）。写った見本は docs/images/choice.json に残り、試験が照らし合わせる。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT, SKILL, sleep } from './lib.mjs';
import { chrome } from '../skills/design-picker/ab/scripts/chrome.mjs';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dp-choice-')), out = path.join(ROOT, 'docs', 'images'), W = 1120, H = 800, env = { ...process.env, DESIGN_PICKER_HOME: tmp, DESIGN_PICKER_BROWSER: JSON.stringify([process.execPath, '-e', '0']) };
const ab = (...a) => new Promise((done, no) => { let o = ''; const p = spawn(process.execPath, [path.join(SKILL, 'ab', 'scripts', 'ab.mjs'), ...a], { env }); p.stdout.on('data', d => o += d); p.on('close', () => { const r = JSON.parse(o); r.status === 'error' ? no(Error(r.reason)) : done(r); }); });
const b = await chrome(), seen = [], o = await ab('open', '--kind', 'html', '--for', '図書館の提案', '--seed', '12');
try {
  const t = await b.tab(W, H), at = v => t.until(`document.body.dataset.at==='${v}'`), ids = () => t.ev(`[...document.querySelectorAll('.p img')].map(i=>i.getAttribute('src'))`); await t.s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] }); await t.go(o.url);
  for (let i = 0; i < 10; i++) { await at(i); await t.ev(`Promise.all([...document.querySelectorAll('.p img')].map(i=>i.decode()))`); if (i === 3) { await sleep(400); await t.shot(path.join(tmp, 'a.png')); seen.push(...await ids()); } await t.key(i % 3 === 1 ? 'ArrowRight' : 'ArrowLeft'); }
  await at('think'); const p = await ab('propose', o.session, path.join(ROOT, 'tools', 'choice-sample', 'plan.json')); if (p.knobs.show.length !== 3) throw Error('つまみが3つそろわない：' + JSON.stringify(p.knobs)); await at('propose'); await sleep(1500);
  await t.ev(`for(const [k,v] of [['light',-3],['lively',2]]){const e=document.querySelector('[data-k='+k+'] input');e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}`); await sleep(600); await t.shot(path.join(tmp, 'b.png')); seen.push(...await t.ev(`[...document.querySelectorAll('.why img')].map(i=>i.getAttribute('src'))`)); await t.close();
  const f = path.join(tmp, 'sheet.html'), G = 20; fs.writeFileSync(f, `<!doctype html><body style="margin:0;padding:${G}px;background:#e9e9e6;display:flex;gap:${G}px">${['a', 'b'].map(n => `<img width="${W * .75}" style="border-radius:10px" src="${n}.png">`).join('')}`);
  const s = await b.tab(W * 1.5 + G * 3, H * .75 + G * 2); await s.go(pathToFileURL(f).href); await s.ev('Promise.all([...document.images].map(i=>i.decode()))'); const r = await s.s('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); fs.writeFileSync(path.join(out, 'choice.jpg'), Buffer.from(r.data, 'base64'));
  const refs = JSON.parse(fs.readFileSync(path.join(tmp, 'nitaku', o.session + '.json'), 'utf8')).refs, list = [...new Set(seen.map(s => refs[+s.split('/')[1]].split(':')[0]))]; fs.writeFileSync(path.join(out, 'choice.json'), JSON.stringify(list) + '\n'); console.log('撮りました。写った見本：' + list.join('、'));
} finally { await ab('cancel', o.session).catch(() => {}); await b.quit(); await sleep(500); await fs.promises.rm(tmp, { recursive: true, force: true, maxRetries: 8, retryDelay: 300 }); }
