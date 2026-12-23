const test = require('node:test'), assert = require('node:assert');
const E = require('../games/santase/engine.js'), Bot = require('../games/santase/bot.js');
const S = { c: 0, d: 1, h: 2, s: 3 }, R = { 9: 2, T: 3, J: 4, Q: 5, K: 6, A: 7 }, C = x => S[x[1]] * 8 + R[x[0]], H = s => s ? s.split(' ').map(C) : [];
const same = (a, b) => assert.deepEqual([...a].sort((x, y) => x - y), H(b).sort((x, y) => x - y));
/** Позиция: ръцете, талон (последна е откритата), коз пика. */
const pos = (a, b, talon, o = {}) => ({ ...E.create(), hands: [H(a), H(b)], talon: H(talon), trump: 3, turn: 0, lead: 0, n: 2, tk: [1, 1], ...o });

require('../games/santase/bot.js').MOST = 0; // в тестовете само гарантираните раздавания
test('тестето е 24 карти и 120 точки', () => { assert.equal(E.DECK.length, 24); assert.equal(E.DECK.reduce((a, c) => a + E.value(c), 0), 120); });
test('раздаване: по 6 карти, 12 в талона, козът е откритата', () => {
  const G = E.create(); assert.deepEqual([G.hands[0].length, G.hands[1].length, G.talon.length], [6, 6, 12]);
  assert.equal(G.trump, E.suit(G.talon[11])); assert.equal(new Set([...G.hands.flat(), ...G.talon]).size, 24);
});
test('десетката бие попа, козът бие всичко', () => {
  assert.ok(E.beats(C('Th'), C('Kh'), 3)); assert.ok(!E.beats(C('Th'), C('Ah'), 3)); assert.ok(E.beats(C('9s'), C('Ah'), 3)); assert.ok(!E.beats(C('Ad'), C('9h'), 3));
});
test('строга игра: качва, отговаря, цака', () => {
  same(E.legal(H('9h Ah Js'), C('Kh'), 3, true), 'Ah'); same(E.legal(H('9h Jh Js'), C('Kh'), 3, true), '9h Jh');
  same(E.legal(H('9d Js As'), C('Kh'), 3, true), 'Js As'); same(E.legal(H('9d Jc'), C('Kh'), 3, true), '9d Jc');
  same(E.legal(H('9h Ah Js'), C('Kh'), 3, false), '9h Ah Js');
});
test('20 и 40 само при водене и не в първата ръка', () => {
  let G = pos('Kh Qh Ks Qs 9d Jd', 'Ah Th Jh 9h Ad Td', '9c Jc Qc Kc Tc As'); E.play(G, 0, C('Qh')); assert.equal(G.pts[0], 20); assert.deepEqual(G.known[0], [C('Kh')]);
  G = pos('Kh Qh Ks Qs 9d Jd', 'Ah Th Jh 9h Ad Td', '9c Jc Qc Kc Tc As'); E.play(G, 0, C('Ks')); assert.equal(G.pts[0], 40);
  G = pos('Kh Qh Ks Qs 9d Jd', 'Ah Th Jh 9h Ad Td', '9c Jc Qc Kc Tc As', { n: 0 }); E.play(G, 0, C('Qh')); assert.equal(G.pts[0], 0);
  G = pos('9d', 'Kh Qh', '9c Jc'); E.play(G, 0, C('9d')); E.play(G, 1, C('Qh')); assert.equal(G.pts[1], 0);
});
test('„Стигат ми“: играта не спира сама; вярно печели, грешно дава 2 или 3 на другия', () => {
  const at = (pts, o) => pos('Ks Qs 9d', 'Ah Th Jh', '9c Jc Qc Kc', { pts, ...o }), say = (G, s) => { assert.ok(E.claim(G, s)); assert.equal(G.ph, 'claim'); assert.ok(!E.play(G, G.turn, G.hands[G.turn][0])); assert.ok(E.check(G)); return [G.sc, G.res.kind]; };
  let G = at([30, 40]); E.play(G, 0, C('Qs')); assert.equal(G.ph, 'play'); assert.deepEqual(say(G, 0), [[1, 0], 'win']);
  assert.deepEqual(say(at([65, 20]), 0), [[0, 2], 'wrong']); assert.deepEqual(say(at([65, 0], { tk: [2, 0] }), 0), [[0, 3], 'wrong']);
  assert.deepEqual(say(at([20, 66]), 1), [[0, 2], 'win']);                                   // и когато не е на ход
  assert.deepEqual(say(at([20, 66], { closed: 0 }), 1), [[0, 2], 'broke']); assert.deepEqual(say(at([65, 40], { closed: 0 }), 0), [[0, 2], 'wrong']);
  G = pos('Ah 9d', 'Kh 9c', 'Jc As', { pts: [51, 20] }); E.play(G, 0, C('Ah')); E.play(G, 1, C('Kh')); assert.deepEqual(say(G, 0), [[2, 0], 'win']); // взетата ръка се брои
});
test('смяна на деветката и затваряне: само при водене, след първата ръка, с поне 4 карти', () => {
  const t = '9c Jc Qc As'; let G = pos('9s 9d', 'Ah Th', t); assert.ok(E.swap(G, 0)); same(G.hands[0], '9d As'); assert.equal(G.talon[3], C('9s')); assert.ok(E.close(G, 0)); assert.ok(!E.close(G, 0));
  for (const o of [{ n: 0 }, { turn: 1 }, { talon: H('9c As') }, { closed: 1 }, { trick: [{ s: 1, c: C('Ah') }] }]) { G = pos('9s 9d', 'Ah Th', t, o); assert.ok(!E.swap(G, 0)); assert.ok(!E.close(G, 0)); }
});
test('теглене: победителят тегли пръв, последният взема коза', () => {
  const G = pos('Ah 9d', 'Kh 9c', 'Jc As'); E.play(G, 0, C('Ah')); E.play(G, 1, C('Kh')); E.collect(G);
  same(G.hands[0], '9d Jc'); same(G.hands[1], '9c As'); assert.equal(G.pts[0], 15); assert.ok(E.strict(G));
});
test('последната ръка носи 10 само при незатворен талон', () => {
  let G = pos('Ah', 'Kh', '', { pts: [40, 55] }); E.play(G, 0, C('Ah')); E.play(G, 1, C('Kh')); E.collect(G); assert.deepEqual([...G.res.pts, G.res.w, G.res.kind], [65, 55, 0, 'count']);
  G = pos('Ah', 'Kh', '', { pts: [30, 55] }); E.play(G, 0, C('Ah')); E.play(G, 1, C('Kh')); E.collect(G); assert.deepEqual([G.res.kind, G.res.p], ['draw', 0]);
  G = pos('Ah', 'Kh', '', { pts: [45, 20] }); E.play(G, 0, C('Ah')); E.play(G, 1, C('Kh')); E.collect(G); assert.deepEqual([G.res.pts[0], G.res.p], [70, 2]);
  G = pos('Ah', 'Kh', '9c Jc Qc As', { closed: 0, pts: [45, 20] }); E.play(G, 0, C('Ah')); E.play(G, 1, C('Kh')); E.collect(G); assert.deepEqual([G.res.pts[0], G.res.w, G.res.p, G.res.kind], [60, 1, 2, 'broke']);
});
test('точки: 1, 2, 3 и 2 или 3 срещу затворилия', () => {
  const o = (...a) => { const r = E.outcome(...a); return [r.w, r.p]; };
  assert.deepEqual(o(0, [66, 33], [3, 2], null), [0, 1]); assert.deepEqual(o(0, [66, 32], [3, 2], null), [0, 2]); assert.deepEqual(o(0, [66, 0], [3, 0], 0), [0, 3]); assert.deepEqual(o(1, [40, 66], [3, 2], 0), [1, 2]); assert.deepEqual(o(1, [40, 20], [3, 0], 0), [1, 3]);
});
test('цели игри между ботове; силният бие лесния', () => {
  let win = 0, deals = 0, closed = 0, broke = 0, draw = 0, slow = 0; const games = +process.env.GAMES || 40;
  for (let g = 0; g < games; g++) {
    const G = E.create();
    for (let i = 0; G.ph !== 'over'; i++) {
      assert.ok(i < 5000);
      if (G.ph === 'play' && Math.max(...G.pts) >= 66) { E.claim(G, G.pts[0] >= 66 ? 0 : 1); E.check(G); }
      else if (G.ph === 'play') { const t = performance.now(), s = G.turn, a = Bot.choose(G, s, s ? 'easy' : 'hard'); slow = Math.max(slow, performance.now() - t); assert.ok(a.k === 'swap' ? E.swap(G, s) : a.k === 'close' ? E.close(G, s) : E.play(G, s, a.x)); }
      else if (G.ph === 'trick') E.collect(G);
      else E.next(G);
      if (G.res && (G.ph === 'result' || G.ph === 'over')) { deals++; if (G.closed !== null) closed++; if (G.res.kind === 'broke') broke++; if (G.res.kind === 'draw') draw++; }
    }
    if (G.sc[0] > G.sc[1]) win++;
  }
  console.log({ games, win, deals, closed, broke, draw, slowMs: Math.round(slow) }); assert.ok(win > games * .55);
});

