// 全部の見本を実際に開き、読み込みの失敗、画面のエラー、はみ出し、足りない画像を数える。Node 22 以上と Chrome か Edge が要る。
//   node tests/designs.mjs           元の色、幅1440
//   node tests/designs.mjs a         配色 a（b も同じ）
//   node tests/designs.mjs "" 390    スマホの幅
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGNS, chrome, loadDesigns, sleep, until } from '../tools/lib.mjs';

const [theme = '', width = '1440'] = process.argv.slice(2), br = await chrome(), all = loadDesigns().filter(d => d.themes.some(t => t.id === theme));
const SLOW = /開き終わらない|調べられない|スワイプで送れない/, REPLY = 700, notes = [];

// again は開き直しの時。GPU のない機械では、立体を CPU で描く見本が8秒に間に合わないことがあるので、24秒まで待つ。
// ただし、待てば開くだけの見本は通さない。8秒を超えた物は、開いたあと操作にすぐ答えるか（5回の真ん中が0.7秒まで）も調べる
async function look(d, again) {
  const sec = again ? 24 : 8;
  const bad = new Set(), url = {}; let loaded = false;
  const t = await br.tab('', { w: +width, h: width < 600 ? 844 : 810, on: ({ method, params: p }) => {
    if (method === 'Page.loadEventFired') loaded = true;
    if (method === 'Network.requestWillBeSent') url[p.requestId] = p.request.url;
    if (method === 'Network.loadingFailed' && !p.canceled) bad.add(`読み込み ${p.errorText} ${(url[p.requestId] || '').slice(0, 120)}`);
    if (method === 'Network.responseReceived' && p.response.status >= 400) bad.add(`読み込み ${p.response.status} ${p.response.url.slice(0, 120)}`);
    if (method === 'Runtime.exceptionThrown') bad.add('エラー ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text).slice(0, 200));
    if (method === 'Runtime.consoleAPICalled' && p.type === 'error') bad.add('エラー ' + p.args.map(a => a.value || a.description).join(' ').slice(0, 200));
  } });
  loaded = false;
  await t.s('Page.navigate', { url: pathToFileURL(path.join(DESIGNS, d.folder, 'index.html')).href + (theme && '?theme=' + theme) });
  const began = Date.now(); while (!loaded && Date.now() - began < sec * 1000) await sleep(100);
  const took = Date.now() - began;
  await sleep(1200);
  if (!loaded) bad.add(`${sec}秒たっても開き終わらない`);
  else if (again) {
    const ms = []; for (let i = 0; i < 5; i++) { const t0 = Date.now(); await t.ev('1'); ms.push(Date.now() - t0); await sleep(100); }
    const mid = ms.sort((a, b) => a - b)[2]; notes.push(`${d.folder} 開くまで${(took / 1000).toFixed(1)}秒、反応${mid}ミリ秒`);
    if (took > 8000 && mid > REPLY) bad.add(`開くまで${(took / 1000).toFixed(1)}秒かかり、開いたあとも重くて操作に答えない（反応${mid}ミリ秒）`);
  }
  const r = await t.ev(`JSON.stringify([document.body.innerText.trim().length, document.documentElement.scrollWidth - innerWidth, document.documentElement.dataset.theme || '', [...document.images].filter(i => i.complete && !i.naturalWidth && i.getAttribute('src')).length])`);
  if (!r) bad.add('中を調べられない');
  else {
    const [chars, over, th, img] = JSON.parse(r);
    if (chars < 20) bad.add('文字がほとんどない');
    if (over > 1) bad.add(`横に${over}pxはみ出す`);
    if (theme && th !== theme) bad.add('配色が替わらない');
    if (img) bad.add(`出ない画像 ${img}枚`);
  }
  if (width < 600 && d.kind === 'html' && !SLOW.test([...bad]) && await t.ev('document.documentElement.scrollHeight<=innerHeight+50')) { // 資料は、左右のスワイプで1枚ずつ送れるか
    const seen = `[...document.querySelectorAll('section')].findIndex(s=>{const r=s.getBoundingClientRect(),c=getComputedStyle(s);return c.visibility!=='hidden'&&c.display!=='none'&&+c.opacity>.3&&r.left<200&&r.right>200&&r.top<430&&r.bottom>410})`, here = `location.href.split('#')[0]`, at = await t.ev(here);
    const swipe = async (a, b) => { const p = x => [{ x, y: 420 }], send = (type, touchPoints) => t.s('Input.dispatchTouchEvent', { type, touchPoints }); await send('touchStart', p(a)); for (const k of [.3, .6, 1]) await send('touchMove', p(a + (b - a) * k)); await send('touchEnd', []); };
    const wait = i => until(async () => await t.ev(seen) === i, 20000); // 送る動きが終わるまで待つ。重い見本は、混んだ機械では何秒もかかる
    const still = async () => { let was, same = 0; await until(async () => { const now = await t.ev(`JSON.stringify([...document.querySelectorAll('section')].map(s=>{const r=s.getBoundingClientRect();return [r.left,r.top,getComputedStyle(s).opacity]}))`); same = now === was ? same + 1 : 0; was = now; return same >= 5; }, 20000, 150); }; // 0.75秒続けて動かなくなるまで
    await t.s('Emulation.setTouchEmulationEnabled', { enabled: true });
    await until(async () => await t.ev(seen) >= 0); await still(); const a = await t.ev(seen); await swipe(320, 100); const next = await wait(a + 1); await still(); await swipe(80, 320); const back = await wait(a);
    if (await t.ev(here) !== at) bad.add('右へのスワイプで、ブラウザが前のページへ戻る'); else if (!next || !back) bad.add(`スワイプで送れない（${a}枚目から。次へ ${!!next}、戻る ${!!back}）`);
  }
  await t.close();
  return [...bad];
}
const q = [...all], again = []; let failed = 0;
const tell = (d, bad) => { failed++; console.log(`× ${d.folder}\n    ${bad.join('\n    ')}`); };
await Promise.all([1, 2, 3, 4].map(async () => { while (q.length) { const d = q.shift(), bad = await look(d); if (bad.some(x => SLOW.test(x))) again.push(d); else if (bad.length) tell(d, bad); } }));
// PC や通信が混み合うと時間切れになる。遅かったものだけ、1つずつ開き直して決める
for (const d of again) { await sleep(1500); const bad = await look(d, true); if (bad.length) tell(d, bad); } // 前の見本の描き残しに巻き込まれないよう、間を空ける
if (again.length) console.log(`1回目は時間切れで、1つずつ開き直したもの ${again.length}種：${again.map(d => d.folder).join('、')}\n    ${notes.join('\n    ')}`);
console.log(`${all.length}種を開いた（${theme ? '配色 ' + theme : '元の色'}、幅${width}）。問題のあったもの ${failed}種`);
await br.quit(); process.exit(failed ? 1 : 0);
