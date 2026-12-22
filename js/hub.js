/* Главната страница и превключването между игрите. Договорът с игрите е описан в AGENTS.md.
   Адреси: # (всички игри), #belot, #belot-AB3CD (покана за маса). */
(function () {
  const GAMES = [];
  const app = document.getElementById('app'), theme = document.querySelector('meta[name=theme-color]'), mods = {}, links = {};
  let cur = null, going = 0, here = '';

  function tile(g) {
    let on = false; try { on = localStorage.getItem(g.id + '.save') !== null; } catch {}
    const open = g.files && g.files.length, cls = `game-tile ${g.big ? 'big' : ''} ${g.dark ? 'dark' : ''}`;
    const body = `<div class="art" aria-hidden="true">${g.art}</div><div class="cap"><h2>${g.name}</h2><p>${g.text}</p><span class="${open ? 'go' : 'soon'}">${!open ? 'Очаквай скоро' : on ? 'Продължи' : 'Играй'}</span></div>`;
    return open ? `<a class="${cls}" style="--c:${g.color}" href="#${g.id}">${body}</a>` : `<section class="${cls}" style="--c:${g.color}">${body}</section>`;
  }
  function shelf() {
    document.body.className = 'hub'; document.title = 'Игротека'; theme.content = '#fff8ec';
    app.innerHTML = `<div class="shelf"><header><h1>Игротека</h1><claude-share></claude-share></header><div class="tiles">${GAMES.map(tile).join('')}</div></div>`;
  }
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(); }; document.body.append(s); });
  const style = g => links[g.id] ? Promise.resolve() : new Promise((ok, no) => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = g.css; l.onload = () => { links[g.id] = l; ok(); }; l.onerror = () => { l.remove(); no(); }; document.head.append(l);
  });

  async function route() {
    const [id, arg] = location.hash.slice(1).split('-'), g = GAMES.find(x => x.id === id && x.files && x.files.length);
    if (cur && (!g || cur !== g.id)) {
      if (!mods[cur].unmount()) return setHash(here || cur);
      links[cur].disabled = true; cur = null;
    }
    const my = ++going;
    if (!g) return shelf();
    if (!mods[g.id]) {
      app.innerHTML = `<div class="load"><p role="status">Зареждам ${g.name}…</p></div>`;
      try { await style(g); for (const f of g.files) if (!mods[g.id]) await script(f); }
      catch { if (my === going) app.innerHTML = '<div class="load"><p>Играта не се зареди. Провери интернета и презареди страницата.</p><a href="#">Всички игри</a></div>'; if (links[g.id]) links[g.id].disabled = true; return; }
      if (my !== going) { links[g.id].disabled = true; return; }
    }
    links[g.id].disabled = false; cur = g.id; here = location.hash.slice(1);
    document.body.className = g.id; document.title = g.name; theme.content = g.theme;
    mods[g.id].mount(/^[A-Z0-9]{5}$/i.test(arg || '') ? arg.toUpperCase() : '');
  }
  /** Сменя адреса без ново зареждане на екрана. */
  function setHash(h) { here = h; try { history.replaceState(null, '', '#' + h); } catch {} }
  window.Hub = {
    /** Описание на игра, вика се от games/<id>/meta.js. */
    add: g => GAMES.push(g),
    /** Готовата игра, вика се от нейния код. */
    register: (id, m) => { mods[id] = m; },
    setHash,
    /** Помощници за рисунката на плаката. */
    svg: x => `<svg viewBox="0 0 200 140" preserveAspectRatio="xMidYMax meet">${x}</svg>`,
    card: (c, i) => `<div class="pc" style="--i:${i}">${Cards.svg(c)}</div>`,
    start() {
      addEventListener('hashchange', route); route();
      // Веднъж заредени, игрите с ботове работят и без интернет.
      if (Net.inClaude || !navigator.serviceWorker || (location.protocol !== 'https:' && !window.HUB_SW)) return;
      navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => setTimeout(() => GAMES.flatMap(g => g.files ? [g.css, ...g.files] : []).forEach(f => fetch(f).catch(() => {})), 4000)).catch(() => {});
    }
  };
})();
