const test = require('node:test'), assert = require('node:assert');
const B = require('../games/belot/engine.js'), Bot = require('../games/belot/bot.js');
const S = { c: 0, d: 1, h: 2, s: 3 }, R = { 7: 0, 8: 1, 9: 2, T: 3, J: 4, Q: 5, K: 6, A: 7 };
const C = x => S[x[1]] * 8 + R[x[0]], H = s => s.split(' ').map(C);
const T = (s, from = 0) => H(s).map((c, i) => ({ s: (from + i) % 4, c }));
const same = (a, b) => assert.deepEqual([...a].sort((x, y) => x - y), H(b).sort((x, y) => x - y));

test('сборът на точките е 162 / 130 / 258', () => {
  const sum = t => [...Array(32).keys()].reduce((a, c) => a + B.value(c, t), 10);
  assert.deepEqual([sum(2), sum(4), sum(5)], [162, 130, 258]);
});
test('отговаряне, цакане и надцакване', () => {
  same(B.legal(H('7h 8h As'), T('Kh', 3), 3, 0), '7h 8h');           // отговаря на боя
  same(B.legal(H('7s Ac'), T('Kh', 3), 3, 0), '7s');                 // противник държи: цака
  same(B.legal(H('7s Js Ac'), T('Kh 9s', 2), 3, 0), 'Js');           // надцаква
  same(B.legal(H('7s Ac'), T('Kh 9s', 2), 3, 0), '7s Ac');           // не може да надцака: свободен
  same(B.legal(H('7s Ac'), T('Ah 7h', 2), 3, 0), '7s Ac');           // партньорът държи: свободен
  same(B.legal(H('8s As Js 7h'), T('9s 7s', 2), 3, 0), 'Js');        // иска се коз: качва и над партньора
  same(B.legal(H('8s As 7h'), T('9s 7s', 2), 3, 0), '8s As');        // не може да качи: пак отговаря
});
test('всичко коз: качва се в исканата боя, без цакане', () => {
  same(B.legal(H('7h Jh As'), T('9h', 3), 5, 0), 'Jh');
  same(B.legal(H('7c Jc As'), T('9h', 3), 5, 0), '7c Jc As');
});
test('анонси', () => {
  const v = s => B.declarations(H(s)).map(d => d.v).sort((a, b) => a - b);
  assert.deepEqual(v('7h 8h 9h As'), [20]);
  assert.deepEqual(v('7h 8h 9h Th Jh Qh Kh Ah'), [20, 100]);
  assert.deepEqual(v('7h 7d 7c 7s'), []);
  assert.deepEqual(v('Jh Jd Jc Js Qh Kh'), [200]);
  const d = B.declarations;
  assert.deepEqual(B.declPoints([d(H('7h 8h 9h')), d(H('8d 9d Td')), d(H('7c 8c 9c')), []]), [0, 20]);
  assert.deepEqual(B.declPoints([d(H('7h 8h 9h')), d(H('7d 8d 9d')), [], []]), [0, 0]);
  assert.deepEqual(B.declPoints([d(H('7h 8h 9h')), d(H('Ah Ad Ac As')), [], []]), [20, 100]);
});
test('показват се само печелившите анонси, с точните карти', () => {
  const d = s => B.declarations(H(s)), out = B.declShown([d('7h 8h 9h'), d('8d 9d Td Jd'), d('Ah Ad Ac As'), []]);
  assert.deepEqual(out.map(x => x.s), [1, 2]);
  same(out[0].c, '8d 9d Td Jd'); same(out[1].c, 'Ah Ad Ac As');
  assert.deepEqual(B.declShown([d('7h 8h 9h'), d('7d 8d 9d'), [], []]), []);
});
test('точкуване', () => {
  const sc = (t, m, raw, tk = [4, 4], decl = [0, 0], hang = 0) => B.score({ t, s: 0, m }, raw, tk, decl, [0, 0], hang);
  assert.deepEqual(sc(2, 1, [86, 76]).add, [8, 8]);
  assert.deepEqual(sc(2, 1, [97, 65]).add, [10, 6]);
  assert.deepEqual(sc(5, 1, [134, 124]).add, [13, 13]);
  assert.deepEqual(sc(2, 1, [70, 92]).add, [0, 16]);
  assert.deepEqual(sc(2, 2, [92, 70]).add, [32, 0]);
  assert.deepEqual(sc(4, 1, [70, 60]).add, [14, 12]);
  assert.deepEqual(sc(4, 1, [130, 0], [8, 0]).add, [35, 0]);          // капо при без коз не се удвоява
  let h = sc(5, 1, [129, 129], [4, 4], [25, 25]);                     // 154-154
  assert.deepEqual([h.add, h.left], [[0, 15], 16]);
  h = sc(2, 1, [81, 81], [4, 4], [25, 25]);                           // 106-106
  assert.deepEqual([h.add, h.left], [[0, 10], 11]);
  assert.deepEqual(sc(2, 1, [97, 65], [4, 4], [0, 0], 11).add, [21, 6]);
});
test('цели игри между ботове; силният ниво бие лесното', () => {
  let deals = 0, passed = 0, inside = 0, kontra = 0, wins = 0; const types = Array(6).fill(0), games = +process.env.GAMES || 12;
  let slow = 0;
  for (let g = 0; g < games; g++) {
    const G = B.create();
    for (let i = 0; G.ph !== 'over'; i++) {
      assert.ok(i < 20000);
      const lvl = G.turn & 1 ? 'easy' : 'hard', t0 = performance.now();
      if (G.ph === 'bid') assert.ok(B.bid(G, G.turn, Bot.chooseBid(G, G.turn, lvl)));
      else if (G.ph === 'play') assert.ok(B.play(G, G.turn, Bot.chooseCard(G, G.turn, lvl)));
      else if (G.ph === 'trick') {
        B.collect(G);
        if (G.res) { deals++; types[G.con.t]++; if (G.res.kind === 'inside') inside++; if (G.con.m > 1) kontra++;
          assert.equal(G.res.raw[0] + G.res.raw[1], G.con.t < 4 ? 162 : G.con.t === 4 ? 130 : 258); }
      } else { if (G.ph === 'passed') passed++; B.next(G); }
      slow = Math.max(slow, performance.now() - t0);
    }
    if (G.sc[0] > G.sc[1]) wins++;
  }
  console.log({ games, wins, deals, passed, inside, kontra, types, slowMs: Math.round(slow) });
  assert.ok(wins > games / 2);
});

