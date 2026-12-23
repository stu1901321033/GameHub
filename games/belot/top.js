/* Нивото „Майстори“: картите ги избира belote-bot (папка top/) във фонова нишка. Тегли се чак когато някой избере нивото.
   Ако не тръгне или се забави, card връща null и играе силният бот. Обявите са от bot.js. */
(function (root) {
  const LOAD = 90000, HARD = 4000, WORLDS = 64, LEAN = .5, GAP = .5; let w = null, up = false, bad = 0, id = 0, timer = 0; const jobs = new Map;
  function stop() { clearTimeout(timer); if (w) { w.onmessage = w.onerror = null; w.terminate(); } w = null; up = false; jobs.forEach(f => f(null)); jobs.clear(); }
  function warm() {
    if (w || bad > 1) return; const fail = e => { if (e && e.preventDefault) e.preventDefault(); bad++; stop(); };
    try { w = new Worker('games/belot/top/worker.js'); } catch { return fail(); }
    timer = setTimeout(fail, LOAD); w.onerror = fail;
    w.onmessage = ({ data }) => { if (data.bad) return fail(); if (data.up) { clearTimeout(timer); up = true; return; } const f = jobs.get(data.id); jobs.delete(data.id); if (f) f(data.x); };
  }
  const num = b => b === 'p' ? 0 : b === 'k' ? 7 : b === 'r' ? 8 : b + 1;
  /** Записът на играта за програмата. Картите на другите са нужни, за да я повтори по правилата; търсенето ѝ гледа само ръката на s.
      Премълчан анонс или белот не се издава: подава се само казаното на глас. */
  function view(G, s, seed = Math.random() * 1e9 | 0) {
    const d = Array(32), bel = new Set((G.belWho || []).map(x => x.c)); G.hands.forEach((h, i) => h.concat(G.log.filter(e => e.s === i).map(e => e.c)).forEach((c, j) => d[j * 4 + i] = c));
    const said = G.hands.map((h, i) => h.length === 8 ? -1 : G.ann[i].reduce((m, x) => m | (x === 'c' ? 1 : 1 << x), 0));
    return [WORLDS, G.dealer + 1 & 3, G.sc[0], G.sc[1], G.hang, seed, G.bids.length, ...G.bids.map(x => num(x.b)), ...said, G.log.length, ...G.log.map(e => e.c + (bel.has(e.c) ? 32 : 0)), ...d];
  }
  /** Знаците към партньора и от него наклоняват избора само между почти равни карти. r: [избраната, карта, стойност в хилядни…]. */
  function pick(G, s, L, r, lean = LEAN) {
    if (!r || !L.includes(r[0])) return null; const c = [], v = []; for (let i = 1; i < r.length; i += 2) if (L.includes(r[i])) { c.push(r[i]); v.push(r[i + 1] / 1000); }
    const at = c.indexOf(r[0]); if (at < 0 || !lean) return r[0];
    const add = root.BelotBot.hints(G, s, c); let top = at; for (let i = 0; i < c.length; i++) if (v[i] > v[at] - GAP && v[i] + add[i] * lean > v[top] + add[top] * lean + 1e-9) top = i;
    return c[top];
  }
  function card(G, s, L) {
    if (L.length === 1) return Promise.resolve(L[0]); warm(); if (!up) return Promise.resolve(null);
    return new Promise(ok => { const k = ++id, t = setTimeout(() => { if (jobs.has(k)) { bad++; stop(); } }, HARD); jobs.set(k, x => { clearTimeout(t); ok(pick(G, s, L, x)); }); w.postMessage({ id: k, a: view(G, s) }); });
  }
  root.BelotTop = { warm, stop, card, view, pick, get up() { return up; } };
  if (typeof module !== 'undefined') module.exports = root.BelotTop;
})(typeof window !== 'undefined' ? window : globalThis);
