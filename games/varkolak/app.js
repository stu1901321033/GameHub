/* Върколак: екрани и водене на играта. */
(function () {
  const V = Varkolak, Bot = VarkolakBot, A = VarkolakArt, T = VarkolakTajna, R = V.ROLES;
  let active = false;
  const app = document.getElementById('app'), dlg = document.getElementById('dlg');
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('varkolak.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { v === null ? localStorage.removeItem('varkolak.' + k) : localStorage.setItem('varkolak.' + k, JSON.stringify(v)); } catch {} }
  };
  // Самоличност и ключ за този раздел: след презареждане играчът си връща мястото и ролята.
  const tab = (() => { const n = { u: Math.random().toString(36).slice(2, 12) }; try { return JSON.parse(sessionStorage.varkolak ||= JSON.stringify(n)); } catch { return n; } })();
  const uid = tab.u;
  let pairP; const myPair = () => pairP ||= (async () => { if (!tab.key) { tab.key = await T.pair(); try { sessionStorage.varkolak = JSON.stringify(tab); } catch {} } return tab.key; })();
  const clean = n => String(n ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 14);
  const BOTS = ['Бай Ганчо', 'Пенка', 'Митко', 'Стоянка', 'Васко', 'Радка', 'Гошо', 'Цонка', 'Пешо', 'Минка', 'Дядо Йоцо', 'Кера', 'Тошо', 'Злата', 'Кольо', 'Невена', 'Рангел'];
  const ROOM_MAX = 6; // в Claude цялото състояние трябва да е под 4 KB
  const me = { get name() { return clean(Hub.nick()) || 'Играч'; }, set name(n) { Hub.nick(n); } };
  const CONF = { n: 10, deck: 'classic', min: 3, ev: true, mayor: true, own: null, lvl: 'mid' };
  const conf0 = () => { const c = { ...CONF, ...store.get('conf', {}) }; if (!V.DECKS[c.deck] && !(c.deck === 'own' && c.own)) c.deck = 'classic'; c.n = Math.min(V.MAX, Math.max(V.MIN, c.n | 0)); return c; };
  let S = { at: 'home' }, host = null, link = null, view = null, book = { g: null, l: [] };
  let tables = [], joinCode = '', invited = false, sel = { tk: -1, t: [] }, endAt = 0, endTk = -1, lost = false, early = null;
  const bits = m => { const a = []; for (let i = 0; i < V.MAX; i++) if (m >> i & 1) a.push(i); return a; };
  // Списък с роли като по един знак за роля, за да се събере в 4 KB.
  const KEYS = Object.keys(R), pack = a => a.map(r => String.fromCharCode(48 + KEYS.indexOf(r))).join(''), unpack = t => [...t].map(c => KEYS[c.charCodeAt(0) - 48]);
  const has = (m, i) => !!(m >> i & 1);

  // ================= домакин =================
  const RUSH = 12000; // толкова преди края на нощта вълците ботове спират да чакат
  const SPEED = window.VARKOLAK_SPEED || 1; // само за проверките
  const SHOW = { dawn: 5500, event: 6500, count: 5000, exile: 5000 }, LIMIT = { roles: 45, night: 60, react: 30, vote: 35, defend: 40 };
  class Host {
    constructor(multi, seats, G, code, conf) { Object.assign(this, { multi, seats, G, code, conf, gid: Date.now(), net: null, dead: false, pt: -1, end: 0, keys: null, shared: new Map(), pub: 0 }); if (G && !G.prop) Object.assign(G, { prop: {}, deal: [], pass: 0 }); } // игра, запазена преди гласуването на глутницата
    seatOf(pid) { return this.seats.findIndex(x => x.pid === pid); }
    pubState() {
      const s = { code: this.code, multi: this.multi, gid: this.gid, seats: this.seats.map(x => ({ n: x.n, k: x.k, f: x.k === 'me' ? Hub.face() : x.k === 'bot' ? undefined : x.f, ...(x.k === 'net' ? { u: x.u, on: x.on ? 1 : 0 } : {}) })) };
      if (this.G) { s.G = V.view(this.G); s.left = this.end ? Math.max(0, Math.round((this.end - Date.now()) / 1000)) : 0; }
      else { const { own, ...c } = this.conf; s.conf = c; if (c.deck === 'own') s.conf.own = own; }
      const m = More.list(this); if (m) s.more = m;
      return s;
    }
    state(i) { const s = this.pubState(); if (this.G && i >= 0) s.me = V.priv(this.G, i); return s; }
    changed() {
      if (this.dead) return;
      const G = this.G; this.clock();
      store.set('save', G && G.ph !== 'over' ? { multi: this.multi, code: this.code, conf: this.conf, G, gid: this.gid, keys: this.keys, seats: this.seats.map(x => ({ ...x, on: false, pid: null })) } : null);
      show(this.state(this.seats.findIndex(x => x.k === 'me')));
      if (this.net) Net.inClaude ? this.seal() : this.net.publish(pid => JSON.parse(JSON.stringify(this.state(pid === null ? -1 : this.seatOf(pid)))));
      this.plan();
    }
    /** В Claude: общо състояние за всички + шифрована част за всеки гост. */
    async seal() {
      const my = ++this.pub, s = this.pubState(); s.hk = this.keys.pub;
      if (this.G) {
        const to = this.seats.map((x, i) => [x, i]).filter(([x]) => x.k === 'net' && x.key), P = to.map(([, i]) => { const p = V.priv(this.G, i); p.x = p.x.slice(-10); if (p.all) p.all = pack(p.all); return p; });
        s.G.deck = pack(s.G.deck);
        const pad = Math.max(0, ...P.map(T.size)); s.sec = {};
        await Promise.all(to.map(async ([x], j) => { try { s.sec[x.u] = await T.seal(await this.key(x), P[j], pad); } catch {} }));
        let k = 40; s.G.log = this.G.log.slice(-k); while (k && T.size(s) > 3900) s.G.log = this.G.log.slice(-(--k) || this.G.log.length);
      }
      if (my === this.pub && !this.dead) this.net.publish(() => s);
    }
    key(x) { if (!this.shared.has(x.key)) this.shared.set(x.key, T.shared(this.keys.prv, x.key)); return this.shared.get(x.key); }
    auto(i) { const x = this.seats[i]; return x.k === 'bot' || (x.k === 'net' && !x.on); }
    clock() {
      const G = this.G; if (!G || this.pt === G.tk) return;
      this.pt = G.tk; const sec = !this.multi ? 0 : G.ph === 'day' ? this.conf.min * 60 : LIMIT[G.ph] || 0;
      this.end = sec ? Date.now() + sec * 1000 : 0;
    }
    plan() {
      clearTimeout(this.timer);
      const G = this.G; if (!G || G.ph === 'over' || this.dead) return;
      const w = V.waiting(G), alone = !this.seats.some((x, i) => !this.auto(i) && G.pl[i].a), q = alone ? .5 : 1;
      const later = (ms, f) => { ms /= SPEED; this.timer = setTimeout(() => { if (!this.dead) { f(); this.changed(); } }, this.end ? Math.max(0, Math.min(ms, this.end - Date.now())) : ms); };
      if (!w.length) return later((SHOW[G.ph] || 1500) * (alone ? .7 : 1), () => V.force(G));
      const late = () => this.end && Date.now() >= this.end, move = i => { if (!V.act(G, i, Bot.move(V.view(G), V.priv(G, i), i, this.conf.lvl))) { V.act(G, i, { k: 'ready', tk: G.tk }) || V.act(G, i, { k: 'pick', tk: G.tk, t: [] }) || V.act(G, i, { k: 'vote', tk: G.tk, t: null }); } };
      let b = w.filter(i => this.auto(i));
      const H = V.hunters(G), own = i => !G.done[i] && V.ask(G, i);
      // Вампирите ботове чакат избора на хората сред тях, а вълците ботове изчакват предложението им.
      if (G.ph === 'night' && G.step === 1) b = b.filter(i => { const m = V.priv(G, i).m || 0; return H.includes(i) ? own(i) || this.pack(i, H) !== undefined : G.pl[i].r !== 'vampir' || !w.some(j => has(m, j) && !this.auto(j)); });
      if (b.length) return later((G.ph === 'day' || G.ph === 'defend' ? 1700 : G.ph === 'night' ? 1600 : 1000) * q, () => {
        if (late()) return V.force(G);
        if (G.ph === 'day' || G.ph === 'defend') return move(b[Math.floor(Math.random() * b.length)]);
        const tk = G.tk; V.shuffle(b).forEach(i => {
          if (G.tk !== tk || !V.waiting(G).includes(i)) return;
          const h = V.hunters(G); if (!h.includes(i)) return move(i);
          const t = this.pack(i, h); if (t !== undefined) V.act(G, i, { k: 'prop', tk, t });
          if (G.tk === tk && own(i)) V.act(G, i, Bot.move(V.view(G), { ...V.priv(G, i), h: null }, i, this.conf.lvl));
        });
      });
      if (!this.end) return;
      const r = this.end - RUSH - Date.now(); r > 0 && H.some(i => this.auto(i)) ? later((r + 100) * SPEED, () => {}) : later(1e9, () => V.force(G));
    }
    /** Какво предлага вълк бот: -1 = без жертва, undefined = чака хората в глутницата. Един бот дава идея, останалите се присъединяват към хората. */
    pack(i, H) {
      const G = this.G, P = G.prop, men = H.filter(j => !this.auto(j)), said = men.filter(j => j in P), rush = this.end && this.end - Date.now() < RUSH;
      const top = a => { const c = {}; a.forEach(j => c[P[j]] = (c[P[j]] || 0) + 1); return +Object.keys(c).sort((x, y) => c[y] - c[x] || x - y)[0]; };
      const any = Object.keys(P).map(Number), idea = () => Bot.move(V.view(G), V.priv(G, i), i, this.conf.lvl).t; let t;
      if (said.length && (said.length === men.length || rush)) t = top(said);
      else if (men.length && !rush) return any.length ? undefined : idea();
      else t = any.length ? top(any) : idea();
      return t === P[i] ? undefined : t;
    }
    act(i, a) {
      if (!a || typeof a !== 'object' || !this.G) return;
      if (a.k === 'skip') { if (this.multi || V.waiting(this.G).length) return; V.force(this.G); return this.changed(); }
      if (More.act(this, i, a, () => this.changed())) return;
      if (V.act(this.G, i, a)) this.changed();
    }
    async onMsg(pid, m) {
      if (!m || typeof m !== 'object') return;
      const u = String(m.u || '').slice(0, 20), n = clean(m.n) || 'Играч', f = m.f === 'f' ? 'f' : 'm', key = String(m.k || '').slice(0, 120);
      if (!u) return;
      let i = this.seats.findIndex(x => x.k === 'net' && x.u === u), dirty = false;
      if (i >= 0 && Net.inClaude && this.seats[i].key !== key) return; // чужд ключ: някой се представя за този играч
      if (i < 0) {
        if (Net.inClaude && (!key || this.seats.filter(x => x.k === 'net').length >= ROOM_MAX)) return;
        const seat = { k: 'net', u, n, pid, on: true, key, q: 0 };
        if (!this.G) { if (this.seats.length >= V.MAX) return; this.seats.push(seat); this.conf.n = Math.max(this.conf.n, this.seats.length); i = this.seats.length - 1; }
        else {
          // По време на игра влиза само излязъл играч със същото име, за да не научи нов човек чужда роля.
          i = this.seats.findIndex(x => x.k === 'net' && !x.on && (x.raw ?? x.n) === n); if (i < 0) return;
          this.seats[i] = seat;
        }
        dirty = true;
      }
      const s = this.seats[i];
      if (!s.on || s.pid !== pid || s.raw !== n || s.f !== f) { Object.assign(s, { on: true, pid, f, raw: n, n: Hub.unique(n, this.seats.filter(x => x !== s)) }); dirty = true; }
      if (dirty) this.changed();
      let acts = m.a;
      if (Net.inClaude) { if (!m.e) return; try { acts = await T.open(await this.key(s), String(m.e)); } catch { return; } }
      if (!Array.isArray(acts)) return;
      for (const a of acts.slice(-4)) if (a && a.q > s.q && Number.isFinite(a.q)) { s.q = a.q; i = this.seats.indexOf(s); if (i >= 0) this.act(i, a); }
    }
    onLeave(pid) {
      const i = this.seatOf(pid); if (i < 0) return;
      if (this.G) this.seats[i].on = false; else this.seats.splice(i, 1);
      this.changed();
    }
    deck() { const c = this.conf; return c.deck === 'own' ? Object.entries(c.own).flatMap(([r, n]) => Array(n).fill(r)) : V.deck(c.deck, c.n); }
    error() {
      const c = this.conf; if (c.deck !== 'own') return c.n < V.DECKS[c.deck].min ? `„${V.DECKS[c.deck].n}“ иска поне ${V.DECKS[c.deck].min} играчи.` : '';
      return V.deckError(this.deck(), c.n);
    }
    start() {
      if (this.error()) return;
      const names = V.shuffle(BOTS.slice()), p = this.seats.slice(); while (p.length < this.conf.n) p.push({ k: 'bot', n: names.pop() });
      this.seats = V.shuffle(p); this.gid = Date.now(); this.pt = -1; this.G = V.create(this.deck(), { ev: this.conf.ev, mayor: this.conf.mayor }); this.changed();
    }
    again() { this.G = null; this.end = 0; this.seats = this.seats.filter(x => x.k === 'me' || (x.k === 'net' && x.on)).sort((a, b) => (b.k === 'me') - (a.k === 'me')); this.changed(); }
    /** Още една веднага: същите хора и настройки, нови роли. Който е без връзка, е заменен от бот. */
    rematch() { this.again(); this.start(); }
    close() { this.dead = true; clearTimeout(this.timer); if (this.net) this.net.close(); }
  }

  // ================= връзка =================
  let out = [], hk = '', skey = null, seq = 0;
  async function flush() {
    if (!link) return; const m = { u: uid, f: Hub.face(), n: me.name }, my = link;
    if (Net.inClaude) { m.k = (await myPair()).pub; if (skey && out.length) m.e = await T.seal(await skey, out); } else m.a = out;
    if (link === my) link.publish(m);
  }
  function send(a) {
    if (host) return host.act(host.seats.findIndex(x => x.k === 'me'), a);
    if (link) { seq = Math.max(Date.now(), seq + 1); out = [...out, { ...a, q: seq }].slice(-4); flush(); }
  }
  let inN = 0;
  async function onState(s) {
    const my = ++inN;
    if (Net.inClaude && s && s.hk) {
      if (s.hk !== hk) { hk = s.hk; skey = myPair().then(k => T.shared(k.prv, s.hk)); }
      if (s.sec && s.sec[uid]) try { s = { ...s, me: await T.open(await skey, s.sec[uid]) }; } catch {}
      if (my !== inN) return;
      if (typeof s.G?.deck === 'string') s = { ...s, G: { ...s.G, deck: unpack(s.G.deck) } };
      if (typeof s.me?.all === 'string') s.me.all = unpack(s.me.all);
    }
    if (S.at === 'game') { lost = false; show(s); } else early = s;
  }
  const myName = () => { me.name = clean(document.getElementById('name')?.value ?? me.name) || 'Играч'; return me.name; };
  const newCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
  function solo() { host = new Host(false, [{ k: 'me', n: myName() }], null, '', conf0()); S = { at: 'game' }; view = null; host.changed(); }
  async function openTable(saved) {
    const code = saved ? saved.code : newCode(); if (!saved) myName();
    const h = new Host(true, saved ? saved.seats : [{ k: 'me', n: me.name }], saved ? saved.G : null, code, saved ? saved.conf : conf0());
    if (saved) h.gid = saved.gid;
    S = { at: 'wait', t: 'Отваряне на масата…' }; const my = S; draw();
    try {
      if (Net.inClaude) h.keys = saved?.keys || await T.pair();
      const net = await Net.host('varkolak-' + code, { onMsg: (p, m) => h.onMsg(p, m), onLeave: p => h.onLeave(p) });
      if (S !== my) return net.close();
      h.net = net; host = h; S = { at: 'game' }; h.changed(); wake();
    } catch (e) { fail(e, my); }
  }
  async function join(code) {
    code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) { S = { at: 'home', err: 'Кодът е от 5 букви и цифри.' }; return draw(); }
    myName(); joinCode = code; S = { at: 'wait', t: `Свързване с маса ${code}…` }; const my = S; draw();
    try {
      out = []; hk = ''; skey = null; early = null;
      const l = await Net.join('varkolak-' + code, { onState, onLost: () => { lost = true; draw(); },
        onClosed: () => { leave(); S = { at: 'home', err: 'Домакинът затвори масата.' }; draw(); } });
      if (S !== my) return l.close();
      link = l; lost = false; S = { at: 'game' }; view = null; Hub.setHash('varkolak-' + code); flush();
      if (early) { show(early); early = null; } else draw();
      wake();
    } catch (e) { fail(e, my); }
  }
  function fail(e, my) {
    if (S !== my) return; const t = e && (e.type || e.message);
    S = { at: 'home', err: t === 'peer-unavailable' ? 'Няма маса с този код. Провери го, а домакинът да държи играта отворена.' : t === 'noroom' ? 'Играта с приятели иска да влезеш в Claude и да си поканен в страницата.' : 'Връзката не се получи. Провери интернета и опитай пак.' }; draw();
  }
  function leave() {
    if (host) { host.close(); store.set('save', null); } if (link) link.close();
    host = link = view = early = null; lost = invited = false; S = { at: 'home' }; book = { g: null, l: [] }; shut(); Hub.setHash('varkolak'); draw();
  }
  let lock; const wake = async () => { try { lock = await navigator.wakeLock.request('screen'); } catch {} };
  document.addEventListener('visibilitychange', () => { if (active && !document.hidden && (link || host?.multi)) wake(); });

  // ================= начало и маса =================
  const seg = (k, opts, v) => `<span class="seg">${opts.map(([x, t]) => `<button type="button" data-do="${k}" data-x="${x}" aria-pressed="${x === v}">${t}</button>`).join('')}</span>`;
  const row = [0, 1, 2, 3, 4].map(i => A.house(i, i === 2 ? 'foe' : '')).join('');
  const scene = x => `<div class="poster"><i class="moon"></i>${A.sky}<div class="wolf" aria-hidden="true"><svg viewBox="0 0 200 142"><path d="M62 142l5-34-12-46 25 17q9-6 20-6t20 6l25-17-12 46 5 34z" fill="#050409"/><path d="M61 69l5 21 10-12zM139 69l-5 21-10-12z" fill="#4b1430"/><path d="M78 96l14 5-12 4zM122 96l-14 5 12 4z" fill="#e0142f"/><path d="M91 119q9-5 18 0l-9 9z" fill="#4b5396"/><path d="M84 131l4 6 4-6 4 6 4-6 4 6 4-6 4 6 4-6" fill="none" stroke="#fff8ec" stroke-width="2.500" stroke-linejoin="round"/></svg></div><div class="street" aria-hidden="true">${row}</div>${x}</div>`;
  /** Отворен е линк за покана: само прякорът и един бутон. */
  const invite = () => `${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}<p class="inv">Канят те на маса</p><p class="code">${esc(joinCode)}</p>
      <label>Твоят прякор<input type="text" id="name" maxlength="14" autocomplete="nickname" placeholder="Измисли си прякор" value="${esc(Hub.nick())}"></label>${Hub.faces()}
      <button class="btn main" data-do="accept">Седни на масата</button><button class="btn ghost" data-do="decline">Към началото</button>`;
  function home() {
    const sv = store.get('save', null);
    return `<section class="home">${scene(`<div class="top"><a class="link" href="#">Всички игри</a><button class="link" data-do="roles">Роли</button><button class="link" data-do="rules">Правила</button></div><h1>Върколак</h1>`)}
      <div class="panel">${invited ? invite() : `${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
      <label>Твоят прякор<input type="text" id="name" maxlength="14" autocomplete="nickname" placeholder="Измисли си прякор" value="${esc(Hub.nick())}"></label>${Hub.faces()}
      ${sv ? `<button class="btn main" data-do="resume">Продължи играта (${sv.G.n ? 'нощ ' + sv.G.n : 'начало'})</button>` : ''}
      <button class="btn ${sv ? '' : 'main'}" data-do="solo">Играй с ботове</button>
      <button class="btn" data-do="open">Направи маса за приятели</button>
      <div class="row"><input type="text" id="code" aria-label="Код на маса" placeholder="Код на маса" maxlength="5" autocapitalize="characters" autocomplete="off" value="${esc(joinCode)}"><button class="btn" data-do="join">Влез</button></div>
      ${tables.map(t => `<button class="btn" data-do="table" data-x="${esc(t.code)}">Седни при ${esc(clean(t.name))}</button>`).join('')}`}</div></section>`;
  }
  const wait = () => `<section class="home">${scene(`<h1>Върколак</h1><p class="wt" role="status">${esc(S.t)}</p>`)}<div class="panel"><button class="btn" data-do="leave">Отказ</button></div></section>`;
  const mySeat = v => v.seats.findIndex(s => host ? s.k === 'me' : s.u === uid);
  function lobby(v) {
    const my = mySeat(v), c = v.conf, D = V.DECKS[c.deck], er = host ? host.error() : '', b = c.n - v.seats.length;
    const own = c.own ? Object.entries(c.own).filter(x => x[1]) : [];
    return `<section class="lobby"><header class="bar"><h1>${v.multi ? 'Маса' : 'Нова игра'}</h1><button class="link" data-do="roles">Роли</button><button class="link" data-do="rules">Правила</button></header><div class="in">
      ${v.multi ? `<div class="cd"><p class="code" aria-label="Код на масата">${esc(v.code)}</p>${Net.inClaude ? `<p class="hint">Приятелите ти отварят същата страница и пишат кода. Трябва да са поканени в нея. До ${ROOM_MAX} гости.</p>` : `${navigator.share ? '<button class="btn main" data-do="share">Покани приятели</button>' : ''}<button class="btn" data-do="copy">Копирай линк</button>`}</div>
      <ul class="who">${v.seats.map((s, i) => `<li class="${i === my ? 'me' : ''}">${esc(clean(s.n))}${i === my ? ' (ти)' : ''}</li>`).join('')}${b > 0 ? `<li class="bots">+ ${b} ${b === 1 ? 'бот' : 'бота'}</li>` : ''}</ul>` : ''}
      ${host ? `<div class="opt"><b id="cl">Играчи</b><span class="step"><button data-do="n" data-x="-1" aria-label="По-малко играчи" ${c.n <= Math.max(V.MIN, v.seats.length) ? 'disabled' : ''}>−</button><output aria-labelledby="cl">${c.n}</output><button data-do="n" data-x="1" aria-label="Повече играчи" ${c.n >= V.MAX ? 'disabled' : ''}>+</button></span></div>
      <div class="decks" role="group" aria-label="Роли в играта">${Object.entries(V.DECKS).map(([k, d]) => `<button data-do="deck" data-x="${k}" aria-pressed="${k === c.deck}"><b>${d.n}</b><span>${d.d}${d.min > V.MIN ? ` От ${d.min} играчи.` : ''}</span></button>`).join('')}
        <button data-do="deck" data-x="own" aria-pressed="${c.deck === 'own'}"><b>По твой избор</b><span>${c.deck === 'own' ? own.map(([r, n]) => R[r].n + (n > 1 ? ` ×${n}` : '')).join(', ') || 'Избери ролите.' : 'Избери сам всяка роля.'}</span></button></div>
      ${v.multi ? `<div class="opt"><b>Обсъждане</b>${seg('min', [[1, '1 мин'], [3, '3 мин'], [5, '5 мин']], c.min)}</div>` : ''}
      <div class="opt"><b>Ботове</b>${seg('lvl', [['easy', 'Лесни'], ['mid', 'Средни'], ['hard', 'Силни']], c.lvl || 'mid')}</div>
      <div class="opt"><b>Карта „Кмет“</b>${seg('mayor', [[1, 'Да'], [0, 'Не']], c.mayor === false ? 0 : 1)}</div>
      <div class="opt"><b>Карти със събития</b>${seg('ev', [[1, 'Да'], [0, 'Не']], c.ev ? 1 : 0)}</div>
      ${v.multi ? '<p class="hint">Дръж играта отворена, докато играете: тя се води от твоето устройство.</p>' : ''}`
      : `<p class="hint">${c.n} играчи. ${D ? `„${D.n}“: ${D.d}` : `Роли по избор на домакина: ${own.filter(([r]) => R[r]).map(([r, n]) => R[r].n + (n > 1 ? ` ×${+n}` : '')).join(', ')}.`}${c.mayor === false ? ' Без карта „Кмет“.' : ' С карта „Кмет“.'}</p>`}</div>
      <footer class="foot">${er ? `<p class="hint" role="status">${er}</p>` : ''}<div class="two"><button class="btn ghost" data-do="leave">Излез</button>${host ? `<button class="btn main" data-do="start" ${er ? 'disabled' : ''}>Започни</button>` : '<p class="hint" role="status">Домакинът ще започне играта.</p>'}</div></footer></section>`;
  }

  // ================= думи =================
  const nm = i => view.seats[i] ? clean(view.seats[i].n) : '?', N = i => `<b>${esc(nm(i))}</b>`;
  const names = a => a.map(N).join(', ').replace(/, ([^,]*)$/, ' и $1');
  const h2 = l => (l.i * 7 + (l.s || 0) * 3) % 3;
  function speech({ x }, l) {
    const t = x.t === undefined ? '' : N(x.t);
    switch (x.k) {
      case 'text': return esc(x.x);
      case 'claim': return `Аз съм <b>${R[x.r]?.n}</b>.`;
      case 'seen': return x.b ? `Проверих ${t}: злодей!` : `Проверих ${t}: не е злодей.`;
      case 'trust': return [`Вярвам на ${t}.`, `За ${t} гарантирам.`, `${t} не ми прилича на злодей.`][h2(l)];
      case 'sus': return x.e === 'vote' ? `${t} гласува срещу невинен. Помня го.` : x.e === 'many' ? `И аз мисля, че е ${t}.` : x.e === 'seen' ? `Чухме достатъчно за ${t}.` : [`Нещо в ${t} не ми харесва.`, `Имам лошо чувство за ${t}.`, `Подозирам ${t}.`][h2(l)];
    }
  }
  const CAUSE = { night: t => `Тази нощ умря ${t}.`, love: t => `${t} умря от мъка по любимия човек.`, shot: t => `Ловецът простреля ${t}.`, dog: t => `Кучетата на Кинолога разкъсаха ${t}.`, blade: t => `Наемният убиец взе със себе си ${t}.`, event: t => `Съдбата взе ${t}.`, exile: t => `Селото изгони ${t}.` };
  const WIN = { good: ['Селото оцеля', 'Всички нощни убийци са мъртви.'], wolf: ['Глутницата печели', 'Върколаците вече са поне колкото останалите.'], alfa: ['Алфа вълкът печели', 'Остана почти сам.'], vamp: ['Вампирите печелят', 'Селото е тяхно.'], nosf: ['Носферату печели', 'Никой не дочака утрото.'], joker: ['Жокерът печели', 'Изигра цялото село.'], bard: ['Бардът печели', 'Всички живи са омаяни от песента му.'], none: ['Никой не печели', 'Селото опустя.'] };
  const VOTE = { mayor: 'кой да получи картата „Кмет“', exile: 'кого да изгоните', exile2: 'дали обвиненият да си тръгне', last: 'за втори изгонен', duel: 'кой от двамата си тръгва', wish: 'кого вземат мъртвите' };
  function line(l) {
    switch (l.k) {
      case 'say': return `<li class="say"><b>${esc(nm(l.s))}</b> <span>${speech(l, l)}</span></li>`;
      case 'night': return `<li class="cut">Нощ ${l.d}</li>`;
      case 'dawn': return `<li class="cut">Ден ${l.d}</li>${l.c ? '' : '<li>Нощта мина и никой не умря.</li>'}`;
      case 'dead': return `<li class="bad">${CAUSE[l.c](N(l.t))} ${l.r ? `Роля: ${R[l.r].n}.` : 'Картата му остава скрита.'}</li>`;
      case 'event': return `<li class="ev"><b>${V.EVENTS[l.e][0]}.</b> ${V.EVENTS[l.e][1]}</li>`;
      case 'mayor': return `<li>${l.x ? 'Картата „Кмет“ вече е у' : 'Селото даде картата „Кмет“ на'} ${N(l.t)}.</li>`;
      case 'votes': { const c = Object.entries(l.c).sort((a, b) => b[1] - a[1]); return `<li class="vt">${c.length ? 'Гласове: ' + c.map(([t, n]) => `${N(+t)} ${n}`).join(', ') + '.' : 'Никой не посочи никого.'}${l.m ? ' Равенство: реши кметът.' : ''}${l.v && c.length && l.q !== 'mayor' ? `<details><summary>Кой за кого</summary>${l.v.map((t, s) => t === -2 ? '' : `${esc(nm(s))}: ${t < 0 ? 'въздържа се' : esc(nm(t))}`).filter(Boolean).join('<br>')}</details>` : ''}</li>`; }
      case 'defend': return `<li>${N(l.t)} трябва да се защити. После гласувате пак.</li>`;
      case 'noex': return '<li>Днес никой не е изгонен.</li>';
      case 'law': return `<li>Адвокатът защити ${N(l.t)} и изгонването отпада.</li>`;
      case 'off': return `<li class="bad">${l.x === 1 ? 'Селото изгони Стареца: добрите остават без сили за една нощ.' : 'Селото изгони Принцесата: добрите губят силите си.'}</li>`;
      case 'inn': return '<li class="bad">Ханджията е мъртъв. Имате три дни да изчистите върколаците.</li>';
      case 'dbl': return '<li>В памет на Лорд де Грей ще има второ гласуване.</li>';
      case 'duel': return `<li>Господин Лентили (${N(l.s)}) изправи пред селото ${N(l.a)} и ${N(l.b)}.</li>`;
      case 'talk': return `<li>Днес говорят само ${names(l.a)}.</li>`;
      case 'miss': return `<li>${l.x === 'shot' ? 'Ловецът не стреля.' : 'Наемният убиец не взе никого.'}</li>`;
    }
    return '';
  }
  function noteText([n, k, a, b]) {
    const d = `Нощ ${n}: `;
    switch (k) {
      case 's': return d + `${N(a)} е ${R[b].n}.`; case 'e': return d + `${N(a)} ${b ? 'е злодей' : 'не е злодей'}.`;
      case 'c': return d + `видя две сенки, ${N(a)} и ${N(b)}. Едната е от глутницата.`; case 'c0': return d + 'не видя нищо.'; case 'c!': return d + 'глутницата те забеляза!';
      case 'k': return d + `${N(a)} е Дете и ви надничаше.`; case 'w': return d + (b.length ? `при ${N(a)} са ходили ${names(b)}.` : `при ${N(a)} не е ходил никой.`);
      case 'r': return `Злодеите са ${names(a)}.`; case 'v': return a.length ? `Обикновени селяни: ${names(a)}.` : 'Няма обикновени селяни.';
      case 'b': return d + 'Вещицата ти попречи.'; case 'o': return d + 'оцеля при нападение. Втори път няма да стане.'; case 'p': return 'Ясновидката е мъртва. Дарбата ѝ вече е твоя.';
    }
    return '';
  }
  // Въпроси: [въпрос, какво означава всеки избор]
  const Q = {
    idle: ['Селото спи. Кого подозираш?', ['подозирам'], 'Изборът ти нищо не променя. Така никой не разбира по телефона кой има сила.'], sick: ['Глутницата е болна и тази нощ не напада.', ['подозирам']],
    yasnovidka: ['Чия роля да видиш?', ['виж']], cheren: ['Чия роля да видиш?', ['виж']], lovveshtitsi: ['Кого да провериш?', ['провери']], nablyudatel: ['Кого да следиш?', ['следи']], pazitel: ['Кого да пазиш?', ['пази']], lechitel: ['Кого да пазиш от върколаците?', ['пази']],
    advokat: ['Кого да защитиш от изгонване утре?', ['защити']], kradets: ['Чий глас да откраднеш?', ['открадни']], zabolekar: ['Кой да мълчи утре?', ['мълчи']], syanka: ['При кого да се скриеш?', ['скрий се']], zhoker: ['Кого ще изгонят утре?', ['ще изгонят']], mesar: ['Ако някой умре, чия карта да скриеш?', ['скрий']],
    veshtitsa: ['На кого да попречиш?', ['попречи']], tsiganka: ['Кои двама да се влюбят?', ['влюбен', 'влюбен']], kolar: ['От кого към кого да отклониш силите?', ['от', 'към']], dete: ['Глутницата е навън. Ще надникнеш ли?', []], bard: ['Кого да омаеш?', ['омай', 'омай']],
    alfa: ['А кого ще нападнеш сам?', ['сам']], vampir: ['Кого да ухапете?', ['жертва']], nosferatu: ['Кого да ухапеш?', ['жертва']],
    potion: ['Тази нощ:', ['спаси', 'отрови']], hero: ['Да умреш ли вместо някого?', ['спаси']], shot: ['Последен изстрел. Кого вземаш?', ['стреляй']], blade: ['Изгонват те. Кого вземаш със себе си?', ['убий']], heir: ['На кого даваш картата „Кмет“?', ['кмет']], silence: ['Кои до трима да говорят днес?', ['говори', 'говори', 'говори']],
    rage: ['Можеш сам да изгониш един играч. Кого?', ['изгони']], trap: ['При кого да заложиш капан?', ['капан']], duel: ['Кои двама да изправиш пред селото?', ['пред селото', 'пред селото']]
  };
  const REACT = { shot: s => `Ловецът ${nm(s)} се прицелва…`, blade: s => `Наемният убиец ${nm(s)} посяга към ножа…`, heir: s => `${nm(s)} предава картата „Кмет“…`, silence: s => `Кметът ${nm(s)} решава кой ще говори…`, rage: () => 'Водачът на селяните решава…', trap: () => 'Ловецът залага капан…' };

  // ================= игра =================
  const SKY = { roles: 'night', night: 'night', dawn: 'dawn', event: 'dawn', react: 'dusk', day: 'day', vote: 'dusk', defend: 'dusk', count: 'dusk', exile: 'dusk' };
  const canPick = q => q && (q.k !== 'duel' || S.duel);
  /** Глутницата още се договаря и аз гласувам. */
  const hunting = p => !!(p.h && p.h.on);
  /** Какво може да се докосва сега: списък с места за следващия избор. */
  function targets(v, p) {
    const G = v.G; if (G.ph === 'vote') return has(G.vote.who, mySeat(v)) && !p.d ? bits(G.vote.cand) : [];
    if (hunting(p)) return bits(p.h.sl);
    if (!canPick(p.q) || p.d) return [];
    return [...new Set(p.q.sl.flatMap(bits))];
  }
  function game(v) {
    const G = v.G, p = v.me, my = mySeat(v), sky = G.ph === 'react' && ['rage', 'trap', 'silence'].includes(G.cur.k) ? 'dawn' : SKY[G.ph], L = book.l, r = p.as || p.r, alive = G.pl[my].a;
    if (sel.tk !== G.tk) sel = { tk: G.tk, t: [] };
    const can = targets(v, p), tags = {}, q = p.q, kn = {};
    p.x.forEach(([, k, a, b]) => { if (k === 's') kn[a] = R[b].n; if (k === 'e') kn[a] ??= b ? 'злодей' : 'не е злодей'; if (k === 'r') a.forEach(i => kn[i] ??= 'злодей'); if (k === 'v') a.forEach(i => { if (i !== my) kn[i] ??= 'селянин'; }); });
    if (p.ch) bits(p.ch).forEach(i => kn[i] ??= 'омаян');
    const hu = hunting(p), byT = {}; if (p.h) { Object.entries(p.h.p).forEach(([s, t]) => (byT[t] ||= []).push(+s)); }
    const chosen = hu ? [] : p.d ? (Array.isArray(p.d) ? p.d : []) : sel.t;
    if (G.ph === 'vote') chosen.forEach(t => { if (t !== null) tags[t] = 'глас'; }); else if (canPick(q)) chosen.forEach((t, i) => { if (t !== null && t !== undefined) tags[t] = (tags[t] ? tags[t] + ', ' : '') + Q[q.k][1][i]; });
    if (hu && sel.t[0] !== undefined) tags[sel.t[0]] = 'избрано';
    const cnt = {}; if (G.ph === 'count') { const l = L.filter(x => x.k === 'votes').at(-1); if (l) Object.assign(cnt, l.c); }
    const pk = {}; if (p.pk && !p.d) Object.values(p.pk).forEach(t => { if (t !== null) pk[t] = (pk[t] || 0) + 1; });
    const doom = q && q.k === 'potion' ? bits(q.sl[0]) : [];
    const homes = G.pl.map((x, i) => {
      const mate = has(p.m || 0, i), role = x.r || (p.all && p.all[i]) , st = !x.a ? 'dead' : mate ? 'foe' : sky === 'day' ? 'day' : '';
      const sub = i === my && x.a ? 'ти' : role ? R[role].n : !x.a ? 'скрита карта' : mate ? (V.team(r) === 'vamp' ? 'от нашите' : 'глутница') : kn[i] || '', off = v.seats[i].k === 'net' && !v.seats[i].on;
      const ready = (G.ph === 'vote' && has(G.vote.did, i)) || (G.did !== undefined && has(G.did, i) && x.a), ok = can.includes(i);
      const lab = `${nm(i)}${i === my ? ', ти' : ''}${x.a ? '' : ', мъртъв'}${sub ? ', ' + sub : ''}${G.mayor === i ? ', кмет' : ''}`;
      return `<button class="hs ${x.a ? '' : 'rip'} ${i === my ? 'my' : ''} ${mate && x.a ? 'mate' : ''} ${ok ? 'can' : ''} ${tags[i] ? 'sel' : ''} ${G.acc === i || (G.fresh || []).includes(i) || (G.vote?.top || []).includes(i) || doom.includes(i) ? 'hot' : ''}" data-do="tap" data-x="${i}" ${ok ? '' : 'disabled'} aria-pressed="${!!tags[i]}" aria-label="${esc(lab)}">
        ${A.house(i, st)}<span class="nm">${esc(nm(i))}</span><small>${off ? 'няма връзка' : esc(sub)}</small>
        ${G.mayor === i ? '<i class="mayor" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 1l3 7 8 .7-6 5.200 1.900 7.800L12 17.500 5.100 21.700 7 13.900 1 8.700 9 8z" fill="#ffc22e" stroke="#7a4a00"/></svg></i>' : ''}
        ${tags[i] ? `<em>${tags[i]}</em>` : cnt[i] ? `<em class="n">${cnt[i]}</em>` : p.h?.deal.includes(i) ? '<em class="n">жертва</em>' : byT[i] ? `<em class="n">${byT[i].length} от ${+p.h.need}</em>` : pk[i] ? '<em class="n">наша цел</em>' : ready ? '<i class="ok" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M4 10l4 5 8-10" fill="none" stroke="#fff" stroke-width="3"/></svg></i>' : ''}</button>`;
    }).join('');
    const title = G.ph === 'roles' ? 'Твоята роля' : (G.ph === 'night' ? 'Нощ ' : 'Ден ') + G.n;
    return `<section class="play" data-sky="${sky}"><header class="bar">${Hub.back}<button class="role" data-do="card" aria-label="Виж ролята си"><svg viewBox="0 0 30 40" aria-hidden="true"><rect width="30" height="40" rx="5" fill="#fff8ec"/><path d="M15 6l9 14-9 14-9-14z" fill="#c8102e"/><path d="M15 13l4.500 7-4.500 7-4.500-7z" fill="#ffc22e"/></svg><span>Роля</span></button>
      <h1>${title}</h1><span class="clock" id="clock"></span><button class="ic" data-do="menu" aria-label="Меню"><svg width="26" height="26" viewBox="0 0 26 26" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"><path d="M4 7h18M4 13h18M4 19h18"/></svg></button></header>
      <div class="vil">${A.sky}<i class="moon"></i><div class="homes" style="--k:${G.pl.length > 12 ? 4 : G.pl.length > 9 ? 4 : 3}">${homes}</div></div>
      <ol class="log" id="log" tabindex="0" aria-label="Какво се случи">${L.map(line).join('')}</ol>
      <footer class="foot">${foot(v, p, my, alive)}</footer></section>`;
  }
  const foot1 = (h, x = '', b = '') => `<p class="ask">${h}</p>${x ? `<p class="hint">${x}</p>` : ''}${b}`;
  function foot(v, p, my, alive) {
    const G = v.G, q = p.q, next = host && !host.multi ? '<button class="btn" data-do="skip">Напред</button>' : '';
    if (lost) return foot1('Връзката с домакина прекъсна. Свързвам пак…');
    if (G.ph === 'roles') return p.d ? foot1('Чакаме другите…') : `<button class="btn" data-do="card">Виж ролята си</button>`;
    if (G.ph === 'vote') {
      if (!has(G.vote.who, my)) return foot1(p.st ? 'Крадецът открадна гласа ти за днес.' : `Гласува се ${VOTE[G.vote.k]}.`);
      if (p.d) return foot1('Гласът ти е подаден. Чакаме другите…');
      const h = G.vote.k === 'mayor' ? 'Кой да получи картата „Кмет“?' : G.vote.k === 'wish' ? 'Мъртвите избират: кого вземате?' : G.vote.k === 'exile2' ? `Второ гласуване. ${esc(nm(G.acc ?? 0))} убеди ли ви?` : G.vote.k === 'duel' ? 'Кой от двамата да си тръгне?' : 'Кого да изгоните?';
      return foot1(h, '', `<div class="two"><button class="btn ghost" data-do="pass">Въздържам се</button><button class="btn main" data-do="vote" ${sel.t.length ? '' : 'disabled'}>Гласувай</button></div>`);
    }
    if (hunting(p)) return huntFoot(G, p, my);
    if (canPick(q) && !p.d) {
      const [h, , hint] = Q[q.k], n = q.sl.filter(m => m).length;
      const text = q.k === 'potion' ? (q.sl[0] ? `Тази нощ умира ${bits(q.sl[0]).map(nm).join(' и ')}.` : 'Тази нощ никой не умира.') + (q.sl[0] ? ' Докосни, за да спасиш.' : '') + (q.sl[1] ? ' Или избери кого да отровиш.' : '') : q.k === 'hero' ? `Умира ${bits(q.sl[0]).map(nm).join(' и ')}. ${h}` : h;
      if (q.y) return foot1(h, 'Едно на четири надничания те забелязват.', '<div class="two"><button class="btn ghost" data-do="go" data-x="0">Спи</button><button class="btn main" data-do="go" data-x="1">Надникни</button></div>');
      const full = ['duel', 'tsiganka', 'kolar'].includes(q.k) ? sel.t.filter(x => x !== null && x !== undefined).length === 2 : sel.t.some(x => x !== null && x !== undefined);
      return foot1(esc(text), hint || (n > 1 && Q[q.k][1][0] !== Q[q.k][1][1] && q.k !== 'potion' ? `Първо: ${Q[q.k][1][0]}. Второ: ${Q[q.k][1][1]}.` : ''), `<div class="two"><button class="btn ghost" data-do="${q.k === 'duel' ? 'noduel' : 'go'}" data-x="p">${q.k === 'duel' ? 'Назад' : 'Пропусни'}</button><button class="btn main" data-do="go" data-x="1" ${full ? '' : 'disabled'}>Готово</button></div>`);
    }
    if (p.h && (p.h.deal.length || p.h.pass)) return foot1(p.h.deal.length ? `Глутницата напада ${esc(p.h.deal.map(nm).join(' и '))}.` : 'Глутницата тази нощ не напада.', 'Чакаме останалите…');
    if (G.ph === 'night') return foot1(alive ? 'Селото спи…' : 'Гледаш отвъд. Виждаш всички роли.', p.x.length && p.x.at(-1)[0] === G.n ? noteText(p.x.at(-1)) : '');
    if (G.ph === 'react') return foot1(esc(REACT[G.cur.k](G.cur.s)));
    if (G.ph === 'dawn') return foot1(G.fresh.length ? `Селото се събужда без ${esc(G.fresh.map(nm).join(' и '))}.` : 'Селото се събужда. Всички са живи.', p.x.length && p.x.at(-1)[0] === G.n ? p.x.filter(x => x[0] === G.n).map(noteText).join('<br>') : '', next);
    if (G.ph === 'event') return `<div class="evc"><b>${V.EVENTS[G.ev][0]}</b><p>${V.EVENTS[G.ev][1]}</p></div>${next}`;
    if (G.ph === 'count') return foot1(G.vote.top.length ? `${G.vote.k === 'mayor' ? 'Картата „Кмет“ получава' : 'Най-много гласове има'} ${esc(G.vote.top.map(nm).join(' и '))}.` : 'Равенство или никакви гласове.', '', next);
    if (G.ph === 'exile') return foot1(G.pl[G.fresh[0]].a ? `${esc(nm(G.fresh[0]))} остава в селото.` : `Сбогом, ${esc(nm(G.fresh[0]))}.`, '', next);
    // ден и защита
    if (!alive) return foot1(G.ph === 'defend' ? `${esc(nm(G.acc))} се защитава.` : 'Живите обсъждат.', p.r === 'martvets' ? 'Не можеш да говориш, но ще гласуваш.' : 'Виждаш всички роли.');
    const mine = G.ph === 'defend' && G.acc === my, talk = p.sil ? '<p class="hint">Днес не можеш да говориш в играта.</p>' : `<div class="talk"><button class="btn" data-do="say">Кажи…</button><input type="text" id="say" maxlength="100" autocomplete="off" enterkeyhint="send" placeholder="Напиши съобщение" aria-label="Съобщение до селото"><button class="btn sq" data-do="text" aria-label="Изпрати"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M3 4l18 8-18 8 3-8z" fill="currentColor"/></svg></button></div>`;
    if (G.ph === 'defend') return foot1(mine ? 'Селото те обвинява. Защити се!' : `${esc(nm(G.acc))} се защитава.`, '', talk + (mine ? '<button class="btn main" data-do="ready">Казах всичко</button>' : ''));
    return `${talk}<div class="${q ? 'two' : ''}">${q ? '<button class="btn" data-do="duel">Изправи двама</button>' : ''}<button class="btn main" data-do="ready" ${p.d ? 'disabled' : ''}>${p.d ? 'Чакаме другите…' : 'Към гласуване'}</button></div>`;
  }
  /** Договаряне на глутницата: кой какво предлага, съгласие и ново предложение. */
  function huntFoot(G, p, my) {
    const h = p.h, by = {}, mine = h.p[my], mates = bits(p.m || 0).filter(i => G.pl[i].a), t = sel.t[0], n = +h.need;
    Object.entries(h.p).forEach(([s, x]) => (by[x] ||= []).push(+s));
    const rows = Object.entries(by).sort((a, b) => b[1].length - a[1].length).map(([x, w]) => `<li><span><b>${+x < 0 ? 'Без жертва' : esc(nm(+x))}</b> ${w.length} от ${n}<small>${esc(w.map(i => i === my ? 'ти' : nm(i)).join(', '))}</small></span>${w.includes(my) ? '<button class="btn ghost" data-do="prop" data-x="">Оттегли</button>' : `<button class="btn main" data-do="prop" data-x="${+x}">Съгласие</button>`}</li>`).join('');
    return foot1(esc(h.deal.length ? `Първа жертва: ${nm(h.deal[0])}. Коя е втората?` : 'Кого да нападне глутницата?'), mates.length ? `С теб са ${names(mates)}.${n > 1 ? ` Нужно е съгласие на ${n}.` : ''}` : 'Ловуваш без други върколаци.',
      `${rows ? `<ul class="props">${rows}</ul>` : ''}<div class="two">${mine === -1 || by[-1] ? '<span></span>' : `<button class="btn ghost" data-do="prop" data-x="-1">Без жертва</button>`}<button class="btn ${rows && t === undefined ? '' : 'main'}" data-do="prop" data-x="${t ?? ''}" ${t === undefined || t === mine ? 'disabled' : ''}>${n > 1 ? 'Предложи' : 'Нападни'}${t === undefined ? '' : ' ' + esc(nm(t))}</button></div>`);
  }
  function over(v) {
    const G = v.G, my = mySeat(v), w = G.win, won = w.w.includes(my), r = G.pl[my].r;
    return `<section class="end ${w.k}"><div class="in"><h1>${WIN[w.k][0]}</h1><p>${WIN[w.k][1]}</p><p class="you">${won ? 'Ти си сред победителите!' : w.k === 'none' ? '' : 'Този път загуби.'} Ролята ти беше ${R[r].n}.</p>
      <ul class="cast">${G.pl.map((x, i) => `<li class="${w.w.includes(i) ? 'won' : ''} ${x.a ? '' : 'rip'}">${A.portrait(x.r)}<b>${esc(nm(i))}</b><small>${R[x.r].n}</small></li>`).join('')}</ul>
      <details><summary>Цялата история</summary><ol class="log">${book.l.map(line).join('')}</ol></details></div>
      <footer class="foot">${More.html(v, host, my, nm).replace('data-do="again"', 'data-do="more"')}<div class="two"><button class="btn ghost" data-do="leave">Излез</button>${host ? '<button class="btn" data-do="again">Смени ролите</button>' : ''}</div></footer></section>`;
  }

  function show(v) {
    if (!v || !Array.isArray(v.seats)) return;
    view = v; const G = v.G;
    if (G && G.ph === 'over' && active && mySeat(v) >= 0) Stats.add('varkolak', [v.gid], G.win.w.includes(mySeat(v)) ? 'w' : G.win.k === 'none' ? 'd' : 'l', Talk.real(v.seats) ? 'people' : (host && host.conf.lvl) || 'mid');
    if (G) {
      if (book.g !== v.gid) { book = { g: v.gid, l: [] }; endTk = -1; }
      const f = G.log[0]?.i ?? Infinity; book.l = [...book.l.filter(l => l.i < f), ...G.log];
      if (endTk !== G.tk) { if (dlgFor === 'say' && !['day', 'defend'].includes(G.ph)) shut(); S.duel = false; endTk = G.tk; endAt = v.left ? Date.now() + v.left * 1000 : 0; }
    }
    draw();
  }
  let last = '', dlgFor = '', carded = null, down = false;
  // Докато пръстът е на екрана, не прерисуваме: иначе бутонът изчезва под него и докосването се губи.
  document.addEventListener('pointerdown', () => { down = active; }, true);
  for (const e of ['pointerup', 'pointercancel']) document.addEventListener(e, () => setTimeout(() => { if (down) { down = false; draw(); } }), true);
  function draw() {
    if (!active) return;
    let html; const my = view ? mySeat(view) : -1;
    if (S.at === 'home') html = home();
    else if (S.at === 'wait') html = wait();
    else if (!view) html = (S.t = 'Чакам масата…', wait());
    else if (my < 0) html = (S.t = view.G ? 'Играта вече е започнала. Влез, когато свърши.' : 'Сядаш на масата…', wait());
    else if (!view.G) html = lobby(view);
    else if (view.G.ph === 'over') html = over(view);
    else html = view.me ? game(view) : (S.t = 'Сядаш на масата…', wait());
    if (html !== last) {
      if (down) return;
      const f = document.activeElement, key = f && f.dataset && f.dataset.do ? `[data-do="${f.dataset.do}"]${f.dataset.x === undefined ? '' : `[data-x="${CSS.escape(f.dataset.x)}"]`}` : null;
      const keep = ['name', 'code', 'say'].map(i => [i, document.getElementById(i)]).filter(x => x[1]).map(([i, e]) => [i, e.value, e === f, e.selectionStart]);
      const o = document.getElementById('log'), low = !o || o.scrollHeight - o.scrollTop - o.clientHeight < 160, top = o?.scrollTop, st = app.querySelector('.in')?.scrollTop, open = [...app.querySelectorAll('details')].map(d => d.open);
      app.innerHTML = last = html;
      keep.forEach(([i, val, foc, at]) => { const e = document.getElementById(i); if (e && !(i === 'code' && !val)) { e.value = val; if (foc) { e.focus({ preventScroll: true }); try { e.setSelectionRange(at, at); } catch {} } } });
      if (key) app.querySelector(key)?.focus({ preventScroll: true });
      app.querySelectorAll('details').forEach((d, i) => { if (open[i]) d.open = true; });
      const l = document.getElementById('log'); if (l) l.scrollTop = low ? l.scrollHeight : top; const n = app.querySelector('.in'); if (n && st) n.scrollTop = st;
    }
    tick();
    // Ролята се показва веднъж в началото на играта.
    if (S.at === 'game' && view?.G?.ph === 'roles' && view.me && !view.me.d && carded !== view.gid) { carded = view.gid; card(); }
    if (dlgFor === 'card' && view?.G?.ph !== 'roles' && S.first) { S.first = false; shut(); }
  }
  function tick() { const c = document.getElementById('clock'); if (!c) return; const s = endAt ? Math.max(0, Math.ceil((endAt - Date.now()) / 1000)) : 0; c.textContent = s ? `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}` : ''; c.classList.toggle('hurry', s > 0 && s <= 10); }
  setInterval(() => { if (active) tick(); }, 500);

  // ================= прозорци =================
  function open(html, tag = '') { dlg.innerHTML = html; dlgFor = tag; dlg.className = tag; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
  function shut() { dlgFor = ''; if (dlg.open) dlg.close(); }
  const SIDE = { good: 'За селото', wolf: 'За глутницата', alfa: 'Сам срещу всички', vamp: 'За вампирите', nosf: 'Сам срещу всички', bard: 'Сам за себе си', joker: 'Сам за себе си' };
  function card() {
    const p = view.me, r = p.r, first = view.G.ph === 'roles' && !p.d, m = bits(p.m || 0), notes = p.x.map(noteText).filter(Boolean); S.first = first;
    open(`<div class="rc ${V.team(r)}">${A.portrait(r)}<h2>${R[r].n}</h2><p class="side">${SIDE[V.team(r)]}</p><p>${R[r].d}</p>${p.as ? `<p><b>Вече си ${R[p.as].n}.</b></p>` : ''}${m.length ? `<div class="pack"><h3>${V.team(r) === 'vamp' ? 'Твоите' : 'Твоята глутница'}</h3><p>${m.map(i => `<b class="${view.G.pl[i].a ? '' : 'rip'}">${esc(nm(i))}</b>`).join('')}</p></div>` : ['varkolak', 'alfa'].includes(r) ? '<p>В играта няма други от глутницата.</p>' : ''}${view.G.mayor === mySeat(view) ? `<div class="addon">${A.mayor}<p><b>Имаш и картата „Кмет“.</b> При равенство решава твоят глас.</p></div>` : ''}${notes.length ? `<h3>Какво знаеш</h3><ul>${notes.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</div>
      ${first ? '<p class="hint">Не я показвай на никого.</p><button class="btn main" data-do="ready">Запомних я</button>' : '<button class="btn main" data-do="close">Скрий ролята</button>'}`, 'card');
  }
  function roles(only) {
    const deck = view?.G?.deck, ks = Object.keys(R), g = [['Селото', r => V.team(r) === 'good'], ['Злодеите', V.evil], ['Сами за себе си', r => ['bard', 'joker'].includes(V.team(r))]];
    const cn = r => deck ? deck.filter(x => x === r).length : 0, inn = only === '1' && deck;
    open(`<h2>${inn ? 'Ролите в тази игра' : 'Роли'}</h2>${deck ? seg('roles', [['1', 'В тази игра'], ['0', 'Всички']], inn ? '1' : '0') : ''}${g.map(([t, f]) => { const a = ks.filter(r => f(r) && (!inn || cn(r))); return a.length ? `<h3>${t}</h3><ul class="rl">${a.map(r => `<li>${A.portrait(r)}<div><b>${R[r].n}${inn && cn(r) > 1 ? ` ×${cn(r)}` : ''}</b><p>${R[r].d}</p></div></li>`).join('')}</ul>` : ''; }).join('')}${inn && view.G.may === 0 ? '' : `<h3>Допълнителна карта</h3><ul class="rl"><li>${A.mayor}<div><b>${V.MAYOR[0]}</b><p>${V.MAYOR[1]}</p></div></li></ul>`}<button class="btn main" data-do="close">Затвори</button>`, 'roles');
  }
  function ownDeck() {
    const c = host.conf, o = c.own, n = Object.values(o).reduce((a, b) => a + b, 0), er = V.deckError(host.deck(), c.n), y = dlg.scrollTop;
    open(`<h2>Избери ролите</h2><p class="sum" role="status"><b>${n} от ${c.n}</b> ${er}</p><ul class="rl pick">${Object.keys(R).sort((a, b) => V.evil(b) - V.evil(a)).map(r => `<li>${A.portrait(r)}<b>${R[r].n}</b><span class="step"><button data-do="own" data-x="${r}-" aria-label="Махни ${R[r].n}" ${o[r] ? '' : 'disabled'}>−</button><output>${o[r] || 0}</output><button data-do="own" data-x="${r}+" aria-label="Добави ${R[r].n}" ${n >= V.MAX || (o[r] && !['selyanin', 'varkolak', 'vampir'].includes(r)) ? 'disabled' : ''}>+</button></span></li>`).join('')}</ul>
      <div class="stick"><button class="btn" data-do="fill" ${n < c.n ? '' : 'disabled'}>Допълни със селяни</button><button class="btn main" data-do="close">Готово</button></div>`, 'own'); dlg.scrollTop = y;
  }
  function sayDlg(t = null) {
    const G = view.G, my = mySeat(view), deck = [...new Set(G.deck)], on = t === null ? 'disabled' : '';
    open(`<h2>Кажи на селото</h2><h3>За кого</h3><div class="chips">${G.pl.map((x, i) => x.a && i !== my ? `<button data-do="sayto" data-x="${i}" aria-pressed="${t === i}">${esc(nm(i))}</button>` : '').join('')}</div>
      <div class="says"><button class="btn" data-do="sus" data-x="${t}" ${on}>Подозирам</button><button class="btn" data-do="trust" data-x="${t}" ${on}>Вярвам</button><button class="btn" data-do="bad" data-x="${t}" ${on}>Проверих: злодей</button><button class="btn" data-do="good" data-x="${t}" ${on}>Проверих: не е злодей</button></div>
      <h3>Аз съм…</h3><p>Можеш и да излъжеш.</p><div class="chips">${deck.map(r => `<button data-do="claim" data-x="${r}">${R[r].n}</button>`).join('')}</div><button class="btn ghost" data-do="close">Отказ</button>`, 'say');
  }
  const rules = () => open(`<h2>Правила</h2><p>Всеки получава тайна роля. Селото търси злодеите, а злодеите се правят на селяни. Играта следва правилата на Wolfed, а телефонът е водещият.</p>
    <h3>Нощ</h3><p>Който има сила, избира на своя екран. Останалите също докосват някого, за да не личи кой какъв е.</p><p>Глутницата се познава. Всеки върколак може да предложи жертва, а другите натискат „Съгласие“. Нападат, когато се съгласят поне две трети: двама от двама, двама от трима, трима от четирима. Без съгласие няма жертва.</p><p>Сутринта научавате кой е умрял и каква е била ролята му.</p>
    <h3>Ден</h3><p>Обсъждате: на живо, в чата или с „Кажи…“. После гласувате кого да изгоните. Посоченият се защитава и гласувате пак. Изгонен е само ако и втория път получи най-много гласове.</p><p>При равенство никой не си тръгва, освен ако в играта има кмет.</p>
    <h3>Карта „Кмет“</h3><p>Това не е роля, а допълнителна карта, която домакинът може да махне. Селото я дава с гласуване в първия ден. При равенство решава гласът на кмета. Умре ли, той дава картата на друг.</p>
    <h3>Кой печели</h3><p><b>Селото</b>, когато не остане върколак, Алфа вълк, вампир или Носферату. <b>Глутницата и вампирите</b>, когато другите нощни убийци са мъртви и те са поне колкото останалите. <b>Алфа вълкът и Носферату</b>, ако остане най-много още един жив. <b>Бардът и Жокерът</b> играят само за себе си.</p>
    <h3>Събития</h3><p>От втория ден понякога се тегли карта. Всяко събитие се пада най-много веднъж.</p><ul class="evs">${Object.values(V.EVENTS).map(([n, d]) => `<li><b>${n}.</b> ${d}</li>`).join('')}</ul>
    <h3>Ако играете с приятели</h3><p>Говорете на живо или по телефона. Мъртвите виждат всички роли, затова мълчат. Устройството на домакина знае всички роли.</p><button class="btn main" data-do="close">Затвори</button>`, 'rules');
  const menu = () => open(`<h2>Меню</h2>${view.multi ? `<p>Маса <b>${esc(view.code)}</b></p>` : ''}<button class="btn" data-do="roles" data-x="1">Роли</button><button class="btn" data-do="rules">Правила</button>${host ? '<button class="btn" data-do="reset">Започни отначало</button>' : ''}<button class="btn" data-do="ask">Излез от играта</button><button class="btn main" data-do="close">Обратно към играта</button>`);
  function toast(t) { document.querySelector('.toast')?.remove(); const e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = t; document.body.append(e); setTimeout(() => e.remove(), 2500); }

  const say = x => { shut(); send({ k: 'say', x }); };
  const setConf = f => { if (!host || host.G) return; f(host.conf); store.set('conf', host.conf); host.changed(); };
  const url = () => location.href.split('#')[0] + '#varkolak-' + view.code;
  const DO = {
    accept: () => join(joinCode), decline() { invited = false; joinCode = ''; S = { at: 'home' }; Hub.setHash('varkolak'); draw(); },
    share() { navigator.share({ title: 'Върколак', text: `Ела на маса ${view.code} във върколака`, url: url() }).catch(() => {}); },
    solo, rules, leave, menu, card, roles: x => roles(x), open: () => openTable(), join: () => join(document.getElementById('code').value), table: join,
    resume() { const s = store.get('save', null); if (!s) return draw(); Hub.rename(s.seats); if (s.multi) return openTable(s); host = new Host(false, s.seats, s.G, '', s.conf); host.gid = s.gid; view = null; S = { at: 'game' }; host.changed(); },
    lvl: x => setConf(c => { c.lvl = ['easy', 'mid', 'hard'].includes(x) ? x : 'mid'; }), n: x => setConf(c => { c.n = Math.min(V.MAX, Math.max(V.MIN, host.seats.length, c.n + +x)); }), min: x => setConf(c => { c.min = +x; }), ev: x => setConf(c => { c.ev = x === '1'; }), mayor: x => setConf(c => { c.mayor = x === '1'; }),
    deck(x) { setConf(c => { if (x === 'own') { if (c.deck !== 'own' || !c.own) { c.own = {}; V.deck(V.DECKS[c.deck] && c.n >= V.DECKS[c.deck].min ? c.deck : 'classic', c.n).forEach(r => c.own[r] = (c.own[r] || 0) + 1); } } c.deck = x; }); if (x === 'own') ownDeck(); },
    own(x) { const r = x.slice(0, -1), d = x.endsWith('+') ? 1 : -1; setConf(c => { c.own[r] = Math.max(0, (c.own[r] || 0) + d); if (!c.own[r]) delete c.own[r]; }); ownDeck(); },
    fill() { setConf(c => { c.own.selyanin = (c.own.selyanin || 0) + c.n - Object.values(c.own).reduce((a, b) => a + b, 0); }); ownDeck(); },
    start: () => host.start(), again: () => host.again(), more: () => host ? host.rematch() : send({ k: 'more' }),
    tap(x) {
      const i = +x, G = view.G, q = view.me.q;
      if (G.ph === 'vote' || hunting(view.me)) sel.t = sel.t[0] === i ? [] : [i];
      else {
        const at = sel.t.indexOf(i), ok = q.sl.map((m, k) => has(m, i) ? k : -1).filter(k => k >= 0), t = q.sl.map((_, k) => sel.t[k] ?? null);
        if (at >= 0 && !(q.k === 'alfa' && at === 0 && t[1] === null)) t[at] = null;
        else { const free = ok.find(k => t[k] === null && !(q.k === 'alfa' && k === at)); t[free ?? ok.at(-1)] = i; }
        sel.t = t;
      }
      draw();
    },
    go(x) { const q = view.me.q; send({ k: 'pick', tk: view.G.tk, t: x === '1' ? q.sl.map((_, i) => sel.t[i] ?? null) : [], y: x === '1' }); },
    prop(x) { sel.t = []; send({ k: 'prop', tk: view.G.tk, t: x === '' ? null : +x }); draw(); },
    vote: () => send({ k: 'vote', tk: view.G.tk, t: sel.t[0] }), pass: () => send({ k: 'vote', tk: view.G.tk, t: null }),
    ready() { shut(); send({ k: 'ready', tk: view.G.tk }); }, skip: () => send({ k: 'skip' }),
    duel() { S.duel = true; draw(); }, noduel() { S.duel = false; sel.t = []; draw(); },
    say: () => sayDlg(), sayto: x => sayDlg(+x), text() { const e = document.getElementById('say'), x = e.value.trim(); if (!x) return; e.value = ''; send({ k: 'say', x: { k: 'text', x } }); },
    sus: x => say({ k: 'sus', t: +x }), trust: x => say({ k: 'trust', t: +x }), bad: x => say({ k: 'seen', t: +x, b: 1 }), good: x => say({ k: 'seen', t: +x, b: 0 }), claim: x => say({ k: 'claim', r: x }),
    close() { shut(); draw(); },
    reset: () => open(`<h2>Отначало?</h2><p>Играта спира и ролите се раздават наново.${view.multi ? ' Това важи за всички на масата.' : ''}</p><button class="btn main" data-do="close">Не, играй нататък</button><button class="btn ghost" data-do="reset2">Да, отначало</button>`),
    reset2() { shut(); host.again(); },
    ask: () => open(`<h2>Да излезеш ли?</h2><p>${host ? view.multi ? 'Ти си домакин, затова играта ще свърши за всички.' : 'Играта няма да се запази.' : 'Бот ще играе вместо теб. Можеш да се върнеш със същото име и код.'}</p><button class="btn main" data-do="close">Остани</button><button class="btn ghost" data-do="leave">Излез</button>`),
    async copy() { try { await navigator.clipboard.writeText(url()); toast('Линкът е копиран. Прати го на приятелите си.'); } catch { toast(url()); } }
  };
  document.addEventListener('click', e => { const b = active && e.target.closest('[data-do]'); if (b && !b.disabled) DO[b.dataset.do](b.dataset.x); });
  document.addEventListener('keydown', e => { if (!active || e.key !== 'Enter') return; if (e.target.id === 'code') DO.join(); if (e.target.id === 'say') DO.text(); });
  dlg.addEventListener('close', () => { if (active) dlgFor = ''; });

  Net.watchTables('varkolak', t => { tables = t; if (S.at === 'home') draw(); });
  Hub.register('varkolak', {
    mount(arg) { active = true; down = false; last = ''; if (arg && S.at === 'home') { joinCode = arg; invited = true; } draw(); },
    unmount() {
      // Игра без приятели: излиза веднага, а запазеното остава и главната показва „Продължи“.
      if (S.at === 'game' && view && host && !view.multi && view.G && view.G.ph !== 'over') { host.close(); host = view = null; book = { g: null, l: [] }; S = { at: 'home' }; }
      if (S.at === 'game' && view && (view.G ? view.G.ph !== 'over' : view.multi)) { DO.ask(); return false; }
      if (S.at !== 'home') leave();
      active = false; shut(); dlg.className = ''; S = { at: 'home' }; return true;
    }
  });
})();
