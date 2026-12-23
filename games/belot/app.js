/* Белот: екрани и водене на играта. */
(function () {
  const Fx = BelotFx, B = Belot, Bot = BelotBot, K = Cards;
  /** Мрежата за обявите идва отделно, за да не бави отварянето. Докато я няма, трудният обявява със своята сметка. */
  let asked = false;
  const brain = () => { if (asked || BelotNet.ready) return; asked = true; fetch('games/belot/bids.bin').then(r => r.ok ? r.arrayBuffer() : null).then(b => { if (!b || !BelotNet.load(new Uint8Array(b))) asked = false; }).catch(() => { asked = false; }); };
  let active = false;
  const app = document.getElementById('app'), dlg = document.getElementById('dlg');
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('belot.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { v === null ? localStorage.removeItem('belot.' + k) : localStorage.setItem('belot.' + k, JSON.stringify(v)); } catch {} }
  };
  // Самоличност за този раздел: след презареждане играчът си връща мястото.
  const uid = (() => {
    const n = Math.random().toString(36).slice(2, 12);
    try { return sessionStorage.belot ||= n; } catch { return n; }
  })();
  const clean = n => String(n ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 14);
  const BOTS = ['Бай Ганчо', 'Пенка', 'Митко', 'Стоянка', 'Васко', 'Радка'];
  const CON = ['Спатия', 'Каро', 'Купа', 'Пика', 'Без коз', 'Всичко коз'], MUL = { 1: '', 2: ' · Контра', 4: ' · Реконтра' };
  const bidName = b => b === 'p' ? 'Пас' : b === 'k' ? 'Контра' : b === 'r' ? 'Реконтра' : CON[b];
  const annName = a => a === 'c' ? 'Каре' : a === 3 ? 'Терца' : a === 4 ? 'Кварта' : 'Квинта';
  const SAY = ['Браво, партньоре!', 'Добра игра!', 'Хайде де, играй!', 'Ех, тази карта…', 'Голям късмет!', 'Наздраве!', 'Момент, идвам', 'Искаш ли още една?',
    'Здравейте!', 'Много сте добри!', 'Ау, как боли!', 'Стига с този късмет!', 'Бързай малко!', 'Ха-ха-ха!', 'Извинявай, партньоре!', 'Благодаря!'];
  // Само ботовете ги казват, в отговор на фраза (виж ANSWER в js/talk.js). Редът е като в гласовете: s16, s17…
  const PICK = SAY.length; SAY.push('Отбор сме!', 'Рано е за радост!', 'И на теб!', 'Момент, мисля.', 'Няма страшно!', 'Горе главата!', 'Това е майсторство!', 'Късметът е с мен!', 'Чакаме те!', 'Разбира се!', 'Успех на всички!', 'Ще видим накрая!', 'Няма защо!', 'Спокойно, няма влак!');
  const GIRLS = ['Пенка', 'Стоянка', 'Радка'];
  const TURN = 60000, AWAY = 15000, NEXT = 25000, WARN = 20;      // време за ход онлайн; последните секунди се броят на екрана
  const pts = n => n === 1 ? '1 точка' : n + ' точки';

  const TARGETS = [[51, '51 (бързо)'], [101, '101'], [151, '151']];
  const me = { get name() { return clean(Hub.nick()) || 'Играч'; }, set name(n) { Hub.nick(n); }, level: store.get('level', 'hard'), target: TARGETS.some(t => t[0] === +store.get('target', 151)) ? +store.get('target', 151) : 151, sound: store.get('sound', true), voice: store.get('voice', store.get('sound', true)), back: Backs.get() };
  // Маса по избор: всеки си я избира на своето устройство. Рисунките са в cloth.js.
  const CLOTH = BelotCloth.LIST.map(c => [c.id, c.name]);
  const cloth = x => { me.cloth = CLOTH.some(c => c[0] === x) ? x : 'red'; document.body.dataset.cloth = me.cloth; document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).getPropertyValue('--deep').trim(); };
  Object.assign(Fx.on, { sound: me.sound, voice: me.voice });
  let S = { at: 'home' };            // състояние на екрана
  let host = null, link = null;      // host: аз водя играта; link: връзка към домакин
  let view = null, prev = null;      // последното показано състояние
  let tables = [], joinCode = '';

  // ================= домакин =================
  class Host {
    constructor(multi, seats, G, code) {
      this.multi = multi; this.seats = seats; this.G = G; this.code = code; this.ready = new Set(); this.seen = {}; this.net = null; this.dead = false;
    }
    state(s) {
      const G = this.G, pub = {
        talk: Talk.list(this), more: More.list(this), target: this.G ? undefined : me.target, code: this.code, multi: this.multi, ready: [...this.ready],
        seats: this.seats.map(x => ({ n: x.n, k: x.k, f: x.k === 'me' ? Hub.face() : x.k === 'bot' ? GIRLS.includes(x.n) ? 'f' : 'm' : x.f, on: x.k !== 'net' || !!x.on, u: x.k === 'net' ? x.u : undefined, h: x.k === 'me' || undefined, say: x.say, w: x.w })),
        t: G && this.slowV === G.v ? Date.now() - this.slowT : 0, lim: G && this.seats[G.turn].away ? AWAY : TURN
      };
      if (G) {
        const { rest, log, decl, ...g } = G;
        // Пази се под 4 KB: старите раздавания остават само при домакина и в общия резултат.
        g.hist = g.hist.slice(-24);
        if (s !== undefined) g.hands = g.hands.map((h, i) => i === s ? h : h.length);
        g.sure = (s === undefined || s === G.turn) && !!g.con && this.seats[G.turn].k !== 'bot' && !!Bot.sure(G, G.turn) || undefined;
        pub.G = g;
      }
      return pub;
    }
    changed() {
      if (this.dead) return;
      store.set('save', this.G && this.G.ph !== 'over' ? { multi: this.multi, code: this.code, G: this.G, seats: this.seats.map(x => ({ ...x, on: false, pid: null, say: undefined, w: undefined, away: undefined })) } : null);
      this.push(); this.plan();
    }
    push() {
      if (this.dead) return;
      // Копие: иначе предишното и новото състояние са едни и същи списъци и няма какво да се сравни.
      show(JSON.parse(JSON.stringify(this.state(this.seats.findIndex(x => x.k === 'me')))));
      if (this.net) this.net.publish(pid => JSON.parse(JSON.stringify(this.state(pid === null ? undefined : this.seats.findIndex(x => x.pid === pid)))));
    }
    plan() {
      clearTimeout(this.timer);
      const G = this.G; if (!G) return;
      const later = (ms, f) => this.timer = setTimeout(() => { if (!this.dead) { f(); this.changed(); } }, ms);
      if (G.ph === 'trick') return later(1500, () => B.collect(G));
      if (G.ph === 'down') return later(3600, () => B.settle(G));
      if (G.ph === 'passed') return later(1700, () => B.next(G));
      if (G.ph === 'result') {
        // Не чака безкрайно някой да натисне „Следващо раздаване“.
        if (this.resNo !== G.no) { this.resNo = G.no; this.resT = Date.now(); }
        if (this.multi) later(Math.max(500, NEXT - (Date.now() - this.resT)), () => { this.ready.clear(); B.next(G); });
        return;
      }
      if (G.ph !== 'bid' && G.ph !== 'play') return;
      const s = this.seats[G.turn], auto = s.k === 'bot' || (s.k === 'net' && !s.on);
      const move = () => {
        if (G.ph === 'bid') B.bid(G, G.turn, Bot.chooseBid(G, G.turn, me.level));
        else B.play(G, G.turn, Bot.chooseCard(G, G.turn, me.level));
      };
      // „Майстори“ мисли във фонова нишка, докато тече паузата преди хода. Ако не успее, играе силният.
      if (auto && me.level === 'top' && G.ph === 'play') {
        const no = G.no + '.' + G.v, t = G.turn; if (!this.think || this.think.no !== no) this.think = { no, p: BelotTop.card(G, t, B.legal(G.hands[t], G.trick, G.con.t, t)) };
        const think = this.think, mine = this.timer = setTimeout(async () => { const c = await think.p; if (this.dead || this.timer !== mine || this.think !== think) return; B.play(G, t, c ?? Bot.chooseCard(G, t, 'hard')); this.changed(); }, !G.log.length ? 2500 : G.trick.length ? 800 : 1000);
        return;
      }
      if (auto) later(G.ph === 'bid' ? G.bids.length ? 1150 : 1950 : !G.log.length ? 2500 : G.trick.length ? 800 : 1000, move);
      else if (this.multi) {
        // Бавен играч: след TURN ходът се играе вместо него.
        if (this.slowV !== G.v) { this.slowV = G.v; this.slowT = Date.now(); }
        // Който е пропуснал ход, следващия път има по-малко време, докато пак не изиграе сам.
        later(Math.max(500, (s.away ? AWAY : TURN) - (Date.now() - this.slowT)), () => { s.away = true; move(); });
      }
    }
    act(s, a) {
      if (Talk.act(this, s, a, SAY, (i, x) => {
        // Фразата стои до играча няколко секунди и се чува; написаното излиза като съобщение.
        const p = this.seats[i]; if (x !== null && x >= 0) { p.say = x; clearTimeout(p.quiet); p.quiet = setTimeout(() => { p.say = undefined; this.push(); }, 4000); }
        this.push();
      }, (s + 2) & 3)) return;
      if (More.act(this, s, a, () => this.changed())) return;
      const G = this.G; if (!G || !a) return;
      if (a.k === 'next') {
        if (G.ph !== 'result' || a.no !== G.no) return;
        this.ready.add(s); return this.checkReady();
      }
      if (a.v !== G.v) return;
      const ok = a.k === 'bid' ? B.bid(G, s, a.x) : a.k === 'play' ? B.play(G, s, a.x, { ann: Array.isArray(a.ann) ? a.ann : undefined, bel: a.bel }) : a.k === 'down' ? B.down(G, s, Bot.sure(G, s)) : false;
      if (ok) { this.seats[s].away = undefined; this.changed(); }
    }
    checkReady() {
      const wait = this.seats.some((x, i) => (x.k === 'me' || (x.k === 'net' && x.on)) && !this.ready.has(i));
      if (this.G && this.G.ph === 'result' && !wait) { this.ready.clear(); B.next(this.G); }
      this.changed();
    }
    onMsg(pid, m) {
      if (!m || typeof m !== 'object') return;
      const u = String(m.u || '').slice(0, 20), n = clean(m.n) || 'Играч', f = m.f === 'f' ? 'f' : 'm';
      if (!u) return;
      let i = this.seats.findIndex(x => x.k === 'net' && x.u === u), dirty = false;
      if (i < 0) {
        // Нов играч сяда на свободно място, а по време на игра сменя бот или излязъл играч със същото име.
        i = this.seats.findIndex(x => x.k === 'net' && !x.on && (x.raw ?? x.n) === n);
        if (i < 0) i = [2, 1, 3, 0].find(j => this.seats[j].k === (this.G ? 'bot' : 'free')) ?? -1;
        if (i < 0) return;
        this.seats[i] = { k: 'net', u, n, pid, on: true }; dirty = true;
      }
      const s = this.seats[i];
      if (!s.on || s.pid !== pid || s.raw !== n || s.f !== f) { Object.assign(s, { on: true, pid, f, raw: n, n: Hub.unique(n, this.seats.filter(x => x !== s)) }); dirty = true; }
      if (dirty) this.changed();
      const a = m.a;
      if (a && a.id !== this.seen[u]) {
        this.seen[u] = a.id;
        if (a.k === 'seat') this.move(i, a.x); else if (a.k === 'no') this.refuse(i, a.x); else this.act(i, a);
      }
    }
    onLeave(pid) {
      const s = this.seats.find(x => x.k === 'net' && x.pid === pid);
      if (!s) return;
      if (this.G) s.on = false; else { this.seats[this.seats.indexOf(s)] = { k: 'free' }; this.calm(); }
      if (this.G && this.G.ph === 'result') this.checkReady(); else this.changed();
    }
    move(i, j) {
      const a = this.seats[i], b = this.seats[j];
      if (this.G || !b || i === j) return;
      // Заето място: предлага размяна и тя става, когато и другият я поиска.
      if (b.k === 'free' || b.w === i) { this.seats[i] = b; this.seats[j] = a; this.calm(); }
      else a.w = a.w === j ? undefined : j;
      this.changed();
    }
    /** Домакинът размества когото поиска, без да пита. */
    place(i, j) { if (this.G || i === j || !this.seats[i] || !this.seats[j]) return; [this.seats[i], this.seats[j]] = [this.seats[j], this.seats[i]]; this.calm(); this.changed(); }
    refuse(i, j) { const s = this.seats[j]; if (!this.G && s && s.w === i) { s.w = undefined; this.changed(); } }
    /** Местата се смениха: старите предложения вече не важат. */
    calm() { this.seats.forEach(s => { s.w = undefined; }); }
    /** След края: обратно на масата за нов избор на отбори. */
    regroup() {
      this.G = null; this.ready.clear();
      this.seats = this.seats.map(x => x.k === 'bot' || (x.k === 'net' && !x.on) ? { k: 'free' } : x); this.changed();
    }
    start(target) {
      const names = B.shuffle(BOTS.slice());
      this.seats = this.seats.map(x => x.k === 'free' ? { k: 'bot', n: names.pop() } : x);
      this.calm(); this.ready.clear(); this.G = B.create(target); this.changed();
    }
    close() { this.dead = true; clearTimeout(this.timer); if (this.net) this.net.close(); }
  }

  // ================= действия =================
  let actN = 0, lastAct = null;
  function send(a) {
    if (host) {
      const s = host.seats.findIndex(x => x.k === 'me');
      return a.k === 'seat' ? host.move(s, a.x) : a.k === 'no' ? host.refuse(s, a.x) : host.act(s, a);
    }
    if (link) { lastAct = { ...a, id: uid + Date.now().toString(36) + ++actN }; link.publish({ u: uid, f: Hub.face(), n: me.name, a: lastAct }); }
  }
  const myName = () => {
    me.name = clean(document.getElementById('name')?.value ?? me.name) || 'Играч'; return me.name;
  };
  function solo() {
    host = new Host(false, [{ k: 'me', n: myName() }, { k: 'free' }, { k: 'free' }, { k: 'free' }], null, '');
    S = { at: 'game' }; host.start(me.target);
  }
  const newCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
  async function openTable(saved) {
    const code = saved ? saved.code : newCode();
    if (!saved) myName();
    const h = new Host(true, saved ? saved.seats : [{ k: 'me', n: me.name }, { k: 'free' }, { k: 'free' }, { k: 'free' }], saved ? saved.G : null, code);
    S = { at: 'wait', t: 'Отваряне на масата…' }; const my = S; draw();
    try {
      const net = await Net.host('belot-' + code, { onMsg: (p, m) => h.onMsg(p, m), onLeave: p => h.onLeave(p) });
      if (S !== my) return net.close();
      h.net = net; host = h; S = { at: 'game' }; h.changed(); wake();
    } catch (e) { fail(e, my); }
  }
  async function join(code) {
    code = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) { S = { at: 'home', err: 'Кодът е от 5 букви и цифри.' }; return draw(); }
    myName(); joinCode = code; S = { at: 'wait', t: `Свързване с маса ${code}…` }; const my = S; draw();
    try {
      const l = await Net.join('belot-' + code, {
        onState: s => { if (S.at === 'game') { lost = false; show(s); } else early = s; },
        onLost: () => { lost = true; draw(); }, onClosed: () => { if (link || S === my) gone(); },
        onWait: () => { if (S === my) { S.t = `Търся маса ${code}. Домакинът трябва да е отворил играта…`; draw(); } }
      });
      if (S !== my) return l.close();
      link = l; lost = false; S = { at: 'game' }; view = null; Hub.setHash('belot-' + code);
      link.publish({ u: uid, f: Hub.face(), n: me.name });
      if (early) { show(early); early = null; } else draw();
      wake();
    } catch (e) { fail(e, my); }
  }
  let lost = false, early = null, invited = false;
  /** Домакинът затвори масата. */
  function gone() { const l = link; link = null; setTimeout(() => l && l.close()); view = prev = early = null; lost = invited = false; joinCode = ''; dlgFor = ''; dlg.close(); Hub.setHash('belot'); S = { at: 'home', err: 'Домакинът затвори масата.' }; draw(); }
  function fail(e, my) {
    if (S !== my) return;
    const t = e && (e.type || e.message);
    S = { at: 'home', err: t === 'peer-unavailable' ? 'Няма маса с този код. Провери го, а домакинът да държи играта отворена.'
      : t === 'noroom' ? 'Играта с приятели иска да влезеш в Claude и да си поканен в страницата.'
      : 'Връзката не се получи. Провери интернета и опитай пак.' };
    draw();
  }
  function leave() {
    if (host) { host.close(); store.set('save', null); } if (link) link.close();
    host = link = view = prev = early = null; lost = invited = false; S = { at: 'home' }; dlg.close();
    Hub.setHash('belot');
    draw();
  }
  let lock; const wake = async () => { try { lock = await navigator.wakeLock.request('screen'); } catch {} };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (link || host?.multi)) wake(); });

  // ================= рисуване =================
  const seg = (k, opts, v) => `<span class="seg">${opts.map(([x, t]) => `<button type="button" data-do="${k}" data-x="${x}" aria-pressed="${x === v}">${t}</button>`).join('')}</span>`;
  function home() {
    if (invited) return invite();
    const sv = store.get('save', null), fan = [31, 20, 10, 5].map((c, i) => `<div class="card" style="--i:${i}">${K.svg(c)}</div>`).join('');
    return `<section class="home"><div class="poster"><div class="top"><a class="link" href="#" style="margin-right:auto">Всички игри</a><button class="link" data-do="rules">Правила</button><claude-share></claude-share></div>
      <div><h1>Белот</h1><div class="fan" aria-hidden="true">${fan}</div></div></div>
      <div class="panel">${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
      ${Hub.nameBox()}${Hub.faces()}
      ${sv && sv.G ? `<button class="btn main" data-do="resume">Продължи играта (${+sv.G.sc[0]} : ${+sv.G.sc[1]})</button>` : ''}
      <button class="btn ${sv ? '' : 'main'}" data-do="solo">Играй с ботове</button>
      <button class="btn" data-do="open">Направи маса за приятели</button>
      <div class="row"><input type="text" id="code" aria-label="Код на маса" placeholder="Код на маса" maxlength="5" autocapitalize="characters" autocomplete="off" value="${esc(joinCode)}"><button class="btn" data-do="join">Влез</button></div>
      ${tables.map(t => `<button class="btn" data-do="table" data-x="${esc(t.code)}">Седни при ${esc(clean(t.name))}</button>`).join('')}
      <fieldset><legend>Игра до</legend>${seg('target', TARGETS, me.target)}</fieldset><fieldset><legend>Ботове</legend>${seg('level', LEVELS, me.level)}${topNote()}</fieldset><p><b>Маса</b></p>${cloths()}<p><b>Гръб на картите</b></p>${backs()}</div></section>`;
  }
  const invite = () => `<section class="home"><div class="poster"><div class="top"><a class="link" href="#" style="margin-right:auto">Всички игри</a><button class="link" data-do="rules">Правила</button></div>
      <div style="text-align:center"><h1>Белот</h1><p style="margin-top:22px;font-weight:700;font-size:19px">Канят те на маса</p><p class="code">${esc(joinCode)}</p></div></div>
      <div class="panel">${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
      ${Hub.nameBox()}${Hub.faces()}
      <button class="btn main" data-do="accept">Седни на масата</button><button class="btn ghost" data-do="decline">Към белота</button></div></section>`;
  const backs = () => `<div class="backs" role="group" aria-label="Гръб на картите">${Backs.LIST.map(b => `<button type="button" data-do="back" data-x="${b.id}" aria-pressed="${b.id === me.back}"><i class="bk-${b.id}"></i>${b.name}</button>`).join('')}</div>`;
  const cloths = () => `<div class="cloths" role="group" aria-label="Цвят на масата">${CLOTH.map(([x, n]) => `<button type="button" data-do="cloth" data-x="${x}" aria-pressed="${x === me.cloth}"><i data-cloth="${x}"></i>${n}</button>`).join('')}</div>`;
  // Бързи бутони до чата: звуците и гласовете се спират поотделно.
  const quick = (k, on, name, icon) => `<button class="ic q" data-do="q${k}" aria-pressed="${!!on}" aria-label="${name}" title="${name}: ${on ? 'включени' : 'изключени'}">${icon}</button>`;
  const quicks = () => `<span class="qs">${quick('sound', me.sound, 'Звуци', '<svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v6h4l6 5V5l-6 5zM18 9.500q2.500 3.500 0 7M20.500 6.500q5 6.500 0 13"/><path class="x" d="M4 4l18 18"/></svg>')}${quick('voice', me.voice, 'Гласове', '<svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><rect x="9.500" y="3" width="7" height="12" rx="3.500"/><path d="M5.500 12a7.500 7.500 0 0 0 15 0M13 19.500V23M9 23h8"/><path class="x" d="M4 4l18 18"/></svg>')}</span>`;
  const wait = () => `<section class="home"><div class="poster"><div><h1>Белот</h1><p style="text-align:center;margin-top:24px;font-weight:700" role="status">${esc(S.t)}</p></div></div><div class="panel"><button class="btn" data-do="leave">Отказ</button></div></section>`;
  const mySeat = v => v.seats.findIndex(s => host ? s.k === 'me' : s.u === uid);

  function lobby(v) {
    const my = mySeat(v), free = v.seats.filter(s => s.k === 'free').length;
    if (picked >= 0 && (!host || v.seats[picked].k === 'free')) picked = -1;
    // Домакинът избира играч и после мястото, на което да седне. Гостите си разменят местата със съгласие.
    const boss = i => { const s = v.seats[i], f = s.k === 'free', on = picked === i; return `<button class="seat ${f ? 'free' : i === my ? 'me' : ''} ${on ? 'pick' : picked >= 0 ? 'to' : ''}" data-do="seat" data-x="${i}" aria-pressed="${on}"><b>${f ? 'Свободно' : Hub.faceSvg(s.f) + esc(clean(s.n))}</b><small>${on ? 'Избери къде' : picked >= 0 ? f ? 'Сложи тук' : 'Размени с него' : f ? 'Седни тук' : i === my ? 'Ти · премести' : 'Премести'}</small></button>`; };
    const seat = i => { if (host) return boss(i); const s = v.seats[i]; return s.k === 'free'
      ? `<button class="seat free" data-do="seat" data-x="${i}"><b>Свободно</b><small>Седни тук</small></button>`
      : i === my ? `<div class="seat me"><b>${Hub.faceSvg(s.f)}${esc(clean(s.n))}</b><small>Ти</small></div>`
      : `<button class="seat" data-do="seat" data-x="${i}"><b>${Hub.faceSvg(s.f)}${esc(clean(s.n))}</b><small>${v.seats[my].w === i ? 'Чакаш отговор. Откажи' : 'Предложи размяна'}</small></button>`; };
    const asks = v.seats.map((s, i) => s.w === my && i !== my ? `<div class="ask" role="alert"><p><b>${esc(clean(s.n))}</b> иска да си смените местата${(i ^ my) & 1 ? ' и отборите' : ''}.</p><button class="btn main" data-do="seat" data-x="${i}">Смени</button><button class="btn ghost" data-do="no" data-x="${i}">Не</button></div>` : '').join('');
    return `<section class="lobby"><div class="edge"></div><div><p>Код на масата</p><p class="code">${esc(v.code)}</p>
      ${Net.inClaude ? '<p class="hint">Приятелите ти отварят същата страница и пишат кода. Трябва да имат профил в Claude и да са поканени от бутона за споделяне.</p><claude-share></claude-share>'
        : `<div class="inv">${navigator.share ? '<button class="btn main" data-do="share">Покани приятели</button>' : ''}<button class="btn" data-do="copy">Копирай линк</button></div>`}</div>
      <div>${asks}<p><b>${host ? 'Кой къде сяда' : 'Избери си отбор'}</b> · ${4 - free} от 4 играчи</p><div class="seats"><h3>Отбор 1</h3><h3>Отбор 2</h3>${[0, 1, 2, 3].map(seat).join('')}</div>
      ${host ? `<fieldset><legend>Игра до</legend>${seg('target', TARGETS, me.target)}</fieldset><fieldset><legend>Ботове</legend>${seg('level', LEVELS, me.level)}${topNote()}</fieldset>` : ''}
      <p class="hint">${host || !+v.target ? '' : `Играе се до ${+v.target}. `}${free ? 'Празните места се заемат от ботове.' : 'Всички са тук.'} ${host ? 'Дръж играта отворена, докато играете: тя се води от твоето устройство.' : ''}</p></div>
      <div class="two" style="display:grid;grid-template-columns:1fr 1fr"><button class="btn ghost" data-do="leave">Излез</button>${host ? '<button class="btn main" data-do="start">Започни</button>' : '<p class="hint" role="status" style="align-self:center">Домакинът ще започне играта.</p>'}</div></section>`;
  }

  // Анонсите и белотът са по желание: кое премълчавам в това раздаване и коя карта чака отговор за белот.
  const LEVELS = [['easy', 'Лесни'], ['mid', 'Средни'], ['hard', 'Силни'], ['top', 'Майстори']];
  const topNote = () => me.level === 'top' ? '<p class="hint">Най-силните, но не дават знаци с картите. Свалят се веднъж: 3,8 MB.</p>' : '';
  let picked = -1;                    // кого мести домакинът на масата
  let hint = null;                    // подсказка: { v, x: карта или обява, t: защо }
  let mum = { no: -1, off: [], done: [] }, askBel = null;
  /** Моите анонси, докато още не съм играл първата си карта. */
  const myAnn = (G, my) => G.ph === 'play' && G.con && G.con.t !== 4 && Array.isArray(G.hands[my]) && G.hands[my].length === 8 ? B.declarations(G.hands[my]) : [];
  const annCards = d => d.k === 'c' ? [0, 1, 2, 3].map(x => x * 8 + d.r) : Array.from({ length: d.len }, (_, i) => d.s * 8 + d.top - d.len + 1 + i);
  const little = cs => cs.map(c => `<span>${K.RANK[c & 7]}${K.suitSvg(c >> 3)}</span>`).join('');
  const kindOf = cs => cs[0] >> 3 !== cs[1] >> 3 ? ['Каре', { 2: 150, 4: 200 }[cs[0] & 7] || 100] : cs.length === 3 ? ['Терца', 20] : cs.length === 4 ? ['Кварта', 50] : ['Квинта', 100];
  /** Пита за всеки анонс поотделно: казваш ли го, или го пропускаш. После остава само малък ред, от който изборът се сменя. */
  function annAsk(G, l) {
    if (!l.length) return '';
    const m = mum.no === G.no ? mum : { off: [], done: [] }, i = l.findIndex((_, x) => !m.done.includes(x)), of = x => kindOf(annCards(l[x]));
    if (i < 0) return `<div class="annp said" role="group" aria-label="Анонси">${l.map((_, x) => `<button class="btn" data-do="reann" data-x="${x}" aria-label="${of(x)[0]}: ${m.off.includes(x) ? 'пропускаш' : 'казваш'}. Промени">${m.off.includes(x) ? 'Пропускаш' : 'Казваш'}: <b>${of(x)[0]}</b> <u>Промени</u></button>`).join('')}</div>`;
    const [n, p] = of(i);
    return `<div class="annp annq" role="group" aria-label="Анонс: ${n}"><p>Имаш <b>${n.toLowerCase()}</b></p><p class="annc">${little(annCards(l[i]))}</p><div><button class="btn main" data-do="ann" data-x="${i}1">${n}! +${p}</button><button class="btn" data-do="ann" data-x="${i}0">Пропусни</button></div></div>`;
  }
  const conHtml = c => (c.t < 4 ? K.suitSvg(c.t) + ' ' : '') + CON[c.t] + (MUL[c.m] || '');
  function sorted(h, t) {
    const ty = t ?? 4;
    const ORDER = K.order(h); return h.slice().sort((a, b) => ORDER.indexOf(a >> 3) - ORDER.indexOf(b >> 3) || B.power(b, ty) - B.power(a, ty));
  }
  function table(v) {
    const G = v.G, my = mySeat(v), p = i => (i - my + 4) & 3, hand = G.hands[my], us = my & 1;
    const name = i => clean(v.seats[i].n), mine = G.turn === my && !lost;
    const trick = G.trick, w = G.ph === 'trick' ? B.winner(trick, G.con.t) : -1;
    const can = G.ph === 'play' && mine ? B.legal(hand, trick, G.con.t, my) : [];
    const say = i => {
      if (G.belSay === i) return 'Белот!';
      if (SAY[v.seats[i].say] && (i === my || !Talk.muted())) return SAY[v.seats[i].say];
      if (G.ph === 'bid' || G.ph === 'passed') { const b = G.bids.filter(x => x.s === i).pop(); return b ? (typeof b.b === 'number' && b.b < 4 ? K.suitSvg(b.b) + ' ' : '') + bidName(b.b) : ''; }
      if (hand.length >= 7 && G.tk[0] + G.tk[1] === 0 && G.ann[i].length) return G.ann[i].map(annName).join(' + ');
      return '';
    };
    // Кой раздава (тестето е пред него) и кой е първи: в обявяването след раздаващия, после който започва ръката.
    const first = G.ph === 'bid' ? (G.dealer + 1) & 3 : G.ph === 'play' ? trick.length ? trick[0].s : G.turn : -1;
    const role = i => `${G.dealer === i ? `<span class="dk"><i></i><i></i><i></i></span><span>${i === my ? 'ти раздаваш' : 'раздава'}</span>` : ''}${first === i && i !== my ? '<em>първи</em>' : ''}`;
    const seat = i => {
      const s = v.seats[i], q = p(i), chat = SAY[s.say] && G.belSay !== i ? 'chat' : '', n = Array.isArray(G.hands[i]) ? G.hands[i].length : G.hands[i], t = say(i);
      const act = (G.ph === 'bid' || G.ph === 'play') && G.turn === i;
      if (q === 0) return t && !(G.ph === 'bid' && mine) ? `<div class="pl p0"><span class="say ${chat}">${t}</span></div>` : '';
      return `<div class="pl p${q} ${act ? 'on' : ''} ${s.on ? '' : 'off'}"><span class="nm">${Hub.faceSvg(s.f)}${esc(name(i))}</span>${Hub.faceSvg(s.f)}
        <span class="mini" aria-hidden="true">${'<i></i>'.repeat(n)}</span><span class="dl">${s.on ? role(i) : 'няма връзка'}</span>${t ? `<span class="say ${chat}">${t}</span>` : ''}</div>`;
    };
    let msg = '', you = false;
    if (lost) msg = 'Връзката с домакина прекъсна. Свързвам пак…';
    else if (G.ph === 'passed') msg = 'Всички пасуваха. Ново раздаване.';
    else if (G.ph === 'trick') msg = G.turn === my ? 'Ръката е твоя' : `Взема ${name(G.turn)}`;
    else if (G.down) msg = G.down.s === my ? 'Всички останали ръце са твои' : `${name(G.down.s)} взема всички останали ръце`;
    else if (mine && G.ph === 'bid') { msg = G.bids.length ? 'Ти обявяваш' : 'Ти си първи, обяви'; you = true; }
    else if (mine && G.ph === 'play') { msg = trick.length ? 'Твой ред е' : 'Твой ред е, започни ръката'; you = true; }
    else if (G.ph === 'bid' || G.ph === 'play') msg = `На ход е ${name(G.turn)}`;
    const tip = hint && hint.v === G.v && mine ? hint : null; if (tip) msg = tip.t;
    const bids = G.ph === 'bid' && mine ? B.bidsFor(G, my) : null;
    const bb = (b, cls, html) => `<button class="${cls} ${tip && tip.x === b ? 'tip' : ''}" data-do="bid" data-x="${b}" ${bids.includes(b) ? '' : 'disabled'} aria-label="${bidName(b)}">${html}</button>`;
    const mySorted = Hand.arrange(`belot.${v.code}.${G.no}`, sorted(hand, G.con?.t), draw);
    return `<section class="game"><header class="bar">${Hub.back}<button class="sc" data-do="score" aria-label="Резултат: ние ${G.sc[us]}, вие ${G.sc[1 - us]}"><span>Ние</span><b>${G.sc[us]}</b><span>Вие</span><b>${G.sc[1 - us]}</b></button>
      <div class="con">${G.con ? `<span>${conHtml(G.con)}</span><small>${G.con.s === my ? 'обявена от теб' : 'обяви ' + esc(name(G.con.s))}</small>` : '<span>Обявяване</span>'}${G.hang ? `<small>висят ${G.hang}</small>` : ''}</div>
      ${G.last ? '<button class="ic" data-do="last" aria-label="Последна ръка"><svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.200"><rect x="3" y="7" width="11" height="16" rx="2"/><path d="M9 4l10 2.500-3 14"/></svg></button>' : ''}
      ${quicks()}
      <button class="ic" data-do="menu" aria-label="Меню"><svg width="26" height="26" viewBox="0 0 26 26" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"><path d="M4 7h18M4 13h18M4 19h18"/></svg></button></header>
      <div class="table">${[0, 1, 2, 3].map(seat).join('')}${role(my) ? `<div class="dl d0">${role(my)}</div>` : ''}
      ${trick.map((x, i) => `<div class="tr t${p(x.s)} ${i === w ? 'win' : ''}" data-c="${x.c}" style="rotate:${x.c * 37 % 9 - 4}deg" role="img" aria-label="${esc(name(x.s))}: ${K.label(x.c)}"><div class="card">${K.svg(x.c)}</div>${i ? '' : '<b class="one" aria-label="първа карта">1</b>'}</div>`).join('')}
      ${G.down ? `<div class="down"><b>Свалям картите!</b><div class="df">${G.down.cards.map((c, i, a) => `<div class="card" style="--i:${i};--r:${((i - (a.length - 1) / 2) * 5).toFixed(1)}deg" role="img" aria-label="${K.label(c)}">${K.svg(c)}</div>`).join('')}</div><small>${G.down.s === my ? 'Ти' : esc(name(G.down.s))}${G.down.bel.length ? ` · Белот: ${G.down.bel.map(i => i === my ? 'ти' : esc(name(i))).join(', ')}` : ''}</small></div>` : ''}
      ${askBel && askBel.v === G.v && mine ? `<div class="annp annq" role="group" aria-label="Белот"><p>Имаш <b>белот</b></p><div><button class="btn main" data-do="bel" data-x="1">Белот! +20</button><button class="btn" data-do="bel" data-x="0">Пропусни</button></div></div>`
        : annAsk(G, myAnn(G, my))}
      ${G.sure && mine && G.ph === 'play' && !trick.length ? '<button class="btn main downb" data-do="down">Свалям картите!</button>' : ''}
      ${bids ? `<div class="bids">${[0, 1, 2, 3].map(b => bb(b, '', K.suitSvg(b))).join('')}${bb(4, 'w', 'Без коз')}${bb(5, 'w', 'Всичко коз')}${bids.includes('k') ? bb('k', 'dbl', 'Контра') : ''}${bids.includes('r') ? bb('r', 'dbl', 'Реконтра') : ''}${bb('p', 'pass', 'Пас')}</div>` : ''}</div>
      <footer class="hand">${Talk.btns(v.seats)}${Hand.btn()}${host && !Talk.real(v.seats) ? `<button class="tipb" data-do="tip" aria-label="Подсказка" title="Подсказка" ${mine && (G.ph === 'bid' || G.ph === 'play') ? '' : 'disabled'}><svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.500 18.500q0-2.500-2-4.500a7 7 0 1 1 11 0q-2 2-2 4.500zM10.500 22.500h5"/></svg></button>` : ''}<p class="msg ${tip ? 'tipm' : you ? 'you' : ''}" role="status">${esc(msg)}<span id="tick"></span></p><div class="cards">${mySorted.map((c, i) => `<div class="slot" style="--i:${i}"><button class="card ${G.ph === 'play' && mine ? can.includes(c) ? 'can' : 'no' : ''} ${tip && tip.x === c ? 'tip' : ''}" data-do="play" data-x="${c}" ${can.includes(c) ? '' : 'disabled'} aria-label="${K.label(c)}">${K.svg(c)}</button></div>`).join('')}</div></footer></section>`;
  }

  let turnV = -1, turnAt = 0, hold = false, tickAt = 0;
  function show(v) {
    prev = view; view = v;
    const G = v.G, P = prev && prev.G;
    if (G && G.v !== turnV) { turnV = G.v; turnAt = Date.now() - (+v.t || 0); }
    const live = active && S.at === 'game' && P && G, was = live ? snap() : null;
    // Последната ръка се прибира, преди да излезе резултатът.
    if (live && (P.ph === 'trick' || P.ph === 'down') && (G.ph === 'result' || G.ph === 'over')) { hold = true; setTimeout(() => { hold = false; if (!active || !view || !view.G || view.G.no !== G.no) return; results(); finale(view); }, 950); }
    if (G && G.ph === 'over' && active && mySeat(v) >= 0) { const us = mySeat(v) & 1; Stats.add('belot', [v.code, G.target, G.no, G.sc, G.hist], G.sc[us] > G.sc[1 - us] ? 'w' : 'l', Talk.real(v.seats) ? 'people' : me.level); }
    draw(); tick(); if (live && mySeat(v) >= 0) react(v, P, was);
    if (active) Talk.show(v.code || 'belot', v.talk, host ? 'me' : uid, { send, phr: SAY.slice(0, PICK), skip: true });
  }
  /** Последните секунди за ход, само онлайн и само когато на ход е човек. */
  function tick() {
    const e = document.getElementById('tick'), G = view && view.G; if (!e || !G) return;
    const s = view.seats[G.turn], left = Math.ceil(((+view.lim || TURN) - (Date.now() - turnAt)) / 1000);
    e.textContent = view.multi && !lost && s.k !== 'bot' && s.on && (G.ph === 'bid' || G.ph === 'play') && left <= WARN ? ` · ${Math.max(0, left)} сек` : '';
    if (e.textContent && G.turn === mySeat(view) && left <= 10 && left > 0 && left !== tickAt) { tickAt = left; Fx.play('tick'); }
  }
  setInterval(() => { if (active) tick(); }, 500);

  // ================= звук и движение =================
  /** Къде са картите и играчите, преди екранът да се смени. */
  function snap() {
    const r = e => e && e.getBoundingClientRect(), seats = [0, 1, 2, 3].map(q => r(app.querySelector(q ? `.p${q} .mini` : '.cards'))), names = [0, 1, 2, 3].map(q => r(app.querySelector(q ? `.p${q} .nm` : '.msg')));
    return { seats: seats.map((x, q) => x && x.width ? x : names[q]), hand: Object.fromEntries([...app.querySelectorAll('.cards .card')].map(e => [e.dataset.x, r(e)])),
      trick: [...app.querySelectorAll('.tr')].map(e => ({ c: e.dataset.c, r: r(e), node: e.firstElementChild.cloneNode(true) })), table: r(app.querySelector('.table')) };
  }
  /** Гласът на място i: мъжки или женски, и всеки с малко различна височина. */
  const tuneOf = (v, i) => ({ f: v.seats[i].f === 'f', rate: [1, .97, 1.06, 1.03][i] });
  /** Раздаване: на пакети от раздаващия към всеки, както на истинска маса. */
  function dealing(G, my, was, old) {
    const from = was.seats[(G.dealer - my + 4) & 3], first = !old, packs = first ? [[0, 3], [3, 5]] : [[5, 8]]; if (!from) return;
    const small = { left: from.left + from.width / 2 - 18, top: from.top + from.height / 2 - 27, width: 36, height: 54 }; let n = 0;
    const mineEls = [...app.querySelectorAll('.cards .slot')], fresh = mineEls.filter(e => !old || !old.includes(+e.firstElementChild.dataset.x));
    if (old) mineEls.forEach(e => { if (!fresh.includes(e)) Fx.fly(e, was.hand[e.firstElementChild.dataset.x], { ms: 420 }); });
    for (const [a, b] of packs) for (let k = 1; k <= 4; k++, n++) {
      const q = (G.dealer + k - my + 4) & 3, els = q ? [...app.querySelectorAll(`.p${q} .mini i`)].slice(a, b) : fresh.slice(first ? a : 0, first ? b : 3), t = n * 130 + (first ? 60 : 420);
      els.forEach((e, i) => { Fx.fly(e, small, { delay: t + i * 26, ms: 330, turn: q ? 120 : -30 }); if (!q) Fx.cover(e, t + i * 26 + 250); });
      for (let i = 0; i < b - a; i++) Fx.play('deal', (t + i * 40) / 1000);
    }
    if (first) Fx.late(app.querySelector('.bids'), 1000);
  }
  /** Сравнява предишното и новото състояние и показва какво се е случило. */
  function react(v, P, was) {
    const G = v.G, my = mySeat(v), p = i => (i - my + 4) & 3, us = my & 1, box = was.table, who = i => i === my ? 'Ти' : esc(clean(v.seats[i].n)), at = q => app.querySelector(`.p${q} .say`), table = app.querySelector('.table');
    v.seats.forEach((s, i) => { if (SAY[s.say] && prev.seats[i].say !== s.say && (i === my || !Talk.muted())) { Fx.play('pop'); Fx.say('s' + s.say, tuneOf(v, i)); Fx.pop(at(p(i))); } });
    if (!P || G.v === P.v || !Array.isArray(P.hands[my])) return;
    const myTurn = g => g.turn === my && (g.ph === 'bid' || g.ph === 'play');
    if (G.no !== P.no) { dealing(G, my, was); if (myTurn(G)) setTimeout(() => Fx.play('turn'), 1300); return; }
    // Обявяване
    if (G.bids.length > P.bids.length) {
      const { s, b } = G.bids[G.bids.length - 1], big = b === 'k' || b === 'r', end = P.ph === 'bid' && G.ph === 'play';
      Fx.say(b, tuneOf(v, s)); Fx.pop(at(p(s)));
      if (big) {
        Fx.play(b === 'k' ? 'kontra' : 'rekontra'); Fx.flash('#b3152f', .3); Fx.shake(table, b === 'k' ? 1 : 1.5);
        Fx.banner(`<b>${bidName(b)}!</b><small>${who(s)}</small>`, b === 'k' ? 'kon' : 'rek', box, 1500); Fx.embers(b === 'k' ? 14 : 28, box, ['#b3152f', '#e0142f', '#dba84a']);
      } else Fx.play('bid');
      if (end) {
        dealing(G, my, was, P.hands[my]); setTimeout(() => {
          if (!active || !view || !view.G || view.G.no !== G.no) return; Fx.play('seal');
          Fx.banner(`<i class="em-${G.con.t < 4 ? 's' : G.con.t === 4 ? 'n' : 'a'}">${G.con.t < 4 ? K.suitSvg(G.con.t) : G.con.t === 4 ? K.suitSvg(3) + '<u></u>' : [0, 1, 2, 3].map(K.suitSvg).join('')}</i><b>${CON[G.con.t]}</b><small>${who(G.con.s)}${G.con.m > 1 ? MUL[G.con.m] : ''}</small>`, 'con-b', box, 1700);
        }, 620);
      }
    }
    // Изиграна карта
    const add = G.trick.filter(x => !P.trick.some(y => y.c === x.c));
    if (add.length) {
      Fx.play('card');
      for (const { s, c } of add) { const q = p(s); Fx.fly(app.querySelector(`.tr[data-c="${c}"]`), q ? was.seats[q] : was.hand[c], { ms: 270, turn: q ? [0, 70, 160, -70][q] : 0 }); }
      const { s, c } = add[add.length - 1];
      if (G.belSay === s) {
        Fx.play('belot'); Fx.say('belot', tuneOf(v, s), .12); const k = (c >> 3) * 8;
        Fx.banner(`<div class="kq"><div class="card">${K.svg(k + 5)}</div><div class="card">${K.svg(k + 6)}</div></div><b>Белот!</b><small>${who(s)}</small>`, 'bel', box, 1500); Fx.embers(26, box, ['#dba84a', '#f0b95a', '#fff3d2']);
      } else if (G.ann[s].length && !P.ann[s].length) {
        Fx.play('ann'); G.ann[s].forEach((a, i) => Fx.say(a === 'c' ? 'c' : 't' + Math.min(5, a), tuneOf(v, s), .15 + i * .5)); Fx.pop(at(p(s)));
      }
    }
    // Свалени карти
    if (G.down && !P.down) {
      const { s, cards, bel } = G.down, n = cards.length; Fx.clear(); Fx.say('down', tuneOf(v, s));
      for (let i = 0; i < n; i++) Fx.play('deal', .05 + i * .07);
      setTimeout(() => { if (!active || !view || !view.G || !view.G.down) return; Fx.play('kontra'); Fx.shake(app.querySelector('.table'), 1.4); Fx.embers(34, box, ['#dba84a', '#f0b95a', '#fff3d2']); }, n * 70 + 230);
      bel.forEach((i, k) => Fx.say('belot', tuneOf(v, i), 1.1 + k * .5));
      return;
    }
    // Прибрана ръка
    if (P.ph === 'trick' && G.ph !== 'trick') {
      const w = P.turn; Fx.play('sweep'); Fx.sweep(was.trick, was.seats[p(w)]);
    }
    if (myTurn(G) && !(myTurn(P) && P.ph === G.ph)) { setTimeout(() => Fx.play('turn'), G.ph === 'play' && P.ph === 'bid' ? 1500 : 0); if (v.multi && me.sound) try { navigator.vibrate?.(35); } catch {} }
  }
  /** Звукът и ефектите на резултата. */
  function finale(v) {
    const G = v.G, us = mySeat(v) & 1, r = G.res, ours = (G.con.s & 1) === us, good = r.add[us] > r.add[1 - us];
    if (G.ph === 'over') { const w = G.sc[us] > G.sc[1 - us]; Fx.play(w ? 'win' : 'lose'); Fx.say(w ? 'win' : 'lose', 1, .5); if (w) Fx.embers(46); return; }
    if (r.valat >= 0) { Fx.play('kapo'); Fx.say('kapo', 1, .15); if (r.valat === us) Fx.embers(34); return; }
    if (r.kind === 'inside') { Fx.play('inside'); Fx.flash('#e9e0ff', .5); Fx.say('inside', 1, .35); if (!ours) setTimeout(() => Fx.play('made'), 900); return; }
    if (r.kind === 'hang') { Fx.play('lost'); Fx.say('hang', 1, .2); return; }
    Fx.play(good ? 'made' : 'lost'); if (ours) Fx.say('made', 1, .3);
  }
  let last = '', dlgFor = '';
  function draw() {
    if (!active) return;
    let html;
    if (S.at === 'home') html = home();
    else if (S.at === 'wait') html = wait();
    else if (!view) html = (S.t = 'Чакам масата…', wait());
    else if (mySeat(view) < 0) html = (S.t = view.G || view.seats.every(s => s.k !== 'free') ? 'Масата е пълна.' : 'Сядаш на масата…', wait());
    else if (view.G && !Array.isArray(view.G.hands[mySeat(view)])) html = (S.t = 'Сядаш на масата…', wait());
    else html = view.G ? table(view) : lobby(view);
    if (html !== last) {
      const f = document.activeElement, key = f && f.dataset && f.dataset.do ? `[data-do="${f.dataset.do}"][data-x="${f.dataset.x}"]` : null;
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
    if (!end || my < 0) { if (dlgFor.startsWith('res')) { dlgFor = ''; dlg.close(); } return; }
    const us = my & 1, r = G.res, won = view.ready.includes(my), waits = view.seats.filter((s, i) => s.k !== 'bot' && s.on && !view.ready.includes(i)).map(s => clean(s.n)), tag = `res${G.no}${G.ph}${won}${won ? waits.join() : ''}${view.more || ''}`;
    if (dlgFor === tag || hold) return;
    const taker = clean(view.seats[G.con.s].n), ours = (G.con.s & 1) === us, cell = (t, a) => `<tr><td>${t}</td><td>${a[us]}</td><td>${a[1 - us]}</td></tr>`;
    const what = r.kind === 'made' ? (ours ? 'Изкарахте я!' : 'Изкараха я') : r.kind === 'hang' ? 'Висяща игра' : ours ? 'Вътре сте!' : 'Вкарахте ги!';
    const val = [0, 1].map(i => r.valat === i ? 90 : 0);
    const over = G.ph === 'over', win = G.sc[us] > G.sc[1 - us];
    open(`<h2>${over ? win ? 'Победа!' : 'Загуба' : what}</h2>${over ? `<p class="stat"><b>${G.sc[us]} : ${G.sc[1 - us]}</b></p>` : ''}
      <p>${conHtml(G.con)}, обявена от ${G.con.s === my ? 'теб' : esc(taker)}${over ? `. ${what}` : ''}</p>
      <table><thead><tr><th></th><th>Ние</th><th>Вие</th></tr></thead><tbody>${cell(G.con.t === 4 ? 'Карти (×2)' : 'Карти', r.raw.map(x => x * (G.con.t === 4 ? 2 : 1)))}
      ${r.decl[0] + r.decl[1] ? cell('Анонси', r.decl) : ''}${r.bel[0] + r.bel[1] ? cell('Белот', r.bel) : ''}${r.valat >= 0 ? cell('Капо', val) : ''}
      ${cell('<b>Записани</b>', r.add)}<tr class="sum"><td>Общо</td><td>${G.sc[us]}</td><td>${G.sc[1 - us]}</td></tr></tbody></table>
      ${(r.shown || []).map(d => `<p class="ann"><b>${esc(clean(view.seats[d.s].n))}</b> <b>${kindOf(d.c).join(' ')}</b> ${little(d.c)}</p>`).join('')}
      ${(r.belWho || []).map(d => `<p class="ann"><b>${esc(clean(view.seats[d.s].n))}</b> <b>Белот 20</b> ${little([(d.c & 24) + 5, (d.c & 24) + 6])}</p>`).join('')}
      ${r.kind === 'hang' ? `<p>Висят ${pts(r.left)} за победителя в следващото раздаване.</p>` : r.was ? `<p>Включени са и ${pts(r.was)} от висяща игра.</p>` : ''}
      ${!over && Math.max(...G.sc) >= G.target ? `<p>${r.valat >= 0 ? 'С капо не се излиза: играе се още едно раздаване.' : 'Равенство: играе се още едно раздаване.'}</p>` : ''}
      ${over ? `${More.html(view, host, my, i => clean(view.seats[i].n))}${host && view.multi ? '<button class="btn" data-do="regroup">Смени отборите</button>' : ''}<button class="btn ghost" data-do="leave">Излез</button>`
        : won ? `<p role="status" style="margin-top:12px;font-weight:700">Чакаме ${esc(waits.join(', ') || 'другите')}…</p>` : '<button class="btn main" data-do="next">Следващо раздаване</button>'}`, tag);
  }
  function scoreSheet() {
    const G = view.G, us = mySeat(view) & 1;
    open(`<h2>Резултат до ${G.target}</h2>${G.hist.length ? `<table><thead><tr><th>Договор</th><th>Ние</th><th>Вие</th></tr></thead><tbody>${G.hist.map(h => `<tr><td>${conHtml({ t: h[2], m: h[4] })}${h[5] ? ` (висят ${h[5]})` : ''}</td><td>${h[us]}</td><td>${h[1 - us]}</td></tr>`).join('')}<tr class="sum"><td>Общо</td><td>${G.sc[us]}</td><td>${G.sc[1 - us]}</td></tr></tbody></table>` : '<p>Още няма завършено раздаване.</p>'}<button class="btn" data-do="close">Затвори</button>`);
  }
  const lastTrick = () => { const L = view.G.last; if (L) open(`<h2>Последна ръка</h2><div class="last">${L.cards.map(x => `<div><div class="card" role="img" aria-label="${K.label(x.c)}">${K.svg(x.c)}</div>${x.s === L.w ? '<b>' : ''}${esc(clean(view.seats[x.s].n))}${x.s === L.w ? '</b>' : ''}</div>`).join('')}</div><button class="btn" data-do="close">Затвори</button>`); };
  const menu = () => open(`<h2>Меню</h2>${view.multi ? `<p>Маса <b>${esc(view.code)}</b></p>` : ''}<button class="btn" data-do="rules">Правила</button><button class="btn" data-do="score">Резултат по раздавания</button><button class="btn" data-do="pick">Маса и гръб на картите</button><button class="btn" data-do="sound" aria-pressed="${me.sound}">Звук: ${me.sound ? 'включен' : 'изключен'}</button><button class="btn" data-do="voice" aria-pressed="${me.voice}">Гласове: ${me.voice ? 'включени' : 'изключени'}</button>${host ? '<button class="btn" data-do="reset">Започни отначало</button>' : ''}${host && view.multi ? '<button class="btn" data-do="reseat">Смени местата</button>' : ''}<button class="btn" data-do="ask">Излез от играта</button><button class="btn main" data-do="close">Обратно към играта</button><p class="hint">Гласовете са компютърни.</p>`);
  const rules = () => open(`<h2>Правила</h2>
    <p>Играят два отбора по двама, партньорите седят един срещу друг. Раздават се 5 карти, следва обявяване и още 3 карти. Печели отборът, който пръв стигне 151, а при бързо раздаване 51 или 101.</p>
    <h3>Обявяване</h3><p>Във възходящ ред: спатия, каро, купа, пика, без коз, всичко коз. Противникът може да каже контра (×2), а обявилите да отговорят с реконтра (×4). Тогава победителят взема всичко.</p>
    <h3>Сила и точки</h3><table><thead><tr><th>Коз</th><th>Без коз</th></tr></thead><tbody>${[['J 20', 'A 11'], ['9 14', '10 10'], ['A 11', 'K 4'], ['10 10', 'Q 3'], ['K 4', 'J 2'], ['Q 3', '9 0'], ['8 0', '8 0'], ['7 0', '7 0']].map(([a, b]) => { const f = x => { const [r, n] = x.split(' '); return `<b>${r}</b> – ${n}`; }; return `<tr><td>${f(a)}</td><td>${f(b)}</td></tr>`; }).join('')}</tbody></table>
    <p>Последната ръка носи още 10. При без коз точките се удвояват.</p>
    <h3>Игра</h3><p>Отговаря се на исканата боя. Нямаш ли я и противник държи ръката, цакаш, а ако вече е цакано, надцакваш. Не можеш ли да надцакаш, играеш каквото искаш. На коз и при всичко коз се качва, ако може. Непозволените карти са затъмнени.</p>
    <h3>Анонси</h3><p>Терца (3 поредни) 20, кварта (4) 50, квинта (5 и повече) 100, каре 100, каре деветки 150, каре валета 200. Казват се с първата ти карта. Преди да я играеш, виждаш своите и с докосване можеш да премълчиш някой. При поредните и при каретата точките взема отборът с по-силния анонс. Белот (поп и дама коз) е 20 и се пита, когато играеш едната от двете карти. Белотът и терцата се броят поотделно, дори да са с едни и същи карти. При без коз няма анонси.</p>
    <h3>Свалям картите</h3><p>Ако си на ход и никой не може да ти вземе повече ръка, излиза бутон „Свалям картите!“. Всички останали ръце стават твои наведнъж. Белот, който още е в нечия ръка, пак се брои.</p>
    <h3>Записване</h3><p>Обявилият отбор трябва да има повече точки от другия, иначе е вътре и всичко отива при противника. При равенство играта е висяща: точките му чакат победителя в следващото раздаване. Капо (всички ръце) носи 90, но с капо не се излиза.</p>
    <button class="btn main" data-do="close">Затвори</button>`);
  const pick = () => open(`<h2>Изглед</h2><h3>Маса</h3>${cloths()}<h3>Гръб на картите</h3>${backs()}<button class="btn main" data-do="close">Готово</button>`);
  function toast(t) { document.querySelector('.toast')?.remove(); const e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = t; document.body.append(e); setTimeout(() => e.remove(), 2500); }

  const url = () => location.href.split('#')[0] + '#belot-' + view.code;
  const DO = {
    solo, rules, leave, menu, pick,
    cloth(x) { cloth(x); store.set('cloth', me.cloth); if (dlg.open) pick(); else draw(); },
    back(x) { me.back = x; Backs.set(x); if (dlg.open) pick(); else draw(); },
    no: x => send({ k: 'no', x: +x }), regroup: () => { dlgFor = ''; dlg.close(); host.regroup(); },
    qsound() { Fx.on.sound = me.sound = !me.sound; store.set('sound', me.sound); Fx.play('turn'); draw(); },
    qvoice() { Fx.on.voice = me.voice = !me.voice; store.set('voice', me.voice); if (me.voice) Fx.say('belot'); else Fx.hush(); draw(); },
    sound() { DO.qsound(); menu(); }, voice() { DO.qvoice(); menu(); },
    score: scoreSheet, last: lastTrick,
    open: () => openTable(), join: () => join(document.getElementById('code').value), table: x => join(x),
    resume() { const s = store.get('save', null); if (!s) return draw(); Hub.rename(s.seats); if (s.multi) return openTable(s); host = new Host(false, s.seats, s.G, ''); S = { at: 'game' }; host.changed(); },
    level(x) { me.level = x; store.set('level', x); if (x === 'top') BelotTop.warm(); else BelotTop.stop(); draw(); },
    seat(x) {
      x = +x; if (!host) return send({ k: 'seat', x });
      if (picked < 0) { if (host.seats[x].k === 'free') return host.place(mySeat(view), x); picked = x; return draw(); }
      const i = picked; picked = -1; if (i === x) return draw(); host.place(i, x);
    },
    reseat: () => open(`<h2>Смяна на местата?</h2><p>Играта спира, резултатът се губи и всички се връщат на масата. Там избираш кой къде да седне.</p><button class="btn main" data-do="close">Не, играй нататък</button><button class="btn ghost" data-do="regroup">Да, смени местата</button>`), start: () => host.start(me.target), again: () => { dlgFor = ''; dlg.close(); host.start(host.G ? host.G.target : me.target); }, more: () => send({ k: 'more' }), target(x) { me.target = +x; store.set('target', me.target); if (host && !host.G) host.changed(); else draw(); },
    tip() {
      const G = host && host.G, my = view && mySeat(view); if (!G || G.turn !== my || (G.ph !== 'bid' && G.ph !== 'play')) return;
      const x = G.ph === 'bid' ? Bot.chooseBid(G, my, 'hard') : Bot.chooseCard(G, my, 'hard'); hint = { v: G.v, x, t: Bot.why(G, my, x) }; draw();
    },
    bid: x => send({ k: 'bid', x: /\d/.test(x) ? +x : x, v: view.G.v }), play(x) {
      const G = view.G, my = mySeat(view); if (B.isBelot(G.hands[my], G.trick, G.con.t, +x)) { askBel = { c: +x, v: G.v }; return draw(); }
      DO.put(+x);
    },
    put(c, bel) { const G = view.G, l = myAnn(G, mySeat(view)); askBel = null; send({ k: 'play', x: c, v: G.v, bel, ann: l.length && mum.no === G.no ? l.map((_, i) => i).filter(i => !mum.off.includes(i)) : undefined }); },
    bel(x) { if (askBel) DO.put(askBel.c, x === '1'); },
    ann(x) { const no = view.G.no, i = +x[0]; if (mum.no !== no) mum = { no, off: [], done: [] }; mum.off = mum.off.filter(y => y !== i); if (x[1] === '0') mum.off.push(i); mum.done.push(i); draw(); },
    reann(x) { mum.done = mum.done.filter(y => y !== +x); draw(); },
    reset: () => open(`<h2>Отначало?</h2><p>Резултатът се нулира и картите се раздават наново.${view.multi ? ' Това важи за всички на масата.' : ''}</p><button class="btn main" data-do="close">Не, играй нататък</button><button class="btn ghost" data-do="reset2">Да, отначало</button>`),
    reset2() { DO.again(); Fx.clear(); },
    down: () => send({ k: 'down', v: view.G.v }),
    next: () => send({ k: 'next', no: view.G.no }),
    close() { dlgFor = ''; dlg.close(); draw(); },
    ask: () => open(`<h2>Да излезеш ли?</h2><p>${host ? view.multi ? 'Ти си домакин, затова играта ще свърши за всички.' : 'Играта няма да се запази.' : 'Бот ще играе вместо теб. Можеш да се върнеш със същия код.'}</p><button class="btn main" data-do="close">Остани</button><button class="btn ghost" data-do="leave">Излез</button>`),
    accept: () => join(joinCode), decline() { invited = false; joinCode = ''; S = { at: 'home' }; Hub.setHash('belot'); draw(); },
    share() { navigator.share({ title: 'Белот', text: `Ела на маса ${view.code} в белота`, url: url() }).catch(() => {}); },
    async copy() { try { await navigator.clipboard.writeText(url()); toast('Линкът е копиран. Прати го на приятелите си.'); } catch { toast(url()); } }
  };
  document.addEventListener('click', e => {
    if (active) Fx.unlock();
    const b = active && e.target.closest('[data-do]'); if (b && !b.disabled) DO[b.dataset.do](b.dataset.x); });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'code') DO.join(); });
  dlg.addEventListener('cancel', e => { if (dlgFor.startsWith('res')) e.preventDefault(); else { dlgFor = ''; setTimeout(draw); } });

  Net.watchTables('belot', t => { tables = t; if (S.at === 'home') draw(); });
  Hub.register('belot', {
    /** arg: код на маса от линк за покана. */
    mount(arg) { active = true; last = ''; brain(); if (me.level === 'top') BelotTop.warm(); cloth(store.get('cloth', 'red')); if (arg && S.at === 'home') { joinCode = arg; invited = true; } draw(); },
    /** Връща false, ако тече игра: тогава първо пита играча. */
    unmount() {
      // Игра без приятели: излиза веднага, а запазеното остава и главната показва „Продължи“.
      if (S.at === 'game' && view && host && !view.multi) { host.close(); host = view = prev = null; S = { at: 'home' }; }
      if (S.at === 'game' && view) { if (!dlg.open || !dlgFor.startsWith('res')) DO.ask(); return false; }
      if (S.at === 'wait') leave();
      active = invited = false; BelotTop.stop(); Fx.clear(); dlg.close(); S = { at: 'home' }; return true;
    }
  });
})();
