/* Бот за шах. Търси напред с алфа-бета, като оценява материала и разположението на фигурите.
   Работи във фонова нишка (Worker), за да не спира екрана; ако няма такава, работи направо в страницата. */
(function (root) {
  if (!root.Shah && typeof importScripts === 'function') importScripts('engine.js');
  const E = root.Shah || require('./engine.js');
  const { gen, make, undo, attacked, inCheck, legal } = E;
  const VAL = [0, 100, 320, 330, 500, 900, 0], MATE = 30000;
  // Стойност на полетата, от страната на белите, ред 8 най-горе.
  const T = [null,
    [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]
  ];
  const PASS = [0, 90, 60, 38, 22, 12, 8, 0], wf = new Int8Array(10), bf = new Int8Array(10), wlo = new Int8Array(10), blo = new Int8Array(10);
  const edge = s => { const x = s & 7, y = s >> 3; return Math.max(3 - x, x - 4) + Math.max(3 - y, y - 4); };
  const dist = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3)));

  /** Оценка в стотни от пешка за този, който е на ход. */
  function evaluate(p) {
    const b = p.b; let mg = 0, eg = 0, ph = 0, wm = 0, bm = 0, wb = 0, bb = 0;
    wf.fill(0); bf.fill(0); wlo.fill(0); blo.fill(9);
    for (let s = 0; s < 64; s++) {
      const v = b[s]; if (v === 1) { const x = (s & 7) + 1; wf[x]++; wlo[x] = Math.max(wlo[x], s >> 3); } else if (v === -1) { const x = (s & 7) + 1; bf[x]++; blo[x] = Math.min(blo[x], s >> 3); }
    }
    for (let s = 0; s < 64; s++) {
      const v = b[s]; if (!v) continue;
      const w = v > 0, a = w ? v : -v, q = w ? s : s ^ 56, sg = w ? 1 : -1; let x = VAL[a] + T[a][q], y = x;
      if (a === 6) y = T[7][q];
      else if (a === 1) {
        const f = (s & 7) + 1, r = s >> 3, me = w ? wf : bf;
        if (me[f] > 1) { x -= 8; y -= 14; }
        if (!me[f - 1] && !me[f + 1]) { x -= 10; y -= 12; }
        // Свободна пешка: никоя противникова не може да я спре.
        let free = true;
        for (let g = Math.max(1, f - 1); g <= Math.min(8, f + 1); g++) if (w ? bf[g] && blo[g] < r : wf[g] && wlo[g] > r) free = false;
        if (free) { const z = PASS[w ? r : 7 - r]; x += z >> 1; y += z + 10; }
      } else {
        if (w) wm += VAL[a]; else bm += VAL[a];
        ph += a === 5 ? 4 : a === 4 ? 2 : 1;
        if (a === 3) w ? wb++ : bb++;
        if (a === 4) { const f = (s & 7) + 1; if (!(w ? wf : bf)[f]) x += (w ? bf : wf)[f] ? 10 : 20; }
      }
      mg += x * sg; eg += y * sg;
    }
    if (wb > 1) { mg += 30; eg += 40; } if (bb > 1) { mg -= 30; eg -= 40; }
    ph = Math.min(24, ph);
    // Щит от пешки пред царя, докато има тежки фигури.
    for (const [k, t] of [[p.k[0], 1], [p.k[1], -1]]) for (let d = -1; d < 2; d++) { const x = (k & 7) + d, q = k - 8 * t + d; if (x >= 0 && x < 8 && q >= 0 && q < 64 && b[q] === t) mg += 9 * t; }
    // При голямо предимство в края: противниковият цар към ръба, своят по-близо.
    if (ph <= 10 && Math.abs(wm - bm) >= 400) { const w = wm > bm; eg += (w ? 1 : -1) * (edge(p.k[w ? 1 : 0]) * 12 + (7 - dist(p.k[0], p.k[1])) * 8); }
    return (((mg * ph + eg * (24 - ph)) / 24) * p.t | 0) + 8;
  }

  const SIZE = 1 << 18, tk = new Int32Array(SIZE), tm = new Int32Array(SIZE), ts = new Int16Array(SIZE), td = new Int8Array(SIZE), tf = new Int8Array(SIZE);
  let hist = new Int32Array(13 * 64), kill = [], path = [], nodes = 0, stop = 0;
  const HALT = {}, now = () => Date.now();

  function order(p, ms, hm, ply) {
    const b = p.b, k = kill[ply] || 0, sc = ms.map(m => {
      if (m === hm) return 1e9;
      const x = Math.abs(b[m >> 6 & 63]), pr = m >> 12 & 7;
      if (x || pr || m >> 15 & 1) return 1e7 + (VAL[x || (pr ? 0 : 1)] + (pr ? VAL[pr] : 0)) * 16 - VAL[Math.abs(b[m & 63])];
      return m === k ? 9e6 : hist[(b[m & 63] + 6) * 64 + (m >> 6 & 63)];
    });
    return ms.map((m, i) => i).sort((x, y) => sc[y] - sc[x]).map(i => ms[i]);
  }
  const okAfter = p => !attacked(p, p.k[p.t > 0 ? 1 : 0], p.t);
  const tick = () => { if (!(++nodes & 1023) && now() > stop) throw HALT; };

  /** Доиграва вземанията, за да не се оценява позиция по средата на размяна. */
  function quiet(p, a, b, d) {
    tick();
    const st = evaluate(p); if (st >= b) return st; if (st > a) a = st;
    if (d > 7) return a;
    for (const m of order(p, gen(p, true), 0, 99)) {
      if (!(m >> 12 & 7) && st + VAL[Math.abs(p.b[m >> 6 & 63])] + 200 < a) continue;
      const u = make(p, m); let s;
      if (!okAfter(p)) { undo(p, u); continue; }
      try { s = -quiet(p, -b, -a, d + 1); } finally { undo(p, u); }
      if (s >= b) return s; if (s > a) a = s;
    }
    return a;
  }
  function search(p, d, a, b, ply, nul) {
    tick();
    if (p.h >= 100 || E.dead(p)) return 0;
    for (let i = path.length - 3, n = 0; i >= 0 && n < p.h; i -= 2, n += 2) if (path[i] === p.z1) return 0;
    const ch = inCheck(p); if (ch) d++;
    if (d <= 0) return quiet(p, a, b, 0);
    const i = p.z1 & SIZE - 1; let hm = 0;
    if (tk[i] === p.z2) {
      hm = tm[i]; let s = ts[i]; if (s > MATE - 200) s -= ply; else if (s < 200 - MATE) s += ply;
      if (td[i] >= d && (tf[i] === 0 || (tf[i] === 1 ? s >= b : s <= a))) return s;
    }
    // Празен ход: ако и без да играем сме добре, клонът не си струва.
    if (nul && !ch && d > 2 && b < MATE - 200 && p.b.some(v => v * p.t > 1 && v * p.t < 6) && evaluate(p) >= b) {
      const e = p.e, z1 = p.z1, z2 = p.z2; let s;
      nullMove(p); path.push(p.z1);
      try { s = -search(p, d - 3, -b, 1 - b, ply + 1, false); } finally { path.pop(); p.t = -p.t; p.e = e; p.z1 = z1; p.z2 = z2; }
      if (s >= b) return b;
    }
    const a0 = a; let best = -MATE * 2, bm = 0, n = 0;
    for (const m of order(p, gen(p), hm, ply)) {
      const calm = !p.b[m >> 6 & 63] && !(m >> 12), h = (p.b[m & 63] + 6) * 64 + (m >> 6 & 63), u = make(p, m); let s;
      if (!okAfter(p)) { undo(p, u); continue; }
      n++; path.push(p.z1);
      try {
        if (n === 1) s = -search(p, d - 1, -b, -a, ply + 1, true);
        else {
          const r = calm && !ch && d > 2 && n > 4 ? (n > 12 ? 2 : 1) : 0;
          s = -search(p, d - 1 - r, -a - 1, -a, ply + 1, true);
          if (s > a && (r || s < b)) s = -search(p, d - 1, -b, -a, ply + 1, true);
        }
      } finally { path.pop(); undo(p, u); }
      if (s > best) { best = s; bm = m; }
      if (s > a) a = s;
      if (a >= b) { if (calm) { kill[ply] = m; hist[h] += d * d; } break; }
    }
    if (!n) return ch ? ply - MATE : 0;
    tk[i] = p.z2; tm[i] = bm; td[i] = d; tf[i] = best >= b ? 1 : best <= a0 ? 2 : 0;
    ts[i] = best > MATE - 200 ? best + ply : best < 200 - MATE ? best - ply : best;
    return best;
  }
  // Смяна на реда без ход: разликата в ключа е винаги една и съща.
  const wz = E.fromFen('8/8/8/8/8/8/8/8 w - - 0 1'), bz = E.fromFen('8/8/8/8/8/8/8/8 b - - 0 1'), S1 = wz.z1 ^ bz.z1, S2 = wz.z2 ^ bz.z2;
  const EP = Array.from({ length: 64 }, (_, s) => { const q = E.fromFen(`8/8/8/8/8/8/8/8 w - ${E.sqName(s)} 0 1`); return [q.z1 ^ wz.z1, q.z2 ^ wz.z2]; });
  function nullMove(p) { if (p.e >= 0) { p.z1 ^= EP[p.e][0]; p.z2 ^= EP[p.e][1]; p.e = -1; } p.t = -p.t; p.z1 ^= S1; p.z2 ^= S2; }

  // Няколко познати начала, за да не започва всяка игра еднакво.
  const BOOK = ['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7', 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6', 'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6', 'e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g7g6', 'e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7',
    'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5', 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8', 'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4', 'd2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8', 'd2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8', 'c2c4 e7e5 b1c3 g8f6 g1f3 b8c6', 'g1f3 d7d5 g2g3 g8f6 f1g2 e7e6 e1g1 f8e7'].map(x => x.split(' '));
  function book(list) {
    const h = list.map(x => E.uci(x.m)), c = BOOK.filter(b => b.length > h.length && h.every((m, i) => b[i] === m)).map(b => b[h.length]);
    return c.length ? c[Math.floor(Math.random() * c.length)] : null;
  }

  // Сила по Elo: [дълбочина, грешка в преценката в стотни от пешка, вероятност да не забележи ход].
  // Нагласени са с над 3000 игри помежду им и срещу Stockfish с ограничена сила (1320, 1500, 1700). Числата са приблизителни.
  const ELO = { 400: [2, 245, .1], 600: [2, 148, .045], 800: [2, 108, .03], 1000: [2, 69, .012], 1200: [3, 82, .004], 1400: [3, 58, .002], 1600: [3, 33, 0], 1800: [3, 8, 0] };
  // Замества Stockfish, когато той не е наличен: без грешки и толкова дълбоко, колкото времето позволява.
  const DEEP = { depth: 30, noise: 0, miss: 0, book: true, ms: 1200 };
  const OLD = { easy: 600, mid: 1600, hard: 1800, top: 1800 };   // нива от запазени преди това игри
  /** Настройките на ниво. Книгата с начала е за 1000 и нагоре. */
  const levelOf = x => { if (typeof x === 'object') return x; if (x === 'sf') return DEEP; const e = ELO[x] ? +x : OLD[x] || 1200, [depth, noise, miss] = ELO[e]; return { depth, noise, miss, book: e >= 1000, ms: 2500 }; };
  /** Ход от книгата с начала или null. */
  function opening(str) { const R = E.replay(str), b = book(R.list), m = b && legal(R.p).find(x => E.uci(x) === b); return m ? E.enc(m) : null; }
  /** Избира ход за този, който е на ред. str = записът на играта; връща ход в същия запис. */
  function choose(str, level, ms) {
    const R = E.replay(str), p = E.fromFen(E.toFen(R.p));
    if (levelOf(level).book) { const m = opening(str); if (m) return m; }
    const m = best(p, level, ms, R.zs.slice(0, -1)); return m === null ? null : E.enc(m);
  }
  /** Най-добрият ход в позиция p. zs = ключовете на предишните позиции, за да се виждат повторенията. */
  function best(p, level, ms, zs = []) {
    const o = levelOf(level); let ls = legal(p);
    if (!ls.length) return null;
    if (ls.length === 1 && !o.on) return ls[0];
    path = zs.concat(p.z1); kill = []; hist.fill(0); nodes = 0; stop = now() + (ms || o.ms);
    let pick = ls[0];
    try {
      if (o.noise) {
        // Всеки ход се оценява точно и към оценката се добавя малка грешка: ботът пропуска, но не играе безсмислено.
        let top = -Infinity;
        for (const m of order(p, ls, 0, 0)) {
          const u = make(p, m); let s; path.push(p.z1);
          try { s = -search(p, o.depth - 1, -MATE * 2, MATE * 2, 1, true); } finally { path.pop(); undo(p, u); }
          if (o.miss && Math.random() < o.miss) s -= 5000;
          if (Math.abs(s) < MATE - 200) s += (Math.random() + Math.random() - 1) * 2 * o.noise;
          if (s > top) { top = s; pick = m; }
        }
      } else for (let d = 1; d <= o.depth; d++) {
        let a = -MATE * 2, bm = 0; ls = order(p, ls, pick, 0);
        for (const m of ls) {
          const u = make(p, m); let s; path.push(p.z1);
          try {
            if (bm) { s = -search(p, d - 1, -a - 1, -a, 1, true); if (s > a) s = -search(p, d - 1, -MATE * 2, -a, 1, true); }
            else s = -search(p, d - 1, -MATE * 2, MATE * 2, 1, true);
          } finally { path.pop(); undo(p, u); }
          if (s > a) { a = s; bm = m; pick = m; }
        }
        if (o.on) o.on(d, a);
        if (Math.abs(a) > MATE - 200 || now() > stop - (ms || o.ms) * .45) break;
      }
    } catch (e) { if (e !== HALT) throw e; }
    return pick;
  }

  /** Оценка на позицията след k полухода: { cp } в стотни от пешка или { mate } в ходове, плюс е за белите.
      on се вика с все по-точна оценка; връща се последната. */
  function rate(str, k, ms, on) {
    const R = E.replay(str), p = E.after(R.list, k), t = p.t; let r = { cp: 0 };
    if (!legal(p).length) r = inCheck(p) ? { mate: 0, w: -t } : r;
    else if (!E.dead(p)) best(p, { depth: 30, noise: 0, ms, on(d, a) {
      const n = MATE - Math.abs(a); r = n < 200 ? { mate: Math.ceil(n / 2), w: a > 0 ? t : -t } : { cp: Math.round(a * t) };
      if (on && d > 3) on(r);
    } }, ms, R.zs.slice(0, k));
    return r;
  }

  root.ShahBot = { choose, opening, best, rate };
  if (typeof module !== 'undefined') module.exports = root.ShahBot;
  else if (typeof importScripts === 'function') root.onmessage = ({ data: d }) => {
    if (d.k === undefined) return root.postMessage({ id: d.id, m: choose(d.str, d.level) });
    root.postMessage({ id: d.id, end: true, r: rate(d.str, d.k, d.ms, r => root.postMessage({ id: d.id, r })) });
  };
})(typeof window !== 'undefined' ? window : globalThis);
