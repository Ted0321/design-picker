#!/usr/bin/env node
// 2枚のうち好きなほうを10回押してもらい、好みを読み、提案を見せて OK をもらう。結果はいつも JSON で標準出力に出す。外の部品は使わない（Node 22 以上）
const HELP = `使い方
  node ab.mjs open --kind html|ui [--mood 目的] [--for 作業の名前] [--limit 1800]   2択の画面を開いて、すぐ戻る。ui では --mood が要る（アプリ・管理画面 か Webサイト）
  node ab.mjs result <session> [--wait 45]       次にすることが届くまで待つ。まだなら status: waiting
  node ab.mjs check 提案.json                    出す前に、完成予想図を撮り、使えるつまみを確かめる
  node ab.mjs propose <session> 提案.json         提案を同じ画面に出し、チャットに出す絵と文を返す。直した提案も同じ命令
  node ab.mjs reply <session> ok                 チャットで OK と言われた。画面にも伝わる
  node ab.mjs reply <session> change "ひとこと" [--parts colors,type]   チャットで直しを言われた
  node ab.mjs resume <session>                   閉じた、時間切れ、止まった画面を、続きから開く
  node ab.mjs cancel <session>                   取り消して画面を終える
  node ab.mjs covers a.png b.png c.png [--for 作業の名前]   頼まれた時だけ。表紙の案を2枚ずつ比べて1つに決める画面を開く
このPCの画面を見られない人（スマホなど）だけ
  node ab.mjs page --kind html|ui [--mood 目的] [--for 名前] [--dir 置く場所] [--one-file]   10問を1枚のページにする。画像を渡すと表紙の比較になる
  node ab.mjs answer <session> <番号>             ページの最後に出た番号を渡す
  node ab.mjs ask …（page と同じ）、answer <session> A|B|N|back [--q 問いの番号]   ページも出せない時に、1問ずつ聞く
status: open / waiting / answered / revise / approved / started / shown / picked / none / closed / timeout / cancelled / error`;
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { BOXED, CODEX, SKILL, slash, say, fail, findChrome, guard, sleep, step } from './lib.mjs';
import { DIR, ME, NODE, at, begin, claim, hold, need, pull, push, read, reading, take, tidy, whys, write } from './store.mjs';
import { KNOBS, examine, portrait, rough } from './look.mjs';
import { PARTS, check } from './proposal.mjs';
import { serve } from './serve.mjs';
import { answer, paper, place, sheet, talk, turn } from './chat.mjs';
guard('もう一度だけ同じ命令を動かす。また止まるなら reason を伝え、SKILL.md の2（見本から選ぶ）に替えるかを聞く。答えは残っている');
const [cmd = 'help', ...rest] = process.argv.slice(2), FLAGS = ['--one-file'], opt = (n, d) => { const i = rest.indexOf('--' + n); return i < 0 ? d : rest[i + 1]; }, args = rest.filter((x, i) => !x.startsWith('--') && !(i && rest[i - 1].startsWith('--') && !FLAGS.includes(rest[i - 1])));
const seconds = (n, d) => { const v = Number(opt(n, d)); if (!(v >= 0)) fail(`--${n} は秒数で指定する`); return Math.min(v, 14400); };
const images = a => { const f = a.map(slash); if (f.length < 2 || f.length > 6) fail('表紙の画像を2〜6枚指定する'); const bad = f.filter(a => !/\.(png|jpe?g|webp)$/i.test(a) || !fs.existsSync(a)); if (bad.length) fail('画像がない：' + bad.join('、')); return f; };
const fresh = covers => begin({ kind: opt('kind', covers ? 'html' : undefined), mood: opt('mood'), job: opt('for'), seed: opt('seed'), covers });
const wait = s => `${NODE} result ${s} --wait 540`;

