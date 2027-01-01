#!/usr/bin/env node
// デザインを選ぶ。結果はいつも JSON で標準出力に出す。外の部品は使わない（Node 18 以上）。
const HELP = `使い方
  node pick.mjs open [--kind html|ui] [--mood 分類] [--for 作業の名前] [--limit 1800]  選ぶ画面を開いて、すぐ戻る
  node pick.mjs result <session> [--wait 45]           選ばれるまで待って結果を返す。まだなら status: waiting
  node pick.mjs cancel <session>                       取り消して画面を終える
  node pick.mjs pick （open と同じ指定）                   open と result を続けて行い、決まるまで戻らない
  node pick.mjs moods [--kind html|ui]                 雰囲気ごとのデザインの一覧
  node pick.mjs random --kind html|ui [--mood 名前]     1つ選ぶ
  node pick.mjs candidates --kind html|ui [--mood 名前] 6つの候補を出す
  node pick.mjs forget                                 前に出した見本の記録を消す
  node pick.mjs choose <id[:配色]>                      番号や名前で決まったものを、同じ形の結果にする
同時にいくつ開いてもよい。結果は session ごとに分かれ、--for の名前が画面と結果に出る。
status: open / waiting / picked / cancelled / closed / timeout / error`;
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BOXED, PICKER, TEMP as DIR, tempDir, slash, say, fail, designs, dealer, parse, picked, seen as shown, drop } from './lib.mjs';

const ME = fileURLToPath(import.meta.url), [cmd = 'help', ...rest] = process.argv.slice(2), sleep = ms => new Promise(r => setTimeout(r, ms));
const opt = (n, d) => { const i = rest.indexOf('--' + n); return i < 0 ? d : rest[i + 1]; }, arg = rest.find((x, i) => !x.startsWith('--') && !(i && rest[i - 1].startsWith('--')));
const seconds = (n, d, max) => { const v = Number(opt(n, d)); if (!(v >= 0)) fail(`--${n} は秒数で指定する`); return Math.min(v, max); };
const file = s => path.join(DIR, s + '.json');
const nap = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
// 書き換えの瞬間に当たると読めないことがあるので、少しだけ待って読み直す
const APP = 'design-picker'; // 自分が作ったファイルの印。印のないものは、読まず、消さない
const read = s => { for (let i = 0; i < 8; i++) { try { const o = JSON.parse(fs.readFileSync(file(s), 'utf8')); return o?.app === APP ? o : null; } catch (e) { if (e.code === 'ENOENT' && i > 2) break; nap(); } } return null; };
const write = (s, o) => { const t = file(s) + '.' + process.pid; fs.writeFileSync(t, JSON.stringify({ app: APP, ...o }), { mode: 0o600 }); for (let i = 0; ; i++) try { fs.renameSync(t, file(s)); return; } catch (e) { if (i > 20) throw e; nap(); } };
// 掃除で消してよいもの：名前が自分の付ける形で、中に印があり、1日たったファイルだけ
const mineAndOld = f => { const s = fs.lstatSync(f); if (!/^[0-9a-f]{12}(\.cancel)?\.json(\.\d+)?$/.test(path.basename(f)) || !s.isFile() || s.size > 1e6 || Date.now() - s.mtimeMs <= 864e5) return false; try { return JSON.parse(fs.readFileSync(f, 'utf8'))?.app === APP; } catch { return false; } };
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const kindOf = need => { const k = opt('kind'); if (k === undefined && !need) return k; if (!['html', 'ui'].includes(k)) fail('--kind は html（資料）か ui（Webサイト、アプリ、管理画面）'); return k; };
const manual = () => ({ how: 'この index.html をブラウザで開いてもらい、選んだあと「これで作る」でコピーされる文を、この会話に貼ってもらう', index: slash(path.join(PICKER, 'index.html')) });

