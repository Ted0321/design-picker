// pick.mjs、start.mjs、leftover.mjs が共通で使うもの
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ファイルを1つ消す。無ければ何もしない。fs.rmSync は使わない（Windows の Node 24 は、日本語を含む場所で落ちる）
export const drop = f => { try { fs.unlinkSync(f); } catch (e) { if (e.code !== 'ENOENT') throw e; } };
export const PICKER = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'picker');
export const slash = p => process.platform === 'win32' ? path.resolve(p).replace(/\\/g, '/') : path.resolve(p);
export const say = o => console.log(JSON.stringify(o, null, 2));
export const fail = (reason, more = {}) => { say({ status: 'error', reason, ...more }); process.exit(2); };

export function designs() {
  const window = {}; new Function('window', fs.readFileSync(path.join(PICKER, 'data.js'), 'utf8'))(window); return window.DESIGNS;
}
export async function dealer() { if (!globalThis.dealer) new Function(fs.readFileSync(path.join(PICKER, 'deal.js'), 'utf8'))(); return globalThis.dealer; }

// "broadside:a" の形を { d, theme } にする
export function parse(ref) {
  const [id, t = ''] = String(ref || '').split(':'), d = designs().find(x => x.id === id), theme = d && d.themes.find(x => x.id === t);
  return theme ? { d, theme } : null;
}
export function picked(d, theme, how) {
  const at = path.join(PICKER, 'designs', d.folder), quote = s => `"${s}"`;
  return { status: 'picked', how, id: d.id, name: d.name, kind: d.kind, taste: d.taste, theme: { id: theme.id, name: theme.name }, folder: slash(at), thumb: slash(path.join(at, theme.thumb)), pages: slash(path.join(at, 'pages.webp')), source: d.source,
    next: `node ${quote(slash(path.join(path.dirname(fileURLToPath(import.meta.url)), 'start.mjs')))} ${d.id}${theme.id ? ':' + theme.id : ''} <作る場所>` };
}

// Codex の囲いの中では、使う人の名前が CodexSandbox… に変わる。中と外で同じ場所になるよう、その時はフォルダの名前を使う
let who = 'user'; try { who = os.userInfo().username; } catch {} export const BOXED = /^CodexSandbox/i.test(who) || process.platform === 'darwin' && !!process.env.CODEX_SANDBOX; try { if (BOXED) who = path.basename(os.homedir()); } catch {} who = String(who).replace(/[^\w-]/g, '_');
export const TEMP = path.join(os.tmpdir(), 'design-picker-' + who);
// 一時フォルダには、選ぶ画面の番地と結果を置く。ほかの人も使うPCで、先に同じ名前の場所を作られていたら使わない
export function tempDir() {
  fs.mkdirSync(TEMP, { recursive: true, mode: 0o700 });
  const s = fs.lstatSync(TEMP); if (!s.isDirectory()) throw Error(`一時フォルダが本物のフォルダではない：${TEMP}`);
  if (process.getuid) { if (s.uid !== process.getuid()) throw Error(`一時フォルダの持ち主が違う：${TEMP}`); if (s.mode & 0o077) fs.chmodSync(TEMP, 0o700); }
  return TEMP;
}

// 裏で動かすブラウザ。環境変数 CHROME があれば、それを使う
export function findChrome() {
  const P = process.env, win = [P.PROGRAMFILES, P['PROGRAMFILES(X86)'], P.LOCALAPPDATA].filter(Boolean).flatMap(d => [d + '/Google/Chrome/Application/chrome.exe', d + '/Microsoft/Edge/Application/msedge.exe']);
  const mac = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];
  const linux = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].flatMap(n => ['/usr/bin/', '/usr/local/bin/', '/snap/bin/'].map(d => d + n));
  return [P.CHROME, ...win, ...mac, ...linux].find(f => f && fs.existsSync(f));
}

