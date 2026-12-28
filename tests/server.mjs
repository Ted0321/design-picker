// 命令と、手元で動かす小さなサーバーの安全を確かめる。ブラウザは使わないので、Node 18 以上ならどの OS でも動く。
//   node tests/server.mjs
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { checker, sleep, until } from '../tools/lib.mjs';
import { kit, send, pool } from './kit.mjs';

const { ok, failed, finish } = checker(), { tmp, temp, skill, run, clean, designs } = kit();
const JSON_TYPE = { 'Content-Type': 'application/json' }, one = designs.find(d => d.kind === 'html'), other = designs.find(d => d.kind === 'ui');
const opened = async (...args) => { const o = await run(['open', ...args]), url = o.url?.split('#')[0], own = url && new URL(url).origin; return { o, url, own, pick: url?.replace('index.html', 'pick'), good: { method: 'POST', headers: { ...JSON_TYPE, Origin: own } } }; };
const gone = async url => { for (let i = 0; i < 40; i++) { if ((await send(url)).code === 0) return true; await sleep(100); } return false; };
const reach = (host, port) => new Promise(done => { const c = net.connect({ host, port, timeout: 1500 }); c.on('connect', () => { c.destroy(); done(true); }); for (const e of ['error', 'timeout']) c.on(e, () => { c.destroy(); done(false); }); });

