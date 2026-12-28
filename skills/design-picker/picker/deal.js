// 見本の引き方。画面（index.html）と確認用のスクリプト（tests/deal.mjs）の両方がこれを使う。
//   ・同じ6枚の中に同じデザインは出さない。雰囲気は種類の多さに合わせて配る（多い雰囲気でも2〜3枚まで偏らない）
//   ・まだ出していないものを先に出す。全部出し終えたら混ぜ直す（wrap が true になる）。どこまで出したかは、開き直しても続きから数える
//   ・前に開いたときに出たものは後回しにする。前に開いたときの最初の6枚と、最後に見ていた6枚は、開き直した最初の6枚に出さない
//   ・配色は、デザインごとに3色をひと回りするまで同じ色を出さない。似た色が並びにくい組み合わせを選ぶ
(function (root) {
  const KEY = 'design-picker';
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  // 見た目に近い色の距離（0〜約760）。80より近いものを「似た色」とみなす
  const far = (a, b) => { if (!a || !b) return 999; const x = rgb(a), y = rgb(b), m = (x[0] + y[0]) / 2, d = x.map((v, i) => v - y[i]); return Math.sqrt((2 + m / 256) * d[0] ** 2 + 4 * d[1] ** 2 + (2 + (255 - m) / 256) * d[2] ** 2); };
  const NEAR = 80;
  const REST = .6;   // 前に出たもののうち、後回しにする数（種類の数に対する割合）

  // 似た色かどうかは何万回も調べるので、配色に番号を振り、一覧ごとに1回だけ表にしておく
  const tables = new WeakMap();
  function alikeOf(all) {
    if (tables.has(all)) return tables.get(all);
    const tones = [], kinds = [], no = new Map(all.map(d => [d, Object.fromEntries(d.themes.map(t => [t.id, (kinds.push(d.kind), tones.push(t.tone) - 1)]))])), size = tones.length, table = new Uint8Array(size * size);
    for (let i = 0; i < size; i++) for (let j = i; j < size; j++) if (kinds[i] === kinds[j] && far(tones[i], tones[j]) < NEAR) table[i * size + j] = table[j * size + i] = 1; // 種類の違うものは一緒に並ばないので比べない
    const alike = (a, b) => table[no.get(a.d)[a.t] * size + no.get(b.d)[b.t]] === 1;
    alike.no = c => no.get(c.d)[c.t]; alike.at = (i, j) => table[i * size + j]; // 番号のまま比べる速い道
    tables.set(all, alike); return alike;
  }

  function dealer(all, store, random = Math.random) {
    // 前の版の記録や壊れた記録が残っていても、いまあるデザインと配色の分だけを使う
    const mem = { recent: {}, used: {}, first: {}, lap: {} }; // 最近出たもの、使った配色、前に開いたときの最初の6枚、いまの一巡で出したもの
    try {
      const m = JSON.parse(store.getItem(KEY)) || {}, list = x => Array.isArray(x) ? x : [];
      for (const d of all) { const u = list((m.used || {})[d.id]).filter(t => d.themes.some(x => x.id === t)); if (u.length) mem.used[d.id] = [...new Set(u)]; }
      for (const k of new Set(all.map(d => d.kind))) for (const what of ['recent', 'first']) mem[what][k] = [...new Set(list((m[what] || {})[k]))].filter(id => all.some(d => d.id === id && d.kind === k));
      for (const [key, ids] of Object.entries(m.lap || {})) { const [, k, taste] = key.split('|'), ok = [...new Set(list(ids))].filter(id => all.some(d => d.id === id && d.kind === k && (!taste || d.taste === taste))); if (ok.length) mem.lap[key] = ok; }
    } catch {}
    const save = () => { try { store.setItem(KEY, JSON.stringify(mem)); } catch {} };
    const seen = {}, last = {};                       // 今回開いている間だけの記録
    const bag = k => seen[k] || (seen[k] = new Set(mem.lap[k]));
    const alike = alikeOf(all);

    // n 枚選ぶ。雰囲気ごとの枚数は、残っている種類の数に比例させる（9種ある雰囲気は1〜2枚、5種なら0〜1枚）。
    // こうすると、種類の多い雰囲気のデザインだけ出番が減ることがない。have はもう決まっている分。late(d) が大きいものほど後回し
    function spread(pool, n, late, have = []) {
      const rank = new Map(pool.map(d => [d, late(d) + random()])), rest = [...pool].sort((a, b) => rank.get(a) - rank.get(b)), full = pool.length + have.length;
      const tastes = mix([...new Set(rest.map(d => d.taste))]).map(t => {
        const ds = rest.filter(d => d.taste === t), h = have.filter(d => d.taste === t).length;
        return { ds, w: Math.max(0, (ds.length + h) * (n + have.length) / full - h) };
      }).sort((a, b) => b.w - a.w); // 多い順に並べて端から数えると、2枚になる雰囲気が増えすぎない
      const sum = tastes.reduce((a, t) => a + t.w, 0), got = []; let at = random(), end = 0;
      for (const { ds, w } of tastes) { end += w * n / sum; let c = 0; while (at < end - 1e-9) { c++; at++; } got.push(...ds.slice(0, c)); }
      return got.concat(rest.filter(d => !got.includes(d))).slice(0, n);
    }
    const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    // 並べる順。3列に並べたとき、似た色が隣り合いにくい順を選ぶ
    function lay(cs) {
      let best, low = 1e9;
      for (let i = 0; i < 20 && low; i++) { const a = mix(cs); let bad = 0; a.forEach((c, j) => { for (const k of [j % 3 ? j - 1 : -1, j - 3]) if (k >= 0 && alike(c, a[k])) bad++; }); if (bad < low) { low = bad; best = a; } }
      return best;
    }

    // 配色を決める。全部の組み合わせから、似た色の組がいちばん少ないものを探す（同じ数なら、混ぜた順で先に見つかったもの）
    const left = d => { const u = mem.used[d.id] || [], r = d.themes.filter(t => !u.includes(t.id)); return r.length ? r : d.themes; };
    function paint(ds, fixed = []) {
      let best, low = 1e9;
      const picks = ds.map(d => mix(left(d)).map(t => ({ d, t: t.id })));
      (function next(cs, bad) {
        if (bad >= low) return;
        if (cs.length === ds.length) { low = bad; best = cs; return; }
        for (const c of picks[cs.length]) next([...cs, c], bad + fixed.concat(cs).filter(x => alike(x, c)).length);
      })([], 0);
      return best;
    }
    // 残り全部を6枚ずつの組に分けてから、最初の組を使う。いまの組だけで色を選ぶと、似た色が一巡の最後にたまるため。
    // 同じ雰囲気の2枚の入れ替えと、配色の取り替えをくり返し、似た色の組の合計を減らす
    function plan(pool, n, late, fixed) {
      const hands = []; for (let rest = pool; rest.length;) { const h = spread(rest, n, late); hands.push(h); rest = rest.filter(d => !h.includes(d)); }
      if (n < 2) return hands[0];
      const cs = hands.flatMap((h, i) => h.map(d => ({ d, i, l: late(d), t: mix(left(d))[0].id }))), near = fixed.map(alike.no), any = a => a[Math.floor(random() * a.length)];
      for (const c of cs) c.n = alike.no(c);
      const at = hands.map((_, i) => cs.filter(c => c.i === i)), bad = (c, i, skip) => { let s = 0; for (const x of at[i]) if (x !== c && x !== skip) s += alike.at(x.n, c.n); if (!i) for (const x of near) s += alike.at(x, c.n); return s; };
      for (let k = 0; k < 4000; k++) {
        if (k % 200 === 0 && !cs.some(c => bad(c, c.i))) break; // 似た色の組がなくなったら終わり
        const a = any(cs), was = bad(a, a.i);
        if (k % 2) { const { t, n: old } = a; a.t = any(left(a.d)).id; a.n = alike.no(a); if (bad(a, a.i) > was) { a.t = t; a.n = old; } continue; }
        const b = any(cs), i = a.i, j = b.i; if (i === j || a.d.taste !== b.d.taste || a.l !== b.l) continue;
        if (bad(a, j, b) + bad(b, i, a) <= was + bad(b, j)) { at[i][at[i].indexOf(a)] = b; at[j][at[j].indexOf(b)] = a; a.i = j; b.i = i; }
      }
      return at[0].map(c => c.d);
    }
    function use(cs) {
      for (const { d, t } of cs) {
        const u = mem.used[d.id] || []; mem.used[d.id] = u.length >= d.themes.length || u.includes(t) ? [t] : [...u, t];
        const size = Math.floor(all.filter(x => x.kind === d.kind).length * REST);
        mem.recent[d.kind] = [...(mem.recent[d.kind] || []).filter(x => x !== d.id), d.id].slice(-size);
      }
      for (const k in seen) if (k.endsWith('|')) mem.lap[k] = [...seen[k]]; // 「近いもの」の分は、開いている間だけ覚える
      save();
    }

    // 1回ぶん引く。taste で絞る。near（{d,t}）を渡すと、それを先頭に置いて同じ雰囲気の残りを出す。
    // meta.json に look（見た目の近さの組）があれば、同じ look のものを先に出す
    function deal(kind, { taste, near, n = 6, by = 'hand' } = {}) {
      if (near) { taste = near.d.taste; n--; }
      const key = [by, kind, taste || '', near ? near.d.id : ''].join('|'), pool = all.filter(d => d.kind === kind && (!taste || d.taste === taste) && !(near && d.id === near.d.id));
      const old = bag(key), main = bag([by, kind, '', ''].join('|')), recent = mem.recent[kind] || [], before = last[key] || [];
      const opening = by === 'hand' && !taste && !last[key], first = opening && mem.first[kind] || []; // 開いて最初の6枚か
      // 後回しの点。並べる順は「点＋0〜1の乱数」で決まるので、点の差は必ず1以上あける（差が1未満だと、まれに順が逆になる）
      const point = d => (near && near.d.look !== d.look ? 20 : 0) + (before.includes(d.id) ? 6 : 0) + (main.has(d.id) && main !== old ? 3 : 0) + (recent.slice(-6).includes(d.id) || first.includes(d.id) ? 2 : recent.includes(d.id) ? 1 : 0), points = new Map(pool.map(d => [d, point(d)])), late = d => points.get(d);
      let fresh = pool.filter(d => !old.has(d.id));
      // 足りるかぎり、最近出たもの、前回の最初の6枚、直前の6枚を避ける（雰囲気の割り当てより先に決める。混ぜ直した直後に効く）
      const apart = (ds, need) => { if (!near) for (const p of [1, 2]) { const a = ds.filter(d => late(d) < p); if (a.length >= need) return a; } return ds; };
      fresh = apart(fresh, n);
      let ds = fresh.length ? plan(fresh, n, late, near ? [near] : []) : [], wrap = false, lap = [];
      if (ds.length < n && pool.length > n) {         // 出し切った。混ぜ直して、足りない分を足す
        wrap = true; old.clear(); lap = ds; const has = new Set(ds);
        ds = ds.concat(spread(apart(pool.filter(d => !has.has(d)), n - ds.length), n - ds.length, late, ds));
      } else if (!ds.length || pool.length <= n) ds = pool;
      const cs = lay(paint(ds, near ? [near] : []));
      // 前の一巡の最後の分（lap）は、新しい一巡ではまだ出していない扱いにする
      for (const { d } of cs) { if (!lap.includes(d)) old.add(d.id); if (main !== old) main.add(d.id); } if (near) main.add(near.d.id);
      last[key] = ds.map(d => d.id); if (opening) mem.first[kind] = last[key]; use(cs);
      return { cards: near ? [near, ...cs] : cs, wrap, all: pool.length <= n };
    }
    // おまかせ：1つだけ引く
    const one = kind => deal(kind, { n: 1, by: 'one' }).cards[0];
    // 最初の画面に並べる見本。出した記録には入れない
    const wall = (kind, n) => lay(paint(spread(all.filter(d => d.kind === kind), n, () => 0)));
    return { deal, one, wall };
  }
  root.dealer = dealer; dealer.far = far; dealer.NEAR = NEAR;
})(typeof window === 'undefined' ? globalThis : window);
