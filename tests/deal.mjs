// 引き方の確認。乱数の種を変えて何通りも試す。種は毎回変わり、必ず表示する。
//   node tests/deal.mjs                … 新しい種12通りを、資料とWeb UIの両方で（並べて動かす）
//   node tests/deal.mjs --from 5000    … 種5000〜5011で（同じ種なら、いつも同じ結果になる）
//   node tests/deal.mjs --seed 5003 html … 1通りだけを詳しく。失敗したときの再現に使う
//   --laps 1000 で「一巡を引き切ってから開き直す」回数（ふだんは150）、--count 20 で種の数、--deal <場所> で別の deal.js を試せる
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const me = fileURLToPath(import.meta.url), root = path.join(path.dirname(me), '..', 'skills', 'design-picker', 'picker'), args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const dealFile = path.resolve(opt('deal', path.join(root, 'deal.js')));

if (opt('seed') === undefined) {
  const from = +opt('from', Date.now() % 1e6), count = +opt('count', 12), jobs = [], rows = [], began = Date.now(); let ng = 0;
  for (let i = 0; i < count; i++) for (const kind of ['html', 'ui']) jobs.push([from + i, kind]);
  console.log(`種 ${from}〜${from + count - 1}（${count}通り）を、資料とWeb UIで試します`);
  const run = ([seed, kind]) => new Promise(done => {
    const c = spawn(process.execPath, [me, '--seed', seed, kind, '--deal', dealFile, '--laps', opt('laps', 150)]); let out = '';
    c.stdout.on('data', d => out += d); c.stderr.on('data', d => out += d);
    c.on('close', code => {
      const m = out.match(/^まとめ (.*)$/m); if (m) rows.push({ kind, seed, ...JSON.parse(m[1]) });
      if (code || !m) { ng++; console.log(`× 種${seed} ${kind}\n${out.split('\n').filter(l => l.startsWith('×')).join('\n') || out.slice(-600)}\n  再現：node tests/deal.mjs --seed ${seed} ${kind}`); }
      done(); });
  });
  await Promise.all(Array.from({ length: Math.max(1, Math.min(8, os.cpus().length - 2)) }, async () => { while (jobs.length) await run(jobs.shift()); }));
  for (const [kind, name] of [['html', '資料'], ['ui', 'Web UI']]) {
    const r = rows.filter(x => x.kind === kind).sort((a, b) => a.seed - b.seed); if (!r.length) continue;
    const sum = k => r.reduce((a, x) => a + x[k], 0), avg = k => (r.reduce((a, x) => a + x[k], 0) / r.length).toFixed(3), lo = k => Math.min(...r.map(x => x[k])), hi = k => Math.max(...r.map(x => x[k]));
    console.log(`\n■ ${name}　種${r.length}通り\n  前回の最初の6枚がまた出た 合計${r.reduce((a, x) => a + x.back, 0)}枚（${r.length}000回の開き直し）\n  途中まで、または一巡を引き切って開き直し 前回の最初の6枚 ${sum('lapBack') + sum('midBack')}枚、直前の6枚 ${sum('endBack')}枚。「ほかの6枚」に直前の6枚 ${sum('next')}枚\n  同じ見本がまた出るまで、いちばん短くて ${lo('gap')}枚。一巡の残りがほかになく前回の最初の6枚から出した ${sum('forced')}枚\n  似た色の組 平均 ${avg('near')}（種ごとに ${lo('near')}〜${hi('near')}）\n  1種あたり ${lo('min')}〜${hi('max')}枚、最初の6枚への出番 ${lo('fmin')}〜${hi('fmax')}回`);
  }
  console.log(`\n${count * 2}回の試験のうち、失敗 ${ng}回（${((Date.now() - began) / 1000).toFixed(0)}秒）`); process.exit(ng ? 1 : 0);
}