// ---- 前に出した見本の記録 ----
// 使う人のフォルダの .design-picker/seen.json に置く（スキルを入れ直しても残る）。そこに書けない環境では一時フォルダに置く。
// 読めない、壊れている、書けない、のどれでも選ぶ画面は止めない。記録がないものとして続ける
let home; try { home = process.env.DESIGN_PICKER_HOME || path.join(os.homedir(), '.design-picker'); } catch {}
const PLACES = [home, TEMP].filter(Boolean).map(d => path.join(d, 'seen.json')), obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, arr = x => Array.isArray(x) ? x.filter(v => typeof v === 'string') : [];
const nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms), json = t => { try { return obj(JSON.parse(t)); } catch { return {}; } };
// 同じ名前の、ほかの人のファイルは、読まず、上書きせず、消さない。書きかけや壊れたものでも、記録の項目名があれば自分のもの
const ours = f => { let t; try { if (!fs.lstatSync(f).isFile()) return false; t = fs.readFileSync(f, 'utf8'); } catch (e) { return e.code === 'ENOENT'; } return !t.trim() || /^\s*\{\s*"(recent|used|first|lap)"/.test(t); };
const LOCK = 'design-picker lock'; // 前の版の鍵は空
const stale = f => { try { const s = fs.lstatSync(f); return s.isFile() && s.size < 40 && Date.now() - s.mtimeMs > 3000 && /^(design-picker lock)?$/.test(fs.readFileSync(f, 'utf8')); } catch { return false; } };
export const seen = {
  places: PLACES,
  // 2か所にあれば新しいほう。壊れたものは飛ばす
  read() {
    const got = []; for (const f of PLACES) try { let t; for (let i = 0; ; i++) try { t = fs.readFileSync(f, 'utf8'); break; } catch (e) { if (e.code === 'ENOENT' || e.code === 'EISDIR' || i > 8) throw e; nap(15); } if (ours(f) && Object.keys(json(t)).length) got.push([fs.statSync(f).mtimeMs, t]); } catch {}
    return got.sort((a, b) => b[0] - a[0])[0]?.[1] ?? null;
  },
  // was から now までに増えた分だけを、いまのファイルに足す。同時に2つ開いていても、お互いの分を消さない
  save(was, now) {
    const lock = PLACES[PLACES.length - 1] + '.lock'; let held = false;
    try { fs.mkdirSync(path.dirname(lock), { recursive: true, mode: 0o700 }); } catch {}
    for (let i = 0; i < 100 && !held; i++) try { fs.writeFileSync(lock, LOCK, { flag: 'wx', mode: 0o600 }); held = true; } catch { try { if (stale(lock)) drop(lock); } catch {} nap(15); }
    try {
      const a = json(was), b = json(now), m = json(seen.read()), out = { recent: obj(m.recent), used: obj(m.used), first: obj(m.first), lap: obj(m.lap) };
      for (const [k, v] of Object.entries(obj(b.lap))) { const old = arr(obj(a.lap)[k]), list = arr(v), grew = old.every(x => list.includes(x)); out.lap[k] = grew ? [...new Set([...arr(out.lap[k]), ...list.filter(x => !old.includes(x))])] : list; } // 減っていれば、ひと回りして数え直した
      for (const [k, v] of Object.entries(obj(b.recent))) { const old = arr(obj(a.recent)[k]), list = arr(v); let i = 0; for (let at = -1; i < list.length && (at = old.indexOf(list[i], at + 1)) >= 0;) i++; const add = list.slice(i); /* 前と同じ順で残っている頭の部分より後ろが、足された分（前に出たものがまた出て、後ろへ移ったものも含む） */ out.recent[k] = [...arr(out.recent[k]).filter(x => !add.includes(x)), ...add].slice(-Math.max(list.length, arr(out.recent[k]).length)); }
      for (const [k, v] of Object.entries(obj(b.used))) if (JSON.stringify(v) !== JSON.stringify(obj(a.used)[k])) out.used[k] = arr(v);
      Object.assign(out.first, obj(b.first));
      for (const f of PLACES) try { if (!ours(f)) continue; fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 }); const t = `${f}.${process.pid}-${Math.random().toString(36).slice(2, 10)}`; fs.writeFileSync(t, JSON.stringify(out), { flag: 'wx', mode: 0o600 }); // Windows では、ほかが読んでいる一瞬だけ置き換えを拒まれる。それを「書けない場所」と取り違えないよう、少し待ってやり直す
        for (let i = 0; ; i++) try { fs.renameSync(t, f); break; } catch (e) { if (i > 20 || fs.existsSync(f) && fs.statSync(f).isDirectory()) { drop(t); throw e; } nap(20); }
        return true; } catch {}
      return false;
    } catch { return false; } finally { if (held) try { drop(lock); } catch {} }
  },
  store() { let was = seen.read(); return { getItem: () => was, setItem: (_, now) => { seen.save(was, now); was = now; } }; },
  forget() { let n = 0; for (const f of PLACES) if (fs.existsSync(f) && ours(f)) { drop(f); n++; } return n; },
};
