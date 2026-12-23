/* Табла: екрани и водене на играта. */
(function () {
  const T = Tabla, Bot = TablaBot, Fx = TablaFx;
  let active = false;
  const app = document.getElementById('app'), dlg = document.getElementById('dlg');
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('tabla.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { v === null ? localStorage.removeItem('tabla.' + k) : localStorage.setItem('tabla.' + k, JSON.stringify(v)); } catch {} }
  };
  // Самоличност за този раздел: след презареждане играчът си връща мястото.
  const uid = (() => { const n = Math.random().toString(36).slice(2, 12); try { return sessionStorage.tabla ||= n; } catch { return n; } })();
  const clean = n => String(n ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 14);
  const BOTS = ['Бай Ганчо', 'Пенка', 'Митко', 'Стоянка', 'Васко', 'Радка'];
  const ABOUT = { tabla: 'Удряш самотните пулове', gul: 'Чифтът се играе до шестиците', tapa: 'Затапваш вместо да удряш', three: 'Обикновена, гюлбара, тапа' };
  const QUICK = 700; // пауза преди сам да свърши ходът при „Без Готово“; дотогава „Върни“ го спира
  const TURN = 90000; // време за ход онлайн; последните 20 секунди се броят на екрана
  const pts = n => n === 1 ? '1 точка' : n + ' точки', still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  const pick = (v, list, d) => list.includes(v) ? v : d;
  const me = { get name() { return clean(Hub.nick()) || 'Играч'; }, set name(n) { Hub.nick(n); }, level: pick(store.get('level'), ['easy', 'mid', 'hard'], 'hard'), mode: pick(store.get('mode'), Object.keys(T.NAMES), 'tabla'), target: pick(store.get('target'), T.TARGETS, 3), sound: store.get('sound', true) !== false, buzz: store.get('buzz', true) !== false, quick: store.get('quick', false) === true };
  let S = { at: 'home' };            // състояние на екрана
  let host = null, link = null;      // host: аз водя играта; link: връзка към домакин
  let view = null, prev = null;      // последното показано състояние
  let tables = [], joinCode = '', invited = false, sel = null, selV = -1, selN = 0;
  let held = null, land = null, skip = false; // влаченият пул, откъде каца пуснатият и дали следващото щракване е само краят на влачене

  // ================= домакин =================
  class Host {
    constructor(multi, seats, G, code, opt) { Object.assign(this, { multi, seats, G, code, opt, ready: new Set(), seen: {}, net: null, dead: false }); }
    state() {
      const pub = {
        talk: Talk.list(this), more: More.list(this), code: this.code, multi: this.multi, ready: [...this.ready], opt: this.opt, t: this.G && this.slowV === this.G.v ? Date.now() - this.slowT : 0,
        seats: this.seats.map(x => ({ n: x.n, k: x.k, f: x.k === 'me' ? Hub.face() : x.k === 'bot' ? undefined : x.f, on: x.k !== 'net' || !!x.on, u: x.k === 'net' ? x.u : undefined, h: x.k === 'me' || undefined }))
      };
      // В таблата няма тайни, но старите позиции за връщане са излишни.
      if (this.G) { const { undo, ...g } = this.G; pub.G = { ...g, un: undo.length }; }
      return JSON.parse(JSON.stringify(pub));
    }
    changed() {
      if (this.dead) return;
      store.set('save', this.G && this.G.ph !== 'over' ? { multi: this.multi, code: this.code, opt: this.opt, G: this.G, seats: this.seats.map(x => ({ ...x, on: false, pid: null })) } : null);
      const s = this.state(); show(s);
      if (this.net) this.net.publish(() => s);
      this.plan();
    }
    plan() {
      clearTimeout(this.timer);
      const G = this.G; if (!G) return;
      const later = (ms, f) => this.timer = setTimeout(() => { if (!this.dead) { f(); this.changed(); } }, ms);
      if (G.ph === 'open') return later(2200, () => T.begin(G));
      // Не чака безкрайно някой да натисне „Следваща игра“.
      if (G.ph === 'result' && this.multi) { if (this.resV !== G.v) { this.resV = G.v; this.resT = Date.now(); } return later(Math.max(500, 30000 - (Date.now() - this.resT)), () => { this.ready.clear(); T.next(G); }); }
      if (G.ph !== 'roll' && G.ph !== 'move') return;
      if (G.ph === 'roll' && G.shut) return later(1400, () => T.skip(G, G.turn)); // никой зар не дава ход
      const s = this.seats[G.turn], auto = s.k === 'bot' || (s.k === 'net' && !s.on);
      const move = () => {
        if (G.ph === 'roll') return T.roll(G, G.turn);
        if (G.stuck) return T.done(G, G.turn);
        if (!this.q || this.q.v !== G.v || !this.q.path.length) this.q = { path: Bot.choose(G, me.level).slice() };
        T.step(G, G.turn, ...this.q.path.shift()); this.q.v = G.v;
      };
      if (G.stuck && !G.steps.length) return later(2000, () => T.done(G, G.turn));
      if (auto) return later(G.ph === 'roll' ? 700 : G.stuck ? 600 : G.steps.length ? 520 : 950, move);
      if (this.multi) {
        // Бавен играч: след 90 секунди ходът се играе вместо него.
        if (this.slowV !== G.v) { this.slowV = G.v; this.slowT = Date.now(); }
        later(Math.max(500, TURN - (Date.now() - this.slowT)), move);
      }
    }
    act(s, a) {
      if (Talk.act(this, s, a, Talk.PHR, () => this.changed()) || More.act(this, s, a, () => this.changed())) return;
      const G = this.G; if (!G || !a) return;
      if (a.k === 'next') { if (G.ph !== 'result' || a.no !== G.no) return; this.ready.add(s); return this.checkReady(); }
      // Другият може да е играл, докато питаме за предаването, затова се гледа само коя игра е.
      if (a.k === 'give') { if (a.no === G.no && T.give(G, s)) this.changed(); return; }
      if (a.v !== G.v) return;
      let ok = false;
      if (a.k === 'roll') ok = T.roll(G, s);
      else if (a.k === 'undo') ok = T.undo(G, s);
      else if (a.k === 'done') ok = T.done(G, s);
      else if (a.k === 'mv' && Array.isArray(a.x)) for (const m of a.x.slice(0, 4)) { if (!Array.isArray(m) || !T.step(G, s, m[0], m[1])) break; ok = true; }
      if (ok) this.changed();
    }
    checkReady() {
      const wait = this.seats.some((x, i) => (x.k === 'me' || (x.k === 'net' && x.on)) && !this.ready.has(i));
      if (this.G && this.G.ph === 'result' && !wait) { this.ready.clear(); T.next(this.G); }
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
      const a = m.a;
      if (a && typeof a === 'object' && a.id !== this.seen[u]) { this.seen[u] = a.id; this.act(i, a); }
    }
    onLeave(pid) {
      const i = this.seats.findIndex(x => x.k === 'net' && x.pid === pid); if (i < 0) return;
      if (this.G) this.seats[i].on = false; else this.seats[i] = { k: 'free' };
      if (this.G && this.G.ph === 'result') this.checkReady(); else this.changed();
    }
    start() {
      this.seats = this.seats.map(x => x.k === 'free' ? { k: 'bot', n: BOTS[Math.floor(Math.random() * BOTS.length)] } : x);
      this.ready.clear(); this.G = T.create(this.opt.mode, this.opt.target); this.changed();
    }
    close() { this.dead = true; clearTimeout(this.timer); if (this.net) this.net.close(); }
  }

  // ================= действия =================
  let actN = 0;
  function send(a) {
    if (host) return host.act(host.seats[1].k === 'loc' && a.k !== 'next' ? host.G.turn : 0, a);
    if (link) link.publish({ u: uid, f: Hub.face(), n: me.name, a: { ...a, id: uid + Date.now().toString(36) + ++actN } });
  }
  const myName = () => { me.name = clean(document.getElementById('name')?.value ?? me.name) || 'Играч'; return me.name; };
  const opt = () => ({ mode: me.mode, target: me.target });
  function local(other) { host = new Host(false, [{ k: 'me', n: myName() }, other], null, '', opt()); S = { at: 'game' }; host.start(); }
  const newCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
  async function openTable(saved) {
    const code = saved ? saved.code : newCode();
    if (!saved) myName();
    const h = new Host(true, saved ? saved.seats : [{ k: 'me', n: me.name }, { k: 'free' }], saved ? saved.G : null, code, saved ? saved.opt : opt());
    S = { at: 'wait', t: 'Отваряне на масата…' }; const my = S; draw();
    try {
      const net = await Net.host('tabla-' + code, { onMsg: (p, m) => h.onMsg(p, m), onLeave: p => h.onLeave(p) });
      if (S !== my) return net.close();
      h.net = net; host = h; S = { at: 'game' }; h.changed(); wake();
    } catch (e) { fail(e, my); }
  }
  let lost = false, early = null;
  async function join(code) {
    code = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) { S = { at: 'home', err: 'Кодът е от 5 букви и цифри.' }; return draw(); }
    myName(); joinCode = code; S = { at: 'wait', t: `Свързване с маса ${code}…` }; const my = S; draw();
    try {
      const l = await Net.join('tabla-' + code, { onState: s => { if (S.at === 'game') { lost = false; show(s); } else early = s; }, onLost: () => { lost = true; draw(); },
        onClosed: () => { leave(); S = { at: 'home', err: 'Домакинът затвори масата.' }; draw(); } });
      if (S !== my) return l.close();
      link = l; lost = false; S = { at: 'game' }; view = null; Hub.setHash('tabla-' + code);
      link.publish({ u: uid, f: Hub.face(), n: me.name });
      if (early) { show(early); early = null; } else draw();
      wake();
    } catch (e) { fail(e, my); }
  }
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
    host = link = view = prev = early = null; lost = invited = false; S = { at: 'home' }; shut(); Fx.clear();
    Hub.setHash('tabla'); draw();
  }
  const wake = async () => { try { await navigator.wakeLock.request('screen'); } catch {} };
  document.addEventListener('visibilitychange', () => { if (active && !document.hidden && (link || host?.multi)) wake(); });

  // ================= рисуване =================
  const PIP = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const zar = (n, cls = '') => `<svg class="zar ${cls}" viewBox="0 0 36 36" role="img" aria-label="${n}"><rect x="1" y="1" width="34" height="34" rx="7"/>${PIP[n].map(i => `<circle cx="${9 + i % 3 * 9}" cy="${9 + (i / 3 | 0) * 9}" r="3.600"/>`).join('')}</svg>`;
  const seg = (k, opts, v, cls = '') => `<div class="seg ${cls}">${opts.map(([x, t, d]) => `<button type="button" data-do="${k}" data-x="${x}" aria-pressed="${x === v}"><b>${t}</b>${d ? `<small>${d}</small>` : ''}</button>`).join('')}</div>`;
  const art = (() => {
    const tri = (x, up, i) => `<path d="M${x} ${up ? 0 : 200}h40l-20 ${up ? 84 : -84}z" fill="${i % 2 ? '#b9a67f' : '#6d1020'}"/>`;
    const pul = (x, y, w) => `<ellipse cx="${x}" cy="${y + 4}" rx="17.500" ry="16.500" fill="#3b1604" opacity=".45"/><circle cx="${x}" cy="${y}" r="17" fill="${w ? '#ece2d0' : '#120e16'}"/><circle cx="${x}" cy="${y}" r="10" fill="none" stroke="${w ? '#d8c4a2' : '#6b6374'}" stroke-width="2.500"/>`;
    const row = (i, n, up, w) => Array.from({ length: n }, (_, k) => pul(i * 40 + 20, up ? 19 + k * 33 : 181 - k * 33, w)).join('');
    return `<svg viewBox="0 0 480 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M-400 0h1300v200H-400z" fill="#2b1a13"/>${Array.from({ length: 32 }, (_, i) => tri((i - 10) * 40, 1, i) + tri((i - 10) * 40, 0, i + 1)).join('')}
      ${row(0, 3, 1, 1)}${row(4, 2, 1, 0)}${row(7, 1, 1, 1)}${row(11, 4, 1, 0)}${row(0, 4, 0, 0)}${row(3, 2, 0, 1)}${row(8, 1, 0, 0)}${row(11, 3, 0, 1)}</svg>`;
  })();
  /** Отворен е линк за покана: само прякорът и един бутон. */
  const invite = () => `${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}<p class="inv">Канят те на маса</p><p class="code">${esc(joinCode)}</p>
      ${Hub.nameBox()}${Hub.faces()}
      <button class="btn main" data-do="accept">Седни на масата</button><button class="btn ghost" data-do="decline">Към началото</button>`;
  function home() {
    const sv = store.get('save', null);
    return `<section class="home"><div class="poster">${art}<div class="top"><a class="link" href="#">Всички игри</a><button class="link" data-do="rules">Правила</button></div><h1>Табла</h1></div>
      <div class="panel">${invited ? invite() : `${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
      ${sv && sv.G ? `<button class="btn main" data-do="resume">Продължи играта (${+sv.G.sc[0]} : ${+sv.G.sc[1]})</button>` : ''}
      <h2 class="lab">Вид табла</h2>${seg('mode', ['tabla', 'gul', 'tapa', 'three'].map(k => [k, T.NAMES[k], ABOUT[k]]), me.mode, 'modes')}
      <div class="opts"><div><h2 class="lab">Игра до</h2>${seg('target', T.TARGETS.map(n => [n, n]), me.target)}</div><div><h2 class="lab">Бот</h2>${seg('level', [['easy', 'Лесен'], ['mid', 'Среден'], ['hard', 'Силен']], me.level)}</div></div>
      ${Hub.nameBox()}${Hub.faces()}
      <button class="btn ${sv ? '' : 'main'}" data-do="solo">Играй с бот</button>
      <button class="btn" data-do="two">Двама на това устройство</button>
      <button class="btn" data-do="open">Направи маса за приятел</button>
      <div class="row"><input type="text" id="code" aria-label="Код на маса" placeholder="Код на маса" maxlength="5" autocapitalize="characters" autocomplete="off" value="${esc(joinCode)}"><button class="btn" data-do="join">Влез</button></div>
      ${tables.map(t => `<button class="btn" data-do="table" data-x="${esc(t.code)}">Седни при ${esc(clean(t.name))}</button>`).join('')}`}</div></section>`;
  }
  const wait = () => `<section class="home"><div class="poster">${art}<h1>Табла</h1></div><div class="panel"><p role="status" class="big">${esc(S.t)}</p><button class="btn" data-do="leave">Отказ</button></div></section>`;
  const mySeat = v => v.seats.findIndex(s => host ? s.k === 'me' : s.u === uid);
  const name = (v, i) => clean(v.seats[i].n) || 'Играч';

  function lobby(v) {
    const my = mySeat(v), full = v.seats.every(s => s.k !== 'free');
    return `<section class="lobby"><div class="panel"><p>Код на масата</p><p class="code">${esc(v.code)}</p>
      ${Net.inClaude ? '<p class="hint">Приятелят ти отваря същата страница и пише кода. Трябва да има профил в Claude и да е поканен от бутона за споделяне.</p><claude-share></claude-share>' : `${navigator.share ? '<button class="btn main" data-do="share">Покани приятел</button>' : ''}<button class="btn" data-do="copy">Копирай линк</button>`}
      <p class="big">${T.NAMES[v.opt.mode] || ''}, до ${pts(+v.opt.target)}</p>
      <div class="seats">${v.seats.map((s, i) => `<div class="seat ${s.k === 'free' ? 'free' : ''}"><i class="ck c${i}"></i><span><b>${s.k === 'free' ? 'Свободно' : esc(name(v, i))}</b><small>${s.k === 'free' ? 'Чака се приятел' : i === my ? 'Ти' : s.h ? 'Домакин' : 'На масата'}</small></span></div>`).join('')}</div>
      ${host ? `<p class="hint">Дръж играта отворена, докато играете: тя се води от твоето устройство.</p><button class="btn main" data-do="start">${full ? 'Започни' : 'Започни с бот'}</button>` : '<p class="big" role="status">Домакинът ще започне играта.</p>'}
      <button class="btn ghost" data-do="leave">Излез</button></div></section>`;
  }

  /** Кой управлявам сега: моето място или, когато сме двама на едно устройство, този на ход. */
  const actor = v => v.seats[1].k === 'loc' ? v.G.turn : mySeat(v);
  const COL = ['бял', 'черен'], many = (n, s) => n === 1 ? `1 ${COL[s]} пул` : `${n} ${['бели', 'черни'][s]} пула`;
  /** Къде на екрана е позиция i на играч s. Дъската е обърната към my. */
  const spot = (t, my, s, i) => i === 25 ? 'b' + s : i === 0 ? 'o' + s : s === my ? i : T.opp(t, i);

  function choices(v) {
    const G = v.G, a = actor(v);
    // След първия зар същият пул остава избран, за да продължи с едно докосване.
    const more = selV !== G.v && G.by === a && G.steps.length > selN ? G.steps[G.steps.length - 1][1] : null;
    if (selV !== G.v) { sel = null; selV = G.v; selN = G.steps.length; }
    if (G.ph !== 'move' || G.turn !== a || G.stuck || lost) return { src: [], to: {} };
    const src = [...new Set(T.moves(G.b, a, G.left).map(m => m[0]))];
    if (src.length === 1) sel = src[0]; else if (more && src.includes(more)) sel = more;
    return { src, to: sel === null ? {} : T.targets(G, sel) };
  }
  /** Изиграл съм всичко и остава само „Готово“. Без нито един ход домакинът сам продължава. */
  const ripe = v => { const G = v.G; return !!G && !lost && G.ph === 'move' && G.turn === actor(v) && G.stuck && G.steps.length > 0; };
  const playing = G => !!G && ['open', 'roll', 'move'].includes(G.ph);
  let quickT = 0, quickV = -1;
  /** Без „Готово“: свършва хода след кратка пауза, по веднъж за всяка позиция. */
  function hurry() {
    if (!active || S.at !== 'game' || !me.quick || !view || !ripe(view)) { clearTimeout(quickT); quickV = -1; return; }
    const n = view.G.v; if (quickV === n) return;
    clearTimeout(quickT); quickV = n;
    quickT = setTimeout(() => { if (active && me.quick && view && ripe(view) && view.G.v === n) DO.done(); }, QUICK);
  }
  function table(v) {
    const G = v.G, t = G.b.t, my = mySeat(v), him = 1 - my, a = actor(v), { src, to } = choices(v), mine = G.turn === a && !lost, duo = v.seats[1].k === 'loc';
    const at = i => spot(t, my, a, i), S1 = new Map(src.map(i => [at(i), i])), T1 = new Map(Object.keys(to).map(i => [at(+i), +i])), chosen = sel === null ? null : at(sel);
    const fresh = new Set(G.by !== a || duo ? G.steps.map(s => spot(t, my, G.by, s[1])) : []);
    const stack = (list, id) => list.map((c, k) => `<i class="ck c${c} ${k === list.length - 1 && S1.has(id) ? 'can' : ''} ${k === list.length - 1 && id === chosen ? 'sel' : ''} ${k === list.length - 1 && c === G.by && fresh.has(id) ? 'was' : ''} ${k === list.length - 1 && held && held.on && held.at === String(id) ? 'held' : ''}" style="--k:${k}">${k === list.length - 1 && list.length > 5 ? list.length : ''}</i>`).join('');
    const attr = id => { const go = T1.has(id), on = go || S1.has(id); return `data-id="${id}" data-do="pt" data-x="${id}" ${on ? '' : 'disabled'} ${id === chosen ? 'aria-pressed="true"' : ''}`; };
    const cls = id => `${T1.has(id) ? 'to' : ''}`;
    const says = id => T1.has(id) ? ', премести тук' : S1.has(id) ? ', избери пул' : '';
    const point = i => {
      const j = T.opp(t, i), m = G.b.p[my][i], h = G.b.p[him][j];
      // Затапеният пул е най-отдолу.
      const list = G.b.z[my][i] ? [my, ...Array(h).fill(him)] : [...Array(h).fill(him), ...Array(m).fill(my)];
      const up = i > 12, col = i > 18 ? i - 11 : i > 12 ? i - 12 : i > 6 ? 13 - i : 14 - i;
      const lab = `Позиция ${i}: ${[m && many(m, my), h && many(h, him)].filter(Boolean).join(' и ') || 'празна'}${G.b.z[my][i] || G.b.z[him][j] ? ', затапен' : ''}${says(i)}`;
      return `<button class="pt ${up ? 'up' : ''} ${(i + up) % 2 ? 'odd' : ''} ${cls(i)}" style="grid-column:${col};--n:${Math.max(list.length - 1, 1)};--l:${list.length}" ${attr(i)} aria-label="${lab}">${stack(list, i)}</button>`;
    };
    const bar = (s, up) => { const n = G.b.p[s][25], id = 'b' + s; return `<button class="pt bar ${up ? 'up' : ''}" style="grid-column:7;--n:${Math.max(n - 1, 1)}" ${attr(id)} aria-label="Ударени: ${n ? many(n, s) : 'няма'}${says(id)}">${stack(Array(n).fill(s), id)}</button>`; };
    const off = (s, up) => { const n = G.b.p[s][0], id = 'o' + s; return `<button class="pt off ${up ? 'up' : ''} ${cls(id)}" style="grid-column:14" ${attr(id)} aria-label="Извадени: ${n ? many(n, s) : 'няма'}${T1.has(id) ? ', извади пула' : ''}">${`<i class="sl c${s}"></i>`.repeat(n)}</button>`; };

    // Зарове
    const roll = !prev || !prev.G || prev.G.rn !== G.rn ? 'new' : '', left = G.left.slice();
    let dice = '';
    if (G.ph === 'open') dice = [0, 1].map(s => `<div class="dice ${s === my ? 'mine' : ''}">${zar(G.dice[s], roll)}</div>`).join('');
    else if (G.ph !== 'roll' && G.dice.length) {
      let html;
      if (G.dice[0] !== G.dice[1]) html = G.dice.map(d => { const k = left.indexOf(d); if (k >= 0) left.splice(k, 1); return zar(d, `${roll} ${k < 0 ? 'used' : ''}`); }).join('');
      else {
        const d = left[0] || G.dice[0], n = left.filter(x => x === d).length, rest = [...new Set(left.filter(x => x > d))];
        html = [0, 1, 2, 3].map(i => zar(d, `${roll} ${i >= n ? 'used' : ''}`)).join('') + (rest.length ? `<span class="rest">после ${rest.join(', ')}</span>` : '');
      }
      dice = `<div class="dice ${G.by === my ? 'mine' : ''} ${G.dice[0] === G.dice[1] ? 'twin' : ''}">${html}</div>`;
    }

    const nm = i => name(v, i);
    let msg, you = false;
    if (lost) msg = 'Връзката с домакина прекъсна. Свързвам пак…';
    else if (G.ph === 'open') msg = `${duo || G.turn !== my ? nm(G.turn) + ' започва' : 'Ти започваш'}: ${G.dice[G.turn]} срещу ${G.dice[1 - G.turn]}`;
    else if (G.ph === 'result' || G.ph === 'over') msg = 'Край на играта';
    else if (G.ph === 'roll' && G.shut) msg = mine && !duo ? 'Затворено е, пропускаш хода' : `Затворено е, ${nm(G.turn)} пропуска`;
    else if (mine && G.ph === 'roll') { msg = (G.note === 'both' ? 'И двамата нямате ход. ' : '') + (duo ? `${nm(a)}, хвърли заровете` : 'Твой ред е'); you = true; }
    else if (G.ph === 'roll') msg = `${nm(G.turn)} хвърля`;
    else if (G.stuck && !G.steps.length) msg = mine && !duo ? 'Нямаш ход' : `${nm(G.turn)} няма ход`;
    else if (mine) { you = true; msg = G.stuck ? G.left.length ? 'Няма повече ходове' : me.quick ? 'Ходът е готов' : 'Готов ли си?' : (G.xfer ? `Доиграваш чифта на ${nm(1 - a)}. ` : '') + (sel === null ? 'Избери пул' : 'Избери къде'); }
    else msg = G.xfer ? `${nm(G.turn)} доиграва чифта` : `На ход е ${nm(G.turn)}`;
    const who = (s, cls) => `<div class="who ${cls} ${G.turn === s && (G.ph === 'roll' || G.ph === 'move') ? 'on' : ''} ${v.seats[s].on ? '' : 'gone'}"><i class="ck c${s}"></i><b>${!duo && v.seats[s].f ? Hub.faceSvg(v.seats[s].f) : ''}${esc(nm(s))}</b><span>${v.seats[s].on ? `още ${T.pips(G.b, s)}` : 'няма връзка'}</span>${s === a && playing(G) ? `<button class="flag" data-do="give" aria-label="Предай играта" title="Предай играта"><svg viewBox="0 0 26 26" aria-hidden="true"><path d="M6 23V3.500M6 4.500c5-2.500 8 2.500 14 0v10c-6 2.500-9-2.500-14 0"/></svg></button>` : ''}<strong aria-label="Точки: ${G.sc[s]}">${G.sc[s]}</strong></div>`;
    const undo = `<button class="btn ghost" data-do="undo" ${mine && G.ph === 'move' && G.un ? '' : 'disabled'}>Върни</button>`;
    const act = mine && G.ph === 'roll' && !G.shut ? '<button class="btn main" data-do="roll">Хвърли</button>' : `<button class="btn main ${ripe(v) && me.quick ? 'ending' : ''}" data-do="done" ${ripe(v) ? '' : 'disabled'}>Готово</button>`;
    // Стои винаги, за да може и да се изключи.
    // Отметка: „Готово“ се натиска. Зачеркната: ходът свършва сам.
    const quick = `<button class="btn ghost quick" data-do="quick" aria-pressed="${me.quick}" aria-label="Ходът свършва без „Готово“" title="${me.quick ? 'Ходът свършва сам' : 'Натискаш „Готово“ след хода'}"><svg viewBox="0 0 30 30" width="32" height="32" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 16l7 7L25 8" stroke="currentColor" stroke-width="3.600"/>${me.quick ? '<path d="M4 4l22 22" stroke="#17121b" stroke-width="7"/><path d="M4 4l22 22" stroke="#e0142f" stroke-width="3.400"/>' : ''}</svg></button>`;
    return `<section class="game"><header class="bar0">${Hub.back}<p><b>${T.NAMES[t]}</b> ${G.mode === 'three' ? `игра ${G.no}, ` : ''}до ${pts(G.target)}</p><div class="tgs">${tog('sound', 'Звук', me.sound)}${navigator.vibrate ? tog('buzz', 'Вибрация', me.buzz) : ''}</div><button class="ic" data-do="menu" aria-label="Меню"><svg width="26" height="26" viewBox="0 0 26 26" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"><path d="M4 7h18M4 13h18M4 19h18"/></svg></button></header>
      ${who(him, 'him')}<div class="hold"><div class="board" data-board>${Array.from({ length: 12 }, (_, i) => point(13 + i)).join('')}${bar(him, 1)}${off(him, 1)}${Array.from({ length: 12 }, (_, i) => point(12 - i)).join('')}${bar(my, 0)}${off(my, 0)}${dice}</div></div>${who(my, 'mee')}
      <footer class="foot">${duo ? '' : Talk.btns(v.seats)}<p class="msg ${you ? 'you' : ''}" role="status">${esc(msg)}<span id="tick"></span></p><div class="acts">${undo}${act}${quick}</div></footer></section>`;
  }

  /** Плъзга току-що преместените пулове от старото им място. */
  function glide(old) {
    const G = view && view.G, P = prev && prev.G;
    if (!old || !G || !P || G.rn !== P.rn || G.by !== P.by || G.steps.length <= P.steps.length || still()) return;
    const my = mySeat(view), id = i => spot(G.b.t, my, G.by, i), topOf = x => { const e = app.querySelectorAll(`[data-id="${x}"] > i`); return e[e.length - 1]; };
    const go = (e, r, wait) => { if (!e || !r) return; const q = e.getBoundingClientRect(); e.style.zIndex = 9; const x = r.left - q.left, y = r.top - q.top;
      e.animate([{ translate: `${x}px ${y}px`, scale: 1 }, { translate: `${x * .45}px ${y * .45 - 8}px`, scale: 1.18, offset: .5 }, { translate: '0 0', scale: 1 }], { duration: Fx.LAND, delay: wait, easing: 'ease-in-out', fill: 'backwards' }); };
    const news = G.steps.slice(P.steps.length), end = {};
    news.forEach(([f, to, ev], n) => {
      const from = end[id(f)] || old[id(f)]; delete end[id(f)];
      end[id(to)] = from;
      if (ev === 'hit') go(topOf('b' + (1 - G.by)), old[id(to)], Fx.LAND + n * Fx.NEXT);
    });
    Object.entries(end).forEach(([x, r], n) => go(topOf(x), r, n * Fx.NEXT));
  }
  /** Звук, вибрация и картина за случилото се от предишното състояние. */
  function effects(P, G) {
    const my = mySeat(view); if (my < 0) return;
    const duo = view.seats[1].k === 'loc', calm = still();
    const at = i => { const e = app.querySelector(`[data-id="${i}"]`), r = e && (e.lastElementChild || e).getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2, d: r.width }; };
    for (const e of Fx.events(P, G, duo ? -1 : my)) {
      const wait = calm && e.by !== undefined ? e.at - Fx.LAND : e.at; // без движение пулът е вече на мястото си
      if (me.sound) { Fx.play(e.k, wait, e); if (e.twin) Fx.play('twin', 600); }
      if (me.buzz && !(e.k === 'move' && e.by !== my && !duo)) Fx.later(wait, () => Fx.buzz(e.k));
      if (calm || document.hidden) continue;
      if (e.k === 'roll' && e.twin) Fx.later(560, () => { const r = app.querySelector('.dice')?.getBoundingClientRect(); if (r) Fx.word(e.big ? `От ${e.twin} до 6!` : `Чифт ${e.twin}!`, r.left + r.width / 2, r.top - 22); });
      if (e.k === 'hit' || e.k === 'pin' || e.k === 'off') Fx.later(wait, () => {
        const p = at(spot(G.b.t, my, e.by, e.to)); if (!p) return;
        if (e.k === 'off') return Fx.burst(p.x, p.y, 'spark', 7, 26);
        Fx.word(e.k === 'hit' ? 'Удар!' : 'Тапа!', p.x, p.y + (p.y < innerHeight / 2 ? 1 : -1) * p.d * 1.7);
        if (e.k === 'pin') return Fx.ring(p.x, p.y, p.d * 1.35);
        Fx.burst(p.x, p.y, 'chip', 12, p.d * 1.9);
        app.querySelector('.board')?.animate([0, -5, 4, -3, 2, 0].map((x, i) => ({ transform: `translate(${x}px,${i % 2 ? 2 : 0}px)` })), { duration: 260 });
      });
      if (e.k === 'win') Fx.later(1150, () => Fx.embers(e.over ? 60 : e.mars ? 44 : 28)); // след като излезе прозорецът
    }
  }
  const spots = () => { const o = {}; app.querySelectorAll('[data-id]').forEach(e => { const c = e.lastElementChild || e; o[e.dataset.id] = c.getBoundingClientRect(); }); return o; };

  let turnV = -1, turnAt = 0, beat = 0;
  function show(v) { prev = view; view = v;
    // Същата позиция не пипа влачения пул. Нова: пуснатият каца оттам, където е пуснат.
    if (held && (!v.G || v.G.v !== held.v)) { if (held.sent) land = { at: held.at, left: held.gx - held.c / 2, top: held.gy - held.c / 2 }; gone(); }
    if (v.G && v.G.ph === 'over' && active && mySeat(v) >= 0 && v.seats[1].k !== 'loc') { const G = v.G, my = mySeat(v); Stats.add('tabla', [v.code, G.mode, G.no, G.sc, G.b.p, G.rolls], G.sc[my] > G.sc[1 - my] ? 'w' : 'l', Talk.real(v.seats) ? 'people' : me.level); }
    if (v.G && v.G.v !== turnV) { turnV = v.G.v; turnAt = Date.now() - (+v.t || 0); } draw(true); if (active && S.at === 'game' && prev && prev.G && v.G) effects(prev.G, v.G); prev = v; tick(); if (active && dlg.open && dlgFor.startsWith('give')) giveUp(); if (active) Talk.show(v.code || 'tabla', v.talk, host ? 'me' : uid, { send, phr: Talk.PHR }); hurry(); }
  /** Последните секунди за ход, само онлайн. */
  function tick() {
    const e = document.getElementById('tick'), G = view && view.G; if (!e || !G) return;
    const s = view.seats[G.turn], left = Math.ceil((TURN - (Date.now() - turnAt)) / 1000);
    e.textContent = view.multi && !lost && s.k !== 'bot' && s.on && (G.ph === 'roll' || G.ph === 'move') && !(G.stuck && !G.steps.length) && left <= 20 ? ` · ${Math.max(0, left)} сек` : '';
    if (e.textContent && left <= 5 && left > 0 && left !== beat && G.turn === mySeat(view) && me.sound) Fx.play('tick');
    beat = left;
  }
  setInterval(() => { if (active) tick(); }, 500);
  /** Нанася само разликите: елементът под пръста остава същият, иначе телефонът може да изпусне докосването. */
  function patch(a, b) {
    if (a.nodeName !== b.nodeName || a.childNodes.length !== b.childNodes.length) return a.replaceWith(b);
    if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
    for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    const kids = [...b.childNodes]; [...a.childNodes].forEach((c, i) => patch(c, kids[i]));
  }
  let last = '', dlgFor = '', late = 0;
  function draw(moved) {
    if (!active) return;
    if (held && (S.at !== 'game' || !view || !view.G)) gone();
    let html;
    if (S.at === 'home') html = home();
    else if (S.at === 'wait') html = wait();
    else if (!view) html = (S.t = 'Чакам масата…', wait());
    else if (mySeat(view) < 0) html = (S.t = view.G || view.seats.every(s => s.k !== 'free') ? 'Масата е пълна.' : 'Сядаш на масата…', wait());
    else html = view.G ? table(view) : lobby(view);
    if (html !== last && held) {
      const t = document.createElement('template'); t.innerHTML = last = html; patch(app.firstElementChild, t.content.firstElementChild);
      if (held.on) aim();
    } else if (html !== last) {
      const f = document.activeElement, key = f && f.dataset && f.dataset.do ? `[data-do="${f.dataset.do}"]${f.dataset.x ? `[data-x="${f.dataset.x}"]` : ''}` : null;
      const keep = ['name', 'code'].map(i => [i, document.getElementById(i)]).filter(x => x[1]).map(([i, e]) => [i, e.value, e === f]);
      const old = moved && view && view.G ? spots() : null;
      app.innerHTML = last = html;
      keep.forEach(([i, val, foc]) => { const e = document.getElementById(i); if (e && !(i === 'code' && !val)) { e.value = val; if (foc) e.focus(); } });
      if (key) app.querySelector(key)?.focus({ preventScroll: true });
      if (old) { if (land) old[land.at] = land; glide(old); }
    }
    land = null;
    results();
  }

  // ================= прозорци =================
  function open(html, tag = '') { dlg.innerHTML = html; dlgFor = tag; if (!dlg.open) dlg.showModal(); }
  function shut() { clearTimeout(late); late = 0; dlgFor = ''; dlg.close(); }
  function results() {
    const G = S.at === 'game' && view && view.G, end = G && (G.ph === 'result' || G.ph === 'over'), my = end ? mySeat(view) : -1;
    if (!end || my < 0) { if (late || dlgFor.startsWith('res')) shut(); return; }
    // Последният ход се вижда, преди да излезе резултатът.
    if (!dlgFor.startsWith('res') && late !== -1) { if (!late) late = setTimeout(() => { late = -1; results(); late = 0; }, 1100); return; }
    const r = G.res, won = view.ready.includes(my), over = G.ph === 'over', duo = view.seats[1].k === 'loc', tag = `res${G.no}${G.ph}${won}${view.more || ''}`;
    if (dlgFor === tag) return;
    const w = r.w, nm = i => esc(name(view, i)), win = over ? G.sc[0] > G.sc[1] ? 0 : 1 : w;
    const head = win < 0 ? 'Равенство' : duo ? `${nm(win)} печели${over ? ' срещата' : ''}!` : win === my ? over ? 'Спечели срещата!' : 'Победа!' : over ? 'Загуби срещата' : 'Загуба';
    const you = w === my && !duo, why = r.kind === 'lock' ? 'Никой от двамата не може да мърда повече. Играта не носи точки.'
      : r.kind === 'give' ? `${w === my || duo ? nm(1 - w) + ' се предаде' : 'Ти се предаде'}. ${pts(r.pts)} за ${you ? 'теб' : nm(w)}.`
      : r.kind === 'draw' ? 'И двата начални пула са затапени. По 1 точка за двамата.'
      : r.kind === 'mother' ? `${you ? 'Затапи началния пул и печелиш' : nm(w) + ' затапи началния пул и печели'} с марс: 2 точки.`
      : r.kind === 'mars' ? `Марс: ${w === my || duo ? nm(1 - w) + ' не извади' : 'ти не извади'} нито един пул. 2 точки.` : `${you ? 'Извади' : nm(w) + ' извади'} всичките си пулове. 1 точка.`;
    const nx = G.mode === 'three' ? `Следва ${T.NAMES[T.TYPES[G.no % 3]].toLowerCase()}.` : '';
    open(`<h2>${head}</h2><p>${why}</p><div class="stat"><span>${nm(my)}</span><b>${G.sc[my]} : ${G.sc[1 - my]}</b><span>${nm(1 - my)}</span></div>
      ${over ? `${More.html(view, host, my, i => name(view, i))}<button class="btn ghost" data-do="leave">Излез</button>`
        : `<p>Играе се до ${pts(G.target)}. ${nx}${Math.max(...G.sc) >= G.target ? ' При равен резултат се играе още една.' : ''}</p>` + (won ? '<p role="status"><b>Чакаме другия…</b></p>' : '<button class="btn main" data-do="next">Следваща игра</button>')}`, tag);
  }
  /** Бързи копчета върху самата игра: едно докосване включва или изключва. */
  const TOG = { sound: '<path d="M4 10v6h4l6 5V5L8 10z"/><path class="w" d="M17.500 9.500a5 5 0 0 1 0 7M20.500 6.500a9.500 9.500 0 0 1 0 13"/>', buzz: '<rect x="8.500" y="4" width="9" height="18" rx="2"/><path d="M5 9v8M2 11v4M21 9v8M24 11v4"/>' };
  const tog = (k, name, on, cls = '') => `<button class="tg ${cls}" data-do="${k}" aria-pressed="${!!on}" aria-label="${name}" title="${name}"><svg viewBox="0 0 26 26" aria-hidden="true">${TOG[k]}${on ? '' : '<path class="no" d="M4 4l18 18"/>'}</svg></button>`;
  const menu = () => open(`<h2>Меню</h2>${view.multi ? `<p>Маса <b>${esc(view.code)}</b></p>` : ''}<button class="btn main" data-do="close">Обратно към играта</button><button class="btn" data-do="rules">Правила</button><button class="btn" data-do="sound" aria-pressed="${me.sound}">Звук: ${me.sound ? 'включен' : 'изключен'}</button>${navigator.vibrate ? `<button class="btn" data-do="buzz" aria-pressed="${me.buzz}">Вибрация: ${me.buzz ? 'включена' : 'изключена'}</button>` : ''}${playing(view.G) && mySeat(view) >= 0 ? '<button class="btn" data-do="give">Предай играта</button>' : ''}${host ? '<button class="btn" data-do="reset">Започни отначало</button>' : ''}<button class="btn" data-do="ask">Излез от играта</button>`);
  /** Пита преди предаване. Точките се опресняват, ако противникът играе междувременно. */
  function giveUp() {
    const G = view && view.G; if (!playing(G)) return shut();
    const s = actor(view), o = 1 - s, n = T.stake(G.b, s), duo = view.seats[1].k === 'loc', tag = `give${n}`; if (dlg.open && dlgFor === tag) return;
    open(`<h2>${duo ? `${esc(name(view, s))} се предава?` : 'Да се предадеш ли?'}</h2><p><b>${esc(name(view, o))}</b> взима ${n === 2 ? '2 точки (марс)' : '1 точка'}${G.sc[o] + n >= G.target ? ' и печели срещата' : ' и започва следващата игра'}.</p><button class="btn main" data-do="close">Не, играй нататък</button><button class="btn ghost" data-do="give2">Да, предай</button>`, tag);
  }
  const rules = () => {
    const parts = {
      tabla: `<h3>Обикновена</h3><p>Двамата играят един срещу друг. Два или повече пула на едно място са капия и противникът не може да стъпи там. Самотен пул се удря и трябва да влезе отново от началото, преди да местиш други.</p>`,
      gul: `<h3>Гюлбара</h3><p>Всички пулове тръгват от едно място и двамата се движат в една посока. И един пул е капия, удряне няма.</p><p>Първите три хвърляния на всеки чифтът се играе по четири пъти. След това се играят и всички по-големи чифтове: при 3 и 3 местиш четири тройки, четири четворки, четири петици и четири шестици. Ако заседнеш, противникът доиграва останалото и после хвърля за себе си.</p>`,
      tapa: `<h3>Тапа</h3><p>Всички пулове тръгват от началото, един срещу друг. Самотен пул не се удря, а се затапва: не може да мърда, докато тапата стои върху него. Тапата сама държи мястото.</p><p>Затапиш ли пул на началното му място, а твоите начални вече са тръгнали, печелиш веднага с марс. Ако са затапени и двата начални пула, играта е равна и всеки получава 1 точка.</p>` };
    const now = view && view.G ? view.G.b.t : me.mode, order = [now, ...T.TYPES.filter(x => x !== now)].filter(x => parts[x]);
    open(`<h2>Правила</h2><p>Докарай 15-те си пула в дома си (долу вдясно) и ги извади преди противника.</p>${order.map(x => parts[x]).join('')}
    <h3>За всички</h3><p>Който хвърли по-голям зар, започва и играе с двата зара. После започва победителят от предишната игра.</p><p>С един пул можеш да изиграеш и двата зара: при 3 и 4 местиш общо 7. Пулът обаче стъпва и по средата, затова поне едно от двете междинни полета трябва да е свободно.</p><p>Всеки зар е отделен ход, чифтът се играе по четири пъти. Играят се колкото може повече зарове; ако става само един от двата, играе се по-големият.</p><p>Когато никой зар не може да ти даде ход, например всички врати за ударения пул са затворени, не хвърляш и редът минава. Само в гюлбарата пак се хвърля, защото чифтът минава у противника.</p><p>Вади се, когато всички пулове са в дома. Ако зарът е по-голям от най-далечния пул, вадиш него.</p>
    <h3>Точки</h3><p>Победа носи 1 точка. Марс, когато загубилият не е извадил нито един пул, носи 2.</p><p>Можеш да предадеш играта по всяко време с флагчето до точките ти. Противникът взима 1 точка, или 2, ако вече вади пулове, а ти още не си, или ако е затапил началния ти пул.</p><button class="btn main" data-do="close">Затвори</button>`);
  };
  function toast(t) { document.querySelector('.toast')?.remove(); const e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = t; document.body.append(e); setTimeout(() => e.remove(), 2500); }

  function tap(id) {
    const G = view.G, a = actor(view), my = mySeat(view), { src, to } = choices(view), is = i => String(spot(G.b.t, my, a, i)) === id;
    const goal = Object.keys(to).find(i => is(+i));
    if (goal !== undefined) return send({ k: 'mv', x: to[goal], v: G.v });
    const s = src.find(is); if (s === undefined) return;
    sel = sel === s && src.length > 1 ? null : s; if (me.sound) Fx.play('pick'); draw();
  }
  /** Двама на едно устройство: горният пул под пръста, ако е на този, който не е на ход. */
  function alien(x, y) {
    const G = view && view.G; if (!G || view.seats[1].k !== 'loc' || !['open', 'roll', 'move'].includes(G.ph)) return null;
    for (const p of app.querySelectorAll('.pt:not(.off)')) {
      const c = [...p.querySelectorAll('.ck')], top = c[c.length - 1]; if (!top || !top.classList.contains('c' + (1 - G.turn)) || p.classList.contains('to')) continue;
      if (c.some(e => { const r = e.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; })) return top;
    }
    return null;
  }
  /** Мой пул точно под пръста, който сега не може да мърда: казва защо. */
  function stuckWhy(x, y) {
    const G = view && view.G; if (!G || G.ph !== 'move' || lost || G.stuck) return '';
    const a = actor(view), my = mySeat(view); if (G.turn !== a) return '';
    for (let i = 1; i < 26; i++) {
      if (!G.b.p[a][i]) continue;
      const p = app.querySelector(`.pt[data-x="${spot(G.b.t, my, a, i)}"]`); if (!p || p.classList.contains('to')) continue;
      if ([...p.querySelectorAll('.ck.c' + a)].some(e => { const r = e.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; })) { const t = T.why(G.b, a, i, G.left); return !t ? '' : T.gap(G.b, a, i, G.left) ? `${t}, затова и ${G.left[0] + G.left[1]} не става` : t; }
    }
    return '';
  }
  function wrong(e) {
    if (me.sound) Fx.play('wrong'); if (me.buzz) Fx.buzz('wrong');
    if (!still()) e.animate([0, -3, 3, -2, 0].map(x => ({ translate: x + 'px 0' })), 280);
  }
  // ================= влачене =================
  const cell = id => app.querySelector(`[data-id="${id}"]`), placeOf = i => String(spot(view.G.b.t, mySeat(view), actor(view), i));
  /** Пулът, който може да се вдигне оттук, или null. Както при докосване, малко встрани също става. */
  function under(e, board) {
    const { src } = choices(view), pt = e.target.closest('.pt'); if (pt) return src.find(i => placeOf(i) === pt.dataset.x) ?? null;
    if (alien(e.clientX, e.clientY) || stuckWhy(e.clientX, e.clientY)) return null;
    const box = board.getBoundingClientRect(), up = e.clientY < box.top + box.height / 2; let best = null, min = box.width / 14 * .8;
    for (const i of src) { const p = cell(placeOf(i)), r = p.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - e.clientX); if (p.classList.contains('up') === up && d < min) { min = d; best = i; } }
    return best;
  }
  /** Пръстът тръгна: пулът се отлепя от дъската. Рисува се извън #app, затова новите състояния не го пипат. */
  function lift(h) {
    skip = true;
    if (h.src === null) {
      held = null; const foe = alien(h.x, h.y), t = foe ? '' : stuckWhy(h.x, h.y);
      if (foe) wrong(foe); else if (t) toast(t); else skip = false;
      return false;
    }
    h.on = true; h.at = placeOf(h.src); h.was = sel; sel = h.src;
    const top = cell(h.at).lastElementChild, r = top.getBoundingClientRect(); h.c = top.offsetWidth;
    h.el = document.createElement('i'); h.el.className = `ck c${view.G.turn} drag ${h.touch ? 'far' : ''}`; h.el.setAttribute('aria-hidden', 'true'); h.el.style.setProperty('--c', h.c + 'px'); document.body.append(h.el);
    try { app.setPointerCapture(h.id); } catch {}
    if (me.sound) Fx.play('pick');
    draw(); move(h);
    if (!still()) h.el.animate([{ transform: `translate(${r.left + r.width / 2 - h.gx}px,${r.top + r.height / 2 - h.gy}px)` }, { transform: 'none' }], { duration: 110, easing: 'ease-out' });
    return true;
  }
  /** Под пръст пулът се държи малко по-високо, за да се вижда. */
  function move(h) { h.gx = h.cx; h.gy = h.cy - (h.touch ? h.c / 2 + 30 : 0); h.el.style.translate = `${h.gx - h.c / 2}px ${h.gy - h.c / 2}px`; aim(); }
  /** Позволеното поле под влачения пул: първо точно под него или под пръста, после съвсем близо. */
  function goal(h) {
    const { to } = choices(view), box = app.querySelector('.board').getBoundingClientRect(), col = box.width / 14;
    const far = (r, x, y) => [Math.max(r.left - x, x - r.right, 0), Math.max(r.top - y, y - r.bottom, 0)];
    if (!far(cell(h.at).getBoundingClientRect(), h.gx, h.gy).some(Boolean)) return null;
    // Изваждането приема целия десен край, и извън дъската.
    const all = Object.keys(to).map(i => { const e = cell(placeOf(+i)), r = e.getBoundingClientRect(); return { e, path: to[i], r: +i ? r : { left: r.left, right: Infinity, top: box.top, bottom: box.bottom } }; });
    const near = (x, y, dx, dy) => all.map(z => [z, ...far(z.r, x, y)]).filter(q => q[1] <= dx && q[2] <= dy).sort((a, b) => a[1] + a[2] - b[1] - b[2])[0]?.[0];
    return near(h.gx, h.gy, 0, 0) || near(h.cx, h.cy, 0, 0) || near(h.gx, h.gy, col * .45, 40) || near(h.cx, h.cy, col * .45, 40) || null;
  }
  function aim() { const g = held.back || held.sent ? null : goal(held); app.querySelectorAll('.aim').forEach(e => { if (!g || e !== g.e) e.classList.remove('aim'); }); if (g) g.e.classList.add('aim'); }
  /** Връща пула на мястото му. keep: пуснат е върху своето поле и остава избран. */
  function back(h, keep) {
    clearTimeout(h.t); h.sent = false; h.back = true; if (selV === h.v) sel = keep ? h.src : h.was; draw();
    const e = app.querySelector('.ck.held'); if (!e || still()) return gone();
    const r = e.getBoundingClientRect(), a = h.el.animate({ translate: `${r.left + r.width / 2 - h.c / 2}px ${r.top + r.height / 2 - h.c / 2}px`, scale: 1 }, { duration: 200, easing: 'ease-out', fill: 'forwards' });
    a.onfinish = () => { if (held === h) gone(); };
  }
  /** Маха влачения пул, без да прерисува: под пръста може вече да започва ново докосване. */
  function gone() {
    const h = held; held = null; if (!h) return; clearTimeout(h.t); if (h.el) h.el.remove();
    app.querySelectorAll('.held').forEach(e => e.classList.remove('held')); last = last.replace('held" style', '" style');
  }
  // Иначе телефонът смята влаченето за замах и изпуска докосване веднага след него. Слуша само докато таблата е отворена.
  const calm = e => { if (held && held.on && e.cancelable) e.preventDefault(); };
  document.addEventListener('pointerdown', e => {
    if (!e.isPrimary) return; skip = false;
    if (!active || e.button || dlg.open || S.at !== 'game' || !view || !view.G || !e.target.closest) return;
    const board = e.target.closest('[data-board]'); if (!board || (held && held.sent)) return;
    gone();
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, v: view.G.v, src: under(e, board), touch: e.pointerType === 'touch' };
  });
  document.addEventListener('pointermove', e => {
    const h = held; if (!h || h.id !== e.pointerId || h.sent || h.back) return;
    if (e.pointerType === 'mouse' && !e.buttons) return h.on ? back(h) : gone(); // бутонът е пуснат извън прозореца
    h.cx = e.clientX; h.cy = e.clientY;
    if (h.on) move(h); else if (Math.hypot(h.cx - h.x, h.cy - h.y) >= 8) lift(h);
  });
  document.addEventListener('pointerup', e => {
    const h = held; if (!h || h.id !== e.pointerId || h.sent || h.back) return;
    if (!h.on) return gone();
    h.cx = e.clientX; h.cy = e.clientY; move(h);
    const g = goal(h), r = cell(h.at).getBoundingClientRect();
    if (!g) return back(h, h.cx >= r.left && h.cx <= r.right && h.cy >= r.top && h.cy <= r.bottom);
    // Гостът чака отговора на домакина с пула на новото място; без отговор пулът се връща.
    h.sent = true; h.t = setTimeout(() => { if (held === h) back(h); }, 2500);
    send({ k: 'mv', x: g.path, v: h.v });
  });
  document.addEventListener('pointercancel', e => { const h = held; if (h && h.id === e.pointerId && !h.sent && !h.back) h.on ? back(h) : gone(); });

  const flip = k => { if (!dlg.open) return draw(); menu(); dlg.querySelector(`[data-do=${k}]`)?.focus(); };
  const setOpt = (k, x) => { me[k] = x; store.set(k, x); draw(); };
  const url = () => location.href.split('#')[0] + '#tabla-' + view.code;
  const DO = {
    accept: () => join(joinCode), decline() { invited = false; joinCode = ''; S = { at: 'home' }; Hub.setHash('tabla'); draw(); },
    share() { navigator.share({ title: 'Табла', text: `Ела на маса ${view.code} в таблата`, url: url() }).catch(() => {}); },
    rules, leave, menu, pt: tap,
    sound() { me.sound = !me.sound; store.set('sound', me.sound); if (me.sound) { Fx.unlock(); Fx.play('move'); } flip('sound'); },
    buzz() { me.buzz = !me.buzz; store.set('buzz', me.buzz); if (me.buzz) Fx.buzz('turn'); flip('buzz'); },
    solo: () => local({ k: 'free' }), two: () => local({ k: 'loc', n: 'Черните' }),
    open: () => openTable(), join: () => join(document.getElementById('code').value), table: x => join(x),
    resume() { const s = store.get('save', null); if (!s) return draw(); Hub.rename(s.seats); if (s.multi) return openTable(s); host = new Host(false, s.seats, s.G, '', s.opt); S = { at: 'game' }; host.changed(); },
    mode: x => setOpt('mode', x), target: x => setOpt('target', +x), level: x => setOpt('level', x),
    start: () => host.start(), again: () => { shut(); host.start(); }, more: () => send({ k: 'more' }),
    roll: () => send({ k: 'roll', v: view.G.v }), undo() { clearTimeout(quickT); send({ k: 'undo', v: view.G.v }); },
    quick() { me.quick = !me.quick; store.set('quick', me.quick); draw(); hurry(); toast(me.quick ? 'Ходът свършва сам, без „Готово“' : 'Натискай „Готово“ след хода'); },
    done: () => send({ k: 'done', v: view.G.v }),
    give: giveUp, give2() { const no = view.G.no; shut(); send({ k: 'give', no }); },
    next: () => send({ k: 'next', no: view.G.no }),
    close() { shut(); draw(); },
    reset: () => open(`<h2>Отначало?</h2><p>Точките се нулират и пуловете се нареждат наново.${view.multi ? ' Това важи за всички на масата.' : ''}</p><button class="btn main" data-do="close">Не, играй нататък</button><button class="btn ghost" data-do="reset2">Да, отначало</button>`),
    reset2() { Fx.clear(); DO.again(); },
    ask: () => open(`<h2>Да излезеш ли?</h2><p>${host ? view.multi ? 'Ти си домакин, затова играта ще свърши и за двамата.' : 'Играта няма да се запази.' : 'Бот ще играе вместо теб. Можеш да се върнеш със същия код.'}</p><button class="btn main" data-do="close">Остани</button><button class="btn ghost" data-do="leave">Излез</button>`),
    async copy() { try { await navigator.clipboard.writeText(url()); toast('Линкът е копиран. Прати го на приятеля си.'); } catch { toast(url()); } }
  };
  document.addEventListener('click', e => {
    if (!active) return;
    if (me.sound) Fx.unlock();
    if (skip && e.detail) { skip = false; return; } // щракването след влачене
    const b = e.target.closest('[data-do]'); if (b) { if (!b.disabled) DO[b.dataset.do](b.dataset.x); return; }
    // Позициите са тесни на телефон: докосване малко встрани хваща най-близката възможна.
    const board = e.target.closest('[data-board]'); if (!board) return;
    const box = board.getBoundingClientRect(), up = e.clientY < box.top + box.height / 2; let best = null, min = box.width / 14 * 1.7;
    board.querySelectorAll('.pt:not(:disabled)').forEach(p => { if (p.classList.contains('up') !== up) return; const r = p.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - e.clientX); if (d < min) { min = d; best = p; } });
    const foe = alien(e.clientX, e.clientY);
    // Чужд пул: предупреждава, освен ако пръстът е почти върху позволено поле.
    if (foe && !(best && best.classList.contains('to') && min < box.width / 14 * .8)) return wrong(foe);
    const t = best && best.classList.contains('to') && min < box.width / 14 * .8 ? '' : stuckWhy(e.clientX, e.clientY); if (t) return toast(t);
    if (best) tap(best.dataset.x);
  });
  document.addEventListener('keydown', e => { if (active && e.key === 'Enter' && e.target.id === 'code') DO.join(); });
  dlg.addEventListener('cancel', e => { if (!active) return; if (dlgFor.startsWith('res')) e.preventDefault(); else { dlgFor = ''; setTimeout(draw); } });

  Net.watchTables('tabla', t => { tables = t; if (S.at === 'home') draw(); });
  Hub.register('tabla', {
    /** arg: код на маса от линк за покана. */
    mount(arg) { active = true; app.addEventListener('touchmove', calm, { passive: false }); last = ''; if (arg && S.at === 'home') { joinCode = arg; invited = true; } draw(); },
    /** Връща false, ако тече игра: тогава първо пита играча. */
    unmount() {
      // Игра без приятели: излиза веднага, а запазеното остава и главната показва „Продължи“.
      if (S.at === 'game' && view && host && !view.multi) { host.close(); host = view = prev = null; S = { at: 'home' }; }
      if (S.at === 'game' && view) { if (!dlg.open || !dlgFor.startsWith('res')) DO.ask(); return false; }
      if (S.at === 'wait') leave();
      active = false; app.removeEventListener('touchmove', calm); gone(); clearTimeout(quickT); shut(); Fx.clear(); S = { at: 'home' }; return true;
    }
  });
})();
