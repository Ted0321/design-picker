#!/usr/bin/env node
// 作ったものを画像で確かめる。Chrome か Edge を裏で動かす（Node 22 以上。外の部品は使わない）。
//   node shot.mjs ./my-deck/index.html ./shots --deck     資料：全ページ
//   node shot.mjs ./my-site/index.html ./shots            Webサイト、アプリ：上から下まで
//   --only desktop|mobile|nofont で1種類だけ撮る。--at 3 で、その番号の1枚だけを撮り直す
// 出るもの：desktop（1440×810）、mobile（390×844）、nofont（書体が届かない場合）の一覧画像と、1枚ずつの画像、気づいた点。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { BOXED, slash, say, fail, findChrome } from './lib.mjs';
const args = process.argv.slice(2), opt = n => { const i = args.indexOf('--' + n); return i < 0 ? undefined : args[i + 1]; }, deck = args.includes('--deck'), sleep = t => new Promise(r => setTimeout(r, t));
const [page, ask] = args, by = { reason: '自分のブラウザ操作の道具で、1440×810 と 390px の画像を撮って確かめる' };
if (!page || !ask || !fs.existsSync(page)) fail('使い方：node shot.mjs <index.html> <画像を置く場所> [--deck]');
if (typeof WebSocket === 'undefined') fail('Node 22 以上が要る', { instead: by.reason });
const chrome = findChrome();
if (!chrome) fail('Chrome も Edge も見つからない', { instead: by.reason });

// 上書きするのは、この道具が撮って、そのあと誰も手を入れていない画像だけ。PNG の終わりの手前に、画像の指紋を書いた印を入れて見分ける
const MARK = 'design-picker-shot\0', sum = b => crypto.createHash('sha256').update(b).digest('hex');
const crc = b => { let c = -1; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return (c ^ -1) >>> 0; };
const mark = png => { const body = Buffer.from('tEXt' + MARK + sum(png), 'latin1'), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(body.length - 4); c.writeUInt32BE(crc(body)); return Buffer.concat([png.subarray(0, -12), n, body, c, png.subarray(-12)]); };
const SIZE = 12 + MARK.length + 64;
const mine = f => { try { if (!fs.lstatSync(f).isFile()) return false; const b = fs.readFileSync(f), at = b.length - 12 - SIZE; return at > 0 && b.toString('latin1', at + 4, at + 8 + MARK.length) === 'tEXt' + MARK && b.toString('latin1', at + 8 + MARK.length, at + SIZE - 4) === sum(Buffer.concat([b.subarray(0, at), b.subarray(-12)])); } catch { return false; } };
const save = (f, png) => { const old = fs.existsSync(f); if (old && !mine(f)) throw Error('ほかのファイルがあるので書かない：' + slash(f)); fs.writeFileSync(f, mark(png), { flag: old ? 'w' : 'wx' }); };
// 撮る画像と同じ名前の、ほかのファイルがある場所は使わず、その中の design-picker-shots（だめなら -2、-3…）に入れる。撮り直しも同じ場所になる
const clear = d => { try { return fs.readdirSync(d).every(f => !/^(desktop|mobile|nofont)(-\d+)?\.png$/i.test(f) || mine(path.join(d, f))); } catch (e) { return e.code === 'ENOENT'; } };
let out = ask; for (let i = 1; !clear(out); i++) { if (i > 99) fail('画像を置く場所が決まらない。空のフォルダを指定する'); out = path.join(ask, 'design-picker-shots' + (i > 1 ? '-' + i : '')); }
fs.mkdirSync(out, { recursive: true });