test('свалям картите: само когато наистина никой не може да вземе ръка, и точките излизат', () => {
  const E = require('../games/belot/engine.js'), Bot = require('../games/belot/bot.js'); let n = 0;
  // Враждебна проверка с истинските карти: другите трима играят както искат, а ръцете пак са негови.
  const holds = (h, s, order, t, k = 0) => {
    if (k === order.length) return true;
    const go = (tr, hs) => { if (tr.length === 4) return tr[E.winner(tr, t)].s === s && holds(hs, s, order, t, k + 1); const q = (s + tr.length) & 3; return E.legal(hs[q], tr, t, q).every(c => go([...tr, { s: q, c }], hs.map((x, i) => i === q ? x.filter(y => y !== c) : x))); };
    return go([{ s, c: order[k] }], h.map((x, i) => i === s ? x.filter(y => y !== order[k]) : x));
  };
  for (let g = 0; g < 700; g++) {
    const G = E.create(151); G.con = null; const t = g % 6; E.bid(G, G.turn, t); while (G.ph === 'bid') E.bid(G, G.turn, 'p');
    while (G.ph === 'play' || G.ph === 'trick') {
      if (G.ph === 'trick') { E.collect(G); continue; }
      const s = G.turn, o = Bot.sure(G, s);
      if (o) { if (o.length < 5) assert.ok(holds(G.hands, s, o, t), JSON.stringify([G.hands, s, o, t])); const bel = G.bel[0] + G.bel[1]; assert.ok(E.down(G, s, o)); assert.equal(G.bel[0] + G.bel[1] - bel, G.down.bel.length * 20); assert.ok(E.settle(G)); n++;
        assert.equal(G.res.raw[0] + G.res.raw[1], t === 5 ? 258 : t === 4 ? 130 : 162); assert.equal(G.tk[0] + G.tk[1], 8); break; }
      const L = E.legal(G.hands[s], G.trick, t, s); E.play(G, s, L[(g * 7 + G.log.length * 5) % L.length]);
    }
  }
  assert.ok(n > 60, 'случаи: ' + n);
});

