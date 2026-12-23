const test = require('node:test'), assert = require('node:assert');
const T = require('../games/tabla/engine.js'), Bot = require('../games/tabla/bot.js'), Fx = require('../games/tabla/fx.js');
/** Дъска от { позиция: брой } за двамата, всеки от своята гледна точка. */
const mk = (t, a, b, z0 = [], z1 = []) => { const x = T.board(t); [a, b].forEach((o, s) => { x.p[s].fill(0); for (const k in o) x.p[s][k] = o[k]; }); z0.forEach(i => x.z[0][i] = 1); z1.forEach(i => x.z[1][i] = 1); return x; };
const game = (b, left, extra) => Object.assign(T.create(b.t, 5), { b, ph: 'move', turn: 0, left, dice: left.slice(0, 2), rolls: [5, 5], steps: [], undo: [], stuck: false }, extra);
const mv = (b, l) => T.moves(b, 0, l).map(m => m.join('/')).sort();

test('начално подреждане', () => {
  const b = T.board('tabla'); assert.equal(T.pips(b, 0), 167);
  for (const t of T.TYPES) for (const s of [0, 1]) assert.equal(T.board(t).p[s].reduce((x, y) => x + y), 15);
  assert.equal(T.opp('tabla', 24), 1); assert.equal(T.opp('gul', 24), 12); assert.equal(T.opp('gul', 1), 13);
  for (const t of T.TYPES) for (let i = 1; i < 25; i++) assert.equal(T.opp(t, T.opp(t, i)), i);
});
test('обикновена: капия, удряне и вкарване', () => {
  assert.ok(!mv(T.board('tabla'), [5, 5, 5, 5]).includes('24/5'));             // 19 е капия на противника
  const b = mk('tabla', { 10: 1, 1: 14 }, { 19: 1, 1: 14 });                   // негов сам пул на моята 6
  const G = game(b, [4, 1]); assert.ok(T.step(G, 0, 10, 4)); assert.equal(G.b.p[1][25], 1); assert.equal(G.steps[0][2], 'hit');
  const c = mk('tabla', { 25: 1, 6: 14 }, { 6: 2, 5: 13 });
  assert.deepEqual(mv(c, [6, 5]), []);                                          // двете врати са затворени
  const D = game(c, [6, 5], { stuck: true }); assert.ok(T.done(D, 0)); assert.deepEqual([D.ph, D.turn, D.stuck], ['roll', 1, false]); // губи хода
  assert.deepEqual(mv(c, [6, 4]), ['25/4']);                                    // първо се вкарва
});
test('играят се и двата зара, а ако става само един, по-големият', () => {
  // 12/6 затваря пътя, но 12/5 после 7/… също: само един зар става.
  assert.deepEqual(mv(mk('tabla', { 12: 1, 1: 0, 0: 14 }, { 24: 2, 23: 2, 22: 2, 21: 2 }), [6, 5]).length > 0, true);
  const b = mk('tabla', { 20: 1, 0: 14 }, { 16: 2, 1: 13 });                    // 20-6-5=9 е капия
  assert.deepEqual(mv(b, [6, 5]), ['20/6']);
  const c = mk('tabla', { 20: 1, 3: 1, 0: 13 }, { 8: 2, 1: 13 });               // 20-3=17 е капия, 20-2=18 става, после 3 от 18
  assert.deepEqual(mv(c, [3, 2]), ['20/2']);
});
test('вадене', () => {
  const none = { 1: 0, 0: 15 };
  assert.deepEqual(mv(mk('tabla', { 7: 1, 6: 14 }, none), [6, 6, 6, 6]), ['7/6']);
  assert.deepEqual(mv(mk('tabla', { 4: 2, 2: 2, 0: 11 }, none), [6, 6, 6, 6]), ['4/6']); // от най-високата
  assert.deepEqual(mv(mk('tabla', { 5: 1, 2: 2, 0: 12 }, none), [4, 4, 4, 4]), ['5/4']);
  assert.ok(!mv(mk('tabla', { 5: 1, 2: 1, 0: 13 }, none), [3, 3, 3, 3]).includes('2/3'));
});
test('гюлбара: сам пул е капия и няма удряне', () => {
  const b = mk('gul', { 24: 15 }, { 6: 1, 12: 14 });                            // негов пул на моята 18
  assert.deepEqual(mv(b, [6, 5]), ['24/5']);
  assert.deepEqual(T.expand('gul', 3, 3, 3), [3, 3, 3, 3]);
  assert.deepEqual(T.expand('gul', 3, 3, 4), [3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6]);
  assert.deepEqual(T.expand('tapa', 3, 3, 9), [3, 3, 3, 3]);
});
test('гюлбара: неизиграното от чифт го доиграва противникът и пак хвърля', () => {
  const b = mk('gul', { 24: 15 }, { 6: 2, 12: 13 }), left = T.expand('gul', 6, 6, 4), G = game(b, left.slice(), { stuck: true, dice: [6, 6] });
  assert.ok(T.done(G, 0)); assert.ok(G.xfer); assert.equal(G.turn, 1); assert.deepEqual(G.left, left); assert.ok(G.stuck === false);
  while (!G.stuck) { const [f, d] = T.moves(G.b, 1, G.left)[0]; assert.ok(T.step(G, 1, f, d)); }
  assert.ok(T.done(G, 1)); assert.equal(G.turn, 1); assert.equal(G.ph, 'roll'); assert.ok(!G.xfer);
  const E = game(T.copy(b), left.slice(), { stuck: true, dice: [6, 6], rolls: [3, 3] }); T.done(E, 0); assert.ok(!E.xfer); assert.equal(E.ph, 'roll');
});
test('тапа: затапване, освобождаване, капия', () => {
  const b = mk('tapa', { 24: 5, 10: 1, 9: 9 }, { 19: 1, 24: 14 }), G = game(b, [4, 1]);
  assert.ok(T.step(G, 0, 10, 4)); assert.equal(G.b.z[1][19], 1); assert.equal(G.b.p[1][19], 1);
  assert.ok(!T.singles(G.b, 1, 2).includes(19));                                // затапеният не мърда
  assert.ok(!T.singles(G.b, 1, 5).includes(24));                                // и мястото е капия
  T.apply(G.b, 0, 6, 1); assert.equal(G.b.z[1][19], 0);                         // тапата си тръгва
  assert.ok(T.undo(G, 0)); assert.equal(G.b.z[1][19], 0); assert.equal(G.b.p[0][10], 1);
});
test('тапа: начален пул', () => {
  const v = (a, b, z0, z1) => T.verdict(mk('tapa', a, b, z0, z1), 0);
  assert.deepEqual(v({ 1: 1, 5: 14 }, { 24: 1, 10: 14 }, [], [24]), { w: 0, pts: 2, kind: 'mother' });
  assert.equal(v({ 24: 1, 1: 1, 5: 13 }, { 24: 1, 10: 14 }, [], [24]), null);   // моят начален още е там
  assert.equal(v({ 24: 1, 1: 1, 5: 13 }, { 24: 1, 1: 1, 10: 13 }, [24], [24]).kind, 'draw');
});
test('точки: победа, марс, равенство и край на среща', () => {
  const v = o => T.verdict(mk('tabla', { 0: 15 }, o), 0);
  assert.deepEqual([v({ 1: 15 }).pts, v({ 1: 14, 0: 1 }).pts], [2, 1]);
  const G = game(mk('tapa', { 24: 1, 5: 13, 2: 1 }, { 24: 1, 1: 1, 10: 13 }, [24]), [1, 2], { sc: [4, 4] });
  assert.ok(T.step(G, 0, 2, 1)); assert.deepEqual(G.sc, [5, 5]); assert.equal(G.ph, 'result'); assert.equal(G.first, -1); // 5:5 продължава
  T.next(G); assert.equal(G.ph, 'open'); assert.notEqual(G.dice[0], G.dice[1]);
});
test('чужд ход, грешен зар и ранен край се отказват', () => {
  const G = game(T.board('tabla'), [6, 5]), v = G.v;
  for (const f of [() => T.step(G, 1, 24, 6), () => T.step(G, 0, 24, 5), () => T.step(G, 0, 24, 2), () => T.step(G, 0, 'x', 6), () => T.done(G, 0), () => T.roll(G, 0), () => T.undo(G, 0)]) assert.ok(!f());
  assert.equal(G.v, v);
  assert.deepEqual(Object.keys(T.targets(G, 24)).sort(), ['13', '18']);
});
test('звуци и ефекти: какво се е случило между две състояния', () => {
  const snap = G => JSON.parse(JSON.stringify(G)), ks = (P, G, me = 0) => Fx.events(P, G, me).map(e => e.k);
  const b = mk('tabla', { 10: 1, 1: 14 }, { 19: 1, 1: 14 }), G = game(b, [4, 1], { by: 0 }), P = snap(G);
  assert.deepEqual(ks(P, P), []); assert.deepEqual(ks(null, P), []);             // повторено състояние мълчи
  T.step(G, 0, 10, 4); const Q = snap(G); assert.deepEqual(ks(P, Q), ['hit']); assert.deepEqual(ks(Q, P), ['undo']);
  T.step(G, 0, 6, 1); assert.deepEqual(ks(P, snap(G)), ['hit', 'move']); assert.ok(G.stuck);
  const E = snap(G); T.done(G, 0); assert.deepEqual(ks(E, G, 1), ['turn']); assert.deepEqual(ks(E, G, 0), []); assert.deepEqual(ks(E, G, -1), []);
  const R = snap(G); T.roll(G, 1, [3, 3]); const r = Fx.events(R, G, 1); assert.equal(r[0].k, 'roll'); assert.equal(r[0].twin, 3);
  const W = game(mk('tabla', { 1: 1, 0: 14 }, { 1: 15 }), [1, 2], { by: 0 }), V = snap(W); T.step(W, 0, 1, 2);
  assert.deepEqual(ks(V, W, 0), ['off', 'win']); assert.deepEqual(ks(V, W, 1), ['off', 'lose']); assert.ok(Fx.events(V, W, 0)[1].mars);
  const N = snap(W); T.next(W); assert.ok(!ks(N, W, 0).includes('roll'));
  const X = game(mk('tabla', { 25: 1, 6: 14 }, { 6: 2, 5: 13 }), [6, 5], { ph: 'roll', by: 1, rn: 7 }), Y = snap(X); T.roll(X, 0, [6, 5]); assert.deepEqual(ks(Y, X), ['roll', 'stuck']);
});
test('цели срещи между ботове; силният бие лесния', () => {
  const N = +process.env.GAMES || 6, ROLLS = [1, 2, 3, 4, 5, 6].flatMap(i => [1, 2, 3, 4, 5, 6].filter(j => j >= i).map(j => i === j ? [i, i, i, i] : [i, j])); let slow = 0, skips = 0;
  for (const mode of [...T.TYPES, 'three']) {
    let pts = [0, 0], turns = 0, xfer = 0;
    for (let g = 0; g < N; g++) {
      const G = T.create(mode, 3);
      for (let i = 0; G.ph !== 'over'; i++) {
        assert.ok(i < 20000);
        for (const s of [0, 1]) { assert.equal(G.b.p[s].reduce((a, c) => a + c), 15); assert.ok(Math.min(...G.b.p[s]) >= 0); }
        if (G.ph === 'open') T.begin(G); else if (G.ph === 'roll') { turns++; const none = ROLLS.every(d => !T.moves(G.b, G.turn, d).length); assert.equal(T.shut(G.b, G.turn), none); if (G.shut) { skips++; assert.ok(none && mode !== 'gul'); assert.ok(!T.roll(G, G.turn)); assert.ok(T.skip(G, G.turn)); } else { assert.ok(!T.skip(G, G.turn)); T.roll(G, G.turn); } } else if (G.ph === 'result') T.next(G);
        else if (G.stuck) { T.done(G, G.turn); if (G.xfer) xfer++; }
        else { const t0 = performance.now(), p = Bot.choose(G, G.turn ? 'easy' : 'hard'); slow = Math.max(slow, performance.now() - t0); for (const [f, d] of p) assert.ok(T.step(G, G.turn, f, d)); }
      }
      pts[G.sc[0] > G.sc[1] ? 0 : 1]++;
    }
    console.log(`${mode}: силен ${pts[0]} – лесен ${pts[1]}, хвърляния на среща ${(turns / N).toFixed(0)}, доигравания ${xfer}`);
    if (mode !== "gul") assert.ok(pts[0] > pts[1]);
  }
  console.log('най-бавен ход', slow.toFixed(0), 'ms, пропуснати хвърляния', skips);
});

