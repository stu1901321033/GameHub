/* Правила на сантасе. Без достъп до страницата, за да може да се тества и в Node.
   Карта = боя*8 + ранг като в js/cards.js, но само с деветка, вале, дама, поп, десетка и асо.
   Талонът е купчина: отгоре е talon[0], последна е откритата карта (козът). */
(function (root) {
  const RANKS = [2, 3, 4, 5, 6, 7], suit = c => c >> 3, rank = c => c & 7;
  const POWER = { 2: 0, 4: 1, 5: 2, 6: 3, 3: 4, 7: 5 }, VALUE = { 2: 0, 3: 10, 4: 2, 5: 3, 6: 4, 7: 11 };
  const power = c => POWER[rank(c)], value = c => VALUE[rank(c)];
  const DECK = [0, 1, 2, 3].flatMap(s => RANKS.map(r => s * 8 + r));

  /** Бие ли b картата a, която е водена. */
  const beats = (b, a, t) => suit(a) === suit(b) ? power(b) > power(a) : suit(b) === t;
  /** Отговаря ли се строго: талонът е затворен или свършил. */
  const strict = G => G.closed !== null || !G.talon.length;
  /** Позволени карти. При строга игра: по-силна от боята, после каква да е от боята, после коз, после всичко. */
  function legal(hand, led, t, hard) {
    if (led === undefined || !hard) return hand;
    const same = hand.filter(c => suit(c) === suit(led));
    if (same.length) { const up = same.filter(c => power(c) > power(led)); return up.length ? up : same; }
    const tr = hand.filter(c => suit(c) === t);
    return tr.length ? tr : hand;
  }
  /** Носи ли картата обява при водене: 20, 40 (в коз) или 0. Не се обявява в първата ръка. */
  const marriage = (hand, c, t, n) => n > 0 && (rank(c) === 5 || rank(c) === 6) && hand.includes(c ^ 3) ? suit(c) === t ? 40 : 20 : 0;

  function shuffle(a, rnd = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function create(target = 11) { return deal({ v: 0, no: 0, target, lead: Math.random() < .5 ? 0 : 1, sc: [0, 0], hist: [] }); }
  function deal(G) {
    const d = shuffle(DECK.slice());
    return Object.assign(G, {
      ph: 'play', no: G.no + 1, v: G.v + 1, turn: G.lead, hands: [d.slice(0, 6), d.slice(6, 12)], talon: d.slice(12), trump: suit(d[23]),
      closed: null, trick: [], last: null, n: 0, pts: [0, 0], tk: [0, 0], say: null, did: null, calls: [], known: [[], []], seen: [], log: [], res: null
    });
  }
  /** Сам ли води s в момента и може ли да сменя или затваря: след първата ръка и поне 4 карти в талона. */
  const canAct = (G, s) => G.ph === 'play' && G.turn === s && !G.trick.length && G.n > 0 && G.closed === null && G.talon.length > 2;
  const canSwap = (G, s) => canAct(G, s) && G.hands[s].includes(G.trump * 8 + 2);
  function swap(G, s) {
    if (!canSwap(G, s)) return false;
    const nine = G.trump * 8 + 2, up = G.talon.pop();
    G.talon.push(nine); G.hands[s] = G.hands[s].filter(c => c !== nine).concat(up);
    G.known[s].push(up); G.say = null; G.did = { s, k: 'swap' }; G.v++; return true;
  }
  function close(G, s) {
    if (!canAct(G, s)) return false;
    G.closed = s; G.say = null; G.did = { s, k: 'close' }; G.v++; return true;
  }
  function play(G, s, c) {
    if (G.ph !== 'play' || G.turn !== s || !G.hands[s].includes(c)) return false;
    const led = G.trick[0]?.c;
    if (!legal(G.hands[s], led, G.trump, strict(G)).includes(c)) return false;
    G.say = null; G.did = null;
    if (led === undefined) {
      const m = marriage(G.hands[s], c, G.trump, G.n);
      if (m) { G.pts[s] += m; G.say = { s, m, u: suit(c) }; (G.calls ||= []).push([s, m, suit(c)]); if (!G.known[s].includes(c ^ 3)) G.known[s].push(c ^ 3); }
    }
    if (led !== undefined && strict(G)) G.log.push([led, c, s]);
    G.hands[s] = G.hands[s].filter(x => x !== c); G.known[s] = G.known[s].filter(x => x !== c);
    G.trick.push({ s, c }); G.v++;
    if (G.trick.length === 2) { G.ph = 'trick'; G.turn = beats(c, led, G.trump) ? s : 1 - s; } else G.turn = 1 - s;
    return true;
  }
  /** Прибира ръката, тегли от талона и проверява за край. */
  function collect(G) {
    if (G.ph !== 'trick') return false;
    const w = G.turn;
    G.pts[w] += value(G.trick[0].c) + value(G.trick[1].c); G.tk[w]++; G.n++;
    G.seen.push(G.trick[0].c, G.trick[1].c); G.last = { w, cards: G.trick }; G.trick = []; G.say = null; G.v++; G.ph = 'play';
    if (G.closed === null && G.talon.length) {
      G.hands[w].push(G.talon.shift());
      const up = G.talon.length === 1, c = G.talon.shift(); G.hands[1 - w].push(c);
      if (!G.talon.length && up) G.known[1 - w].push(c);
    }
    if (!G.hands[0].length && G.closed === null) G.pts[w] += 10;
    // Никой не е казал „Стигат ми“ до последната карта: картите се броят.
    if (!G.hands[0].length) finish(G, count(G.pts, G.closed), 'count');
    return true;
  }
  /** „Стигат ми“: s твърди, че има 66. Може по всяко време, докато се играе. Проверява се с check. */
  function claim(G, s) {
    if (G.ph === 'trick') { collect(G); if (G.ph !== 'play') return true; }
    if (G.ph !== 'play') return false;
    G.ph = 'claim'; G.say = null; G.did = { s, k: 'claim' }; G.v++; return true;
  }
  function check(G) {
    if (G.ph !== 'claim') return false;
    const s = G.did.s; G.v++;
    if (G.pts[s] >= 66) finish(G, s, 'win'); else finish(G, 1 - s, 'wrong');
    G.res.by = s; return true;
  }
  /** Кой печели, когато картите свършат: затворилият трябва да има 66, иначе решават повечето точки. */
  const count = (pts, closed) => closed !== null ? (pts[closed] >= 66 && pts[closed] >= pts[1 - closed] ? closed : 1 - closed) : pts[0] === pts[1] ? null : pts[0] > pts[1] ? 0 : 1;
  /** Точки за раздаването. w: кой печели, или null при равенство. kind: win (вярно „Стигат ми“), wrong (грешно), count (преброени накрая).
      Грешно „Стигат ми“ и неуспешно затваряне носят на другия 2 точки, или 3, ако той още няма взета ръка. */
  function outcome(w, pts, tk, closed, kind = 'win') {
    if (kind === 'wrong') return { w, p: tk[w] ? 2 : 3, kind };
    if (closed !== null && w !== closed) return { w: 1 - closed, p: tk[1 - closed] ? 2 : 3, kind: 'broke' };
    if (w === null) return { w: null, p: 0, kind: 'draw' };
    const o = 1 - w;
    return { w, p: !tk[o] ? 3 : pts[o] < 33 ? 2 : 1, kind };
  }
  function finish(G, w, kind) {
    const r = outcome(w, G.pts, G.tk, G.closed, kind);
    G.res = { ...r, pts: G.pts.slice(), tk: G.tk.slice() };
    if (r.w !== null) { G.sc[r.w] += r.p; G.lead = r.w; }
    G.hist.push([r.w === 0 ? r.p : 0, r.w === 1 ? r.p : 0]);
    G.ph = Math.max(...G.sc) >= G.target ? 'over' : 'result';
  }
  const next = G => deal(G);

  root.Santase = { DECK, suit, rank, power, value, beats, strict, legal, marriage, shuffle, create, deal, canAct, canSwap, swap, close, play, collect, claim, check, count, outcome, next };
  if (typeof module !== 'undefined') module.exports = root.Santase;
})(typeof window !== 'undefined' ? window : globalThis);
