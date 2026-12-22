/* Бързи фрази и чат, общи за игрите. Домакинът пази разговора в себе си и го праща със състоянието; тук са ограниченията срещу спам,
   прозорецът и съобщенията, които изскачат за малко. Договорът с игрите е описан в AGENTS.md. */
(function () {
  const PHR = ['Здравей!', 'Добра игра!', 'Браво!', 'Голям късмет!', 'Хайде де, играй!', 'Ау, как боли!', 'Ха-ха-ха!', 'Наздраве!', 'Момент, идвам', 'Извинявай!', 'Благодаря!', 'Искаш ли още една?'];
  const GAP = 2000, MANY = 5, SPAN = 20000, QUIET = 20000, SAME = 15000, LEN = 80, KEEP = 8;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const tidy = t => String(t ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').replace(/(.)\1{5,}/gu, '$1$1$1$1$1').trim().slice(0, LEN);

  /** Може ли да се прати text сега. Връща 0 и го записва, или колко милисекунди да изчака. m е паметта за един играч. */
  function gate(m, text, now = Date.now(), slack = 0) {
    m.at = (m.at || []).filter(t => now - t < SPAN);
    if (m.till > now) return m.till - now;
    if (m.last && now - m.last < GAP + slack) return GAP + slack - (now - m.last);
    if (m.text === text && now - m.last < SAME) return SAME - (now - m.last);
    if (m.at.length >= MANY) { m.till = now + QUIET; return QUIET; }
    m.at.push(now); m.last = now; m.text = text; return 0;
  }

  // ---------- домакин ----------
  const real = seats => seats.some(x => x.k === 'net');
  function put(h, seat, w, t, q) { const l = h.talk ||= []; l.push({ i: h.talkI = Math.max(Date.now(), (h.talkI || 0) + 1), n: seat.n, w, t, q: q ? 1 : undefined }); if (l.length > KEEP) l.shift(); }
  /** Приема { k: 'phr', x } или { k: 'txt', t } от място s. done(място, номер на фразата или null) праща новото състояние. Връща true, ако действието е било разговор. */
  function act(h, s, a, phr, done) {
    if (!a || (a.k !== 'phr' && a.k !== 'txt')) return false;
    const seat = h.seats[s], q = a.k === 'phr', t = q ? phr[a.x] : tidy(a.t); if (!seat || !t || (!q && !real(h.seats))) return true;
    const w = seat.k === 'net' ? seat.u : 'me'; if (gate((h.rate ||= {})[w] ||= {}, t)) return true;
    put(h, seat, w, t, q); done(s, q ? +a.x : null);
    // Понякога някой бот отговаря.
    const bots = h.seats.map((x, i) => x.k === 'bot' ? i : -1).filter(i => i >= 0);
    if (q && bots.length && Math.random() < .5) setTimeout(() => {
      const b = bots[Math.random() * bots.length | 0], x = Math.random() * phr.length | 0; if (h.dead || !h.seats[b] || h.seats[b].k !== 'bot') return;
      put(h, h.seats[b], 'bot', phr[x], true); done(b, x);
    }, 1500 + Math.random() * 1500);
    return true;
  }

  // ---------- екран ----------
  let table = null, seen = 0, log = [], mine = {}, now = null, mute = false, feed = null;
  try { mute = localStorage.getItem('gamehub.mute') === '1'; } catch {}
  const line = m => `<p class="${m.me ? 'me' : ''}"><b>${esc(m.n)}</b> ${esc(m.t)}</p>`;
  const lines = () => log.length ? log.map(line).join('') : '<p class="none">Още няма съобщения.</p>';
  /** Показва новите съобщения. id: коя маса, list: разговорът от домакина, me: 'me' или моето u; skip: фразите се показват от играта. */
  function show(id, list, me, skip) {
    const first = table !== id; if (first) { table = id; seen = 0; log = []; document.body.classList.remove('talk-new'); }
    let fresh = false;
    for (const m of Array.isArray(list) ? list : []) {
      if (!(+m.i > seen)) continue; seen = +m.i; const own = m.w === me, e = { n: own ? 'Ти' : String(m.n || '').slice(0, 14), t: String(m.t || '').slice(0, LEN), me: own };
      if (mute && !own) continue;
      log.push(e); if (log.length > 60) log.shift(); fresh = true;
      if (!first && !(skip && m.q)) pop(e);
    }
    if (!fresh) return;
    const box = document.getElementById('talk-log'); if (box) { box.innerHTML = lines(); box.scrollTop = 1e6; } else if (!first && !log[log.length - 1].me) document.body.classList.add('talk-new');
  }
  function pop(m) {
    if (!feed || !feed.isConnected) { feed = document.createElement('div'); feed.className = 'talk-feed'; feed.setAttribute('role', 'log'); document.body.append(feed); }
    const e = document.createElement('div'); e.innerHTML = line(m); const p = e.firstElementChild; feed.append(p); while (feed.children.length > 3) feed.firstElementChild.remove(); setTimeout(() => p.remove(), 5200);
  }
  /** Отваря прозореца. o: { open(html), close(), send(действие), phr, text } */
  function open(o) {
    now = o; document.body.classList.remove('talk-new');
    o.open(`<h2>Кажи на масата</h2>${o.text ? `<div class="talk-log" id="talk-log" role="log" aria-label="Чат">${lines()}</div><div class="talk-row"><input type="text" id="talk-in" maxlength="${LEN}" autocomplete="off" enterkeyhint="send" placeholder="Напиши съобщение" aria-label="Съобщение до масата"><button class="btn main" data-talk="send">Прати</button></div>` : ''}
      <p class="talk-w" id="talk-w" role="status"></p><div class="talk-phr">${o.phr.map((t, i) => `<button class="btn" data-talk="phr" data-x="${i}">${esc(t)}</button>`).join('')}</div>
      ${o.text ? `<button class="btn ghost" data-talk="mute">${mute ? 'Покажи съобщенията на другите' : 'Скрий съобщенията на другите'}</button>` : ''}<button class="btn ghost" data-talk="close">Затвори</button>`);
    const b = document.getElementById('talk-log'); if (b) b.scrollTop = 1e6;
  }
  function say(a, t) {
    const ms = gate(mine, t, Date.now(), 200), w = document.getElementById('talk-w');
    if (ms) { if (w) w.textContent = `Не толкова бързо. Изчакай ${Math.ceil(ms / 1000)} сек.`; return false; }
    if (w) w.textContent = ''; now.send(a); return true;
  }
  const text = () => { const e = document.getElementById('talk-in'), t = tidy(e && e.value); if (t && say({ k: 'txt', t }, t)) e.value = ''; if (e) e.focus(); };
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-talk]'); if (!b || !now) return; const k = b.dataset.talk;
    if (k === 'close') now.close(); else if (k === 'send') text();
    else if (k === 'phr') { if (say({ k: 'phr', x: +b.dataset.x }, now.phr[b.dataset.x])) now.close(); }
    else if (k === 'mute') { mute = !mute; try { localStorage.setItem('gamehub.mute', mute ? '1' : '0'); } catch {} b.textContent = mute ? 'Покажи съобщенията на другите' : 'Скрий съобщенията на другите'; }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'talk-in' && now) { e.preventDefault(); text(); } });
  window.Talk = { PHR, gate, tidy, act, show, open, real, muted: () => mute, list: h => (h.talk || []).slice(-KEEP),
    btn: '<button class="ic talkb" data-do="talk" aria-label="Фрази и чат" title="Фрази и чат"><svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h18v13H12l-5 4v-4H4z"/><path d="M9 10h8M9 13.500h5" stroke-linecap="round" stroke-width="1.800"/></svg></button>' };
})();
