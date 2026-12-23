// Мач: Stockfish с фиксиран брой възли срещу друго ниво, от случайни начала, всяко с разменени цветове.
// Проверява и че всеки ход на Stockfish е позволен, и че позицията му съвпада с нашата.
// Пускане: node test/shah.match.js [двойки=50] [възли=100000] [ниво=1800] [начало=1]
const assert = require('node:assert'), E = require('../games/shah/engine.js'), Bot = require('../games/shah/bot.js'), Sf = require('../games/shah/sf.js');
const [pairs, nodes, level, seed] = [50, 100000, 1800, 1].map((d, i) => +process.argv[i + 2] || (process.argv[i + 2] ?? d));
let sd = seed * 7919; const rnd = n => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return (sd >> 8) % n; };
(async () => {
  let hear = () => {}; const sf = require('../games/shah/stockfish/stockfish-19-lite-single.js')(); sf.listener = l => hear(l);
  const ask = (cmds, re) => new Promise(ok => { hear = l => { const m = re.exec(l); if (m) ok(m[1]); }; cmds.forEach(c => sf.processCommand(c)); });
  await ask(['uci', 'setoption name Hash value 16', 'isready'], /^(readyok)/);
  // Stockfish пише полето за ан пасан само ако вземането е позволено; ние и когато пешката е до него.
  const norm = p => { const f = E.toFen(p).split(' '); if (p.e >= 0 && !E.legal(p).some(m => m >> 15 & 1)) f[3] = '-'; return f.join(' '); };
  const r = { w: 0, d: 0, l: 0 }, why = {}; let moves = 0, len = 0, ep = 0, castle = 0, promo = 0, slow = 0, tb = 0;
  for (let g = 0, open = ''; g < pairs * 2; g++) {
    if (!(g & 1)) for (;;) {
      const O = E.create(); while (O.ph === 'play' && E.plies(O) < 6) { const ls = E.legal(E.replay(O.m).p); E.play(O, E.turn(O), E.enc(ls[rnd(ls.length)])); }
      if (O.ph === 'play' && Math.abs(Bot.rate(O.m, 6, 150).cp ?? 999) < 150) { open = O.m; break; }
    }
    const G = E.create(), me = g & 1; for (const c of E.split(open)) assert.ok(E.play(G, E.turn(G), c));
    sf.processCommand('ucinewgame');
    while (G.ph === 'play') {
      const s = E.turn(G); let m;
      if (s === me) {
        const p = E.replay(G.m).p, pos = Sf.position(G.m); assert.equal(await ask([pos, 'd'], /^Fen: (.+)/), norm(p));
        const t = Date.now(), u = await ask([`go nodes ${nodes}`], /^bestmove (\S+)/); slow += Date.now() - t; m = Sf.read(G.m, u); assert.ok(m, `непозволен ход ${u} в ${E.toFen(p)}`); moves++;
        const x = E.legal(p).find(k => E.enc(k) === m); ep += x >> 15 & 1; castle += x >> 16; promo += !!(x >> 12 & 7);
      } else { const t = Date.now(); m = Bot.choose(G.m, level); tb = Math.max(tb, Date.now() - t); }
      assert.ok(E.play(G, s, m)); if (E.plies(G) > 600) break;
    }
    r[!G.res || G.res.w < 0 ? 'd' : G.res.w === me ? 'w' : 'l']++; const y = G.res ? G.res.why : 'дълга'; why[y] = (why[y] || 0) + 1; len += E.plies(G);
    if (g % 20 === 19 || g === pairs * 2 - 1) {
      const n = g + 1, x = (r.w + r.d / 2) / n, z = 1.96, lo = (x + z * z / 2 / n - z * Math.sqrt(x * (1 - x) / n + z * z / 4 / n / n)) / (1 + z * z / n);
      console.log(`${n} игри: +${r.w} =${r.d} -${r.l}, ${(100 * x).toFixed(1)}% (95%: поне ${(100 * lo).toFixed(1)}%), ${JSON.stringify(why)}, средно ${Math.round(len / n)} полухода; ходове ${moves}, ан пасан ${ep}, рокади ${castle}, произвеждания ${promo}; ${Math.round(slow / moves)} ms на ход, другият най-много ${tb} ms`);
    }
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