test('три нива бот: средният бие лесния, силният бие средния и не бърка края', () => {
  const E = require('../games/santase/engine.js'), Bot = require('../games/santase/bot.js');
  Bot.MOST = 0; // без часовника: само гарантираните раздавания
  const duel = (x, y, n) => { let w = 0; for (let g = 0; g < n; g++) { const G = E.create(7), f = g & 1; for (let i = 0; G.ph !== 'over'; i++) { assert.ok(i < 9000); const s = G.turn;
    if (G.ph === 'trick') E.collect(G); else if (G.ph !== 'play') E.next(G); else if (G.pts[s] >= 66) { E.claim(G, s); E.check(G); }
    else { const a = Bot.choose(G, s, s === f ? x : y); assert.ok(a.k === 'swap' ? E.swap(G, s) : a.k === 'close' ? E.close(G, s) : E.play(G, s, a.x), JSON.stringify(a)); } } w += G.sc[f] > G.sc[1 - f]; } return w; };
  assert.ok(duel('mid', 'easy', 60) > 32); assert.ok(duel('hard', 'mid', 16) > 5);
});

test('ботът брои точките си според нивото: силният точно, средният до 10, лесният до 20', () => {
  const Bot = require('../games/santase/bot.js'), G = p => ({ pts: [p, 0] });
  for (const [lv, r] of [['easy', 20], ['mid', 10], ['hard', 0]]) {
    const e = Array.from({ length: 3000 }, () => Bot.blur(lv)); assert.equal(Math.max(...e), r); assert.equal(Math.min(...e), r ? -r : 0);
    if (r) { const early = e.filter(x => x > 0).length / 3000; assert.ok(early > .2 && early < .4); }
  }
  assert.ok(Bot.enough(G(66), 0, 0) && !Bot.enough(G(65), 0, 0) && Bot.enough(G(50), 0, 16) && !Bot.enough(G(75), 0, -10) && !Bot.enough(G(0), 0, 66));
});

