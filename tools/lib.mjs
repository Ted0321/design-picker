// tools/ と tests/ で共通に使うもの。外の部品は使わない。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../skills/design-picker/scripts/lib.mjs';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SKILL = path.join(ROOT, 'skills', 'design-picker');
export const DESIGNS = path.join(SKILL, 'picker', 'designs');
export const sleep = ms => new Promise(r => setTimeout(r, ms));
// f() が真になるまで待ち、最後の値を返す。混み合うと何秒かかるかは決まらないので、待ち時間は決め打ちにしない
export const until = async (f, ms = 20000, every = 100) => { const end = Date.now() + ms; let v; while (!(v = await f()) && Date.now() < end) await sleep(every); return v; };

// 改行を LF にそろえて読む（Windows で CRLF に変わっていても、同じ中身として比べる）
export const text = f => fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

export function loadDesigns(file = path.join(SKILL, 'picker', 'data.js')) {
  const window = {};
  new Function('window', fs.readFileSync(file, 'utf8'))(window);
  return window.DESIGNS;
}

// 確認の結果を1行ずつ出し、数える
export function checker() {
  let failed = 0;
  const ok = (good, what, more) => {
    if (!good) failed++;
    console.log((good ? '○ ' : '× ') + what + (good || more === undefined ? '' : '\n    ' + JSON.stringify(more).slice(0, 3000)));
  };
  return { ok, failed: () => failed, finish: () => console.log(failed ? `\n${failed}件の問題` : '\nすべて通りました') };
}

// 裏で動かす Chrome。tab() で1枚開き、ev() で中の JavaScript を動かす
export async function chrome() {
  const bin = findChrome();
  if (!bin) throw Error('Chrome も Edge も見つかりません。環境変数 CHROME に場所を入れてください');
  if (typeof WebSocket === 'undefined') throw Error('Node.js 22 以上が要ります');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dp-chrome-'));
  const child = spawn(bin, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--hide-scrollbars', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
  let port;
  for (let i = 0; i < 300 && !port; i++) {
    await sleep(100);
    try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {}
  }
  if (!port) { child.kill(); throw Error('ブラウザを裏で動かせません：' + bin); }

  async function tab(url, { w = 1440, h = 900, wait = 900, on } = {}) {
    const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
    return attach(t, async s => {
      await s('Page.enable');
      if (on) for (const d of ['Runtime', 'Network']) await s(d + '.enable');
      await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
      await s('Emulation.setFocusEmulationEnabled', { enabled: true });
      if (url) {
        await s('Page.navigate', { url });
        await until(async () => (await s('Runtime.evaluate', { expression: `location.href!=='about:blank'&&document.readyState==='complete'`, returnByValue: true })).result?.value, 30000);
        await sleep(wait);
      }
    }, on);
  }
  async function attach(t, ready, on) {
    const ws = new WebSocket(t.webSocketDebuggerUrl), waiting = {};
    let id = 0;
    await new Promise(r => (ws.onopen = r));
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) waiting[m.id]?.(m.result || {}); else on?.(m); };
    const s = (method, params = {}) => new Promise(r => {
      const n = ++id, late = setTimeout(() => r({}), 40000);
      waiting[n] = v => { clearTimeout(late); r(v); };
      ws.send(JSON.stringify({ id: n, method, params }));
    });
    await ready?.(s);
    return {
      s,
      ev: async x => (await s('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.value,
      shot: async (format = 'png', quality) => Buffer.from((await s('Page.captureScreenshot', { format, quality })).data, 'base64'),
      close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${t.id}`); },
    };
  }
  return {
    port, tab,
    // ほかの処理が開いたタブに、番地の一部でつなぐ
    find: async part => attach((await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.url.includes(part))),
    // pick.mjs に渡すと、既定のブラウザの代わりにこの Chrome で開く
    opener: JSON.stringify([process.execPath, '-e', `fetch('http://127.0.0.1:${port}/json/new?'+encodeURIComponent(process.argv[1]),{method:'PUT'})`]),
    quit: () => new Promise(done => {
      child.once('exit', async () => { await sleep(300); try { await fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 300 }); } catch {} done(); });
      child.kill();
    }),
  };
}

// 書体が届くまで待つ式（最長 ms ミリ秒）
export const FONTS = (ms = 9000) => `(async()=>{const end=Date.now()+${ms},z=()=>new Promise(r=>setTimeout(r,120));while(Date.now()<end&&[...document.querySelectorAll('link[rel=stylesheet]')].some(l=>l.media==='print'))await z();await z();while(Date.now()<end&&document.fonts.status!=='loaded')await z();return [...document.fonts].some(f=>f.status==='loaded')})()`;