const jobs = [
  async () => { // 127.0.0.1 だけで待つ
    const { o, url } = await opened('--kind', 'html'), port = new URL(url).port;
    ok(o.status === 'open' && new URL(url).hostname === '127.0.0.1', `開いてすぐ戻り、127.0.0.1 の番地を返す（${o.ms}ms）`, o);
    ok(await reach('127.0.0.1', port), '127.0.0.1 ではつながる');
    const outside = Object.values(os.networkInterfaces()).flat().filter(a => !a.internal && !a.address.startsWith('fe80')).map(a => a.address);
    const open = []; for (const a of [...outside, '::1']) if (await reach(a, port)) open.push(a);
    ok(!open.length, `このPCのほかの番地（${outside.length}個と ::1）ではつながらない`, open.length);
    if (!outside.length) console.log('  （ネットワークにつながっていないので、外向きの番地は試していない）');
    await run(['cancel', o.session]);
  },
  async () => { // 別サイトや、ほかの処理からの書き込みを受けない
    const { o, url, own, pick, good } = await opened(), body = JSON.stringify({ id: one.id, theme: '' });
    const w = await run(['result', o.session, '--wait', '0']); ok(w.status === 'waiting', '選ぶ前は waiting', w);
    const deny = async (what, r, code = 403) => { r = await r; ok(r.code === code, `${what}を断る（${r.code}）`, r); };
    const post = headers => send(pick, { method: 'POST', headers, body });
    await deny('合言葉のない送信', send(own + '/pick', { ...good, body }));
    await deny('違う合言葉', send(`${own}/${'a'.repeat(48)}/pick`, { ...good, body }));
    await deny('合言葉のない読み出し', send(own + '/index.html'));
    await deny('よそのサイトからの送信', post({ ...JSON_TYPE, Origin: 'https://example.com' }));
    await deny('同じPCの別の出口からの送信', post({ ...JSON_TYPE, Origin: 'http://127.0.0.1:1' }));
    await deny('Origin が null の送信', post({ ...JSON_TYPE, Origin: 'null' }));
    await deny('送信元の書いていない送信', post(JSON_TYPE));
    await deny('ブラウザが別サイトと知らせた送信', post({ ...JSON_TYPE, Origin: own, 'Sec-Fetch-Site': 'cross-site' }));
    await deny('フォーム形式の送信', post({ 'Content-Type': 'text/plain', Origin: own }));
    await deny('よそのサイトからの記録の書き込み', send(url.replace('index.html', 'seen'), { method: 'POST', headers: { ...JSON_TYPE, Origin: 'https://example.com' }, body: '{"was":null,"now":"{}"}' }));
    await deny('別の名前あての要求（DNS の付け替え）', send(url, { headers: { Host: 'evil.example:' + new URL(url).port } }));
    await deny('ほかの方法（PUT）', send(url, { method: 'PUT', headers: { Origin: own } }), 405);
    await deny('一覧にない見本', send(pick, { ...good, body: '{"id":"none","theme":""}' }), 400);
    await deny('JSON でない中身', send(pick, { ...good, body: '{' }), 400);
    const big = await send(pick, { ...good, body: 'x'.repeat(1e5) }); ok(big.code === 0 || big.code === 400, '大きすぎる送信は途中で切る', big.code);
    const pre = await send(pick, { method: 'OPTIONS', headers: { Origin: 'https://example.com', 'Access-Control-Request-Method': 'POST' } }); ok(pre.code >= 400 && !pre.headers['access-control-allow-origin'], 'よそのサイトに、読み書きの許しを出さない', pre);
    const page = await send(url); ok(page.code === 200 && /frame-ancestors 'self'/.test(page.headers['content-security-policy']) && !page.headers['access-control-allow-origin'], 'よそのサイトの枠の中には出ない', page.headers);
    ok((await run(['result', o.session, '--wait', '0'])).status === 'waiting', 'ここまでの送信では、何も選ばれていない');
    await run(['cancel', o.session]);
  },
  async () => { // フォルダの外を読ませない
    const { o, url } = await opened('--kind', 'ui'), base = new URL(url).pathname.replace('index.html', '');
    fs.writeFileSync(path.join(skill, 'secret.txt'), 'x');
    let link = false; try { fs.symlinkSync(path.join(skill, 'scripts'), path.join(skill, 'picker', 'link'), 'junction'); link = true; } catch {}
    const tries = ['../SKILL.md', '..%2f..%2fSKILL.md', '%2e%2e/scripts/pick.mjs', '..%5cscripts%5clib.mjs', 'designs/../../secret.txt', 'C:/Windows/win.ini', '%2fC:/Windows/win.ini', '/etc/passwd', '%2fetc%2fpasswd', '../../../../../../../../etc/passwd', 'index.html%00.jpg', 'designs', '', ...(link ? ['link/lib.mjs'] : [])];
    for (const x of tries) { const r = await send(url, { path: base + x }); ok(x === '' ? r.code === 200 && r.body.includes('<title>') : [403, 404].includes(r.code), x === '' ? '何も付けなければ選ぶ画面' : `フォルダの外や一覧を断る ${x}（${r.code}）`, r.code); }
    if (!link) console.log('  （この環境では近道を作れないので、近道だけは試していない）');
    ok((await send(url, { path: base + 'designs/' + other.folder + '/index.html' })).code === 200, '見本そのものは読める');
    await run(['cancel', o.session]);
  },
  async () => { // 選ぶと届き、サーバーが止まり、写せる
    const { o, url, pick, good } = await opened('--kind', 'html', '--for', '試し "の" 作業'), theme = one.themes[1];
    const waiting = run(['result', o.session, '--wait', '30']), sent = await send(pick, { ...good, body: JSON.stringify({ id: one.id, theme: theme.id }) }), r = await waiting;
    ok(sent.code === 200 && r.status === 'picked' && r.id === one.id && r.theme.id === theme.id && r.for === '試し "の" 作業' && fs.existsSync(path.join(r.folder, 'index.html')), '選んだものと作業の名前が届く', r);
    ok(await gone(url), '選んだあと、サーバーが止まる'); ok((await run(['result', o.session])).status === 'picked', '止まったあとも結果を読める');
    const to = path.join(tmp, '作業 場所', '資料'), s = await run([`${r.id}:${theme.id}`, to], { script: 'start.mjs' }), files = fs.existsSync(to) ? fs.readdirSync(to) : [];
    ok(s.status === 'ready' && ['index.html', 'DESIGN.md', 'SOURCE.md'].every(f => files.includes(f)) && !files.some(f => /^(thumb|pages|meta)/.test(f)), '空白と日本語を含む場所へ写せる。許諾の文は残り、見本用の画像は入らない', s);
    ok(fs.readFileSync(path.join(to, 'index.html'), 'utf8').includes(`data-theme="${theme.id}"`), '選んだ配色が既定になる');
    ok((await run([one.id, to], { script: 'start.mjs' })).status === 'error', '空でない場所には写さない'); ok((await run([one.id, path.join(skill, 'x')], { script: 'start.mjs' })).status === 'error', 'スキルの中には作らない');
    const l = await run([one.id, to], { script: 'leftover.mjs' }); ok(l.status === 'found' && l['見本と同じ文'].length, '書き換えていない写しでは、見本の文が残っていると知らせる', l);
  },
  async () => { // 作ったものに、元の作者の許諾と出典が残るか。全部の見本で
    const keep = f => /^LICENSE/.test(f) || f === 'SOURCE.md', bad = [], read = f => fs.readFileSync(f, 'utf8');
    const q = [...designs]; await Promise.all([1, 2, 3].map(async () => { while (q.length) { const d = q.shift(), from = path.join(skill, 'picker', 'designs', d.folder), to = path.join(tmp, '写し', d.folder), r = await run([d.id, to], { script: 'start.mjs' }), want = fs.readdirSync(from).filter(keep); if (r.status !== 'ready' || want.length < 2 || !want.every(f => fs.existsSync(path.join(to, f)) && read(path.join(to, f)) === read(path.join(from, f)))) bad.push(d.folder); } }));
    ok(!bad.length, `${designs.length}種のどれを写しても、LICENSE で始まる全部のファイルと SOURCE.md が残る`, bad);
    const d = designs.find(d => fs.readdirSync(path.join(skill, 'picker', 'designs', d.folder)).filter(f => /^LICENSE/.test(f)).length > 1), to = path.join(tmp, '写し', d.folder), gone = fs.readdirSync(to).filter(f => /^LICENSE/.test(f)).at(-1); fs.unlinkSync(path.join(to, gone));
    const l = await run([d.id, to], { script: 'leftover.mjs' }); ok(l.status === 'found' && Object.values(l)[2]?.includes(gone), '許諾の写しを消すと、仕上げの確認で知らせる', l);
  },
  async () => { const { o, url } = await opened('--kind', 'ui'), r = await run(['cancel', o.session]); ok(r.status === 'cancelled' && await gone(url), '取り消すと、サーバーが止まる', r); },
  async () => { const { o, url, pick, good } = await opened(); await send(pick, { ...good, body: '{"cancel":true}' }); const r = await run(['result', o.session, '--wait', '10']); ok(r.status === 'cancelled' && await gone(url), '画面でやめると、サーバーが止まる', r); },
  async () => { const { o, url } = await opened('--limit', '9'), r = await run(['result', o.session, '--wait', '30']); ok(r.status === 'timeout' && await gone(url), '時間切れで、サーバーが止まる', r); ok(['open', 'random', 'candidates'].every(k => r.choices?.[k]), '時間切れの返答に、次の選び方がある', r); },
  async () => { // 画面を閉じる
    const { o, url } = await opened('--kind', 'ui'), u = new URL(url), c = net.connect(u.port, '127.0.0.1'); c.on('error', () => {}); c.write(`GET ${u.pathname.replace('index.html', 'events')} HTTP/1.1\r\nHost: ${u.host}\r\n\r\n`);
    let a; await until(async () => (a = await run(['result', o.session, '--wait', '0'])).connected); ok(a.connected === true, '画面がつながったと分かる', a); c.destroy(); const r = await run(['result', o.session, '--wait', '20']); ok(r.status === 'closed' && await gone(url), '画面を閉じると、サーバーが止まる', r);
  },
  async () => { // 直前に出した見本がまた出ても（一巡して混ぜ直したとき）、最近出たものの記録から抜けない
    const home = path.join(tmp, 'home-again'), o = await run(['open'], { env: { DESIGN_PICKER_HOME: home } }), url = o.url.split('#')[0], [a, b, c, d, e, f] = designs.map(x => x.id), rec = (...ids) => JSON.stringify({ recent: { html: ids } });
    const post = (was, now) => send(url.replace('index.html', 'seen'), { method: 'POST', headers: { ...JSON_TYPE, Origin: new URL(url).origin }, body: JSON.stringify({ was, now }) }), kept = () => JSON.parse(fs.readFileSync(path.join(home, 'seen.json'), 'utf8')).recent.html.join();
    await post(null, rec(a, b, c)); await post(rec(a, b, c), rec(a, b, d, c, e)); ok(kept() === [a, b, d, c, e].join(), 'また出た見本があっても、一緒に出たものが記録から抜けない', kept());
    await post(rec(a, b, c), rec(a, b, c, f)); ok(kept() === [b, d, c, e, f].join(), '同時に開いた別の画面の分も残して足す（古いものから落とす）', kept()); await run(['cancel', o.session]);
  },
  async () => { // 画面を開かない選び方
    const kind = 'html', mood = designs.find(d => d.kind === kind).taste, r = await run(['random', '--kind', kind, '--mood', mood]); ok(r.status === 'picked' && r.taste === mood, 'おまかせで1つ引く', r);
    const c = await run(['candidates', '--kind', 'ui']); ok(c.candidates?.length === 6 && new Set(c.candidates.map(x => x.name)).size === 6 && c.candidates.every(x => fs.existsSync(x.thumb)), '6つの候補を、画像の場所つきで返す', c);
    const h = await run(['choose', c.candidates[3].ref]); ok(h.status === 'picked' && h.name === c.candidates[3].name, '番号で決めたものも同じ形で返す', h);
    ok((await run(['random', '--kind', kind, '--mood', 'ない雰囲気'])).moods?.length, 'ない雰囲気を言うと、ある雰囲気を返す');
    const f = path.join(tmp, 'home', 'seen.json'); ok(fs.existsSync(f), '出した見本を記録する'); const g = await run(['forget']); ok(g.status === 'forgotten' && !fs.existsSync(f), 'forget で記録が消える', g);
  },
  async () => { // ほかの人のファイルを、上書きも削除もしない
    const T = path.join(tmp, '守る'), H = path.join(T, 'home'), env = { TEMP: T, TMP: T, TMPDIR: T, DESIGN_PICKER_HOME: H }; fs.mkdirSync(H, { recursive: true }); await run(['random', '--kind', 'ui'], { env }); const o = await run(['open'], { env }); await run(['cancel', o.session], { env });
    const D = path.join(T, fs.readdirSync(T).find(f => f.startsWith('design-picker-'))), old = new Date(Date.now() - 2 * 864e5), put = (f, t) => { fs.writeFileSync(f, t); fs.utimesSync(f, old, old); }, a12 = 'aaaaaaaaaaaa';
    const others = { [a12 + '.user.txt']: 'x', [a12 + '.json']: '{"memo":1}', [a12 + '.cancel.json']: '', [a12 + '.json.12']: 'x', [a12 + '.json.bak']: '{"app":"design-picker"}', 'memo.json': '{"app":"design-picker"}', ['b' + a12 + '.json']: '{"app":"design-picker"}' }; for (const f in others) put(path.join(D, f), others[f]);
    const own = ['cccccccccccc.json', 'cccccccccccc.cancel.json', 'cccccccccccc.json.99']; for (const f of own) put(path.join(D, f), '{"app":"design-picker"}'); fs.mkdirSync(path.join(D, 'dddddddddddd.json'));
    const p = await run(['open'], { env }); await run(['cancel', p.session], { env }); const left = fs.readdirSync(D);
    ok(Object.keys(others).every(f => left.includes(f) && fs.readFileSync(path.join(D, f), 'utf8') === others[f]) && left.includes('dddddddddddd.json'), '一時フォルダの掃除は、名前の似たほかのファイルを消さない', left); ok(!own.some(f => left.includes(f)), '自分の古い記録は片づける', left);
    ok((await run(['cancel', a12], { env })).status === 'error' && fs.readFileSync(path.join(D, a12 + '.cancel.json'), 'utf8') === '', '自分の作っていない番号は取り消せず、何も書かない');
    const f = path.join(H, 'seen.json'), foreign = ['{"name":"ほかの道具の設定"}', 'ただのメモ']; for (const t of foreign) { fs.writeFileSync(f, t); fs.writeFileSync(f + '.lock', 'ほかの鍵'); fs.utimesSync(f + '.lock', old, old); const r = await run(['random', '--kind', 'ui'], { env }), g = await run(['forget'], { env }); ok(r.status === 'picked' && g.status === 'forgotten' && fs.readFileSync(f, 'utf8') === t && fs.readFileSync(f + '.lock', 'utf8') === 'ほかの鍵', '記録の場所に、同じ名前のほかのファイルがあっても、書き換えも削除もしない', [r.status, g.status]); }
    const to = path.join(T, '資料'); fs.mkdirSync(to); fs.writeFileSync(path.join(to, 'メモ.txt'), 'x'); ok((await run([one.id, to], { env, script: 'start.mjs' })).status === 'error' && fs.readdirSync(to).join() === 'メモ.txt', '何か入っているフォルダには写さず、中も変えない');
  },
  async () => { // ほかの人も使うPC：一時フォルダを先に作られていたら
    if (!process.getuid) return console.log('  （Windows の一時フォルダは人ごとに分かれているので、持ち主の試験は飛ばした）');
    const t2 = path.join(tmp, 't2'); fs.mkdirSync(t2); const env = { TMPDIR: t2 }, a = await run(['open'], { env }), dir = path.join(t2, fs.readdirSync(t2).find(f => f.startsWith('design-picker-'))); await run(['cancel', a.session], { env });
    ok((fs.statSync(dir).mode & 0o077) === 0, '一時フォルダは、ほかの人から読めない');
    fs.chmodSync(dir, 0o777); const b = await run(['open'], { env }); await run(['cancel', b.session], { env }); ok((fs.statSync(dir).mode & 0o077) === 0, '緩んでいた権限は締め直す');
    fs.renameSync(dir, dir + '-x'); fs.symlinkSync(dir + '-x', dir); const c = await run(['open'], { env }); ok(c.status === 'error', '一時フォルダが近道にすり替えられていたら、開かない', c);
  },
];
await pool(jobs, 4, ok);
ok(!fs.readdirSync(skill).some(f => /seen/.test(f)), 'スキルのフォルダの中には、記録を書かない');
finish(); await clean(); process.exit(failed() ? 1 : 0);