test('анонсите и белотът са по желание и се броят поотделно', () => {
  const E = require('../games/belot/engine.js'), H = [[13, 14, 15, 0, 1, 8, 16, 24], [2, 3, 4, 9, 10, 17, 18, 25], [5, 6, 11, 12, 19, 20, 26, 27], [7, 21, 22, 23, 28, 29, 30, 31]];
  const mk = () => { const G = E.create(151); Object.assign(G, { ph: 'play', con: { t: 1, s: 0, m: 1 }, turn: 0, hands: H.map(h => h.slice()), rest: [], decl: H.map(E.declarations) }); return G; };
  assert.deepEqual(mk().decl[0].map(d => [d.len, d.v]), [[3, 20]]);
  let G = mk(); E.play(G, 0, 13); assert.deepEqual([G.ann[0], G.bel, G.decl[0].length], [[3], [20, 0], 1]); assert.deepEqual(G.belWho, [{ s: 0, c: 13 }]);
  G = mk(); E.play(G, 0, 13, { ann: [], bel: false }); assert.deepEqual([G.ann[0], G.bel, G.decl[0].length, G.belSay], [[], [0, 0], 0, null]);
  const v = h => E.declarations(h).map(d => d.v).sort((a, b) => a - b);
  assert.deepEqual([v([0, 1, 2]), v([0, 1, 2, 3]), v([0, 1, 2, 3, 4]), v([0, 1, 2, 3, 4, 5]), v([7, 15, 23, 31]), v([2, 10, 18, 26]), v([4, 12, 20, 28]), v([0, 8, 16, 24]), v([0, 1, 2, 3, 4, 5, 6, 7])], [[20], [50], [100], [100], [100], [150], [200], [], [20, 100]]);
});

test('бот не обявява боя, която няма, без коз без асо и всичко коз без вале', () => {
  const E = require('../games/belot/engine.js'), Bot = require('../games/belot/bot.js'); let n = 0;
  for (let i = 0; i < 160; i++) {
    const G = E.create(151), lv = ['easy', 'mid', 'hard'][i % 3]; if (i % 2) E.bid(G, G.turn, 'p');
    while (G.ph === 'bid') { const s = G.turn, h = G.hands[s], b = Bot.chooseBid(G, s, lv); assert.ok(E.bidsFor(G, s).includes(b));
      if (typeof b === 'number') { n++; assert.ok(b === 4 ? h.some(c => E.rank(c) === 7) : b === 5 ? h.some(c => E.rank(c) === 4) : h.filter(c => E.suit(c) === b).length >= 2, lv + ' ' + b + ' ' + h); }
      E.bid(G, s, b); }
  }
  assert.ok(n > 60, 'обяви: ' + n);
});

test('подсказката обяснява всеки ход и всяка обява', () => {
  const E = require('../games/belot/engine.js'), Bot = require('../games/belot/bot.js');
  for (let i = 0; i < 25; i++) { const G = E.create(51); while (['bid', 'play', 'trick'].includes(G.ph)) { if (G.ph === 'trick') { E.collect(G); continue; }
    const s = G.turn, all = G.ph === 'bid' ? E.bidsFor(G, s) : E.legal(G.hands[s], G.trick, G.con.t, s); for (const x of all) { const t = Bot.why(G, s, x); assert.ok(t.length > 10 && t.length < 95 && !/undefined|NaN/.test(t), t); }
    const x = all[Math.floor(Math.random() * all.length)]; G.ph === 'bid' ? E.bid(G, s, x) : E.play(G, s, x); } }
});

test('партньорът на обявилия води най-високия си коз, а с деветка и по-малка: по-малката', () => {
  const E = require('../games/belot/engine.js'), Bot = require('../games/belot/bot.js');
  for (const [tr, want] of [[[6, 1], 6], [[3, 0], 3], [[7, 0], 7], [[4, 1], 4], [[2, 1], 1], [[2, 5, 0], 5], [[4, 2], 4]]) for (const lv of ['easy', 'mid', 'mid', 'mid', 'hard']) for (let i = 0; i < 3; i++) {
    const h = tr.map(r => 16 + r), o = E.shuffle([...Array(32).keys()].filter(x => x >> 3 !== 2)); while (h.length < 8) h.push(o.pop());
    const r = E.shuffle([...Array(32).keys()].filter(x => !h.includes(x))), G = E.create(151);
    Object.assign(G, { hands: [h, r.slice(0, 8), r.slice(8, 16), r.slice(16)], dealer: 3, turn: 0, ph: 'play', con: { t: 2, s: 2, m: 1 }, bids: [{ s: 0, b: 'p' }, { s: 1, b: 'p' }, { s: 2, b: 2 }, { s: 3, b: 'p' }], deck: [] }); G.decl = G.hands.map(E.declarations);
    const x = Bot.chooseCard(G, 0, lv); assert.ok(x >> 3 !== 2 || x === 16 + want, lv + ' ' + tr + ' води ' + x);
  }
});

