/* Табла: правила на обикновената, гюлбарата и тапата. Чисти функции, без екран.
   Всеки играч брои позициите от своята гледна точка: 1–6 е домът му, 24 е началото, 25 е удареният пул, 0 е изваден. */
(function (root) {
  const TYPES = ['tabla', 'gul', 'tapa'], TARGETS = [1, 3, 5];
  const NAMES = { tabla: 'Обикновена', gul: 'Гюлбара', tapa: 'Тапа', three: 'Трите подред' };

  /** Моята позиция i, гледана от противника. При гюлбара двамата вървят в една посока, иначе един срещу друг. */
  const opp = (t, i) => t === 'gul' ? (i > 12 ? i - 12 : i + 12) : 25 - i;

  /** Дъска: t вид, p[s][i] брой пулове, z[s][i] = 1, когато пулът е затапен (само при тапа). */
  function board(t) {
    const side = () => { const a = Array(26).fill(0); if (t === 'tabla') { a[24] = 2; a[13] = 5; a[8] = 3; a[6] = 5; } else a[24] = 15; return a; };
    return { t, p: [side(), side()], z: [Array(26).fill(0), Array(26).fill(0)] };
  }
  const copy = b => ({ t: b.t, p: b.p.map(a => a.slice()), z: b.t === 'tapa' ? b.z.map(a => a.slice()) : b.z });
  const key = b => b.p[0].join() + '|' + b.p[1].join();
  const pips = (b, s) => b.p[s].reduce((a, n, i) => a + n * i, 0);

  /** Може ли s да стъпи на своята позиция q. */
  function open(b, s, q) {
    const n = b.p[1 - s][opp(b.t, q)];
    if (b.t === 'gul') return n === 0;
    return n < 2 && !b.z[s][q];
  }
  /** Откъде може да се изиграе един зар d. */
  function singles(b, s, d) {
    const p = b.p[s];
    if (p[25]) return open(b, s, 25 - d) ? [25] : [];
    let top = 24; while (top && !p[top]) top--;
    const out = [];
    for (let i = top; i > 0; i--) {
      if (!p[i] || b.z[s][i]) continue;
      if (i > d ? open(b, s, i - d) : top <= 6 && (i === d || i === top)) out.push(i);
    }
    return out;
  }
  /** Мести един пул. Променя b и връща къде е стигнал и какво е станало: 'hit', 'pin' или ''. */
  function apply(b, s, from, d) {
    const to = Math.max(0, from - d), o = 1 - s; let ev = '';
    if (!--b.p[s][from] && from < 25 && b.t === 'tapa') b.z[o][opp(b.t, from)] = 0;
    b.p[s][to]++;
    if (to && b.t !== 'gul') {
      const j = opp(b.t, to);
      if (b.p[o][j] === 1) {
        if (b.t === 'tabla') { b.p[o][j] = 0; b.p[o][25]++; ev = 'hit'; }
        else if (!b.z[o][j]) { b.z[o][j] = 1; ev = 'pin'; }
      }
    }
    return { to, ev };
  }
  const after = (b, s, from, d) => { const c = copy(b); apply(c, s, from, d); return c; };

  /** Заровете, които се редят сега: двата различни или поредните еднакви. При гюлбара следващите чифтове чакат. */
  const run = left => left.length === 2 && left[0] !== left[1] ? left : left.filter((d, i) => left.slice(0, i).every(x => x === d));

  /** Най-много колко от заровете може да се изиграят. */
  function depth(b, s, dice, seen = new Set()) {
    if (!dice.length) return 0;
    const k = dice.length + key(b); if (seen.has(k)) return 0; seen.add(k);
    let best = 0;
    for (const d of new Set(dice)) {
      const rest = dice.slice(); rest.splice(rest.indexOf(d), 1);
      for (const f of singles(b, s, d)) {
        best = Math.max(best, 1 + depth(after(b, s, f, d), s, rest, seen));
        if (best === dice.length) return best;
      }
    }
    return best;
  }
  /** Позволените ходове [откъде, зар]. Играят се колкото може повече зарове; ако става само един, играе се по-големият. */
  function moves(b, s, left) {
    const dice = run(left); let best = 1, out = [];
    for (const d of new Set(dice)) {
      const rest = dice.slice(); rest.splice(rest.indexOf(d), 1);
      for (const f of singles(b, s, d)) {
        const n = 1 + depth(after(b, s, f, d), s, rest);
        if (n > best) { best = n; out = []; }
        if (n === best) out.push([f, d]);
      }
    }
    if (best === 1 && dice.length === 2 && dice[0] !== dice[1] && out.length) {
      const hi = Math.max(...out.map(m => m[1])); out = out.filter(m => m[1] === hi);
    }
    return out;
  }

  /** Нито едно от 21-те хвърляния не дава ход на s: щом никой единичен зар не става, не става и двойка. */
  const shut = (b, s) => [1, 2, 3, 4, 5, 6].every(d => !singles(b, s, d).length);

  /** Свърши ли играта след ход на s: null или { w, pts, kind }. */
  function verdict(b, s) {
    const o = 1 - s;
    if (b.t === 'tapa') {
      if (b.z[0][24] && b.z[1][24]) return { w: -1, pts: 1, kind: 'draw' };
      // Затапен начален пул губи с марс, щом другият вече е изнесъл своите.
      for (const x of [s, o]) if (b.z[1 - x][24] && !b.p[x][24]) return { w: x, pts: 2, kind: 'mother' };
    }
    if (b.p[s][0] === 15) return b.p[o][0] ? { w: s, pts: 1, kind: 'win' } : { w: s, pts: 2, kind: 'mars' };
    return null;
  }

  // ---------- ход на срещата ----------
  const die = () => 1 + Math.floor(Math.random() * 6);
  /** ph: open (кой започва), roll (чака хвърляне), move, result, over. */
  function create(mode, target) {
    const G = { mode: NAMES[mode] ? mode : 'tabla', target: TARGETS.includes(target) ? target : 3, sc: [0, 0], no: 0, v: 0, first: -1 };
    deal(G); return G;
  }
  function deal(G) {
    G.no++; G.v++;
    G.b = board(G.mode === 'three' ? TYPES[(G.no - 1) % 3] : G.mode);
    Object.assign(G, { rolls: [0, 0], dice: [], left: [], steps: [], undo: [], xfer: false, stuck: false, shut: false, note: '', res: null, rn: (G.rn || 0) + 1 });
    if (G.first >= 0) { G.turn = G.first; G.ph = 'roll'; return; }
    let a, c; do { a = die(); c = die(); } while (a === c);
    G.dice = [a, c]; G.turn = a > c ? 0 : 1; G.ph = 'open';
  }
  function setLeft(G, left) { G.left = left; G.by = G.turn; G.steps = []; G.undo = []; G.ph = 'move'; G.stuck = !moves(G.b, G.turn, left).length; }
  /** Който е хвърлил повече, започва с двата зара от хвърлянето. */
  function begin(G) { if (G.ph !== 'open') return false; G.v++; G.rolls[G.turn]++; setLeft(G, G.dice.slice()); return true; }
  /** Заровете за игра. При гюлбара след третото хвърляне чифтът се играе нагоре до шестиците. */
  function expand(t, a, c, nth) {
    if (a !== c) return [a, c];
    const out = [];
    for (let d = a; d <= (t === 'gul' && nth > 3 ? 6 : a); d++) out.push(d, d, d, d);
    return out;
  }
  function roll(G, s, dice) {
    if (G.ph !== 'roll' || G.turn !== s || G.shut) return false;
    const [a, c] = dice || [die(), die()];
    G.v++; G.rn++; G.rolls[s]++; G.dice = [a, c]; G.xfer = false; G.note = '';
    setLeft(G, expand(G.b.t, a, c, G.rolls[s])); return true;
  }
  function step(G, s, from, d) {
    if (G.ph !== 'move' || G.turn !== s || !moves(G.b, s, G.left).some(m => m[0] === from && m[1] === d)) return false;
    G.undo.push({ b: copy(G.b), left: G.left.slice() });
    const r = apply(G.b, s, from, d);
    G.left.splice(G.left.indexOf(d), 1); G.steps.push([from, r.to, r.ev]); G.v++;
    const e = verdict(G.b, s);
    if (e) { finish(G, e); return true; }
    G.stuck = !moves(G.b, s, G.left).length;
    return true;
  }
  function undo(G, s) {
    if (G.ph !== 'move' || G.turn !== s || !G.undo.length) return false;
    const u = G.undo.pop(); G.b = u.b; G.left = u.left; G.steps.pop(); G.stuck = false; G.v++; return true;
  }
  /** Край на хода. При гюлбара неизиграното от чифт след третото хвърляне го доиграва противникът и после хвърля за себе си. */
  function done(G, s) {
    if (G.ph !== 'move' || G.turn !== s || !G.stuck) return false;
    const rest = G.left; G.v++; G.undo = []; G.stuck = false;
    if (G.xfer) { G.xfer = false; G.ph = 'roll'; G.left = []; return true; }
    G.turn = 1 - s; G.note = '';
    if (G.b.t === 'gul' && G.rolls[s] > 3 && rest.length && G.dice[0] === G.dice[1]) {
      if (moves(G.b, G.turn, rest).length) { G.xfer = true; setLeft(G, rest); return true; }
      G.note = 'both';
    }
    pass(G); return true;
  }
  /** Ред е на G.turn да хвърля. Ако никой зар не му дава ход, хвърлянето се пропуска; ако и двамата са така, играта е замръзнала и се играе нова.
      При гюлбара се хвърля винаги: неизиграният чифт минава у противника. */
  function pass(G) {
    G.ph = 'roll'; G.left = []; G.shut = G.b.t !== 'gul' && shut(G.b, G.turn);
    if (G.shut && shut(G.b, 1 - G.turn)) finish(G, { w: -1, pts: 0, kind: 'lock' });
  }
  /** Пропуска хвърлянето, когато G.shut. */
  function skip(G, s) {
    if (G.ph !== 'roll' || G.turn !== s || !G.shut) return false;
    G.v++; G.rolls[s]++; G.turn = 1 - s; G.note = ''; pass(G); return true;
  }
  /** Колко точки губи s, ако се предаде сега: марс, когато още не е извадил пул, а другият вече вади, или началният му пул е затапен. */
  const stake = (b, s) => (!b.p[s][0] && b.p[1 - s][0]) || (b.z[s][24] && !b.z[1 - s][24]) ? 2 : 1;
  /** s се предава. Може и когато не е на ход. */
  function give(G, s) {
    if (!['open', 'roll', 'move'].includes(G.ph) || (s !== 0 && s !== 1)) return false;
    G.v++; finish(G, { w: 1 - s, pts: stake(G.b, s), kind: 'give' }); return true;
  }
  function finish(G, e) {
    G.res = e; G.undo = []; G.stuck = G.shut = false;
    if (e.w < 0) { G.sc[0] += e.pts; G.sc[1] += e.pts; } else G.sc[e.w] += e.pts;
    G.first = e.w; // победителят започва следващата; при равенство се хвърля наново
    G.ph = Math.max(...G.sc) >= G.target && G.sc[0] !== G.sc[1] ? 'over' : 'result';
  }
  function next(G) { if (G.ph !== 'result') return false; deal(G); return true; }

  /** Докъде може да стигне пулът от from, с един или няколко зара: { къде: [[откъде, зар], …] }. */
  function targets(G, from) {
    const out = {}; let layer = [{ b: G.b, left: G.left, at: from, path: [] }];
    for (let n = 0; n < 4 && layer.length; n++) {
      const nx = [];
      for (const x of layer) for (const [f, d] of moves(x.b, G.turn, x.left)) if (f === x.at) {
        const b = copy(x.b), { to } = apply(b, G.turn, f, d), left = x.left.slice(), path = [...x.path, [f, d]];
        left.splice(left.indexOf(d), 1);
        if (!out[to]) out[to] = path;
        if (to && left.length && !verdict(b, G.turn)) nx.push({ b, left, at: to, path });
      }
      layer = nx;
    }
    return out;
  }

  /** Защо s не може да играе пула от i с останалите зарове left; '' ако може. */
  function why(b, s, i, left) {
    const dice = [...new Set(run(left))]; if (!dice.length || moves(b, s, left).some(m => m[0] === i)) return '';
    if (i < 25 && b.p[s][25]) return 'Първо вкарай ударения пул';
    if (b.z[s][i]) return 'Този пул е затапен';
    if (dice.some(d => singles(b, s, d).includes(i))) return dice.length > 1 ? 'Другият ход използва повече от заровете' : 'Този пул не може да мърда сега';
    const shut = dice.filter(d => i > d && !open(b, s, i - d)).sort();
    if (!shut.length) return i <= 6 ? 'Още не можеш да вадиш този пул' : 'Този пул не може да мърда сега';
    return shut.length > 1 ? `Полетата на ${shut.join(' и на ')} са затворени` : `Полето на ${shut[0]} е затворено`;
  }
  /** Общият ход с двата зара от i: true, когато крайното поле е свободно, но и двете междинни са затворени. */
  function gap(b, s, i, left) {
    const [x, y] = left, f = i - x - y;
    return left.length === 2 && x !== y && f > 0 && open(b, s, f) && !open(b, s, i - x) && !open(b, s, i - y);
  }

  root.Tabla = { TYPES, TARGETS, NAMES, why, gap, opp, board, copy, key, pips, singles, apply, moves, run, expand, verdict, create, begin, roll, step, undo, done, shut, skip, stake, give, next, targets };
  if (typeof module !== 'undefined') module.exports = root.Tabla;
})(typeof window !== 'undefined' ? window : globalThis);
