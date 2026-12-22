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
  /** Избира ходовете за сегашните зарове: [[откъде, зар], …]. Лесният бот греши в преценката. */
  function choose(G, level) {
    const s = G.turn, all = plays(G.b, s, T.run(G.left)); if (all.length === 1) return all[0].path;
    let best = -Infinity, pick;
    for (const x of all) {
      const e = T.verdict(x.b, s);
      let v = e ? e.w < 0 ? 0 : (e.w === s ? 1 : -1) * e.pts : G.xfer ? -equity(x.b, G.rolls, 1 - s) : equity(x.b, G.rolls, s);
      if (level === 'easy') v += (Math.random() - .5) * .9;
      if (v > best) { best = v; pick = x.path; }
    }
    return pick;
  }
  root.TablaBot = { equity, plays, choose };
  if (typeof module !== 'undefined') module.exports = root.TablaBot;
})(typeof window !== 'undefined' ? window : globalThis);