// ---- 画面を出す側（open が裏で動かす） ----
async function serve(session) {
  const mine = read(session), { limit, kind, mood, job } = mine, token = crypto.randomBytes(24).toString('hex'), all = designs(), root = fs.realpathSync(PICKER), wires = new Set();
  const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '': 'text/plain; charset=utf-8' };
  let port, seen = false, leaving, over = false; const state = more => write(session, Object.assign(mine, more)); // open のあとに書き換えるのはこの処理だけ
  const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
  const end = (result, tell) => { if (over) return; over = true; clearTimeout(leaving); state({ result }); for (const w of wires) w.end(tell ? `event: ${tell}\ndata: 1\n\n` : ''); server.close(); setTimeout(() => process.exit(0), 1500); };
  const no = (res, code, text) => { res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' }); res.end(text); };

  const server = http.createServer((req, res) => {
    // 自分あての要求だけを受ける。合言葉は番地の最初に入っていて、起動ごとに変わる
    if (req.headers.host !== `127.0.0.1:${port}`) return no(res, 403, '受け付けません');
    let parts; try { parts = decodeURIComponent(req.url.split('?')[0]).split('/'); } catch { return no(res, 400, '読めない番地です'); }
    if (!same(parts[1] || '', token)) return no(res, 403, '合言葉が違います');
    const want = parts.slice(2).join('/') || 'index.html';
    res.setHeader('Content-Security-Policy', "frame-ancestors 'self'"); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'same-origin'); res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'POST' && (want === 'pick' || want === 'seen')) {
      const site = req.headers['sec-fetch-site'];
      if (req.headers.origin !== `http://127.0.0.1:${port}` || (site && site !== 'same-origin') || !/^application\/json\b/.test(req.headers['content-type'] || '')) return no(res, 403, '選ぶ画面からの送信だけを受け付けます');
      let body = ''; req.on('data', c => { body += c; if (body.length > (want === 'seen' ? 2e5 : 2000)) req.destroy(); });
      req.on('end', () => {
        let m; try { m = JSON.parse(body) || {}; } catch { return no(res, 400, '読めない内容です'); }
        if (want === 'seen') { const kept = shown.save(m.was, m.now); res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ kept })); } // 記録できなくても、選ぶのは続けられる
        const d = all.find(x => x.id === m.id), t = d && d.themes.find(x => x.id === m.theme); if (!m.cancel && !t) return no(res, 400, 'そのデザインはありません');
        if (over) return no(res, 409, 'もう終わっています');
        res.writeHead(200, { 'Content-Type': 'application/json', Connection: 'close' }); res.end('{"ok":true}', () => end(m.cancel ? { status: 'cancelled' } : picked(d, t, 'browser')));
      });
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return no(res, 405, '使えない方法です');
    if (want === 'events') { // 画面が開いている間つながる線。全部切れて、しばらく戻らなければ「閉じられた」とみなす
      res.writeHead(200, { 'Content-Type': 'text/event-stream' }); res.write('retry: 1000\n\n'); wires.add(res); clearTimeout(leaving); if (!seen) { seen = true; state({ connected: true }); }
      req.on('close', () => { wires.delete(res); if (!wires.size && !over) { clearTimeout(leaving); leaving = setTimeout(() => end({ status: 'closed' }), 6000); } }); return;
    }
    // スキルの picker フォルダの中だけを配る。.. や近道（リンク）で外へ出る要求は断る
    let at; try { at = fs.realpathSync(path.join(root, want)); } catch { return no(res, 404, 'ありません'); }
    if (/[\0\\:]/.test(want) || !at.startsWith(root + path.sep)) return no(res, 403, 'このフォルダの外は見せません');
    const type = TYPE[path.extname(at).toLowerCase()]; if (!type || !fs.statSync(at).isFile()) return no(res, 404, 'ありません');
    let data = fs.readFileSync(at); if (want === 'data.js') data = Buffer.concat([data, Buffer.from(`\nwindow.PICK = ${JSON.stringify({ for: job || '', seen: shown.read() })}; window.DESIGN_ROOT = ${JSON.stringify(slash(PICKER))};\n`)]);
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length }); res.end(req.method === 'HEAD' ? undefined : data);
  });
  server.on('error', e => { state({ result: { status: 'error', reason: '画面を出す準備に失敗した：' + e.message } }); process.exit(1); });
  server.listen(0, '127.0.0.1', () => { port = server.address().port; state({ pid: process.pid, url: `http://127.0.0.1:${port}/${token}/index.html${kind ? '#k=' + kind + (mood ? '&f=' + encodeURIComponent(mood) : '') : ''}`, until: Date.now() + limit * 1000 }); });
  setTimeout(() => end({ status: 'timeout' }, 'timeout'), limit * 1000);
  setInterval(() => { if (fs.existsSync(file(session + '.cancel'))) end({ status: 'cancelled' }, 'cancelled'); }, 400);
}

