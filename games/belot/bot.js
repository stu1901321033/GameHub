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
  /** Точен край: при известни карти намира най-доброто за двата отбора. Връща разликата в точки за отбор 0. */
  function solve(hands, trick, turn, t, left, a, b) {
    if (!left) return 0;
    const L = legal(hands[turn], trick, t, turn), mx = !team(turn); let best = mx ? -999 : 999;
    const ord = L.length > 2 ? L.slice().sort((x, y) => power(y, t) - power(x, t)) : L;
    for (const c of ord) {
      const h = hands.slice(); h[turn] = hands[turn].filter(x => x !== c);
      const tr = [...trick, { s: turn, c }]; let v;
      if (tr.length < 4) v = solve(h, tr, (turn + 1) & 3, t, left - 1, a, b);
      else {
        const w = tr[winner(tr, t)].s, g = (tr.reduce((q, x) => q + value(x.c, t), 0) + (left === 1 ? 10 : 0)) * (team(w) ? -1 : 1);
        v = g + solve(h, [], w, t, left - 1, a - g, b - g);
      }
      if (mx ? v > best : v < best) { best = v; if (mx) a = Math.max(a, v); else b = Math.min(b, v); if (a >= b) break; }
    }
    return best;
  }
  /** exact: последните толкова карти се доиграват точно, а не по бързото правило. */
  function rollout(st, first, exact = 0) {
    let { hands, trick, turn, raw, tk, t, left } = st, c = first;
    while (left > 0) {
      if (c === undefined && left <= exact && tk[0] && tk[1]) {
        let sum = 10; for (const h of hands) for (const x of h) sum += value(x, t); for (const x of trick) sum += value(x.c, t);
        const d = solve(hands, trick, turn, t, left, -999, 999); raw[0] += (sum + d) / 2; raw[1] += (sum - d) / 2;
        return { raw, tk };
      }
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

  /** Разумна ли е обявата с тези карти: никой не обявява боя, която няма, без коз без асо или всичко коз без вале. */
  function sane(hand, t) {
    const has = r => hand.filter(c => B.rank(c) === r).length;
    if (t === 4) return has(7) >= 2 || (has(7) === 1 && has(3) >= 2);
    if (t === 5) return has(4) >= 2 || (has(4) === 1 && has(2) + has(7) >= 2);
    const my = hand.filter(c => suit(c) === t).map(c => B.rank(c)), J = my.includes(4), nine = my.includes(2);
    return my.length >= 2 && (J || (nine && my.length >= 3) || my.length >= 4);
  }
  /** Каквото другите са обявили, издава картите им. Опитва няколко раздавания и взема първото, което отговаря на обявите. */
  function guess(G, s, unseen, need, no) {
    const said = [0, 1, 2, 3].filter(i => i !== s).map(i => [i, G.bids.filter(b => b.s === i && typeof b.b === 'number').map(b => b.b).pop()]).filter(x => x[1] !== undefined);
    let h = sample(unseen, need, no);
    for (let k = 0; said.length && k < 8; k++) {
      const all = i => h[i].concat(G.log.filter(x => x.s === i).map(x => x.c));
      if (said.every(([i, t]) => { const c = all(i); return t === 4 ? c.some(x => B.rank(x) === 7) : t === 5 ? c.some(x => B.rank(x) === 4) : c.filter(x => suit(x) === t).length >= 2 && c.some(x => suit(x) === t && (B.rank(x) === 4 || B.rank(x) === 2)); })) break;
      h = sample(unseen, need, no);
    }
    return h;
  }

  // Три нива: колко раздавания пробва наум за карта и за обява и дали чете обявите на другите.
  const LEVEL = { easy: { n: 2, most: 2, bids: 8 }, mid: { n: 16, most: 16, bids: 30 }, hard: { n: 60, most: 400, bids: 150, read: true, exact: 12 } }, BUDGET = 220, now = () => performance.now();
  function chooseCard(G, s, level) {
    const L = legal(G.hands[s], G.trick, G.con.t, s), Q = LEVEL[level] || LEVEL.hard;
    if (L.length === 1) return L[0];
    const seen = new Set([...G.hands[s], ...G.log.map(x => x.c)]), unseen = ALL.filter(c => !seen.has(c));
    const no = impossible(G, unseen), need = G.hands.map((h, i) => i === s ? 0 : h.length);
    // Анонсите са известни на всички след първата взятка; преди това ботът брои само своите.
    const dp = B.declPoints(G.decl.map((d, i) => i === s || G.log.length >= 4 ? d : []));
    const tot = L.map(() => 0), me = team(s);
    // Силният бот пробва колкото повече раздавания, толкова по-добре, но спира, преди да забави телефона.
    const t0 = now();
    for (let n = 0; n < Q.n || (n < Q.most && now() - t0 < BUDGET); n++) {
      const h = Q.read ? guess(G, s, unseen, need, no) : sample(unseen, need, no); h[s] = G.hands[s];
      L.forEach((c, i) => {
        const r = rollout({ hands: h.map(x => x.slice()), trick: G.trick.slice(), turn: s, raw: G.raw.slice(), tk: G.tk.slice(), t: G.con.t, left: 32 - G.log.length }, c, Q.exact);
        const f = B.score(G.con, r.raw, r.tk, dp, G.bel, G.hang);
        tot[i] += f.add[me] - f.add[1 - me] + (r.raw[me] - r.raw[1 - me]) / 100;
        if (B.isBelot(G.hands[s], G.trick, G.con.t, c)) tot[i] += 1;
      });
    }
    return L[tot.indexOf(Math.max(...tot))];
  }

  /** Белотите в коз при това раздаване. */
  function belots(h, t) {
    const out = [0, 0]; if (t === 4) return out;
    h.forEach((x, i) => { for (let y = 0; y < 4; y++) if (B.isTrump(y, t) && x.includes(y * 8 + 5) && x.includes(y * 8 + 6)) out[team(i)] += 20; });
    return out;
  }
  function chooseBid(G, s, level) {
    const opts = B.bidsFor(G, s), seen = new Set(G.hands[s]), unseen = ALL.filter(c => !seen.has(c)), me = team(s);
    const Q = LEVEL[level] || LEVEL.hard, n = Q.bids, lead = (G.dealer + 1) & 3;
    const deals = Array.from({ length: n }, () => {
      const nd = [0, 1, 2, 3].map(i => i === s ? 3 : 8), h = Q.read ? guess(G, s, unseen, nd, null) : sample(unseen, nd, null);
      h[s] = [...G.hands[s], ...h[s]];
      return { h, d: h.map(B.declarations) };
    });
    const test = con => {
      let ev = 0, won = 0;
      for (const { h, d } of deals) {
        const r = rollout({ hands: h.map(x => x.slice()), trick: [], turn: lead, raw: [0, 0], tk: [0, 0], t: con.t, left: 32 });
        const f = B.score(con, r.raw, r.tk, con.t === 4 ? [0, 0] : B.declPoints(d), Q.read ? belots(h, con.t) : [0, 0], 0);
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
    for (const t of opts) if (typeof t === 'number' && sane(G.hands[s], t)) {
      const r = test({ t, s, m: 1 });
      if (r.won >= min && r.ev > best) { best = r.ev; pick = t; }
    }
    return pick;
  }
  const SUIT = ['спатия', 'каро', 'купа', 'пика'], many = (n, a, b) => `${n} ${n === 1 ? a : b}`, pts = n => many(n, 'точка', 'точки');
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
    const t = G.con.t, L = legal(hand, G.trick, t, s), v = value(x, t), coz = t < 4 && suit(x) === t;
    if (L.length === 1) return 'Само тази карта е позволена.';
    const seen = new Set([...hand, ...G.log.map(y => y.c)]), out = ALL.filter(c => !seen.has(c)), boss = !out.some(c => suit(c) === suit(x) && power(c, t) > power(x, t)), cut = t < 4 && !coz && out.some(c => suit(c) === t);
    if (!G.trick.length) {
      if (coz) return boss ? 'Най-силният останал коз: вземаш ръката и прибираш козове от другите.' : 'Водиш коз, за да не могат после да цакат силните ти карти.';
      if (boss) return cut ? 'Най-силната останала в боята: взема, ако никой не я цака.' : 'Най-силната останала в боята: ръката е ваша.';
      return v >= 10 ? 'Рискуваш точки, но най-често това се изплаща.' : 'Водиш евтина карта и пазиш силните за по-късно.';
    }
    const now = G.trick[winner(G.trick, t)], sum = G.trick.reduce((a, y) => a + value(y.c, t), 0), takes = c => winner([...G.trick, { s, c }], t) === G.trick.length, last = G.trick.length === 3, mate = team(now.s) === team(s);
    if (takes(x)) {
      if (coz && suit(G.trick[0].c) !== t) return `Цакаш: в ръката има ${pts(sum)}.`;
      if (last) return `Последен си: вземаш ръката с ${pts(sum + v)}.`;
      return boss && !cut ? 'По-силна няма: ръката е ваша.' : boss ? 'Най-силната в боята: взема, ако никой не цака.' : 'Качваш, за да вземат по-трудно след теб.';
    }
    if (mate) return v >= 10 ? `Партньорът държи ръката: даваш му ${pts(v)}.` : 'Партньорът държи ръката, затова пазиш по-силните си карти.';
    return L.some(takes) ? 'Можеш да вземеш, но силната карта ще ти трябва повече после.' : v ? 'Не можеш да вземеш, затова даваш най-малко полезната карта.' : 'Не можеш да вземеш, затова не даваш точки.';
  }
  root.BelotBot = { why, LEVEL, sane, sure, chooseBid, chooseCard };
  if (typeof module !== 'undefined') module.exports = root.BelotBot;
})(typeof window !== 'undefined' ? window : globalThis);
