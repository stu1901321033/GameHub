/* Ботове. Ботът вижда само своята ръка, обявите и изиграните карти. Раздава невидимите карти много пъти
   така, както подсказват обявите и играта досега, доиграва раздаването наум и избира най-добрия ход. */
(function (root) {
  const B = root.Belot || require('./engine.js');
  const { suit, team, power, value, winner, legal } = B;
  const ALL = [...Array(32).keys()];

  // ---------- бързо смятане ----------
  // Наум картата е боя*8 + сила при този договор, а ръката е едно 32-битово число: по-силната карта в боята е по-горен бит.
  const POP = new Uint8Array(256), TOP = new Int8Array(256).fill(-1);
  for (let i = 1; i < 256; i++) { POP[i] = POP[i >> 1] + (i & 1); TOP[i] = 31 - Math.clz32(i); }
  const pop = m => POP[m & 255] + POP[m >>> 8 & 255] + POP[m >>> 16 & 255] + POP[m >>> 24];
  const TO = [], VAL = [], SUM = [];
  for (let t = 0; t < 6; t++) {
    TO[t] = new Uint8Array(32); VAL[t] = new Uint8Array(32); SUM[t] = [];
    for (const c of ALL) { const i = suit(c) * 8 + power(c, t); TO[t][c] = i; VAL[t][i] = value(c, t); }
    for (let x = 0; x < 4; x++) { const a = SUM[t][x] = new Uint8Array(256); for (let m = 1; m < 256; m++) { const k = TOP[m]; a[m] = a[m ^ 1 << k] + VAL[t][x * 8 + k]; } }
  }
  const mask = (cards, t) => { let m = 0; for (const c of cards) m |= 1 << TO[t][c]; return m; };
  // Вероятност играч с n от N невидими карти да няма нито една от k дадени.
  const NH = new Float64Array(9 * 33 * 9);
  for (let n = 0; n < 9; n++) for (let N = 0; N < 33; N++) for (let k = 0; k < 9; k++) { let p = 1; for (let j = 0; j < n; j++) p *= N - j > 0 ? Math.max(0, N - k - j) / (N - j) : 1; NH[(n * 33 + N) * 9 + k] = p; }

  // Състояние на доиграването: ръце, брой карти, бои, които играчът няма, и бои, от които е тръгвал.
  const H = new Int32Array(4), CN = new Int32Array(4), VO = new Int32Array(4), LE = new Int32Array(4), SC = new Float64Array(32);
  let T = 0, D = 0, gone = 0, tn = 0, led = 0, bc = 0, bs = 0, pts = 0, V = VAL[0], X = SUM[0];

  const beats = (c, b) => c >> 3 === b >> 3 ? c > b : c >> 3 === T;
  function allowed(s) {
    const h = H[s]; if (!tn) return h;
    const same = h & 255 << led * 8, over = 254 << (bc & 7) & 255;
    if (same) { if (T !== 5 && led !== T) return same; return same & over << led * 8 || same; }
    if (T > 3 || (bs ^ s) === 2) return h;
    const tr = h & 255 << T * 8; if (!tr) return h;
    if (bc >> 3 !== T) return tr;
    return tr & over << T * 8 || h;
  }

  /* Тежести на правилата при коз за обявилия, за защитата, без коз, всичко коз, при коз за партньора на обявилия.
     Нагласени са с хиляди раздавания бот срещу бот. */
  const W = 0, M = 1, MV = 2, S2 = 3, GU = 4, TB = 5, TP = 6, LT = 7, LTM = 8, LS = 9, LR = 10, LO = 11, LL = 12, AV = 13, LD = 14, PT = 15, KL = 16, RU = 17, CM = 18, FD = 19, TH2 = 20, RS = 21;
  const TH = [
    [-1.3, 0.4, 0.8, 0.5, -0.1, 7.3, 5.6, 18.6, 14.1, -2, 2.9, 0.9, 0.7, 0.7, 6.1, 8, 0, 2.4, 0, 0, 0, 0.5],
    [-2.6, 1, 0.3, 1, 0.3, 3.7, 7, -6, 6.7, 4, 7.1, -2, -1, 0.6, 0, 1.5, 0.6, 3, 0, 0, 0, 0.5],
    [-5.6, 3.4, 1, 1.2, 0.6, 0, 0, 0, 0, 0, 7.6, -0.8, 0.5, 0.4, 0, 0, 1.6, 0, 0.9, 0, 0, 0.5],
    [0.3, 0.5, 1.8, 0.6, -0.3, 0, 0, 0, 0, 0, 10.6, 0.3, 4.4, 0.6, 0, 0, 5.1, 0, 1.2, 0, 0, 0.5],
    [-1.3, 0.4, 0.8, 0.5, -0.1, 7.3, 5.6, 16.2, 4.4, -2, 0.8, 0.1, 0.7, 0.7, 6.1, 8, 0, 2.4, 1.9, 0, -2.1, 0.5]].map(a => Float64Array.from(a));
  const OUT = new Int32Array(4), PL = new Int32Array(4);
  /** Вероятност играч o да бие карта b в текущата ръка (тръгната от боя l). */
  function risk(o, b, l, U) {
    const x = b >> 3, n = CN[o] * 33, v = VO[o], hi = POP[(U >>> x * 8 & 255) >> (b & 7) + 1];
    // Обявилият държи повече козове от другите.
    const own = o === D && T < 4 ? 1 : 0;
    const none = v >> l & 1 ? 1 : NH[(n + PL[l]) * 9 + OUT[l]];
    if (x !== l) { if (v >> x & 1) return 0; const q = NH[(n + PL[x]) * 9 + hi]; return none * (1 - (own ? q * q : q)); }
    const q = NH[(n + PL[l]) * 9 + hi]; let p = v >> l & 1 ? 0 : 1 - (own && l === T ? q * q : q);
    if (T < 4 && l !== T && !(v >> T & 1)) p += none * (1 - NH[(n + PL[T]) * 9 + OUT[T]]);
    return p;
  }
  /** Оценява всяка позволена карта по правилата на добрия играч: коя ръка ще вземем, с колко точки и какво губим за после. */
  function rate(s, L) {
    const h = H[s], U = ~(gone | h), P = TH[T > 3 ? T - 2 : (D ^ s) & 1 ? 1 : s === D ? 0 : 4], o1 = s + 1 & 3, pa = s + 2 & 3, o3 = s + 3 & 3, rem = 3 - tn;
    const n1 = CN[o1], np = CN[pa], n3 = CN[o3], all = n1 + np + n3; let vs = 0;
    for (let x = 0; x < 4; x++) {
      const o = U >>> x * 8 & 255; OUT[x] = POP[o]; vs += X[x][o];
      PL[x] = (VO[o1] >> x & 1 ? 0 : n1) + (VO[pa] >> x & 1 ? 0 : np) + (VO[o3] >> x & 1 ? 0 : n3);
    }
    const base = pts + (all ? P[AV] * rem * vs / all : 0), myT = T < 4 ? POP[h >>> T * 8 & 255] : 0;
    const oppT = T < 4 && OUT[T] > 0 && (VO[o1] & VO[o3]) >> T & 1 ^ 1;
    const team1 = (b, l) => {
      let p = 1; if (rem > 0) p -= risk(o1, b, l, U); if (rem > 2) p *= 1 - risk(o3, b, l, U);
      return rem > 1 && p < 1 ? p + (1 - p) * P[RS] * risk(pa, b, l, U) : p;
    };
    let stay = -1, best = -1, bv = -1e9;
    for (let m = L; m;) {
      const c = 31 - Math.clz32(m); m ^= 1 << c;
      const x = c >> 3, r = c & 7, v = V[c], mine = h >>> x * 8 & 255, out = U >>> x * 8 & 255, hi = POP[out >> r + 1], rest = mine ^ 1 << r;
      let pw, q;
      if (!tn) pw = team1(c, x);
      else if (beats(c, bc)) pw = team1(c, led);
      else {
        if (stay < 0) stay = (bs ^ s) & 1 ? rem > 1 ? .8 * risk(pa, bc, led, U) : 0 : team1(bc, led);
        pw = stay;
      }
      q = (2 * pw - 1) * (base + v) + P[W] * pw;
      if (x === T) q -= P[TB] + P[TP] * r;
      else {
        if (!hi) q -= P[M] + P[MV] * v; else if (hi === 1 && rest) q -= P[S2] * v;
        if (rest) {
          const k = TOP[rest], ht = POP[out >> k + 1];
          if (k > r && ht && POP[rest] <= ht) q -= P[GU] * V[x * 8 + k];
          if (hi && !ht && k > r) q -= P[KL];
        } else if (myT) q += P[LS];
      }
      if (!tn) {
        if (x === T) q += (D ^ s) & 1 ? -500 : oppT ? P[LT] + P[TH2] * r + (hi ? 0 : P[LTM]) : -P[PT]; // срещу чужд коз не се тръгва с коз
        else {
          if (LE[pa] >> x & 1) q += P[LR]; else if ((LE[o1] | LE[o3]) >> x & 1) q += P[LO];
          q += P[LL] * (POP[mine] - 3);
          // Вървяща боя: колко ръце поред са сигурни в нея.
          if (!hi) { let g = 1; for (let k = r - 1; k >= 0 && mine >> k & 1 && !(out >> k & 1); k--) g++; q += P[CM] * (POP[out] <= g ? POP[mine] : g); }
          if (T < 4 && (D ^ s) & 1 && VO[D] >> x & 1 && !(VO[D] >> T & 1)) q += P[FD];
          if (T < 4 && VO[pa] >> x & 1 && !(VO[pa] >> T & 1) && OUT[T]) q += P[RU];
        }
      }
      SC[c] = q; if (q > bv) { bv = q; best = c; }
    }
    return best;
  }
  /** Слага картата на масата. Връща true, когато ръката е пълна. */
  function put(s, c) {
    const x = c >> 3; H[s] &= ~(1 << c); CN[s]--; gone |= 1 << c; pts += V[c];
    if (!tn) { led = x; bc = c; bs = s; LE[s] |= 1 << x; }
    else {
      if (x !== led) { VO[s] |= 1 << led; if (T < 4 && x !== T && (bs ^ s) !== 2 && bc >> 3 !== T) VO[s] |= 1 << T; }
      if (beats(c, bc)) { bc = c; bs = s; }
    }
    return ++tn === 4;
  }

  // Памет за точния край: при едно и също раздаване останалите карти и водещият казват всичко.
  const MM = new Int32Array(8192), MG = new Int32Array(8192), LOW = new Int16Array(8192), UPP = new Int16Array(8192); let gen = 1;
  /** Точен край при известни карти: разликата в точки за отбор 0. sw: отборът, взел всичко досега (или -1). */
  function solve(s, n, l, b, w, p, left, lo, hi, sw) {
    if (!left) return sw < 0 ? 0 : (sw ? -1 : 1) * (T === 4 ? 45 : 90);
    const h = H[s];
    const lo0 = lo, hi0 = hi; let at = -1;
    if (!n && left > 4) {
      // Ако и всичко останало не стига, за да се промени изборът, няма нужда от повече смятане.
      let m = H[0] | H[1] | H[2] | H[3]; const all = 10 + X[0][m & 255] + X[1][m >>> 8 & 255] + X[2][m >>> 16 & 255] + X[3][m >>> 24], more = T === 4 ? 45 : 90;
      if (all + (sw === 0 ? more : 0) <= lo) return lo; if (-all - (sw === 1 ? more : 0) >= hi) return hi;
      const g = gen * 16 + s * 4 + sw + 1; at = Math.imul(m ^ s * 0x5bd1e995 ^ sw * 77, 0x9E3779B1) >>> 19;
      if (MM[at] === m && MG[at] === g) {
        const a = LOW[at], b = UPP[at]; if (a === b || a >= hi) return a; if (b <= lo) return b;
        if (a > lo) lo = a; if (b < hi) hi = b;
      } else { MM[at] = m; MG[at] = g; LOW[at] = -9999; UPP[at] = 9999; }
    }
    tn = n; led = l; bc = b; bs = w;
    let L = n ? allowed(s) : h, res; const mx = !(s & 1), ns = s + 1 & 3; res = mx ? -999 : 999;
    const smear = n && !((w ^ s) & 1), foe = n ? 0 : H[ns] | H[s + 3 & 3];
    // При водене: първо картите, над които противниците нямат по-силна.
    for (let ph = 0; ph < 2; ph++) for (let m = L; m;) {
      // Първо картите, които вземат, от най-силната надолу; после останалите.
      let c; if (ph && n && !smear) { c = 31 - Math.clz32(m & -m); } else c = 31 - Math.clz32(m);
      m ^= 1 << c;
      const x = c >> 3, win = !n || (x === b >> 3 ? c > b : x === T);
      if ((n ? win : !(foe >>> x * 8 & 255 & 254 << (c & 7))) !== !ph) continue;
      // Съседни празни карти са еднакви.
      if (!V[c] && c & 7 && !V[c - 1] && L >> c - 1 & 1) continue;
      H[s] = h & ~(1 << c); let v; const q = p + V[c], nb = win ? c : b, nw = win ? s : w;
      if (n < 3) v = solve(ns, n + 1, n ? l : x, nb, nw, q, left - 1, lo, hi, sw);
      else { const g = (nw & 1 ? -1 : 1) * (left === 1 ? q + 10 : q); v = g + solve(nw, 0, 0, 0, 0, 0, left - 1, lo - g, hi - g, sw === (nw & 1) ? sw : -1); }
      if (mx ? v > res : v < res) { res = v; if (mx) { if (v > lo) lo = v; } else if (v < hi) hi = v; if (lo >= hi) { ph = 2; break; } }
      tn = n; led = l; bc = b; bs = w;
    }
    H[s] = h;
    if (at >= 0) {
      // Мястото може вече да е заето от по-късна позиция.
      const m = H[0] | H[1] | H[2] | H[3], g = gen * 16 + s * 4 + sw + 1;
      if (MM[at] !== m || MG[at] !== g) { MM[at] = m; MG[at] = g; LOW[at] = -9999; UPP[at] = 9999; }
      if (res > lo0 && res >= LOW[at]) LOW[at] = res; if (res < hi0 && res <= UPP[at]) UPP[at] = res;
    }
    return res;
  }

  // Резултатът от последното доиграване: точки, ръце и белоти по отбори.
  const R = [0, 0], K = [0, 0], BL = [0, 0];
  const pair = m => T === 4 ? 0 : T < 4 ? (m >>> T * 8 & 12) === 12 ? 1 : 0 : ((m & 12) === 12) + ((m >>> 8 & 12) === 12) + ((m >>> 16 & 12) === 12) + ((m >>> 24 & 12) === 12);
  /** Доиграва от зададеното състояние: s е на ход, first е първата му карта (или -1), последните ex карти се играят точно. */
  function run(s, left, first, ex) {
    while (left > 0) {
      if (left <= ex && first < 0) {
        const rest = 10 + pts + X[0][H[0] & 255] + X[0][H[1] & 255] + X[0][H[2] & 255] + X[0][H[3] & 255] + X[1][H[0] >>> 8 & 255] + X[1][H[1] >>> 8 & 255] + X[1][H[2] >>> 8 & 255] + X[1][H[3] >>> 8 & 255]
          + X[2][H[0] >>> 16 & 255] + X[2][H[1] >>> 16 & 255] + X[2][H[2] >>> 16 & 255] + X[2][H[3] >>> 16 & 255] + X[3][H[0] >>> 24] + X[3][H[1] >>> 24] + X[3][H[2] >>> 24] + X[3][H[3] >>> 24];
        for (let i = 0; i < 4; i++) BL[i & 1] += 20 * pair(H[i]);
        const sw = K[0] && K[1] ? -1 : K[0] ? 0 : K[1] ? 1 : -1, bonus = T === 4 ? 45 : 90; let d = solve(s, tn, led, bc, bs, pts, left, -999, 999, sw);
        if (sw >= 0) { const g = sw ? -1 : 1, plain = d - g * bonus; if (plain * g >= rest) { d = plain; K[1 - sw] = 0; K[sw] = 8; } else K[1 - sw]++; }
        R[0] += (rest + d) / 2; R[1] += (rest - d) / 2; return;
      }
      let c = first; first = -1;
      if (c < 0) { const L = allowed(s); c = L & L - 1 ? rate(s, L) : 31 - Math.clz32(L); }
      const x = c >> 3, r = c & 7;
      if ((r === 2 || r === 3) && (x === T || T === 5 && (!tn || led === x)) && H[s] >> x * 8 + (5 - r) & 1) BL[s & 1] += 20;
      left--;
      if (!put(s, c)) { s = s + 1 & 3; continue; }
      s = bs; R[s & 1] += pts + (left ? 0 : 10); K[s & 1]++; tn = pts = 0;
    }
  }

  /** Какво не може да има всеки играч, съдейки по изиграното. */
  function impossible(G, unseen) {
    const no = [new Set, new Set, new Set, new Set], t = G.con.t;
    for (let i = 0; i < G.log.length; i += 4) {
      const tr = G.log.slice(i, i + 4);
      for (let j = 1; j < tr.length; j++)
        for (const x of unseen)
          if (!legal([x, tr[j].c], tr.slice(0, j), t, tr[j].s).includes(tr[j].c)) no[tr[j].s].add(x);
    }
    return no;
  }

  /** Сигурни ли са всички останали ръце за s, каквото и да държат другите. Знае само видяното на масата.
      Връща картите в реда, в който се играят, или null. Най-лошият случай: другият пази най-силните си карти за накрая. */
  function sure(G, s) {
    if (G.ph !== 'play' || G.turn !== s || G.trick.length || G.hands[s].length < 2) return null;
    const t = G.con.t, hand = G.hands[s], seen = new Set([...hand, ...G.log.map(x => x.c)]), unseen = ALL.filter(c => !seen.has(c)), no = impossible(G, unseen);
    const of = x => hand.filter(c => B.suit(c) === x).sort((a, b) => B.power(b, t) - B.power(a, t)), order = [];
    const held = [0, 1, 2, 3].filter(i => i !== s).map(i => unseen.filter(c => !no[i].has(c)));
    for (const x of t < 4 ? [t, 0, 1, 2, 3].filter((y, i) => !i || y !== t) : [0, 1, 2, 3]) {
      const mine = of(x); order.push(...mine);
      for (const u of held) {
        const his = u.filter(c => B.suit(c) === x), top = Math.max(-1, ...his.map(c => B.power(c, t)));
        if (mine.some((c, i) => i < his.length && B.power(c, t) < top)) return null;
        // Останал коз може да цака другите бои.
        if (x === t && hand.length > mine.length && his.length > mine.length) return null;
      }
    }
    return order;
  }

  // ---------- раздаване на невидимите карти ----------
  const PERM = [0, 1].map(k => { const a = new Uint8Array(256); for (let m = 1; m < 256; m++) { let o = 0; for (let r = 0; r < 8; r++) if (m >> power(r, k ? 0 : 4) & 1) o |= 1 << r; a[m] = o; } return a; });
  /** От подредба по сила към подредба по ранг. */
  const plain = (m, t) => { let o = 0; for (let x = 0; x < 4; x++) o |= PERM[t === 5 || t === x ? 1 : 0][m >>> x * 8 & 255] << x * 8; return o; };
  const cards = m => { const o = []; for (; m; m &= m - 1) o.push(31 - Math.clz32(m & -m)); return o; };
  /** k случайни карти от число. */
  function some(m, k) { let n = pop(m); for (; n > k; n--) { let j = Math.random() * n | 0, x = m; while (j--) x &= x - 1; m ^= x & -x; } return m; }
  /** Раздава unseen по need карти на играч; can[i] е какво може да има i, must[i] какво със сигурност има. Пише в out. */
  function dealOut(unseen, need, can, must, out) {
    const m0 = need[0] ? can[0] : 0, m1 = need[1] ? can[1] : 0, m2 = need[2] ? can[2] : 0, m3 = need[3] ? can[3] : 0;
    // Колко играчи може да имат всяка карта: сбор на четирите числа бит по бит. Първо се дават картите с един или двама възможни.
    const s1 = m0 ^ m1, c1 = m0 & m1, s2 = m2 ^ m3, c2 = m2 & m3, k = s1 & s2, b0 = s1 ^ s2, b1 = c1 ^ c2 ^ k, b2 = c1 & c2 | c1 & k | c2 & k;
    for (let tries = 0; tries < 30; tries++) {
      let f0 = need[0], f1 = need[1], f2 = need[2], f3 = need[3], left = unseen, ok = true; out[0] = out[1] = out[2] = out[3] = 0;
      if (must) for (let i = 0; i < 4; i++) if (must[i]) {
        const g = must[i] & left, n = pop(g); out[i] = g; left &= ~g;
        if (i === 0) f0 -= n; else if (i === 1) f1 -= n; else if (i === 2) f2 -= n; else f3 -= n;
      }
      if (f0 < 0 || f1 < 0 || f2 < 0 || f3 < 0) return false;
      for (let q = 0; q < 4 && ok; q++) for (let m = left & (q === 0 ? ~b1 & ~b2 : q === 1 ? b1 & ~b0 : q === 2 ? b0 & b1 : b2); m; m &= m - 1) {
        const c = m & -m, a0 = m0 & c ? f0 : 0, a1 = m1 & c ? f1 : 0, a2 = m2 & c ? f2 : 0, a3 = m3 & c ? f3 : 0, sum = a0 + a1 + a2 + a3;
        if (!sum) { ok = false; break; }
        const r = Math.random() * sum;
        if (r < a0) { out[0] |= c; f0--; } else if (r < a0 + a1) { out[1] |= c; f1--; } else if (r < a0 + a1 + a2) { out[2] |= c; f2--; } else { out[3] |= c; f3--; }
      }
      if (ok) return true;
    }
    return false;
  }
  /** Избира n от претеглените раздавания, толкова по-често, колкото по-вероятни са. */
  function resample(pool, lw, n) {
    const top = Math.max(...lw), out = []; let w, sum, al = 1;
    // Ако две-три раздавания събират цялата тежест, доверието в изводите се намалява.
    for (;; al *= .8) { w = lw.map(x => Math.exp((x - top) * al)); sum = w.reduce((a, b) => a + b, 0); if (sum * sum / w.reduce((a, b) => a + b * b, 0) >= n * CFG.ess || al < .1) break; }
    let u = Math.random() * sum / n, acc = 0;
    for (let i = 0; i < pool.length; i++) { acc += w[i]; while (u < acc && out.length < n) { out.push(pool[i]); u += sum / n; } }
    while (out.length < n) out.push(pool[lw.indexOf(top)]);
    return out;
  }

  // ---------- игра ----------
  const CFG = { heat: 5, slip: .12, over: 12, fives: 3, ess: .35, play: true, batch: 20, match: true, cut: 40, lean: .01, back: .88, again: .9, waste: 3, draw: 1.5, fine: 1 / 16, sig: 5, give: .65, call: 8, under: 1, dare: .3, lwr: .9, clean: 1, foe: 1.2, back2: .6 };
  /** Всичко, което играч s знае в този момент, веднъж за хода. */
  function know(G, s) {
    const t = G.con.t, to = TO[t], my = mask(G.hands[s], t), done = [0, 0, 0, 0], hist = [], signs = [];
    for (const x of G.log) done[x.s] |= 1 << to[x.c];
    const seen = my | done[0] | done[1] | done[2] | done[3], unseen = ~seen, need = G.hands.map((h, i) => i === s ? 0 : h.length);
    T = t; D = G.con.s; V = VAL[t]; X = SUM[t]; gone = tn = pts = 0; VO.fill(0); LE.fill(0); CN.fill(8); H.fill(0);
    const can = [-1, -1, -1, -1], must = [0, 0, 0, 0]; can[s] = 0;
    // Наново по изиграното: кой какво не е отговорил, не е качил или не е цакал.
    for (const x of G.log) {
      const c = to[x.c], i = x.s;
      if (tn === 4) tn = pts = 0;
      if (i !== s) hist.push({ s: i, c, gone, cn: [...CN], vo: [...VO], le: [...LE], tn, led, bc, bs, pts });
      // Знаци: най-силната карта, хвърлена върху ръка на партньора, иска боята; ниска карта значи, че боята не му трябва. Тръгването с несилна карта избива боята.
      const cx = c >> 3, up = ~gone >>> cx * 8 & 255 & 254 << (c & 7), rest = ~gone >>> cx * 8 & 255 & ~(1 << (c & 7));
      if (tn && cx !== led && (t > 3 || cx !== t)) { if (!up && (bs ^ i) === 2) signs.push({ i, x: cx, k: 'want', n: TOP[rest] }); else if (!V[c]) signs.push({ i, x: cx, k: 'clean', n: TOP[rest] }); }
      else if (!tn && up && (t > 3 || cx !== t)) signs.push({ i, x: cx, k: 'knock', n: TOP[rest] });
      if (tn) {
        const l = c >> 3, high = 254 << (bc & 7) & 255;
        if (l !== led) {
          can[i] &= ~(255 << led * 8);
          if (t < 4 && (bs ^ i) !== 2) { if (bc >> 3 !== t) { if (l !== t) can[i] &= ~(255 << t * 8); } else if (l !== t || !beats(c, bc)) can[i] &= ~(high << t * 8); }
        } else if ((t === 5 || led === t) && !beats(c, bc)) can[i] &= ~(high << led * 8);
      }
      put(i, c);
    }
    if (tn === 4) tn = pts = 0;
    // Казан белот издава другата карта; неказан почти сигурно значи, че я няма.
    for (const x of G.belWho || []) if (x.s !== s) must[x.s] |= 1 << (to[x.c] ^ 1) & unseen;
    for (const h of hist) { const r = h.c & 7, x = h.c >> 3; if ((r === 2 || r === 3) && (x === t || t === 5 && (!h.tn || h.led === x)) && !(must[h.s] >> (h.c ^ 1) & 1)) can[h.s] &= ~(1 << (h.c ^ 1)); }
    for (let i = 0; i < 4; i++) for (let x = 0; x < 4; x++) if (i !== s && !(can[i] & unseen & 255 << x * 8)) VO[i] |= 1 << x;
    return { t, my, done, unseen, need, can, must, hist, signs, gone, cn: [...CN], vo: [...VO], le: [...LE], tn, led, bc, bs, pts, ann: G.ann || [[], [], [], []] };
  }
  const load = q => { gone = q.gone; tn = q.tn; led = q.led; bc = q.bc; bs = q.bs; pts = q.pts; for (let i = 0; i < 4; i++) { CN[i] = q.cn[i]; VO[i] = q.vo[i]; LE[i] = q.le[i]; } };
  const say = d => d.k === 'c' ? 'c' : d.len;
  /** Анонсите на играч по осемте му карти. */
  const annOf = m => B.declarations(cards(m));
  /** Може ли в тези 8 карти въобще да има анонс (бърза проверка). */
  const hasAnn = m => { if (m & m >>> 1 & m >>> 2 & 0x3f3f3f3f) return true; const a = m & m >>> 8 & m >>> 16 & m >>> 24 & 0xfc; return a !== 0; };
  /** Избира случайно място за чут анонс, така че да е възможен. */
  function place(k, i, need) {
    const own = k.done[i], ok = own | k.unseen & k.can[i], g = k.must.slice();
    for (const a of k.ann[i]) {
      const opt = [], nat = plain(ok, k.t);
      if (a === 'c') { for (const r of [2, 3, 4, 5, 6, 7]) { const m = 0x01010101 << r; if ((nat & m) === m) opt.push(m); } }
      else for (let x = 0; x < 4; x++) for (let r = 0; r + a <= 8; r++) { const m = ((1 << a) - 1 << r) << x * 8; if ((nat & m) === m) opt.push(m); }
      if (!opt.length) return null;
      for (const c of cards(opt[Math.random() * opt.length | 0])) if (k.unseen >> TO[k.t][c] & 1) g[i] |= 1 << TO[k.t][c];
    }
    return g;
  }
  let FIT = 0;
  /** Едно възможно раздаване с тежест според обявите, анонсите и играта на другите. */
  function world(G, s, k, Q, out) {
    let must = k.must;
    if (Q.read) for (let i = 0; i < 4; i++) if (i !== s && k.ann[i].length && k.need[i]) { const g = place({ ...k, must }, i, k.need); if (g) must = g; }
    if (!dealOut(k.unseen, k.need, k.can, must, out) && !dealOut(k.unseen, k.need, k.can, k.must, out) && !dealOut(k.unseen, k.need, k.can, null, out)) dealOut(k.unseen, k.need, [-1, -1, -1, -1], null, out);
    out[s] = k.my;
    let w = 0;
    const eight = [0, 1, 2, 3].map(i => plain(out[i] | k.done[i], k.t));
    out[4] = [0, 0];
    if (k.t !== 4) {
      const ds = eight.map((m, i) => {
        const has = hasAnn(m) ? annOf(m) : [];
        if (i === s) return G.log.some(x => x.s === s) ? G.decl[s] : has;
        if (!k.done[i]) return has;
        const said = k.ann[i];
        if (!said.length) { if (has.length && Q.read) w -= 3; return []; }
        // Чутото трябва да излиза с тези карти.
        const left = has.slice(), got = []; for (const a of said) { const j = left.findIndex(d => say(d) === a); if (j < 0) { w -= 6; return []; } got.push(left.splice(j, 1)[0]); }
        return got;
      });
      out[4] = ds.some(d => d.length) ? B.declPoints(ds) : [0, 0];
    }
    if (!Q.read) return 0;
    // Знаците на другите: който е поискал боя, по-вероятно държи следващата най-силна в нея; който я е чистил, по-скоро я няма.
    for (const g of k.signs) if (g.i !== s && g.n >= 0) { const has = (out[g.i] | k.done[g.i]) >>> g.x * 8 + g.n & 1; w += g.k === 'want' ? has ? CFG.lwr : -CFG.lwr : g.k === 'clean' && has ? -.4 : 0; }
    for (let q = 0; q < CFG.fives; q++) { const x = Math.exp(bidFit(G, eight.map(m => some(m, 5)), s)); if (!q) FIT = 0; FIT += x; }
    w += Math.log(FIT / CFG.fives);
    if (CFG.play) for (const j of k.hist) {
      const i = j.s; H[i] = (out[i] | k.done[i]) & ~j.gone; load(j);
      const L = allowed(i); if (!(L & L - 1)) continue;
      const top = SC[rate(i, L)]; let sum = 0, n = 0; for (let m = L; m; m &= m - 1) { sum += Math.exp((SC[31 - Math.clz32(m & -m)] - top) / CFG.heat); n++; }
      w += Math.log((1 - CFG.slip) * Math.exp((SC[j.c] - top) / CFG.heat) / sum + CFG.slip / n);
    }
    return w;
  }

  // Три нива: n раздавания наум със сигурност, до most, докато има време; bids при обявяване; read: вади изводи от обявите и играта.
  // gap и temp: от почти равните ходове избира наслуки, за да не се познава какво ще играе; явно по-слаб ход не играе.
  const LEVEL = {
    easy: { n: 0, most: 0, bids: 0, err: 9, forget: true },
    mid: { n: 14, most: 14, bids: 40, read: true, exact: 8, deep: 8, gap: 1.6, temp: .6 },
    hard: { n: 60, most: 1500, bids: 120, read: true, exact: 12, deep: 16, gap: .7, temp: .25 }
  }, BUDGET = 220, now = () => performance.now();
  const best = a => { let i = 0; for (let j = 1; j < a.length; j++) if (a[j] > a[i]) i = j; return i; };
  /** Избира измежду почти равните, по-доброто по-често. */
  function mix(v, gap, temp) {
    const top = v[best(v)], w = v.map(x => x < top - gap ? 0 : Math.exp((x - top) / temp)); let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < v.length; i++) if (w[i] && (r -= w[i]) <= 0) return i;
    return best(v);
  }
  /** Шанс да спечелим играта при резултат a на b, когато се играе до goal. */
  function chance(a, b, goal) {
    if ((a >= goal || b >= goal) && a !== b) return a > b ? 1 : 0;
    const z = (a - b) / (14 * Math.sqrt(Math.max(1, goal - Math.max(a, b)) / 12 + .6)) * 1.7;
    return 1 / (1 + Math.exp(-z));
  }
  /** Колко струва резултатът от раздаването за отбор me. Близо до края брои шанса за цялата игра, а не само точките. */
  function stake(G, me) {
    const a = G.sc[me], b = G.sc[1 - me], goal = G.target || 151;
    if (!CFG.match || Math.max(a, b) < goal - 60) return (x, y) => x - y;
    const p = chance(a, b, goal), k = Math.max(.004, (chance(a + 4, b, goal) - chance(a, b + 4, goal)) / 8);
    return (x, y) => .85 * Math.max(-60, Math.min(60, (chance(a + x, b + y, goal) - p) / k)) + .15 * (x - y);
  }
  /** Знаците между партньори: четене и даване. Добавя към out. */
  function signals(s, k, L, out) {
    const t = k.t, U = k.unseen;
    // Боята, която партньорът поиска, му се играе, а която чисти, не. Боята, от която той тръгна да избива, се връща. Поисканата от противника не се пипа без най-силната.
    const asked = !k.tn && k.signs.some(q => q.i === (s + 2 & 3) && q.k === 'want' && !(k.vo[q.i] >> q.x & 1) && U >>> q.x * 8 & 255);
    if (!k.tn) L.forEach((c, i) => {
      const x = c >> 3; if (x === t) return; const g = k.signs.filter(q => q.x === x && q.i !== s), pa = s + 2 & 3, boss = !(U >>> x * 8 & 255 & 254 << (c & 7)), gone4 = !(U >>> x * 8 & 255);
      // Първо може да прибере своите сигурни, после играе поисканата боя.
      if (asked && boss) out[i] += CFG.call - .5;
      if (gone4) return; const mate = g.filter(q => q.i === pa).pop(), low = !(k.my >>> x * 8 & (1 << (c & 7)) - 1);
      if (mate && !(k.vo[pa] >> x & 1)) out[i] += mate.k === 'want' ? boss && asked ? .5 : CFG.call + (low ? .4 : 0) : mate.k === 'knock' ? CFG.back2 : t > 3 && !boss ? -CFG.clean : 0;
      if (!boss && g.some(q => q.k === 'want' && q.i !== pa)) out[i] -= CFG.foe;
    });
    // Чистене върху ръка на партньора: най-силната от вървяща боя е знак да я играе; ниска от силна боя би го подвела.
    const sign = Math.random() < CFG.give;
    if (k.tn && (k.bs ^ s) === 2) L.forEach((c, i) => {
      const x = c >> 3; if (x === k.led || x === t) return; const m = k.my >>> x * 8 & 255, o = U >>> x * 8 & 255, up = TOP[m], next = TOP[m & ~(1 << up)];
      if (up < TOP[o] || next < TOP[o] || POP[m] < 3 || !o) return;
      if ((c & 7) === up) out[i] += k.signs.some(q => q.i === s && q.x === x && q.k === 'want') || !sign ? 0 : CFG.sig; else out[i] -= .5;
    });
    return out;
  }
  /** Само знаците, за нивото „Майстори“: добавка за всяка от картите. */
  function hints(G, s, cards) { const k = know(G, s), L = cards.map(c => TO[k.t][c]); return signals(s, k, L, L.map(() => 0)); }
  /** Навиците на добрия играч: малка добавка към сметнатото наум. */
  function habits(G, s, k, L) {
    H[s] = k.my; load(k); const all = L.reduce((m, c) => m | 1 << c, 0), top = SC[rate(s, all)], out = L.map(c => (SC[c] - top) * CFG.lean);
    const t = k.t, d = G.con.s, U = k.unseen;
    if (!k.tn && t < 4 && (d ^ s) === 2 && U >>> t * 8 & 255 && !((k.vo[s + 1 & 3] & k.vo[s + 3 & 3]) >> t & 1)) {
      // Партньорът е обявил: тръгни от коза му с най-високата си, за да извади силните на противника. Само с деветка и по-малка се тръгва от по-малката: той връща и деветката взема.
      const first = !G.log.length, go = Math.random() < (first ? CFG.back : CFG.again); let hi = -1;
      L.forEach(c => { if (c >> 3 === t && (c & 7) !== 6 && c > hi) hi = c; });
      L.forEach((c, i) => { if (c >> 3 === t) { if (go) out[i] += first ? 5 : 3.5; if (go && c === hi) out[i] += 1.5; } });
    }
    // Обявилият с вале и деветка или с поне три коза събира козовете, докато противниците още може да имат.
    if (!k.tn && d === s && t < 4) {
      const mine = k.my >>> t * 8 & 255, rest = U >>> t * 8 & 255, up = TOP[mine];
      if (mine && up > TOP[rest] && POP[rest] > 1 && (POP[mine] > 2 || POP[mine] > 1 && mine >> up - 1 & 1) && !((k.vo[s + 1 & 3] & k.vo[s + 3 & 3]) >> t & 1)) L.forEach((c, i) => { if (c === t * 8 + up) out[i] += CFG.draw; });
    }
    signals(s, k, L, out);
    // Минаване ниско: понякога не взема веднага с най-силната, а пуска по-ниска и чака по-добра ръка за нея. Само когато сметката е почти равна и в ръката няма много точки.
    if (k.tn && k.tn < 3 && k.led !== t && t < 5 && k.pts < 10 && (k.bs ^ s) & 1 && Math.random() < CFG.dare) {
      const m = k.my >>> k.led * 8 & 255, top = TOP[m]; if (POP[m] > 1 && top > TOP[U >>> k.led * 8 & 255]) L.forEach((c, i) => { if (c >> 3 === k.led && (c & 7) < top && VAL[t][c] < 10) out[i] += CFG.under; });
    }
    // Всичко коз: дълга боя с вале се тръгва от валето.
    if (!k.tn && t === 5) L.forEach((c, i) => { const mine = k.my >>> (c & 24) & 255; if ((c & 7) === 7 && (POP[mine] > 2 || mine & 64)) out[i] += CFG.draw; });
    // С десетка или деветка коз, над която още има по-силна, не се тръгва без причина.
    if (!k.tn && !(t < 4 && d !== s && (d ^ s) === 2)) L.forEach((c, i) => { if (VAL[t][c] >= 10 && U >>> (c & 24) & 255 & 254 << (c & 7)) out[i] -= CFG.waste / 4; });
    // От няколко подред най-силни се тръгва с горната.
    if (!k.tn) L.forEach((c, i) => { if (!(U >>> (c & 24) & 255 & 254 << (c & 7)) && k.my >>> (c & 24) & 255 & 254 << (c & 7)) out[i] -= .5; });
    if (k.tn) {
      // Асо или десетка не се хвърля в ръка, която противникът вече държи сигурно.
      // Последният не пуска на противника взятка с десет и повече точки, когато може да я вземе.
      if (k.tn === 3 && (k.bs ^ s) & 1 && k.pts >= 10) L.forEach((c, i) => { if (c >> 3 === k.bc >> 3 ? c > k.bc : c >> 3 === t) out[i] += 1.5; });
      const foe = (k.bs ^ s) & 1, last = k.tn === 3, low = Math.min(...L.map(c => VAL[t][c]));
      L.forEach((c, i) => { const v = VAL[t][c]; if (foe && v >= 10 && v > low + 5 && !(c >> 3 === k.bc >> 3 ? c > k.bc : c >> 3 === t)) out[i] -= last ? CFG.waste * 1.6 : CFG.waste / 2; });
    }
    return out;
  }
  function chooseCard(G, s, level) {
    let all = legal(G.hands[s], G.trick, G.con.t, s); const Q = LEVEL[level] || LEVEL.hard, t0 = now(), ct = G.con.t;
    // С коза на противника не се тръгва, освен ако няма друго или всичко останало е сигурно наше.
    if (!G.trick.length && ct < 4 && team(G.con.s) !== team(s)) { const o = all.filter(c => suit(c) !== ct); if (o.length && o.length < all.length && !sure(G, s)) all = o; }
    const k = know(G, s), to = TO[k.t], me = team(s);
    // Коз към партньора, който го е обявил: най-високият, за да извади силните на противника. Деветката остава: с нея и по-малка се тръгва от по-малката, той връща и тя взема.
    if (!G.trick.length && ct < 4 && G.con.s === (s ^ 2) && k.unseen >>> ct * 8 & 255) {
      const tr = all.filter(c => suit(c) === ct).sort((a, b) => power(b, ct) - power(a, ct)), best = tr.find(c => B.rank(c) !== 2) ?? tr[0];
      if (tr.length > 1) all = all.filter(c => suit(c) !== ct || c === best);
    }
    if (all.length === 1) return all[0];
    if (!Q.n) return simple(G, s, k, all, Q);
    const L = all.map(c => to[c]), left = 32 - G.log.length, lean = habits(G, s, k, L), worthIt = stake(G, me);
    const tot = lean.map(() => 0), got = L.map(() => []); let n = 0, live = L.map((_, i) => i);
    while (live.length > 1 && (n < Q.n || (n < Q.most && now() - t0 < BUDGET))) {
      const size = Math.min(CFG.batch, (n < Q.n ? Q.n : Q.most) - n), pool = [], lw = [];
      for (let i = 0; i < size * (Q.read ? CFG.over : 1); i++) { const h = [0, 0, 0, 0, null]; lw.push(world(G, s, k, Q, h)); pool.push(h); }
      for (const h of Q.read ? resample(pool, lw, size) : pool) { gen++; for (const i of live) {
        for (let j = 0; j < 4; j++) H[j] = h[j]; load(k);
        R[0] = G.raw[0]; R[1] = G.raw[1]; K[0] = G.tk[0]; K[1] = G.tk[1]; BL[0] = G.bel[0]; BL[1] = G.bel[1];
        run(s, left, L[i], k.t > 3 ? Q.deep : Q.exact);
        const f = B.score(G.con, R, K, h[4], BL, G.hang), v = worthIt(f.add[me], f.add[1 - me]) + (R[me] - R[1 - me]) * CFG.fine;
        tot[i] += v; got[i].push(v);
      } }
      n += size;
      // Явно по-слабите карти отпадат и времето остава за близките.
      if (n >= CFG.cut) {
        const val = i => tot[i] / n + lean[i], top = live.reduce((a, i) => val(i) > val(a) ? i : a, live[0]);
        live = live.filter(i => {
          if (i === top) return true; let d = 0, q = 0; for (let j = 0; j < n; j++) { const x = got[top][j] - got[i][j]; d += x; q += x * x; }
          d /= n; return d + lean[top] - lean[i] < Q.gap + 3 * Math.sqrt(Math.max(.01, q / n - d * d) / n);
        });
      }
    }
    return all[live[mix(live.map(i => tot[i] / n + lean[i]), Q.gap, Q.temp)]];
  }
  /** Играе само по правилата, без да пробва наум. Начинаещият (forget) помни само последната ръка и греши повече. */
  function simple(G, s, k, all, Q) {
    const L = all.map(c => TO[k.t][c]), add = Q.forget ? null : habits(G, s, k, L);
    H[s] = k.my; load(k);
    if (Q.forget) { VO.fill(0); LE.fill(0); gone = mask(G.trick.concat(G.last ? G.last.cards : []).map(x => x.c), k.t); }
    rate(s, L.reduce((m, c) => m | 1 << c, 0));
    return all[best(L.map((c, i) => SC[c] + (add ? add[i] * 6 : 0) + (Math.random() + Math.random() - 1) * Q.err))];
  }

  /** Доиграва четири ръце от по осем карти (бит = боя*8 + ранг) при договор con. */
  function simulate(h, con, lead) {
    T = con.t; D = con.s; V = VAL[T]; X = SUM[T]; gone = tn = pts = 0; VO.fill(0); LE.fill(0); CN.fill(8);
    for (let j = 0; j < 4; j++) { let m = 0; for (let q = h[j]; q; q &= q - 1) m |= 1 << TO[T][31 - Math.clz32(q & -q)]; H[j] = m; }
    R[0] = R[1] = K[0] = K[1] = BL[0] = BL[1] = 0; run(lead, 32, -1, 4);
    return SIM;
  }
  const SIM = { R, K, BL };
  const declsOf = h => { const a = h.map(m => hasAnn(m) ? annOf(m) : []); return a.some(d => d.length) ? B.declPoints(a) : [0, 0]; };

  // ---------- обявяване ----------
  /** Разумна ли е обявата с тези карти: никой не обявява боя, която няма, без коз без асо или всичко коз без вале. */
  function sane(hand, t) {
    const has = r => hand.filter(c => B.rank(c) === r).length, J = has(4), nine = has(2), ace = has(7);
    if (t === 4) return ace >= 2 || (ace === 1 && has(3) >= 2);
    if (t === 5) return J >= 2 || (J === 1 && (nine + ace >= 2 || hand.some(c => B.rank(c) === 4 && hand.includes(c - 2))));
    const my = hand.filter(c => suit(c) === t).map(c => B.rank(c)), j = my.includes(4);
    return my.length === 2 ? j && (my.includes(2) || my.some(r => r > 4)) : my.length > 2 && (j || my.includes(2) || my.length > 3);
  }

  // Колко игрови точки носи договорът според петте карти на обявилия, на партньора му и на противника (от стотици хиляди раздавания).
  // FEAT: А К Д В 10 9, брой карти, В9, ВА, 9А, А10, КД, гола 10, вале с дължина, девятка без вале.
  const FEAT = m => { const n = POP[m], b = r => m >> r & 1; return [b(7), b(6), b(5), b(4), b(3), b(2), +(n > 0), +(n > 1), +(n > 2), +(n > 3), +(n > 4), b(4) & b(2), b(4) & b(7), b(2) & b(7), b(7) & b(3), b(6) & b(5), b(3) & (b(7) ^ 1) & (n > 1), b(4) & (n > 2), b(2) & (b(4) ^ 1) & (n > 2)]; };
  const BID = {
    c: [[1.8, 1, 0.9, 5.8, 1.2, 2.9, -0.6, 0.5, 0.5, 2.3, 0, 1.8, -0.7, -0.6, -0.6, 1.5, 0.1, 2.2, 1.3, 2.7, 0.3, 0.4, 0.7, 0.7, 0.4, -2.7, -2.2, -2.3, -1.6, -1.5, 0.3, -0.8, -0.6, 0.5, 0.7, 0.7, 0.7, 0.7, -1.5],
      [0.8, 0.2, -0.5, 5.1, -0.7, 2.2, 2, 1.7, 3, 1.1, 0.3, -0.1, -1, -0.3, -0.4, 2.6, 0.3, -0.5, -0.3, 3.6, 0.5, 0.8, 0.5, 1.6, 0.5, -0.8, -0.5, -0.8, -0.6, 3.5, 0.5, -0.5, -0.5, 0.5, 0.8, 0.9, 0.7, 0.4, 1.8],
      [-1.2, -1.2, -1.4, -6.7, -1, -3.5, 1.5, -1, -3.1, -3, -0.8, -2.1, -0.4, 0, -0.2, -1.8, 0.5, -0.2, -1.6, -3.2, -0.4, -0.2, -0.3, -1, -0.5, 2.3, 2, 1.9, 1.1, -1.1, 0, 0.9, 0.7, 0.8, -0.6, -0.9, -1.2, -0.6, 0]],
    n: [[7.4, 0.5, 0.1, 0.1, 1.7, 0, -2.6, -2.3, -2.3, -2.5, -0.2, -0.3, 0.1, -0.6, 1.4, 0.5, 1, 0.3, 0.1, -2],
      [9.1, 0.8, 0, 0, 2.5, 0.1, -0.2, -0.1, -0.7, 0.3, -1.2, -0.6, 0.7, 0.1, 0.5, 0.7, 0.5, 0.4, 0.1, -0.4],
      [-7, -0.3, 0, 0, -1.9, -0.2, 1.5, 1.4, 1.3, 1.9, -0.8, 0.1, -0.6, -0.5, -0.5, 0.1, -0.7, 0, 0, 1]],
    v: [[1.3, 0.7, 0.7, 8.9, 0.7, 2.9, -3.6, -3, -3.2, -1.4, -0.8, 1.4, 0.1, -0.3, 0, 1.4, 0.4, 1.1, 0.5, -2.4],
      [1.4, 0.8, 1.2, 10.4, 1.3, 3.3, -0.4, -0.4, -0.2, 1.1, -3, 1.5, 1.1, 0.5, -0.9, 1.5, -0.4, 0.6, 1.2, -0.6],
      [-0.8, -0.5, -0.5, -8.9, -0.4, -2.4, 2.4, 1.9, 2.4, 0.4, 1, -0.3, -0.9, 0.3, -0.1, -2, -0.2, -1.5, -0.8, 1.6]]
  };
  const CON = [], TRT = [], SID = [];
  [['c', 0], ['n', 1], ['v', 2]].forEach(([k, i]) => BID[k].forEach((w, r) => {
    const tab = at => Float64Array.from({ length: 256 }, (_, m) => FEAT(m).reduce((a, f, j) => a + (f ? w[at + j] : 0), 0));
    (CON[i] ||= [])[r] = w[w.length - 1]; (TRT[i] ||= [])[r] = tab(0); (SID[i] ||= [])[r] = i ? TRT[i][r] : tab(19);
  }));
  /** hand: пет карти като число (бит = боя*8 + ранг). role: 0 обявил, 1 партньор, 2 противник. */
  function worth(hand, t, role) {
    const i = t < 4 ? 0 : t - 3; let v = CON[i][role];
    for (let x = 0; x < 4; x++) v += (x === t ? TRT : SID)[i][role][hand >>> x * 8 & 255];
    return v;
  }
  const JJ = 0x10101010, AA = 0x80808080 | 0, TT = 0x08080808, NN = 0x04040404;
  /** Същото правило като sane, но върху число. */
  function fits(hand, t) {
    const j = pop(hand & JJ), a = pop(hand & AA);
    if (t === 4) return a > 1 || a === 1 && pop(hand & TT) > 1;
    if (t === 5) return j > 1 || j === 1 && (pop(hand & NN) + a > 1 || (hand & JJ & (hand & NN) << 2) !== 0);
    const m = hand >>> t * 8 & 255, n = POP[m]; return n === 2 ? (m & 16) !== 0 && (m & 228) !== 0 : n > 2 && ((m & 20) !== 0 || n > 3);
  }
  /* Прагове в игрови точки за [боя, без коз, всичко коз]: първа обява, над партньора, над противника; после: само две карти, контра, реконтра, разсейване.
     Нагодени са така, че да предвиждат истинските обяви на силния бот. */
  const BP = { open: [1.5, 1.5, 1.25], up: [-2.5, -2, -6], over: [4.75, 4.75, 5.75], two: 4.75, kon: 8.75, re: 12, spread: 1.9375 };
  const U6 = new Float64Array(9);
  /** Колко струва всяка обява за играч s: 0-5 договор, 6 пас, 7 контра, 8 реконтра. Недопустимите са -1e9. */
  function wants(hand, s, con) {
    const mate = con && !((con.s ^ s) & 1), base = con ? mate ? BP.up : BP.over : BP.open;
    for (let t = 0; t < 6; t++) U6[t] = con && t <= con.t || !fits(hand, t) ? -1e9 : worth(hand, t, 0) - base[t < 4 ? 0 : t - 3] - (t < 4 && POP[hand >>> t * 8 & 255] < 3 ? BP.two : 0);
    U6[6] = con ? (con.s === s ? worth(hand, con.t, 0) : mate ? worth(hand, con.t, 1) : -worth(hand, con.t, 2)) * con.m : 0;
    U6[7] = con && !mate && con.m === 1 ? 2 * U6[6] - BP.kon : -1e9;
    U6[8] = con && mate && con.m === 2 ? 2 * U6[6] - BP.re : -1e9;
    return U6;
  }
  const after = (con, s, b) => b === 7 ? { t: con.t, s: con.s, m: 2 } : b === 8 ? { t: con.t, s: con.s, m: 4 } : { t: b, s, m: 1 };
  const CODE = { p: 6, k: 7, r: 8 }, code = b => typeof b === 'number' ? b : CODE[b];
  /** Логаритъм колко е вероятно играчите да са обявили това, което са обявили, с тези пет карти. */
  function bidFit(G, five, me) {
    let con = null, w = 0;
    for (const { s, b } of G.bids) {
      const k = code(b);
      if (s !== me) {
        const u = wants(five[s], s, con); let top = -1e9, sum = 0;
        for (let i = 0; i < 9; i++) if (u[i] > top) top = u[i];
        for (let i = 0; i < 9; i++) if (u[i] > -1e8) sum += Math.exp((u[i] - top) / BP.spread);
        w += Math.log(.97 * (u[k] > -1e8 ? Math.exp((u[k] - top) / BP.spread) / sum : 0) + .004);
      }
      if (k !== 6) con = after(con, s, k);
    }
    return w;
  }
  /** Доиграва обявяването наум: всеки избира по силата на картите си, но не винаги еднакво. Връща крайния договор (или null). */
  function auction(five, s, con, passes) {
    for (let i = 0; i < 24; i++) {
      if (con ? passes >= 3 : passes >= 4) return con;
      const u = wants(five[s], s, con); let b = 6, v = -1e9;
      for (let t = 0; t < 9; t++) if (u[t] > -1e8) { const x = u[t] - BP.spread * Math.log(-Math.log(Math.random() + 1e-12)); if (x > v) { v = x; b = t; } }
      if (b === 6) passes++; else { con = after(con, s, b); passes = 0; }
      s = s + 1 & 3;
    }
    return con;
  }

  // ---------- шанс за цялата игра ----------
  /* Резултатите от едно раздаване: точки за единия и другия отбор и колко често се случват.
     От тях се смята шансът за победа при всеки брой точки, които още не достигат. */
  const DIST = [[26,0,103], [35,0,71], [28,0,36], [30,0,35], [18,0,35], [16,10,31], [20,6,30], [16,0,32], [12,6,22], [18,9,58], [14,5,49], [18,8,23], [20,7,44], [14,12,22], [11,7,28], [14,4,18], [16,11,39], [11,5,18], [12,4,20], [22,5,41], [24,3,41], [10,6,16], [10,8,33], [14,3,15], [22,4,19], [9,7,20], [16,3,36], [14,2,12], [20,0,26], [14,14,27]];
  let EQ = null;
  /** a и b: точките, които още не достигат на нас и на тях. Връща шанса да спечелим играта. */
  function odds(a, b) {
    if (a <= 0 || b <= 0) return a < b ? 1 : a > b ? 0 : .5;
    if (!EQ) {
      EQ = new Float64Array(152 * 152); const all = 2 * DIST.reduce((q, d) => q + d[2], 0), e = (x, y) => x <= 0 || y <= 0 ? x < y ? 1 : x > y ? 0 : .5 : EQ[x * 152 + y];
      for (let x = 1; x < 152; x++) for (let y = 1; y <= x; y++) {
        let v = 0; if (x === y) v = .5; else { for (const [p, q, n] of DIST) v += n * (e(x - p, y - q) + e(x - q, y - p)); v /= all; }
        EQ[x * 152 + y] = v; EQ[y * 152 + x] = 1 - v;
      }
    }
    return EQ[Math.min(a, 151) * 152 + Math.min(b, 151)];
  }
  /** Същото, когато виси и залог: печели го който вземе следващото раздаване. */
  const oddsHang = (a, b, left) => left ? (odds(a - left, b) + odds(a, b - left)) / 2 : odds(a, b);

  // Колко раздавания пробва наум (n сигурни, до most, докато има време), heat: колко често избира почти равностойна обява.
  const BIDS = { easy: { err: 7 }, mid: { n: 60, most: 160, over: 4, heat: 1.2 }, hard: { n: 120, most: 800, over: 5, heat: .8, match: true, net: true } };
  const TUNE = { two: .4, weak: .07, cut: .55, jump: .4, hold: .91, plain: .2, raise: .6, twoFee: .7, far: 2.5, kon: .56, konFee: -1.2, open: [.3, .6, 1], up: [1, 1, 1.5], over: [.3, .8, 1.5], time: 200, sure: .67, sure2: .78, fear: 12, end: 26 };
  /** Избира с вероятност според стойностите: почти равните се сменят, явно по-слабите никога. */
  function pickSoft(ids, v, heat, far) {
    const top = Math.max(...v), w = v.map(x => x < top - far ? 0 : Math.exp((x - top) / heat)); let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < ids.length; i++) if ((r -= w[i]) < 0 && w[i]) return ids[i];
    return ids[v.indexOf(top)];
  }
  /** Обявата на бота s: 'p' пас, 0-5 договор, 'k' контра, 'r' реконтра. */
  function chooseBid(G, s, level, info) {
    const opts = B.bidsFor(G, s), me = team(s), Q = BIDS[level] || BIDS.hard, lead = G.dealer + 1 & 3, hand = G.hands[s], con0 = G.con;
    const mine = hand.reduce((m, c) => m | 1 << c, 0), foe = con0 && team(con0.s) !== me;
    const len = t => POP[mine >>> t * 8 & 255], dice = Math.random(), good = pop(mine & JJ) + pop(mine & NN);
    /* Боя само с две карти се обявява рядко и на късмет: вале и девятка по-често, вале с асо, поп или дама почти никога.
       Върху боята на противника е по-смело, за да му отнеме договора, освен ако ботът вече държи неговите козове. */
    const his = foe && con0.t < 4 ? mine >>> con0.t * 8 & 255 : 255, cut = POP[his] < 2 && !(his & 20);
    const dare = t => dice < (cut ? TUNE.cut : (mine >>> t * 8 & 4) ? TUNE.two : TUNE.weak);
    // Дори хубавото качване с три карти понякога се премълчава, за да не се познава.
    const can = opts.filter(b => typeof b !== 'number' || sane(hand, b) && (b > 3 || (len(b) > 2 ? !foe || dice < TUNE.hold : dare(b))));
    if (can.length < 2) return 'p';
    // Трудният пита мрежата. Тя не знае резултата, затова близо до края решава сметката за цялата игра.
    if (Q.net && root.BelotNet && root.BelotNet.ready && Math.max(...G.sc) < G.target - TUNE.end) return root.BelotNet.choose(G, s, can);
    if (Q.err) {
      // Начинаещият гледа само своите карти и ги преценява на око.
      const u = wants(mine, s, con0), v = can.map(b => u[code(b)] + (b === 'p' ? .5 : b === 'k' || b === 'r' ? -4 : (Math.random() + Math.random() - 1) * Q.err));
      return can[v.indexOf(Math.max(...v))];
    }
    const t0 = now(), rest = ALL.filter(c => !hand.includes(c)), draw = n => { const j = Math.random() * (n + 1) | 0, c = rest[j]; rest[j] = rest[n]; return rest[n] = c; }, said = G.bids.length > 0;
    let tail = 0; for (let i = G.bids.length - 1; i >= 0 && G.bids[i].b === 'p'; i--) tail++;
    // Стойността е шансът за цялата игра, превърнат обратно в точки, за да важат едни и същи прагове.
    const a0 = G.target - G.sc[me], b0 = G.target - G.sc[1 - me], unit = Q.match ? Math.max(.002, (odds(a0 - 8, b0) - odds(a0, b0 - 8)) / 16) : 1;
    const gain = (x, y, left) => Q.match ? (1 - TUNE.plain) * oddsHang(a0 - x, b0 - y, left) / unit + TUNE.plain * (x - y) : x - y, zero = gain(0, 0, G.hang);
    const cons = can.map(b => b === 'p' ? con0 : after(con0, s, code(b))), sum = can.map(() => 0), wins = can.map(() => 0); let n = 0;
    while (n < Q.n || n < Q.most && now() - t0 < TUNE.time / 3) {
      if (n && now() - t0 > TUNE.time) break;
      const size = Math.min(40, Q.most - n), pool = [], lw = [];
      for (let i = 0; i < size * (said ? Q.over : 1); i++) {
        // Първо само петте карти, по които другите са обявявали; останалите се раздават после.
        const five = [0, 0, 0, 0]; five[s] = mine; let k = 27;
        for (let j = 0; j < 4; j++) if (j !== s) for (let q = 0; q < 5; q++) five[j] |= 1 << draw(--k);
        pool.push(five); if (said) lw.push(bidFit(G, five, s));
      }
      for (const five of said ? resample(pool, lw, size) : pool) {
        const h = five.slice(), used = five[0] | five[1] | five[2] | five[3]; let k = 0;
        for (let i = 0; i < 27; i++) if (!(used >>> rest[i] & 1)) { const z = rest[k]; rest[k++] = rest[i]; rest[i] = z; }
        for (let j = 0; j < 4; j++) for (let q = 0; q < 3; q++) h[j] |= 1 << draw(--k);
        const memo = new Map; let ds = null;
        const play = con => {
          const key = con.t * 32 + con.s * 8 + con.m; let r = memo.get(key); if (r) return r;
          const o = simulate(h, con, lead); if (con.t !== 4 && !ds) ds = declsOf(h);
          const f = B.score(con, o.R, o.K, con.t === 4 ? [0, 0] : ds, o.BL, G.hang), x = f.add[me], y = f.add[1 - me];
          memo.set(key, r = [gain(x, y, f.left), f.p[me] - f.p[1 - me]]); return r;
        };
        for (let i = 0; i < can.length; i++) {
          const end = auction(five, s + 1 & 3, cons[i], can[i] === 'p' ? tail + 1 : 0);
          sum[i] += end ? play(end)[0] : zero;
          if (cons[i] && play(cons[i])[1] > 0) wins[i]++;
        }
      }
      n += size;
    }
    const sureAt = Q.match && b0 <= 20 ? .08 : 0;
    const v = can.map((b, i) => {
      let e = sum[i] / n; if (b === 'p') return e;
      // Обява, която често остава вътре, иска по-голяма полза; когато противникът почти е свършил, още повече.
      if (typeof b === 'number') e -= Math.max(0, sureAt + (b > 3 ? TUNE.sure2 : TUNE.sure) - wins[i] / n) * TUNE.fear;
      if (b === 'k') return wins[i] / n < TUNE.kon ? -1e9 : e - TUNE.konFee;
      if (b === 'r') return wins[i] / n < .7 ? -1e9 : e;
      // Партньорът е обявил боя: колкото повече валета и деветки (или аса за без коз) има, толкова по-често вдига.
      if (con0 && !foe && b > 3) e += TUNE.raise * ((b === 5 ? good : pop(mine & AA)) - 1);
      if (cut && b < 4 && mine >>> b * 8 & 16 && len(b) > 2) e += TUNE.jump;
      return e - (!con0 ? TUNE.open : foe ? TUNE.over : TUNE.up)[b < 4 ? 0 : b - 3] - (b < 4 && len(b) < 3 ? TUNE.twoFee : 0);
    });
    if (info) Object.assign(info, { can, v: v.map(x => x - v[0]), wins: wins.map(x => x / n), n, ms: now() - t0, unit });
    return pickSoft(can, v, Q.heat, TUNE.far);
  }

  const THE = ['седмицата', 'осмицата', 'деветката', 'десетката', 'валето', 'дамата', 'попът', 'асото'];
  const SUIT = ['спатия', 'каро', 'купа', 'пика'], many = (n, a, b) => `${n} ${n === 1 ? a : b}`, points = n => many(n, 'точка', 'точки');
  /** Обяснява с думи избора на силния бот за s: x е карта или обява. Ползва само това, което играчът вижда. */
  function why(G, s, x) {
    const hand = G.hands[s], has = r => hand.filter(c => B.rank(c) === r).length;
    if (G.ph === 'bid') {
      const mate = G.con && team(G.con.s) === team(s);
      if (x === 'p') return !G.con ? 'Пас: нямаш достатъчно силни карти в никоя боя.' : mate ? 'Пас: партньорът вече обяви и няма защо да сменяш.' : 'Пас: картите ти не стигат за по-висока обява.';
      if (x === 'k') return 'Контра: с твоите карти те трудно ще я изкарат.'; if (x === 'r') return 'Реконтра: обявата ви изглежда сигурна.';
      if (x === 4) return `Без коз: имаш ${many(has(7), 'асо', 'аса')}${has(3) ? ` и ${many(has(3), 'десетка', 'десетки')}` : ''}.`;
      if (x === 5) return `Всичко коз: имаш ${many(has(4), 'вале', 'валета')}${has(2) ? ` и ${many(has(2), 'деветка', 'деветки')}` : ''}.`;
      const my = hand.filter(c => suit(c) === x).map(c => B.rank(c)), top = [my.includes(4) && 'вале', my.includes(2) && 'деветка', my.includes(7) && 'асо'].filter(Boolean);
      return `${SUIT[x][0].toUpperCase() + SUIT[x].slice(1)}: имаш ${my.length} карти от боята${top.length ? `, сред тях ${top.join(' и ').replace(/ и (?=.* и )/, ', ')}` : ''}.`;
    }
    const t = G.con.t, L = legal(hand, G.trick, t, s), v = value(x, t), coz = t < 4 && suit(x) === t, D = G.con.s;
    if (L.length === 1) return 'Само тази карта е позволена.';
    const mineOf = y => hand.filter(c => suit(c) === y), my = mineOf(suit(x)), seen = new Set([...hand, ...G.log.map(y => y.c)]), out = ALL.filter(c => !seen.has(c)), no = impossible(G, out);
    const over = c => out.some(o => suit(o) === suit(c) && power(o, t) > power(c, t)), boss = !over(x), foes = [s + 1 & 3, s + 3 & 3];
    // Може ли противник да цака и коя по-силна карта от боята вече е минала.
    const cut = t < 4 && !coz && out.some(c => suit(c) === t && foes.some(f => !no[f].has(c))), foeTrump = t < 4 && out.some(c => suit(c) === t && foes.some(f => !no[f].has(c)));
    const past = G.log.map(y => y.c).filter(c => suit(c) === suit(x) && power(c, t) > power(x, t)).sort((a, b) => power(b, t) - power(a, t))[0], since = past === undefined ? '' : `: ${THE[B.rank(past)]} мина`;
    if (!G.trick.length) {
      const early = y => G.log.some((z, i) => i % 4 === 0 && z.s === (s ^ 2) && suit(z.c) === y), higher = my.some(c => power(c, t) > power(x, t));
      if (coz) {
        if (team(D) !== team(s)) return 'Козът е на противника: с него се тръгва само когато друго няма или всичко е твое.';
        if (!foeTrump) return 'Противниците вече нямат козове: ръката е ваша.';
        if (D !== s && B.rank(x) !== 2 && !boss && my.some(c => B.rank(c) === 2)) return 'Тръгваш от коза на партньора, а деветката пазиш: като ти върне, тя взема.';
        if (D !== s) return boss ? 'Връщаш коза на партньора с най-силния: прибирате козовете.' : v >= 10 ? 'Връщаш коза на партньора с висока карта, за да извадиш по-силните.' : 'Връщаш коза на партньора, за да прибере козовете.';
        return boss ? 'Теглиш коз с най-силния, за да не ти цакат после.' : 'Теглиш коз: искаш по-силният от другите да падне.';
      }
      if (boss) {
        if (!cut && my.length > 1 && t > 3 && my.filter(c => !over(c)).length > 1) return 'Вървяща боя: прибираш сигурните ръце, преди да дадеш хода.';
        if (since) return `Вече е най-силната в боята${since}${cut ? '. Взема, ако не я цакат.' : ' и ръката е ваша.'}`;
        return cut ? G.log.length < 12 ? 'Най-силната в боята: играеш я рано, преди да почнат да цакат.' : 'Най-силната в боята: взема, ако никой не я цака.' : 'Най-силната останала в боята: ръката е ваша.';
      }
      const g = know(G, s).signs.filter(q => q.i === (s ^ 2) && q.x === suit(x)).pop();
      if (g && g.k === 'want' && !coz) return 'Партньорът хвърли най-силната си от тази боя: иска да му я играеш.';
      if (early(suit(x))) return 'Връщаш боята, от която тръгна партньорът.';
      if (t < 4 && my.length === 1 && mineOf(t).length) return 'Единствена ти е в боята: после ще можеш да цакаш.';
      if (v >= 10) return 'Рискуваш точки, за да извадиш по-силната карта от боята.';
      if (my.length > 3 || (t > 3 && my.length > 2 && higher)) return 'Избиваш дългата си боя: по-силните падат и останалите ти карти тръгват.';
      return higher ? 'Водиш ниско и пазиш по-силната от боята за после.' : 'Водиш евтина карта и пазиш силните за по-късно.';
    }
    const now = G.trick[winner(G.trick, t)], led = suit(G.trick[0].c), sum = G.trick.reduce((a, y) => a + value(y.c, t), 0), takes = c => winner([...G.trick, { s, c }], t) === G.trick.length, last = G.trick.length === 3, mate = team(now.s) === team(s);
    if (takes(x)) {
      if (coz && led !== t) return suit(now.c) === t ? `Надцакваш: в ръката има ${points(sum)}.` : `Цакаш: в ръката има ${points(sum)}.`;
      if (last) return `Последен си: вземаш ръката с ${points(sum + v)}.`;
      if (boss) return cut ? `По-силна от боята няма${since}. Взема, ако не я цакат.` : `По-силна няма${since}. Ръката е ваша.`;
      return v >= 10 ? 'Качваш високо, за да извадиш по-силната карта от следващия.' : 'Качваш, за да вземат по-трудно след теб.';
    }
    if (mate && suit(x) !== suit(G.trick[0].c) && !coz) {
      const own = my.filter(c => c !== x);
      if (boss && own.length > 1 && !over(own.reduce((a, c) => power(c, t) > power(a, t) ? c : a))) return 'Знак към партньора: хвърляш най-силната, за да ти играе тази боя.';
      if (!v) return 'Чистиш от боя, която не ти трябва.';
    }
    if (mate) return v >= 10 ? `Партньорът държи ръката: даваш му ${points(v)}.` : 'Партньорът държи ръката, затова пазиш по-силните си карти.';
    if (v >= 10 && L.some(c => value(c, t) < v)) return last ? `Губиш ${points(v)}: има смисъл само ако другите карти са по-ценни.` : `Рискуваш ${points(v)}: противникът държи ръката.`;
    if (L.some(takes)) return 'Можеш да вземеш, но силната карта ще ти трябва повече после.';
    if (t < 4 && suit(x) !== led && !coz && my.length === 1 && mineOf(t).length) return 'Оставаш без тази боя, за да можеш после да я цакаш.';
    return v ? 'Не можеш да вземеш, затова даваш най-малко полезната карта.' : 'Не можеш да вземеш, затова не даваш точки.';
  }
  root.BelotBot = { why, hints, LEVEL, sane, sure, chooseBid, chooseCard };
  if (typeof module !== 'undefined') module.exports = root.BelotBot;
})(typeof window !== 'undefined' ? window : globalThis);
