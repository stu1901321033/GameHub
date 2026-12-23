/* Сантасе: екрани и водене на играта. */
(function () {
  const E = Santase, Bot = SantaseBot, K = Cards;
  let active = false;
  const app = document.getElementById('app'), dlg = document.getElementById('dlg');
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('santase.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { v === null ? localStorage.removeItem('santase.' + k) : localStorage.setItem('santase.' + k, JSON.stringify(v)); } catch {} }
  };
  // Самоличност за този раздел: след презареждане играчът си връща мястото.
  const uid = (() => { const n = Math.random().toString(36).slice(2, 12); try { return sessionStorage.santase ||= n; } catch { return n; } })();
  const clean = n => String(n ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 14);
  const BOTS = ['Бай Ганчо', 'Пенка', 'Митко', 'Стоянка', 'Васко', 'Радка'], TURN = 60000, NEXT = 25000, WARN = 20;
  const pts = n => n === 1 ? '1 точка' : n + ' точки';
  const me = { get name() { return clean(Hub.nick()) || 'Играч'; }, set name(n) { Hub.nick(n); }, level: ['easy', 'mid'].includes(store.get('level', '')) ? store.get('level') : 'hard', sound: store.get('sound', true) };
  let S = { at: 'home' }, host = null, link = null, view = null, prev = null, tables = [], joinCode = '', invited = false, lost = false, early = null;

  // ================= домакин =================
  class Host {
    constructor(multi, seats, G, code) { Object.assign(this, { multi, seats, G, code, ready: new Set(), seen: {}, net: null, dead: false }); }
    /** s: за кое място е състоянието; undefined = за всички наведнъж. */
    state(s) {
      const G = this.G, pub = {
        talk: Talk.list(this), more: More.list(this), code: this.code, multi: this.multi, ready: [...this.ready], t: G && this.slowV === G.v ? Date.now() - this.slowT : 0,
        seats: this.seats.map(x => ({ n: x.n, k: x.k, f: x.k === 'me' ? Hub.face() : x.k === 'bot' ? undefined : x.f, on: x.k !== 'net' || !!x.on, u: x.k === 'net' ? x.u : undefined, h: x.k === 'me' || undefined }))
      };
      if (G) {
        const { log, seen, known, talon, ...g } = G;
        // Точките се броят наум: никой не ги получава, докато раздаването не свърши.
        if (G.ph !== 'result' && G.ph !== 'over') delete g.pts;
        pub.G = { ...g, hist: g.hist.slice(-30), left: talon.length, up: talon[talon.length - 1], hands: s === undefined ? g.hands : g.hands.map((h, i) => i === s ? h : h.length) };
      }
      return JSON.parse(JSON.stringify(pub));
    }
    changed() {
      if (this.dead) return;
      const G = this.G;
      if (G && this.slowV !== G.v) { this.slowV = G.v; this.slowT = Date.now(); }
      store.set('save', G && G.ph !== 'over' ? { multi: this.multi, code: this.code, G, seats: this.seats.map(x => ({ ...x, on: false, pid: null })) } : null);
      show(JSON.parse(JSON.stringify(this.state(this.seats.findIndex(x => x.k === 'me'))))); // копие: иначе предишното състояние се променя заедно с новото
      if (this.net) this.net.publish(pid => this.state(pid === null ? undefined : this.seats.findIndex(x => x.pid === pid)));
      this.plan();
    }
    plan() {
      clearTimeout(this.timer);
      const G = this.G; if (!G) return;
      const later = (ms, f) => this.timer = setTimeout(() => { if (!this.dead) { f(); this.changed(); } }, Math.max(300, ms));
      if (G.ph === 'trick') return later(1300, () => E.collect(G));
      if (G.ph === 'result') { if (this.multi) later(NEXT - (Date.now() - this.slowT), () => { this.ready.clear(); E.next(G); }); return; }
      if (G.ph === 'claim') return later(1700, () => E.check(G));
      if (G.ph !== 'play') return;
      // Ботът брои наум и казва „Стигат ми“, щом реши, че има 66. На по-лесните нива се бърка (виж BLUR).
      if (!this.off || this.off.no !== G.no) this.off = { no: G.no, x: this.seats.map(x => x.k === 'bot' ? Bot.blur(me.level) : 0) };
      const full = this.seats.findIndex((x, i) => (x.k === 'bot' || (x.k === 'net' && !x.on)) && Bot.enough(G, i, x.k === 'bot' ? this.off.x[i] : 0));
      if (full >= 0) return later(1100, () => E.claim(G, full));
      const s = this.seats[G.turn], move = () => {
        const a = Bot.choose(G, G.turn, me.level);
        a.k === 'swap' ? E.swap(G, G.turn) : a.k === 'close' ? E.close(G, G.turn) : E.play(G, G.turn, a.x);
      };
      if (s.k === 'bot' || (s.k === 'net' && !s.on)) return later(G.say ? 2400 : G.did ? 1300 : 850, move); // обявата трябва да се види
      // Бавен играч онлайн: ходът се играе вместо него.
      if (this.multi) later(TURN - (Date.now() - this.slowT), move);
    }
    act(s, a) {
      if (Talk.act(this, s, a, Talk.PHR, () => this.changed()) || More.act(this, s, a, () => this.changed())) return;
      const G = this.G; if (!G || !a) return;
      if (a.k === 'next') { if (G.ph !== 'result' || a.no !== G.no) return; this.ready.add(s); return this.checkReady(); }
      // Казва се по всяко време, затова важи за раздаването, а не за точния ход.
      if (a.k === 'claim') { if (a.no === G.no && E.claim(G, s)) this.changed(); return; }
      if (a.v !== G.v) return;
      if (a.k === 'play' ? E.play(G, s, a.x) : a.k === 'swap' ? E.swap(G, s) : a.k === 'close' && E.close(G, s)) this.changed();
    }
    checkReady() {
      const wait = this.seats.some((x, i) => (x.k === 'me' || (x.k === 'net' && x.on)) && !this.ready.has(i));
      if (this.G && this.G.ph === 'result' && !wait) { this.ready.clear(); E.next(this.G); }
      this.changed();
    }
    onMsg(pid, m) {
      if (!m || typeof m !== 'object') return;
      const u = String(m.u || '').slice(0, 20), n = clean(m.n) || 'Играч', f = m.f === 'f' ? 'f' : 'm'; if (!u) return;
      let i = this.seats.findIndex(x => x.k === 'net' && x.u === u), dirty = false;
      if (i < 0) {
        i = this.seats.findIndex(x => x.k === 'net' && !x.on && (x.raw ?? x.n) === n);
        if (i < 0) i = this.seats.findIndex(x => x.k === (this.G ? 'bot' : 'free'));
        if (i < 0) return;
        this.seats[i] = { k: 'net', u, n, pid, on: true }; dirty = true;
      }
      const s = this.seats[i];
      if (!s.on || s.pid !== pid || s.raw !== n || s.f !== f) { Object.assign(s, { on: true, pid, f, raw: n, n: Hub.unique(n, this.seats.filter(x => x !== s)) }); dirty = true; }
      if (dirty) this.changed();
      if (m.a && typeof m.a === 'object' && m.a.id !== this.seen[u]) { this.seen[u] = m.a.id; this.act(i, m.a); }
    }
    onLeave(pid) {
      const i = this.seats.findIndex(x => x.k === 'net' && x.pid === pid); if (i < 0) return;
      if (this.G) this.seats[i].on = false; else this.seats[i] = { k: 'free' };
      if (this.G && this.G.ph === 'result') this.checkReady(); else this.changed();
    }
    start() {
      this.seats = this.seats.map(x => x.k === 'free' ? { k: 'bot', n: BOTS[Math.floor(Math.random() * BOTS.length)] } : x);
      this.ready.clear(); this.G = E.create(11); this.changed();
    }
    close() { this.dead = true; clearTimeout(this.timer); if (this.net) this.net.close(); }
  }

  // ================= действия =================
  let actN = 0;
  function send(a) {
    if (host) return host.act(host.seats.findIndex(x => x.k === 'me'), a);
    if (link) link.publish({ u: uid, f: Hub.face(), n: me.name, a: { ...a, id: uid + Date.now().toString(36) + ++actN } });
  }
  const myName = () => { me.name = clean(document.getElementById('name')?.value ?? me.name) || 'Играч'; return me.name; };
  function solo() { host = new Host(false, [{ k: 'me', n: myName() }, { k: 'free' }], null, ''); S = { at: 'game' }; host.start(); }
  const newCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
  async function openTable(saved) {
    const code = saved ? saved.code : newCode(); if (!saved) myName();
    const h = new Host(true, saved ? saved.seats : [{ k: 'me', n: me.name }, { k: 'free' }], saved ? saved.G : null, code);
    S = { at: 'wait', t: 'Отваряне на масата…' }; const my = S; draw();
    try {
      const net = await Net.host('santase-' + code, { onMsg: (p, m) => h.onMsg(p, m), onLeave: p => h.onLeave(p) });
      if (S !== my) { h.dead = true; return net.close(); }
      h.net = net; host = h; S = { at: 'game' }; h.changed(); wake();
    } catch (e) { h.dead = true; fail(e, my); }
  }
  async function join(code) {
    code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) { S = { at: 'home', err: 'Кодът е от 5 букви и цифри.' }; return draw(); }
    myName(); joinCode = code; early = null; S = { at: 'wait', t: `Свързване с маса ${code}…` }; const my = S; draw();
    try {
      const l = await Net.join('santase-' + code, {
        onState: s => { if (S.at === 'game') { lost = false; show(s); } else early = s; },
        onLost: () => { lost = true; draw(); },
        onClosed: () => { if (link || S === my) { leave(); joinCode = ''; S = { at: 'home', err: 'Домакинът затвори масата.' }; draw(); } },
        onWait: () => { if (S === my) { S.t = `Търся маса ${code}. Домакинът трябва да е отворил играта…`; draw(); } }
      });
      if (S !== my) return l.close();
      link = l; lost = false; S = { at: 'game' }; view = null; Hub.setHash('santase-' + code); link.publish({ u: uid, f: Hub.face(), n: me.name });
      if (early) { show(early); early = null; } else draw();
      wake();
    } catch (e) { fail(e, my); }
  }
  function fail(e, my) {
    if (S !== my) return; const t = e && (e.type || e.message);
    S = { at: 'home', err: t === 'peer-unavailable' ? 'Няма маса с този код. Провери го, а домакинът да държи играта отворена.'
      : t === 'noroom' ? 'Играта с приятел иска да влезеш в Claude и да си поканен в страницата.' : 'Връзката не се получи. Провери интернета и опитай пак.' };
    draw();
  }
  function shut() { dlgFor = ''; dlg.close(); }
  function leave() {
    if (host) { host.close(); store.set('save', null); } if (link) link.close();
    host = link = view = prev = early = null; lost = invited = false; S = { at: 'home' }; shut(); Hub.setHash('santase'); draw();
  }
  const wake = async () => { try { await navigator.wakeLock.request('screen'); } catch {} };
  document.addEventListener('visibilitychange', () => { if (active && !document.hidden && (link || host?.multi)) wake(); });

  // ================= рисуване =================
  const seg = (k, opts, v) => `<span class="seg">${opts.map(([x, t]) => `<button type="button" data-do="${k}" data-x="${x}" aria-pressed="${x === v}">${t}</button>`).join('')}</span>`;
  const backs = () => `<div class="backs" role="group" aria-label="Гръб на картите">${Backs.LIST.map(b => `<button type="button" data-do="back" data-x="${b.id}" aria-pressed="${b.id === Backs.get()}"><i class="bk-${b.id}"></i>${b.name}</button>`).join('')}</div>`;
  const poster = x => `<div class="poster"><div class="top"><a class="link" href="#">Всички игри</a><button class="link" data-do="rules">Правила</button></div><h1>Сантасе</h1>${x}</div>`;
  const nameBox = () => `${Hub.nameBox()}${Hub.faces()}`;
  const err = () => S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : '';
  function home() {
    if (invited) return `<section class="home">${poster(`<p style="margin-top:22px;font-weight:700;font-size:19px">Канят те на маса</p><p class="code">${esc(joinCode)}</p>`)}<div class="panel">${err()}${nameBox()}<button class="btn main" data-do="accept">Седни на масата</button><button class="btn ghost" data-do="decline">Към сантасето</button></div></section>`;
    const sv = store.get('save', null);
    return `<section class="home">${poster(`<div class="duo2" aria-hidden="true"><div class="card">${K.svg(21)}</div><div class="card">${K.svg(22)}</div></div>`)}
      <div class="panel">${err()}${nameBox()}
      ${sv && sv.G ? `<button class="btn main" data-do="resume">Продължи играта (${+sv.G.sc[0]} : ${+sv.G.sc[1]})</button>` : ''}
      <button class="btn ${sv ? '' : 'main'}" data-do="solo">Играй с бот</button>
      <button class="btn" data-do="open">Направи маса за приятел</button>
      <div class="row"><input type="text" id="code" aria-label="Код на маса" placeholder="Код на маса" maxlength="5" autocapitalize="characters" autocomplete="off" value="${esc(joinCode)}"><button class="btn" data-do="join">Влез</button></div>
      ${tables.map(t => `<button class="btn" data-do="table" data-x="${esc(t.code)}">Седни при ${esc(clean(t.name))}</button>`).join('')}
      <div class="opt">Бот ${seg('level', [['easy', 'Лесен'], ['mid', 'Среден'], ['hard', 'Силен']], me.level)}</div>${backs()}</div></section>`;
  }
  const wait = () => `<section class="home">${poster(`<p style="margin-top:22px;font-weight:700" role="status">${esc(S.t)}</p>`)}<div class="panel"><button class="btn" data-do="leave">Отказ</button></div></section>`;
  const mySeat = v => v.seats.findIndex(s => host ? s.k === 'me' : s.u === uid);
  const name = (v, i) => clean(v.seats[i].n) || 'Играч';
  function lobby(v) {
    const my = mySeat(v), full = v.seats.every(s => s.k !== 'free');
    return `<section class="lobby"><div class="edge"></div><div class="panel"><p>Код на масата</p><p class="code">${esc(v.code)}</p>
      ${Net.inClaude ? '<p class="hint">Приятелят ти отваря същата страница и пише кода. Трябва да има профил в Claude и да е поканен от бутона за споделяне.</p><claude-share></claude-share>'
        : `${navigator.share ? '<button class="btn main" data-do="share">Покани приятел</button>' : ''}<button class="btn" data-do="copy">Копирай линк</button>`}
      <div class="seats">${v.seats.map((s, i) => `<div class="seat ${s.k === 'free' ? 'free' : i === my ? 'me' : ''}"><b>${s.k === 'free' ? 'Свободно' : esc(name(v, i))}</b><small>${s.k === 'free' ? 'Чака се приятел' : i === my ? 'Ти' : s.h ? 'Домакин' : 'На масата'}</small></div>`).join('')}</div>
      ${host ? '<p class="hint">Дръж играта отворена, докато играете: тя се води от твоето устройство.</p>' : ''}
      <div class="two"><button class="btn ghost" data-do="leave">Излез</button>${host ? `<button class="btn main" data-do="start">${full ? 'Започни' : 'Започни с бот'}</button>` : '<p class="hint" role="status">Домакинът ще започне играта.</p>'}</div></div></section>`;
  }

  function table(v) {
    const G = v.G, my = mySeat(v), him = 1 - my, hand = G.hands[my], mine = G.ph === 'play' && G.turn === my && !lost, led = G.trick[0]?.c;
    const old = prev && prev.G && prev.G.no === G.no ? prev.G : null, oldHand = old && Array.isArray(old.hands[my]) ? old.hands[my] : null;
    const hard = G.closed !== null || !G.left, can = mine ? E.legal(hand, led, G.trump, hard) : [];
    // За проверките за смяна и затваряне е нужен само броят карти в талона.
    const T = { ...G, talon: Array(G.left) }, swap = mine && E.canSwap(T, my), close = mine && E.canAct(T, my);
    const say = i => G.say && G.say.s === i ? `<span class="say call">${G.say.m}! ${K.suitSvg(G.say.u ?? G.trump)}</span>` : G.did && G.did.s === i ? `<span class="say">${G.did.k === 'swap' ? 'Смених деветката' : G.did.k === 'claim' ? 'Стигат ми!' : 'Затварям!'}</span>` : '';
    const w = G.ph === 'trick' ? G.turn : -1, win = x => x.s === w;
    // Обявените 20 и 40 стоят до края на раздаването.
    const calls = i => `<span class="cls">${(G.calls || []).filter(c => +c[0] === i).map(c => `<b aria-label="Обява ${+c[1]}">${+c[1]}${K.suitSvg(+c[2] & 3)}</b>`).join('')}</span>`;
    let msg = '', you = false;
    if (lost) msg = 'Връзката с домакина прекъсна. Свързвам пак…';
    else if (G.ph === 'trick') msg = w === my ? 'Ръката е твоя' : `Взема ${name(v, w)}`;
    else if (G.ph === 'claim') msg = 'Броим картите…';
    else if (mine) { you = true; msg = led === undefined ? !G.n && hand.some(c => E.marriage(hand, c, G.trump, 1)) ? 'Води. 20 и 40 важат от втората ръка' : 'Твой ред е, води' : hard ? 'Твой ред е, отговори на боята' : 'Твой ред е'; }
    else if (G.ph === 'play') msg = `На ход е ${name(v, G.turn)}`;
    const ORDER = Cards.order(hand, G.trump), sorted = Hand.arrange(`santase.${v.code}.${G.no}`, hand.slice().sort((a, b) => ORDER.indexOf(E.suit(a)) - ORDER.indexOf(E.suit(b)) || E.power(b) - E.power(a)), draw);
    const on = i => (G.ph === 'play' && G.turn === i ? 'on ' : '') + (v.seats[i].on ? '' : 'off'), n = Array.isArray(G.hands[him]) ? G.hands[him].length : G.hands[him];
    return `<section class="game"><header class="bar">${Hub.back}<button class="m" data-do="score" aria-label="Резултат: ти ${G.sc[my]}, противникът ${G.sc[him]}"><b>${G.sc[my]} : ${G.sc[him]}</b></button>
      <div class="t">Коз ${K.suitSvg(G.trump)}</div>
      ${G.last ? '<button class="ic" data-do="last" aria-label="Последна ръка"><svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.200"><rect x="3" y="7" width="11" height="16" rx="2"/><path d="M9 4l10 2.500-3 14"/></svg></button>' : ''}
      <button class="ic" data-do="menu" aria-label="Меню"><svg width="26" height="26" viewBox="0 0 26 26" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"><path d="M4 7h18M4 13h18M4 19h18"/></svg></button></header>
      <div class="who ${on(him)}"><span class="nm">${v.seats[him].f ? Hub.faceSvg(v.seats[him].f) : ''}${esc(name(v, him))}</span><span class="pt">${v.seats[him].on ? '' : 'няма връзка'}</span>${calls(him)}<span class="fanb" aria-hidden="true">${'<i class="bk"></i>'.repeat(n)}</span>${say(him)}</div>
      <div class="felt">${tog('sound', 'Звук', me.sound, 'corner')}<div class="tal ${G.closed !== null ? 'shut' : ''}">${G.left ? `${G.left > 1 ? '<i class="bk"></i>' : ''}${G.closed !== null ? '<i class="bk up"></i>' : `<div class="card up" role="img" aria-label="Открит коз: ${K.label(G.up)}">${K.svg(G.up)}</div>`}${G.closed === null ? `<span class="n" aria-label="Карти в талона">${G.left}</span>` : ''}` : ''}<p>${G.closed !== null ? `Затворил: ${G.closed === my ? 'ти' : esc(name(v, G.closed))}` : G.left ? '' : 'Талонът свърши'}</p></div>
      ${G.trick.map(x => `<div class="tr ${x.s === my ? 'i' : 'o'} ${win(x) ? 'win' : ''} ${old && old.trick.some(y => y.c === x.c) ? '' : 'new'}" role="img" aria-label="${esc(name(v, x.s))}: ${K.label(x.c)}"><div class="card">${K.svg(x.c)}</div></div>`).join('')}</div>
      <footer class="foot"><div class="who ${on(my)}"><span class="nm">${Hub.faceSvg(Hub.face())}Ти</span>${calls(my)}${G.ph === 'play' || G.ph === 'trick' ? '<button class="enough" data-do="claim66">Стигат ми!</button>' : ''}${say(my)}<span class="acts">${swap ? '<button data-do="swap" aria-label="Смени деветката">Смени 9</button>' : ''}${close ? '<button data-do="close66">Затвори</button>' : ''}</span></div>
      <div class="mr">${Talk.btns(v.seats)}${Hand.btn()}<p class="msg ${you ? 'you' : ''}" role="status">${esc(msg)}<span id="tick"></span></p></div>
      <div class="cards ${old ? '' : 'in'}">${sorted.map((c, i) => { const m = mine && led === undefined ? E.marriage(hand, c, G.trump, G.n) : 0; return `<div class="slot ${oldHand && !oldHand.includes(c) ? 'nw' : ''}" style="--i:${i}">${m ? `<em>${m}</em>` : ''}<button class="card ${mine ? can.includes(c) ? 'can' : 'no' : ''}" data-do="play" data-x="${c}" ${can.includes(c) ? '' : 'disabled'} aria-label="${K.label(c)}${m ? ', обява ' + m : ''}">${K.svg(c)}</button></div>`; }).join('')}</div></footer></section>`;
  }

  let turnV = -1, turnAt = 0, last = '', dlgFor = '';
  /** Голям надпис с обявата в средата. Стои извън играта, за да не изчезне, когато другият играе. */
  function callout(v, c) {
    document.querySelector('.callout')?.remove(); const e = document.createElement('div'), my = +c[0] === mySeat(v), m = +c[1] === 40 ? 40 : 20;
    e.className = `callout ${m === 40 ? 'big' : ''}`; e.setAttribute('role', 'status'); e.innerHTML = `<small>${my ? 'Ти казваш' : esc(name(v, +c[0])) + ' казва'}</small><b>${m}!</b><span>${K.suitSvg(+c[2] & 3)}</span>`;
    document.body.append(e); setTimeout(() => e.remove(), 2300);
    voice(((my ? Hub.face() : v.seats[+c[0]].f) === 'f' ? 'f' : 'm') + m);
  }
  function show(v) {
    prev = view; view = v; const G = v.G, P = prev && prev.G;
    if (G && P && active && P.no === G.no && (G.calls || []).length > (P.calls || []).length) callout(v, G.calls[G.calls.length - 1]);
    if (G && G.v !== turnV) { turnV = G.v; turnAt = Date.now() - (+v.t || 0); }
    if (G && P && G.v !== P.v && active) { const my = mySeat(v); const took = P.ph === 'trick' && G.ph !== 'trick'; if (G.trick.length > P.trick.length) sound('card'); if (took) sound('take'); if (G.ph === 'claim') sound((G.did.s === my ? Hub.face() : v.seats[G.did.s].f) === 'f' ? 'f' : 'm'); if (G.ph === 'play' && G.turn === my && !(P.ph === 'play' && P.turn === my)) sound('turn', took ? .35 : .12); }
    if (G && G.ph === 'over' && active && mySeat(v) >= 0) { const my = mySeat(v); Stats.add('santase', [v.code, G.no, G.sc, G.hist], G.sc[my] > G.sc[1 - my] ? 'w' : 'l', Talk.real(v.seats) ? 'people' : me.level); }
    draw(); tick(); if (active) Talk.show(v.code || 'santase', v.talk, host ? 'me' : uid, { send, phr: Talk.PHR });
  }
  function tick() {
    const e = document.getElementById('tick'), G = view && view.G; if (!e || !G) return;
    const s = view.seats[G.turn], left = Math.ceil((TURN - (Date.now() - turnAt)) / 1000);
    e.textContent = view.multi && !lost && s.k !== 'bot' && s.on && G.ph === 'play' && left <= WARN ? ` · ${Math.max(0, left)} сек` : '';
  }
  setInterval(() => { if (active) tick(); }, 500);
  // Записи в audio/cards.mp3: начало и дължина в секунди. Същите звуци като в белота.
  const CLIP = { card: [0.12, 0.204], take: [0.524, 0.317], turn: [1.041, 0.277], m: [1.518, 0.677], f: [2.396, 0.687] };
  const file = fetch('games/santase/audio/cards.mp3').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  let audio, clips;
  /** Браузърът пуска звук чак след докосване. */
  function unlock() {
    try {
      if (!audio) { audio = new (window.AudioContext || window.webkitAudioContext)(); file.then(b => b && audio.decodeAudioData(b, x => { clips = x; }, () => {})); }
      if (audio.state !== 'running') audio.resume();
    } catch {}
  }
  function sound(k, at = 0) {
    if (!me.sound || !clips || audio.state !== 'running') return;
    const c = CLIP[k], n = audio.createBufferSource(); n.buffer = clips; n.playbackRate.value = k === 'card' ? .94 + Math.random() * .12 : 1;
    n.connect(audio.destination); n.start(audio.currentTime + at, Math.max(0, c[0] - .01), c[1] + .08);
  }
  // Обявите на глас: мъж, после жена.
  const CALL = { m20: [0.1, 0.539], m40: [0.889, 0.847], f20: [1.986, 0.483], f40: [2.719, 0.887] }; let spoken = null;
  function voice(k) {
    if (!me.sound || !audio || audio.state !== 'running') return;
    spoken ||= fetch('games/santase/audio/call.mp3').then(r => r.arrayBuffer()).then(b => audio.decodeAudioData(b)).catch(() => spoken = null);
    spoken.then(b => { if (!b || !active) return; const n = audio.createBufferSource(); n.buffer = b; n.connect(audio.destination); n.start(0, CALL[k][0] - .01, CALL[k][1] + .08); });
  }
  function draw() {
    if (!active) return;
    let html;
    if (S.at === 'home') html = home();
    else if (S.at === 'wait') html = wait();
    else if (!view) html = (S.t = 'Чакам масата…', wait());
    else if (mySeat(view) < 0 || (view.G && !Array.isArray(view.G.hands[mySeat(view)]))) html = (S.t = mySeat(view) < 0 && (view.G || view.seats.every(s => s.k !== 'free')) ? 'Масата е пълна.' : 'Сядаш на масата…', wait());
    else html = view.G ? table(view) : lobby(view);
    if (html !== last) {
      const f = document.activeElement, key = f && f.dataset && f.dataset.do ? `[data-do="${f.dataset.do}"]${f.dataset.x ? `[data-x="${f.dataset.x}"]` : ''}` : null;
      const keep = ['name', 'code'].map(i => [i, document.getElementById(i)]).filter(x => x[1]).map(([i, e]) => [i, e.value, e === f]);
      app.innerHTML = last = html;
      keep.forEach(([i, val, foc]) => { const e = document.getElementById(i); if (e && !(i === 'code' && !val)) { e.value = val; if (foc) e.focus(); } });
      if (key) app.querySelector(key)?.focus({ preventScroll: true });
    }
    results();
  }

  // ================= прозорци =================
  function open(html, tag = '') { dlg.innerHTML = html; dlgFor = tag; if (!dlg.open) dlg.showModal(); }
  function results() {
    const G = S.at === 'game' && view && view.G, end = G && (G.ph === 'result' || G.ph === 'over'), my = end ? mySeat(view) : -1;
    if (!end || my < 0) { if (dlgFor.startsWith('res')) shut(); return; }
    const r = G.res, him = 1 - my, won = view.ready.includes(my), over = G.ph === 'over', tag = `res${G.no}${G.ph}${won}${view.more || ''}`;
    if (dlgFor === tag) return;
    const hn = esc(name(view, him)), i = r.w === my;
    const few = r.p === 3 ? `, а ${i ? hn + ' няма' : 'ти нямаш'} нито една ръка` : r.p === 2 ? `, а ${i ? hn + ' няма' : 'ти нямаш'} 33` : '';
    const why = r.kind === 'draw' ? 'Картите свършиха и сте с равни точки. Без точка.'
      : r.kind === 'wrong' ? (i ? `${hn} каза „Стигат ми“, но има само ${r.pts[him]}. Вземаш ${pts(r.p)}.` : `Каза „Стигат ми“, но имаш само ${r.pts[my]}. ${hn} взема ${pts(r.p)}.`)
      : r.kind === 'count' ? `Картите свършиха и никой не каза „Стигат ми“. ${i ? 'Ти имаш' : hn + ' има'} повече${few}: ${pts(r.p)}.`
      : r.kind === 'broke' ? (i ? `${hn} затвори, но не стигна 66 пръв. Вземаш ${pts(r.p)}.` : `Ти затвори, но не стигна 66 пръв. ${hn} взема ${pts(r.p)}.`)
      : `${i ? 'Стигат ти' : 'Стигат на ' + hn}${few}: ${pts(r.p)}.`;
    open(`<h2>${over ? i ? 'Победа!' : 'Загуба' : r.w === null ? 'Равенство' : i ? 'Твое е раздаването!' : 'Губиш раздаването'}</h2><p>${why}</p>${sums(G, my, 'Ти')}${sums(G, him, hn)}
      <div class="stat"><span>Ти</span><b>${G.sc[my]} : ${G.sc[him]}</b><span>${hn}</span></div>
      ${over ? `${More.html(view, host, my, i => name(view, i))}<button class="btn ghost" data-do="leave">Излез</button>`
        : won ? `<p role="status"><b>Чакаме ${hn}…</b></p>` : `<p>Играе се до ${pts(G.target)}.</p><button class="btn main" data-do="next">Следващо раздаване</button>`}`, tag);
  }
  /** От какво са точките: взетите карти и всяка обява поотделно. */
  const sums = (G, i, who) => { const c = (G.calls || []).filter(x => +x[0] === i).map(x => +x[1]), all = +G.res.pts[i]; return `<p class="sum"><span>${who}</span><span>${c.length ? `${all - c.reduce((a, b) => a + b, 0)} от ръце + ${c.join(' + ')} = ` : ''}<b>${all}</b></span></p>`; };
  const scoreSheet = () => { const G = view.G, my = mySeat(view); open(`<h2>Резултат до ${G.target}</h2><div class="stat"><span>Ти</span><b>${G.sc[my]} : ${G.sc[1 - my]}</b><span>${esc(name(view, 1 - my))}</span></div>${G.hist.length ? `<p>По раздавания: ${G.hist.map(h => `${h[my]}:${h[1 - my]}`).join(', ')}</p>` : '<p>Още няма завършено раздаване.</p>'}<button class="btn" data-do="close">Затвори</button>`); };
  const lastTrick = () => { const L = view.G.last; if (L) open(`<h2>Последна ръка</h2><div class="lastt">${L.cards.map(x => `<div><div class="card" role="img" aria-label="${K.label(x.c)}">${K.svg(x.c)}</div>${x.s === L.w ? 'Взе ' : ''}${esc(name(view, x.s))}</div>`).join('')}</div><button class="btn" data-do="close">Затвори</button>`); };
  /** Бързи копчета върху самата игра: едно докосване включва или изключва. */
  const TOG = { sound: '<path d="M4 10v6h4l6 5V5L8 10z"/><path class="w" d="M17.500 9.500a5 5 0 0 1 0 7M20.500 6.500a9.500 9.500 0 0 1 0 13"/>' };
  const tog = (k, name, on, cls = '') => `<button class="tg ${cls}" data-do="${k}" aria-pressed="${!!on}" aria-label="${name}" title="${name}"><svg viewBox="0 0 26 26" aria-hidden="true">${TOG[k]}${on ? '' : '<path class="no" d="M4 4l18 18"/>'}</svg></button>`;
  const menu = () => open(`<h2>Меню</h2>${view.multi ? `<p>Маса <b>${esc(view.code)}</b></p>` : ''}<button class="btn main" data-do="close">Обратно към играта</button><button class="btn" data-do="rules">Правила</button><button class="btn" data-do="pick">Гръб на картите</button><button class="btn" data-do="sound" aria-pressed="${me.sound}">Звук: ${me.sound ? 'включен' : 'изключен'}</button>${host ? '<button class="btn" data-do="reset">Започни отначало</button>' : ''}<button class="btn" data-do="ask">Излез от играта</button><p class="hint">Гласовете са компютърни.</p>`);
  const pick = () => open(`<h2>Гръб на картите</h2>${backs()}<button class="btn main" data-do="close">Готово</button>`);
  const rules = () => open(`<h2>Правила</h2><p>Играят двама с 24 карти, от деветка до асо. Всеки получава 6 карти, а една се открива: нейната боя е коз. Който пръв събере 66 и каже „Стигат ми“, печели раздаването. Играе се до 11 точки.</p>
    <h3>Сила и стойност</h3><p>Асо (A) 11, десетка 10, поп (K) 4, дама (Q) 3, вале (J) 2, деветка 0. Десетката бие попа.</p>
    <h3>Игра</h3><p>Докато има талон, играеш каквото искаш и след всяка ръка се тегли по карта. Свърши ли талонът или бъде затворен, отговаряш на боята и качваш, ако можеш. Нямаш ли я, цакаш.</p>
    <h3>20 и 40</h3><p>Водиш ли с поп или дама, а другата от същата боя е в ръката ти, получаваш 20, а в коз 40. Обявява се само, но не важи в първата ръка и когато отговаряш на чужда карта.</p>
    <h3>Смяна и затваряне</h3><p>Когато водиш, след първата ръка и докато в талона има поне 4 карти, можеш да смениш деветката коз с открития коз или да затвориш талона. Затвориш ли и не стигнеш 66 пръв, противникът взема 2 точки, или 3, ако още няма взета ръка.</p>
    <h3>Стигат ми</h3><p>Играта не показва точките: всеки си ги брои наум. Мислиш ли, че имаш 66, натисни „Стигат ми!“ по всяко време. Имаш ли ги, печелиш. Нямаш ли ги, противникът взема 2 точки, или 3, ако още няма взета ръка. Свършат ли картите, без някой да каже, печели който има повече.</p>
    <h3>Точки</h3><p>1 точка, ако другият има поне 33; 2, ако няма 33; 3, ако няма нито една ръка. Последната ръка носи 10, ако талонът не е затварян.</p><button class="btn main" data-do="close">Затвори</button>`);
  function toast(t) { document.querySelector('.toast')?.remove(); const e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = t; document.body.append(e); setTimeout(() => e.remove(), 2500); }
  const url = () => location.href.split('#')[0] + '#santase-' + view.code;

  const DO = {
    solo, rules, leave, menu, pick, score: scoreSheet, last: lastTrick,
    open: () => openTable(), join: () => join(document.getElementById('code').value), table: x => join(x), accept: () => join(joinCode),
    decline() { invited = false; joinCode = ''; S = { at: 'home' }; Hub.setHash('santase'); draw(); },
    resume() { const s = store.get('save', null); if (!s) return draw(); Hub.rename(s.seats); if (s.multi) return openTable(s); host = new Host(false, s.seats, s.G, ''); S = { at: 'game' }; host.changed(); },
    level(x) { me.level = x; store.set('level', x); draw(); }, back(x) { Backs.set(x); if (dlg.open) pick(); else draw(); },
    sound() { me.sound = !me.sound; store.set('sound', me.sound); if (me.sound) sound('card'); if (dlg.open) return menu(); prev = view; draw(); },
    start: () => host.start(), again: () => { shut(); host.start(); }, more: () => send({ k: 'more' }),
    play: x => send({ k: 'play', x: +x, v: view.G.v }), swap: () => send({ k: 'swap', v: view.G.v }), next: () => send({ k: 'next', no: view.G.no }),
    claim66: () => open(`<h2>Стигат ли ти?</h2><p>Картите се броят веднага. Нямаш ли 66, ${esc(name(view, 1 - mySeat(view)))} взема 2 точки, или 3, ако още няма взета ръка.</p><button class="btn main" data-do="yesclaim">Стигат ми!</button><button class="btn ghost" data-do="close">Не още</button>`),
    yesclaim() { const no = view.G.no; DO.close(); send({ k: 'claim', no }); },
    close66: () => open(`<h2>Да затвориш ли?</h2><p>Повече не се тегли и се отговаря на боята. Не стигнеш ли 66 пръв, ${esc(name(view, 1 - mySeat(view)))} взема 2 точки, или 3, ако още няма взета ръка.</p><button class="btn main" data-do="yes66">Затвори талона</button><button class="btn ghost" data-do="close">Не сега</button>`),
    yes66() { const v = view.G.v; DO.close(); send({ k: 'close', v }); },
    close() { shut(); draw(); },
    reset: () => open(`<h2>Отначало?</h2><p>Резултатът се нулира и картите се раздават наново.${view.multi ? ' Това важи за всички на масата.' : ''}</p><button class="btn main" data-do="close">Не, играй нататък</button><button class="btn ghost" data-do="reset2">Да, отначало</button>`),
    reset2: () => DO.again(),
    ask: () => open(`<h2>Да излезеш ли?</h2><p>${host ? view.multi ? 'Ти си домакин, затова играта ще свърши и за другия.' : 'Играта няма да се запази.' : 'Бот ще играе вместо теб. Можеш да се върнеш със същия код.'}</p><button class="btn main" data-do="close">Остани</button><button class="btn ghost" data-do="leave">Излез</button>`),
    share() { navigator.share({ title: 'Сантасе', text: `Ела на маса ${view.code} в сантасето`, url: url() }).catch(() => {}); },
    async copy() { try { await navigator.clipboard.writeText(url()); toast('Линкът е копиран. Прати го на приятеля си.'); } catch { toast(url()); } }
  };
  document.addEventListener('click', e => {
    if (!active) return;
    if (me.sound) unlock();
    const b = e.target.closest('[data-do]'); if (b && !b.disabled) DO[b.dataset.do](b.dataset.x);
  });
  document.addEventListener('keydown', e => { if (active && e.key === 'Enter' && e.target.id === 'code') DO.join(); });
  dlg.addEventListener('cancel', e => { if (!active) return; if (dlgFor.startsWith('res')) e.preventDefault(); else { dlgFor = ''; setTimeout(draw); } });
  Net.watchTables('santase', t => { tables = t; if (S.at === 'home') draw(); });

  Hub.register('santase', {
    mount(arg) { active = true; last = ''; if (arg && S.at === 'home') { joinCode = arg; invited = true; } draw(); },
    unmount() {
      // Игра без приятели: излиза веднага, а запазеното остава и главната показва „Продължи“.
      if (S.at === 'game' && view && host && !view.multi) { host.close(); host = view = prev = null; S = { at: 'home' }; }
      if (S.at === 'game' && view) { if (!dlg.open || !dlgFor.startsWith('res')) DO.ask(); return false; }
      if (S.at === 'wait') leave();
      active = invited = false; shut(); S = { at: 'home' }; return true;
    }
  });
})();
