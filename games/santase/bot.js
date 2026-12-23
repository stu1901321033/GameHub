/* Бот за сантасе. Знае само своите карти, изиграното и показаното от противника: раздава останалите
   наслуки много пъти, доиграва наум и избира хода с най-добър среден резултат. */
(function (root) {
  const E = root.Santase || require('./engine.js');
  const net = () => root.SantaseNet || (typeof require !== 'undefined' ? require('./net.js') : null);
  const { suit, rank, power, value, beats, legal, marriage, outcome, shuffle, DECK } = E;

  /** Бърз избор на карта за доиграването наум. */
  function quick(hand, led, t, hard, n) {
    const L = legal(hand, led, t, hard);
    if (L.length === 1) return L[0];
    const pair = c => (rank(c) === 5 || rank(c) === 6) && hand.includes(c ^ 3), cost = c => value(c) + (suit(c) === t ? 9 : 0) + (pair(c) ? 14 : 0) + Math.random();
    const low = l => l.reduce((a, c) => cost(c) < cost(a) ? c : a);
    if (led === undefined) {
      const m = L.filter(c => marriage(hand, c, t, n)).sort((a, b) => (suit(b) === t) - (suit(a) === t) || value(a) - value(b));
      if (m.length) return m[0];
      if (hard) { const top = L.filter(c => rank(c) === 7); if (top.length) return top.find(c => suit(c) === t) ?? top[0]; }
      return low(L);
    }
    const win = L.filter(c => beats(c, led, t));
    if (win.length) {
      const own = win.filter(c => suit(c) === suit(led) && suit(c) !== t);
      if (hard) return own.length ? own.reduce((a, c) => power(c) > power(a) ? c : a) : low(win);
      if (own.length && (value(own[own.length - 1]) >= 10 || Math.random() < .5)) return own.reduce((a, c) => value(c) > value(a) ? c : a);
      if (value(led) >= 10 || Math.random() < .15) return low(win);
    }
    return low(L);
  }
  // Колко точки още трябват на всеки до края на играта: повече от тях не носят нищо.
  let need = [99, 99], MISS = .5;
  const worth = (r, pts, me) => (r.w === null ? 0 : (r.w === me ? 1 : -1) * (Math.min(r.p, need[r.w]) + (r.p >= need[r.w] ? MISS : 0))) + (pts[me] - pts[1 - me]) / 400;
  /** Доиграва раздаването; връща печалбата в точки от гледна точка на me. exact: при толкова карти в ръка краят се смята точно. */
  function rollout(W, me, first, exact = 0) {
    const { hands, talon, t, closed, pts, tk } = W; let { turn, led, n } = W, c = first;
    for (;;) {
      const hard = closed !== null || !talon.length;
      if (exact && c === undefined && led === undefined && hard && hands[0].length <= exact) return solve(hands, undefined, t, pts, tk, closed, turn, n, me, -99, 99);
      if (c === undefined) c = quick(hands[turn], led, t, hard, n);
      if (led === undefined) { const m = marriage(hands[turn], c, t, n); if (m && (pts[turn] += m) >= 66) return gain(turn); }
      hands[turn].splice(hands[turn].indexOf(c), 1);
      if (led === undefined) { led = c; turn = 1 - turn; c = undefined; continue; }
      const w = beats(c, led, t) ? turn : 1 - turn;
      pts[w] += value(c) + value(led); tk[w]++; n++; led = c = undefined; turn = w;
      if (closed === null && talon.length) { hands[w].push(talon.shift()); hands[1 - w].push(talon.shift()); }
      if (!hands[0].length && closed === null) pts[w] += 10;
      if (pts[w] >= 66) return gain(w);
      if (!hands[0].length) return gain(E.count(pts, closed));
    }
    function gain(w) { return worth(outcome(w, pts, tk, closed), pts, me); }
  }

  /** Талонът е свършил: картите на другия се знаят, затова краят се смята точно. Връща печалбата за me. */
  function solve(hands, led, t, pts, tk, closed, turn, n, me, a, b) {
    const end = w => worth(outcome(w, pts, tk, closed), pts, me);
    if (pts[turn] >= 66 && led === undefined) return end(turn);
    if (!hands[0].length && led === undefined) return end(E.count(pts, closed));
    const mx = turn === me; let best = mx ? -99 : 99;
    for (const c of legal(hands[turn], led, t, true).slice().sort((x, y) => power(y) - power(x))) {
      const h = hands.slice(), p = pts.slice(), k = tk.slice(); let v;
      h[turn] = h[turn].filter(x => x !== c);
      if (led === undefined) {
        p[turn] += marriage(hands[turn], c, t, n);
        v = p[turn] >= 66 && p[turn] !== pts[turn] ? solve(h, undefined, t, p, k, closed, turn, n, me, a, b) : solve(h, c, t, p, k, closed, 1 - turn, n, me, a, b);
      } else {
        const w = beats(c, led, t) ? turn : 1 - turn; p[w] += value(c) + value(led); k[w]++;
        if (!h[0].length && !h[1].length && closed === null) p[w] += 10;
        v = solve(h, undefined, t, p, k, closed, w, n + 1, me, a, b);
      }
      if (mx ? v > best : v < best) { best = v; if (mx) a = Math.max(a, v); else b = Math.min(b, v); if (a >= b) break; }
    }
    return best;
  }

  const N = { easy: 3, mid: 12, hard: 160 }, MOST = 1500, BUDGET = 200, DEEP = 4, TRUST = .25, now = () => performance.now();
  /** Връща действие: { k: 'swap' }, { k: 'close' } или { k: 'play', x: карта }. */
  function choose(G, s, level) {
    if (E.canSwap(G, s) && (level !== 'easy' || Math.random() < .6)) return { k: 'swap' };
    const strong = level !== 'easy' && level !== 'mid', t0 = now(); need = strong ? G.sc.map(x => Math.max(1, G.target - x)) : [99, 99];
    const o = 1 - s, hand = G.hands[s], led = G.trick[0]?.c, L = legal(hand, led, G.trump, E.strict(G));
    const shut = E.canAct(G, s), up = G.talon[G.talon.length - 1];
    if (L.length === 1 && !shut) return { k: 'play', x: L[0] };
    // Видени: моите, изиграните, откритият коз и картите, които противникът е показал.
    const gone = new Set([...hand, ...G.seen, ...(led === undefined ? [] : [led]), ...G.known[o]]); if (up !== undefined) gone.add(up);
    const free = DECK.filter(c => !gone.has(c)), cards = G.hands[o].length - G.known[o].length;
    // При строга игра отговорите му издават какво няма.
    const cant = free.filter(x => G.log.some(([a, b, q]) => q === o && !legal([x, b], a, G.trump, true).includes(b)));
    if (!G.talon.length && strong) {
      const his = free.concat(G.known[o]); let top = -100, x = L[0];
      if (his.length === G.hands[o].length) {
        for (const c of L) {
          const hands = [], p = G.pts.slice(), k = G.tk.slice(); hands[s] = hand.filter(y => y !== c); hands[o] = his; let v;
          if (led === undefined) { p[s] += marriage(hand, c, G.trump, G.n); v = p[s] >= 66 ? solve(hands, undefined, G.trump, p, k, G.closed, s, G.n, s, -99, 99) : solve(hands, c, G.trump, p, k, G.closed, o, G.n, s, -99, 99); }
          else { const w = beats(c, led, G.trump) ? s : o; p[w] += value(c) + value(led); k[w]++; if (!his.length && !hands[s].length && G.closed === null) p[w] += 10; v = solve(hands, undefined, G.trump, p, k, G.closed, w, G.n + 1, s, -99, 99); }
          if (v > top) { top = v; x = c; }
        }
        return { k: 'play', x };
      }
    }
    const opts = [...L.map(c => [c, false]), ...(shut ? L.map(c => [c, true]) : [])], tot = opts.map(() => 0);
    let i = 0;
    for (; i < (N[level] || N.hard) || (strong && i < root.SantaseBot.MOST && now() - t0 < BUDGET); i++) {
      const mix = shuffle(free.slice()).sort((a, b) => cant.includes(a) - cant.includes(b));
      const his = [...G.known[o], ...mix.slice(0, cards)], rest = mix.slice(cards); if (up !== undefined) rest.push(up);
      if (cant.length) { const u = rest.pop(); shuffle(rest); if (u !== undefined) rest.push(u); }
      opts.forEach(([c, cl], k) => {
        const hands = []; hands[s] = hand.slice(); hands[o] = his.slice();
        tot[k] += rollout({ hands, talon: rest.slice(), t: G.trump, closed: cl ? s : G.closed, pts: G.pts.slice(), tk: G.tk.slice(), turn: s, led, n: G.n }, s, c, strong ? root.SantaseBot.DEEP : 0);
      });
    }
    let best = tot.indexOf(Math.max(...tot));
    // Силният пита и мрежата: при близки ходове натежава картата, която тя предпочита. Затварянето си остава само по сметката.
    if (strong && L.length > 1 && G.talon.length && root.SantaseBot.TRUST && net()) {
      const p = net().prior(G, s, L), q = L.map((c, k) => tot[k] / i + root.SantaseBot.TRUST * Math.log(p[k] + .01));
      best = q.indexOf(Math.max(...q));
      for (let k = L.length; k < opts.length; k++) if (tot[k] > tot[best]) best = k;
    }
    return opts[best][1] ? { k: 'close' } : { k: 'play', x: opts[best][0] };
  }
  /** Колко греши ботът, докато брои наум своите точки: лесният до 20, средният до 10, силният не греши. */
  const BLUR = { easy: 20, mid: 10, hard: 0 };
  /** Грешката за едно раздаване. По-често се подценява и казва „Стигат ми“ късно, понякога се надценява и го казва рано. */
  const blur = level => { const e = Math.round(Math.random() * (BLUR[level] || 0)); return Math.random() < .3 ? e : -e; };
  /** Мисли ли s, че има 66, при грешка off. */
  const enough = (G, s, off) => G.pts[s] > 0 && G.pts[s] + off >= 66;
  root.SantaseBot = { MOST, DEEP, TRUST, BLUR, blur, enough, choose };
  if (typeof module !== 'undefined') module.exports = root.SantaseBot;
})(typeof window !== 'undefined' ? window : globalThis);
