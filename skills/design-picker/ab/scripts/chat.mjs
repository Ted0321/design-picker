// 手元のPCの画面が見られない時だけ使う、チャットでの聞き方。1枚のページと番号（page）か、1問ずつ（ask）
import fs from 'node:fs';
import path from 'node:path';
import { slash, fail } from './lib.mjs';
import { DIR, kit, write, engine, cards, remember, hold } from './store.mjs';
import { CSS, card } from './proposal.mjs';
const SIDES = ['neither', 'left', 'right'], esc = t => String(t).replace(/[&<>"]/g, x => `&#${x.charCodeAt(0)};`);
const close = s => { const all = s.answers.length >= engine(s).rounds; s.stage = !all ? 'ask' : s.covers ? 'ok' : 'think'; };
export function place(session, s, dir) { s.chat = { dir: path.resolve(dir || path.join(DIR, session)), turn: 0 }; fs.mkdirSync(s.chat.dir, { recursive: true }); }

// ---- 1問ずつ。答えのたびに、2枚を並べた HTML と画像を作業場所に置く ----
const WORDS = { A: 'left', 左: 'left', B: 'right', 右: 'right', N: 'neither', どちらもちがう: 'neither', これもちがう: 'neither' };
export function turn(session, s) {
  const T = engine(s), c = s.chat, h = s.answers, p = T.next(h), { image } = cards(s); c.turn++; close(s); if (!p) { c.now = undefined; return write(session, s); }
  T.show(p, h); s.seen = T.save(); remember(session, s); const n = h.length + 1, one = p.right === null, name = `nitaku-${session}-${c.turn}`, images = {}; // 名前は毎回変える（同じ名前だと、前の画像が出たままになる）
  const cell = (i, l) => { const from = image(i); if (!fs.existsSync(from)) fail('画像がない：' + from + '。戻してから、同じ答えをもう一度渡す'); const to = name + l + path.extname(from).toLowerCase(); fs.copyFileSync(from, path.join(c.dir, to)); images[l] = slash(path.join(c.dir, to)); return `<figure><img src="${to}" alt="${l}の画像"><b>${l}</b></figure>`; };
  const body = cell(p.left, 'A') + (one ? '' : cell(p.right, 'B')), html = path.join(c.dir, name + '.html');
  fs.writeFileSync(html, `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${n}問目</title><style>body{margin:0;padding:12px;font-family:var(--font-sans,system-ui,sans-serif);background:var(--background,#fff)}main{display:grid;grid-template-columns:${one ? '1fr' : '1fr 1fr'};gap:12px;max-width:${one ? 760 : 1200}px;margin:auto}figure{margin:0;position:relative}img{width:100%;aspect-ratio:16/9;object-fit:contain;display:block;border-radius:12px;outline:1px solid var(--border,#ddd)}b{position:absolute;left:-4px;top:-4px;width:46px;height:46px;display:grid;place-items:center;font-size:26px;border-radius:50%;background:#fff;color:#111;box-shadow:0 2px 10px #0006}@media(max-width:560px){main{grid-template-columns:1fr}}</style><main>${body}</main></html>\n`);
  c.now = { q: n, of: T.rounds, question: one ? 'こちらは？' : s.covers ? 'どっちで作る？' : 'どっちが好き？', choices: [...(one ? ['A', 'これもちがう'] : ['A', 'B', 'どちらもちがう']), ...(n > 1 ? ['1つ戻る'] : [])], html: slash(html), images }; write(session, s);
}

// ---- 全部の問いを1枚のページにして、最後に出る番号を1つ送ってもらう ----
// チャットのページは、手元の画像が32枚、合わせて16MBまで。画像を使うとスクリプトは動かない。そこで、分かれ道を全部先に作り、CSS だけで進める
// 番号：1問に1桁の3進数を、10進にした物。どちらもちがう0、A1、B2。表紙の比較も同じ
const LIMIT = { images: 32, bytes: 16e6 };
// 問いごとの [{ left, right, asked, on }]。on は、その2枚を出す時の前の答えの形（A B N、a は B ではない、* どれでも）を並べた物
function routes(s) {
  if (!s.covers) { const Q = engine(s).plan(); if (!Q) fail('2択に出せる見本が足りない。SKILL.md の2（見本から選ぶ）に進む'); return Q.map(q => q.map(({ when, ...p }) => ({ ...p, on: [when.replace(/L/g, 'a').replace(/R/g, 'B')] }))); }
  const T = kit().cup(s.covers.length), Q = []; let ways = [{ on: '', h: [] }];
  for (let n = 0; n < T.rounds; n++) { const by = new Map(), more = []; for (const { on, h } of ways) { const p = T.next(h), k = `${p.left},${p.right}`; by.set(k, { ...p, on: [...(by.get(k)?.on || []), on] }); for (const [d, c] of [['N', 'neither'], ['A', 'left'], ['B', 'right']]) if (c !== 'right' || p.right !== null) more.push({ on: on + d, h: [...h, { ...p, chose: c }] }); } Q.push([...by.values()]); ways = more; }
  return Q;
}
const HIT = { A: i => `#a${i}:checked`, B: i => `#b${i}:checked`, N: i => `#x${i}:checked`, a: i => `#b${i}:not(:checked)` };
const css = (on, tail = '') => [...on].map((c, i) => c === '*' ? '' : HIT[c](i + 1) + '~').join('') + tail; // 入力欄の並び（1問ごとに a b x r）と同じ順に書く
const follow = (Q, sides) => sides.reduce((h, chose, n) => { const v = Q[n].find(v => v.on.some(on => [...on].every((c, i) => c === '*' || (c === 'a' ? h[i].chose !== 'right' : { A: 'left', B: 'right', N: 'neither' }[c] === h[i].chose)))), { on, ...p } = v; return chose === 'right' && p.right === null ? fail('その番号は、このページでは出ない') : [...h, { ...p, chose }]; }, []);
export function paper(session, s, whole) {
  const Q = routes(s), c = s.chat, { image, ref } = cards(s), N = Q.length, name = `nitaku-${session}`, html = path.join(c.dir, name + '.html');
  const used = [...new Set(Q.flat().flatMap(v => [v.left, v.right]).filter(i => i !== null))], from = used.map(image), gone = from.filter(f => !fs.existsSync(f)); if (gone.length) fail('画像がない：' + gone.join('、'));
  const bytes = from.reduce((t, f) => t + fs.statSync(f).size, 0); if (used.length > LIMIT.images || bytes > LIMIT.bytes) fail(`画像が多すぎて1枚のページに入らない（${used.length}枚、${(bytes / 1e6).toFixed(1)}MB。上限は${LIMIT.images}枚、16MB）。画像を webp で撮り直すか、ask で1問ずつ聞く`);
  const src = new Map(used.map((i, k) => { const e = path.extname(from[k]).toLowerCase(), to = `${name}-${k + 1}${e}`; if (whole) return [i, `data:image/${e === '.jpg' ? 'jpeg' : e.slice(1)};base64,${fs.readFileSync(from[k]).toString('base64')}`]; fs.copyFileSync(from[k], path.join(c.dir, to)); return [i, to]; })); // whole：画像を中に入れて、HTML 1つだけで見られるようにする
  c.page = Q; if (!s.covers) { s.seen = { shown: [], given: [...new Set(used.map(i => ref(i).split(':')[0]))] }; remember(session, s); } let rules = '', ends = '';
  Q.forEach((q, n) => { const w = 3 ** (N - 1 - n), at = `#r${n + 1}:checked~main `; rules += `#a${n + 1}:checked{counter-increment:n ${w}}#b${n + 1}:checked{counter-increment:n ${2 * w}}` + q.map((v, k) => v.on.map(on => css(on, `${n ? `#r${n}:not(:checked)~` : ''}${at}.q${n + 1}-${k}`)).join() + '{display:block}').join(''); });
  if (s.covers) { // 終わりの画面に、選んだ表紙を出す
    const says = new Map(); for (let i = 0; i < 3 ** N; i++) { const on = i.toString(3).padStart(N, '0').replace(/./g, x => 'NAB'[x]), best = [...on].reduce((b, x, n) => { const v = b && Q[n].find(v => v.on.includes(on.slice(0, n))); return !v || x === 'B' && v.right === null ? null : { i: x === 'N' ? null : v[x === 'A' ? 'left' : 'right'] }; }, {}); if (best) says.set(best.i, [...(says.get(best.i) || []), on]); }
    let k = 0; for (const [i, ons] of says) { rules += ons.map(on => css(on, `main .e${k}`)).join() + '{display:block}'; ends += `<div class="won e${k++}">${i === null ? 'どれもちがいました' : `<img src="${src.get(i)}" alt="選んだ表紙">`}</div>`; } }
  const pic = (id, i, l) => `<label class="p" for="${id}"><img src="${src.get(i)}" alt="${l}の画像"></label>`;
  fs.writeFileSync(html, `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>どっちが好き？</title><style>
body{margin:0;padding:14px;counter-reset:n;font-family:var(--font-sans,system-ui,sans-serif);background:var(--background,#fff);color:var(--foreground,#171717)}
input{position:absolute;opacity:0;pointer-events:none}main{max-width:1200px;margin:auto}.c,.end,.won{display:none}
.dots{display:flex;gap:6px;margin-bottom:14px}.dots i{flex:1;height:4px;border-radius:2px;background:var(--border,#ddd)}.dots .on{background:var(--foreground,#171717)}
h2{font-size:17px;margin:0 0 12px}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.one{max-width:760px}
.p{display:block;cursor:pointer;border-radius:14px;outline:1px solid var(--border,#ddd);overflow:hidden;transition:transform .15s}.p:active{transform:scale(.98)}.p img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block}@media(hover:hover){.p:hover{outline:4px solid var(--ring,#2563eb);transform:translateY(-3px)}}
@media(max-width:560px){.two{grid-template-columns:1fr}}
.sub{display:flex;justify-content:space-between;margin-top:10px}.sub label,.end>label{padding:12px 0;cursor:pointer;color:var(--muted-foreground,#666);font-size:15px}
.won{margin:0 0 20px;font-weight:700}.won img{width:100%;max-width:520px;border-radius:14px}
.num{margin:0 0 6px}.num::before{content:counter(n);font-size:76px;font-weight:800;line-height:1.1}
${rules}${Q.map((_, n) => `#r${n + 1}:not(:checked)~`).join('')}main .end{display:block}
</style>${Q.map((_, n) => ['a', 'b', 'x', 'r'].map(x => `<input type="radio" name="q${n + 1}" id="${x}${n + 1}"${x === 'r' ? ' checked' : ''}>`).join('')).join('')}<main>${Q.map((q, n) => q.map((v, j) => `<section class="c q${n + 1}-${j}"><div class="dots" role="img" aria-label="${N}問中${n + 1}問目">${Q.map((_, i) => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</div><h2>${v.right === null ? 'こちらは？ よければ画像を押してください' : s.covers ? '作りたいほうの画像を押してください' : '好きなほうの画像を押してください'}</h2><div class="${v.right === null ? 'one' : 'two'}">${pic('a' + (n + 1), v.left, 'A')}${v.right === null ? '' : pic('b' + (n + 1), v.right, 'B')}</div><div class="sub">${n ? `<label for="r${n}">1つ戻る</label>` : '<span></span>'}<label for="x${n + 1}">${v.right === null ? 'これもちがう' : 'どちらもちがう'}</label></div></section>`).join('')).join('')}<section class="end">${s.covers ? '<h2>選んだ表紙</h2>' + ends : ''}<h2>この番号を、チャットに送ってください</h2><p class="num"></p><label for="r${N}">1つ戻る</label></section></main></html>\n`);
  c.now = { question: '最後に出る番号を送ってください', numbers: `0〜${3 ** N - 1}`, of: N, html: slash(html), images: used.length, bytes }; write(session, s);
}

export function answer(session, s, word = '', q) {
  // 同じ答えの送り直しや同時の送信で、見せていない問いに答えが入らないようにする
  if (!hold(session)) fail('前の答えを受け取っている途中。result で今の問いを確かめる');
  const c = s.chat, w = word.normalize('NFKC').trim().replace(/^[abn]$/i, x => x.toUpperCase());
  if (c.page) { const N = c.page.length; if (!/^\d+$/.test(w) || +w >= 3 ** N) fail(`ページの最後に出た番号（0〜${3 ** N - 1}）を渡す。直す時は、ページで戻って出た新しい番号を渡す`); s.answers = follow(c.page, [...(+w).toString(3).padStart(N, '0')].map(x => SIDES[x])); if (c.number !== +w) Object.assign(s, { proposal: undefined, old: undefined }); c.number = +w; close(s); return write(session, s); }
  if (/^(back|戻る|1つ戻る)$/.test(w)) { if (!s.answers.length) fail('最初の問いなので、戻れない'); s.answers.pop(); return turn(session, s); }
  if (q !== undefined && +q !== s.answers.length + 1) fail(`${q}問目の答えは受け取り済みか、まだ出していない。result で今の問いを確かめる`);
  const chose = WORDS[w]; if (!chose) fail('答えは A、B、N（どちらもちがう）、back（1つ戻る）のどれか'); const p = engine(s).next(s.answers); if (!p) fail('もう全部答えている。直すなら back'); if (chose === 'right' && p.right === null) fail('この問いは1枚だけ。A か N で答える');
  s.answers.push({ ...p, chose }); turn(session, s);
}

// ---- 提案を、チャットに出せる1つの HTML にする（スクリプトなし。絵は中に入れる） ----
export function sheet(session, s, mock) {
  const { image } = cards(s), data = f => `data:image/${path.extname(f).slice(1).replace('jpg', 'jpeg').replace('svg', 'svg+xml')};base64,${fs.readFileSync(f).toString('base64')}`, html = path.join(s.chat.dir, `nitaku-${session}-plan-${s.plan}.html`), pic = s.picture || (s.proposal.mockAs === '.html' ? null : mock);
  fs.writeFileSync(html, `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>こういう感じで作ります</title><style>body{margin:0;padding:14px;font:16px/1.6 var(--font-sans,system-ui,sans-serif);background:var(--background,#fff);color:var(--foreground,#171717);--line:var(--border,#ddd);--sub:var(--muted-foreground,#666)}h1{font-size:20px;margin:0 0 14px}main{max-width:1200px;margin:auto}${CSS}</style><main><h1>こういう感じで作ります</h1>${card(s.proposal, { why: s.why.map(w => ({ src: data(image(w.i)), note: w.note })), old: s.old, mock: pic ? `<img src="${data(pic)}" alt="完成予想図">` : '絵を撮れませんでした' })}</main></html>\n`);
  return slash(html);
}

// ---- 提案をチャットにも出すための、絵と文 ----
export function talk(session, s, { closed, picture, moved } = {}) {
  const lead = s.proposal.direction.trim().replace(/[。．.]+$/, ''), ask = 'OK なら作り始めます。違う所は一言ください。', knobs = Object.keys(s.knobs?.use || {}).length;
  return { image: picture ? slash(picture) : null, say: (closed ? `提案の画面が閉じたので、ここで続けます。${moved?.length ? `つまみは動かした所（${moved.join('、')}）のままです。` : ''}` : '') + `「${lead}」で作ります。${ask}${!closed && knobs ? '画面のつまみで、その場で見た目を変えることもできます。' : ''}` };
}
