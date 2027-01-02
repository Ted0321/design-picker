// 2択から提案、OK までの画面を出す側。open が裏で動かす。session の記録を書くのは、動いている間はここだけ
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { SCREEN } from './lib.mjs';
import { read, write, at, pull, cards, engine, remember, winner, chosen, taken, tidy } from './store.mjs';
import { wire } from './look.mjs';
import { PARTS, CSS, card } from './proposal.mjs';
const TYPE = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
// 提案の完成予想図は、描くことと Google Fonts だけを許す
const LOOSE = "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com; img-src data:; script-src 'unsafe-inline'; frame-ancestors 'self'";
export function serve(session) {
  const s = read(session), token = s.token || crypto.randomBytes(24).toString('hex'), wires = new Set(), C = cards(s), T = engine(s); let port, leaving, late, over = false, rev = Date.now(), now, heard = 0, told = 0, cut = 0, grace = 0, since = Date.now(), call = false;
  const keep = o => write(session, Object.assign(s, o)), ring = w => w.write(`event: state\ndata: ${rev}\n\n`), tell = () => { rev++; now = undefined; wires.forEach(ring); };
  const slide = () => { clearTimeout(late); s.until = Date.now() + s.limit * 1000; late = setTimeout(() => end('timeout'), s.limit * 1000); };
  const end = why => { if (over) return; over = true; clearTimeout(leaving); clearTimeout(late); keep({ end: why, pid: undefined, connected: false }); tell(); const t = Date.now(), back = why !== 'closed' && t - cut < 10000 ? 1 : 0; setInterval(() => { if (Date.now() - t > (told < Math.max(wires.size, back) ? 8000 : 1500)) process.exit(0); }, 100); }; // 画面が最後の様子を読むまで待つ（遅い PC でも8秒まで）。線が切れたばかりの画面も、戻ってくるのを待つ
  // 答えを受け取る相手がいなければ、画面で「続けて」を案内する。待っている result は、1秒に何度も様子を聞きに来る
  const alone = () => ['think', 'revise', 'ok'].includes(s.stage) && !s.covers && !taken(session, s) && Date.now() - heard > 2000 && Date.now() > grace;
  const done = () => { if (s.covers) return end(undefined); tell(); clearTimeout(leaving); }; // OK を渡せるまで、画面を残す
  const GRACE = Number(process.env.AB_GRACE_MS ?? 15000); // 提案を出した AI が、次に待ち始めるまでの間
  const away = (ms, wait = () => false) => { clearTimeout(leaving); leaving = setTimeout(() => { if (!wires.size && !wait()) end('closed'); }, ms); };
  const pair = () => { if (s.stage !== 'ask') return null; const p = T.next(s.answers); T.show(p, s.answers); return p; };
  const view = () => { if (now) return now; const p = pair(), o = { rev, stage: s.stage === 'ok' ? 'ok' : s.end || s.stage, n: s.answers.length, of: T.rounds, for: s.job || '', covers: !!s.covers, plan: s.plan, chose: chosen(s), pick: s.covers ? winner(s) : null, call, sent: over };
    if (p) o.pair = { left: p.left, right: p.right }; if (s.stage === 'propose') { const m = s.proposal.mockAs; o.card = card(s.proposal, { why: s.why.map(w => ({ src: 'i/' + w.i, note: w.note })), old: s.old, knobs: Object.keys(s.knobs?.use || {}).length, mock: m === '.html' ? `<iframe src="mock/${s.plan}" sandbox="allow-scripts" title="完成予想図"></iframe>` : `<img src="mock/${s.plan}" alt="完成予想図">` }); o.parts = { ...PARTS, direction: '全体の雰囲気', motion: '動き' }; delete o.parts.avoid; o.knobs = s.knobs; o.pos = tidy(s.knobs, s.pos); }
    return now = o; };
  // 画面からの操作。今の様子と合わない物（連打、古い画面）は受けず、今の様子を返す
  const act = {
    answer: m => { if (s.stage !== 'ask' || m.n !== s.answers.length || !['left', 'right', 'neither'].includes(m.chose)) return false; const p = pair(); if (m.chose === 'right' && p.right === null) return false; const answers = [...s.answers, { ...p, chose: m.chose }]; keep({ answers, seen: T.save(), stage: answers.length < T.rounds ? 'ask' : s.covers ? 'fin' : 'think' }); remember(session, s); return true; },
    back: m => { if (!['ask', 'fin'].includes(s.stage) || !s.answers.length || m.n !== s.answers.length) return false; keep({ answers: s.answers.slice(0, -1), stage: 'ask' }); return true; },
    ok: m => { if (!(s.stage === 'propose' && m.plan === s.plan || s.stage === 'fin')) return false; keep({ stage: 'ok', by: m.by || 'screen', ...(m.pos ? { pos: tidy(s.knobs, m.pos) } : {}) }); return true; },
    knob: m => { if (s.stage !== 'propose' || m.plan !== s.plan) return false; keep({ pos: tidy(s.knobs, m.pos) }); now = undefined; return 'quiet'; }, // 閉じても、動かした見た目を残す
    change: m => { const parts = Array.isArray(m.parts) ? m.parts.filter(k => PARTS[k]) : [], words = String(m.words || '').trim().slice(0, 600); if (s.stage !== 'propose' || m.plan !== s.plan || !parts.length && !words) return false; keep({ stage: 'revise', ...(m.pos ? { pos: tidy(s.knobs, m.pos) } : {}), changes: [...(s.changes || []), { plan: s.plan, parts, words, by: m.by || 'screen' }] }); return true; },
  };
  const no = (res, code, text) => { res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' }); res.end(text); }, json = (res, o, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  const file = (res, f, cache) => { if (!f || !fs.existsSync(f)) return no(res, 404, 'ありません'); const data = fs.readFileSync(f); res.writeHead(200, { 'Content-Type': TYPE[path.extname(f).toLowerCase()], 'Content-Length': data.length, 'Cache-Control': cache ? 'private, max-age=3600' : 'no-store' }); res.end(data); };
  const server = http.createServer(async (req, res) => {
    // 自分あての要求だけを受ける。合言葉は番地の最初に入り、session ごとに変わる
    const [where, ask = ''] = req.url.split('?'), parts = where.split('/'), a = Buffer.from(parts[1] || ''), b = Buffer.from(token);
    if (req.headers.host !== `127.0.0.1:${port}` || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return no(res, 403, '受け付けません');
    const want = parts.slice(2).join('/') || 'index.html'; for (const [k, v] of [['X-Content-Type-Options', 'nosniff'], ['Referrer-Policy', 'no-referrer'], ['Content-Security-Policy', want.startsWith('mock/') ? LOOSE : "frame-ancestors 'none'"]]) res.setHeader(k, v);
    if (req.method === 'POST' && Object.hasOwn(act, want)) {
      if (req.headers.origin !== `http://127.0.0.1:${port}` || !/^application\/json\b/.test(req.headers['content-type'] || '')) return no(res, 403, 'この画面からの送信だけを受け付けます');
      let body = ''; req.on('data', c => { body += c; if (body.length > 2e4) req.destroy(); });
      return req.on('end', () => { let m; try { m = JSON.parse(body); } catch { return no(res, 400, '読めない内容です'); } if (m) delete m.by; const got = !over && m && act[want](m); if (got === 'quiet') { slide(); return json(res, {}); } if (got) { slide(); since = Date.now(); call = alone(); rev++; now = undefined; if (s.stage === 'ok') done(); else wires.forEach(ring); } json(res, view(), got ? 200 : 409); });
    }
    if (req.method !== 'GET') return no(res, 405, '使えない方法です');
    if (want === 'state') { if (ask === 'wait') heard = Date.now(); if (ask === 'stay' && !wires.size && !over) away(30000); if (over && !ask) res.on('finish', () => told++); return json(res, view(), over && ask === 'stay' ? 409 : 200); } // stay：これから開き直すので、閉じずに待つ
    if (want === 'events') { res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' }); res.write('retry: 1000\n\n'); wires.add(res); ring(res); clearTimeout(leaving); if (!s.connected && !over) keep({ connected: true });
      // 線が切れて、しばらく戻らなければ「閉じられた」とみなす。分析や直しの間は、閉じても待つ（開き直せば続きが出る）
      return req.on('close', () => { wires.delete(res); if (wires.size || over) return; cut = Date.now(); keep({ connected: false }); away(s.leave, () => ['think', 'revise'].includes(s.stage)); }); }
    if (want === 'soon') { const p = s.stage === 'ask' && +ask === rev && pair(), next = new Set(); if (p) for (const chose of ['left', 'right', 'neither']) { await new Promise(setImmediate); if (+ask !== rev) break; if (chose === 'right' && p.right === null) continue; const q = T.next([...s.answers, { ...p, chose }]); if (q) for (const i of [q.left, q.right]) if (i !== null) next.add(i); } return json(res, [...next]); }
    if (want === 'index.html') { res.writeHead(200, { 'Content-Type': TYPE['.html'], 'Cache-Control': 'no-store' }); return res.end(fs.readFileSync(path.join(SCREEN, 'index.html'), 'utf8').replace('/*CARD*/', () => CSS).replace('/*KNOBS*/', () => fs.readFileSync(path.join(SCREEN, 'knobs.js'), 'utf8'))); }
    // 配るのは、番号で指した画像と、今の提案の絵だけ。番地に書かれた場所は読まない
    const n = want.match(/^(i|mock)\/(\d{1,4})$/); if (n?.[1] === 'i') return file(res, +n[2] < C.size ? C.image(+n[2]) : null, true); if (n && +n[2] === s.plan && s.proposal?.mockAs === '.html') { const f = at(session, `-mock-${s.plan}.html`); if (!fs.existsSync(f)) return no(res, 404, 'ありません'); res.writeHead(200, { 'Content-Type': TYPE['.html'], 'Cache-Control': 'no-store' }); return res.end(wire(fs.readFileSync(f, 'utf8'))); }
    if (n && +n[2] === s.plan && s.proposal) return file(res, at(session, `-mock-${s.plan}${s.proposal.mockAs}`)); no(res, 404, 'ありません');
  });
  let tries = 0; server.on('error', e => { if (e.code === 'EADDRINUSE' && !tries++) return server.listen(0, '127.0.0.1'); keep({ end: 'error', reason: '画面を出す準備に失敗した：' + e.message }); process.exit(1); });
  server.on('listening', () => { port = server.address().port; slide(); keep({ pid: process.pid, token, port, connected: false, end: undefined, url: `http://127.0.0.1:${port}/${token}/index.html` }); });
  server.listen(s.port || 0, '127.0.0.1'); // 続きから始める時は同じ番地で待つ。開いたままの画面が、そのままつながる
  // 命令の側から届く、提案、取り消し、チャットの返事
  setInterval(() => { if (over) return; if (fs.existsSync(at(session, '.cancel'))) { fs.unlinkSync(at(session, '.cancel')); return end('cancelled'); }
    const r = at(session, '.r.json'), said = fs.existsSync(r) && pull(r); if (said) { fs.unlinkSync(r); const took = ['ok', 'change'].includes(said.kind) && act[said.kind]({ ...said, plan: s.plan, by: 'chat' }); keep({ reply: { id: said.id, took: !!took } }); if (took) { slide(); heard = Date.now(); if (s.stage === 'ok') return end(undefined); tell(); } }
    if (s.stage === 'ok' && taken(session, s)) { call = false; return end(undefined); } if (Date.now() - since > 1000 && alone() !== call) { call = !call; tell(); }
    const f = at(session, '.p.json'), m = fs.existsSync(f) && pull(f); if (!m) return; fs.unlinkSync(f); if (!['think', 'revise', 'propose'].includes(s.stage) || m.plan !== s.plan + 1) return; keep(m); slide(); call = false; grace = Date.now() + GRACE; tell(); if (!wires.size) away(s.leave * 4); }, 250);
}