test('затворени врати: редът минава без хвърляне', () => {
  const home = { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 3, 8: 2 }, b = mk('tabla', { 25: 1, 6: 14 }, home), end = (x, o) => { const G = game(x, [6, 5], { turn: 1, stuck: true, ...o }); assert.ok(T.done(G, 1)); return G; };
  assert.ok(T.shut(b, 0)); assert.ok(!T.shut(b, 1)); assert.ok(!T.shut(T.board('tabla'), 0));
  const G = end(b), v = G.v; assert.deepEqual([G.ph, G.turn, G.shut], ['roll', 0, true]); assert.ok(!T.roll(G, 0)); assert.ok(!T.skip(G, 1)); assert.equal(G.v, v);
  assert.ok(T.skip(G, 0)); assert.deepEqual([G.ph, G.turn, G.shut, G.rolls[0]], ['roll', 1, false, 6]); assert.ok(!T.skip(G, 1)); assert.ok(T.roll(G, 1, [6, 1]));
  // Една отворена врата стига, за да се хвърля.
  assert.ok(!end(mk('tabla', { 25: 1, 6: 14 }, { ...home, 3: 1, 8: 3 })).shut);
  // Шест капии пред самотен пул, без ударен: пак няма ход.
  assert.ok(T.shut(mk('tabla', { 24: 1, 0: 14 }, { 7: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2, 1: 0, 9: 3 }), 0));
  // При гюлбара се хвърля винаги: чифтът минава у другия.
  const g = mk('gul', { 24: 15 }, { 11: 1, 10: 1, 9: 1, 8: 1, 7: 1, 6: 1, 5: 9 }); assert.ok(T.shut(g, 0)); assert.ok(!end(g).shut);
  // И двамата затворени: играта е равна без точки и не се върти безкрайно.
  const X = end(mk('tabla', { 25: 3, 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 }, { 25: 3, 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 })); assert.deepEqual([X.ph, X.res.kind, X.sc.join()], ['result', 'lock', '0,0']); assert.ok(T.next(X)); assert.equal(X.ph, 'open');
  const S = JSON.parse(JSON.stringify(end(b))), P = { ...S, turn: 1, ph: 'move', shut: false, v: S.v - 1 }; assert.deepEqual(Fx.events(P, S, 0).map(e => e.k), ['stuck']); assert.deepEqual(Fx.events(S, S, 0), []);
});
test('предаване: 1 точка, 2 при марс; и когато не си на ход', () => {
  const G = T.create('tabla', 3); G.first = 0; T.give(G, 1); assert.deepEqual([G.ph, G.sc.join(), G.res.kind, G.res.w, G.first], ['result', '1,0', 'give', 0, 0]); assert.ok(!T.give(G, 0));
  T.next(G); assert.equal(G.turn, 0); T.roll(G, 0, [3, 1]); assert.ok(T.give(G, 1)); assert.equal(G.sc.join(), '2,0'); T.next(G); T.give(G, 0); T.next(G); T.give(G, 1); assert.deepEqual([G.ph, G.sc.join()], ['over', '3,1']); assert.ok(!T.give(G, 5));
  const n = (t, a, b, z0, z1, s = 0) => T.stake(mk(t, a, b, z0, z1), s);
  assert.equal(n('tabla', { 6: 15 }, { 1: 14, 0: 1 }), 2); assert.equal(n('tabla', { 6: 14, 0: 1 }, { 1: 14, 0: 1 }), 1); assert.equal(n('gul', { 6: 15 }, { 1: 15 }), 1);
  assert.equal(n('tapa', { 24: 1, 5: 14 }, { 24: 1, 1: 14 }, [24]), 2); assert.equal(n('tapa', { 24: 1, 5: 14 }, { 24: 1, 1: 14 }, [24], [], 1), 1);
});

