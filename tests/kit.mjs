// server.mjs と browser.mjs で使う支度。スキルのフォルダだけを、空白と日本語を含む場所へ写してから試す
// （README の「フォルダを写す」入れ方と同じ。リポジトリのほかのファイルに頼っていないことも分かる）。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { SKILL, loadDesigns } from '../tools/lib.mjs';

export function kit() {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'design picker 試験 ')));
  const skill = path.join(tmp, '写した スキル', 'design-picker'), temp = path.join(tmp, 't');
  fs.cpSync(SKILL, skill, { recursive: true, filter: () => true }); // filter がないと、Windows の Node 24 は日本語の場所への写しで落ちる
  fs.mkdirSync(temp);
  // 使う人の本物の記録と一時フォルダには触らない。ブラウザの代わりに、何もしない命令を動かす
  const base = { ...process.env, TEMP: temp, TMP: temp, TMPDIR: temp, DESIGN_PICKER_HOME: path.join(tmp, 'home'), DESIGN_PICKER_BROWSER: JSON.stringify([process.execPath, '-e', '0']) };
  // スキルの命令を動かし、返ってきた JSON に、終了番号とかかった時間を足して返す
  const run = (args, { script = 'pick.mjs', env = {} } = {}) => new Promise(done => {
    const began = Date.now(), p = spawn(process.execPath, [path.join(skill, 'scripts', script), ...args], { cwd: tmp, env: { ...base, ...env } });
    let out = '', err = '';
    p.stdout.on('data', d => (out += d)); p.stderr.on('data', d => (err += d));
    p.on('close', code => { let j; try { j = JSON.parse(out); } catch {} // raw は、JSON を読めたときは失敗の表示に出さない（同じ中身で行が埋まる）
      done(Object.defineProperty({ ...j, code, ms: Date.now() - began }, 'raw', { value: out + err, enumerable: !j })); });
  });
  // fs.rmSync は、Windows の Node 24 では日本語の場所で落ちる
  const clean = async () => { try { await fs.promises.rm(tmp, { recursive: true, force: true, maxRetries: 8, retryDelay: 300 }); } catch {} };
  return { tmp, temp, skill, run, clean, designs: loadDesigns(path.join(skill, 'picker', 'data.js')) };
}

// ヘッダーを自由に変えて送る（ブラウザや fetch では偽れないものを試すため）
export const send = (url, { method = 'GET', headers = {}, body, path: p, host = '127.0.0.1' } = {}) => new Promise(done => {
  const u = new URL(url), r = http.request({ host, port: u.port, path: p ?? u.pathname, method, headers: { Host: u.host, ...headers }, timeout: 4000 }, res => {
    let b = ''; res.on('data', d => (b += d)); res.on('end', () => done({ code: res.statusCode, body: b, headers: res.headers }));
  });
  r.on('timeout', () => r.destroy(Error('timeout')));
  r.on('error', e => done({ code: 0, body: e.code || e.message }));
  r.end(body);
});

// 仕事を n 個ずつ並べて動かす。重ねすぎると、遅さが失敗に見える
export async function pool(jobs, n, ok) {
  const q = [...jobs];
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) await q.shift()().catch(e => ok(false, '途中で止まった ' + e.stack)); }));
}
