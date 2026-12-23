/* Най-силният бот: Stockfish (папка stockfish/, отделна програма под GPL-3.0) във фонова нишка, с команди по UCI.
   Тегли се чак когато някой избере нивото. Ако не тръгне или се забави, move връща null и играе нашият бот. */
(function (root) {
  const E = root.Shah || require('./engine.js');
  const FILE = 'games/shah/stockfish/stockfish-19-lite-single.js';
  // Възлите стигат първи на бърз телефон, времето на бавен.
  const NODES = 300000, MS = 600, HARD = 3000, WAIT = 2500, LOAD = 90000;
  let w = null, ready = null, up = false, waited = false, bad = 0, job = null, timer = 0, line = Promise.resolve(), last = '';

  /** Цялата игра от началото, за да се виждат и повторенията, и правото на рокада и ан пасан. null при повреден запис. */
  function position(str) { const R = E.replay(str); return R && 'position startpos' + (R.list.length ? ' moves ' + R.list.map(x => E.uci(x.m)).join(' ') : ''); }
  /** Ход от Stockfish в нашия запис; null, ако не е позволен. */
  function read(str, u) { const R = E.replay(str), m = R && E.legal(R.p).find(x => E.uci(x) === u); return m === undefined || m === null ? null : E.enc(m); }

  /** Спира нишката. Който чака ход, получава null. */
  function stop() { const j = job, x = w; clearTimeout(timer); w = job = ready = null; up = false; last = ''; if (x) { x.onmessage = x.onerror = null; x.terminate(); } if (j) j(null); }
  function load() {
    if (ready || bad > 1) return;
    let ok; ready = new Promise(f => ok = f);
    const mine = ready, fail = e => { if (e && e.preventDefault) e.preventDefault(); ok(); if (ready === mine) { bad++; stop(); } };
    try { w = new Worker(FILE); } catch { return fail(); }
    timer = setTimeout(fail, LOAD);
    w.onerror = fail;
    w.onmessage = ({ data }) => {
      if (typeof data !== 'string') return;
      if (data === 'readyok') { clearTimeout(timer); up = true; ok(); }
      const m = /^bestmove (\S+)/.exec(data); if (m && job) { const j = job; job = null; bad = 0; j(m[1]); }
    };
    for (const x of ['uci', 'setoption name Hash value 16', 'isready']) w.postMessage(x);
  }
  /** Започва да тегли, щом нивото е избрано. */
  function warm() { bad = 0; waited = false; load(); }

  async function ask(str) {
    load();
    // Само първият ход чака тегленето, и то малко; после, докато не е готово, играе другият бот.
    if (ready && !up && !waited) { waited = true; await Promise.race([ready, new Promise(ok => setTimeout(ok, WAIT))]); }
    const pos = up && position(str); if (!pos) return null;
    if (!last || !str.startsWith(last)) w.postMessage('ucinewgame');
    last = str;
    let t; const u = await new Promise(ok => {
      job = ok; t = setTimeout(() => { bad++; stop(); }, HARD);
      w.postMessage(pos); w.postMessage(`go nodes ${NODES} movetime ${MS}`);
    });
    clearTimeout(t); return u && read(str, u);
  }
  /** Ход за този, който е на ред, или null. Исканията се изпълняват едно след друго. */
  const move = str => line = line.then(() => ask(str)).catch(() => null);

  root.ShahSf = { warm, move, stop, position, read, NODES };
  if (typeof module !== 'undefined') module.exports = root.ShahSf;
})(typeof window !== 'undefined' ? window : globalThis);
