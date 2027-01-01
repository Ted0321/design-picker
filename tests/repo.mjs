// 文書、一覧、許諾、リンクが、いまある見本とそろっているかを確かめる。Node 18 以上だけで動き、通信しない。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, SKILL, DESIGNS, checker, text } from '../tools/lib.mjs';
import { readDesigns, outputs, counts } from '../tools/build.mjs';
import { checkLicenses, kinds, licenseFiles } from '../tools/licenses.mjs';

const { ok, failed, finish } = checker(), rel = f => path.relative(ROOT, f).replace(/\\/g, '/');
const files = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['.git', 'node_modules'].includes(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files.push(p); } })(ROOT);
const docs = files.filter(f => /\.md$/.test(f) && !f.startsWith(DESIGNS));

// 見本と、それから作るもの
const { list, problems } = readDesigns(), n = counts(list);
ok(!problems.length, `見本 ${n.total}種に、必要なファイルと項目がそろっている`, problems);
const old = [...outputs(list)].filter(([f, want]) => !fs.existsSync(f) || text(f) !== want).map(([f]) => rel(f));
ok(!old.length, '一覧、件数、許諾一覧、版番号が最新（古ければ node tools/build.mjs）', old);
for (const f of ['README.md', 'README.ja.md']) ok(['total', 'html', 'ui'].every(k => text(path.join(ROOT, f)).includes(`<!--n:${k}-->`)), `${f} の件数は、自動で直る印の中にある`);
const stray = docs.filter(f => !/THIRD_PARTY|CHANGELOG/.test(f)).filter(f => new RegExp(`(?<![\\d>.])(${n.total}|${n.html}|${n.ui})\\s*(種|designs|decks|samples)`).test(text(f).replace(/<!--n:.*?<!--\/n-->/g, ''))).map(rel);
ok(!stray.length, '件数を手で書いた文書がない', stray);