const AUDIT = String.raw`(()=>{ // 画面内に見えている文字の、はみ出し・切れ・1文字行・重なりを拾う
const W=innerWidth,H=innerHeight,deck=getComputedStyle(document.body).overflow==='hidden',out=[];const boxes=[];
const root=(typeof deckRoot!=='undefined'&&deckRoot)||document;
const all=[];(function walk(n){for(const c of n.childNodes){if(c.nodeType===3){if(c.data.trim())all.push(c)}else if(c.nodeType===1&&!/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(c.tagName)){walk(c)}}})(document.body);
for(const t of all){const e=t.parentElement,cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none')continue;
 let op=1,skip=false;for(let p=e;p;p=p.parentElement){const s=getComputedStyle(p);op*=+s.opacity;if(s.clipPath==='inset(50%)'||(p.dataset&&p.dataset.auditSkip!==undefined)||p.getAttribute('aria-hidden')==='true')skip=true}if(op<.1||skip)continue;
 const r=document.createRange();r.selectNodeContents(t);const rs=[...r.getClientRects()].filter(x=>x.width>1&&x.height>1);if(!rs.length)continue;
 const b=r.getBoundingClientRect();if(b.right<=0||b.left>=W||(deck&&(b.bottom<=0||b.top>=H)))continue;
 const s=t.data.trim().slice(0,22);
 if(b.left<-1||b.right>W+1)out.push('横はみ出し:'+s+' '+Math.round(b.left)+'..'+Math.round(b.right));
 if(deck&&(b.top<-1||b.bottom>H+1))out.push('縦はみ出し:'+s+' '+Math.round(b.top)+'..'+Math.round(b.bottom));
 for(let p=e;p&&p!==document.body;p=p.parentElement){const o=getComputedStyle(p);if(/hidden|clip/.test(o.overflowX+o.overflowY)){const q=p.getBoundingClientRect();if(q.width>2&&q.height>2&&(b.right>q.right+2||b.bottom>q.bottom+3||b.left<q.left-2||b.top<q.top-3)){out.push('切れ:'+s+' in '+(p.className||p.tagName));break}}}
 // 1文字だけの行
 const txt=t.data;if(/[\u3040-\u9fff]/.test(txt)&&txt.trim().length>4&&!/vertical/.test(cs.writingMode)){let lines=[];for(let i=0;i<txt.length;i++){if(!txt[i].trim())continue;r.setStart(t,i);r.setEnd(t,i+1);const c=r.getBoundingClientRect();const L=lines[lines.length-1];if(!L||Math.abs(L.y-c.top)>c.height*.6)lines.push({y:c.top,s:txt[i]});else L.s+=txt[i]}
  const last=lines[lines.length-1];const next=t.nextSibling;if(lines.length>1&&last.s.replace(/[、。）」]/g,'').length<=2&&!(next&&next.nodeType===1&&next.tagName!=='BR'))out.push('短い行:'+lines.map(l=>l.s).join('/').slice(-26));}
 const st=e.closest('section')||e,sc=st.offsetWidth?st.getBoundingClientRect().width/st.offsetWidth:1,fs=parseFloat(cs.fontSize)*sc;for(const q of rs)boxes.push({s,e,l:q.left,r:q.right,t:q.top+(q.height-fs)/2,b:q.bottom-(q.height-fs)/2});
 if(fs<10&&!deck)out.push('小さい字'+fs+':'+s);
}
const seen=new Set;for(let i=0;i<boxes.length;i++)for(let k=i+1;k<boxes.length;k++){const a=boxes[i],b=boxes[k];if(a.e===b.e||a.e.contains(b.e)&&getComputedStyle(b.e).display==='inline'||b.e.contains(a.e)&&getComputedStyle(a.e).display==='inline')continue;
 const ox=Math.min(a.r,b.r)-Math.max(a.l,b.l),oy=Math.min(a.b,b.b)-Math.max(a.t,b.t);if(ox>3&&oy>3){const m='重なり:'+a.s+' × '+b.s;if(!seen.has(m)){seen.add(m);out.push(m)}}}
return out.slice(0,25)})()`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'design-shot-')), ch = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--hide-scrollbars', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(BOXED ? ['--no-sandbox'] : []), 'about:blank'] /* Codex の囲いの中では、Chrome が自分の囲いを重ねて作れない */, { stdio: 'ignore' });
let leaving = false; const lost = why => { if (!leaving) { say({ status: 'error', reason: `裏のブラウザが途中で止まった（${why}）`, instead: by.reason }); process.exit(2); } }; ch.once('error', e => lost(e.message)); ch.once('exit', code => lost('終了コード ' + code));
const quit = code => { leaving = true; ch.once('exit', async () => { try { await fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} process.exit(code); }); ch.kill(); setTimeout(() => process.exit(code), 4000); };
let port; for (let i = 0; i < 150 && !port; i++) { await sleep(100); try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
if (!port) { say({ status: 'error', reason: 'ブラウザを裏で動かせない', instead: by.reason }); quit(2); await sleep(5000); }

async function tab(w, h, block) {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl), wait = {}, url = {}, notes = new Set(); let id = 0;
  await new Promise(r => ws.onopen = r);
  const s = (method, params = {}) => new Promise(r => { wait[++id] = r; setTimeout(() => r({}), 15000); ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = e => { const m = JSON.parse(e.data), p = m.params; if (m.id) return wait[m.id]?.(m.result || {});
    if (m.method === 'Network.requestWillBeSent') url[p.requestId] = p.request.url;
    if (m.method === 'Network.loadingFailed' && !p.canceled && !(block && /fonts\.g/.test(url[p.requestId]))) notes.add('読み込めない：' + (url[p.requestId] || '').slice(0, 140));
    if (m.method === 'Runtime.exceptionThrown') notes.add('エラー：' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text).slice(0, 200)); };
  for (const d of ['Page', 'Runtime', 'Network']) await s(d + '.enable');
  if (block) await s('Network.setBlockedURLs', { urls: ['*fonts.googleapis.com*', '*fonts.gstatic.com*'] });
  await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 }); await s('Emulation.setFocusEmulationEnabled', { enabled: true });
  const ev = async x => (await s('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.value;
  return { s, ev, notes, close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${t.id}`); } };
}
async function shoot(name, w, h, block) {
  const t = await tab(w, h, block), { s, ev } = t, at = opt('at') && +opt('at'), files = [], seen = {}; let ok = block;
  for (let go = 0; go < 3; go++) {
    await s('Page.navigate', { url: pathToFileURL(path.resolve(page)).href }); for (const end = Date.now() + 15000; Date.now() < end && !await ev(`location.protocol!=='about:'&&document.readyState==='complete'`);) await sleep(100); await sleep(1500); if (block) break;
    await ev(`(async()=>{const e=Date.now()+9000,z=()=>new Promise(r=>setTimeout(r,150));while(Date.now()<e&&[...document.querySelectorAll('link[rel=stylesheet]')].some(l=>l.media==='print'))await z();await z();while(Date.now()<e&&document.fonts.status!=='loaded')await z()})()`);
    if (ok = await ev(`[...document.fonts].some(f=>f.status==='loaded')`)) break; // 書体が届かなければ開き直す
  }
  if (!ok) t.notes.add('書体が届かないまま撮った（通信を確かめる）');
  await sleep(900);
  const flips = deck && await ev(`getComputedStyle(document.body).overflowY==='hidden'||document.documentElement.scrollHeight<=innerHeight+4`), n = deck ? Math.max(1, await ev(`document.querySelectorAll('section').length`)) : Math.min(24, Math.ceil(await ev('document.documentElement.scrollHeight') / h));
  for (let i = 1; i <= n; i++) {
    if (i > 1) { if (flips) for (const type of ['keyDown', 'keyUp']) await s('Input.dispatchKeyEvent', { type, key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); else await ev(deck ? `document.querySelectorAll('section')[${i - 1}].scrollIntoView({behavior:'instant',block:'start'})` : `scrollTo({top:${(i - 1) * h},behavior:'instant'})`); }
    if (at && i !== at) { await sleep(flips ? 500 : 20); continue; }
    await sleep(1700); const f = path.join(out, `${name}-${i}.png`), r = await s('Page.captureScreenshot', { format: 'png' }); if (r.data) { save(f, Buffer.from(r.data, 'base64')); files.push(f); } else t.notes.add(`${i}枚目を撮れなかった（--at ${i} で撮り直す）`);
    const a = await ev(AUDIT); if (Array.isArray(a) && a.length) seen[i] = a;
  }
  const over = await ev('document.documentElement.scrollWidth-innerWidth'); if (over > 1) t.notes.add(`横に${over}pxはみ出す`);
  await t.close(); let sheet;
  if (!at && files.length) { // 1枚で見渡せる一覧
    const cols = w < 600 ? Math.min(6, files.length) : files.length > 1 ? 2 : 1, cw = w < 600 ? 300 : 800, rows = Math.ceil(files.length / cols), H = rows * (Math.round(cw * h / w) + 12) + 12, W = cols * (cw + 12) + 12, u = await tab(W, H); sheet = path.join(out, name + '.png');
    const tmp = path.join(dir, `sheet-${name}.html`); fs.writeFileSync(tmp, `<body style="margin:12px;background:#888;display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:12px">${files.map(f => `<img src="${pathToFileURL(path.resolve(f)).href}" width="${cw}">`).join('')}`);
    await u.s('Page.navigate', { url: pathToFileURL(path.resolve(tmp)).href }); await sleep(700); await u.ev(`Promise.all([...document.images].map(i=>i.decode()))`); const r = await u.s('Page.captureScreenshot', { format: 'png' }); if (r.data) save(sheet, Buffer.from(r.data, 'base64')); await u.close();
  }
  return { name, pages: files.length, sheet: sheet && slash(sheet), files: files.map(slash), problems: [...t.notes], look_at: seen };
}
const only = opt('only'), jobs = [['desktop', 1440, 810], ['mobile', 390, 844], ['nofont', 1440, 810, true]].filter(j => !only || j[0] === only);
try { say({ status: 'done', folder: slash(out), ...(out === ask ? {} : { moved: '指定の場所に、同じ名前のほかのファイルがあったので、上書きせずに folder へ入れた' }), note: 'look_at は機械が拾った候補。わざと重ねた飾りも入るので、画像を見て決める', shots: await Promise.all(jobs.map(j => shoot(...j))) }); quit(0); } catch (e) { say({ status: 'error', reason: String(e), instead: by.reason }); quit(2); }