// ---- 呼ぶ側 ----
function browse(url) { // 既定のブラウザで開く。DESIGN_PICKER_BROWSER に JSON の配列で命令を入れると、それを使う
  let c; try { c = JSON.parse(process.env.DESIGN_PICKER_BROWSER); } catch {}
  if (!Array.isArray(c) && BOXED) return false; // Codex の囲いの中からは、開けたように見えても開かない
  c = Array.isArray(c) ? c : process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler'] : process.platform === 'darwin' ? ['open'] : ['xdg-open'];
  return new Promise(done => { const p = spawn(c[0], [...c.slice(1), url], { detached: true, stdio: 'ignore', windowsHide: true }); p.once('error', () => done(false)); p.once('exit', code => done(!code)); setTimeout(() => done(true), 1500); p.unref(); });
}
async function open() {
  const kind = kindOf(), mood = opt('mood'), job = (opt('for') || '').replace(/\s+/g, ' ').trim().slice(0, 60) || undefined, limit = seconds('limit', 1800, 14400), session = crypto.randomBytes(6).toString('hex');
  if (mood && !designs().some(d => d.kind === kind && d.taste === mood)) fail('open の --mood には、--kind と一緒に、画面の上に並ぶ分類を指定する', { moods: [...new Set(designs().filter(d => d.kind === (kind || 'ui')).map(d => d.taste))] });
  try {
    tempDir();
    // 1日たった記録を片づける。同時に開いた別の作業が書いている最中のファイルに当たっても、止まらずに飛ばす
    for (const f of fs.readdirSync(DIR)) try { if (mineAndOld(path.join(DIR, f))) drop(path.join(DIR, f)); } catch {}
    write(session, { kind, mood, job, limit });
    spawn(process.execPath, [ME, '_serve', session], { detached: true, stdio: 'ignore', windowsHide: true, cwd: os.tmpdir() }).unref();
  } catch (e) { fail('画面を出せない：' + e.message, { manual: manual() }); }
  let s; for (let i = 0; i < 100 && !(s = read(session))?.url && !s?.result; i++) await sleep(100);
  if (!s?.url) fail(s?.result?.reason || '画面を出す準備が終わらない', { manual: manual() });
  const opened = await browse(s.url); for (let i = 0; i < 50 && opened && !(s = read(session)).connected; i++) await sleep(100);
  return { status: 'open', session, for: job, connected: !!s.connected, url: s.url, limit, next: `node "${slash(ME)}" result ${session}`,
    ...(s.connected ? {} : { note: 'まだ画面が開いたと確かめられない。使う人に url を伝え、同じPCのブラウザで開いてもらう。それもできなければ manual の方法にする', manual: manual() }) };
}
// 選ばれずに終わったとき、次に何をすればよいかを添える
function after(s, r) {
  if (!['timeout', 'closed', 'cancelled'].includes(r.status)) return r;
  const me = `node "${slash(ME)}"`, kind = s.kind || '<html か ui>', mood = s.mood ? ` --mood "${s.mood}"` : '', why = { timeout: `${Math.round(s.limit / 60) || 1}分のあいだに選ばれず、画面を終えた`, closed: '選ばれないまま画面が閉じられた', cancelled: '選ぶのをやめた' }[r.status];
  return { ...r, reason: why, next: '勝手に開き直さない。使う人に「もう一度開く」「おまかせで決める」「6つの候補から番号で選ぶ」のどれにするかを聞き、答えに合う choices の命令を動かす。聞けない場では random で決めて、そう伝える',
    choices: { open: `${me} open --kind ${kind}${mood}${s.job ? ` --for "${s.job.replace(/["\\$`%]/g, '')}"` : ''}${r.status === 'timeout' ? ` --limit ${Math.min(14400, Math.max(3600, s.limit * 2))}` : ''}`, random: `${me} random --kind ${kind}${mood}`, candidates: `${me} candidates --kind ${kind}${mood}` } };
}
async function result(session, wait) {
  if (!/^[0-9a-f]{12}$/.test(session || '')) fail('open が返した session を指定する');
  for (const till = Date.now() + wait * 1000; ;) {
    const s = read(session); if (!s) fail('その session はない。open からやり直す');
    const done = r => ({ ...after(s, r), session, for: s.job }); if (s.result) return done(s.result);
    if (s.pid && !alive(s.pid)) { await sleep(300); const r = read(session)?.result; return r ? done(r) : { status: 'error', session, reason: '画面を出していた処理が止められた。1つの命令の中で動き続ける pick を使うか、manual の方法にする', manual: manual() }; }
    if (Date.now() >= till) return { status: 'waiting', session, for: s.job, connected: !!s.connected, url: s.url, left: Math.max(0, Math.round((s.until - Date.now()) / 1000)), next: `node "${slash(ME)}" result ${session}` };
    await sleep(250);
  }
}
const sameMood = (d, m) => d.taste === m || d.look === m;
function pool(kind, mood) { const ds = designs().filter(d => d.kind === kind); if (mood && !ds.some(d => sameMood(d, mood))) fail(`その雰囲気はない：${mood}`, { moods: moodsOf(kind) }); return ds; }
const moodsOf = kind => [...new Set(designs().filter(d => d.kind === kind).flatMap(d => d.look ? [d.taste, d.look] : [d.taste]))];
// 分類（taste）か指定なしなら、選ぶ画面と同じ記録を使う。見た目の組（look）は分類をまたぐので、その組だけの中で引く
const isTaste = (kind, mood) => !mood || designs().some(d => d.kind === kind && d.taste === mood);
const deal = async (kind, mood, o) => isTaste(kind, mood) ? (await dealer())(designs(), shown.store()).deal(kind, { ...o, taste: mood }).cards
  : (await dealer())(designs().filter(d => d.kind === kind && d.look === mood).map(d => ({ ...d, taste: 'look:' + mood })), shown.store()).deal(kind, { ...o, taste: 'look:' + mood }).cards;

if (cmd === '_serve') await serve(rest[0]);
else if (cmd === 'open') say(await open());
else if (cmd === 'result') { const r = await result(arg, seconds('wait', 45, 14400)); say(r); if (r.status === 'error') process.exitCode = 2; }
else if (cmd === 'pick') { const o = await open(); if (!o.connected) console.error(`この番地をブラウザで開く：${o.url}`); const r = await result(o.session, o.limit + 10); say(r); if (r.status === 'error') process.exitCode = 2; }
else if (cmd === 'cancel') { const s = /^[0-9a-f]{12}$/.test(arg || '') && read(arg); if (!s) fail('その session はない'); if (!s.result) try { fs.writeFileSync(file(arg + '.cancel'), JSON.stringify({ app: APP }), { flag: 'wx', mode: 0o600 }); } catch (e) { if (e.code !== 'EEXIST') throw e; } say(await result(arg, 5)); }
else if (cmd === 'moods') { const k = kindOf(); say(['html', 'ui'].filter(x => !k || x === k).map(kind => ({ kind, moods: [...new Set(designs().filter(d => d.kind === kind).map(d => d.look || d.taste))].map(mood => ({ mood, designs: designs().filter(d => d.kind === kind && (d.look || d.taste) === mood).map(d => `${d.id}（${d.name}）：${d.use}`) })) }))); }
else if (cmd === 'random') {
  const kind = kindOf(true), mood = opt('mood'); pool(kind, mood); const [c] = await deal(kind, mood, { n: 1, by: 'one' });
  say(picked(c.d, c.d.themes.find(t => t.id === c.t), 'random'));
} else if (cmd === 'candidates') {
  const kind = kindOf(true), mood = opt('mood'); pool(kind, mood);
  let cards = await deal(kind, mood); if (cards.length < 6) cards = cards.concat((await deal(kind)).filter(c => !cards.some(x => x.d.id === c.d.id) && !sameMood(c.d, mood))); if (cards.length < 6) cards = cards.concat((await deal(kind)).filter(c => !cards.some(x => x.d.id === c.d.id)));
  cards = cards.slice(0, 6);
  say({ status: 'candidates', candidates: cards.map(({ d, t }, i) => { const th = d.themes.find(x => x.id === t); return { number: i + 1, ref: d.id + (t ? ':' + t : ''), name: d.name, mood: d.look || d.taste, impression: d.catch, use: d.use, theme: th.name, other_themes: d.themes.filter(x => x !== th).map(x => `${x.name}（${d.id}${x.id ? ':' + x.id : ''}）`), thumb: slash(path.join(PICKER, 'designs', d.folder, th.thumb)) }; }), next: `node "${slash(ME)}" choose <ref>` });
} else if (cmd === 'forget') say({ status: 'forgotten', removed: shown.forget(), places: shown.places.map(slash) });
else if (cmd === 'choose') { const c = parse(arg); if (!c) fail(`そのデザインはない：${arg}`); say(picked(c.d, c.theme, 'chosen')); }
else { console.log(HELP); if (!/help/.test(cmd)) process.exitCode = 2; }
