/* Ботове за табла. Ботът пробва всички ходове за хвърлените зарове и избира позицията, която
   мрежата от nets.js оценява най-високо. Мрежата е обучена с train.c в игри срещу себе си. */
(function (root) {
  const T = root.Tabla || require('./engine.js'), NETS = root.TablaNets || require('./nets.js');
  const SIDE = 124, IN = SIDE * 2, H = 40, ready = {};
  function net(t) {
    if (ready[t]) return ready[t];
    const [k, s] = NETS[t], raw = atob(s), u = Uint8Array.from(raw, c => c.charCodeAt(0));
    return ready[t] = Float32Array.from(new Int16Array(u.buffer), x => x * k); // w[IN][H], b[H], v[H][3], c[3]
  }
  const sg = x => 1 / (1 + Math.exp(-x)), a = new Float64Array(H);
  /** Очаквани точки за s, когато другият е на ход да хвърля. */
  function equity(b, rolls, s) {
    const w = net(b.t), B0 = IN * H, V0 = B0 + H, C0 = V0 + H * 3;
    for (let j = 0; j < H; j++) a[j] = w[B0 + j];
    const put = (i, v) => { for (let j = 0, o = i * H; j < H; j++) a[j] += v * w[o + j]; };
    for (let h = 0; h < 2; h++) {
      const q = h ? 1 - s : s, o = h * SIDE, p = b.p[q];
      for (let i = 1; i <= 24; i++) {
        const n = p[i], j = o + (i - 1) * 5; if (!n) continue;
        put(j, 1); if (n > 1) put(j + 1, 1); if (n > 2) put(j + 2, 1); if (n > 3) put(j + 3, (n - 3) / 2); if (b.z[q][i]) put(j + 4, 1);
      }
      put(o + 120, p[25] / 2); put(o + 121, p[0] / 15); put(o + 122, Math.min(rolls[q], 3) / 3); put(o + 123, T.pips(b, q) / 150);
    }
    const y = [0, 1, 2].map(m => w[C0 + m]);
    for (let j = 0; j < H; j++) { const x = sg(a[j]); for (let m = 0; m < 3; m++) y[m] += x * w[V0 + j * 3 + m]; }
    return 2 * sg(y[0]) - 1 + sg(y[1]) - sg(y[2]);
  }

  /** Всички различни позиции след заровете, всяка с ходовете до нея. */
  function plays(b, s, dice) {
    const ends = new Map(), seen = new Set();
    (function go(c, left, path) {
      const id = left.join() + '/' + T.key(c); if (seen.has(id)) return; seen.add(id);
      const L = left.length && !(path.length && T.verdict(c, s)) ? T.moves(c, s, left) : [];
      if (!L.length) { ends.set(id, { b: c, path }); return; }
      for (const [f, d] of L) { const n = T.copy(c), l = left.slice(); T.apply(n, s, f, d); l.splice(l.indexOf(d), 1); go(n, l, [...path, [f, d]]); }
    })(b, dice, []);
    return [...ends.values()];
  }
  const NOISE = { easy: .85, mid: .45, hard: 0 }, BUDGET = 260, now = () => performance.now();
  const worth = (b, rolls, s) => { const e = T.verdict(b, s); return e ? e.w < 0 ? 0 : (e.w === s ? 1 : -1) * e.pts : equity(b, rolls, s); };
  /** Поглед напред: средното за s след всички 21 хвърляния на другия и най-добрия му отговор. NaN, ако времето свърши. */
  function ahead(b, rolls, s, stop) {
    const o = 1 - s, r = rolls.slice(); r[o]++; let sum = 0;
    for (let i = 1; i < 7; i++) for (let j = i; j < 7; j++) {
      if (now() > stop) return NaN;
      let top = -Infinity; for (const x of plays(b, o, i === j ? [i, i, i, i] : [i, j])) top = Math.max(top, worth(x.b, r, o));
      sum -= top * (i === j ? 1 : 2);
    }
    return sum / 36;
  }
  /** Избира ходовете за сегашните зарове: [[откъде, зар], …]. Лесният и средният бот грешат в преценката, силният гледа и отговора на другия. */
  function choose(G, level) {
    const s = G.turn, all = plays(G.b, s, T.run(G.left)), noise = NOISE[level] || 0; if (all.length === 1) return all[0].path;
    for (const x of all) { const e = T.verdict(x.b, s); x.e = !!e; x.v = (e || !G.xfer ? worth(x.b, G.rolls, s) : -equity(x.b, G.rolls, 1 - s)) + (Math.random() - .5) * noise; }
    all.sort((a, b) => b.v - a.v);
    if (!noise && !G.xfer && G.mode !== 'gul' && G.b.t !== 'gul') {
      const near = all.filter(x => x.v > all[0].v - .12).slice(0, 4), stop = now() + BUDGET;
      if (near.length > 1) {
        const w = near.map(x => x.e ? x.v : ahead(x.b, G.rolls, s, stop));
        if (!w.some(Number.isNaN)) return near[w.indexOf(Math.max(...w))].path;
      }
    }
    return all[0].path;
  }
  root.TablaBot = { equity, plays, choose };
  if (typeof module !== 'undefined') module.exports = root.TablaBot;
})(typeof window !== 'undefined' ? window : globalThis);
