/* Правила на българския белот. Без достъп до страницата, за да може да се тества и в Node.
   Карта = боя*8 + ранг. Бои: 0 спатия, 1 каро, 2 купа, 3 пика. Рангове: 7 8 9 10 В Д К А.
   Договор: 0-3 = коз съответната боя, 4 = без коз, 5 = всичко коз.
   Местата вървят обратно на часовника: следващият играч е (s+1)%4, партньорът е (s+2)%4. */
(function (root) {
  const suit = c => c >> 3, rank = c => c & 7, team = s => s & 1;
  const PLAIN = [0, 1, 2, 6, 3, 4, 5, 7], TRUMP = [0, 1, 6, 4, 7, 2, 3, 5];
  const PV = [0, 0, 0, 10, 2, 3, 4, 11], TV = [0, 0, 14, 10, 20, 3, 4, 11];
  const isTrump = (s, t) => t === 5 || t === s;
  const power = (c, t) => (isTrump(suit(c), t) ? TRUMP : PLAIN)[rank(c)];
  const value = (c, t) => (isTrump(suit(c), t) ? TV : PV)[rank(c)];

  /** Индекс на печелившата карта във взятката. */
  function winner(trick, t) {
    let w = 0;
    for (let i = 1; i < trick.length; i++) {
      const a = trick[w].c, b = trick[i].c;
      if (suit(a) === suit(b) ? power(b, t) > power(a, t) : t < 4 && suit(b) === t) w = i;
    }
    return w;
  }

  /** Позволените карти за играч s. */
  function legal(hand, trick, t, s) {
    if (!trick.length) return hand;
    const led = suit(trick[0].c), same = hand.filter(c => suit(c) === led);
    const best = trick[winner(trick, t)];
    if (same.length) {
      if (!isTrump(led, t)) return same;
      const up = same.filter(c => power(c, t) > power(best.c, t));
      return up.length ? up : same;
    }
    if (t > 3 || ((best.s - s + 4) & 3) === 2) return hand;
    const trumps = hand.filter(c => suit(c) === t);
    if (!trumps.length) return hand;
    if (suit(best.c) !== t) return trumps;
    const over = trumps.filter(c => power(c, t) > power(best.c, t));
    return over.length ? over : hand;
  }

  const CARRE = { 2: 150, 3: 100, 4: 200, 5: 100, 6: 100, 7: 100 };
  function runs(cards) {
    const out = [];
    for (let s = 0; s < 4; s++) {
      let len = 0;
      for (let r = 0; r <= 8; r++) {
        if (r < 8 && cards.includes(s * 8 + r)) { len++; continue; }
        if (len === 8) { out.push(seq(s, 7, 5), seq(s, 2, 3)); }
        else if (len >= 3) out.push(seq(s, r - 1, len));
        len = 0;
      }
    }
    return out;
  }
  const seq = (s, top, len) => ({ k: 's', s, top, len, v: len === 3 ? 20 : len === 4 ? 50 : 100 });
  /** Най-добрият набор анонси в ръката; една карта участва само в един анонс. */
  function declarations(hand) {
    const four = [2, 3, 4, 5, 6, 7].filter(r => [0, 1, 2, 3].every(s => hand.includes(s * 8 + r)));
    let best = [], bestV = 0;
    for (let m = 0; m < 1 << four.length; m++) {
      const use = four.filter((_, i) => m >> i & 1);
      const d = use.map(r => ({ k: 'c', r, v: CARRE[r] })).concat(runs(hand.filter(c => !use.includes(rank(c)))));
      const v = d.reduce((a, x) => a + x.v, 0);
      if (v > bestV) { best = d; bestV = v; }
    }
    return best;
  }
  /** Точки от анонси за двата отбора: поредните и каретата се сравняват отделно. */
  function declPoints(decl) {
    const out = [0, 0];
    for (const [k, key] of [['s', d => d.len * 10 + d.top], ['c', d => d.v * 10 + TRUMP[d.r]]]) {
      const top = [0, 0], sum = [0, 0];
      decl.forEach((ds, s) => ds.forEach(d => {
        if (d.k !== k) return;
        top[team(s)] = Math.max(top[team(s)], key(d)); sum[team(s)] += d.v;
      }));
      if (top[0] !== top[1]) { const w = top[0] > top[1] ? 0 : 1; out[w] += sum[w]; }
    }
    return out;
  }

  /** Анонсите, които са донесли точки, с картите им: [{ s, c }]. */
  function declShown(decl) {
    const out = [];
    for (const k of ['s', 'c']) {
      const p = declPoints(decl.map(ds => ds.filter(d => d.k === k)));
      if (p[0] || p[1]) decl.forEach((ds, s) => p[team(s)] && ds.forEach(d => {
        if (d.k === k) out.push({ s, c: k === 'c' ? [0, 1, 2, 3].map(x => x * 8 + d.r) : Array.from({ length: d.len }, (_, i) => d.s * 8 + d.top - d.len + 1 + i) });
      }));
    }
    return out;
  }

  const roundOne = (x, t) => Math.floor((x + 10 - (t === 4 ? 5 : t === 5 ? 4 : 6)) / 10);
  /** Резултат от раздаване. raw = точки от карти (с последните 10), tk = брой взятки. */
  function score(con, raw, tk, decl, bel, hang) {
    const t = con.t, me = team(con.s), op = 1 - me, valat = tk[0] === 8 ? 0 : tk[1] === 8 ? 1 : -1;
    const p = [0, 1].map(i => raw[i] * (t === 4 ? 2 : 1) + decl[i] + bel[i] + (valat === i ? 90 : 0));
    const add = [0, 0], all = roundOne(p[0] + p[1], t);
    let kind, left = 0;
    if (p[me] === p[op]) {
      kind = 'hang';
      if (con.m > 1) left = all * con.m;
      else { add[op] = Math.floor(p[op] / 10); left = all - add[op]; }
      left += hang;
    } else {
      const w = p[me] > p[op] ? me : op;
      kind = w === me ? 'made' : 'inside';
      if (w === op || con.m > 1) add[w] = all * con.m;
      else {
        const lim = t === 4 ? 5 : t === 5 ? 4 : 6, tie = p[0] % 10 === lim && p[1] % 10 === lim;
        add[w] = tie ? Math.floor(p[w] / 10) : roundOne(p[w], t);
        add[1 - w] = roundOne(p[1 - w], t);
      }
      add[w] += hang;
    }
    return { p, add, kind, left, valat };
  }

  // ---------- игра ----------
  function shuffle(a, rnd = Math.random) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function create(target = 151) {
    return deal({ v: 0, no: 0, target, dealer: Math.floor(Math.random() * 4), sc: [0, 0], hang: 0, hist: [] });
  }
  function deal(G) {
    const d = shuffle([...Array(32).keys()]);
    Object.assign(G, {
      ph: 'bid', no: G.no + 1, v: G.v + 1, turn: (G.dealer + 1) & 3, hands: [0, 1, 2, 3].map(i => d.slice(i * 5, i * 5 + 5)),
      rest: d.slice(20), bids: [], con: null, trick: [], last: null, raw: [0, 0], tk: [0, 0], decl: [[], [], [], []],
      ann: [[], [], [], []], bel: [0, 0], belWho: [], belSay: null, down: null, log: [], res: null
    });
    return G;
  }
  /** Позволени обявявания: 'p' пас, 0-5 договор, 'k' контра, 'r' реконтра. */
  function bidsFor(G, s) {
    if (G.ph !== 'bid' || G.turn !== s) return [];
    const out = ['p'], c = G.con;
    for (let t = c ? c.t + 1 : 0; t < 6; t++) out.push(t);
    if (c && c.m === 1 && team(c.s) !== team(s)) out.push('k');
    if (c && c.m === 2 && team(c.s) === team(s)) out.push('r');
    return out;
  }
  function bid(G, s, b) {
    if (!bidsFor(G, s).includes(b)) return false;
    G.bids.push({ s, b });
    if (typeof b === 'number') G.con = { t: b, s, m: 1 };
    if (b === 'k') G.con.m = 2;
    if (b === 'r') G.con.m = 4;
    G.turn = (s + 1) & 3; G.v++;
    const n = G.bids.length, tail = k => n >= k && G.bids.slice(-k).every(x => x.b === 'p');
    if (!G.con && tail(4)) G.ph = 'passed';
    else if (G.con && tail(3)) {
      for (let i = 0; i < 4; i++) G.hands[i].push(...G.rest.slice(i * 3, i * 3 + 3));
      G.rest = [];
      if (G.con.t !== 4) G.decl = G.hands.map(declarations);
      G.ph = 'play'; G.turn = (G.dealer + 1) & 3;
    }
    return true;
  }
  function isBelot(hand, trick, t, c) {
    const r = rank(c), s = suit(c);
    if (t === 4 || !isTrump(s, t) || (r !== 5 && r !== 6)) return false;
    if (t === 5 && trick.length && suit(trick[0].c) !== s) return false;
    return hand.includes(s * 8 + (11 - r));
  }
  /** o.ann: номерата на анонсите, които играчът казва с първата си карта (без него: всички); o.bel === false: премълчава белота. */
  function play(G, s, c, o = {}) {
    if (G.ph !== 'play' || G.turn !== s || !G.hands[s].includes(c)) return false;
    if (!legal(G.hands[s], G.trick, G.con.t, s).includes(c)) return false;
    G.belSay = null;
    if (o.bel !== false && isBelot(G.hands[s], G.trick, G.con.t, c)) { G.bel[team(s)] += 20; G.belSay = s; (G.belWho ||= []).push({ s, c }); }
    if (G.hands[s].length === 8 && Array.isArray(o.ann)) G.decl[s] = G.decl[s].filter((_, i) => o.ann.includes(i));
    if (G.hands[s].length === 8) G.ann[s] = G.decl[s].map(d => d.k === 'c' ? 'c' : d.len);
    G.hands[s] = G.hands[s].filter(x => x !== c);
    G.trick.push({ s, c }); G.log.push({ s, c }); G.v++;
    if (G.trick.length === 4) { G.ph = 'trick'; G.turn = G.trick[winner(G.trick, G.con.t)].s; }
    else G.turn = (s + 1) & 3;
    return true;
  }
  /** Прибира завършената взятка; след осмата смята резултата. */
  function collect(G) {
    if (G.ph !== 'trick') return false;
    const w = G.turn, t = team(w);
    G.raw[t] += G.trick.reduce((a, x) => a + value(x.c, G.con.t), 0);
    G.tk[t]++; G.last = { w, cards: G.trick }; G.trick = []; G.belSay = null; G.v++;
    if (G.log.length < 32) { G.ph = 'play'; return true; }
    return finish(G, t);
  }
  /** Край на раздаването: отборът t е взел последната ръка. */
  function finish(G, t) {
    G.raw[t] += 10;
    const dp = declPoints(G.decl), r = score(G.con, G.raw, G.tk, dp, G.bel, G.hang);
    G.res = { ...r, raw: G.raw.slice(), decl: dp, shown: declShown(G.decl), bel: G.bel.slice(), belWho: G.belWho || [], was: G.hang };
    G.hang = r.left; G.sc = G.sc.map((x, i) => x + r.add[i]);
    G.hist.push([r.add[0], r.add[1], G.con.t, G.con.s, G.con.m, r.kind === 'hang' ? r.left : 0]);
    const top = Math.max(...G.sc);
    G.ph = top >= G.target && G.sc[0] !== G.sc[1] && r.valat < 0 ? 'over' : 'result';
    return true;
  }
  /** Свалям картите: s е на ход, никой не може да му вземе ръка и всичко останало е негово. order: картите му в реда на игра.
      Дали наистина е така, проверява Bot.sure. Белотите, които още са в нечия ръка, се броят. */
  function down(G, s, order) {
    if (G.ph !== 'play' || G.turn !== s || G.trick.length || !order || order.length !== G.hands[s].length) return false;
    const bel = [], t = G.con.t;
    G.hands.forEach((h, i) => { for (let x = 0; x < 4; x++) if (t !== 4 && isTrump(x, t) && h.includes(x * 8 + 5) && h.includes(x * 8 + 6)) { bel.push(i); G.bel[team(i)] += 20; (G.belWho ||= []).push({ s: i, c: x * 8 + 5 }); } });
    if (!G.log.length) G.ann = G.decl.map(ds => ds.map(d => d.k === 'c' ? 'c' : d.len));
    G.down = { s, cards: order, bel }; G.belSay = null; G.ph = 'down'; G.v++;
    G.raw[team(s)] += G.hands.flat().reduce((a, c) => a + value(c, t), 0); G.tk[team(s)] += order.length;
    G.hands[s] = [];
    return true;
  }
  function settle(G) { if (G.ph !== 'down') return false; const s = G.down.s; G.down = null; G.hands = [[], [], [], []]; G.v++; return finish(G, team(s)); }
  function next(G) { G.dealer = (G.dealer + 1) & 3; return deal(G); }

  root.Belot = { suit, rank, team, power, value, isTrump, winner, legal, declarations, declPoints, declShown, score, shuffle, create, deal, bidsFor, bid, isBelot, play, collect, down, settle, next };
  if (typeof module !== 'undefined') module.exports = root.Belot;
})(typeof window !== 'undefined' ? window : globalThis);