test('20 и 40 се броят винаги: точките излизат същите при отделно броене', () => {
  const E = require('../games/santase/engine.js'), VAL = { 2: 0, 4: 2, 5: 3, 6: 4, 3: 10, 7: 11 }; let both = 0;
  for (let g = 0; g < 3000; g++) {
    const G = E.create(11), my = [0, 0], said = [[], []];
    while (G.ph === 'play' || G.ph === 'trick') {
      if (G.ph === 'trick') { my[G.turn] += VAL[G.trick[0].c % 8] + VAL[G.trick[1].c % 8]; const w = G.turn; E.collect(G); if (!G.hands[0].length && G.closed === null) my[w] += 10; continue; }
      const s = G.turn, led = G.trick[0]?.c, L = E.legal(G.hands[s], led, G.trump, E.strict(G)), pair = L.filter(c => [5, 6].includes(c % 8) && G.hands[s].includes(c - c % 8 + 11 - c % 8)), c = pair[0] ?? L[Math.random() * L.length | 0];
      if (pair.length && led === undefined && G.n) { const m = c >> 3 === G.trump ? 40 : 20; my[s] += m; said[s].push(m); }
      E.play(G, s, c);
    }
    assert.deepEqual(G.res.pts, my); for (const s of [0, 1]) { assert.deepEqual(G.calls.filter(x => x[0] === s).map(x => x[1]), said[s]); if (said[s].includes(20) && said[s].includes(40)) both++; }
  }
  assert.ok(both > 20, 'двете заедно: ' + both);
});
