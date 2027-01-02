// Chrome を裏で動かす小さな道具（Node 22 以上）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { BOXED, findChrome, sleep } from './lib.mjs';
const LIMIT = Number(process.env.AB_CHROME_MS) || 45000; // 返事を待つ長さ。消えた相手を待ち続けない
export async function chrome({ gpu = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ab-chrome-'));
  const exe = findChrome(); if (!exe) throw Error('Chrome か Edge が見つからない');
  // Codex の囲いの中では、Chrome が自分の囲いを作れずに倒れる。外側の囲いが守っているので、中の囲いだけを外す。開くのは自分で作ったファイルだけ
  const ch = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--hide-scrollbars', '--allow-file-access-from-files', '--force-color-profile=srgb', ...(BOXED ? ['--no-sandbox'] : []), ...(gpu ? ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--disable-gpu', '--disable-3d-apis', '--disable-software-rasterizer']), 'about:blank'], { stdio: 'ignore' });
  let gone = ''; const pending = new Set(), lost = why => { gone ||= why; for (const no of [...pending]) no(Error(gone)); }; ch.once('error', e => lost('Chrome を動かせない：' + e.message)); ch.once('exit', code => lost(`Chrome が止まった（終了コード ${code}）`));
  // 待つ物は全部ここを通す。返事が来ないまま Chrome が消えるか、時間が過ぎれば、訳を付けて終える
  const held = (what, start, ms = LIMIT) => new Promise((ok, no) => { if (gone) return no(Error(gone)); const end = f => v => { clearTimeout(t); pending.delete(bad); f(v); }, bad = end(no), t = setTimeout(() => bad(Error(`Chrome が${Math.round(ms / 1000)}秒返事をしない：${what}`)), ms); pending.add(bad); start(end(ok), bad); });
  const ask = (at, o) => held(at.split('?')[0], (ok, no) => fetch(`http://127.0.0.1:${port}${at}`, o).then(ok, e => no(Error(`Chrome につながらない：${e.cause?.code || e.message}`))));
  let turn = Promise.resolve(); // 1つの Chrome で何枚も同時に撮ると、待ち合って止まることがある。撮るのは1枚ずつ。裏に回ったタブは絵を描かないことがあるので、前に出してから撮る
  let port; for (let i = 0; i < 400 && !port && !gone; i++) { await sleep(50); try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
  if (!port || gone) { ch.kill(); throw Error(gone || 'Chrome が動かない'); }
  return {
    pid: ch.pid,
    async tab(w, h, { block, mobile = w < 600, reduce } = {}) {
      const t = await (await ask('/json/new?about:blank', { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl), wait = {}, errors = []; let id = 0;
      let shut = false; const mine = new Set(); await held('接続', (ok, no) => { ws.onopen = ok; mine.add(no); ws.onerror = ws.onclose = () => { shut = true; for (const no of mine) no(Error(gone || 'Chrome との接続が切れた')); }; }); mine.clear();
      const call = (method, params) => held(method, (ok, no) => { if (shut) return no(Error(gone || 'Chrome との接続が切れた')); const n = ++id, drop = () => { mine.delete(cut); delete wait[n]; }, cut = e => { drop(); no(e); }; mine.add(cut); wait[n] = m => { drop(); m.error ? no(Error(method + ' ' + m.error.message)) : ok(m.result || {}); }; ws.send(JSON.stringify({ id: n, method, params })); });
      const s = (method, params = {}) => { if (method !== 'Page.captureScreenshot') return call(method, params); const r = turn.then(() => call('Page.bringToFront')).then(() => call(method, params)); turn = r.catch(() => {}); return r; };
      ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) return wait[m.id]?.(m); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
      for (const d of ['Page', 'Runtime', 'Network']) await s(d + '.enable');
      if (block) await s('Network.setBlockedURLs', { urls: block });
      await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile }); await s('Emulation.setFocusEmulationEnabled', { enabled: true });
      if (reduce) await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      const ev = async x => { const r = await s('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
      const until = async (x, ms = 10000) => { for (const end = Date.now() + ms; Date.now() < end;) { try { if (await ev(x)) return true; } catch (e) { if (gone || shut) throw e; } await sleep(40); } throw Error('待っても成り立たない：' + x); };
      return { s, ev, until, errors,
        go: async url => { await s('Page.navigate', { url }); await until(`location.protocol!=='about:'&&document.readyState==='complete'`, 20000); },
        click: async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await s('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); },
        drag: async (x, y, x2, y2) => { const go = (type, x, y) => s('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }); await go('mousePressed', x, y); for (let i = 1; i <= 10; i++) await go('mouseMoved', x + (x2 - x) * i / 10, y + (y2 - y) * i / 10); await go('mouseReleased', x2, y2); },
        key: async (key, c = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Backspace: 8, Tab: 9, Enter: 13, Escape: 27, ' ': 32, Home: 36, End: 35 }[key]) => { const text = { Enter: '\r', ' ': ' ' }[key]; for (const type of ['keyDown', 'keyUp']) await s('Input.dispatchKeyEvent', { type, key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: c, ...(text && type === 'keyDown' ? { text } : {}) }); },
        shot: async (f, clip) => { const r = await s('Page.captureScreenshot', { format: f.endsWith('.webp') ? 'webp' : 'png', quality: f.endsWith('.webp') ? 86 : undefined, ...(clip && { clip: { ...clip, scale: 1 } }) }); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); },
        close: async () => { ws.close(); await ask(`/json/close/${t.id}`); } };
    },
    quit: async () => { if (ch.exitCode === null && !ch.signalCode) await new Promise(done => { const t = setTimeout(done, 4000); ch.once('exit', () => { clearTimeout(t); done(); }); ch.kill(); }); for (let i = 0; i < 15; i++) try { await fs.promises.rm(dir, { recursive: true, force: true }); break; } catch { await sleep(200); } }, // 片付けは3秒ほどであきらめる（rm の maxRetries は、階層ごとに掛け合わさって長くなる）
  };
}
// 画像を小さくして、色と構図を測る。measure と nearest が使う。ページの中で動く
export const MEASURE = String.raw`window.measure = async (src) => {
  const im = new Image(); im.src = src; await im.decode(); const W = 96, H = 54, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, W, H);
  const p = x.getImageData(0, 0, W, H).data, lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, lab = [];
  for (let i = 0; i < p.length; i += 4) { const r = lin(p[i]), g = lin(p[i+1]), b = lin(p[i+2]), l = Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b), m = Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b), s = Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b); lab.push([.2104542553*l+.793617785*m-.0040720468*s, 1.9779984951*l-2.428592205*m+.4505937099*s, .0259040371*l+.7827717662*m-.808675766*s]); }
  const n = lab.length, avg = f => lab.reduce((a, v) => a + f(v), 0) / n, C = v => Math.hypot(v[1], v[2]), bins = Array(12).fill(0); let warm = 0, sum = 0;
  for (const v of lab) { const k = C(v); if (k > .05) { const h = (Math.atan2(v[2], v[1]) * 180 / Math.PI + 360) % 360; bins[Math.floor(h / 30)]++; } warm += k * Math.cos(Math.atan2(v[2], v[1]) - Math.PI * 55 / 180); sum += k; }
  let flat = 0, all = 0; for (let y = 0; y < H; y += 6) for (let u = 0; u < W; u += 6) { let lo = 9, hi = -9; for (let j = 0; j < 6; j++) for (let k = 0; k < 6; k++) { const L = lab[(y + j) * W + u + k][0]; lo = Math.min(lo, L); hi = Math.max(hi, L); } all++; if (hi - lo < .06) flat++; }
  let ks = [lab[0]]; while (ks.length < 6) { let best = 0, at; for (let i = 0; i < n; i += 3) { const d = Math.min(...ks.map(k => Math.hypot(k[0]-lab[i][0], k[1]-lab[i][1], k[2]-lab[i][2]))); if (d > best) { best = d; at = lab[i]; } } ks.push(at || lab[n - 1]); }
  let cnt; for (let t = 0; t < 10; t++) { const s = ks.map(() => [0, 0, 0, 0]); for (const v of lab) { let b = 0, bd = 9; ks.forEach((k, i) => { const d = (k[0]-v[0])**2 + (k[1]-v[1])**2 + (k[2]-v[2])**2; if (d < bd) { bd = d; b = i; } }); s[b][0] += v[0]; s[b][1] += v[1]; s[b][2] += v[2]; s[b][3]++; } cnt = s.map(q => q[3] / n); ks = ks.map((k, i) => s[i][3] ? s[i].slice(0, 3).map(q => q / s[i][3]) : k); }
  const r3 = v => Math.round(v * 1000) / 1000, grid = []; for (let y = 0; y < 9; y++) for (let u = 0; u < 16; u++) { let s = 0; for (let j = 0; j < 6; j++) for (let k = 0; k < 6; k++) s += lab[(y * 6 + j) * W + u * 6 + k][0]; grid.push(r3(s / 36)); }
  return { L: r3(avg(v => v[0])), chroma: r3(avg(C)), hues: bins.filter(b => b / n > .02).length, warm: r3(sum / n > .012 ? warm / sum : 0), blank: r3(flat / all), palette: ks.map((k, i) => [...k.map(r3), r3(cnt[i])]).sort((a, b) => b[3] - a[3]), grid };
}`;
