// 提案の絵を、その場で変える3つのつまみ。画面、絵（mock）の中、命令の側が、同じこのファイルを使う。
// 位置は -3〜3 で、0 が AI の提案そのまま。色は OKLab の明るさで動かし、地と文字を組にして、いつも読める差を保つ
(() => {
  const AXES = { light: { less: '暗く', more: '明るく', name: '明るさ' }, weight: { less: '文字を細く', more: '文字を太く', name: '文字の太さ' }, lively: { less: '静か', more: 'にぎやか', name: 'にぎやかさ' } };
  const PAIRS = { text: ['bg'], sub: ['bg', 'panel'], 'accent-text': ['bg'], 'panel-text': ['panel'], 'on-accent': ['accent'] }; // 文字の色と、それが載る地の色
  const COLORS = ['bg', 'panel', 'accent', 'text', 'sub', 'accent-text', 'panel-text', 'on-accent', 'art-1', 'art-2', 'art-3', 'art-4'], WEIGHTS = ['w-title', 'w-body'], SAFE = 5.6, STRONG = 8;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, gam = v => v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055;
  const rgb = h => { h = h.slice(1); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
  const lab = h => { const [r, g, b] = rgb(h).map(lin), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
  const raw = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]; };
  const hex = ([L, a, b]) => { L = clamp(L, 0, 1); for (let k = 1; ; k -= .05) { const c = raw([L, a * k, b * k]); if (k <= .05 || c.every(v => v > -.002 && v < 1.002)) return '#' + c.map(v => Math.round(255 * clamp(gam(clamp(v, 0, 1)), 0, 1)).toString(16).padStart(2, '0')).join(''); } }; // 出せない色は、鮮やかさだけを下げる
  const lum = h => { const [r, g, b] = rgb(h).map(lin); return .2126 * r + .7152 * g + .0722 * b; }, ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  // 元の色にいちばん近く、載る地の全部と読める差がある明るさを探す
  const fit = (h, on, want = SAFE) => { const [L, a, b] = lab(h), worst = c => Math.min(...on.map(g => ratio(c, g))); let best = h, top = worst(h); if (top >= Math.min(want, 7)) return h; for (let d = .01; d <= 1; d += .01) for (const l of [L + d, L - d]) { if (l < 0 || l > 1) continue; const k = l < .25 || l > .93 ? .5 : 1, c = hex([l, a * k, b * k]), r = worst(c); if (r >= want) return c; if (r > top) { top = r; best = c; } } return best; };
  // base：mock に書かれた値。pos：つまみの位置。返り値：その位置の値
  function at(base, pos) {
    const o = { ...base }, l = pos.light || 0, w = pos.weight || 0, v = pos.lively || 0, up = (a, b, t) => a + (b - a) * t;
    if (base.bg && (l || v)) {
      const B = lab(base.bg), dark = lum(base.bg) < .18, t = Math.abs(l) / 3; let L = B[0], turn = false; // 半端な灰色は、どの文字も読みにくい。端では、地と文字の明るさを入れ替える
      if (l && dark) L = l < 0 ? L * (1 - .62 * t) : l === 3 ? (turn = true, .93) : up(L, Math.max(.35, L + .06), l / 2); else if (l) L = l > 0 ? up(L, 1, t) : l === -3 ? (turn = true, .24) : up(L, Math.min(.76, L - .06), -l / 2);
      const s = v < 0 ? 1 + .2 * v : 1 + .17 * v, move = L - B[0], put = (k, l, c = s) => { const [L0, a, b] = lab(base[k]), more = dark && !turn && l > L0 && k !== 'accent' ? Math.min(1.8, l / Math.max(.08, L0)) : 1; o[k] = hex([l, a * c * more, b * c * more]); }; // 暗い色を明るくする時は、鮮やかさも足して濁らせない
      put('bg', L, turn && L > .8 ? s * .45 : s); if (base.panel) { const P = lab(base.panel)[0], d = P - B[0]; put('panel', clamp(turn ? L + (L > .8 ? -1 : 1) * Math.max(.05, Math.abs(d) * .5) : dark && l > 0 ? Math.max(P, Math.min(L + d, .43)) : L + d * (l < 0 && dark ? 1 - .4 * t : 1), .03, 1), turn && L > .8 ? s * .6 : s); }
      if (base.accent) put('accent', clamp(lab(base.accent)[0] + clamp(move * .3, -.12, .1), .3, .92)); for (const k of COLORS) if (k.startsWith('art-') && base[k]) { const A = lab(base[k])[0]; put(k, clamp(turn ? up(A, L, .55) : A + move * .7, .05, .98)); }
      for (const [k, on] of Object.entries(PAIRS)) if (base[k]) { const g = on.filter(x => o[x]).map(x => o[x]); if (v && k !== 'text') { const [L, a, b] = lab(base[k]); o[k] = hex([L, a * s, b * s]); } if (g.length) o[k] = fit(o[k], g, /^(panel-)?text$/.test(k) ? STRONG : turn ? 8.5 : l ? 7 : SAFE); }
    }
    if (w) for (const k of WEIGHTS) if (base[k]) { const n = +base[k], t = Math.abs(w) / 3; o[k] = Math.round(w < 0 ? up(n, Math.min(n, k === 'w-title' ? 300 : 350), t) : up(n, k === 'w-title' ? 900 : Math.min(900, n + 300), t)); }
    o.stroke = w > 0 && base['w-title'] >= 700 ? Math.round(w * (base['w-title'] - 600) / 300 * 10) / 1000 : 0; o.deco = v; return o; // stroke：もう太くできない書体に足す、文字の縁（em）
  }
  // :root に書かれた値を読む。太さは 100〜900 のどの数でもよい（850 や var(--x) を読んだ値も）
  const read = get => { const base = {}, v = k => String(get(k) ?? '').trim(); for (const k of COLORS) if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v(k))) base[k] = v(k).toLowerCase(); for (const k of WEIGHTS) { const n = { normal: 400, bold: 700 }[v(k)] || Number(v(k) || NaN); if (n >= 100 && n <= 900) base[k] = n; else if (v(k) && k === 'w-title') base.odd = `--w-title の値「${v(k).slice(0, 20)}」が、100〜900の数字ではない`; } return base; };
  const say = pos => Object.entries(AXES).filter(([k]) => pos[k]).map(([k, a]) => `${pos[k] > 0 ? a.more : a.less} ${Math.abs(pos[k])}`);
  // 絵の中で動く側。飾りは data-deco="-1〜-3"（はじめからあり、静かにすると大きい数から消える）と "1〜3"（にぎやかにすると足される）
  function run() {
    const root = document.documentElement, st = document.createElement('style'), css = getComputedStyle(root), base = read(k => css.getPropertyValue('--' + k));
    document.head.append(st); for (const e of document.querySelectorAll('body *')) if (e.namespaceURI.endsWith('xhtml') && parseFloat(getComputedStyle(e).fontSize) >= 40) e.setAttribute('data-knob-big', ''); // 小さい字に縁を足すと、つぶれる
    const deco = [...document.querySelectorAll('[data-deco]')];
    const set = pos => { const o = at(base, pos), v = pos.lively || 0; for (const k of [...COLORS, ...WEIGHTS]) if (k in base) root.style.setProperty('--' + k, o[k]); root.style.setProperty('--lively', v / 3); st.textContent = (o.stroke ? `[data-knob-big]{-webkit-text-stroke-width:${o.stroke}em}` : '') + '[data-deco]{pointer-events:none}'; for (const e of deco) { const d = +e.dataset.deco; e.style.setProperty('visibility', d > 0 ? v >= d ? 'visible' : 'hidden' : v <= -(4 + d) ? 'hidden' : 'visible', 'important'); } };
    set({}); addEventListener('message', e => { if (e.source === parent && e.data?.knobs) set(e.data.knobs); }); if (parent !== window) parent.postMessage({ ready: 1 }, '*'); return { base, set, deco: deco.map(e => +e.dataset.deco) };
  }
  globalThis.KNOBS = { AXES, PAIRS, at, read, say, run, ratio, lum, rgb };
})();
