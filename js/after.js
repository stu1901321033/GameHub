/* След играта: статистика и „Още една“, общи за всички игри. Статистиката стои само на това устройство. */
(function () {
  const KEY = 'gamehub.stats', dlg = document.getElementById('dlg');
  const NAMES = { belot: 'Белот', varkolak: 'Върколак', tabla: 'Табла', santase: 'Сантасе', shah: 'Шах' }, LV = { easy: 'Лесни ботове', mid: 'Средни ботове', hard: 'Силни ботове', top: 'Майстори' };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), num = x => Math.max(0, Math.floor(+x) || 0);
  let mem = null;
  const load = () => { if (mem) return mem; try { mem = JSON.parse(localStorage.getItem(KEY)); } catch {} return mem = mem && typeof mem === 'object' && !Array.isArray(mem) ? mem : {}; };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = Math.imul(h, 33) ^ s.charCodeAt(i); return (h >>> 0).toString(36); };

  const Stats = {
    /** Записва завършена игра. key: какво я отличава (може да се вика много пъти за една и съща), res: 'w' | 'l' | 'd', vs: 'people' или нивото на ботовете. */
    add(game, key, res, vs) {
      const all = load(), g = all[game] ||= { w: 0, l: 0, d: 0, run: 0, best: 0, vs: {}, last: [] }, k = hash(JSON.stringify(key));
      if (!'wld'.includes(res) || g.last.includes(k)) return false;
      g.last = [k, ...g.last].slice(0, 6); g[res]++; g.run = res === 'w' ? g.run + 1 : res === 'l' ? 0 : g.run; g.best = Math.max(g.best, g.run);
      const v = g.vs[vs] ||= [0, 0, 0]; v['wld'.indexOf(res)]++; save(); return true;
    },
    all: load,
    clear() { mem = {}; save(); }
  };
  const vsName = k => k === 'people' ? 'С приятели' : LV[k] || `Бот ${k}`, rankOf = k => k === 'people' ? 1e9 : Object.keys(LV).indexOf(k) + 1 || +k || 0;
  function sheet() {
    const all = load(), ids = Object.keys(NAMES).filter(id => all[id]), games = n => n === 1 ? '1 игра' : n + ' игри';
    dlg.innerHTML = `<h2>Статистика</h2>${ids.length ? ids.map(id => {
      const g = all[id], [w, l, d] = [num(g.w), num(g.l), num(g.d)], n = w + l + d, p = n ? Math.round(100 * w / n) : 0;
      return `<section class="st"><h3>${NAMES[id]}</h3><p class="st-n"><b>${p}%</b> победи от ${games(n)}</p><i class="st-b" style="--p:${p}%"></i>
        <p>Победи ${w}, загуби ${l}${d ? `, равни ${d}` : ''}. Най-дълга серия победи: ${num(g.best)}${num(g.run) > 1 ? `, сега: ${num(g.run)}` : ''}.</p>
        <table><thead><tr><th></th><th>Победи</th><th>Загуби</th></tr></thead><tbody>${Object.keys(g.vs || {}).sort((a, b) => rankOf(a) - rankOf(b)).map(k => `<tr><td>${esc(vsName(k))}</td><td>${num(g.vs[k][0])}</td><td>${num(g.vs[k][1])}</td></tr>`).join('')}</tbody></table></section>`; }).join('')
      + '<p class="st-h">Броят се само игри, изиграни докрай. Пази се само на това устройство.</p>' : '<p>Още няма завършени игри. Изиграй една докрай и тя ще се появи тук.</p>'}
      <button class="st-go" data-stats="close">Затвори</button>${ids.length ? '<button class="st-x" data-stats="wipe">Изчисти статистиката</button>' : ''}`;
    if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-stats]'); if (!b) return; const k = b.dataset.stats;
    if (k === 'open' || k === 'no') sheet(); else if (k === 'close') dlg.close();
    else if (k === 'wipe') dlg.innerHTML = '<h2>Да изчистя ли всичко?</h2><p>Победите, загубите и сериите във всички игри се нулират. Това не може да се върне.</p><button class="st-go" data-stats="no">Не, остави ги</button><button class="st-x" data-stats="yes">Да, изчисти</button>';
    else if (k === 'yes') { Stats.clear(); sheet(); }
  });
  Stats.button = '<button class="st-open" data-stats="open">Статистика</button>';

  /** „Още една“: гостите я искат с едно докосване, домакинът я пуска веднага със същите хора и места. */
  const More = {
    /** При домакина, в началото на act. Връща true, ако действието е било това. */
    act(h, s, a, done) {
      if (!a || a.k !== 'more') return false;
      if (h.G && h.G.ph === 'over' && !(h.more ||= []).includes(s)) { h.more.push(s); done(); }
      return true;
    },
    /** За състоянието: кои места искат още една. Старите искания отпадат с новата игра. */
    list(h) { if (!h.G || h.G.ph !== 'over') h.more = []; return h.more && h.more.length ? h.more : undefined; },
    /** Бутоните в края. name(i) връща името на мястото. */
    html(v, host, my, name, label = 'Още една') {
      const l = Array.isArray(v.more) ? v.more.map(Number).filter(i => v.seats[i] && i !== my) : [], w = l.map(i => `<b>${esc(name(i))}</b>`).join(', '), t = l.length ? `<p role="status">${w} ${l.length > 1 ? 'искат' : 'иска'} още една.</p>` : '';
      if (host) return `${t}<button class="btn main" data-do="again">${label}</button>`;
      return `${t}${Array.isArray(v.more) && v.more.map(Number).includes(my) ? '<button class="btn main" disabled>Чакаме домакина…</button>' : `<button class="btn main" data-do="more">${label}</button>`}`;
    }
  };
  window.Stats = Stats; window.More = More;
})();
