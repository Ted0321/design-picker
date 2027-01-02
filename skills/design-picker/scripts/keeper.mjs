// 裏で動かした Chrome の後始末。命令は片付けを待たずに終わり、残りはこの番人（別の処理）が済ませる。
// 命令が途中で止められても、番人が気づいて Chrome を終わらせ、一時フォルダを消す。触るのは、印（owner.json）のある、自分たちが作った物だけ
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ME = fileURLToPath(import.meta.url), APP = 'design-picker', KINDS = /^(ab-chrome|design-shot|dp-chrome)-/, sleep = ms => new Promise(r => setTimeout(r, ms));
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
// 裏に回った画面も、ふつうの速さで動かす。Chrome は裏の画面の優先度を下げるので、混んだ PC では、裏で測る処理に順番が来なくなる
export const AWAKE = ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];

// 一時フォルダを作る。Chrome の置き場は dir の中の p
export const nest = name => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), name + '-')); return { dir, data: path.join(dir, 'p') }; };
// 番人を付ける。返り値を呼ぶと、Chrome を止め、待たずに戻る
export function keep(dir, ch) {
  const put = o => { try { fs.writeFileSync(path.join(dir, 'owner.json'), JSON.stringify({ app: APP, owner: process.pid, chrome: ch.pid, ...o })); } catch {} };
  let k; put(); if (!ch.pid) { fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {}); return () => {}; }
  try { k = spawn(process.execPath, [ME, dir, String(ch.pid)], { detached: true, windowsHide: true, cwd: os.tmpdir(), stdio: ['pipe', 'ignore', 'ignore'], env: { ...process.env, NODE_OPTIONS: '' } }); k.on('error', () => {}); k.stdin.on('error', () => {}); k.unref(); k.stdin.unref?.(); if (k.pid) put({ keeper: k.pid }); } catch {}
  ch.once('exit', () => { try { k?.stdin.write('x'); } catch {} }); // もう終わったと知らせる。番号は使い回されるので、番人に止めさせない
  return () => { if (ch.exitCode === null && !ch.signalCode) ch.kill(); ch.unref(); try { k?.stdin.end(); } catch {} };
}

// 消す。Chrome の子は本体より少し遅れて消え、その間に書き戻すことがあるので、消えたままかも見る
async function wipe(dir, ms) {
  const data = path.join(dir, 'p'), end = Date.now() + ms;
  for (let gap = 200; Date.now() < end; gap = Math.min(gap * 1.5, 2000)) {
    try { await fs.promises.rm(data, { recursive: true, force: true }); await sleep(600); if (!fs.existsSync(data)) { await fs.promises.rm(dir, { recursive: true, force: true }); return true; } } catch {} // 印は最後に消す。途中であきらめても、次の番人が見つけられる
    await sleep(gap); }
  return false;
}
// 番人まで止められて残った物を片付ける。10分以上前の、親も番人もいない物だけ。1度に10個まで
async function old() {
  const tmp = os.tmpdir(); let n = 0;
  for (const name of fs.readdirSync(tmp)) { if (n >= 10) return; if (!KINDS.test(name)) continue; const dir = path.join(tmp, name), f = path.join(dir, 'owner.json'); let o;
    try { o = JSON.parse(fs.readFileSync(f, 'utf8')); if (o.app !== APP || Date.now() - fs.statSync(f).mtimeMs < 6e5) continue; } catch { continue; }
    if (alive(o.owner) || o.keeper && alive(o.keeper)) continue; n++;
    // Chrome だけが生きているかもしれない。このフォルダに書かれた合言葉付きの番地で話せた時だけ、終わらせる
    try { const [port, at] = fs.readFileSync(path.join(dir, 'p', 'DevToolsActivePort'), 'utf8').trim().split('\n'); await new Promise(done => { const ws = new WebSocket(`ws://127.0.0.1:${port}${at}`), t = setTimeout(done, 3000), z = () => { clearTimeout(t); done(); }; ws.onopen = () => ws.send('{"id":1,"method":"Browser.close"}'); ws.onclose = ws.onerror = z; }); } catch {}
    if (o.chrome && alive(o.chrome)) { await sleep(1000); if (alive(o.chrome)) continue; } await wipe(dir, 3000); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === ME && process.argv[3]) {
  const [dir, pid] = [process.argv[2], +process.argv[3]]; let gone = false; process.on('uncaughtException', () => process.exit(1));
  await new Promise(done => { process.stdin.on('data', () => { gone = true; }).on('end', done).on('close', done).on('error', done); }); // 親が片付けを頼むか、消えるまで待つ
  for (let i = 0; i < 50 && !gone && alive(pid); i++) { if (i === 0 || i === 15) try { process.kill(pid, i ? 'SIGKILL' : 'SIGTERM'); } catch {} await sleep(200); }
  await wipe(dir, 60000); await old(); process.exit(0);
}