// 許諾の欠けを、本当に見つけられるか。写しをわざと壊して確かめる
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'design-picker-test-')), missed = [], of = d => JSON.parse(text(path.join(DESIGNS, d.folder, 'meta.json')));
  const pick = f => list.find(d => f(of(d), licenseFiles(path.join(DESIGNS, d.folder)))), one = pick((m, l) => l.join() === 'LICENSE' && !m.parts), two = pick(m => /MIT.*Apache|Apache.*MIT/.test(m.source.license)), part = pick(m => m.parts);
  const edit = (f, g) => (dir) => { const p = path.join(dir, f), a = fs.readFileSync(p, 'utf8'), b = g(a); if (a === b) throw new Error('壊せていない: ' + f); fs.writeFileSync(p, b); }, drop = f => dir => fs.rmSync(path.join(dir, f));
  const cases = [
    ['そのまま', one, () => {}, 0], ['許諾の全文がない', one, drop('LICENSE')], ['許諾の文が途中で切れている', one, edit('LICENSE', s => s.slice(0, 700))], ['著作権の行がない', one, edit('LICENSE', s => s.replace(/^.*copyright \(c\).*$/im, ''))],
    ['作者がない', one, edit('SOURCE.md', s => s.replace(/^- 作者：.*$/m, ''))], ['URL がない', one, edit('SOURCE.md', s => s.replace(/^- URL：.*$/m, ''))], ['変えた点がない', one, edit('SOURCE.md', s => s.replace(/^## 変えた点[^]*?(?=^## )/m, ''))], ['書き残し', one, edit('SOURCE.md', s => s + '\n公開前に確認する。\n')], ['同梱していないファイル', one, edit('SOURCE.md', s => s + '\n- 写し：`LICENSE-none`\n')],
    ['版がない', one, (dir, m) => { delete m.source.revision; }], ['出所の分からない部品', one, dir => fs.writeFileSync(path.join(dir, 'x.min.js'), '')],
    ...(two ? [['2つの許諾の片方がない', two, dir => fs.rmSync(path.join(dir, licenseFiles(dir).filter(f => kinds(text(path.join(dir, f))).includes('Apache-2.0'))[0]))]] : []), ...(part ? [['部品の許諾がない', part, dir => fs.rmSync(path.join(dir, of(part).parts[0].file))]] : []),
  ];
  cases.forEach(([what, d, harm, none], i) => { const dir = path.join(tmp, String(i)), m = of(d); fs.cpSync(path.join(DESIGNS, d.folder), dir, { recursive: true, filter: () => true }); harm(dir, m); if (!checkLicenses(dir, m).length !== (none === 0)) missed.push(`${what}（${d.folder}）`); });
  fs.rmSync(tmp, { recursive: true, force: true });
  ok(!missed.length, `許諾の欠けを見つける仕組みが働く（${cases.length}とおり）`, missed);
}
const badKeep = [path.join(SKILL, 'SKILL.md'), path.join(SKILL, 'picker', 'index.html'), path.join(SKILL, 'references', 'build.md')].filter(f => !/`?LICENSE`?\s*で始まる|`LICENSE-` で始まる/.test(text(f))).map(rel);
ok(!badKeep.length, 'AI への説明に、LICENSE で始まるファイルを全部残すことが書いてある', badKeep);

// Windows の Node 24 は、fs.rmSync と、filter のない fs.cpSync で、日本語を含む場所を触ると落ちる
const risky = files.filter(f => [path.join(SKILL, 'scripts'), path.join(SKILL, 'ab', 'scripts')].some(d => f.startsWith(d)) && /fs\.rmSync|fs\.cpSync\((?!.*filter)/.test(text(f).replace(/^\s*\/\/.*$/gm, ''))).map(rel);
ok(!risky.length, 'スキルの命令は、日本語の場所で落ちる書き方を使っていない', risky);

// SKILL.md
const skill = text(path.join(SKILL, 'SKILL.md')), head = skill.split('\n---')[0], field = k => (head.match(new RegExp(`^${k}: (.*)$`, 'm')) || [])[1] || '';
ok(field('name') === path.basename(SKILL) && field('description').length <= 1024 && field('compatibility').length <= 500 && skill.split('\n').length < 500, `SKILL.md が Agent Skills の決まりに収まる（説明 ${field('description').length}字）`);
const moods = new Set(list.flatMap(d => [d.taste, d.look]).filter(Boolean)), said = skill.slice(skill.indexOf('雰囲気（`--mood`')).split('\n## ')[0], listed = [...said.matchAll(/`([^`]+)`/g)].map(m => m[1]).filter(x => !/^(--|html$|ui$|pick)/.test(x));
ok(listed.every(x => moods.has(x)), 'SKILL.md に書いた雰囲気は、どれも見本がある', listed.filter(x => !moods.has(x)));
const lost = [...new Set(list.map(d => d.kind === 'ui' ? d.look || d.taste : d.taste))].filter(x => !skill.includes(x)); ok(!lost.length, '見本のある雰囲気は、どれも SKILL.md に書いてある', lost);

// 2択。依頼の文で呼び出せること、手順の中の命令があること、見本の表が今の見本とそろっていること
const asked = ['この内容で資料を作って。デザインは2択で選びたい', 'この内容でLPを作って。デザインは2択で選びたい'].filter(x => !field('description').includes(x)); ok(!asked.length, '2択で選びたい時の頼み方が、SKILL.md の説明に入っている', asked);
const noTool = docs.filter(f => f.startsWith(SKILL)).flatMap(f => [...text(f).matchAll(/<skill>\/([\w./-]+\.\w+)/g)].map(m => m[1])).filter(x => !fs.existsSync(path.join(SKILL, x))); ok(!noTool.length, 'スキルの文書に出てくる道具が、全部ある', noTool);
const shown = ['features.js', 'features-ui.js'].flatMap(f => { const g = {}; new Function('globalThis', text(path.join(SKILL, 'ab', 'screen', f)))(g); return g.FEATURES; }), extra = [...new Set(shown.map(f => f.id))].filter(id => !list.some(d => d.id === id)), unseen = list.filter(d => !shown.some(f => f.id === d.id)).map(d => d.id);
ok(!extra.length && shown.every(f => fs.existsSync(path.join(SKILL, 'picker', f.img))), '2択の表に、外した見本が残っていない（残っていれば node tools/choice.mjs）', extra); if (unseen.length) console.log('  2択にまだ出ない見本（CONTRIBUTING の choice.tsv を足すと出る）：' + unseen.join('、'));

// 文書のリンクと画像
const broken = [];
for (const f of docs) {
  const s = text(f), at = path.dirname(f), links = [...s.matchAll(/\]\(([^)\s]+)\)/g), ...s.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]);
  const slug = x => x.toLowerCase().replace(/<[^>]*>/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');
  for (const l of links) {
    if (/^(https?:|mailto:)/.test(l)) continue;
    const [file, hash] = decodeURIComponent(l).split('#'), to = file ? path.join(at, file) : f;
    if (!fs.existsSync(to)) broken.push(`${rel(f)} → ${l}`);
    else if (hash && ![...text(to).matchAll(/^#+ (.*)$/gm)].some(m => slug(m[1]) === hash)) broken.push(`${rel(f)} → ${l}（見出しがない）`);
  }
}
ok(!broken.length, '文書のリンクと画像が切れていない', broken);
const pictured = ['samples', 'demo', 'choice'].flatMap(f => JSON.parse(text(path.join(ROOT, 'docs', 'images', f + '.json')))), goneIds = pictured.filter(x => !list.some(d => d.id === x));
ok(!goneIds.length, 'README の画像に、外した見本が残っていない（残っていれば node tools/images.mjs、demo.mjs、choice-image.mjs のうち、その画像を作る物）', goneIds);

// 出してはいけないもの
const textual = files.filter(f => /\.(md|m?js|json|ya?ml|html|css|txt|svg)$/.test(f) || /^(LICENSE|\.git)/.test(path.basename(f))), hits = [];
const NO = [/[A-Za-z]:[\\/]+Users[\\/]/, /\/(?:Users|home)\/[a-z][\w.-]+\//, /[\w.+-]+@(?!example\.)[\w-]+\.(?:com|net|org|jp|io|dev)\b/, /-----BEGIN [A-Z ]*PRIVATE KEY/, /\b(?:gh[pousr]_|sk-)[A-Za-z0-9]{20,}/];
const licenseMail = [...new Set(list.flatMap(d => licenseFiles(path.join(DESIGNS, d.folder)).flatMap(f => text(path.join(DESIGNS, d.folder, f)).match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || [])))]; // 許諾一覧にも、著作権の行をそのまま写す
for (const f of textual) { if (f.endsWith(path.join('tests', 'repo.mjs')) || f.startsWith(DESIGNS) && /^LICENSE/.test(path.basename(f))) continue; // 元の作者の許諾文は、連絡先も含めて変えない
  const s = licenseMail.reduce((s, m) => s.replaceAll(m, ''), text(f)); for (const r of NO) { const m = s.match(r); if (m) hits.push(`${rel(f)}: ${m[0]}`); } }
ok(!hits.length, 'PC の場所、メールアドレス、鍵が入っていない', hits);
const names = JSON.stringify(['.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.claude-plugin/marketplace.json', '.agents/plugins/marketplace.json'].map(f => JSON.parse(text(path.join(ROOT, f))).name)); ok(names === JSON.stringify(Array(4).fill('design-picker')), 'プラグインの名前がそろっている', names);
const big = files.filter(f => fs.statSync(f).size > 5 * 2 ** 20).map(rel); ok(!big.length, '5MB を超えるファイルがない', big);
console.log(`  スキル ${(files.filter(f => f.startsWith(SKILL)).reduce((a, f) => a + fs.statSync(f).size, 0) / 2 ** 20).toFixed(1)}MB、全体 ${(files.reduce((a, f) => a + fs.statSync(f).size, 0) / 2 ** 20).toFixed(1)}MB、${files.length}ファイル`);
finish(); process.exit(failed() ? 1 : 0);