test('знаци при чистене: партньорът хвърли най-силната, значи иска боята', () => {
  const E = require('../games/belot/engine.js'), Bot = require('../games/belot/bot.js'); let good = 0, n = 0;
  while (n < 40) {
    // Без коз: 0 води асо пика, партньорът му няма пика и хвърля асо купа.
    const G = E.create(151), me = [31, 27, 30, 17, 13, 8, 1, 5], th = 23, r = E.shuffle([...Array(32).keys()].filter(c => !me.includes(c) && c !== th)), h2 = [th, ...r.filter(c => c >> 3 !== 3).slice(0, 7)], q = r.filter(c => !h2.includes(c));
    Object.assign(G, { hands: [me, q.slice(0, 8), h2, q.slice(8)], ph: 'play', con: { t: 4, s: 0, m: 1 }, dealer: 3, turn: 0, bids: [{ s: 0, b: 4 }, { s: 1, b: 'p' }, { s: 2, b: 'p' }, { s: 3, b: 'p' }], deck: [], decl: [[], [], [], []] });
    E.play(G, 0, 31); E.play(G, 1, E.legal(G.hands[1], G.trick, 4, 1)[0]); E.play(G, 2, th); E.play(G, 3, E.legal(G.hands[3], G.trick, 4, 3)[0]); E.collect(G);
    const x = Bot.chooseCard(G, 0, 'mid'); assert.ok(Bot.why(G, 0, 17).includes('иска да му я играеш')); n++; if (x === 17 || x === 27) good++;
  }
  assert.ok(good > 21, 'поисканата боя или своя сигурна: ' + good + ' от 40');
});

test('мрежата за обяви: чете се цяла, казва позволени и смислени обяви', () => {
  const N = require('../games/belot/net.js'), E = require('../games/belot/engine.js'), Bot = require('../games/belot/bot.js'), u = new Uint8Array(require('fs').readFileSync(require('path').join(__dirname, '../games/belot/bids.bin')));
  assert.equal(N.load(u.slice(0, 1000)), false); assert.ok(N.load(u));
  const say = (hand, con) => { const G = E.create(151); if (con) for (const b of con) E.bid(G, G.turn, b); const s = G.turn; G.hands[s] = hand; return N.choose(G, s, E.bidsFor(G, s)); };
  assert.equal(say([4, 2, 7, 3, 8]), 0, 'вале, девятка, асо и десет спатия'); assert.equal(say([0, 1, 8, 17, 25]), 'p', 'само седмици и осмици'); assert.equal(say([7, 15, 23, 31, 3]), 4, 'четири аса'); assert.equal(say([4, 12, 20, 28, 2]), 5, 'четири валета');
  for (let g = 0; g < 60; g++) { const G = E.create(151); while (G.ph === 'bid') { const b = Bot.chooseBid(G, G.turn, 'hard'); assert.ok(E.bidsFor(G, G.turn).includes(b)); E.bid(G, G.turn, b); } }
});

test('Майстори: знак се дава само между почти равни карти', () => {
  const T = require('../games/belot/top.js'), E = require('../games/belot/engine.js'), Bot = require('../games/belot/bot.js'); globalThis.BelotBot = Bot;
  const real = Bot.hints, G = E.create(151); Bot.hints = (g, s, c) => c.map(x => x === 7 ? 5 : 0);
  try {
    assert.equal(T.pick(G, 0, [0, 7], [0, 0, 3000, 7, 2700]), 7, 'почти равни: знакът решава'); assert.equal(T.pick(G, 0, [0, 7], [0, 0, 3000, 7, 2300]), 0, 'скъп знак не се дава');
    assert.equal(T.pick(G, 0, [7], [0, 0, 3000]), null, 'непозволена карта'); assert.equal(T.pick(G, 0, [0, 7], null), null);
  } finally { Bot.hints = real; }
});
