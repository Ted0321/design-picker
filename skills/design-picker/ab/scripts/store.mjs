// 2択の途中の答えと、見本の表。画面（serve.mjs）、チャット（chat.mjs）、命令（ab.mjs）が共通で使う
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { CODEX, PICKER, SCREEN, SKILL, designs, slash, fail } from './lib.mjs';
const APP = 'design-picker-nitaku', nap = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
export const ME = slash(path.join(SKILL, 'scripts', 'ab.mjs')), NODE = `node "${ME}"`;
// 答えは、選ぶ画面の記録と同じ場所（使う人のフォルダの .design-picker）に置く。スキルを入れ直しても続きから聞ける。書けない環境では一時フォルダ。
// Codex では、命令ごとに囲いの中と外が入れ替わり、使う人の名前も、書ける場所も変わる。どちらからも読み書きできる一時フォルダに、初めから置く
const own = d => { try { fs.mkdirSync(d, { recursive: true, mode: 0o700 }); const st = fs.lstatSync(d); if (!st.isDirectory() || process.getuid && st.uid !== process.getuid()) return false; const t = path.join(d, `.try-${process.pid}-${crypto.randomBytes(3).toString('hex')}`); fs.writeFileSync(t, '', { flag: 'wx' }); fs.unlinkSync(t); return true; } catch { return false; } };
export const [DIR, OTHER] = (() => {
  let who = 'user'; try { who = path.basename(os.homedir()).replace(/[^\w-]/g, '_') || who; } catch {} let home; try { home = process.env.DESIGN_PICKER_HOME || path.join(os.homedir(), '.design-picker'); } catch {}
  const all = [home && path.join(home, 'nitaku'), path.join(os.tmpdir(), 'design-picker-nitaku-' + who)].filter(Boolean); if (CODEX) all.reverse(); const d = all.find(own) || fail('途中の答えを置く場所に書けない'); return [d, all.filter(o => o !== d)]; })();
