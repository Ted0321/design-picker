// 提案（JSON）を確かめて、画面に出す HTML にする。2択の画面と、チャットに出すページの両方で使う
export const PARTS = { direction: '方向', hero: '主役', layout: '構図', type: '書体', colors: '色', motion: '動き・手ざわり', avoid: '避ける物' };
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), str = v => typeof v === 'string' && v.trim();
export function check(p) {
  const bad = []; if (!p || typeof p !== 'object' || Array.isArray(p)) return ['提案は { } の形の JSON にする'];
  for (const k of ['direction', 'hero', 'layout', 'type', 'motion']) if (!str(p[k])) bad.push(`${k}（${PARTS[k]}）を1〜2文で書く`); else if (p[k].length > 160) bad.push(`${k}（${PARTS[k]}）が長い。160字まで`);
  if (!Array.isArray(p.colors) || p.colors.length < 3 || p.colors.length > 6 || !p.colors.every(c => str(c?.name) && /^#[0-9a-f]{6}$/i.test(c.hex))) bad.push('colors は { "name": "地", "hex": "#f7f2e8" } の形で3〜6個');
  if (!Array.isArray(p.avoid) || !p.avoid.length || p.avoid.length > 4 || !p.avoid.every(str)) bad.push('avoid は、わざと避ける物を1〜4個');
  if (p.guess !== undefined && (!Array.isArray(p.guess) || !p.guess.every(k => PARTS[k]))) bad.push('guess は、確かでない項目の名前の並び：' + Object.keys(PARTS).join('、'));
  if (p.why !== undefined && (!Array.isArray(p.why) || p.why.length > 3 || !p.why.every(w => Number.isInteger(w?.q) && (w.note === undefined || str(w.note))))) bad.push('why は { "q": 8, "note": "ひとこと" } の形で3個まで');
  if (!str(p.mock)) bad.push('mock に、完成予想図のファイル（.html .svg .png .webp）の場所を書く'); return bad;
}
// 前の提案から変わった項目
export const changed = (p, old) => old ? [...Object.keys(PARTS).filter(k => JSON.stringify(p[k]) !== JSON.stringify(old[k])), ...(p.mockSum !== old.mockSum ? ['mock'] : [])] : [];
// why：[{ src, note }]。mock：完成予想図の HTML（iframe か img）
export function card(p, { why, mock, old, knobs }) {
  const diff = changed(p, old), tag = k => (diff.includes(k) ? '<i class="new">直しました</i>' : '') + (p.guess?.includes(k) ? '<i class="maybe">ここは仮</i>' : '');
  const row = (k, body) => `<div class="row"><dt>${PARTS[k]}${tag(k)}</dt><dd>${body}</dd></div>`;
  return `<div class="plan"><div class="look"><div class="mock">${mock}</div><p class="cap">完成予想図（向きを確かめるための簡単な絵）${diff.includes('mock') ? '<i class="new">直しました</i>' : ''}</p>${knobs ? '<div id="knobs"></div>' : ''}</div>
<div class="words"><p class="lead">${esc(p.direction)}${tag('direction')}</p>
<div class="colors">${p.colors.map(c => `<span data-hex="${c.hex.toLowerCase()}"><b style="background:${c.hex}"></b>${esc(c.name)}<small>${esc(c.hex)}</small></span>`).join('')}${tag('colors')}</div>
<dl>${['hero', 'layout', 'type', 'motion'].map(k => row(k, esc(p[k]))).join('')}${row('avoid', p.avoid.map(esc).join('、'))}</dl>
${why.length ? `<p class="cap">効いた選択</p><div class="why">${why.map(w => `<figure><img src="${w.src}" alt="選んだ画像"><figcaption>${esc(w.note)}</figcaption></figure>`).join('')}</div>` : ''}</div></div>`;
}
export const CSS = `.plan{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:28px;align-items:start}.plan p,.plan dl,.plan dd,.plan figure{margin:0}.plan i{font:600 12px/1 system-ui,sans-serif;padding:4px 8px;border-radius:99px;margin-left:8px;white-space:nowrap;vertical-align:middle}.plan .maybe{background:#fde9b8;color:#5c4300}.plan .new{background:#cfe9d6;color:#0f4a26}
.mock{border-radius:14px;overflow:hidden;box-shadow:0 0 0 1px var(--line,#ddd);aspect-ratio:16/9;background:#fff;position:relative;container-type:inline-size}.mock img{display:block;width:100%;height:100%;object-fit:contain}.mock iframe{border:0;width:1440px;height:810px;position:absolute;left:0;top:0;transform-origin:0 0}
.cap{font-size:14px;color:var(--sub,#666);padding:8px 0}.lead{font-size:22px;font-weight:700;line-height:1.5;text-wrap:pretty}.colors{display:flex;flex-wrap:wrap;gap:12px;margin:16px 0;align-items:center}.colors span{display:grid;justify-items:center;font-size:13px;gap:2px}.colors b{width:58px;height:58px;border-radius:12px;box-shadow:inset 0 0 0 1px #0002}.colors small{color:var(--sub,#666);font-size:11px}
.row{display:grid;grid-template-columns:104px 1fr;gap:12px;padding:10px 0;border-top:1px solid var(--line,#ddd);font-size:16px;line-height:1.6}.row dt{font-weight:700;font-size:14px;padding-top:2px}.row dt i{display:table;margin:6px 0 0}.why{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.why img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:8px}.why figcaption{font-size:13px;line-height:1.5;color:var(--sub,#666);padding-top:4px}
@media(max-width:900px){.plan{grid-template-columns:minmax(0,1fr);gap:12px}.row{grid-template-columns:84px 1fr}}`;
