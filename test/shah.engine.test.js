const test = require('node:test'), assert = require('node:assert');
const E = require('../games/shah/engine.js'), Bot = require('../games/shah/bot.js');
const perft = (p, d) => { if (!d) return 1; let n = 0; for (const m of E.legal(p)) { const u = E.make(p, m); n += perft(p, d - 1); E.undo(p, u); } return n; };
const code = (G, u) => { const m = E.legal(E.replay(G.m).p).find(m => E.uci(m) === u); return m === undefined ? '??' : E.enc(m); };
const run = s => { const G = E.create(); s.split(' ').forEach((u, i) => assert.ok(E.play(G, i & 1, code(G, u)), u)); return G; };
const find = (p, u) => E.legal(p).find(m => E.uci(m) === u);

test('броят на възможните ходове съвпада с известните стойности', () => {
  for (const [fen, ...n] of [
    [E.START, 20, 400, 8902, 197281],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 48, 2039, 97862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 14, 191, 2812, 43238],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 6, 264, 9467],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 44, 1486, 62379]
  ]) n.forEach((x, i) => assert.equal(perft(E.fromFen(fen), i + 1), x, `${fen} на ${i + 1}`));
});
test('връщането на ход възстановява всичко, ключът не зависи от пътя', () => {
  const p = E.fromFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  const walk = d => { const f = E.toFen(p), z = [p.z1, p.z2], k = [...p.k]; for (const m of E.legal(p)) { const u = E.make(p, m), q = E.fromFen(E.toFen(p)); assert.deepEqual([p.z1, p.z2], [q.z1, q.z2]); if (d) walk(d - 1); E.undo(p, u); assert.equal(E.toFen(p), f); assert.deepEqual([p.z1, p.z2], z); assert.deepEqual([...p.k], k); } };
  walk(1);
});
test('мат, пат и предаване', () => {
  const G = run('f2f3 e7e5 g2g4 d8h4'); assert.deepEqual(G.res, { w: 1, why: 'mate' }); assert.equal(E.replay(G.m).list[3].san, 'Дh4#');
  assert.equal(E.play(G, 0, 'AA'), false);
  const P = run('e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6 c8e6'); assert.deepEqual(P.res, { w: -1, why: 'pat' });
  const R = E.create(); assert.ok(E.resign(R, 0)); assert.equal(R.res.w, 1); assert.equal(E.resign(R, 1), false);
});
test('ремита: повторение, 50 хода, недостатъчен материал', () => {
  assert.equal(run('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8').res.why, 'rep');
  const dead = f => E.dead(E.fromFen(f + ' w - - 0 1'));
  assert.ok(dead('8/8/4k3/8/8/3K4/8/8')); assert.ok(dead('8/8/4k3/8/8/3KN3/8/8')); assert.ok(dead('8/8/4kb2/8/8/3KB3/8/8'));
  assert.ok(!dead('8/8/4kb2/8/8/3K1B2/8/8')); assert.ok(!dead('8/8/4k3/8/8/2NKN3/8/8')); assert.ok(!dead('8/8/4k3/8/8/3KP3/8/8'));
});
test('реми по съгласие', () => {
  const G = run('e2e4 e7e5'); assert.ok(E.draw(G, 0)); assert.equal(G.ph, 'play'); assert.equal(E.draw(G, 0), false);
  assert.ok(E.refuse(G, 1)); assert.equal(E.draw(G, 0), false); assert.ok(E.draw(G, 1)); assert.ok(E.play(G, 0, code(G, 'g1f3'))); assert.equal(G.offer, -1);
  const H = run('e2e4 e7e5'); E.draw(H, 1); E.draw(H, 0); assert.deepEqual(H.res, { w: -1, why: 'agree' });
});
test('чужд, невъзможен или повреден ход се отхвърля', () => {
  const G = E.create();
  for (const x of ['??', '', 'AAAA', null, 5, {}, code(G, 'e2e4') + 'AA']) assert.equal(E.play(G, 0, x), false);
  assert.equal(E.play(G, 1, code(G, 'e2e4')), false); assert.equal(G.m, '');
});
test('запис на български', () => {
  const s = (fen, u) => { const p = E.fromFen(fen); return E.san(p, find(p, u)); };
  assert.equal(s('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1g1'), '0-0'); assert.equal(s('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1c1'), '0-0-0');
  assert.equal(s('3r1k2/2P5/8/8/8/8/8/4K3 w - - 0 1', 'c7d8q'), 'cxd8=Д+'); assert.equal(s('4k3/8/8/8/8/8/3K4/N3N3 w - - 0 1', 'a1c2'), 'Кac2');
  assert.equal(s('4k3/8/8/N7/8/8/3K4/N7 w - - 0 1', 'a1b3'), 'К1b3'); assert.equal(s('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'e5d6'), 'exd6');
});
test('връщане на ходове', () => {
  const G = run('f2f3 e7e5 g2g4 d8h4'), v = G.v; assert.ok(E.back(G, 2)); assert.equal(G.ph, 'play'); assert.equal(E.plies(G), 2); assert.ok(G.v > v); assert.equal(E.back(G, 3), false);
});
test('ботът вижда мат и не подарява дама', () => {
  const G = run('e2e4 e7e5 f1c4 b8c6 d1h5 g8f6');
  for (const l of ['400', '600', '800', '1000', '1200', '1400', '1600', '1800', 'top', undefined]) { const H = structuredClone(G); assert.ok(E.play(H, 0, Bot.choose(H.m, l))); assert.equal(H.res?.why, 'mate', l); }
  const Q = run('e2e4 d7d5 e4d5 d8d5 b1c3'), m = Bot.choose(Q.m, '1800'); assert.equal(E.sqName('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(m[0])), 'd5');
});
test('часовник', () => {
  const G = E.create(0, 3), go = u => assert.ok(E.play(G, E.turn(G), code(G, u)));
  assert.deepEqual(G.tm, [180000, 180000]); go('e2e4'); E.spend(G, 1e9); assert.equal(G.ph, 'play'); go('e7e5');
  assert.equal(E.spend(G, 1000), false); assert.deepEqual(G.tm, [179000, 180000]); go('g1f3'); const v = G.v;
  assert.ok(E.spend(G, 180000)); assert.deepEqual(G.res, { w: 0, why: 'flag' }); assert.ok(G.v > v); assert.equal(E.play(G, 1, code(G, 'b8c6')), false);
  const N = run('e2e4 e7e5'); assert.equal(E.spend(N, 1e9), false);
});
test('добавени секунди след всеки ход', () => {
  const G = E.create(0, 3, 2), go = u => assert.ok(E.play(G, E.turn(G), code(G, u)));
  go('e2e4'); go('e7e5'); assert.deepEqual(G.tm, [180000, 180000], 'първите ходове са без часовник');
  E.spend(G, 5000); go('g1f3'); assert.deepEqual(G.tm, [177000, 180000]); E.spend(G, 500); go('b8c6'); assert.deepEqual(G.tm, [177000, 181500]);
  const O = E.create(0, 3); delete O.inc; for (const u of ['e2e4', 'e7e5', 'g1f3']) assert.ok(E.play(O, E.turn(O), code(O, u))); assert.deepEqual(O.tm, [180000, 180000], 'игра, запазена от старата версия');
});
test('разглеждане на стара позиция не променя играта', () => {
  const G = run('e2e4 e7e5 g1f3'), R = E.replay(G.m), f = E.toFen(R.p);
  assert.equal(E.toFen(E.after(R.list, 0)), E.START); assert.equal(E.toFen(E.after(R.list, 3)), f); assert.equal(E.toFen(R.p), f);
});
test('ботът довежда до мат с дама и с топ', () => {
  for (const f of ['8/8/8/3k4/8/8/8/KQ6 w - - 0 1', '8/8/8/3k4/8/8/8/KR6 w - - 0 1']) {
    const p = E.fromFen(f), zs = []; let n = 0;
    while (E.legal(p).length && p.h < 100 && !E.dead(p)) { zs.push(p.z1); E.make(p, Bot.best(p, { depth: 30, noise: 0, ms: 120 }, 0, zs.slice(0, -1))); n++; }
    assert.ok(E.inCheck(p) && !E.legal(p).length, `${f}: няма мат след ${n}`);
  }
});
test('оценката е от страната на белите и вижда мат', () => {
  const at = (G, k = E.plies(G)) => Bot.rate(G.m, k, 250);
  assert.ok(Math.abs(at(E.create()).cp) < 80);
  const Q = run('e2e4 d7d5 e4d5 d8d5 b1c3 a7a6 c3d5'); assert.ok(at(Q).cp > 600); assert.ok(Math.abs(at(Q, 1).cp) < 120, 'стара позиция');
  const B = run('e2e4 e7e5 d1h5 g8f6 a2a3 f6h5'); assert.ok(at(B).cp < -600);
  assert.deepEqual(at(run('f2f3 e7e5 g2g4')), { mate: 1, w: -1 }); assert.deepEqual(at(run('f2f3 e7e5 g2g4 d8h4')), { mate: 0, w: -1 });
  assert.deepEqual(at(run('e2e4 e7e5 f1c4 b8c6 d1h5 g8f6')), { mate: 1, w: 1 });
  const m = Q.m; at(Q); assert.equal(E.replay(m).list.length, 7);
});
test('цели игри между ботове: свършват, 1800 бие 600', () => {
  let pts = 0; const why = {};
  for (let g = 0; g < 6; g++) {
    const G = E.create(), strong = g & 1;
    while (G.ph === 'play') { const s = E.turn(G); assert.ok(E.play(G, s, Bot.choose(G.m, s === strong ? '1800' : '600'))); assert.ok(E.plies(G) < 1200); assert.ok(JSON.stringify(G).length < 3000); }
    pts += G.res.w === strong ? 1 : G.res.w < 0 ? .5 : 0; why[G.res.why] = (why[G.res.why] || 0) + 1;
  }
  assert.ok(pts >= 5, `силният взе ${pts} от 6 ${JSON.stringify(why)}`);
});
test('Stockfish: позицията, правата и преводът на ходовете', () => {
  const Sf = require('../games/shah/sf.js');
  assert.equal(Sf.position(''), 'position startpos'); assert.equal(Sf.position('zzz'), null);
  const G = run('e2e4 a7a6 e4e5 d7d5 e5d6 g8f6 d6c7 e7e5 g1f3 f8e7 f1e2 e8g8 e1g1 a6a5 c7b8q');
  assert.equal(Sf.position(G.m), 'position startpos moves e2e4 a7a6 e4e5 d7d5 e5d6 g8f6 d6c7 e7e5 g1f3 f8e7 f1e2 e8g8 e1g1 a6a5 c7b8q');
  assert.equal(Sf.read(G.m, 'a8b8'), code(G, 'a8b8')); for (const u of ['a8a1', '(none)', 'e2e4', undefined]) assert.equal(Sf.read(G.m, u), null);
});
test('Stockfish: истинският двигател играе позволени ходове и вижда мат; без нишка move връща null', async () => {
  const Sf = require('../games/shah/sf.js'); let ws = [];
  assert.equal(await Sf.move(''), null, 'в Node няма Worker');
  // Същият файл като в сайта, увит като фонова нишка.
  global.Worker = class { constructor(f) { ws.push(this); this.e = require('../' + f)(); this.e.listener = data => this.onmessage && this.onmessage({ data }); } postMessage(x) { this.e.processCommand(x); } terminate() { this.off = true; } };
  try {
    Sf.warm(); const G = E.create();
    for (let i = 0; i < 12; i++) assert.ok(E.play(G, E.turn(G), await Sf.move(G.m)), 'ход ' + i);
    const M = run('e2e4 e7e5 f1c4 b8c6 d1h5 g8f6'); assert.equal(await Sf.move(M.m), code(M, 'h5f7'));
    const two = [Sf.move(''), Sf.move('')]; for (const m of await Promise.all(two)) assert.ok(m); Sf.stop(); assert.equal(ws.length, 1); assert.ok(ws[0].off);
    // Нишка, която мълчи: ходът не виси, а нивото се отказва.
    global.Worker = class { constructor() { ws.push(this); } postMessage(x) { if (x === 'isready') setTimeout(() => this.onmessage && this.onmessage({ data: 'readyok' })); } terminate() {} };
    Sf.warm(); const t = Date.now(); for (let i = 0; i < 4; i++) assert.equal(await Sf.move(''), null); assert.ok(Date.now() - t < 9000); assert.equal(ws.length, 3);
  } finally { Sf.stop(); delete global.Worker; }
});