// ---- 画面を開く ----
// 普段のブラウザで開く。環境変数 DESIGN_PICKER_BROWSER に JSON の配列で命令を入れると、それを使う（例：["firefox"]）
async function browse(url) {
  let c; try { c = JSON.parse(process.env.DESIGN_PICKER_BROWSER); } catch {}
  if (!Array.isArray(c) && BOXED) return false; // 囲いの中からは、開けたように見えても開かない
  c = Array.isArray(c) ? c : process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler'] : process.platform === 'darwin' ? ['open'] : ['xdg-open'];
  return new Promise(done => { const p = spawn(c[0], [...c.slice(1), url], { detached: true, stdio: 'ignore', windowsHide: true }); p.once('error', () => done(false)); p.once('exit', code => done(!code && 'browser')); setTimeout(() => done('browser'), 1500); p.unref(); });
}
// 画面を出す処理が動いているか。混んでいて返事が遅いだけなら、止まったとはみなさず聞き直す
const lives = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const up = async (s, stay = '') => { for (let i = 0; s.pid && i < 4; i++) try { return (await fetch(s.url.replace('index.html', 'state' + stay), { signal: AbortSignal.timeout(3000) })).ok; } catch { if (!lives(s.pid)) return false; await sleep(150); } return false; };
const joined = async (session, ms) => { let s; for (const till = Date.now() + ms; !(s = read(session)).connected && Date.now() < till;) await sleep(100); return s; };
async function show(session, again) {
  let s = read(session); if (!await up(s, '?stay')) { write(session, { ...s, pid: undefined, url: undefined, connected: false, end: undefined, reason: undefined }); for (const t of ['.cancel', '.p.json']) try { fs.unlinkSync(at(session, t)); } catch {}
    spawn(process.execPath, [path.normalize(ME), '_serve', session], { detached: true, stdio: 'ignore', windowsHide: true, cwd: os.tmpdir() }).unref(); for (let i = 0; i < 100 && !(s = read(session))?.url && !s?.end; i++) await sleep(80); if (!s?.url) fail(s?.reason || '画面を出す準備が終わらない'); }
  if (again) s = await joined(session, 2500); let by; if (!s.connected) { by = await browse(s.url); if (by) s = await joined(session, 6000); } // 開いたままの画面があれば、それがつながる。二重に開かない
  say({ status: 'open', session, for: s.job, stage: s.stage, connected: !!s.connected, opened: by || undefined, url: s.url, next: wait(session), ...(s.connected ? {} : { note: (BOXED ? `囲いの中なので、ブラウザを自動では開けない。まだ許可を求めていなければ、囲いの外で ${NODE} resume ${session} を動かす許可を1回だけ求める（画面が開く）。断られたら求め直さず、` : 'まだ画面が開いたと確かめられない。') + '使う人に url を押せるリンクで伝え、同じPCのブラウザで開いてもらう' }), ...(CODEX ? { wait: HOLD } : {}) });
}
// 2択は、提案の絵も、作った物の確かめも Chrome で撮る。足りなければ、始める前に伝える
function able() { const why = +process.versions.node.split('.')[0] < 22 ? `2択には Node.js 22以上が要る（今は ${process.versions.node}）` : !findChrome() ? '2択には Chrome か Edge が要る（見つからない。別の場所にあるなら、環境変数 CHROME に書く）' : ''; if (why) fail(why, { next: `訳を1行で伝え、見本の一覧から選んでもらう（SKILL.md の2）：node "${slash(path.join(SKILL, '..', 'scripts', 'pick.mjs'))}" open --kind ${opt('kind', 'html')}` }); }
async function open(covers) { able(); const { session, ...s } = fresh(covers); write(session, { ...s, limit: seconds('limit', 1800), leave: Number(process.env.AB_LEAVE_MS) || 6000 }); return show(session); }

// ---- 次にすることを返す ----
// Codex は、番を返すと、画面で押されても気づけない
const HOLD = '番を返さない（最後の返事を書かない）。result を動かし、終わらなければ空の write_stdin（yield_time_ms: 300000）で、status が返るまで待ち続ける';
const DO = {
  answered: s => `すぐ提案を書く。references/ab.md の「提案を書く」に沿って JSON と完成予想図を作り、${NODE} propose ${s} 提案.json。使う人には何も聞かない`,
  revise: s => `parts と words の所だけを提案 JSON と mock で直し（knobs.moved なら、knobs.values を mock の :root に写してから）、${NODE} propose ${s} 提案.json。10回のやり直しはさせない`,
  approved: () => 'OK が出た。聞き直さず、すぐ作り始める。色、太さ、飾りの量は knobs.values、見た目は look のとおりにする（つまみで変わっていることがある）。資料は references/new-design.md、UI は references/new-ui.md', started: () => 'この OK は、もう1度渡してある。作っている途中なら何もしない（二重に作らない）。まだ始めていなければ、この内容で始める',
  shut: s => `承認ではない。chat の絵と文をチャットに出して、返事を待つ。OK なら ${NODE} reply ${s} ok、直しなら ${NODE} reply ${s} change "ひとこと"。画面で見たいと言われたら ${NODE} resume ${s}`,
  picked: () => '選ばれた1案で作る', none: () => 'どれもちがった。外れた理由をひとこと聞き、構図と主役を変えた案を作る',
  error: s => `reason を見る。答えは残っている。続ける時は ${NODE} resume ${s}`, off: s => `勝手に開き直さない。続きからでよいかを使う人に聞き、よければ ${NODE} resume ${s}（答えは残っている）` };
