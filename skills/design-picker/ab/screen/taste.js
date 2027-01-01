// 10回の答えから好みを読み、次の2枚を決める。道具（ab.mjs）と試験が使う。AI も通信も使わない。
// 考え方：好みを「特徴ごとの重み」とみなし、ありうる重みを3000通り用意する。答えるたびに、その答えと合う重みを残していく。
// 残った重みの向きがそろっていれば「分かった」、割れていれば「不明」。色も同じで、選んだ物と選ばなかった物の差から読む（色だけを聞く問いは出さない）。
(() => {
  const DIMS = ['light', 'vivid', 'hues', 'warm', 'art', 'depth', 'weight', 'lively', 'dense', 'm', 'g', 'h'], D = 9, N = 3000, ROUNDS = 10; // 最後の3つは書体
  const ASK = { light: '明るさ', vivid: '色の鮮やかさ', hues: '色数', warm: '色の暖かさ', art: '絵と文字のどちらが主役か', depth: '平面か立体か', lively: '静かかにぎやかか', dense: '余白と情報量', weight: '文字の太さ', face: '書体', motion: '動き' };
  const COLOUR = { light: ['暗い画面', '明るい画面'], vivid: ['おさえた色', '鮮やかな色'], hues: ['色数をしぼる', '色数が多い'], warm: ['青や緑の涼しい色', '赤や黄の暖かい色'], lively: ['静か', 'にぎやか'], weight: ['細い文字', '太い文字'] };
  // 作る物の種類ごとの言葉。html は資料、ui は LP、管理画面、アプリ
  const KINDS = { html: { ...COLOUR, art: ['文字が主役', '絵が主役'], depth: ['平らな面', '立体や光の質感'], dense: ['余白が広い', '情報が多い'] },
    ui: { ...COLOUR, art: ['文字や表で見せる', '絵や図で見せる'], depth: ['平らな面', '立体やつまみの手ざわり'], dense: ['ひとつに絞る', '一度に見渡す'] } };
  const FACE = { m: '明朝や筆の文字', g: 'ゴシック', h: '手書きや丸い文字' }, NAME = { m: '明朝', g: 'ゴシック', h: '手書き文字' }, SURE = .8, STRONG = .9;
  // 雰囲気の遠さ（world）と、構図や見せ方の遠さ（form）を測る時の重み
  const AIR = { light: 1, vivid: .8, warm: .6, hues: .3, lively: 1, depth: .7, weight: .4, art: .5, dense: .4 }, FORM = .62;
  const rng = seed => { let a = seed >>> 0 || 1; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const sig = v => 1 / (1 + Math.exp(-v)), H = p => p < 1e-6 || p > 1 - 1e-6 ? 0 : -p * Math.log(p) - (1 - p) * Math.log(1 - p);

  // all：特徴の表（grid は明るさの配置。あれば構図の遠さに使う）。avoid：前の回に出した見本。fit：目的に合う見本（なければ全部同じ扱い。あれば、目的に合うことを、前の回と重ならないことより優先する）
  function taste(all, seed = 1, kind = 'html', { avoid = [], fit = [] } = {}) {
    const WORD = KINDS[kind], cls = f => f === 'b' ? 'm' : f, skip = new Set(avoid), meet = new Set(fit), unit = g => { if (!g) return null; const m = g.reduce((a, b) => a + b, 0) / g.length, d = g.map(v => v - m), s = Math.sqrt(d.reduce((a, b) => a + b * b, 0)) || 1; return Float32Array.from(d, v => v / s); };
    const cards = all.map((c, i) => ({ i, c, f: cls(c.face), g: unit(c.grid), v: DIMS.map(k => k in c.x ? c.x[k] : (cls(c.face) === k ? .7 : -.25) * (cls(c.face) === 'd' ? 0 : 1)) }));
    const r0 = rng(20261231), gauss = () => Math.sqrt(-2 * Math.log(1 - r0())) * Math.cos(6.283185307 * r0()), W = Array.from({ length: N }, () => ({ b: gauss() * .5, w: DIMS.map(gauss) }));
    const use = (p, v) => { let s = p.b; for (let k = 0; k < v.length; k++) s += p.w[k] * v[k]; return s; }, shown = new Map(), given = new Set(), key = h => h.map(a => a.left + ',' + a.right + ',' + a.chose).join('|');

    function read(history) {
      const lw = W.map(p => { let s = 0; for (const a of history) { const L = use(p, cards[a.left].v), R = use(p, cards[a.right].v);
        if (a.chose === 'neither') s += Math.log(1 - sig(1.6 * L)) + Math.log(1 - sig(1.6 * R)); // どちらもちがう：2枚とも好きではない
        else { const [w, l] = a.chose === 'left' ? [L, R] : [R, L]; s += Math.log(sig(2 * (w - l))) + .4 * Math.log(sig(1.6 * w)); } } return s; });
      const top = Math.max(...lw), q = lw.map(v => Math.exp(v - top)), sum = q.reduce((a, b) => a + b, 0), mean = DIMS.map(() => 0), up = DIMS.map(() => 0), face = { m: 0, g: 0, h: 0 }, over = { mg: 0, gh: 0, hm: 0 }; let b = 0;
      W.forEach((p, i) => { const t = q[i] / sum; b += t * p.b; for (let k = 0; k < DIMS.length; k++) { mean[k] += t * p.w[k]; if (p.w[k] > 0) up[k] += t; } const [m, g, h] = p.w.slice(D); face[m > g && m > h ? 'm' : g > h ? 'g' : 'h'] += t; if (m > g) over.mg += t; if (g > h) over.gh += t; if (h > m) over.hm += t; });
      return { mean, up, face, over, b, q, sum };
    }
    const like = (now, c) => { let s = now.b; for (let k = 0; k < DIMS.length; k++) s += now.mean[k] * c.v[k]; return s; };
    const world = (a, b) => { let s = a.f !== b.f ? .5 : 0; for (let k = 0; k < D; k++) s += AIR[DIMS[k]] * Math.min(1.4, Math.abs(a.v[k] - b.v[k])); return s; };
    // 構図や見せ方の遠さ：主役の種類、明るさの配置、絵の割合、情報量、立体感
    const form = (a, b) => { let r = 0; if (a.g && b.g) for (let k = 0; k < a.g.length; k++) r += a.g[k] * b.g[k]; const d = k => Math.min(1, Math.abs(a.v[DIMS.indexOf(k)] - b.v[DIMS.indexOf(k)])); return (a.c.lead !== b.c.lead ? .45 : 0) + .35 * (1 - Math.abs(r)) + .25 * d('art') + .25 * d('dense') + .15 * d('depth'); };

    // 今の答えにいちばん合う2枚を選ぶ。1〜3問は世界観が正反対、4〜7問は選ばれた方向の中で見せ方の違う物、8〜10問は好みの近くで決め手になる物
    function choose(history, id, n, used, tight) {
      const now = read(history), rand = rng(seed * 7919 + n * 104729 + [...id].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0) | 0, 7)), step = n < 3 ? 0 : n < 7 ? 1 : 2, no = history.filter(a => a.chose === 'neither').flatMap(a => [cards[a.left], cards[a.right]]);
      const near = c => no.length ? Math.max(...no.map(r => { let s = 0; for (let k = 0; k < D; k++) s += (c.v[k] - r.v[k]) ** 2; return Math.exp(-s / 2); })) : 0, fits = c => !meet.size || meet.has(c.c.id), pull = step ? .5 + .13 * n : .12 * n;
      let pool = cards.filter(c => !used.has(c.c.id) && !(tight && (given.has(c.c.id) || !meet.size && skip.has(c.c.id)))).map(c => ({ c, s: pull * like(now, c) - 1.6 * near(c) - (fits(c) ? 0 : meet.size >= 24 ? 1000 : step ? 5 : 2.5) - (meet.size && skip.has(c.c.id) ? 3 : 0) + rand() * (step ? .5 : 3) }));
      if (!step && tight) { const luck = new Map(); pool = pool.filter(p => { const id = p.c.c.id; if (!luck.has(id)) luck.set(id, rand() < .45); return luck.get(id); }); } // 始まりがいつも同じ顔ぶれにならないよう、出す見本をくじで絞る
      if (step) { // 好みに近い物だけに絞る。同じ見本は、いちばん合う配色の1枚だけを残す
        const best = new Map(); for (const p of pool) if (!(best.get(p.c.c.id)?.s >= p.s)) best.set(p.c.c.id, p); pool = [...best.values()].sort((a, b) => b.s - a.s).slice(0, step === 1 ? 26 : 16); }
      // ありうる好みの中から160通りを取り、答えが割れる対ほど、聞く値打ちがあるとみる
      const M = 160, take = []; let at = 0, acc = now.q[0]; for (let j = 0; j < M; j++) { const u = (j + .5) / M * now.sum; while (acc < u && at < N - 1) acc += now.q[++at]; take.push(W[at]); } for (const p of pool) p.u = Float32Array.from(take, w => use(w, p.c.v));
      const info = (a, b) => { let m = 0, e = 0; for (let j = 0; j < M; j++) { const p = sig(2 * (a.u[j] - b.u[j])); m += p; e += H(p); } return H(m / M) - e / M; };
      let best = -1e9, pair; for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) { const a = pool[i], b = pool[j]; if (a.c.c.id === b.c.c.id) continue; const w = world(a.c, b.c); if (!step && tight && w < 3) continue; const f = form(a.c, b.c); if (tight && f < FORM) continue;
        const s = (a.s + b.s) / 2 + .6 * Math.min(a.s, b.s) + (step ? 3 : 2) * info(a, b) + [.9 * w, -.15 * w, -.7 * w][step] + [.3, 1, 1.2][step] * f + rand() * (step ? .25 : 2.5); if (s > best) { best = s; pair = [a.c.i, b.c.i]; } }
      if (!pair) return null; if (rand() < .5) pair.reverse(); return { left: pair[0], right: pair[1], asked: ['world', 'show', 'final'][step] };
    }
    // history = [{ left, right, chose, asked }]。同じ答え方なら、いつも同じ2枚を返す（1つ戻っても対は変わらない）
    function next(history) {
      if (history.length >= ROUNDS) return null; const id = key(history); if (shown.has(id)) return shown.get(id);
      const used = new Set(history.flatMap(a => [cards[a.left].c.id, cards[a.right].c.id])); return choose(history, id, history.length, used, true) || choose(history, id, history.length, used, false); // 条件に合う対が尽きたら、前の回の物も使う（同じ回の見本は使わない）
    }
    // 画面に出した見本だけを「見せた」に数える（先読みの分は数えない）。戻って答え直した先でも、同じ見本は出さない
    const show = (p, history) => { shown.set(key(history), p); for (const i of [p.left, p.right]) given.add(cards[i].c.id); };
    const save = () => ({ shown: [...shown], given: [...given] }), load = o => { for (const [k, v] of o.shown) shown.set(k, v); for (const i of o.given) given.add(i); };

    // スマホの予備（1枚のページ）の、全部の問い。先に作っておくので、分かれ道は SPLIT の問いの答えだけで決める（番号は0から。どちらもちがうは左と同じ道）
    // 返り値：問いごとの [{ when, left, right, asked }]。when は前の答えの形で、R 右、L 右ではない、* どれでも。1人が通る道の中では、同じ見本は1度しか使わない
    function plan(split = SPLIT) {
      const Q = [], used = new Set();
      for (let n = 0; n < ROUNDS; n++) { const on = split[n], here = [], past = new Set(used), off = p => !p || meet.size >= 24 && [p.left, p.right].some(i => !meet.has(cards[i].c.id));
        for (let m = 0; m < 2 ** on.length; m++) { const when = Array.from({ length: n }, (_, i) => on.includes(i) ? 'LR'[m >> on.indexOf(i) & 1] : '*').join('');
          const hist = Q.flatMap((q, i) => { const may = q.filter(v => [...v.when].every((c, j) => c === '*' || when[j] === '*' || c === when[j])); return when[i] !== '*' && may.length === 1 ? [{ ...may[0], chose: when[i] === 'R' ? 'right' : 'left' }] : []; });
          let p = choose(hist, 'page' + when, n, used, true) || choose(hist, 'page' + when, n, used, false); if (off(p)) p = choose(hist, 'page' + when, n, past, true) || choose(hist, 'page' + when, n, past, false); if (!p) return null; // 目的に合う見本が足りなければ、同じ問いの別の道（同時には見ない）と同じ物を使う
          for (const i of [p.left, p.right]) used.add(cards[i].c.id); here.push({ when, ...p }); }
        Q.push(here); }
      return Q;
    }

    function profile(history, removed = []) {
      const now = read(history), known = [], unknown = [], out = new Set(removed), won = history.flatMap((a, i) => a.chose === 'neither' ? [] : [{ q: i + 1, w: cards[a[a.chose]], l: cards[a[a.chose === 'left' ? 'right' : 'left']] }]);
      // はっきり：確かさが高く、支える答えが逆向きの答えの2倍より多い。やや：それより弱い。2回以上の支えがなければ言わない
      const two = n => Math.round(n * 100) / 100, level = (p, from, against) => p >= STRONG && from.length > 2 * against.length ? 'はっきり' : 'やや';
      const add = (k, word, value, p, sure, from, against = []) => { const o = { key: k, about: ASK[k], says: word, value, sure: two(p), from, against }; if (out.has(k)) unknown.push({ key: k, about: ASK[k], value: '不明', reason: '本人が外した', was: word }); else if (sure && from.length > 1) known.push({ ...o, strength: level(p, from, against) }); else unknown.push({ key: k, about: ASK[k], value: '不明', leaning: p > .6 ? word : undefined, sure: two(p) }); };
      for (const k of Object.keys(WORD)) { const d = DIMS.indexOf(k), hi = now.up[d] > .5, p = Math.max(now.up[d], 1 - now.up[d]), gap = h => (h.w.v[d] - h.l.v[d]) * (hi ? 1 : -1), from = won.filter(h => gap(h) > .25).map(h => h.q), against = won.filter(h => gap(h) < -.25).map(h => h.q); add(k, WORD[k][+hi], hi ? 'high' : 'low', p, from.length > against.length && p >= SURE, from, against); }
      const [f, p] = Object.entries(now.face).sort((a, b) => b[1] - a[1])[0], beat = won.filter(h => h.w.f === f && h.l.f !== f && h.l.f !== 'd').map(h => h.q), lost = won.filter(h => h.l.f === f && h.w.f !== f && h.w.f !== 'd').map(h => h.q); add('face', FACE[f], f, p, p >= .7 && beat.length > lost.length, beat, lost);
      unknown.push({ key: 'motion', about: ASK.motion, value: '不明', reason: '止まった画像で選んだため、動きの好みは聞けていない' }); known.sort((a, b) => b.sure - a.sure);
      // 書体と太さが両方分かれば「細い明朝」のように1つの言葉にまとめる
      const chips = [], face = known.find(k => k.key === 'face'), wt = known.find(k => k.key === 'weight');
      for (const k of known) { if (k === wt && face) continue; chips.push(k === face && wt ? { keys: ['face', 'weight'], maybe: k.strength === 'やや' || wt.strength === 'やや', text: (wt.value === 'high' ? '太い' : '細い') + NAME[face.value] } : { keys: [k.key], maybe: k.strength === 'やや', text: k.says }); }
      const sc = known.filter(k => k.key !== 'face').map(k => [DIMS.indexOf(k.key), k.value === 'high' ? 1 : -1]), samples = won.map(({ q, w, l }) => ({ i: w.i, q, power: two(sc.reduce((s, [d, g]) => s + Math.max(0, g * (w.v[d] - l.v[d])) * Math.abs(now.mean[d]), 0) + (face && w.f === face.value && l.f !== w.f ? .5 : 0) + .05 * q), for: known.filter(k => k.from.includes(q)).map(k => k.says) })).sort((a, b) => b.power - a.power);
      const leads = {}; for (const { w, l } of won) if (w.c.lead !== l.c.lead) { (leads[w.c.lead] ||= { chose: 0, passed: 0 }).chose++; (leads[l.c.lead] ||= { chose: 0, passed: 0 }).passed++; }
      return { known, unknown, chips, samples, leads };
    }
    return { next, plan, show, save, load, read, like, world, form, profile, cards, rounds: ROUNDS };
  }
  const SPLIT = [[], [], [], [], [], [], [0], [1], [2], [0, 1]];
  // 表紙の案を決める：A対B、勝った物対C。どちらもちがえば、次の案を1枚だけ見せて聞く
  function cup(n) {
    const next = h => { let best = null; for (const a of h) best = a.chose === 'neither' ? null : a[a.chose]; if (h.length >= n - 1) return null; const c = h.length + 1; return !h.length ? { left: 0, right: 1, asked: 'cover' } : best === null ? { left: c, right: null, asked: 'cover' } : { left: best, right: c, asked: 'cover' }; };
    return { rounds: n - 1, show() {}, save() {}, load() {}, next };
  }
  Object.assign(taste, { DIMS, KINDS }); globalThis.taste = taste; globalThis.cup = cup;
})();