test('един пул с двата зара: 3 и 4 стигат до 7, но само през свободно поле; иначе се казва защо', () => {
  const T = require('../games/tabla/engine.js'), mk = foe => { const b = T.board('gul'); foe.forEach(i => { b.p[1][T.opp('gul', i)] = 1; }); b.p[1][24] = 15 - foe.length; b.p[1][T.opp('gul', 24)] = b.p[1][T.opp('gul', 24)] || 0; return { b, turn: 0, left: [3, 4] }; };
  assert.deepEqual(Object.keys(T.targets(mk([]), 24)).map(Number).sort((a, b) => a - b), [17, 20, 21]);
  assert.ok(T.targets(mk([21]), 24)[17]); assert.ok(T.targets(mk([20]), 24)[17]);
  const G = mk([20, 21]); assert.deepEqual(T.targets(G, 24), {}); assert.equal(T.gap(G.b, 0, 24, [3, 4]), true); assert.equal(T.why(G.b, 0, 24, [3, 4]), 'Полетата на 3 и на 4 са затворени'); assert.equal(T.why(mk([]).b, 0, 24, [3, 4]), '');
});

test('втората мрежа смята като оригинала, а бързото изброяване дава същите позиции като plays', () => {
  // Позиции и точки за хвърлящия от BackgammonGameEngine (C#); разликата е само от свиването до int8.
  const read = c => {
    const r = c.slice(2), t = 'tapa', b = mk(t, {}, {}), [p, bar, off] = r.split('|');
    p.split(',').forEach((x, i) => { if (!x) return; const n = parseInt(x), s = n > 0 ? 0 : 1, at = q => q ? T.opp(t, i + 1) : i + 1; b.p[s][at(s)] = Math.abs(n); if (x.endsWith('*')) { b.p[1 - s][at(1 - s)] = 1; b.z[1 - s][at(1 - s)] = 1; } });
    bar.split(',').forEach((x, s) => { b.p[s][25] = +x; }); off.split(',').forEach((x, s) => { b.p[s][0] = +x; }); return b;
  };
  for (const [code, me, r0, r1, pts] of [
    ["T:-6,-1*,1,,,-1,-1,2,,,-1,,,1,,-1,-1*,,2,,-1,1,-2,6|0,0|0,0","0","6","0","-0.156032"],
    ["T:-7,,,1,,1,-2,-1,,,,,-2,,1,-1*,,1*,-1,1,1,,,8|0,0|0,0","1","3","1","1.074238"],
    ["T:,3,,,-1,1,-3,,-3,,1,-1,1*,1,,,1,3,1*,2,-2*,,-3,|0,0|0,0","1","0","0","0.485008"],
    ["T:-3,,,1,1*,-1,-2,1*,-1,,-2,2*,1,1,-1*,,,,1*,,-1,,,6|0,0|0,0","1","5","2","-0.720103"]
  ]) {
    const b = read(code), r = [+r0, +r1], s = 1 - me, second = 2 * Bot.equity(b, r, s, true) - Bot.equity(b, r, s);
    assert.ok(Math.abs(second + +pts) < .025, `${code} ${second} ${pts}`);
    assert.equal(Bot.equity({ ...b, t: 'gul' }, r, s, true), Bot.equity({ ...b, t: 'gul' }, r, s)); // втората мрежа е само за тапа
  }
  // Бързото изброяване: позиции от цели игри, и трите вида.
  let n = 0; for (const t of T.TYPES) for (let g = 0, G = T.create(t, 1); g < 120;) {
    if (G.ph === 'over') G = T.create(t, 1); else if (G.ph === 'open') T.begin(G); else if (G.ph === 'result') T.next(G); else if (G.ph === 'roll') G.shut ? T.skip(G, G.turn) : T.roll(G, G.turn); else if (G.stuck) T.done(G, G.turn);
    else {
      const i = 1 + g % 6, j = i + (g * 5) % (7 - i), b = G.b, l = Bot.ends(Bot.flat(b), t, G.turn, i, j); g++;
      if (l && ++n) assert.deepEqual(l.map(x => [...x.f].join()).sort(), [...new Set(Bot.plays(b, G.turn, i === j ? [i, i, i, i] : [i, j]).map(x => [...Bot.flat(x.b)].join()))].sort());
      for (const [f, d] of Bot.choose(G, 'mid')) T.step(G, G.turn, f, d);
    }
  }
  assert.ok(n > 300, 'проверени ' + n);
});