export const good = s => /^[0-9a-f]{12}$/.test(s || ''), at = (s, tail) => path.join(spot(s), s + tail);
// 別の場所で始めた session（Claude で始めて Codex で続けるなど）は、その場所のまま続ける
const spots = {}, spot = s => { if (spots[s]) return spots[s]; const has = d => fs.existsSync(path.join(d, s + '.json')); if (has(DIR)) return spots[s] = DIR; const d = good(s) && OTHER.find(has); if (!d) return DIR; if (!own(d)) fail('この session は、囲いの外で始めてある。ここからは書けない', { next: '同じ命令を、囲いの外で動かす許可をもらって動かす' }); return spots[s] = d; };
export const pull = f => { for (let i = 0; i < 8; i++) try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT' && i > 2) return null; nap(); } return null; };
export const push = (f, o) => { const t = f + '.' + process.pid; fs.writeFileSync(t, JSON.stringify(o), { mode: 0o600 }); for (let i = 0; ; i++) try { return fs.renameSync(t, f); } catch (e) { if (i > 20) throw e; nap(); } };
export const read = s => { const o = good(s) && pull(at(s, '.json')); return o?.app === APP ? o : null; }, write = (s, o) => push(at(s, '.json'), { app: APP, ...o });
export const need = s => read(s) || fail('その session はない。open が返した session を指定する（30日で消える）');

// 2択に出す見本。特徴の表にあって、今も入っている物だけ（種類ごとに1つの表）。欠けた見本は、出さないだけで止めない
const nameOf = f => f.id + ':' + f.theme, bank = kind => path.join(SCREEN, kind === 'html' ? 'features.js' : `features-${kind}.js`);
let looks; const look = r => (looks ||= new Map(JSON.parse(fs.readFileSync(path.join(SCREEN, 'look.json'), 'utf8')).map(l => [l.ref, l]))).get(r);
function table(kind) { const g = {}; new Function('globalThis', fs.readFileSync(bank(kind), 'utf8'))(g); const now = new Set(designs(kind).map(d => d.id)); return g.FEATURES.filter(f => now.has(f.id) && fs.existsSync(path.join(PICKER, f.img))).map(f => ({ ...f, grid: look(nameOf(f))?.grid })); }
// 答えは表の中の番号で覚えているので、始めた時の並びで読み直す（間に見本が増えても、答えがずれない）
function features(s) { const by = new Map(table(s.kind).map(f => [nameOf(f), f])), F = s.refs.map(r => by.get(r)); if (F.includes(undefined)) fail('始めた後に見本が入れ替わった。open からやり直す'); return F; }
export const kit = () => { if (!globalThis.taste) new Function(fs.readFileSync(path.join(SCREEN, 'taste.js'), 'utf8'))(); return globalThis; };
export function engine(s) { const T = s.covers ? kit().cup(s.covers.length) : kit().taste(features(s), s.seed, s.kind, s.opts); if (s.seen) T.load(s.seen); return T; }

// 前の回に出した見本を覚え、次の回では避ける（途中でやめた回が続いても、20種ぶんまでさかのぼる）
const RECENT = kind => path.join(DIR, `recent-${kind}.json`), before = kind => { const l = pull(RECENT(kind)); return Array.isArray(l) ? l : []; };
export const remember = (session, s) => { if (!s.covers && s.seen) push(RECENT(s.kind), [{ session, ids: s.seen.given }, ...before(s.kind).filter(r => r.session !== session)].slice(0, 6)); };
const avoid = kind => before(kind).reduce((a, r) => a.length >= 20 ? a : [...a, ...r.ids], []);

// 新しい session を用意し、30日たった物を片付ける
export function begin({ kind, mood, job, seed, covers }) {
  const K = Object.keys(kit().taste.KINDS); if (!K.includes(kind)) fail(`--kind は ${K.join(' か ')}（html は資料、ui は LP、Webサイト、管理画面、アプリ）`);
  const all = designs(kind), moods = [...new Set(all.map(d => d.taste))]; let fit = [];
  if (!covers) { if (kind === 'ui' && !mood) fail('ui では --mood に目的を指定する：' + moods.join('、'), { moods }); if (mood) { fit = all.filter(d => d.taste === mood || d.look === mood).map(d => d.id); if (!fit.length) fail('--mood に使えるのは：' + moods.join('、'), { moods }); } }
  const session = crypto.randomBytes(6).toString('hex'), refs = covers ? undefined : table(kind).map(nameOf); if (refs && new Set(refs.map(r => r.split(':')[0])).size < 32) fail('2択に出せる見本が足りない。SKILL.md の2（見本から選ぶ）に進む');
  for (const f of fs.readdirSync(DIR)) try { const p = path.join(DIR, f); if ((good(f.slice(0, 12)) && /^[.-]/.test(f.slice(12)) || /^look-[0-9a-f]{40}[.-]/.test(f)) && Date.now() - fs.statSync(p).mtimeMs > 30 * 864e5) fs.unlinkSync(p); } catch {}
  return { session, kind, mood, covers, job: (job || '').replace(/\s+/g, ' ').trim().slice(0, 60) || undefined, seed: Number(seed) || crypto.randomInt(1, 2 ** 31), refs, opts: { avoid: covers ? [] : avoid(kind), fit }, answers: [], stage: 'ask', plan: 0 };
}

// 2つの命令が同時に書かないための鍵。取れなければ false
export function hold(s) { const lock = at(s, '.lock'); try { if (Date.now() - fs.statSync(lock).mtimeMs > 10000) fs.unlinkSync(lock); } catch {} try { fs.closeSync(fs.openSync(lock, 'wx')); } catch { return false; } const free = () => { try { fs.unlinkSync(lock); } catch {} }; process.on('exit', free); return free; }
// OK を AI に渡すのは1度だけ。最初に受け取った命令だけが true
export const claim = (s, plan) => { try { fs.closeSync(fs.openSync(at(s, `-go-${plan}`), 'wx')); return true; } catch { return false; } };
// 答えや直しを AI が受け取った印。画面は、これがない間「続けて」を案内する
const mark = s => `-got-${s.stage}-${s.plan}-${s.changes?.length || 0}`; export const take = (id, s) => { try { fs.writeFileSync(at(id, mark(s)), ''); } catch {} }, taken = (id, s) => fs.existsSync(at(id, s.stage === 'ok' ? `-go-${s.plan}` : mark(s)));
// つまみの位置のうち、使えると確かめた段だけを残す
export const tidy = (knobs, pos) => Object.fromEntries(Object.entries(knobs?.use || {}).map(([k, use]) => [k, use.includes(pos?.[k]) ? pos[k] : 0]));

// OKLab を #rrggbb へ
const hex = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return '#' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => Math.round(255 * Math.min(1, Math.max(0, v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055))).toString(16).padStart(2, '0')).join(''); };
// 番号を、見本の名前と画像の場所へ直す
export function cards(s) {
  if (s.covers) return { image: i => s.covers[i], ref: i => i + 1, size: s.covers.length };
  const F = features(s), by = new Map(designs(s.kind).map(d => [d.id, d])), ref = i => F[i].id + (F[i].theme ? ':' + F[i].theme : ''), image = i => slash(path.join(PICKER, F[i].img));
  const full = i => { const d = by.get(F[i].id), more = (k, f) => { const p = path.join(PICKER, 'designs', d.folder, f); return fs.existsSync(p) ? { [k]: slash(p) } : {}; }; return { ref: ref(i), name: F[i].name, image: image(i), ...more('pages', 'pages.webp'), ...more('notes', 'DESIGN.md'), colors: (look(nameOf(F[i]))?.palette || []).slice(0, 5).map(p => `${hex(p)} ${Math.round(p[3] * 100)}%`) }; };
  return { image, ref, full, size: F.length };
}
// 答えの読み取り。提案を書くのに要る物だけ
export function reading(s) {
  const c = cards(s), answers = s.answers.map((a, i) => ({ q: i + 1, left: c.ref(a.left), right: a.right === null ? null : c.ref(a.right), chose: a.chose }));
  if (s.covers) { const w = winner(s); return { answers, winner: w === null ? null : { number: w + 1, image: s.covers[w] } }; }
  const p = engine(s).profile(s.answers); return { summary: p.chips.map(k => (k.maybe ? 'たぶん、' : '') + k.text).join('、') || '不明', taste: p.known, unknown: p.unknown, subjects: p.leads, samples: p.samples.slice(0, 5).map(({ i, ...o }) => ({ ...o, ...c.full(i) })), rejected: answers.filter(a => a.chose === 'neither').flatMap(a => [a.left, a.right]), answers };
}
export const winner = s => s.answers.reduce((b, a) => a.chose === 'neither' ? null : a[a.chose], null);
export const chosen = s => s.answers.filter(a => a.chose !== 'neither').map(a => a[a.chose]);
// 提案に添える「効いた選択」。書かれていなければ、効いた順に3枚
export function whys(s, p) {
  if (!p.why) return engine(s).profile(s.answers).samples.slice(0, 3).map(w => ({ i: w.i, note: `${w.q}回目${w.for.length ? '：' + w.for.slice(0, 2).join('、') : ''}` }));
  return p.why.map(w => { const a = s.answers[w.q - 1]; if (!a || a.chose === 'neither') fail(`why の q: ${w.q} は、選んだ画像がない問い。選んだ問いは ${s.answers.map((a, i) => a.chose === 'neither' ? 0 : i + 1).filter(Boolean).join('、') || 'ない（why を空の [] にする）'}`); return { i: a[a.chose], note: w.note || `${w.q}回目` }; });
}
