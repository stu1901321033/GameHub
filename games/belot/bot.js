/* Ботове. Ботът вижда само своята ръка и изиграните карти: раздава невидимите карти наслуки
   много пъти, доиграва раздаването наум и избира хода с най-добър среден резултат. */
(function (root) {
  const B = root.Belot || require('./engine.js');
  const { suit, team, power, value, winner, legal, shuffle } = B;
  const ALL = [...Array(32).keys()];

  /** Бърз и прост избор на карта, използван при доиграването наум. */
  function quick(hand, trick, t, s) {
    const L = legal(hand, trick, t, s);
    if (L.length === 1) return L[0];
    const cheap = () => L.reduce((a, c) => value(c, t) * 10 + power(c, t) < value(a, t) * 10 + power(a, t) ? c : a);
    if (!trick.length) {
      const top = L.filter(c => power(c, t) === 7);
      return top.length ? top[Math.floor(Math.random() * top.length)] : Math.random() < .3 ? L[Math.floor(Math.random() * L.length)] : cheap();
    }
    const best = trick[winner(trick, t)], last = trick.length === 3, mine = team(best.s) === team(s);
    if (mine && (last || power(best.c, t) === 7)) return L.reduce((a, c) => value(c, t) > value(a, t) ? c : a);
    const win = L.filter(c => winner([...trick, { s, c }], t) === trick.length);
    if (win.length && !mine) {
      if (last) return win.reduce((a, c) => value(c, t) > value(a, t) ? c : a);
      const top = win.reduce((a, c) => power(c, t) > power(a, t) ? c : a);
      if (power(top, t) >= 6 || Math.random() < .3) return top;
    }
    return cheap();
  }
  function rollout(st, first) {
    let { hands, trick, turn, raw, tk, t, left } = st, c = first;
    while (left > 0) {
      if (c === undefined) c = quick(hands[turn], trick, t, turn);
      hands[turn].splice(hands[turn].indexOf(c), 1);
      trick.push({ s: turn, c }); c = undefined; left--;
      if (trick.length < 4) { turn = (turn + 1) & 3; continue; }
      turn = trick[winner(trick, t)].s;
      const k = team(turn);
      for (const x of trick) raw[k] += value(x.c, t);
      tk[k]++; if (!left) raw[k] += 10;
      trick = [];
    }
    return { raw, tk };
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
  function sample(unseen, need, no) {
    for (let tries = 0; tries < 25; tries++) {
      const h = [[], [], [], []], free = need.slice();
      const cards = shuffle(unseen.slice());
      if (no) { const n = c => no.reduce((a, x, i) => a + (need[i] && x.has(c) ? 1 : 0), 0); cards.sort((a, b) => n(b) - n(a)); }
      let ok = true;
      for (const c of cards) {
        let sum = 0;
        for (let i = 0; i < 4; i++) if (free[i] && !(no && no[i].has(c))) sum += free[i];
        if (!sum) { ok = false; break; }
        let r = Math.random() * sum, i = 0;
        for (; i < 4; i++) if (free[i] && !(no && no[i].has(c))) { r -= free[i]; if (r < 0) break; }
        if (i > 3) { ok = false; break; }
        h[i].push(c); free[i]--;
      }
      if (ok) return h;
    }
    return no ? sample(unseen, need, null) : null;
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

  const N = { easy: 3, hard: 44 }, MOST = 160, BUDGET = 110, now = () => performance.now();
  function chooseCard(G, s, level) {
    const L = legal(G.hands[s], G.trick, G.con.t, s);
    if (L.length === 1) return L[0];
    const seen = new Set([...G.hands[s], ...G.log.map(x => x.c)]), unseen = ALL.filter(c => !seen.has(c));
    const no = impossible(G, unseen), need = G.hands.map((h, i) => i === s ? 0 : h.length);
    // Анонсите са известни на всички след първата взятка; преди това ботът брои само своите.
    const dp = B.declPoints(G.decl.map((d, i) => i === s || G.log.length >= 4 ? d : []));
    const tot = L.map(() => 0), me = team(s);
    // Силният бот пробва колкото повече раздавания, толкова по-добре, но спира, преди да забави телефона.
    const t0 = now();
    for (let n = 0; level === 'easy' ? n < N.easy : n < N.hard || (n < MOST && now() - t0 < BUDGET); n++) {
      const h = sample(unseen, need, no); h[s] = G.hands[s];
      L.forEach((c, i) => {
        const r = rollout({ hands: h.map(x => x.slice()), trick: G.trick.slice(), turn: s, raw: G.raw.slice(), tk: G.tk.slice(), t: G.con.t, left: 32 - G.log.length }, c);
        const f = B.score(G.con, r.raw, r.tk, dp, G.bel, G.hang);
        tot[i] += f.add[me] - f.add[1 - me] + (r.raw[me] - r.raw[1 - me]) / 100;
        if (B.isBelot(G.hands[s], G.trick, G.con.t, c)) tot[i] += 1;
      });
    }
    return L[tot.indexOf(Math.max(...tot))];
  }

  function chooseBid(G, s, level) {
    const opts = B.bidsFor(G, s), seen = new Set(G.hands[s]), unseen = ALL.filter(c => !seen.has(c)), me = team(s);
    const n = level === 'easy' ? 10 : N.hard, lead = (G.dealer + 1) & 3;
    const deals = Array.from({ length: n }, () => {
      const h = sample(unseen, [0, 1, 2, 3].map(i => i === s ? 3 : 8), null);
      h[s] = [...G.hands[s], ...h[s]];
      return { h, d: h.map(B.declarations) };
    });
    const test = con => {
      let ev = 0, won = 0;
      for (const { h, d } of deals) {
        const r = rollout({ hands: h.map(x => x.slice()), trick: [], turn: lead, raw: [0, 0], tk: [0, 0], t: con.t, left: 32 });
        const f = B.score(con, r.raw, r.tk, con.t === 4 ? [0, 0] : B.declPoints(d), [0, 0], 0);
        ev += f.add[me] - f.add[1 - me]; if (f.p[me] > f.p[1 - me]) won++;
      }
      return { ev: ev / n, won: won / n };
    };
    let pick = 'p', best = -1.5, min = .45;
    if (G.con) {
      const now = test(G.con), ours = team(G.con.s) === me;
      // Обявилият обикновено е по-силен от случайна ръка, затова оценката се измества в негова полза.
      best = ours ? Math.max(now.ev, 0) + 9 : now.ev - 6 + 4;
      min = ours ? .7 : .56;
      if (G.con.m > 1) min = .66;
      if (opts.includes('k') && now.won > .86 && now.ev > 12) { pick = 'k'; best = now.ev * 1.6; }
      if (opts.includes('r') && now.won > .9) return 'r';
    }
    for (const t of opts) if (typeof t === 'number') {
      const r = test({ t, s, m: 1 });
      if (r.won >= min && r.ev > best) { best = r.ev; pick = t; }
    }
    return pick;
  }
  root.BelotBot = { sure, chooseBid, chooseCard };
  if (typeof module !== 'undefined') module.exports = root.BelotBot;
})(typeof window !== 'undefined' ? window : globalThis);
