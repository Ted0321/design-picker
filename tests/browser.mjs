// 選ぶ画面を、裏で動かす Chrome か Edge で実際に押して確かめる。Node 22 以上が要る。
//   node tests/browser.mjs         全部
//   node tests/browser.mjs pick    選ぶ流れ（lap は一巡、seen は記録、make は撮影）
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checker, chrome, sleep, until } from '../tools/lib.mjs';
import { kit, pool } from './kit.mjs';

const only = process.argv[2], { ok, failed, finish } = checker(), { tmp, temp, skill, run, clean, designs } = kit(), br = await chrome();
// 画面の中で使う。w は、式が真になるまで待つ。hit は、押せるものが出るのを待って押す
const Z = `const z=t=>new Promise(r=>setTimeout(r,t)),w=async f=>{const e=Date.now()+20000;let v;while(!(v=f())&&Date.now()<e)await z(50);return v},q=s=>document.querySelector(s),hit=async s=>(await w(()=>q(s))).click();`, of = (kind, taste) => designs.filter(d => d.kind === kind && (!taste || d.taste === taste));
const tastes = kind => [...new Set(of(kind).map(d => d.taste))].sort((a, b) => of(kind, b).length - of(kind, a).length);
const h1 = `document.querySelector('h1').textContent`, same = a => a.length - new Set(a).size;

// 本当に別々に open し、並んだ見本の名前を読んで閉じる。more は「ほかの6枚」を押す回数
async function hands(home, args, more = 0) {
  // 記録は、home と一時フォルダのうち新しいほうが読まれる。並んで動くほかの試験の記録を読まないように、一時フォルダも home ごとに分ける
  const own = path.join(temp, path.relative(tmp, home).replace(/[\\/]/g, '_')); fs.mkdirSync(own, { recursive: true });
  const env = { DESIGN_PICKER_HOME: home, DESIGN_PICKER_BROWSER: br.opener, TEMP: own, TMP: own, TMPDIR: own }, o = await run(['open', ...args], { env });
  // PC が混んでいると、open は画面が開く前に connected:false で返る。画面が出るまで待ち、出なければ失敗にする
  const t = o.url && await until(() => br.find(o.url.split('/')[3]).catch(() => null));
  if (!t) throw Error('20秒待っても、選ぶ画面が開かない ' + JSON.stringify(o));
  const now = () => t.ev(`(async()=>{${Z}await w(()=>q('.grid .card'));return [...document.querySelectorAll('.grid .card b')].map(b=>b.textContent)})()`), out = [await now()];
  for (let i = 0; i < more; i++) { await t.ev(`(async()=>{${Z}const old=q('.grid');await hit('[data-go=deal]');await w(()=>q('.grid')&&q('.grid')!==old)})()`); out.push(await now()); }
  // 出した見本が記録されるまで待ってから閉じる。決まった場所に書けないときは、一時フォルダのほうに入る
  const last = out.at(-1), files = () => [home, ...fs.readdirSync(own).map(f => path.join(own, f))].map(d => path.join(d, 'seen.json'));
  const kept = f => { try { return Object.values(JSON.parse(fs.readFileSync(f, 'utf8')).recent).some(ids => { const names = ids.slice(-last.length).map(id => designs.find(d => d.id === id)?.name); return last.every(n => names.includes(n)); }); } catch { return false; } };
  if (!await until(() => files().some(kept))) ok(false, '出した見本が記録される', { home, last });
  await t.close(); await run(['cancel', o.session], { env });
  return { o, hands: out };
}
const flat = rs => rs.flatMap(r => r.hands.flat());

