/* Правила на шаха по ФИДЕ. Без достъп до страницата, за да работи в Node и във фонова нишка (Worker).
   Поле = 0-63, a8 = 0, h8 = 7, a1 = 56. Фигура: 1 пешка, 2 кон, 3 офицер, 4 топ, 5 дама, 6 цар; черните са с минус.
   Ход (число) = от | до<<6 | произведена фигура<<12 | ан пасан<<15 | рокада<<16.
   Играта се пази само като низ от ходове (по 2-3 знака), всичко друго се извежда от него. */
(function (root) {
  const KN = [], KI = [], RAY = [];
  const D = [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]];
  const JUMP = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  for (let s = 0; s < 64; s++) {
    const x = s & 7, y = s >> 3, ok = (a, b) => a >= 0 && a < 8 && b >= 0 && b < 8;
    KN.push(JUMP.filter(([a, b]) => ok(x + a, y + b)).map(([a, b]) => s + a + b * 8));
    KI.push(D.filter(([a, b]) => ok(x + a, y + b)).map(([a, b]) => s + a + b * 8));
    RAY.push(D.map(([a, b]) => { const r = []; for (let i = 1; ok(x + a * i, y + b * i); i++) r.push(s + (a + b * 8) * i); return r; }));
  }
  // Кои права на рокада остават, след като нещо тръгне от полето или стигне до него. 1 = K, 2 = Q, 4 = k, 8 = q.
  const KEEP = new Uint8Array(64).fill(15); KEEP[60] = 12; KEEP[63] = 14; KEEP[56] = 13; KEEP[4] = 3; KEEP[7] = 11; KEEP[0] = 7;

  // Числа за бързо разпознаване на позиция (Zobrist), винаги едни и същи.
  let sd = 20261222; const rnd = () => { sd ^= sd << 13; sd ^= sd >>> 17; sd ^= sd << 5; return sd | 0; };
  const Z1 = Int32Array.from({ length: 13 * 64 }, rnd), Z2 = Int32Array.from({ length: 13 * 64 }, rnd);
  const X1 = Int32Array.from({ length: 82 }, rnd), X2 = Int32Array.from({ length: 82 }, rnd); // 0-15 рокади, 16-79 ан пасан, 80 ред

  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', L = '.PNBRQK';
  const sqName = s => 'abcdefgh'[s & 7] + (8 - (s >> 3)), sqOf = n => 'abcdefgh'.indexOf(n[0]) + (8 - n[1]) * 8;

  function fromFen(fen) {
    const [bd, t, c, e, h, n] = fen.split(' '), p = { b: new Int8Array(64), t: t === 'b' ? -1 : 1, c: 0, e: -1, h: +h || 0, n: +n || 1, k: [0, 0], z1: 0, z2: 0 };
    let s = 0;
    for (const x of bd) {
      if (x === '/') continue;
      if (x > '0' && x < '9') { s += +x; continue; }
      const v = L.indexOf(x.toUpperCase()); p.b[s] = x === L[v] ? v : -v;
      if (v === 6) p.k[p.b[s] > 0 ? 0 : 1] = s;
      s++;
    }
    [...'KQkq'].forEach((x, i) => { if (c.includes(x)) p.c |= 1 << i; });
    if (e !== '-') p.e = sqOf(e);
    for (s = 0; s < 64; s++) if (p.b[s]) flip(p, p.b[s], s);
    p.z1 ^= X1[p.c]; p.z2 ^= X2[p.c];
    if (p.e >= 0) { p.z1 ^= X1[16 + p.e]; p.z2 ^= X2[16 + p.e]; }
    if (p.t < 0) { p.z1 ^= X1[80]; p.z2 ^= X2[80]; }
    return p;
  }
  function board(p) {
    let o = '';
    for (let y = 0; y < 8; y++) { let g = 0; for (let x = 0; x < 8; x++) { const v = p.b[y * 8 + x]; if (!v) { g++; continue; } if (g) o += g; g = 0; o += v > 0 ? L[v] : L[-v].toLowerCase(); } if (g) o += g; if (y < 7) o += '/'; }
    return o;
  }
  const rights = p => [...'KQkq'].filter((x, i) => p.c >> i & 1).join('') || '-';
  const toFen = p => `${board(p)} ${p.t > 0 ? 'w' : 'b'} ${rights(p)} ${p.e >= 0 ? sqName(p.e) : '-'} ${p.h} ${p.n}`;
  function flip(p, v, s) { const i = (v + 6) * 64 + s; p.z1 ^= Z1[i]; p.z2 ^= Z2[i]; }

  /** Бие ли страна by (1 или -1) полето s. */
  function attacked(p, s, by) {
    const b = p.b, x = s & 7, y = s + by * 8;
    if (y >= 0 && y < 64) { if (x && b[y - 1] === by) return true; if (x < 7 && b[y + 1] === by) return true; }
    for (const q of KN[s]) if (b[q] === 2 * by) return true;
    for (const q of KI[s]) if (b[q] === 6 * by) return true;
    for (let d = 0; d < 8; d++) for (const q of RAY[s][d]) {
      const v = b[q] * by; if (!v) continue;
      if (v === 5 || v === (d < 4 ? 4 : 3)) return true;
      break;
    }
    return false;
  }
  const inCheck = p => attacked(p, p.k[p.t > 0 ? 0 : 1], -p.t);

  /** Всички ходове, без проверка дали царят остава под шах. caps: само вземания и произвеждане в дама. */
  function gen(p, caps) {
    const out = [], b = p.b, t = p.t, home = t > 0 ? 6 : 1, end = t > 0 ? 0 : 7;
    const pawn = (f, to, x = 0) => { if (to >> 3 === end) { out.push(f | to << 6 | 5 << 12); if (!caps) out.push(f | to << 6 | 2 << 12, f | to << 6 | 4 << 12, f | to << 6 | 3 << 12); } else out.push(f | to << 6 | x); };
    for (let f = 0; f < 64; f++) {
      const v = b[f] * t; if (v <= 0) continue;
      if (v === 1) {
        const o = f - 8 * t, x = f & 7;
        if (!b[o]) { if (!caps || o >> 3 === end) pawn(f, o); if (!caps && f >> 3 === home && !b[o - 8 * t]) pawn(f, o - 8 * t); }
        for (const d of [-1, 1]) if (x + d >= 0 && x + d < 8) { const q = o + d; if (b[q] * t < 0) pawn(f, q); else if (q === p.e) pawn(f, q, 1 << 15); }
      } else if (v === 2 || v === 6) {
        for (const q of v === 2 ? KN[f] : KI[f]) { const w = b[q] * t; if (w < 0 || (!w && !caps)) out.push(f | q << 6); }
        if (v === 6 && !caps) {
          const r = t > 0 ? p.c & 3 : p.c >> 2;
          if (r && !attacked(p, f, -t)) {
            if (r & 1 && !b[f + 1] && !b[f + 2] && !attacked(p, f + 1, -t)) out.push(f | f + 2 << 6 | 1 << 16);
            if (r & 2 && !b[f - 1] && !b[f - 2] && !b[f - 3] && !attacked(p, f - 1, -t)) out.push(f | f - 2 << 6 | 1 << 16);
          }
        }
      } else for (let d = v === 3 ? 4 : 0; d < (v === 4 ? 4 : 8); d++) for (const q of RAY[f][d]) {
        const w = b[q] * t; if (w > 0) break;
        if (w || !caps) out.push(f | q << 6);
        if (w) break;
      }
    }
    return out;
  }
  /** Прави хода и връща какво е нужно, за да се върне с undo. */
  function make(p, m) {
    const f = m & 63, to = m >> 6 & 63, pr = m >> 12 & 7, t = p.t, v = p.b[f], u = { m, v, x: p.b[to], c: p.c, e: p.e, h: p.h, z1: p.z1, z2: p.z2 };
    if (p.e >= 0) { p.z1 ^= X1[16 + p.e]; p.z2 ^= X2[16 + p.e]; p.e = -1; }
    flip(p, v, f); p.b[f] = 0;
    if (u.x) flip(p, u.x, to);
    const w = pr ? pr * t : v; p.b[to] = w; flip(p, w, to);
    if (v === 6 * t) p.k[t > 0 ? 0 : 1] = to;
    if (m >> 15 & 1) { const s = to + 8 * t; flip(p, -t, s); p.b[s] = 0; }
    if (m >> 16) { const a = to > f ? f + 3 : f - 4, z = to > f ? f + 1 : f - 1; flip(p, 4 * t, a); flip(p, 4 * t, z); p.b[a] = 0; p.b[z] = 4 * t; }
    const c = p.c & KEEP[f] & KEEP[to];
    if (c !== p.c) { p.z1 ^= X1[p.c] ^ X1[c]; p.z2 ^= X2[p.c] ^ X2[c]; p.c = c; }
    p.h = v === t || u.x ? 0 : p.h + 1;
    if (v === t && Math.abs(to - f) === 16) {
      // Полето се отбелязва само ако противникова пешка наистина е до него.
      const x = to & 7; if ((x && p.b[to - 1] === -t) || (x < 7 && p.b[to + 1] === -t)) { p.e = (f + to) / 2; p.z1 ^= X1[16 + p.e]; p.z2 ^= X2[16 + p.e]; }
    }
    if (t < 0) p.n++;
    p.t = -t; p.z1 ^= X1[80]; p.z2 ^= X2[80];
    return u;
  }
  function undo(p, u) {
    const m = u.m, f = m & 63, to = m >> 6 & 63, t = p.t = -p.t;
    p.b[f] = u.v; p.b[to] = u.x; p.c = u.c; p.e = u.e; p.h = u.h; p.z1 = u.z1; p.z2 = u.z2;
    if (u.v === 6 * t) p.k[t > 0 ? 0 : 1] = f;
    if (m >> 15 & 1) p.b[to + 8 * t] = -t;
    if (m >> 16) { p.b[to > f ? f + 3 : f - 4] = 4 * t; p.b[to > f ? f + 1 : f - 1] = 0; }
    if (t < 0) p.n--;
  }
  /** Позволените ходове. */
  function legal(p) {
    const i = p.t > 0 ? 0 : 1;
    return gen(p).filter(m => { const u = make(p, m), ok = !attacked(p, p.k[i], p.t); undo(p, u); return ok; });
  }

  /** Стига ли материалът за мат: сам цар, цар с една лека фигура или офицери само по един цвят полета не могат. */
  function dead(p) {
    const minor = [];
    for (let s = 0; s < 64; s++) { const v = Math.abs(p.b[s]); if (!v || v === 6) continue; if (v !== 2 && v !== 3) return false; minor.push([v, (s ^ s >> 3) & 1]); }
    return minor.length < 2 || minor.every(x => x[0] === 3 && x[1] === minor[0][1]);
  }
  /** Ключ за трикратно повторение: ан пасан се брои само ако вземането е позволено. */
  const key = p => `${board(p)}${p.t}${rights(p)}${p.e >= 0 && legal(p).some(m => m >> 15 & 1) ? p.e : ''}`;

  // Запис на български: Ц Д Т О К, пешката е без буква.
  const BG = ['', '', 'К', 'О', 'Т', 'Д', 'Ц'];
  function san(p, m) {
    const f = m & 63, to = m >> 6 & 63, v = Math.abs(p.b[f]), x = p.b[to] || m >> 15 & 1, all = legal(p);
    let s;
    if (m >> 16) s = to > f ? '0-0' : '0-0-0';
    else if (v === 1) s = (x ? sqName(f)[0] + 'x' : '') + sqName(to) + (m >> 12 & 7 ? '=' + BG[m >> 12 & 7] : '');
    else {
      const same = all.filter(k => k !== m && (k >> 6 & 63) === to && p.b[k & 63] === p.b[f]).map(k => k & 63), n = sqName(f);
      s = BG[v] + (!same.length ? '' : same.every(q => (q & 7) !== (f & 7)) ? n[0] : same.every(q => q >> 3 !== f >> 3) ? n[1] : n) + (x ? 'x' : '') + sqName(to);
    }
    const u = make(p, m); if (inCheck(p)) s += legal(p).length ? '+' : '#'; undo(p, u);
    return s;
  }

  // ---------- запис на играта ----------
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', PR = '..nbrq'.split('');
  const PC = { 2: '!', 3: '(', 4: ')', 5: '*' };
  const enc = m => A[m & 63] + A[m >> 6 & 63] + (PC[m >> 12 & 7] || '');
  const split = s => s.match(/[\w-]{2}[!()*]?/g) || [];
  const uci = m => sqName(m & 63) + sqName(m >> 6 & 63) + (m >> 12 & 7 ? PR[m >> 12 & 7] : '');

  const fresh = () => { const p = fromFen(START); return { p, str: '', list: [], keys: { [key(p)]: 1 }, zs: [p.z1] }; };
  function add(R, code) {
    const m = legal(R.p).find(x => enc(x) === code); if (m === undefined) return false;
    const x = m >> 15 & 1 ? -R.p.t : R.p.b[m >> 6 & 63], s = san(R.p, m); make(R.p, m);
    const k = key(R.p); R.keys[k] = (R.keys[k] || 0) + 1; R.rep = R.keys[k];
    R.zs.push(R.p.z1); R.list.push({ m, san: s, x }); R.str += code; return true;
  }
  /** Позицията след първите k полухода. */
  function after(list, k) { const p = fromFen(START); for (let i = 0; i < k; i++) make(p, list[i].m); return p; }
  let memo = fresh();
  /** Разиграва записа. Върнатото е само за четене. null при невъзможен ход. */
  function replay(str) {
    if (!str.startsWith(memo.str)) memo = fresh();
    for (const c of split(str.slice(memo.str.length))) if (!add(memo, c)) { memo = fresh(); return null; }
    return memo;
  }

  // ---------- партия: G = { v, m: ходове, ph: 'play' | 'over', res: { w, why }, offer, oa, tc, tm } ----------
  // tc = минути на играч (0 = без часовник), inc = добавени секунди след всеки ход, tm = оставащи милисекунди. Времето го мери домакинът.
  // Място 0 играе с белите, 1 с черните. res.w = -1 значи реми.
  const create = (v = 0, tc = 0, inc = 0) => ({ v: v + 1, m: '', ph: 'play', res: null, offer: -1, oa: [-99, -99], tc, inc, tm: [tc * 60000, tc * 60000] });
  const plies = G => split(G.m).length, turn = G => plies(G) & 1;
  const over = (G, w, why) => { G.ph = 'over'; G.res = { w, why }; G.offer = -1; };
  function play(G, s, code) {
    if (G.ph !== 'play' || typeof code !== 'string' || turn(G) !== s) return false;
    const R = replay(G.m); if (!legal(R.p).some(m => enc(m) === code)) return false;
    // Добавя се само за ход, за който часовникът е вървял.
    if (ticking(G)) G.tm[s] += (G.inc || 0) * 1000;
    G.m += code; G.v++; if (G.offer === 1 - s) G.offer = -1;
    const { p, rep } = replay(G.m);
    if (!legal(p).length) inCheck(p) ? over(G, s, 'mate') : over(G, -1, 'pat');
    else if (dead(p)) over(G, -1, 'dead'); else if (rep >= 3) over(G, -1, 'rep'); else if (p.h >= 100) over(G, -1, 'fifty');
    return true;
  }
  function resign(G, s) { if (G.ph !== 'play') return false; over(G, 1 - s, 'resign'); G.v++; return true; }
  /** Часовникът тръгва, след като и двамата са направили по един ход. */
  const ticking = G => G.ph === 'play' && !!G.tc && plies(G) > 1;
  /** Отнема ms от играча на ход. Връща true, ако времето му е свършило: губи, освен ако другият е останал само с цар. */
  function spend(G, ms) {
    if (!ticking(G)) return false;
    const s = turn(G); G.tm[s] = Math.max(0, G.tm[s] - Math.max(0, ms)); if (G.tm[s]) return false;
    const b = replay(G.m).p.b, sg = s ? 1 : -1;
    b.some(v => v * sg > 0 && v * sg < 6) ? over(G, 1 - s, 'flag') : over(G, -1, 'flagdraw'); G.v++; return true;
  }
  const canOffer = (G, s) => G.ph === 'play' && G.offer < 0 && plies(G) > 1 && plies(G) - G.oa[s] >= 6;
  /** Предлага реми или приема предложеното. */
  function draw(G, s) {
    if (G.ph === 'play' && G.offer === 1 - s) over(G, -1, 'agree');
    else if (canOffer(G, s)) { G.offer = s; G.oa[s] = plies(G); } else return false;
    G.v++; return true;
  }
  function refuse(G, s) { if (G.ph !== 'play' || G.offer !== 1 - s) return false; G.offer = -1; G.v++; return true; }
  /** Връща последните n полухода. */
  function back(G, n) {
    const a = split(G.m); if (n < 1 || a.length < n) return false;
    Object.assign(G, { m: a.slice(0, -n).join(''), ph: 'play', res: null, offer: -1, v: G.v + 1 }); return true;
  }

  root.Shah = { START, fromFen, toFen, gen, make, undo, legal, attacked, inCheck, dead, key, san, uci, enc, split, replay, after, sqName, sqOf, create, plies, turn, play, resign, draw, refuse, canOffer, back, ticking, spend };
  if (typeof module !== 'undefined') module.exports = root.Shah;
})(typeof window !== 'undefined' ? window : globalThis);
