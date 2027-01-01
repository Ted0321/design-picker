// 2択の道具（この ab/ の中）が共通で使うもの。外の部品は使わない
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const HERE = path.dirname(fileURLToPath(import.meta.url)), SKILL = path.join(HERE, '..'), SCREEN = path.join(SKILL, 'screen');
export const slash = p => path.resolve(p).replace(/\\/g, process.platform === 'win32' ? '/' : '\\');
export const say = o => console.log(JSON.stringify(o, null, 2));
export const fail = (reason, more = {}) => { say({ status: 'error', reason, ...more }); process.exit(2); };
export const sleep = ms => new Promise(r => setTimeout(r, ms));
// 見本は、同じスキルの中の picker/ から読むだけ。ほかの場所は探さない
export const PICKER = path.join(SKILL, '..', 'picker');
export function designs(kind) {
  const f = path.join(PICKER, 'data.js'); if (!fs.existsSync(f)) fail('見本が見つからない。design-picker のスキルを入れ直す：' + slash(PICKER));
  const w = {}; new Function('window', fs.readFileSync(f, 'utf8'))(w); return w.DESIGNS.filter(d => !kind || d.kind === kind);
}
export const thumbOf = (d, t) => path.join(PICKER, 'designs', d.folder, t.thumb);
export { findChrome } from '../../scripts/lib.mjs'; // 探し方は、撮影の道具と同じ