const mini = p => { const { mockSum, mockAs, ...o } = p; return o; };
// つまみの位置と、その結果の値。提案の色も、動かした後の値にそろえる
function turned(s) {
  const pos = tidy(s.knobs, s.pos), say = KNOBS.say(pos), base = s.knobs?.base || {}, values = say.length ? KNOBS.at(base, pos) : base, by = Object.fromEntries(Object.entries(base).reverse().map(([k, v]) => [v, values[k]]));
  return { knobs: { moved: say.length > 0, say, pos, values, ...(say.length ? { before: base } : {}) }, proposal: { ...mini(s.proposal), colors: s.proposal.colors.map(c => ({ ...c, hex: by[c.hex.toLowerCase()] || c.hex })) } };
}
// つまみを動かした後の絵。動かしていなければ、提案の絵のまま（絵がまだなければ、ここで撮る）
async function face(session, s) {
  const t = turned(s), mock = at(session, `-mock-${s.plan}${s.proposal.mockAs}`), has = f => f && fs.existsSync(f) ? slash(f) : null; if (!t.knobs.moved && (has(s.picture) || s.proposal.mockAs !== '.html')) return { html: has(mock), image: has(s.picture) || has(mock) };
  const to = at(session, `-final-${s.plan}-${Object.values(t.knobs.pos).join('_') || '0'}`); if (!has(to + '.png')) try { await portrait(mock, t.knobs.pos, to); } catch {} return { html: has(to + '.html'), image: has(to + '.png') };
}
async function status(session, s) {
  const out = (st, o = {}) => ({ status: st, session, for: s.job, kind: s.kind, mood: s.mood, ...o, next: (DO[o.chat && st !== 'shown' ? 'shut' : st] || DO.off)(session) }), last = s.changes?.at(-1);
  if (s.stage === 'ok') { if (s.covers) { const r = reading(s); return out(r.winner ? 'picked' : 'none', r); } const first = claim(session, s.plan), look = await face(session, s); return out(first ? 'approved' : 'started', { plan: s.plan, by: s.by || 'screen', ...turned(s), look, samples: reading(s).samples.slice(0, 3) }); }
  if (s.stage === 'propose' && ['closed', 'timeout', 'error'].includes(s.end)) { const look = await face(session, s), k = turned(s).knobs; return out(s.end, { reason: s.reason, stage: s.stage, plan: s.plan, approved: false, knobs: k, chat: talk(session, s, { closed: true, picture: look.image, moved: k.say }) }); }
  if (s.end) return out(s.end, { reason: s.reason, stage: s.stage, ...(s.answers.length ? { so_far: reading(s) } : {}) });
  if (s.stage === 'think') { const o = out('answered', reading(s)); take(session, s); return o; }
  if (s.stage === 'revise') { take(session, s); return out('revise', { plan: s.plan, by: last.by, parts: last.parts.map(k => ({ key: k, name: PARTS[k] })), words: last.words, ...turned(s), earlier: s.changes.slice(0, -1) }); }
  return null;
}
async function result(session, secs) {
  for (const till = Date.now() + secs * 1000; ;) {
    let s = need(session); const r = await status(session, s); if (r) return r;
    if (s.chat) return { status: 'waiting', session, for: s.job, ...(s.stage === 'propose' ? { stage: 'propose', next: `提案をチャットに出し、返事を待つ。OK なら ${NODE} reply ${session} ok、直しなら ${NODE} reply ${session} change "ひとこと"` } : { ...s.chat.now, next: s.chat.page ? `html をチャットに出し、最後に出る番号を送ってもらう。番号が来たら ${NODE} answer ${session} <番号>` : `html を見せ、choices から選んでもらう。答えは ${NODE} answer ${session} A|B|N --q ${s.chat.now.q}、1つ戻る時は answer ${session} back` }) };
    if (!await up(s, secs ? '?wait' : '')) { await sleep(400); s = read(session); const r = await status(session, s); if (r) return r; if (!await up(s)) { write(session, { ...s, end: 'error', reason: '画面を出していた処理が止められた', pid: undefined, connected: false }); continue; } }
    if (Date.now() >= till) return { status: 'waiting', session, for: s.job, stage: s.stage, q: s.stage === 'ask' ? s.answers.length + 1 : undefined, connected: !!s.connected, url: s.url, left: Math.max(0, Math.round((s.until - Date.now()) / 1000)), next: wait(session), ...(CODEX ? { wait: HOLD } : {}) };
    await sleep(Math.min(250, Math.max(20, till - Date.now())));
  }
}

