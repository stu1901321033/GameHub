/* Ботове за табла. Ботът пробва всички ходове за хвърлените зарове и избира позицията, която
   мрежата от nets.js оценява най-високо. Мрежата е обучена с train.c в игри срещу себе си. */
(function (root) {
  const T = root.Tabla || require('./engine.js'), NETS = root.TablaNets || require('./nets.js');
  // Втора мрежа за гюлбара и тапа (виж README.md). Силният бот взима средното от двете оценки.
  // Файлът се тегли чак когато потрябва; докато го няма, ботът играе само с нашата мрежа.
  let asked = false;
  function more() {
    if (root.TablaNets2 || asked) return root.TablaNets2;
    asked = true;
    if (typeof module !== 'undefined') return root.TablaNets2 = require('./nets2.js');
    const e = document.createElement('script'); e.src = 'games/tabla/nets2.js'; e.onerror = () => { e.remove(); setTimeout(() => { asked = false; }, 30000); }; document.head.append(e);
  }
  const ready = {}, bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const make = (n, H, w, b, v, c, old) => ({ n, H, w, b, v, c, old, x: new Float64Array(n), was: new Float64Array(n), a: new Float64Array(H), left: 0 });
  function net(t) {
    if (ready[t]) return ready[t];
    // w[SIDE * 2][H], b[H], v[H][3], c[3]. Голямата мрежа гледа и осемте признака от sense.
    const [k, s] = NETS[t], w = Float32Array.from(new Int16Array(bytes(s).buffer), x => x * k), H = w.length > 11000 ? 64 : 40, n = H > 40 ? 264 : 248, B0 = n * H, V0 = B0 + H, v = new Float32Array(H * 3);
    for (let j = 0; j < H; j++) for (let m = 0; m < 3; m++) v[m * H + j] = w[V0 + j * 3 + m];
    return ready[t] = make(n, H, w.subarray(0, B0), w.subarray(B0, V0), v, w.subarray(V0 + H * 3), H === 40);
  }
  /** Чуждата мрежа: мащаби на редовете, b[128], v[3][128], c[3] като float32, после редовете като int8. */
  function net2(t) {
    if (t === 'tabla') return null;
    const id = t + 2; if (ready[id]) return ready[id];
    const g = more(); if (!g) return null;
    const [n, s] = g[t], u = bytes(s), H = 128, f = new Float32Array(u.buffer, 0, n + H * 4 + 3), q = new Int8Array(u.buffer, f.length * 4), w = new Float32Array(n * H);
    for (let i = 0; i < w.length; i++) w[i] = q[i] * f[Math.floor(i / H)];
    return ready[id] = make(n, H, w, f.subarray(n, n + H), f.subarray(n + H, n + H * 4), f.subarray(n + H * 4));
  }
  // Сигмоида от таблица с линейна интерполация: грешката е под 2e-7, а е два пъти по-бърза от Math.exp.
  const S = Float64Array.from({ length: 8194 }, (_, i) => 1 / (1 + Math.exp(16 - i / 256)));
  const sg = x => { if (x > 15.99) return 1; if (x < -15.99) return 0; const t = (x + 16) * 256, i = t | 0; return S[i] + (S[i + 1] - S[i]) * (t - i); };
  const y = [0, 0, 0];
  /** Пуска входа N.x през мрежата. Смята само разликата от предишната позиция: съседните ходове почти съвпадат. */
  function run(N) {
    const { n, H, w, v, c, x, was, a } = N;
    if (!N.left--) { N.left = 500; was.fill(0); a.set(N.b); }
    for (let i = 0; i < n; i++) { const d = x[i] - was[i]; if (d) { was[i] = x[i]; for (let j = 0, o = i * H; j < H; j++) a[j] += d * w[o + j]; } }
    let y0 = c[0], y1 = c[1], y2 = c[2];
    for (let j = 0; j < H; j++) { const h = sg(a[j]); y0 += h * v[j]; y1 += h * v[H + j]; y2 += h * v[H * 2 + j]; }
    y[0] = sg(y0); y[1] = sg(y1); y[2] = sg(y2);
  }

  // За бързина позицията е един масив: пуловете на 0 от 0, на 1 от 26, затапените на 0 от 52, на 1 от 78.
  const flat = b => { const f = new Uint8Array(104); f.set(b.p[0], 0); f.set(b.p[1], 26); f.set(b.z[0], 52); f.set(b.z[1], 78); return f; };
  const OPP = {}; for (const t of T.TYPES) OPP[t] = Uint8Array.from({ length: 26 }, (_, i) => i && i < 25 ? T.opp(t, i) : 0);
  const made = (f, gul, O, q, i) => { const n = f[q * 26 + i]; return gul ? n > 0 : n > 1 || (n === 1 && f[78 - q * 26 + O[i]] === 1); };
  /** Осем признака за страната q, както в train.c: стена, хванати зад нея, затворени полета у дома, има ли досег, близки и далечни удари, дупки у дома, спрени зарове. */
  function sense(f, gul, O, q, x, at) {
    const P = q * 26, E = 26 - P, Z = 52 + P; let best = 0, lo = 0, run = 0, far = 0, ofar = 0, home = 0;
    for (let i = 1; i <= 24; i++) { if (made(f, gul, O, q, i)) { if (++run > best) { best = run; lo = i - run + 1; } if (i < 7) home += 1 / 6; } else run = 0; if (f[P + i]) far = i; if (f[E + i]) ofar = i; }
    if (f[P + 25]) far = 25; if (f[E + 25]) ofar = 25;
    x[at] = Math.min(best, 6) / 6; x[at + 2] = home;
    if (best > 2) { let m = 0, n = 0; for (let i = lo; i < lo + best; i++) m = Math.max(m, O[i]); for (let k = m + 1; k <= 25; k++) n += f[E + k]; x[at + 1] = n / 5; }
    x[at + 3] = gul || far + ofar > 25 ? 1 : 0;
    if (!gul) for (let i = 1; i <= 24; i++) if (f[P + i] === 1 && !f[Z + i] && !made(f, gul, O, q, i)) { let n = 0, l = 0; for (let d = 1, j = O[i]; d <= 12 && j + d <= 25; d++) if (f[E + j + d]) d < 7 ? n++ : l++; x[at + 4] += (n ? 11 + (n - 1) * 8 : 0) / 36 * (25 - i) / 24; x[at + 5] += l / 12; }
    if (far < 7) for (let i = 1; i <= far; i++) if (!f[P + i]) x[at + 6] += 1 / 6;
    if (far) for (let d = 1; d < 7; d++) if (far > d && made(f, gul, O, 1 - q, O[far - d])) x[at + 7] += 1 / 6;
  }
  /** Нашата мрежа: очаквани точки за s, когато другият е на ход да хвърля. */
  function own(f, t, rolls, s) {
    const N = net(t), x = N.x, SIDE = N.n / 2, O = OPP[t]; x.fill(0);
    for (let h = 0; h < 2; h++) {
      const q = h ? 1 - s : s, o = h * SIDE, P = q * 26; let pip = 25 * f[P + 25];
      for (let i = 1; i <= 24; i++) {
        const n = f[P + i], j = o + (i - 1) * 5; if (!n) continue; pip += n * i;
        x[j] = 1; if (n > 1) x[j + 1] = 1; if (n > 2) x[j + 2] = 1; if (n > 3) x[j + 3] = (n - 3) / 2; if (f[52 + P + i]) x[j + 4] = 1;
      }
      x[o + 120] = f[P + 25] / 2; x[o + 121] = f[P] / 15; x[o + 122] = Math.min(rolls[q], 3) / 3; x[o + 123] = pip / 150;
      if (!N.old) sense(f, t === 'gul', O, q, x, o + 124);
    }
    run(N); return 2 * y[0] - 1 + y[1] - y[2];
  }
  /** Колко от 36-те хвърляния на s затапват сам пул на другия (само при тапа). */
  function hits(f, O, s) {
    const P = s * 26, E = 26 - P; let spot = 0, open = 0, can = 0, r = 0;
    for (let i = 1; i <= 24; i++) { const n = f[E + O[i]], bit = 1 << i; if (f[52 + P + i]) continue; if (f[P + i]) can |= bit; if (n < 2) { open |= bit; if (n && !f[52 + E + O[i]]) spot |= bit; } }
    if (!spot || !can) return 0;
    for (let a = 1; a < 7; a++) for (let c = a; c < 7; c++) {
      if (a !== c) { if ((can >> a | can >> c | (can >> a & open) >> c | (can >> c & open) >> a) & spot) r += 2; continue; }
      for (let k = 0, m = can; k < 4; k++) { m = m >> a & open; if (m & spot) { r++; break; } }
    }
    return r;
  }
  /** Мрежата на BackgammonGameEngine: същата оценка, но входът ѝ е от страната на този, който ще хвърля. */
  function other(f, t, rolls, s, N) {
    const x = N.x, O = OPP[t], me = 1 - s, tapa = t === 'tapa', pip = [0, 0]; x.fill(0);
    for (let h = 0; h < 2; h++) {
      const q = h ? s : me, P = q * 26; let pin = 0;
      for (let i = 1; i <= 24; i++) {
        const n = f[P + i], j = h * 96 + ((h ? O[i] : i) - 1) * 4; if (!n) continue; pip[h] += n * i;
        x[j] = 1; if (n > 1) x[j + 1] = 1; if (n > 2) x[j + 2] = 1; if (n > 3) x[j + 3] = (n - 3) / 2;
        if (f[52 + P + i]) { pin = 1; x[192 + h * 24 + (h ? O[i] : i) - 1] = 1; }
      }
      x[242 + h] = f[P] / 15; x[244 + h] = pip[h] / 200; x[247 + h] = t === 'gul' && rolls[q] > 2 ? 1 : 0;
      if (!tapa) continue;
      let l = 0, k = 0; for (let i = 1; i <= 24; i++) { k = made(f, false, O, q, i) ? k + 1 : 0; if (k > l) l = k; }
      x[250 + h] = f[P + 24] === 1 && !f[76 + P] ? 1 : 0; x[252 + h] = f[P + 24] ? 0 : 1; x[254 + h] = pin; x[256 + h] = hits(f, O, q) / 36; x[258 + h] = Math.min(l, 6) / 6;
    }
    x[246] = (pip[1] - pip[0]) / 100;
    if (tapa) { let i = 24, j = 24; while (i && !f[me * 26 + i]) i--; while (j && !f[s * 26 + j]) j--; x[249] = i > (j ? 25 - j : 25) ? 1 : 0; } else x[249] = 1;
    run(N); const win = y[0]; return 1 - 2 * win - Math.min(y[1], win) + Math.min(y[2], 1 - win);
  }
  const both = (f, t, rolls, s) => { const N = net2(t), e = own(f, t, rolls, s); return N ? (e + other(f, t, rolls, s, N)) / 2 : e; };
  /** Очаквани точки за s, когато другият е на ход да хвърля: strong гледа и двете мрежи. */
  const equity = (b, rolls, s, strong) => (strong ? both : own)(flat(b), b.t, rolls, s);

  // ---------- бързо изброяване на позициите за погледа напред, със същите правила като plays ----------
  // Ключът на позиция е сбор от случайни числа под 2^44, затова се смята с няколко събирания и остава точен.
  const KEY = (() => { let r = 88172645; const next = () => { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return r >>> 10; }; return Float64Array.from({ length: 104 }, () => next() * 4194304 + next()); })();
  const free = (f, t, O, s, q) => { const n = f[26 - s * 26 + O[q]]; return t === 'gul' ? !n : n < 2 && !f[52 + s * 26 + q]; };
  /** Всички нови позиции след един зар d от всяка в list. Връща броя на свършилите игри. */
  function layer(list, t, s, d, seen, out) {
    const O = OPP[t], P = s * 26, E = 26 - P; let over = 0;
    for (const a of list) {
      const f = a.f; let top = 25; while (top && !f[P + top]) top--;
      for (let i = top; i > 0; i--) {
        if (top === 25 && i < 25) break;
        if (!f[P + i] || f[52 + P + i] || !(i > d ? free(f, t, O, s, i - d) : top <= 6 && (i === d || i === top))) continue;
        const to = i > d ? i - d : 0, j = to ? O[to] : 0, hit = to && t !== 'gul' && f[E + j] === 1 && !f[52 + E + j]; let k = a.k - KEY[P + i] + KEY[P + to];
        const loose = t === 'tapa' && f[P + i] === 1 && f[52 + E + O[i]];
        if (hit) k += t === 'tabla' ? KEY[E + 25] - KEY[E + j] : KEY[52 + E + j]; if (loose) k -= KEY[52 + E + O[i]];
        if (seen.has(k)) continue; seen.add(k);
        const g = f.slice(); g[P + i]--; g[P + to]++;
        if (loose) g[52 + E + O[i]] = 0;
        if (hit) { if (t === 'tabla') { g[E + j] = 0; g[E + 25]++; } else g[52 + E + j] = 1; }
        if (score(g, t, s) !== null) over++;
        out.push({ f: g, k });
      }
    }
    return over;
  }
  /** Точките за s, ако играта е свършила след негов ход; иначе null. Като T.verdict. */
  function score(f, t, s) {
    const P = s * 26, E = 26 - P;
    if (t === 'tapa') { const a = f[76 + P], c = f[76 + E]; if (a && c) return 0; if (c && !f[P + 24]) return 2; if (a && !f[E + 24]) return -2; }
    return f[P] === 15 ? f[E] ? 1 : 2 : null;
  }
  /** Различните позиции след двата зара (чифтът е четири). null: играта може да свърши по средата, нека реши plays. */
  function ends(f, t, s, a, c) {
    const start = [{ f, k: 0 }];
    if (a === c) { let now = start; for (let i = 0; i < 4; i++) { const out = [], over = layer(now, t, s, a, new Set(), out); if (!out.length) break; if (over && i < 3) return null; now = out; } return now; }
    const hi = [], lo = [], out = [], seen = new Set();
    if (layer(start, t, s, c, new Set(), hi) + layer(start, t, s, a, new Set(), lo)) return null;
    layer(hi, t, s, a, seen, out); layer(lo, t, s, c, seen, out); return out.length ? out : hi.length ? hi : lo.length ? lo : start;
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
  const worth = (b, rolls, s, strong) => { const e = T.verdict(b, s); return e ? e.w < 0 ? 0 : (e.w === s ? 1 : -1) * e.pts : equity(b, rolls, s, strong); };
  /** Поглед напред: средното за s след всички 21 хвърляния на другия и най-добрия му отговор. NaN, ако времето свърши. */
  function ahead(b, rolls, s, stop) {
    const o = 1 - s, r = rolls.slice(), f = flat(b), t = b.t; r[o]++; let sum = 0;
    for (let i = 1; i < 7; i++) for (let j = i; j < 7; j++) {
      if (now() > stop) return NaN;
      const l = ends(f, t, o, i, j); let top = -Infinity;
      if (l) for (const x of l) { const e = score(x.f, t, o); top = Math.max(top, e === null ? both(x.f, t, r, o) : e); }
      else for (const x of plays(b, o, i === j ? [i, i, i, i] : [i, j])) top = Math.max(top, worth(x.b, r, o, true));
      sum -= top * (i === j ? 1 : 2);
    }
    return sum / 36;
  }
  /** Избира ходовете за сегашните зарове: [[откъде, зар], …]. Лесният и средният бот грешат в преценката, силният гледа и отговора на другия. */
  function choose(G, level) {
    const s = G.turn, all = plays(G.b, s, T.run(G.left)), noise = NOISE[level] || 0, strong = !noise; if (all.length === 1) return all[0].path;
    for (const x of all) { const e = T.verdict(x.b, s); x.e = !!e; x.v = (e || !G.xfer ? worth(x.b, G.rolls, s, strong) : -equity(x.b, G.rolls, 1 - s, strong)) + (Math.random() - .5) * noise; }
    all.sort((a, b) => b.v - a.v);
    if (strong && !G.xfer) {
      const near = all.filter(x => x.v > all[0].v - .12).slice(0, 4), stop = now() + BUDGET;
      if (near.length > 1) {
        // Ако времето свърши, избира между вече прегледаните, от най-обещаващия надолу.
        let best = null; for (const x of near) { const v = x.e ? x.v : ahead(x.b, G.rolls, s, stop); if (Number.isNaN(v)) break; if (!best || v > best.v) best = { v, path: x.path }; }
        if (best) return best.path;
      }
    }
    return all[0].path;
  }
  root.TablaBot = { equity, plays, ends, flat, choose };
  if (typeof module !== 'undefined') module.exports = root.TablaBot;
})(typeof window !== 'undefined' ? window : globalThis);
