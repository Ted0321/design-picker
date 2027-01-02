// 完成予想図を裏の Chrome で開き、チャットに出す画像を撮り、つまみが使える位置を確かめる。
// 読めない、はみ出す、重なる、変わらない位置は外す。片側にしか動かないつまみは出さない
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { SCREEN, sleep, step } from './lib.mjs';
import { chrome } from './chrome.mjs';
const JS = fs.readFileSync(path.join(SCREEN, 'knobs.js'), 'utf8'), STEPS = [-3, -2, -1, 0, 1, 2, 3]; new Function(JS)(); export const KNOBS = globalThis.KNOBS;
// 絵に、つまみの仕組みを足す。書体は、届くのを待たせずに読む
export const wire = (html, pos) => { html = html.replace(/<link\b(?=[^>]*fonts\.googleapis\.com\/css)(?![^>]*media=)/gi, `<link media="print" onload="this.media='all'" onerror="this.remove()"`); const s = `<script>${JS}\nwindow.KNOB=KNOBS.run();${pos ? `KNOB.set(${JSON.stringify(pos)});` : ''}</script>`, i = html.toLowerCase().lastIndexOf('</body>'); return i < 0 ? html + s : html.slice(0, i) + s + html.slice(i); };
// 書体が届かない時も、8秒で切り上げて代わりの書体のまま見る
const visit = async (t, f) => { await t.s('Page.navigate', { url: pathToFileURL(f).href }); await t.until(`location.protocol!=='about:'&&document.readyState!=='loading'&&(window.KNOB||!${/\.html$/.test(f)})`, 15000); await t.ev(`(async()=>{const e=Date.now()+8000,z=()=>new Promise(r=>setTimeout(r,60));while(Date.now()<e&&[...document.querySelectorAll('link[rel=stylesheet]')].some(l=>l.media==='print'))await z();await z();while(Date.now()<e&&document.fonts&&document.fonts.status!=='loaded')await z()})()`); };
// 絵の中の文字の、場所と色。飾りの後ろに隠れた文字も見つける
const TEXTS = String.raw`(()=>{const out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),seen=new Map();let n;const col=(e)=>{const c=getComputedStyle(e),svg=e instanceof SVGElement,m=(svg?c.fill:c.color).match(/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)/);if(!m)return null;let a=m[4]===undefined?1:+m[4];for(let p=e;p;p=p.parentElement)a*=+getComputedStyle(p).opacity;return[+m[1],+m[2],+m[3],a]};
while(n=w.nextNode()){const e=n.parentElement;if(!n.data.trim()||/^(SCRIPT|STYLE|TITLE)$/i.test(e.tagName)||e.closest('[aria-hidden=true],[data-deco],defs'))continue;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none')continue;const r=document.createRange();r.selectNodeContents(n);for(const b of r.getClientRects()){if(b.width<2||b.height<2)continue;let cut=false;for(let p=e;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);if(/hidden|clip/.test(s.overflowX+s.overflowY)&&!(p instanceof SVGElement)){const q=p.getBoundingClientRect();if(b.right>q.right+2||b.left<q.left-2||b.top>q.bottom||b.bottom<q.top)cut=true}}out.push({t:n.data.trim().slice(0,14),x:b.x,y:b.y,w:b.width,h:b.height,c:col(e),cut:cut||b.x<-2||b.y<-b.height*.2||b.right>1442||b.bottom>810+b.height*.2})}}
const D=[...document.querySelectorAll('[data-deco]')];D.forEach(d=>d.style.pointerEvents='auto');for(const o of out){const x=Math.min(1439,Math.max(0,o.x+o.w/2)),y=Math.min(809,Math.max(0,o.y+o.h/2));o.under=!!document.elementFromPoint(x,y)?.closest('[data-deco]')}D.forEach(d=>d.style.pointerEvents='');return out})()`;
const HIDE = `const h=document.createElement('style');h.id='hide-text';h.textContent='*{color:transparent!important;-webkit-text-stroke-color:transparent!important}svg text,svg tspan{fill:transparent!important;stroke:transparent!important}';document.head.append(h)`;
// 画像どうしの差と、文字の下の色との明暗の差。白い頁の中で測る
const JUDGE = String.raw`window.shots={};window.keep=async(k,src)=>{const i=new Image();i.src=src;await i.decode();const c=document.createElement('canvas');c.width=720;c.height=405;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0,720,405);shots[k]=x.getImageData(0,0,720,405).data};
window.diff=(a,b)=>{const p=shots[a],q=shots[b];let s=0;for(let i=0;i<p.length;i+=4)s+=Math.max(Math.abs(p[i]-q[i]),Math.abs(p[i+1]-q[i+1]),Math.abs(p[i+2]-q[i+2]));return s/(p.length/4)/255};
window.read=(k,ts)=>{const p=shots[k],lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4,Y=(r,g,b)=>.2126*lin(r)+.7152*lin(g)+.0722*lin(b);return ts.map(t=>{if(!t.c)return 0;const r=[],m=t.h*.22;for(let y=Math.max(0,(t.y+m)/2|0);y<Math.min(405,(t.y+t.h-m)/2);y++)for(let x=Math.max(0,t.x/2|0);x<Math.min(720,(t.x+t.w)/2);x+=2){const i=(y*720+x)*4,g=[p[i],p[i+1],p[i+2]],a=t.c[3],f=[0,1,2].map(j=>t.c[j]*a+g[j]*(1-a)),A=Y(...f),B=Y(...g);r.push((Math.max(A,B)+.05)/(Math.min(A,B)+.05))}r.sort((a,b)=>a-b);return r.length?r[Math.floor(r.length*.05)]:21})}`;
const hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 3 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > Math.min(a.h, b.h) * .3;
// 片側で使えない段を外す。悪い組み合わせにいちばん多く出てくる段から
function prune(use, axes, bad) { for (;;) { const now = bad.filter(b => axes.every(k => use[k].includes(b[k]))); if (!now.length) return; const n = {}; for (const b of now) for (const k of axes) if (b[k]) n[k + b[k]] = [(n[k + b[k]]?.[0] || 0) + 1 + Math.abs(b[k]) / 100, k, b[k]]; const [, k, v] = Object.values(n).sort((a, b) => b[0] - a[0])[0] || []; if (!k) { for (const a of axes) use[a] = [0]; return; } use[k] = use[k].filter(x => x !== v); } }