const groups = {
  pick: [
    async () => {
      const o = await run(['open', '--kind', 'html']), t = await br.tab(o.url), n = Math.min(6, of('html').length);
      ok(await t.ev(`document.querySelectorAll('.grid .card').length`) === n, `資料の${n}枚から始まる`);
      ok(await t.ev(`Promise.all([...document.querySelectorAll('.grid img')].map(i=>i.decode().then(()=>i.naturalWidth>0,()=>false))).then(a=>a.every(Boolean))`), '見本の画像が全部出る');
      const wait = run(['result', o.session, '--wait', '60']);
      const want = await t.ev(`(async()=>{${Z}await hit('.card:nth-child(2) .pick');const b=await w(()=>document.querySelectorAll('.hues .pick')[1]);b.click();await w(()=>b.getAttribute('aria-pressed')==='true');await hit('[data-go=t]');await w(()=>q('.side-col p'));const n=${h1}+'/'+q('.side-col p').textContent;await hit('[data-go=copy]');await w(()=>!q('[data-go=copy]'));return n})()`), r = await wait;
      ok(r.status === 'picked' && `${r.name}/${r.theme.name}` === want, `押して選んだものが、そのまま届く（${want}）`, r); ok(await t.ev(h1) === '選びました', '画面に「選びました」が出る'); await t.close();
    },
    async () => { // 本物の別ページから、選んだことにされないか
      const o = await run(['open']), t = await br.tab(o.url), pick = o.url.split('#')[0].replace('index.html', 'pick'), bad = await br.tab(`http://127.0.0.1:${br.port}/json/version`);
      const got = await bad.ev(`fetch(${JSON.stringify(pick)},{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain'},body:${JSON.stringify(JSON.stringify({ id: designs[0].id, theme: '' }))}}).then(()=>'送信は出た',()=>'送信も出なかった')`); await bad.close();
      ok((await run(['result', o.session, '--wait', '0'])).status === 'waiting', `本物の別ページから送っても選ばれない（${got}）`);
      ok(await t.ev(`[...document.querySelectorAll('.kind small')].map(x=>x.textContent).join()`) === ['html', 'ui'].map(k => of(k).length + '種類').join(), '最初の画面の件数が、見本の数と同じ');
      await t.ev(`document.querySelector('#quit').click()`); ok((await run(['result', o.session, '--wait', '10'])).status === 'cancelled', '「選ぶのをやめる」が届く'); await t.close();
    },
    async () => { const mood = tastes('ui')[0], o = await run(['open', '--kind', 'ui', '--mood', mood]), t = await br.tab(o.url); ok(await t.ev(`document.querySelector('.moods [aria-pressed=true]').textContent`) === mood, '分類で絞って開ける'); await t.s('Page.reload'); await sleep(7500); const a = await run(['result', o.session, '--wait', '0']); ok(a.status === 'waiting' && a.connected, '読み直しただけなら続く', a); await t.close(); ok((await run(['result', o.session, '--wait', '30'])).status === 'closed', '画面を閉じたと分かる'); },
    async () => { // 3つ同時に開き、違う順で決める
      const names = ['本屋の提案', '受付の画面 <b>', '決算の報告 "Q3"'], os = await Promise.all(names.map((n, i) => run(['open', '--kind', i === 1 ? 'ui' : 'html', '--for', n]))), ts = await Promise.all(os.map(o => br.tab(o.url)));
      ok((await Promise.all(ts.map(t => t.ev(`document.querySelector('#for').textContent`)))).join() === names.join(), '画面に、どの作業かが出る');
      const wait = os.map(o => run(['result', o.session, '--wait', '80'])), want = [];
      for (const i of [2, 0, 1]) want[i] = await ts[i].ev(`(async()=>{${Z}await hit('.card:nth-child(${i + 1}) .pick');await hit('[data-go=t]');await w(()=>q('[data-go=copy]'));const n=${h1};await hit('[data-go=copy]');await w(()=>!q('[data-go=copy]'));return n})()`);
      const rs = await Promise.all(wait); ok(rs.every((r, i) => r.status === 'picked' && r.name === want[i] && r.for === names[i]), '同時に選んでも混ざらない', rs); await Promise.all(ts.map(t => t.close()));
    },
    async () => { // サーバーを使わず、index.html を直接開いたとき
      const t = await br.tab(pathToFileURL(path.join(skill, 'picker', 'index.html')).href + '#k=ui');
      const got = await t.ev(`(async()=>{${Z}let g='';navigator.clipboard.writeText=async t=>{g=t};await hit('.pick');await hit('[data-go=t]');await hit('[data-go=copy]');await w(()=>g);return g})()`), dir = (got?.match(/^フォルダ：(.*)$/m) || [])[1];
      ok(fs.existsSync(path.join((process.platform === 'win32' ? '' : '/') + (dir || '-').replace(/^\//, ''), 'index.html')), '直接開いたときは、作るための文がコピーされ、書いてある場所も正しい', dir); await t.close();
    },
  ],
  lap: ['html', 'ui'].map(kind => async () => { // 毎回開き直して、一巡するまで同じ見本が出ないか
    const all = of(kind).length, home = path.join(tmp, 'home-' + kind), rs = []; for (let i = 0; i < Math.floor(all / 6); i++) rs.push(await hands(home, ['--kind', kind]));
    const a = flat(rs), last = (await hands(home, ['--kind', kind])).hands[0] || []; ok(a.length === rs.length * 6 && !same(a), `${kind}：${rs.length}回べつに開いて ${a.length}枚、重なり ${same(a)}`);
    ok(last.filter(x => !a.includes(x)).length === all - a.length, `${kind}：次に開くと、残りの${all - a.length}種が先に出る`, last);
  }),
  seen: [async () => { // 記録
    const H = path.join(tmp, 'home-mix'), f = path.join(H, 'seen.json'), mix = [await hands(H, ['--kind', 'ui'], 1)], c = await run(['candidates', '--kind', 'ui'], { env: { DESIGN_PICKER_HOME: H } }); mix.push(await hands(H, ['--kind', 'ui']));
    const all = [...flat(mix), ...c.candidates.map(x => x.name)]; ok(all.length === 24 && !same(all), '「ほかの6枚」、番号の6候補、開き直しを混ぜても重ならない', all);
    const taste = tastes('html').find(t => of('html', t).length > 6 && of('html', t).length <= 12); if (taste) { const m = flat([await hands(H, ['--kind', 'html', '--mood', taste]), await hands(H, ['--kind', 'html', '--mood', taste])]); ok(new Set(m).size === of('html', taste).length, `「${taste}」で絞って2回開くと、${of('html', taste).length}種すべてが出る`, m); }
    for (const [what, bad] of [['途中で切れた', '{"lap":{"hand|ui||":["pri'], ['形の違う', '{"lap":5,"recent":[1],"used":"x"}'], ['空の', '']]) { fs.writeFileSync(f, bad); const m = flat([await hands(H, ['--kind', 'ui']), await hands(H, ['--kind', 'ui'])]); ok(m.length === 12 && !same(m), `${what}記録でも開き、次から記録し直す`, m); }
    const no = path.join(tmp, 'file'); fs.writeFileSync(no, 'x'); const m = flat([await hands(path.join(no, 'home'), ['--kind', 'ui']), await hands(path.join(no, 'home'), ['--kind', 'ui'])]); ok(m.length === 12 && !same(m), '決まった場所に書けないときは、一時フォルダに記録する', m);
    ok(fs.readdirSync(H).join() === 'seen.json', '書きかけのファイルを残さない', fs.readdirSync(H));
  }],
  make: [async () => { // README の手順のうち、写してから画像で確かめるまで
    const d = of('html')[0], to = path.join(tmp, '私の 資料'), out = path.join(tmp, '画像'); await run([d.id + ':a', to], { script: 'start.mjs' });
    const s = await run([path.join(to, 'index.html'), out, '--deck', '--only', 'desktop'], { script: 'shot.mjs' }), pages = (fs.readFileSync(path.join(to, 'index.html'), 'utf8').match(/<section\b/g) || []).length;
    ok(s.status === 'done' && s.shots[0].pages === Math.max(1, pages) && fs.statSync(path.join(out, 'desktop.png')).size > 20000, `写した資料を画像にできる（${s.shots?.[0].pages}枚）`, s);
  },
  async () => { // 撮った画像を置く場所に、使う人のファイルがあるとき
    const page = path.join(tmp, '撮る', 'index.html'), D = path.join(tmp, '撮る', '画像'), names = ['nofont-1.png', 'nofont.png', '_nofont.html', 'sheet-nofont.html', 'メモ.txt']; fs.mkdirSync(D, { recursive: true }); fs.writeFileSync(page, '<!doctype html><meta charset="utf-8"><title>x</title><body style="overflow:hidden"><section>一</section>'); for (const f of names) fs.writeFileSync(path.join(D, f), '使う人の ' + f);
    const shot = (...a) => run([page, ...a, '--only', 'nofont'], { script: 'shot.mjs' }), kept = () => names.every(f => fs.readFileSync(path.join(D, f), 'utf8') === '使う人の ' + f), size = f => fs.statSync(f).size;
    const a = await shot(D, '--deck'), b = await shot(D, '--deck', '--at', '1'); ok(a.status === 'done' && kept() && a.folder.endsWith('/design-picker-shots') && a.moved && size(path.join(a.folder, 'nofont.png')) > 1000, '撮影は、使う人の同じ名前のファイルを上書きも削除もしない', a);
    ok(b.status === 'done' && b.folder === a.folder && kept() && fs.readdirSync(a.folder).sort().join() === 'nofont-1.png,nofont.png' && fs.readdirSync(D).length === names.length + 1, '撮り直しは同じ場所に入り、余計なファイルを残さない', [b, fs.readdirSync(D)]);
    const E = path.join(tmp, '撮る', '空'), c = await shot(E, '--deck'), first = fs.readFileSync(path.join(E, 'nofont-1.png')); fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace('一<', '二二二<').replace('hidden"', 'hidden;background:#246"')); // 色も変える。日本語の書体がない環境では、字を変えても画像が変わらない
    const d = await shot(E, '--deck', '--at', '1'); const changed = !first.equals(fs.readFileSync(path.join(E, 'nofont-1.png'))); ok(c.folder === d.folder && !d.moved && changed, '自分の撮った画像は、同じ名前で撮り直せる', { changed, c, d });
    const [x, y] = await Promise.all(['一', '二二二'].map(async s => { const t = await br.tab('data:text/html;charset=utf-8,' + encodeURIComponent(s)), b = await t.shot(); await t.close(); return b; })); if (x.equals(y)) console.log('  （この環境には日本語の書体がなく、書体が届かないときの字は見えない）');
    const f = path.join(E, 'nofont-1.png'), edited = Buffer.from(fs.readFileSync(f)); edited[60] ^= 1; fs.writeFileSync(f, edited); const e = await shot(E, '--deck'); ok(e.moved && fs.readFileSync(f).equals(edited), '撮ったあとに人が手を入れた画像は、上書きしない', e);
  }],
};
if (only && !groups[only]) { console.error('あるのは ' + Object.keys(groups).join('、')); await br.quit(); await clean(); process.exit(2); }
await pool(only ? groups[only] : Object.values(groups).flat(), 4, ok);
finish(); await br.quit(); await clean(); process.exit(failed() ? 1 : 0);