// ここから下は1通りぶん。乱数はすべてこの種から作る
let seed = +opt('seed') >>> 0; const first32 = seed;
const random = () => { seed = seed + 0x6D2B79F5 >>> 0; let t = seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// 画面と同じ、ふつうのスクリプトとして読む（package.json が module なので、require では古い Node で読めない）
const only = args.find(a => a === 'html' || a === 'ui'), window = {}, load = f => new Function('window', fs.readFileSync(f, 'utf8'))(window);
load(path.join(root, 'data.js')); const all = window.DESIGNS; load(dealFile); const make = window.dealer, dealer = Object.assign((a, b) => make(a, b, random), { far: make.far, NEAR: make.NEAR });
console.log(`種 ${first32}`);
const box = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const range = a => `${Math.min(...a)}〜${Math.max(...a)}`, group = (a, f) => a.reduce((o, x) => ((o[f(x)] ??= []).push(x), o), {});
let ng = 0; const ok = (c, s) => { if (!c) ng++; console.log((c ? '○ ' : '× ') + s); };

for (const [kind, name] of [['html', '資料'], ['ui', 'Web UI']].filter(([k]) => !only || k === only)) {
  const ds = all.filter(d => d.kind === kind), D = dealer(all, box()), N = 1000;
  const seen = new Set(), times = {}, theme = {}, near = [], place = {}; let dup = 0, early = 0, wraps = 0, badWrap = 0, first;
  for (let i = 0; i < N; i++) {
    const { cards, wrap } = D.deal(kind), ids = cards.map(c => c.d.id); first ??= cards;
    if (new Set(ids).size !== 6) dup++;
    // まだ出ていないものが残っているのに、出たものを混ぜていないか
    const fresh = ids.filter(x => !seen.has(x)), rest = ds.length - seen.size; if (fresh.length < Math.min(6, rest)) early++;
    if (wrap !== rest < 6) badWrap++;
    if (wrap) { wraps++; const lap = new Set(fresh); seen.clear(); ids.forEach(x => lap.has(x) || seen.add(x)); } else ids.forEach(x => seen.add(x));
    cards.forEach((c, p) => { times[c.d.id] = (times[c.d.id] || 0) + 1; const k = c.d.id + '/' + c.t; theme[k] = (theme[k] || 0) + 1; (place[p] ??= []).push(c.d.id); });
    let n = 0; for (let x = 0; x < 6; x++) for (let y = 0; y < x; y++) { const t = c => c.d.themes.find(z => z.id === c.t).tone; if (dealer.far(t(cards[x]), t(cards[y])) < dealer.NEAR) n++; } near.push(n);
  }
  console.log(`\n■ ${name} ${ds.length}種を${N}回（${N * 6}枚）`);
  ok(!dup, `同じ6枚の中の重複 ${dup}回`);
  ok(!early, `残りがあるのに既出を混ぜた ${early}回（一巡 ${wraps}回）`);
  ok(!badWrap, `一巡の知らせの間違い ${badWrap}回`);
  ok(Object.keys(times).length === ds.length, `出た種類 ${Object.keys(times).length}/${ds.length}。1種あたり ${range(Object.values(times))}枚（平均 ${(N * 6 / ds.length).toFixed(1)}）`);
  const v = Object.values(theme), want = ds.reduce((a, d) => a + d.themes.length, 0);
  ok(v.length === want, `出た配色 ${v.length}/${want}。1配色あたり ${range(v)}枚（平均 ${(N * 6 / want).toFixed(1)}）`);
  console.log(`  似た色の組 1回あたり平均 ${(near.reduce((a, b) => a + b) / N).toFixed(2)}（15組中）、0組の回 ${near.filter(x => !x).length}、3組以上 ${near.filter(x => x > 2).length}`);

  { let s = 0; for (let i = 0; i < 5000; i++) { const a = [...ds].sort(() => random() - .5).slice(0, 6).map(d => d.themes[Math.floor(random() * d.themes.length)].tone); for (let x = 0; x < 6; x++) for (let y = 0; y < x; y++) if (dealer.far(a[x], a[y]) < dealer.NEAR) s++; } console.log(`  （何も考えずに6枚引いた場合の似た色の組は、平均 ${(s / 5000).toFixed(2)}）`); }

  // 開き直し：毎回新しく開き、最初の6枚だけを見る
  const M = 1000, st = box(), cnt = {}, tastes = []; let prev = [], back = 0, left = new Set(ds.map(d => d.id)), broke = 0;
  for (let i = 0; i < M; i++) { const c = dealer(all, st).deal(kind).cards, ids = c.map(x => x.d.id); ids.forEach(x => { cnt[x] = (cnt[x] || 0) + 1; if (prev.includes(x)) back++; }); prev = ids;
    const old = ids.filter(x => !left.has(x)); if (old.length > Math.max(0, 6 - left.size)) broke++; if (left.size <= 6) left = new Set(ds.map(d => d.id).filter(x => !old.includes(x))); else ids.forEach(x => left.delete(x)); tastes.push(Object.values(group(c, x => x.d.taste)).map(x => x.length).sort().join('+')); }
  ok(!back, `${M}回開き直して、前回の最初の6枚がまた出た ${back}枚`);
  ok(!broke, `毎回開き直して、一巡する前に同じ見本が出た ${broke}回`);
  ok(Object.keys(cnt).length === ds.length, `最初の6枚に出た種類 ${Object.keys(cnt).length}/${ds.length}。1種あたり ${range(Object.values(cnt))}回`);
  // 雰囲気ごとの出番が、種類の数の割合どおりか
  { const by = group(ds, d => d.taste), off = Object.entries(by).map(([t, x]) => [t, x.length, x.reduce((a, d) => a + (cnt[d.id] || 0), 0) / (M * 6 * x.length / ds.length) - 1]); ok(off.every(x => Math.abs(x[2]) < .05), `最初の6枚への雰囲気ごとの出番と、種類の数の割合との差 ${off.map(x => `${x[0]}（${x[1]}種）${(x[2] * 100).toFixed(1)}%`).join('、')}`); }
  console.log('  雰囲気の分かれ方 ' + Object.entries(group(tastes, x => x)).map(([k, x]) => `${k}：${x.length}回`).join('、'));

  // 途中まで引いてから、または一巡を引き切ってから開き直す。前回の最初の6枚と、直前の6枚が出ないか。
  // 引き切った直後の「ほかの6枚」に、直前の6枚が出ないか
  const lap = Math.ceil(ds.length / 6), laps = +opt('laps', 150), s2 = box(), jobs = [...Array(laps).fill(lap)]; for (let k = 1; k <= lap + 2; k++) if (k !== lap) jobs.push(...Array(15).fill(k));
  for (let i = jobs.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [jobs[i], jobs[j]] = [jobs[j], jobs[i]]; }
  let open = [], end = [], wasLap = false, lapBack = 0, midBack = 0, endBack = 0, next = 0, afterWrap = 0;
  let round = new Set(), count = 0, early2 = 0, forced = 0, gap = 1e9; const at = {}; // 一巡は、開き直しをまたいで数える
  for (const k of jobs) {
    const d = dealer(all, s2); let hand = [];
    for (let i = 0; i < k; i++) {
      const { cards, wrap } = d.deal(kind), ids = cards.map(c => c.d.id), hit = a => ids.filter(x => a.includes(x)).length;
      const left = ds.filter(d => !round.has(d.id)).map(d => d.id), was = ids.filter(x => !left.includes(x)); if (was.length > Math.max(0, 6 - left.length)) early2++; // 残りがあるのに既出を混ぜた
      if (left.length <= 6 && wrap) round = new Set(was); else ids.forEach(x => round.add(x));
      for (const x of ids) { if (at[x] !== undefined) gap = Math.min(gap, count - at[x]); at[x] = count; } count += 6;
      // 前回の最初の6枚は、一巡の残りにほかの見本が6枚もないときだけ出てよい
      const must = !i && left.length > 0 && left.filter(x => !open.includes(x) && !end.includes(x)).length < 6; if (must) forced += ids.filter(x => open.includes(x) && left.includes(x)).length;
      if (!i) { const over = ids.filter(x => open.includes(x) && !(must && left.includes(x))).length; if (wasLap) lapBack += over; else midBack += over; endBack += hit(end); open = ids; } else { next += hit(hand); if (wrap) afterWrap++; }
      hand = ids;
    }
    end = hand; wasLap = k === lap;
  }
  ok(!early2, `開き直しをまたいで、一巡する前に既出を混ぜた ${early2}回（${jobs.reduce((a, b) => a + b, 0)}回引いた）`);
  ok(gap > ds.length / 3, `同じ見本がまた出るまで、いちばん短くて ${gap}枚`);
  console.log(`  一巡の残りがほかになく、前回の最初の6枚から出した ${forced}枚`);
  ok(!lapBack, `一巡を引き切って開き直し、前回の最初の6枚がまた出た ${lapBack}枚（${laps}回）`);
  ok(!midBack, `途中や二巡目で開き直し、前回の最初の6枚がまた出た ${midBack}枚（${jobs.length - laps}回）`);
  ok(!endBack, `開き直して、直前に見ていた6枚がまた出た ${endBack}枚（${jobs.length}回）`);
  ok(!next, `「ほかの6枚」に、直前の6枚がまた出た ${next}枚（うち一巡の直後 ${afterWrap}回）`);

  const t = Object.values(times), f = ds.map(d => cnt[d.id] || 0);
  console.log('まとめ ' + JSON.stringify({ gap, forced, back, lapBack, midBack, endBack, next, near: +(near.reduce((a, b) => a + b) / N).toFixed(3), min: Math.min(...t), max: Math.max(...t), fmin: Math.min(...f), fmax: Math.max(...f) }));

  // 絞り込みと「近いもの」
  let bad = 0; for (const taste of new Set(ds.map(d => d.taste))) { const inT = ds.filter(d => d.taste === taste); for (let i = 0; i < 50; i++) { const r = D.deal(kind, { taste }).cards; if (r.length !== Math.min(6, inT.length) || r.some(c => c.d.taste !== taste) || new Set(r.map(c => c.d.id)).size !== r.length) bad++; } }
  for (const d of ds) { const r = D.deal(kind, { near: { d, t: '' } }).cards, n = ds.filter(x => x.taste === d.taste).length; if (r[0].d !== d || r.length !== Math.min(6, n) || new Set(r.map(c => c.d.id)).size !== r.length || r.some(c => c.d.taste !== d.taste)) bad++; }
  ok(!bad, `絞り込みと「近いもの」の間違い ${bad}回`);
  // look（見た目の近さの組）があるものは、先に同じ組から並ぶか
  { let far = 0, n = 0; for (const d of ds.filter(d => d.look)) for (let i = 0; i < 20; i++) { n++; const r = dealer(all, box()).deal(kind, { near: { d, t: '' } }).cards, same = ds.filter(x => x.look === d.look && x.taste === d.taste).length; if (r.filter(c => c.d.look === d.look).length !== Math.min(6, same)) far++; } if (n) ok(!far, `「近いもの」で同じ見た目の組が先に出なかった ${far}/${n}回`); }
  const o = []; for (let i = 0; i < 1000; i++) o.push(D.one(kind)); const od = Object.values(group(o, c => c.d.id)).map(x => x.length);
  ok(od.length === ds.length, `おまかせ1000回 出た種類 ${od.length}/${ds.length}。1種あたり ${range(od)}回、配色 ${new Set(o.map(c => c.d.id + c.t)).size}/${want}`);
}
// 前の版の記録や、壊れた記録が残っている環境
{ let bad = 0; const olds = ['', '{', 'null', '[]', '5', '"x"', '{"recent":5,"used":7,"first":3}', '{"first":{"html":"x","ui":[null,"なくなったもの"]}}', '{"recent":{"html":"x","ui":[1,null,"なくなったもの"]},"used":{"pricing-page":"a","なくなったもの":["a"]}}', JSON.stringify({ recent: { html: all.filter(d => d.kind === 'html').slice(0, 13).map(d => d.id) }, used: Object.fromEntries(all.map(d => [d.id, ['', 'zz', 'a', 'b']])) })];
  for (const o of olds) for (const k of ['html', 'ui']) try { const m = { getItem: () => o, setItem() {} }, r = dealer(all, m).deal(k).cards; if (new Set(r.map(c => c.d.id)).size !== 6 || r.some(c => !c.d.themes.some(t => t.id === c.t))) bad++; } catch { bad++; }
  ok(!bad, `前の版や壊れた記録 ${olds.length}通りで引けなかった ${bad}回`); }
// 記録が使えない環境
const broken = { getItem() { throw 1; }, setItem() { throw 1; } }; ok(dealer(all, broken).deal('ui').cards.length === 6 && dealer(all, undefined).deal('html').cards.length === 6, '記録が使えなくても引ける');
console.log(ng ? `\n${ng}件の問題` : '\nすべて通りました'); process.exit(ng ? 1 : 0);
