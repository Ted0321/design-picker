// 見本1つぶんの、許諾の全文、出典、表示の欠けを探す。build.mjs と tests/repo.mjs が使う。
import fs from 'node:fs';
import path from 'node:path';
import { text } from './lib.mjs';

const flat = s => s.replace(/\s+/g, ' ');
const FULL = {
  MIT: s => /Permission is hereby granted, free of charge/.test(s) && /The above copyright notice and this permission notice shall be included/.test(s) && /THE SOFTWARE IS PROVIDED "AS IS"/.test(s) && /DEALINGS IN THE SOFTWARE\./.test(s),
  'Apache-2.0': s => /Apache License Version 2\.0, January 2004/.test(s) && /TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION/.test(s) && /9\. Accepting Warranty/.test(s) && /END OF TERMS AND CONDITIONS/.test(s),
};
// 全文がそろっている許諾の名前。1つのファイルに両方が入っていることもある
export const kinds = s => Object.keys(FULL).filter(k => FULL[k](flat(s)));
// 著作権の行。許諾の文の中の「copyright」や、書き込み用のひな形は数えない
export const copyrights = s => [...new Set(s.split('\n').map(l => l.trim().replace(/^[-*] /, '')).filter(l => /copyright\s*(\(c\)|©|\d)/i.test(l) && !/\[yyyy\]|\[name of/.test(l)))];
export const licenseFiles = dir => fs.readdirSync(dir).filter(f => /^LICENSE/.test(f)).sort();

export function checkLicenses(dir, m) {
  const bad = [], files = licenseFiles(dir), body = Object.fromEntries(files.map(f => [f, text(path.join(dir, f))])), source = text(path.join(dir, 'SOURCE.md')), s = m.source;
  if (!files.length) bad.push('LICENSE で始まる許諾の全文がない');
  for (const f of files) {
    if (!kinds(body[f]).length) bad.push(`${f} が、MIT か Apache-2.0 の全文になっていない`);
    // 元に著作権の行がないときは、作らずに、ないことを書く
    if (kinds(body[f]).includes('MIT') && !copyrights(body[f]).length && !/no copyright line/.test(flat(body[f]))) bad.push(`${f} に著作権の行がない（元にもないなら、no copyright line と書く）`);
    if (!source.includes('`' + f + '`')) bad.push(`SOURCE.md に ${f} の説明がない`);
  }
  const have = new Set(files.flatMap(f => kinds(body[f]))), said = Object.keys(FULL).filter(k => s.license.includes(k));
  if (!said.length) bad.push('source.license に MIT か Apache-2.0 を書く。ほかの許諾は、配れるかを確かめてから tools/licenses.mjs に足す');
  for (const k of said) if (!have.has(k)) bad.push(`${k} の全文がない`);

  if (!/^[0-9a-f]{40}$/.test(s.revision || '')) bad.push('source.revision（取得した版。git の40桁）がない');
  else if (!source.includes(s.revision)) bad.push('SOURCE.md の版が、meta.json の source.revision と違う');
  for (const [what, r] of [['作者', /^- 作者：\S/m], ['元の場所', /^- (URL|置き場所)：https:\/\//m], ['許諾', /^- 許諾：\S/m], ['書体', /^- 書体：\S/m], ['変えた点', /^## 変えた(点|ところ)\n+\s*- \S/m], ['架空の例', /架空/]]) if (!r.test(source)) bad.push(`SOURCE.md に「${what}」がない`);
  for (const [, f] of source.matchAll(/`((?:assets\/)?[\w.-]+\.(?:js|webp|png|jpg)|LICENSE[\w-]*)`/g)) if (!fs.existsSync(path.join(dir, f)) && !/使わ/.test(source.split('\n').find(l => l.includes('`' + f + '`')))) bad.push(`SOURCE.md にある ${f} が、フォルダにない`);
  if (/公開前に.{0,12}(確認|確かめ)|TODO|FIXME/.test(source)) bad.push('SOURCE.md に、作業の書き残しがある');

  // 見本の中で使っている、ほかの人の部品
  for (const p of m.parts || []) {
    if (!['name', 'url', 'license', 'file'].every(k => p[k])) bad.push('parts には name、url、license、file を書く');
    else { if (!files.includes(p.file)) bad.push(`${p.name} の許諾の写し ${p.file} がない`); if (!source.includes(p.url.replace(/\/tree\/.*/, ''))) bad.push(`SOURCE.md に ${p.name} の URL がない`); }
  }
  const scripts = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.m?js$/.test(f)) scripts.push(f); } })(dir);
  for (const f of scripts) if ((/\.min\.js$/.test(f) || /@license|SPDX-License-Identifier/.test(text(f).slice(0, 2000))) && !m.parts?.length) bad.push(`${path.basename(f)} は、ほかの人の部品に見える。parts に許諾を書く`);
  return bad;
}
