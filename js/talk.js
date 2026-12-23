/* Бързи фрази и чат, общи за игрите. Домакинът пази разговора в себе си и го праща със състоянието; тук са ограниченията срещу спам,
   прозорецът и съобщенията, които изскачат за малко. Договорът с игрите е описан в AGENTS.md. */
(function () {
  const PHR = ['Здравей!', 'Добра игра!', 'Браво!', 'Голям късмет!', 'Хайде де, играй!', 'Ау, как боли!', 'Ха-ха-ха!', 'Наздраве!', 'Момент, идвам', 'Извинявай!', 'Благодаря!', 'Искаш ли още една?'];
  // Какво отговаря бот на бърза фраза. mate: ако е партньор на казалия я; foe: ако е противник; списък: всеки.
  const HI = ['Здравейте!', 'Успех на всички!'], CALM = ['Няма страшно!', 'Горе главата!'], SKILL = ['Това е майсторство!', 'Късметът е с мен!', 'Благодаря!'], SOON = ['Момент, мисля.', 'Спокойно, няма влак!'];
  const ANSWER = {
    'Здравей!': HI, 'Здравейте!': HI, 'Добра игра!': ['Благодаря!', 'И на теб!'], 'Браво!': ['Благодаря!', 'Ще видим накрая!'], 'Браво, партньоре!': { mate: ['Благодаря!', 'Отбор сме!'], foe: ['Рано е за радост!', 'Ще видим накрая!'] },
    'Много сте добри!': ['Благодаря!', 'Това е майсторство!'], 'Голям късмет!': SKILL, 'Стига с този късмет!': SKILL, 'Хайде де, играй!': SOON, 'Бързай малко!': SOON,
    'Ех, тази карта…': { mate: CALM, foe: ['Ха-ха-ха!', 'Късметът е с мен!'] }, 'Ау, как боли!': { mate: CALM, foe: ['Ха-ха-ха!', 'Горе главата!'] }, 'Ха-ха-ха!': { mate: ['Ха-ха-ха!'], foe: ['Рано е за радост!', 'Ще видим накрая!'] },
    'Наздраве!': ['Наздраве!'], 'Момент, идвам': ['Чакаме те!', 'Спокойно, няма влак!'], 'Извинявай!': CALM, 'Извинявай, партньоре!': { mate: CALM, foe: ['Ха-ха-ха!', 'Благодаря!'] },
    'Благодаря!': ['Няма защо!'], 'Искаш ли още една?': ['Разбира се!'] };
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

  const answers = (t, mate) => { const l = ANSWER[t] || []; return Array.isArray(l) ? l : mate ? l.mate : l.foe; };

  // ---------- домакин ----------
  const real = seats => seats.some(x => x.k === 'net');
  function put(h, seat, w, t, q) { const l = h.talk ||= []; l.push({ i: h.talkI = Math.max(Date.now(), (h.talkI || 0) + 1), n: seat.n, w, t, q: q ? 1 : undefined }); if (l.length > KEEP) l.shift(); }
  /** Приема { k: 'phr', x } или { k: 'txt', t } от място s. done(място, номер на фразата или null) праща новото състояние. Връща true, ако действието е било разговор. */
  function act(h, s, a, phr, done, mate) {
    if (!a || (a.k !== 'phr' && a.k !== 'txt')) return false;
    const seat = h.seats[s], q = a.k === 'phr', t = q ? phr[a.x] : tidy(a.t); if (!seat || !t || (!q && !real(h.seats))) return true;
    const w = seat.k === 'net' ? seat.u : 'me'; if (gate((h.rate ||= {})[w] ||= {}, t)) return true;
    put(h, seat, w, t, q); done(s, q ? +a.x : null);
    // Понякога някой бот отговаря на място. Ако фразата е за партньора, по-често отговаря той.
    const all = h.seats.map((x, i) => x.k === 'bot' ? i : -1).filter(i => i >= 0), bots = all.includes(mate) && /партньоре/.test(t) ? [mate, mate, ...all] : all;
    if (q && bots.length && Math.random() < .45) setTimeout(() => {
      const b = bots[Math.random() * bots.length | 0], l = answers(t, b === mate); if (h.dead || !l.length || !h.seats[b] || h.seats[b].k !== 'bot') return;
      const r = l[Math.random() * l.length | 0]; put(h, h.seats[b], 'bot', r, true); done(b, phr.indexOf(r));
    }, 1500 + Math.random() * 1500);
    return true;
  }

  // ---------- екран ----------
  let table = null, seen = 0, log = [], mine = {}, now = null, mute = false, feed = null, dock = null, open = '';
  try { mute = localStorage.getItem('gamehub.mute') === '1'; } catch {}
  const line = m => `<p class="${m.me ? 'me' : ''}"><b>${esc(m.n)}</b> ${esc(m.t)}</p>`;
  const lines = () => log.length ? log.map(line).join('') : '<p class="none">Още няма съобщения.</p>';
  /** Показва новите съобщения. id: коя маса, list: разговорът от домакина, me: 'me' или моето u; o: { send(действие), phr: фразите, skip: фразите се показват от играта }. */
  function show(id, list, me, o) {
    now = o;
    const first = table !== id; if (first) { table = id; seen = 0; log = []; document.body.classList.remove('talk-new'); }
    let fresh = false;
    for (const m of Array.isArray(list) ? list : []) {
      if (!(+m.i > seen)) continue; seen = +m.i; const own = m.w === me, e = { n: own ? 'Ти' : String(m.n || '').slice(0, 14), t: String(m.t || '').slice(0, LEN), me: own };
      if (mute && !own) continue;
      log.push(e); if (log.length > 60) log.shift(); fresh = true;
      if (!first && open !== 'chat' && !(o.skip && m.q)) pop(e);
    }
    if (!fresh) return;
    const box = document.getElementById('talk-log'); if (box) { box.innerHTML = lines(); box.scrollTop = 1e6; } else if (!first && !log[log.length - 1].me) document.body.classList.add('talk-new');
  }
  function pop(m) {
    if (!feed || !feed.isConnected) { feed = document.createElement('div'); feed.className = 'talk-feed'; feed.setAttribute('role', 'log'); document.body.append(feed); }
    const e = document.createElement('div'); e.innerHTML = line(m); const p = e.firstElementChild; feed.append(p); while (feed.children.length > 3) feed.firstElementChild.remove(); setTimeout(() => p.remove(), 5200);
  }
  // Панелът е под играта, а не прозорец върху нея: играта се свива с височината му и продължава да се вижда.
  const X = '<button class="talk-x" data-talk="close" aria-label="Затвори"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>';
  const size = new ResizeObserver(() => { if (dock) document.body.style.setProperty('--dock', dock.offsetHeight + 'px'); });
  /** Клавиатурата покрива долния край на екрана: панелът се качва над нея. */
  const lift = () => { if (dock) { const v = visualViewport; dock.style.bottom = v ? Math.max(0, innerHeight - v.height - v.offsetTop) + 'px' : 0; } };
  if (window.visualViewport) for (const t of ['resize', 'scroll']) visualViewport.addEventListener(t, lift);
  function close() { if (!dock) return; size.disconnect(); dock.remove(); dock = null; open = ''; document.body.classList.remove('talk-on'); document.body.style.removeProperty('--dock'); mark(); }
  const mark = () => document.querySelectorAll('.talkb').forEach(b => b.setAttribute('aria-expanded', b.dataset.x === open));
  function toggle(what) {
    if (open === what) return close(); close(); if (!now) return;
    open = what; dock = document.createElement('section'); dock.className = 'talk-dock ' + what; dock.setAttribute('aria-label', what === 'chat' ? 'Чат' : 'Бързи фрази');
    dock.innerHTML = what === 'chat' ? `<div class="talk-in">${X}<div class="talk-log" id="talk-log" role="log" aria-label="Чат">${lines()}</div><p class="talk-w" id="talk-w" role="status"></p>
        <div class="talk-row"><input type="text" id="talk-in" maxlength="${LEN}" autocomplete="off" enterkeyhint="send" placeholder="Напиши съобщение" aria-label="Съобщение до масата"><button class="talk-go" data-talk="send">Прати</button></div>
        <button class="talk-mute" data-talk="mute">${muteText()}</button></div>`
      : `<div class="talk-in">${X}<p class="talk-w" id="talk-w" role="status"></p><div class="talk-phr">${now.phr.map((t, i) => `<button data-talk="phr" data-x="${i}">${esc(t)}</button>`).join('')}</div></div>`;
    document.body.append(dock); document.body.classList.add('talk-on'); if (what === 'chat') document.body.classList.remove('talk-new'); size.observe(dock); lift(); mark();
    const b = document.getElementById('talk-log'); if (b) b.scrollTop = 1e6;
  }
  const muteText = () => mute ? 'Покажи съобщенията на другите' : 'Скрий съобщенията на другите';
  function say(a, t) {
    const ms = gate(mine, t, Date.now(), 200), w = document.getElementById('talk-w');
    if (ms) { if (w) w.textContent = `Не толкова бързо. Изчакай ${Math.ceil(ms / 1000)} сек.`; return false; }
    if (w) w.textContent = ''; now.send(a); return true;
  }
  const text = () => { const e = document.getElementById('talk-in'), t = tidy(e && e.value); if (t && say({ k: 'txt', t }, t)) e.value = ''; };
  // Бутонът „Прати“ не взема фокуса: ако клавиатурата е отворена, остава, ако не е, не се отваря.
  document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('.talk-go')) e.preventDefault(); });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-talk]'); if (!b || !now) return; const k = b.dataset.talk;
    if (k === 'open') toggle(b.dataset.x); else if (k === 'close') close(); else if (k === 'send') text();
    else if (k === 'phr') { if (say({ k: 'phr', x: +b.dataset.x }, now.phr[b.dataset.x])) close(); }
    else if (k === 'mute') { mute = !mute; try { localStorage.setItem('gamehub.mute', mute ? '1' : '0'); } catch {} b.textContent = muteText(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'talk-in' && now) { e.preventDefault(); text(); } });
  // Излизане от играта: бутоните ги няма, значи и панелът трябва да си отиде.
  setInterval(() => { if (dock && !document.querySelector('.talkb')) close(); }, 300);
  const btn = (x, label, path) => `<button class="talkb ${x}" data-talk="open" data-x="${x}" aria-expanded="${open === x}" aria-label="${label}" title="${label}"><svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${path}</svg></button>`;
  window.Talk = { answers, PHR, gate, tidy, act, show, close, real, muted: () => mute, list: h => (h.talk || []).slice(-KEEP),
    /** Бутоните до картите: фрази вляво, чат вдясно, само когато на масата има друг човек. Слагат се в блок с position:relative. */
    btns: seats => btn('phr', 'Бързи фрази', '<path d="M4 5h18v13H12l-5 4v-4H4z"/><path d="M14 7.500l-3.500 4.500h5L12 16" stroke-width="1.900"/>') + (real(seats) ? btn('chat', 'Чат', '<path d="M4 5h18v13H12l-5 4v-4H4z"/><path d="M9 10h8M9 13.500h5" stroke-width="1.900"/>') : '') };
})();
