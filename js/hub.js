/* Главната страница и превключването между игрите. Договорът с игрите е описан в AGENTS.md.
   Адреси: # (всички игри), #belot, #belot-AB3CD (покана за маса). */
(function () {
  const GAMES = [];
  const app = document.getElementById('app'), theme = document.querySelector('meta[name=theme-color]'), mods = {}, links = {};
  let cur = null, going = 0, here = '';

  // ---------- прякор: един за всички игри ----------
  const NICK = 'gamehub.nick', tidy = n => String(n ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 14);
  const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const load = k => { try { return tidy(JSON.parse(localStorage.getItem(k))); } catch { return ''; } };
  /** null, докато не е четен: игрите се добавят след този файл, а старите имена са по игри. */
  let nick = null;
  function nickname(n) {
    if (n !== undefined) { nick = tidy(n); if (nick === 'Играч') nick = ''; try { localStorage.setItem(NICK, JSON.stringify(nick)); } catch {} }
    else if (nick === null) { nick = ''; let own = null; try { own = localStorage.getItem(NICK); } catch {} nick = own !== null ? load(NICK) : GAMES.map(g => load(g.id + '.name')).find(x => x && x !== 'Играч') || ''; }
    return nick;
  }
  // ---------- лице: мъж или жена, общо за всички игри ----------
  const FACE = 'gamehub.face'; let face = load(FACE) === 'f' ? 'f' : 'm';
  const FACES = {
    m: '<circle cx="20" cy="20" r="20" fill="#3a5a72"/><path d="M4 38q2-12 16-12t16 12v2H4z" fill="#17121b"/><path d="M16 23h8v6l-4 3-4-3z" fill="#c99f86"/><ellipse cx="20" cy="17" rx="7.500" ry="9" fill="#e4c3ab"/><path d="M12 17q-2-12 8-12.500Q30 5 28 17q-1-6-4-7.500-5 2-9 .5-2 2-3 7z" fill="#2b2027"/><path d="M12.700 18q.3 9 7.300 9t7.300-9q-2 3.500-7.300 3.500T12.700 18z" fill="#2b2027"/>',
    f: '<circle cx="20" cy="20" r="20" fill="#8a3550"/><path d="M10 33Q6 4 20 4t10 29z" fill="#4a2118"/><path d="M4 38q2-10 16-10t16 10v2H4z" fill="#17121b"/><path d="M16.500 23h7v6l-3.500 3-3.500-3z" fill="#d8ab92"/><ellipse cx="20" cy="17.500" rx="6.800" ry="8.500" fill="#f0d0ba"/><path d="M12.500 19q-.5-10 6-11.500 1 5 9 6.500V19q2-13-7.500-13.500T12.500 19z" fill="#4a2118"/><path d="M17.500 22q2.500 2 5 0-2.500-1-5 0z" fill="#9e1128"/>' };
  const faceSvg = f => `<svg class="face" viewBox="0 0 40 40" aria-hidden="true">${FACES[f === 'f' ? 'f' : 'm']}</svg>`;
  const faces = () => `<div class="faces" role="group" aria-label="Мъж или жена">${[['m', 'Мъж'], ['f', 'Жена']].map(([k, n]) => `<button type="button" data-face="${k}" aria-pressed="${k === face}">${faceSvg(k)}${n}</button>`).join('')}</div>`;
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-face]'); if (!b) return;
    face = b.dataset.face === 'f' ? 'f' : 'm'; try { localStorage.setItem(FACE, JSON.stringify(face)); } catch {}
    document.querySelectorAll('[data-face]').forEach(x => x.setAttribute('aria-pressed', x.dataset.face === face));
  });

  // ---------- случаен прякор ----------
  const LUCK = {
    m: [['Тъмен', 'Хитър', 'Луд', 'Стар', 'Нощен', 'Тих', 'Кървав', 'Железен', 'Черен', 'Дързък', 'Весел', 'Сънен', 'Гладен', 'Бърз'], ['гарван', 'вампир', 'рицар', 'крал', 'вълк', 'граф', 'монах', 'котарак', 'дявол', 'бухал', 'таралеж', 'прилеп', 'дракон', 'шут'], ['Хитър Петър', 'Дядо Коз', 'Сър Цакан', 'Баш майстора', 'Граф Пас', 'Капо Капо', 'Бай Вале', 'Цар Капо']],
    f: [['Тъмна', 'Хитра', 'Луда', 'Стара', 'Нощна', 'Тиха', 'Кървава', 'Желязна', 'Черна', 'Дръзка', 'Весела', 'Сънена', 'Гладна', 'Бърза'], ['вещица', 'лисица', 'кралица', 'сова', 'графиня', 'котка', 'врана', 'русалка', 'дама', 'вълчица', 'самодива', 'баница', 'змеица', 'луна'], ['Баба Коз', 'Леля Терца', 'Дама Пика', 'Кака Кварта', 'Баба Яга', 'Царица Капо', 'Лейди Пас', 'Мис Белот']] };
  function luck() {
    const [a, b, whole] = LUCK[face], one = l => l[Math.random() * l.length | 0]; let n = '';
    do n = Math.random() < .2 ? one(whole) : one(a) + ' ' + one(b); while (n.length > 14 || n === nickname());
    return n;
  }
  /** Полето за прякор с бутон за случаен. id: 'name' в игрите, 'nick' на главната страница. */
  const nameBox = (id = 'name') => `<div class="nickbox"><label class="${id === 'nick' ? 'nick' : ''}">Твоят прякор<input type="text" id="${id}" maxlength="14" autocomplete="nickname" ${id === 'nick' ? 'enterkeyhint="done" ' : ''}placeholder="Измисли си прякор" value="${esc(nickname())}"></label><button type="button" class="luckb" data-luck="${id}" aria-label="Случаен прякор" title="Случаен прякор"><svg viewBox="0 0 28 28" aria-hidden="true"><rect x="3" y="3" width="22" height="22" rx="4" fill="none" stroke="currentColor" stroke-width="2.200"/><g fill="currentColor"><circle cx="9" cy="9" r="2.200"/><circle cx="19" cy="9" r="2.200"/><circle cx="14" cy="14" r="2.200"/><circle cx="9" cy="19" r="2.200"/><circle cx="19" cy="19" r="2.200"/></g></svg></button></div>`;
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-luck]'), i = b && document.getElementById(b.dataset.luck); if (!i) return;
    i.value = luck(); i.dispatchEvent(new Event('input', { bubbles: true }));
  });

  // Пази се още при писане, за да не се загуби, ако човек смени играта.
  document.addEventListener('input', e => { if (e.target.id === 'nick' || e.target.id === 'name') nickname(e.target.value); });
  document.addEventListener('keydown', e => { if (e.target.id === 'nick' && e.key === 'Enter') e.target.blur(); });

  // ---------- витражи ----------
  const LEAD = '#07050a', ARCH = 'M10 262V122C10 64 58 28 100 6c42 22 90 58 90 116v140z';
  /** Стъклени парчета в кръгове около (x, y), всяко със случаен, но винаги един и същ цвят. */
  function panes(cs, x, y, seed) {
    let r = seed; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, R = [0, 34, 72, 116, 170, 260]; let o = '';
    for (let k = 1; k < R.length - 1; k++) {
      const n = 8 + k * 3, off = k % 2 / 2;
      for (let i = 0; i < n; i++) {
        const q = (d, t) => `${(x + d * Math.cos(t)).toFixed(1)} ${(y + d * Math.sin(t)).toFixed(1)}`, a = (i + off) * 2 * Math.PI / n, b = (i + 1 + off) * 2 * Math.PI / n;
        o += `<path d="M${q(R[k], a)}L${q(R[k + 1], a)} ${q(R[k + 1], b)} ${q(R[k], b)}z" fill="${cs[rnd() * cs.length | 0]}"/>`;
      }
    }
    return `<g stroke="${LEAD}" stroke-width="2.400" stroke-linejoin="round">${o}</g>`;
  }
  /** Прозорец с остър връх. g.glass: цветове на стъклото; g.art: рисунката вътре, в поле 200×262. */
  function windowSvg(g) {
    const [x, y] = g.at || [100, 140], id = 'w-' + g.id;
    return `<svg viewBox="0 0 200 268" aria-hidden="true"><defs><clipPath id="${id}"><path d="${ARCH}"/></clipPath><radialGradient id="${id}l" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="150"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".45" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></radialGradient></defs>
      <g clip-path="url(#${id})"><path d="M0 0h200v268H0z" fill="${LEAD}"/>${g.glass ? panes(g.glass, x, y, g.id.length * 977 + g.id.charCodeAt(0)) : ''}<path d="M0 0h200v268H0z" fill="url(#${id}l)"/>${g.art}</g>
      <path d="${ARCH}" fill="none" stroke="#1b1622" stroke-width="13"/><path d="${ARCH}" fill="none" stroke="#6a6175" stroke-width="2" transform="translate(100 134) scale(1.055 1.035) translate(-100 -134)"/><path d="${ARCH}" fill="none" stroke="#4a4254" stroke-width="2.500" transform="translate(100 134) scale(.945 .96) translate(-100 -134)"/><path d="M0 256h200v12H0z" fill="#2a2432"/><path d="M0 256h200v2.500H0z" fill="#6a6175"/></svg>`;
  }
  const candle = `<svg class="candle" viewBox="0 0 40 190" aria-hidden="true"><g class="fl"><ellipse cx="20" cy="30" rx="20" ry="28" fill="#dba84a" opacity=".16"/><path d="M20 4q12 18 7 28-3 7-7 7t-7-7Q8 22 20 4z" fill="#f0b95a"/><path d="M20 18q6 9 3 15-3 4-6 0-3-6 3-15z" fill="#fff3d2"/></g><path d="M19 38h2v8h-2z" fill="#17121b"/><path d="M12 46q8-4 16 0v64H12z" fill="#d9ccb4"/><path d="M20 44q5 0 8 2v64h-8z" fill="#a99c87"/><path d="M12 52q3 12 0 22l-3-3q2-10 3-19z" fill="#d9ccb4"/><path d="M4 108h32l-5 9H9zM17 117h6v46h-6zM12 134h16v5H12zM6 172q14-14 28 0v6H6z" fill="#2f2937"/><path d="M20 108h16l-5 9H20zM20 117h3v46h-3zM20 134h8v5h-8zM20 165q8 0 14 7v6H20z" fill="#1a1520"/></svg>`;
  /** Розетката над заглавието. */
  const rose = (() => {
    const q = (r, t) => `${(200 + r * Math.cos(t)).toFixed(1)} ${(200 + r * Math.sin(t)).toFixed(1)}`, T = Math.PI * 2; let o = '';
    for (let i = 0; i < 12; i++) {
      const a = i * T / 12, m = a + T / 24, b = a + T / 12;
      o += `<path d="M${q(58, a)}L${q(120, a)}Q${q(168, m)} ${q(120, b)}L${q(58, b)}z" fill="${['#5e0d1e', '#2a2142', '#1d3b3c'][i % 3]}"/><circle cx="${q(163, a).split(' ')[0]}" cy="${q(163, a).split(' ')[1]}" r="20" fill="${['#7a1226', '#3a2c5a'][i % 2]}"/><path d="M200 200L${q(58, a)} ${q(58, b)}z" fill="${i % 2 ? '#9e1128' : '#4b1430'}"/>`;
    }
    return `<svg class="rose" viewBox="0 0 400 400" aria-hidden="true"><circle cx="200" cy="200" r="196" fill="#15111b"/><g stroke="${LEAD}" stroke-width="5">${o}</g><circle cx="200" cy="200" r="20" fill="#dba84a" stroke="${LEAD}" stroke-width="5"/><g fill="none" stroke="#57505f" stroke-width="3"><circle cx="200" cy="200" r="195"/><circle cx="200" cy="200" r="186"/></g></svg>`;
  })();
  const bat = 'M50 20q-4-9-9-10l1 6q-4-3-9 1Q20 6 0 12q14 4 15 15 9-4 15 4 8-6 14 1l6 9 6-9q6-7 14-1 6-8 15-4 1-11 15-15Q80 6 67 17q-5-4-9-1l1-6q-5 1-9 10z';
  const bats = [[8, 60, 34, -8], [80, 34, 46, 10], [86, 118, 24, -14]].map(([l, t, w, r]) => `<svg class="bat" style="left:${l}%;top:${t}px;width:${w}px;rotate:${r}deg" viewBox="0 0 100 44" aria-hidden="true"><path d="${bat}" fill="#050308"/></svg>`).join('');

  function tile(g) {
    let on = false; try { on = localStorage.getItem(g.id + '.save') !== null; } catch {}
    const open = g.files && g.files.length, cls = `game-tile ${g.big ? 'big' : ''}`, side = g.big ? candle : '';
    const body = `<div class="win">${side}${windowSvg(g)}${side}</div><h2>${g.name}</h2><p>${g.text}</p><span class="${open ? 'go' : 'soon'}">${!open ? 'Очаквай скоро' : on ? 'Продължи' : 'Играй'}</span>`;
    return open ? `<a class="${cls}" style="--c:${g.color}" href="#${g.id}">${body}</a>` : `<section class="${cls}" style="--c:${g.color}">${body}</section>`;
  }
  function shelf() {
    document.body.className = 'hub'; document.title = 'GameHub'; theme.content = '#0b090f';
    app.innerHTML = `<div class="shelf"><header>${rose}${bats}<claude-share></claude-share><h1>GameHub</h1></header>${nameBox('nick')}${faces()}${Stats.button}<div class="tiles">${GAMES.map(tile).join('')}</div></div>`;
  }
  // Файловете на играта се теглят наведнъж, но се изпълняват подред. Щом сме на началната страница, всички игри се зареждат предварително и се отварят веднага.
  const got = new Set, busy = {};
  const script = src => got.has(src) ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.async = false; s.src = src; s.onload = () => { got.add(src); ok(); }; s.onerror = () => { s.remove(); no(); }; document.body.append(s); });
  const style = g => links[g.id] ? Promise.resolve() : new Promise((ok, no) => {
    // media „not all“: стиловете не важат, докато играта не се отвори.
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.media = 'not all'; l.href = g.css; l.onload = () => { l.onload = null; l.disabled = true; l.media = 'all'; links[g.id] = l; ok(); }; l.onerror = () => { l.remove(); no(); }; document.head.append(l);
  });
  const fetchGame = g => busy[g.id] ||= Promise.all([style(g), ...g.files.map(script)]).then(() => { if (!mods[g.id]) throw 0; }).catch(e => { delete busy[g.id]; throw e; });
  /** Зарежда предварително останалите игри, една след друга. */
  async function ahead() { for (const g of GAMES) if (g.files && g.files.length && !mods[g.id]) try { await fetchGame(g); } catch {} }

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
      try { await fetchGame(g); }
      catch { if (my === going) app.innerHTML = '<div class="load"><p>Играта не се зареди. Провери интернета и презареди страницата.</p><a href="#">Всички игри</a></div>'; return; }
      if (my !== going) return;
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
    /** Стрелка към всички игри за горния ляв ъгъл на играта. Игра без приятели се запазва сама (виж unmount). */
    back: '<a class="goback" href="#" aria-label="Назад към всички игри" title="Всички игри"><svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 13H5M12 5.500L4.500 13l7.500 7.500"/></svg></a>',
    /** Прякорът на играча, общ за всички игри: nick() го чете ('' = няма), nick(n) го сменя. */
    nick: nickname,
    /** Лицето на играча: 'm' или 'f'. faces() е изборът до прякора, faceSvg(f) е иконата. */
    face: () => face, faces, faceSvg,
    /** Полето за прякор с бутон за случаен прякор. */
    nameBox,
    /** Прякор, който никой от seats няма: вторият „Иван“ на масата става „Иван 2“. */
    unique(n, seats) { let r = n; for (let k = 2; seats.some(x => x.n && x.n.toLowerCase() === r.toLowerCase()); k++) r = n.slice(0, 11).trim() + ' ' + k; return r; },
    /** Запазена игра продължава с новия прякор, освен ако двама играят на едно устройство. */
    rename(seats) { const m = seats.filter(x => x.k === 'me'); if (m.length === 1 && nickname()) m[0].n = Hub.unique(nickname(), seats.filter(x => x !== m[0])); },
    /** Помощници за витража: боя и цяла карта. */
    lead: LEAD,
    suit: (s, x, y, w, f) => `<path transform="translate(${x} ${y}) scale(${w / 32}) translate(-16 -16)" d="${Cards.SUIT[s]}" fill="${f}"/>`,
    card: (c, x, y, w, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="${-w / 2 - 2}" y="${-w * .75 - 2}" width="${w + 4}" height="${w * 1.5 + 4}" rx="6" fill="${LEAD}"/><rect x="${-w / 2}" y="${-w * .75}" width="${w}" height="${w * 1.5}" rx="5" fill="#e4d8c0"/>${Cards.svg(c).replace('<svg ', `<svg x="${-w / 2}" y="${-w * .75}" width="${w}" height="${w * 1.5}" font-family="Sofia Sans,sans-serif" font-weight="800" `)}</g>`,
    start() {
      addEventListener('hashchange', route); route();
      const soon = () => setTimeout(ahead, cur || location.hash.length > 1 ? 4000 : 500); if (document.readyState === 'complete') soon(); else addEventListener('load', soon);
      // Веднъж заредени, игрите с ботове работят и без интернет.
      if (Net.inClaude || !navigator.serviceWorker || (location.protocol !== 'https:' && !window.HUB_SW)) return;
      navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => setTimeout(() => GAMES.flatMap(g => g.files ? [g.css, `games/${g.id}/meta.js`, ...g.files] : []).forEach(f => fetch(f).catch(() => {})), 4000)).catch(() => {});
    }
  };
})();