// ---- 提案を画面へ送る ----
// 提案の JSON と mock を読み、形を確かめる
function draft(file) {
  let p; try { p = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { fail('提案の JSON が読めない：' + e.message); } const bad = check(p); if (bad.length) fail('提案を直す：' + bad.join(' ／ '), { fix: bad });
  const mock = [path.resolve(path.dirname(path.resolve(file)), p.mock), path.resolve(p.mock)].find(f => fs.existsSync(f) && fs.statSync(f).isFile()), as = path.extname(p.mock).toLowerCase(); if (!mock) fail('mock のファイルがない：' + p.mock); if (!['.html', '.svg', '.png', '.webp'].includes(as)) fail('mock は .html .svg .png .webp のどれか'); const data = fs.readFileSync(mock); if (data.length > 8e6) fail('mock が大きすぎる。8MB まで');
  if (as === '.html') { const out = [...data.toString('utf8').matchAll(/<(?:script|img|link|iframe|video|source|image)\b[^>]*?\b(?:src|href)\s*=\s*["']?([^"'\s>]+)/gi)].map(m => m[1]).filter(u => !/^(data:|#|https:\/\/fonts\.(googleapis|gstatic)\.com)/.test(u)); if (out.length) fail('mock は1つの HTML で完結させる（使えるのは Google Fonts だけ）：' + out.slice(0, 5).join('、')); }
  return { p, mock, as, data, sum: crypto.createHash('sha1').update(data).digest('hex') };
}
const LOOK = Number(process.env.AB_LOOK_MS) || 60000; // 絵の点検を切り上げる時間。命令が始まった時から数える（混んだ PC では、始まるまでにも時間がかかる）
// 絵を撮り、つまみを確かめる。同じ mock なら前の結果を使う。撮れなくても、提案は止めない。同じ mock を同時に見る命令と、途中のファイルを取り合わないよう、名前を分ける
async function trial(d) {
  const f = path.join(DIR, `look-${d.sum}`), old = pull(f + '.json'); if (old && fs.existsSync(old.image)) return old;
  const t = Date.now() - performance.now(), look = async () => { const r = await examine(d.mock, `${f}-${process.pid}.png`, Math.max(1, LOOK - (Date.now() - t))); push(f + '.json', r); return r; }; let late; const limit = new Promise((_, no) => { late = setTimeout(() => no(Error(`絵の点検が${Math.round(LOOK / 1000)}秒で終わらない`)), Math.max(1, LOOK - performance.now())); }); // Chrome の起動で止まっていても、時間が来たら先へ進む
  try { return await Promise.race([limit, look().catch(e => { if (Date.now() - t > LOOK / 3) throw e; return look(); })]); } catch (e) { return d.as === '.html' ? rough(d.data.toString('utf8'), e) : { image: null, use: {}, off: { all: '完成予想図が HTML でないので、つまみは出ない' } }; } finally { clearTimeout(late); }
}
const report = r => ({ show: Object.keys(r.use).map(k => KNOBS.AXES[k].name), off: Object.fromEntries(Object.entries(r.off || {}).map(([k, v]) => [KNOBS.AXES[k]?.name || 'つまみ', v])), notes: r.notes?.length ? r.notes : undefined });
// 同時に書かないための鍵を取る
const lock = async session => { for (let i = 0; i < 60; i++) { const free = hold(session); if (free) return free; await sleep(50); } fail('同時に別の命令が書いている。result で今の様子を確かめる'); };
async function propose(session, file) {
  let s = need(session); if (s.covers) fail('表紙の比較には、提案はない'); if (s.stage === 'ask') fail(`まだ${s.answers.length}回しか答えていない。10回そろってから提案する`); if (s.stage === 'ok') fail('この提案は、もう OK が出ている。作り始める'); if (s.end === 'cancelled') fail('取り消された。続けるなら resume');
  step('命令が動いた'); const d = draft(file), { p, mock, as, data } = d, why = whys(s, p); step('点検を始める'); const seen = await trial(d); step('点検が終わった');
  // 絵を見ている間に、取り消しや OK が来ていることがある。届ける前に、今の様子を読み直す
  const was = s.plan, fresh = () => { s = need(session); if (s.end === 'cancelled') return false; if (s.stage === 'ok' || s.plan !== was) fail('絵を見ている間に、別の提案か OK が来た。result で今の様子を確かめる'); return true; }, off = async () => ({ ...await status(session, s), reason: '絵を見ている間に、取り消された。提案は保存していない' }); if (!fresh()) return off();
  const plan = s.plan + 1, to = at(session, `-mock-${plan}${as}`), next = { plan, stage: 'propose', old: s.proposal, proposal: { ...p, mock: slash(mock), mockAs: as, mockSum: d.sum }, why, knobs: Object.keys(seen.use).length ? { base: seen.base, use: seen.use } : null, pos: {}, picture: null }; fs.writeFileSync(to, data);
  if (seen.image) { next.picture = at(session, `-look-${plan}${path.extname(seen.image)}`); fs.copyFileSync(seen.image, next.picture); }
  const shown = (o, s) => ({ status: 'shown', session, plan, ...o, knobs: report(seen), chat: talk(session, s, { picture: s.picture }) }), also = `chat の絵（image）と文（say）を、今すぐチャットにも出す。絵を出せない所なら文だけ。`;
  if (s.chat) { const free = await lock(session); if (!fresh()) { free(); return off(); } Object.assign(s, next); const html = sheet(session, s, to); write(session, s); free(); return { ...shown({ html }, s), next: `html をチャットに出し、say の文を添えて返事を待つ。OK なら ${NODE} reply ${session} ok、直しなら ${NODE} reply ${session} change "ひとこと"` }; }
  let now = s; if (await up(s)) { step('画面の処理が返事をした'); push(at(session, '.p.json'), next); for (let i = 0; i < 80 && (now = read(session)).plan !== plan && now.end !== 'cancelled'; i++) await sleep(100); if (now.plan !== plan && !fresh()) return off(); if (now.plan !== plan) fail('画面が提案を受け取らなかった。result で今の様子を確かめる'); } else { const free = await lock(session); if (!fresh()) { free(); return off(); } write(session, now = { ...s, ...next, end: s.end || 'closed', connected: false }); free(); } step('届いた');
  return { ...shown({ connected: !!now.connected }, now), ...(CODEX && now.connected ? { wait: HOLD } : {}), next: now.connected ? `${also}そのまま待つ：${wait(session)}。チャットで OK と言われたら ${NODE} reply ${session} ok、直しなら ${NODE} reply ${session} change "ひとこと"` : `${also}画面は閉じている。チャットの返事だけで進められる：OK なら ${NODE} reply ${session} ok、直しなら ${NODE} reply ${session} change "ひとこと"。画面で見たいと言われたら ${NODE} resume ${session}` };
}
// ---- チャットの返事。画面と同じ所へ届け、先に来た方だけを採る ----
async function reply(session, kind, words = '') {
  let s = need(session); kind = { ok: 'ok', OK: 'ok', change: 'change' }[kind] || fail('reply の後は ok か change "ひとこと"'); if (s.covers || !s.proposal) fail('まだ提案を出していない。result で今の様子を確かめる'); if (s.end === 'cancelled') fail('取り消された。続けるなら resume');
  const parts = (opt('parts') || '').split(/[,、\s]+/).filter(Boolean); if (parts.some(k => !PARTS[k])) fail('--parts に使えるのは：' + Object.keys(PARTS).join('、')); words = words.trim().slice(0, 600); if (kind === 'change' && !words && !parts.length) fail('change の後に、言われたことを書く');
  const id = crypto.randomBytes(6).toString('hex'), alone = async () => { let free; for (let i = 0; i < 60 && !(free = hold(session)); i++) await sleep(50); if (!free) fail('同時に別の返事を受け取っている。result で今の様子を確かめる'); s = read(session); const took = s.stage === 'propose'; if (took) write(session, s = { ...s, end: undefined, reason: undefined, ...(kind === 'ok' ? { stage: 'ok', by: 'chat' } : { stage: 'revise', changes: [...(s.changes || []), { plan: s.plan, parts, words, by: 'chat' }] }) }); free(); return took; }; let took;
  if (!s.chat && await up(s)) { push(at(session, '.r.json'), { id, kind, words, parts }); for (let i = 0; i < 80 && (s = read(session)).reply?.id !== id && s.stage !== 'ok' && await up(s); i++) await sleep(100); s = read(session); if (s.reply?.id === id) took = s.reply.took; else { try { fs.unlinkSync(at(session, '.r.json')); } catch {} took = await alone(); } } else took = await alone(); // 渡す間に画面が閉じたら、こちらで受ける
  const r = await status(session, read(session)); if (!r) return { status: 'error', reason: '返事を受け取れなかった。result で今の様子を確かめる' }; if (took) return { ...r, took };
  return { ...r, took, next: r.status === 'revise' ? (kind === 'ok' ? '先に直しが来ている。直した提案を propose してから、もう一度 OK をもらう' : `先に直しが来ている。この「${words}」も合わせて、1度の propose で直す`) : kind === 'change' && /approved|started/.test(r.status) ? `先に OK が出ている。${r.status === 'approved' ? '作り始め、' : ''}「${words}」は、作りながら直す（作り直しを別に始めない）` : r.next };
}
async function cancel(session) {
  const s = need(session); if (s.stage !== 'ok' && !s.end) { if (!s.chat && await up(s)) { fs.writeFileSync(at(session, '.cancel'), ''); for (let i = 0; i < 40 && !read(session).end; i++) await sleep(100); } else { const free = await lock(session); const now = need(session); if (now.stage !== 'ok' && !now.end) write(session, { ...now, end: 'cancelled', pid: undefined, connected: false }); free(); } } return await status(session, read(session));
}

if (cmd === '_serve') serve(rest[0]);
else if (cmd === 'open') await open();
else if (cmd === 'covers') await open(images(args));
else if (cmd === 'page' || cmd === 'ask') { able(); const { session, ...s } = fresh(args.length ? images(args) : undefined); place(session, s, opt('dir')); if (cmd === 'page') paper(session, s, rest.includes('--one-file')); else turn(session, s); say(await result(session, 0)); }
else if (cmd === 'answer') { const s = need(args[0]); if (!s.chat) fail('画面で聞いている session には使えない。page か ask が返した session を指定する'); if (s.end) fail('もう終わっている。続けるなら resume'); answer(args[0], s, args[1], opt('q')); say(await result(args[0], 0)); }
else if (cmd === 'propose') say(await propose(args[0], args[1] || fail('提案の JSON を指定する')));
else if (cmd === 'check') { const d = draft(args[0] || fail('提案の JSON を指定する')), r = await trial(d); say({ status: 'checked', image: r.image && slash(r.image), ends: (r.ends || []).map(slash), knobs: report(r), next: 'image と、つまみを端まで動かした ends を自分の目で見る。off に訳があるつまみは画面に出ない。直せるなら mock を直して、もう一度 check する。よければ propose' }); }
else if (cmd === 'reply') say(await reply(...args));
else if (cmd === 'resume') { const s = need(args[0]); if (s.stage === 'ok') say(await status(args[0], s)); else if (s.chat) { write(args[0], { ...s, end: undefined }); say(await result(args[0], 0)); } else await show(args[0], true); }
else if (cmd === 'cancel') say(await cancel(args[0]));
else if (cmd === 'result') { const r = await result(args[0], seconds('wait', 45)); say(r); if (r.status === 'error') process.exitCode = 2; }
else { console.log(HELP); if (!/help/.test(cmd)) process.exitCode = 2; }
if (cmd !== '_serve') setTimeout(() => process.exit(), 1500).unref(); // 返事を出した後に残り物があっても、1.5秒で必ず終わる