// file：mock。png：撮った画像の置き場所。返り値：{ image, base, use:{light:[…]}, off:{light:'出せない訳'} }
export async function examine(file, png, ms = 60000) { // ms：全部でかけてよい時間。過ぎたら Chrome を止めて、あきらめる

  const html = /\.html?$/i.test(file); if (!html) { if (/\.(png|webp)$/i.test(file)) { const to = png.replace(/\.png$/, path.extname(file).toLowerCase()); fs.copyFileSync(file, to); return { image: to, use: {}, off: { all: '完成予想図が HTML でないので、つまみは出ない' } }; } }
  const crew = [], hire = () => { const b = chrome({ gpu: false }); crew.push(b); return b; }, late = setTimeout(() => crew.forEach(b => b.then(b => b.quit(`絵の点検が${Math.round(ms / 1000)}秒で終わらない`), () => {})), ms), temp = png.replace(/\.png$/, '-look.html');
  try { const b = await hire();
    if (html) fs.writeFileSync(temp, wire(fs.readFileSync(file, 'utf8'))); const src = html ? temp : file, fresh = async b => { const judge = await b.tab(200, 200); await judge.ev(JUDGE); const t = await b.tab(1440, 810); t.judge = judge; await visit(t, src); await t.ev(`for(const a of document.getAnimations())try{a.finish()}catch{}`); return t; };
    const more = html ? [1].map(async () => fresh(await hire())) : []; more.forEach(m => m.catch(() => {})); const first = await fresh(b); // 1つ目が先に失敗しても、2つ目の失敗で命令ごと倒れないよう、先に受け止めておく
    step('絵を開いた'); await sleep(250); await first.shot(png); step('絵を撮った'); if (!html) return { image: png, use: {}, off: { all: '完成予想図が HTML でないので、つまみは出ない' } };
    const { base, deco } = await first.ev('({base:KNOB.base,deco:KNOB.deco})'), off = {}, use = { light: STEPS, weight: STEPS, lively: STEPS }, no = (k, why) => { off[k] = why; use[k] = [0]; };
    if (!base.bg || !base.text) no('light', '--bg と --text（#rrggbb）が :root にない'); if (!base['w-title']) no('weight', base.odd || '--w-title（100〜900の数字）が :root にない'); delete base.odd; if (!deco.some(d => d < 0) || !deco.some(d => d > 0)) no('lively', '消せる飾り data-deco="-1〜-3" と、足す飾り data-deco="1〜3" の両方が要る');
    if (Object.keys(off).length === 3) return { image: png, base, use: {}, off };
    // 1. 置き場所：太さと、足した飾り。はみ出し、切れ、文字どうしの重なり、飾りの下に隠れるのを見る
    const texts = async (t, p) => { await t.ev(`KNOB.set(${JSON.stringify(p)})`); return t.ev(TEXTS); }, start = await texts(first, {}), was = new Set(), notes = [], bad = []; start.forEach((a, i) => start.forEach((c, j) => { if (i < j && hit(a, c)) was.add(a.t + '|' + c.t); }));
    const flaw = ts => { const c = ts.find(t => t.cut); if (c) return `「${c.t}」がはみ出す`; const u = ts.find(t => t.under); if (u) return `「${u.t}」が飾りの下に隠れる`; for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) if (hit(ts[i], ts[j]) && !was.has(ts[i].t + '|' + ts[j].t)) return `「${ts[i].t}」と「${ts[j].t}」が重なる`; return ''; };
    for (const [weight, lively] of [...use.weight.map(w => [w, 0]), ...use.lively.filter(v => v > 0).map(v => [0, v])]) { const why = flaw(await texts(first, { weight, lively })); if (why) bad.push({ weight, lively, why }); }
    // 2. 読めるか：明るさ × 飾り。文字を消した絵を撮り、文字の下の色と比べる
    // 1つのブラウザで何枚も同時に撮ると待ち合ってかえって遅いので、ブラウザを2つに分ける。飾りは段を重ねていくので、明るさとの組み合わせは両端と真ん中を見る
    const judge = first.judge, ends = use.lively.filter(v => !v || Math.abs(v) === 3), grid = [...use.light.flatMap(light => ends.map(lively => ({ light, lively }))), ...use.lively.filter(v => !ends.includes(v)).map(lively => ({ light: 0, lively }))], dim = [], snap = async (t, k) => { const r = await t.s('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true }); await t.judge.ev(`keep(${JSON.stringify(k)},"data:image/jpeg;base64,${r.data}")`); };
    const key = p => `${p.light || 0},${p.weight || 0},${p.lively || 0}`, solo = [...new Map(Object.keys(use).flatMap(k => use[k].map(v => ({ [k]: v }))).map(p => [key(p), p])).values()], hide = (t, v) => t.ev(`document.querySelector('#hide-text').disabled=${!v}`);
    await Promise.all([first, ...await Promise.all(more)].map(async t => { if (t === first) for (const p of solo) { await t.ev(`KNOB.set(${JSON.stringify(p)})`); await snap(t, key(p)); } await t.ev(HIDE); await hide(t, false);
      for (let p; p = grid.shift();) { const ts = await texts(t, p); await hide(t, true); await snap(t, 'bg'); await hide(t, false); const r = await t.judge.ev(`read('bg',${JSON.stringify(ts)})`), i = r.findIndex(v => v < 4.5); if (i >= 0) dim.push({ ...p, why: `「${ts[i].t}」が読みにくい（明暗の差 ${r[i].toFixed(1)}。4.5 以上が要る）` }); } }));
    const zero = [...bad.filter(b => !b.weight && !b.lively), ...dim.filter(d => !d.light && !d.lively)]; if (zero.length) for (const z of zero) notes.push('つまみを動かす前から、' + z.why);
    prune(use, ['weight', 'lively'], bad); prune(use, ['light', 'lively'], dim);
    // 3. 変わるか：外へ1段ずつ、前の段と見比べる
    for (const k of Object.keys(use)) { if (off[k]) continue; const keep = [0], why = [...bad, ...dim].find(b => b[k])?.why; for (const dir of [-1, 1]) { let last = 0; for (const v of use[k].filter(v => v * dir > 0).sort((a, b) => Math.abs(a) - Math.abs(b))) if (await judge.ev(`diff(${JSON.stringify(key({ [k]: last }))},${JSON.stringify(key({ [k]: v }))})`) > (k === 'weight' ? .0012 : .004)) { keep.push(v); last = v; } }
      if (!keep.some(v => v < 0) || !keep.some(v => v > 0)) no(k, `${KNOBS.AXES[k][keep.some(v => v < 0) ? 'more' : 'less']}しても${notes[0] ? '読めない：' + notes[0] : why ? '使えない：' + why : '絵がほとんど変わらない'}`); else use[k] = keep.sort((a, b) => a - b); }
    for (const k of Object.keys(off)) delete use[k];
    const faces = []; for (const [k, v] of [['light', -1], ['light', 1], ['lively', 1]]) if (use[k]) { const n = v < 0 ? Math.min(...use[k]) : Math.max(...use[k]), to = png.replace(/\.png$/, `.${k}${n}.png`); await first.ev(`KNOB.set(${JSON.stringify({ [k]: n })})`); await sleep(60); await first.shot(to); faces.push(to); } // 書いた人が、真ん中では見えない所も見られるように
    step('つまみを確かめた'); return { image: png, ends: faces, base, use, off, notes };
  } finally { clearTimeout(late); await Promise.all(crew.map(b => b.then(b => b.quit(), () => {}))); // 起動の途中の物も、待って閉じる。残すと、命令がいつまでも終わらない
    try { fs.unlinkSync(temp); } catch {} }
}
// 絵を撮れない時の代わり。書かれた値だけを計算で確かめ、はみ出しが分からない分、太くするのは1段までにする
export function rough(html, e) {
  const base = KNOBS.read(k => html.match(new RegExp(`--${k}\\s*:\\s*([^;}]+)`))?.[1]), deco = [...html.matchAll(/data-deco\s*=\s*["']?(-?[1-3])/g)].map(m => +m[1]), use = {}; delete base.odd;
  const fair = light => { const o = KNOBS.at(base, { light }); return Object.entries(KNOBS.PAIRS).every(([k, on]) => !o[k] || on.every(g => !o[g] || KNOBS.ratio(o[k], o[g]) >= 4.5)); }, both = a => a.some(v => v < 0) && a.some(v => v > 0);
  if (base.bg && base.text && both(STEPS.filter(fair))) use.light = STEPS.filter(v => !v || fair(v)); if (base['w-title']) use.weight = [-2, -1, 0, 1].filter(v => v >= 0 || base['w-title'] > 300); if (both(deco)) use.lively = STEPS; if (!use.weight?.includes(-1)) delete use.weight;
  return { image: null, base, use, off: {}, notes: ['絵を撮れなかったので、つまみは計算だけで確かめた（' + String(e?.message || e).slice(0, 120) + '）。画像で確かめていないと伝える'] };
}
// 決まった位置の絵を撮る
export async function portrait(file, pos, to) { fs.writeFileSync(to + '.html', wire(fs.readFileSync(file, 'utf8'), pos)); const b = await chrome({ gpu: false }); try { const t = await b.tab(1440, 810); await visit(t, to + '.html'); await sleep(250); await t.shot(to + '.png'); } finally { await b.quit(); } return { html: to + '.html', image: to + '.png' }; }
