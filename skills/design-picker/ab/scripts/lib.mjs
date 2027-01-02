// 2択の道具（この ab/ の中）が共通で使うもの。外の部品は使わない
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const HERE = path.dirname(fileURLToPath(import.meta.url)), SKILL = path.join(HERE, '..'), SCREEN = path.join(SKILL, 'screen');
export const slash = p => path.resolve(p).replace(/\\/g, process.platform === 'win32' ? '/' : '\\');
let said = false; export const say = o => { said = true; console.log(JSON.stringify(o, null, 2)); };
export const fail = (reason, more = {}) => { say({ status: 'error', reason, ...more }); process.exit(2); };
// 途中で倒れても、宙に浮いても（終了コード13）、訳の分かる JSON を必ず1つ返す
export function guard(next) {
  const last = why => { if (said) return; said = true; try { fs.writeSync(1, JSON.stringify({ status: 'error', reason: why, next }, null, 2) + '\n'); } catch {} }, fall = e => { last('道具が途中で止まった：' + String(e?.message || e).slice(0, 300)); process.exit(2); };
  process.on('uncaughtException', fall); process.on('unhandledRejection', fall); process.on('exit', code => { if (code === 13) { last('道具が途中で止まった（待っていた相手が、返事をしないまま消えた）'); process.exitCode = 2; } });
}
// 試験が、どこで時間がかかったかを読む。ふだんは何もしない
export const step = what => { if (process.env.AB_STEPS) try { fs.appendFileSync(process.env.AB_STEPS, JSON.stringify({ at: Date.now(), what }) + '\n'); } catch {} };
export const sleep = ms => new Promise(r => setTimeout(r, ms));
// 見本は、同じスキルの中の picker/ から読むだけ。ほかの場所は探さない
export const PICKER = path.join(SKILL, '..', 'picker');
export function designs(kind) {
  const f = path.join(PICKER, 'data.js'); if (!fs.existsSync(f)) fail('見本が見つからない。design-picker のスキルを入れ直す：' + slash(PICKER));
  const w = {}; new Function('window', fs.readFileSync(f, 'utf8'))(w); return w.DESIGNS.filter(d => !kind || d.kind === kind);
}
export const thumbOf = (d, t) => path.join(PICKER, 'designs', d.folder, t.thumb);
export { findChrome } from '../../scripts/lib.mjs'; // 探し方は、撮影の道具と同じ
// Codex から動いているか。BOXED は、その囲い（sandbox）の中か。中では、使う人のフォルダに書けず、ブラウザを開けず、Chrome が自分の囲いを重ねて作れない。CODEX_SANDBOX を見るのは Mac だけ（Windows に残っていても、囲いの中とはみなさない）
const E = process.env; let who = ''; try { who = os.userInfo().username; } catch {}
export const BOXED = /^CodexSandbox/i.test(who) || process.platform === 'darwin' && !!E.CODEX_SANDBOX || process.platform === 'linux' && !!(E.CODEX_THREAD_ID || E.CODEX_CI) && (() => { try { fs.rmdirSync(fs.mkdtempSync(path.join(os.homedir(), '.design-picker-try-'))); return false; } catch { return true; } })();
export const CODEX = BOXED || !!(E.CODEX_THREAD_ID || E.CODEX_CI);
