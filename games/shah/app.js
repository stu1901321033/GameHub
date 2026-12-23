/* Шах: екрани и водене на играта. */
(function () {
  const E = Shah, Fx = ShahFx, Sf = ShahSf;
  let active = false;
  const app = document.getElementById('app'), dlg = document.getElementById('dlg');
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('shah.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { v === null ? localStorage.removeItem('shah.' + k) : localStorage.setItem('shah.' + k, JSON.stringify(v)); } catch {} }
  };
  // Самоличност за този раздел: след презареждане играчът си връща мястото.
  const uid = (() => { const n = Math.random().toString(36).slice(2, 12); try { return sessionStorage.shah ||= n; } catch { return n; } })();
  const clean = n => String(n ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 14);
  const BOTS = { 400: 'Гошко', 600: 'Пенка', 800: 'Митко', 1000: 'Стоянка', 1200: 'Васко', 1400: 'Деспина', 1600: 'Дядо Иван', 1800: 'Бай Ганчо', sf: 'Stockfish' }, LEVELS = Object.keys(BOTS).map(x => [x, x === 'sf' ? 'Stockfish' : x]);
  const botName = x => x === 'sf' ? BOTS.sf : `${BOTS[x]} ${x}`;
  // Време: минути + добавени секунди след всеки ход. Видът се определя както в Lichess: колко трае игра от 40 хода.
  const TIMES = [['Булет', ['1+0', '1+1', '2+1']], ['Блиц', ['3+0', '3+2', '5+0', '5+3']], ['Ускорен', ['10+0', '10+5', '15+10']], ['Класически', ['30+0', '30+20', '60+30']]];
  const MINS = [.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 40, 45, 60, 75, 90, 120, 150, 180], INCS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30, 45, 60];
  /** '10+5' -> [10, 5]; непознато -> [0, 0], тоест без часовник. */
  const tcOf = x => { const [m, i] = String(x).split('+').map(Number); return MINS.includes(m) && INCS.includes(i) ? [m, i] : [0, 0]; };
  const tcNum = x => String(x).replace('.', ','), tcTxt = (m, i) => m ? `${tcNum(+m)}+${+i || 0}` : 'Без часовник';
  const tcKind = (m, i) => { const s = m * 60 + i * 40; return TIMES[s < 180 ? 0 : s < 480 ? 1 : s < 1500 ? 2 : 3][0]; };
  const tcLong = (m, i) => m ? `По ${m === .5 ? 'половин минута' : +m === 1 ? '1 минута' : tcNum(+m) + ' минути'} на играч${i ? ` и ${+i === 1 ? '1 секунда' : +i + ' секунди'} след всеки ход` : ''}` : 'Без часовник';
  const SIDES = [['0', 'Бели'], ['r', 'Случайно'], ['1', 'Черни']];
  const PIECE = [['', ''], ['бяла пешка', 'черна пешка'], ['бял кон', 'черен кон'], ['бял офицер', 'черен офицер'], ['бял топ', 'черен топ'], ['бяла дама', 'черна дама'], ['бял цар', 'черен цар']];
  const WHY = { mate: 'Шах и мат', pat: 'Пат: няма позволен ход, а царят не е под шах', dead: 'Фигурите не стигат за мат', rep: 'Позицията се повтори три пъти', fifty: '50 хода без вземане и без ход с пешка', agree: 'Реми по съгласие', resign: 'Предаване', flag: 'Времето свърши', flagdraw: 'Времето свърши, но другият е останал само с цар' };

  const pick = (k, list, d) => { const v = store.get(k, d); return list.some(x => x[0] === v) ? v : d; };
  const me = { get name() { return clean(Hub.nick()) || 'Играч'; }, set name(n) { Hub.nick(n); }, level: pick('level', LEVELS, { easy: '600', mid: '1600', hard: '1800', top: '1800' }[store.get('level', '')] || '800'), side: pick('side', SIDES, '0'), time: tcOf(store.get('tc', store.get('time', '0') + '+0')).join('+'), sound: store.get('sound', true) !== false, fx: store.get('fx', true) !== false, ev: store.get('ev', false) === true };
  Fx.set(me.sound, me.fx);
  let S = { at: 'home' };            // състояние на екрана
  let host = null, link = null;      // host: аз водя играта; link: връзка към домакин
  let view = null;                   // последното показано състояние
  let tables = [], joinCode = '', invited = false;
  let sel = -1, flipped = false;     // избрано поле; обърната дъска
  let look = null, foc = 52;         // разглеждан полуход (null = сега); поле за клавиатурата
  let ahead = null;                  // моят ход, показан преди домакинът да го потвърди

  // ================= фигури =================
  const SHAPE = [null,
    '<path d="M42 45c0 12-5 21-13 31h42c-8-10-13-19-13-31z"/><circle cx="50" cy="32" r="14"/><path d="M34 45h32v7H34z"/>',
    '<path d="M27 77h51c5-24 6-43-9-56-4-4-8-6-11-6l-3-9-8 9c-14 7-22 21-27 32-2 6 4 10 8 8l12-6c4 0 6-1 8-3 1 11-10 18-13 27z"/><circle class="d" cx="41" cy="32" r="3.200"/><path class="n" d="M63 26c10 11 12 27 9 45"/>',
    '<path d="M50 17c15 10 21 22 18 33-1 6-5 9-9 11l7 16H34l7-16c-4-2-8-5-9-11-3-11 3-23 18-33z"/><circle cx="50" cy="12" r="6"/><path class="n" d="M50 30v20M41 39h18"/>',
    '<path d="M27 14h12v8h6v-8h10v8h6v-8h12v21l-8 7v24l6 11H29l6-11V42l-8-7z"/><path class="n" d="M36 42h28"/>',
    '<path d="M20 26l14 23 3-31 13 27 13-27 3 31 14-23-8 42-4 9H32l-4-9z"/><circle cx="19" cy="23" r="5.500"/><circle cx="37" cy="14" r="5.500"/><circle cx="63" cy="14" r="5.500"/><circle cx="81" cy="23" r="5.500"/><path class="n" d="M31 65h38"/>',
    '<path d="M46 5h8v7h7v8h-7v11h-8V20h-7v-8h7z"/><path d="M50 36c5-13 29-12 29 7 0 12-11 20-13 34H34C32 63 21 55 21 43c0-19 24-20 29-7z"/><path class="n" d="M50 40v24M35 66h30"/>'
  ];
  const BASE = '<path d="M21 93h58v-9c0-5-4-8-9-8H30c-5 0-9 3-9 8z"/><path class="n" d="M28 87l5-5 5.500 5 5.500-5 6 5 6-5 5.500 5 5.500-5 5 5"/>';
  const svg = v => `<svg class="pc-${v > 0 ? 'w' : 'b'}" viewBox="6 0 88 98" aria-hidden="true">${SHAPE[Math.abs(v)]}${BASE}</svg>`;

  // ================= бот =================
  let wk, wkN = 0; const wait4 = new Map();
  async function think(str, level) {
    if (level === 'sf') { const m = ShahBot.opening(str) || await Sf.move(str); if (m) return m; }
    const here = () => new Promise(ok => setTimeout(() => ok(ShahBot.choose(str, level, level === 'sf' ? 200 : 600)), 30));
    if (wk === undefined) {
      try {
        wk = new Worker('games/shah/bot.js');
        wk.onmessage = ({ data }) => { const f = wait4.get(data.id); wait4.delete(data.id); if (f) f.ok(data.m); };
        // Без фонова нишка ботът мисли в страницата, малко по-кратко.
        wk.onerror = noWk;
      } catch { wk = null; }
    }
    if (!wk) return here();
    return new Promise(ok => { const id = ++wkN, t = setTimeout(noWk, 9000); wait4.set(id, { ok(m) { clearTimeout(t); ok(m); }, here }); wk.postMessage({ id, str, level }); });
  }
  function noWk() { if (wk) wk.terminate(); wk = null; const a = [...wait4.values()]; wait4.clear(); for (const f of a) f.here().then(f.ok); }

  // ================= оценка =================
  // Отделна фонова нишка, за да не бави бота. Смята се само последно поисканата позиция.
  let ew, evBusy = false, evNext = null, evNow = { cp: 0 }; const evals = new Map();
  /** Докато тече игра с приятел, оценката е скрита: би била подсказка. */
  const evFair = v => v.kind !== 'net' || v.G.ph === 'over';
  function evRun() {
    if (evBusy || !evNext) return;
    const { key, str, k } = evNext; evNext = null; evBusy = true;
    const got = (r, end) => { if (end) { evals.set(key, r); if (evals.size > 600) evals.delete(evals.keys().next().value); evBusy = false; } if (!evNext) evPaint(key, r); if (end) evRun(); };
    const here = () => setTimeout(() => got(ShahBot.rate(str, k, 120), true), 30);
    if (ew === undefined) try { ew = new Worker('games/shah/bot.js'); } catch { ew = null; }
    if (!ew) return here();
    ew.onmessage = ({ data }) => got(data.r, !!data.end);
    ew.onerror = () => { ew = null; here(); };
    ew.postMessage({ id: 0, str, k, ms: 600 });
  }
  const evKey = () => { const a = E.split(view.G.m), k = look ?? a.length; return [a.slice(0, k).join(''), k]; };
  /** Показва последната известна оценка и иска нова, ако позицията е друга. */
  function evaluate() {
    const e = app.querySelector('.ev'); if (!e) { evNext = null; return; }
    evSet(e, evNow); const [key, k] = evKey(), r = evals.get(key);
    if (r) { evNext = null; e.getBoundingClientRect(); evPaint(key, r); } else { evNext = { key, str: view.G.m, k }; evRun(); }
  }
  function evPaint(key, r) { const e = active && view && view.G && app.querySelector('.ev'); if (e && evKey()[0] === key) evSet(e, evNow = r); }
  function evSet(e, r) {
    const m = r.mate !== undefined, up = m ? r.w > 0 : r.cp >= 0, x = Math.abs(r.cp) / 100, num = x.toFixed(1).replace('.', ',');
    // Колко вероятно е да спечелят белите; до мат лентата не се запълва докрай.
    e.style.setProperty('--w', (m ? up ? 100 : 0 : Math.max(4, Math.min(96, 100 / (1 + Math.exp(-.0037 * r.cp))))) + '%');
    e.classList.toggle('up', up); e.querySelector('b').textContent = m ? r.mate ? 'М' + r.mate : '#' : x >= 9.95 ? Math.round(x) : num;
    e.setAttribute('aria-label', 'Оценка: ' + (m ? `${up ? 'белите' : 'черните'} ${r.mate ? `дават мат в ${r.mate} ${r.mate === 1 ? 'ход' : 'хода'}` : 'дадоха мат'}` : num === '0,0' ? 'равна позиция' : `${up ? 'белите' : 'черните'} са по-добре с ${num}`));
  }

  // ================= домакин =================
  // Място 0 е с белите, 1 с черните. Видове: me, net, bot, free. kind: solo, local (двама на едно устройство), net.
  class Host {
    constructor(kind, seats, G, code) { this.kind = kind; this.seats = seats; this.G = G; this.code = code; this.seen = {}; this.net = null; this.dead = false; [this.tc, this.inc] = G ? [G.tc || 0, G.inc || 0] : tcOf(me.time); this.want = false; this.t0 = Date.now(); }
    /** Часовникът спира, докато приятелят е без връзка и не играе бот вместо него. */
    runs() { return !!this.G && E.ticking(this.G) && !this.seats.some(x => x.k === 'net' && !x.on && !x.sub); }
    /** Записва изминалото време на играча на ход. */
    settle() { const t = Date.now(), d = t - this.t0; this.t0 = t; if (this.runs()) E.spend(this.G, d); }
    state() {
      this.settle();
      return { talk: Talk.list(this), code: this.code, kind: this.kind, tc: this.tc, inc: this.inc, want: this.want || undefined, run: this.runs() || undefined, G: this.G, seats: this.seats.map(x => ({ n: x.n, k: x.k, f: x.k === 'me' ? Hub.face() : x.k === 'bot' ? undefined : x.f, on: x.k !== 'net' || !!x.on, sub: x.sub || undefined, u: x.k === 'net' ? x.u : undefined, h: x.k === 'me' || undefined })) };
    }
    save() { if (this.G) store.set('save', this.G.ph === 'play' && (this.kind === 'net' || this.G.m) ? { kind: this.kind, code: this.code, G: this.G, seats: this.seats.map(x => ({ ...x, on: false, pid: null })) } : null); }
    changed() {
      if (this.dead) return;
      this.settle(); this.save();
      show(JSON.parse(JSON.stringify(this.state())));
      if (this.net) this.net.publish(() => JSON.parse(JSON.stringify(this.state())));
      this.plan();
    }
    plan() {
      clearTimeout(this.flag);
      const G = this.G; if (!G || G.ph !== 'play') return;
      if (this.runs()) this.flag = setTimeout(() => { if (!this.dead && this.G === G) this.changed(); }, G.tm[E.turn(G)] + 30);
      const i = E.turn(G), s = this.seats[i]; if (s.k !== 'bot' && !(s.k === 'net' && !s.on && s.sub)) return;
      if (this.busy === G.v) return;
      const v = this.busy = G.v, t0 = Date.now();
      think(G.m, s.level || '1200').then(m => setTimeout(() => {
        // Докато ботът мисли, ходът може да е върнат или приятелят да се е върнал.
        if (this.busy === v) this.busy = 0;
        if (this.dead || this.G !== G) return;
        this.settle(); if (G.ph !== 'play') return this.changed();
        if (G.v !== v) return this.plan();
        if ((s.k === 'bot' || (!s.on && s.sub)) && E.play(G, i, m)) this.changed();
      }, Math.max(0, 650 - (Date.now() - t0))));
    }
    act(s, a) {
      if (Talk.act(this, s, a, Talk.PHR, () => this.changed())) return;
      const G = this.G; if (!G || !a) return;
      if (a.k === 'want') { if (G.ph === 'over' && a.v === G.v && !this.want) { this.want = true; this.changed(); } return; }
      this.settle(); if (G.ph === 'over') return this.changed();
      if (a.v !== G.v) return;
      const net = this.kind === 'net';
      const ok = a.k === 'play' ? E.play(G, s, a.x) : a.k === 'resign' ? E.resign(G, s) : a.k === 'draw' ? net && E.draw(G, s) : a.k === 'refuse' ? net && E.refuse(G, s) : a.k === 'back' ? !net && E.back(G, backN(G, this.kind, s)) : false;
      if (ok) this.changed();
    }
    onMsg(pid, m) {
      if (!m || typeof m !== 'object') return;
      const u = String(m.u || '').slice(0, 20), n = clean(m.n) || 'Играч', f = m.f === 'f' ? 'f' : 'm';
      if (!u) return;
      let i = this.seats.findIndex(x => x.k === 'net' && x.u === u), dirty = false;
      if (i < 0) {
        // Нов играч сяда на свободното място, а по време на игра се връща на мястото на излязъл със същото име.
        i = this.seats.findIndex(x => x.k === 'net' && !x.on && (x.raw ?? x.n) === n);
        if (i < 0) i = this.seats.findIndex(x => x.k === 'free');
        if (i < 0) return;
        this.seats[i] = { k: 'net', u, n, pid, on: true }; dirty = true;
      }
      const s = this.seats[i];
      if (!s.on || s.pid !== pid || s.raw !== n || s.f !== f) { this.settle(); Object.assign(s, { on: true, sub: false, pid, f, raw: n, n: Hub.unique(n, this.seats.filter(x => x !== s)) }); dirty = true; }
      if (dirty) this.changed();
      const a = m.a;
      if (a && typeof a === 'object' && a.id !== this.seen[u]) { this.seen[u] = a.id; if (a.k === 'seat') this.swap(); else this.act(this.seats.indexOf(s), a); }
    }
    onLeave(pid) {
      const i = this.seats.findIndex(x => x.k === 'net' && x.pid === pid); if (i < 0) return;
      this.settle();
      if (this.G) this.seats[i].on = false; else this.seats[i] = { k: 'free' };
      this.changed();
    }
    swap() { if (!this.G) { this.seats.reverse(); this.changed(); } }
    /** Бот поема мястото на изпаднал играч, докато той се върне. */
    sub() { const s = this.seats.find(x => x.k === 'net' && !x.on); if (s) { this.settle(); s.sub = true; this.changed(); } }
    /** same: започва отначало със същите цветове; иначе следващата игра е с разменени. */
    start(same) {
      if (this.seats.some(x => x.k === 'free')) return;
      // Номерът v продължава, за да не мине закъснял ход от предишната игра.
      if (this.G && !same && this.kind !== 'local') this.seats.reverse();
      this.busy = 0; this.want = false; this.t0 = Date.now(); this.G = E.create(this.G ? this.G.v : 0, this.tc, this.inc); this.changed();
    }
    close() { if (!this.dead) { this.settle(); this.save(); } this.dead = true; clearTimeout(this.flag); if (this.net) this.net.close(); }
  }
  /** Колко полухода се връщат, за да е пак на ход същият играч. */
  function backN(G, kind, s) { const n = E.plies(G), k = kind === 'local' || (n & 1) !== s ? 1 : 2; return n >= k ? k : 0; }

  // ================= действия =================
  let actN = 0;
  function send(a) {
    if (view && view.G) a = { v: view.G.v, ...a };
    // Гостът вижда хода си веднага; домакинът го потвърждава със следващото състояние.
    if (link && a.k === 'play') {
      const G = structuredClone(view.G), s = mySeat(view); G.tm = [left(0), left(1)];
      if (E.play(G, s, a.x)) { ahead = { v: G.v, t: Date.now() }; const w = view; queueMicrotask(() => { if (view === w) show({ ...w, G }); }); }
    }
    if (host) return a.k === 'seat' ? host.swap() : host.act(mySeat(view), a);
    if (link) link.publish({ u: uid, f: Hub.face(), n: me.name, a: { ...a, id: uid + Date.now().toString(36) + ++actN } });
  }
  const myName = () => { me.name = clean(document.getElementById('name')?.value ?? me.name) || 'Играч'; return me.name; };
  const enter = () => { S = { at: 'game' }; view = null; sel = -1; flipped = false; hid = 0; look = null; ahead = null; shown = { m: '' }; evNow = { cp: 0 }; };
  function solo() {
    const my = { k: 'me', n: myName() }, bot = { k: 'bot', n: botName(me.level), level: me.level }, black = me.side === 'r' ? Math.random() < .5 : me.side === '1';
    if (me.level === 'sf') Sf.warm();
    enter(); host = new Host('solo', black ? [bot, my] : [my, bot], null, ''); host.start();
  }
  function local() { myName(); enter(); host = new Host('local', [{ k: 'me', n: 'Бели' }, { k: 'me', n: 'Черни' }], null, ''); host.start(); }
  const newCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
  async function openTable(saved) {
    const code = saved ? saved.code : newCode(); if (!saved) myName();
    const my = { k: 'me', n: me.name }, free = { k: 'free' }, black = me.side === 'r' ? Math.random() < .5 : me.side === '1';
    const h = new Host('net', saved ? saved.seats : black ? [free, my] : [my, free], saved ? saved.G : null, code);
    S = { at: 'wait', t: 'Отваряне на масата…' }; const at = S; draw();
    try {
      const net = await Net.host('shah-' + code, { onMsg: (p, m) => h.onMsg(p, m), onLeave: p => h.onLeave(p) });
      if (S !== at) { h.dead = true; return net.close(); }
      h.net = net; host = h; enter(); h.changed(); wake();
    } catch (e) { h.dead = true; fail(e, at); }
  }
  let lost = false, early = null;
  async function join(code) {
    code = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) { S = { at: 'home', err: 'Кодът е от 5 букви и цифри.' }; return draw(); }
    myName(); joinCode = code; early = null; S = { at: 'wait', t: `Свързване с маса ${code}…` }; const at = S; let mine = null; draw();
    try {
      const l = await Net.join('shah-' + code, {
        onState: s => {
          if (!s || !Array.isArray(s.seats) || s.seats.length !== 2 || (s.G && (typeof s.G.m !== 'string' || !Array.isArray(s.G.tm) || (s.G.ph === 'over' && !s.G.res)))) return;
          // Закъсняло състояние отпреди моя ход: изчаква се потвърждението.
          if (ahead) { if (s.G && s.G.v < ahead.v && Date.now() - ahead.t < 9000) { lost = false; return; } ahead = null; } if (mine && link === mine) { lost = false; show(s); } else if (S === at) early = s; },
        onLost: () => { if (mine && link === mine) { lost = true; draw(); } },
        onClosed: () => { if (S === at || (mine && link === mine)) { leave(); S = { at: 'home', err: 'Домакинът затвори масата.' }; draw(); } }
      });
      if (S !== at) return l.close();
      link = mine = l; lost = false; enter(); Hub.setHash('shah-' + code); link.publish({ u: uid, f: Hub.face(), n: me.name });
      if (early) { show(early); early = null; } else draw();
      wake();
    } catch (e) { fail(e, at); }
  }
  function fail(e, at) {
    if (S !== at) return;
    const t = e && (e.type || e.message);
    S = { at: 'home', err: t === 'peer-unavailable' ? 'Няма маса с този код. Провери го, а домакинът да държи играта отворена.'
      : t === 'noroom' ? 'Играта с приятел иска да влезеш в Claude и да си поканен в страницата.'
      : 'Връзката не се получи. Провери интернета и опитай пак.' };
    draw();
  }
  /** Излиза от играта. Недовършената остава запазена при този, който я води. */
  function quit() { Fx.clear(); Sf.stop(); if (host) host.close(); if (link) link.close(); host = link = view = early = null; lost = invited = false; sel = -1; dlgFor = ''; dlg.close(); S = { at: 'home' }; }
  function leave() { quit(); Hub.setHash('shah'); draw(); }
  const wake = async () => { try { await navigator.wakeLock.request('screen'); } catch {} };
  document.addEventListener('visibilitychange', () => { if (active && !document.hidden && (link || host?.kind === 'net')) wake(); });

  // ================= рисуване =================
  const seg = (k, opts, v) => `<span class="seg">${opts.map(([x, t]) => `<button type="button" data-do="${k}" data-x="${x}" aria-pressed="${x === v}">${t}</button>`).join('')}</span>`;
  /** Запазената игра, ако е цяла. */
  function saved() {
    const s = store.get('save', null);
    return s && ['solo', 'local', 'net'].includes(s.kind) && Array.isArray(s.seats) && s.seats.length === 2 && s.G && typeof s.G.m === 'string' && Array.isArray(s.G.tm) && E.replay(s.G.m) ? s : null;
  }
  const timeBtn = (m, i) => `<button class="btn tcb" data-do="times"><span>Време</span><b>${tcTxt(m, i)}</b><span>${m ? tcKind(m, i) : ''}</span></button>`;
  const vs = sv => sv.kind === 'local' ? 'двама тук' : 'срещу ' + esc(clean(sv.seats.find(x => x.k !== 'me')?.n || 'приятел'));
  /** Отворен е линк за покана: само прякорът и един бутон. */
  const invite = () => `${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}<p class="inv">Канят те на маса</p><p class="code">${esc(joinCode)}</p>
      ${Hub.nameBox()}${Hub.faces()}
      <button class="btn main" data-do="accept">Седни на масата</button><button class="btn ghost" data-do="decline">Към началото</button>`;
  function home() {
    const sv = saved();
    return `<section class="home"><div class="poster"><div class="top"><a class="link" href="#" style="margin-right:auto">Всички игри</a><button class="link" data-do="rules">Правила</button><claude-share></claude-share></div>
      <div><h1>Шах</h1><div class="trio" aria-hidden="true">${[4, -2, 6, -5, 3].map(svg).join('')}</div></div></div>
      <div class="panel">${invited ? invite() : `${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
      ${Hub.nameBox()}${Hub.faces()}
      ${sv ? `<button class="btn main" data-do="resume">Продължи играта (${vs(sv)})</button>` : ''}
      <fieldset class="wide elo"><legend>Бот: ${BOTS[me.level]}, ${me.level === 'sf' ? 'най-силният' : `сила ${me.level} Elo`}</legend>${seg('level', LEVELS, me.level)}</fieldset>
      <fieldset><legend>Играя с</legend>${seg('side', SIDES, me.side)}</fieldset>
      ${timeBtn(...tcOf(me.time))}
      <button class="btn ${sv ? '' : 'main'}" data-do="solo">Играй с бот</button>
      <button class="btn" data-do="open">Направи маса за приятел</button>
      <div class="row"><input type="text" id="code" aria-label="Код на маса" placeholder="Код на маса" maxlength="5" autocapitalize="characters" autocomplete="off" value="${esc(joinCode)}"><button class="btn" data-do="join">Влез</button></div>
      ${tables.map(t => `<button class="btn" data-do="table" data-x="${esc(t.code)}">Седни при ${esc(clean(t.name))}</button>`).join('')}
      <button class="btn ghost" data-do="local">Двама на това устройство</button>`}</div></section>`;
  }
  const waiting = t => `<section class="home"><div class="poster"><div><h1>Шах</h1><p class="wait" role="status">${esc(t)}</p></div></div><div class="panel"><button class="btn" data-do="leave">Отказ</button></div></section>`;
  /** Моето място. Когато двама играят на едно устройство, това е който е на ход. */
  const mySeat = v => v.kind === 'local' ? (v.G ? E.turn(v.G) : 0) : v.seats.findIndex(s => host ? s.k === 'me' : s.u === uid);

  function lobby(v) {
    const my = mySeat(v), full = v.seats.every(s => s.k !== 'free');
    const seat = i => { const s = v.seats[i], t = i ? 'Черни' : 'Бели'; return `<div class="seat ${i === my ? 'me' : ''} ${s.k === 'free' ? 'free' : ''}">${svg(i ? -6 : 6)}<small>${t}</small><b>${s.k === 'free' ? 'Свободно' : esc(clean(s.n))}</b><small>${s.k === 'free' ? 'Чакаме приятел' : i === my ? 'Ти' : s.h ? 'Домакин' : 'На масата'}</small></div>`; };
    return `<section class="lobby"><div class="edge"></div><div><p>Код на масата</p><p class="code">${esc(v.code)}</p>
      ${Net.inClaude ? '<p class="hint">Приятелят ти отваря същата страница и пише кода. Трябва да има профил в Claude и да е поканен от бутона за споделяне.</p><claude-share></claude-share>' : `${navigator.share ? '<button class="btn main" data-do="share">Покани приятел</button>' : ''}<button class="btn" data-do="copy">Копирай линк</button>`}</div>
      <div><div class="seats">${seat(0)}${seat(1)}</div><button class="btn ghost" data-do="seat">Разменете цветовете</button>
      ${host ? timeBtn(v.tc, v.inc) : ''}<p role="status">${tcLong(+v.tc || 0, +v.inc || 0)}</p>
      <p class="hint">${host ? 'Дръж играта отворена, докато играете: тя се води от твоето устройство.' : ''}</p></div>
      <div class="two"><button class="btn ghost" data-do="leave">Излез</button>${host ? `<button class="btn main" data-do="start" ${full ? '' : 'disabled'}>Започни</button>` : '<p class="hint" role="status">Домакинът ще започне играта.</p>'}</div></section>`;
  }

  const WORTH = [0, 1, 3, 3, 5, 9];
  /** Какво е взето от всяка страна и кой колко е напред. */
  function captured(list, p) {
    const took = [[], []]; let d = 0;
    for (const { x } of list) if (x) took[x > 0 ? 1 : 0].push(x);
    for (const x of p.b) if (x && Math.abs(x) < 6) d += Math.sign(x) * WORTH[Math.abs(x)];
    took.forEach(t => t.sort((a, b) => Math.abs(a) - Math.abs(b)));
    return { took, lead: [Math.max(0, d), Math.max(0, -d)] };
  }
  const canMove = v => look === null && v.G.ph === 'play' && !lost && (v.kind === 'local' || E.turn(v.G) === mySeat(v));
  function game(v) {
    const G = v.G, R = E.replay(G.m); if (!R) return waiting('Чакам масата…');
    if (look !== null && look >= R.list.length) look = null;
    const at = look === null ? R.list.length : look, seen = R.list.slice(0, at), p = look === null ? R.p : E.after(R.list, at), my = mySeat(v), t = E.turn(G), mine = canMove(v), low = (v.kind === 'local' ? 0 : my) ^ (flipped ? 1 : 0), name = i => clean(v.seats[i].n);
    const all = mine ? E.legal(p) : [], ch = E.inCheck(p) ? p.k[p.t > 0 ? 0 : 1] : -1, last = seen[seen.length - 1], cap = captured(seen, p);
    if (sel >= 0 && !all.some(m => (m & 63) === sel)) sel = -1;
    const to = new Set(all.filter(m => (m & 63) === sel).map(m => m >> 6 & 63));
    const fell = G.ph === 'over' && G.res.w >= 0 && look === null ? p.k[1 - G.res.w] : -1;
    const cells = Array.from({ length: 64 }, (_, n) => {
      const s = low ? 63 - n : n, x = p.b[s], own = all.some(m => (m & 63) === s), c = ((s ^ s >> 3) & 1) ? 'dk' : 'lt';
      const lab = `${E.sqName(s)}${x ? ', ' + PIECE[Math.abs(x)][x > 0 ? 0 : 1] : ''}${to.has(s) ? ', възможен ход' : ''}${s === ch ? ', под шах' : ''}`;
      return `<button class="sq ${c} ${last && ((last.m & 63) === s || (last.m >> 6 & 63) === s) ? 'last' : ''} ${s === sel ? 'sel' : ''} ${to.has(s) ? x || (s === p.e && Math.abs(p.b[sel]) === 1) ? 'hit' : 'to' : ''} ${s === ch ? 'chk' : ''} ${own ? 'own' : ''}" data-do="sq" data-x="${s}" tabindex="${s === foc ? 0 : -1}" aria-label="${lab}" ${s === sel ? 'aria-pressed="true"' : ''}>${n % 8 === 0 ? `<i class="rk">${8 - (s >> 3)}</i>` : ''}${n > 55 ? `<i class="fl">${'abcdefgh'[s & 7]}</i>` : ''}${x ? s === fell ? svg(x).replace('class="', 'class="fell ') : svg(x) : ''}</button>`;
    }).join('');
    const strip = (i, cls) => { const s = v.seats[i], on = G.ph === 'play' && t === i; return `<div class="who ${cls} ${on ? 'on' : ''}">${cls === 'up' ? Hub.back : ''}<span class="dot ${i ? 'b' : 'w'}" role="img" aria-label="${i ? 'Черни' : 'Бели'}"></span><b>${v.kind !== 'local' && s.f ? Hub.faceSvg(s.f) : ''}${esc(name(i))}</b>${s.k === 'net' && !s.on ? `<small>${s.sub ? 'играе бот' : 'няма връзка'}</small>` : ''}<span class="cap-l" role="img" aria-label="Взети фигури: ${cap.took[i].length}">${[...new Set(cap.took[i])].map(x => { const n = cap.took[i].filter(y => y === x).length; return `${svg(x)}${n > 1 ? `<small>${n}</small>` : ''}`; }).join('')}${cap.lead[i] ? `<em>+${cap.lead[i]}</em>` : ''}</span>${G.tc ? `<time class="clk" data-s="${i}"></time>` : ''}</div>`; };
    const gone = v.seats.find(s => s.k === 'net' && !s.on), net = v.kind === 'net', offered = net && G.offer === 1 - my;
    let msg, you = false;
    if (lost) msg = 'Връзката с домакина прекъсна. Свързвам пак…';
    else if (look !== null) msg = look ? `След ${(look + 1) >> 1}. ${look & 1 ? '' : '… '}${last.san}` : 'Началото на играта';
    else if (G.ph === 'over' && v.want && host) msg = `${name(1 - my)} иска още една`;
    else if (G.ph === 'over') msg = G.res.w < 0 ? 'Реми' : v.kind === 'local' ? `Печелят ${G.res.w ? 'черните' : 'белите'}` : G.res.w === my ? 'Победа!' : 'Загуба';
    else if (offered) msg = `${name(1 - my)} предлага реми`;
    else if (v.kind === 'local') { msg = `На ход са ${t ? 'черните' : 'белите'}`; you = ch >= 0; }
    else if (mine) { msg = ch >= 0 ? 'Шах! Твой ред е' : 'Твой ред е'; you = true; }
    else if (host && gone && !gone.sub) msg = `${clean(gone.n)} изгуби връзка`;
    else msg = v.seats[t].k === 'bot' ? `${name(t)} мисли…` : `На ход е ${name(t)}`;
    if (v.kind === 'local' && ch >= 0 && G.ph === 'play') msg = 'Шах! ' + msg;
    const b = (d, txt, cls = '', dis = false) => `<button class="btn ${cls}" data-do="${d}" ${dis ? 'disabled' : ''}>${txt}</button>`;
    let acts;
    if (look !== null) acts = b('now', G.ph === 'over' ? 'Към края' : 'Към играта', 'main');
    else if (G.ph === 'over') acts = (host ? b('again', 'Още една', 'main') : b('want', v.want ? 'Чакаме домакина…' : 'Искам още една', 'main', v.want || lost)) + b('leave', 'Излез');
    else if (offered && !lost) acts = b('draw', 'Приеми', 'main') + b('refuse', 'Откажи');
    else if (host && gone && !gone.sub) acts = b('sub', 'Бот вместо него', 'main');
    else acts = (net ? b('draw', G.offer === my ? 'Предложено реми' : 'Предложи реми', '', lost || !E.canOffer(G, my)) : b('back', 'Върни ход', '', !backN(G, v.kind, my)));
    const moves = R.list.length ? R.list.map((x, i) => `${i & 1 ? '' : `<li><span>${(i >> 1) + 1}.</span>`}<button data-do="look" data-x="${i + 1}" class="${i === at - 1 ? 'now' : ''}" ${i === at - 1 ? 'aria-current="true"' : ''}>${x.san}</button>${i & 1 ? '</li>' : ''}`).join('') : '<li class="none">Още няма ходове</li>';
    const fair = evFair(v), ev = fair && me.ev;
    return `<section class="game ${ev ? 'has-ev' : ''}">${ev ? `<div class="ev ${low ? 'flip' : ''}" role="img"><i></i><b></b></div>` : ''}${strip(1 - low, 'up')}<div class="board" role="group" aria-label="Шахматна дъска">${cells}</div>${strip(low, 'dn')}
      <div class="side">${v.kind === 'local' ? '' : Talk.btns(v.seats)}<p class="msg ${you ? 'you' : ''}" role="status">${esc(msg)}</p><div class="log"><button class="st" data-do="step" data-x="-1" aria-label="Предишен ход" ${at ? '' : 'disabled'}><svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg></button><ol class="moves" aria-label="Ходове">${moves}</ol><button class="st" data-do="step" data-x="1" aria-label="Следващ ход" ${look === null ? 'disabled' : ''}><svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg></button></div><div class="acts"><div class="do">${acts}</div><div class="tgs">${tog('sound', 'Звук', me.sound)}${tog('fx', 'Ефекти', me.fx)}${fair ? tog('ev', 'Оценка на позицията', me.ev, 'evb') : ''}<button class="ic" data-do="menu" aria-label="Меню"><svg viewBox="0 0 26 26" aria-hidden="true"><path d="M4 7h18M4 13h18M4 19h18"/></svg></button></div></div></div></section>`;
  }

  /** Оставащо време на място i по часовника на това устройство. */
  const left = i => Math.max(0, view.G.tm[i] - (view.run && view.G.ph === 'play' && E.turn(view.G) === i ? Date.now() - view.at : 0));
  let beat = -1;
  function clocks() {
    if (!active || !view || !view.G || !view.G.tc) return;
    app.querySelectorAll('.clk').forEach(e => { const ms = left(+e.dataset.s), s = Math.ceil(ms / 1000), two = n => String(n).padStart(2, '0');
      // Под 10 секунди се виждат и десетите.
      const t = ms < 9950 ? `0:0${(Math.ceil(ms / 100) / 10).toFixed(1).replace('.', ',')}` : s >= 3600 ? `${s / 3600 | 0}:${two((s / 60 | 0) % 60)}:${two(s % 60)}` : `${s / 60 | 0}:${two(s % 60)}`; if (e.textContent !== t) e.textContent = t; e.classList.toggle('low', s <= 20); });
    // Последните секунди се чуват само за този, чието време тече.
    const i = E.turn(view.G), s = Math.ceil(left(i) / 1000); if (!view.run || view.G.ph !== 'play' || i !== mySeat(view)) return;
    if (s !== beat) { if (s === 20) Fx.play('warn'); else if (s <= 10 && s > 0) Fx.play('tick'); beat = s; }
  }
  setInterval(clocks, 100);
  function show(v) {
    const was = view, a = was && was.G, b = v.G;
    if (a && b && (a.m !== b.m || (a.ph === 'play' && b.ph === 'over'))) look = null;
    v.at = Date.now(); view = v;
    if (b && b.ph === 'over' && b.res && active && v.kind !== 'local' && mySeat(v) >= 0) { const my = mySeat(v), w = b.res.w; Stats.add('shah', [v.code, b.v, b.m, w, my], w < 0 ? 'd' : w === my ? 'w' : 'l', Talk.real(v.seats) ? 'people' : String((host && host.seats[1 - my].level) || me.level).replace('sf', 'Stockfish')); }
    draw();
    if (active) Talk.show(v.code || 'shah', v.talk, host ? 'me' : uid, { send, phr: Talk.PHR });
    if (!b || mySeat(v) < 0) return;
    // Звук за всичко, което не е ход; ходовете се озвучават в slide, когато фигурата кацне.
    if (!b.m && b.ph === 'play' && (a ? a.m || a.ph === 'over' : was || v.kind !== 'net')) Fx.play('start');
    else if (a && a.ph === 'play' && b.ph === 'over' && a.m === b.m) finale(b, 0);
    else if (a && a.m.length > b.m.length) Fx.play('back');
    else if (v.kind === 'net' && a && ((b.offer === 1 - mySeat(v) && a.offer !== b.offer) || (host && v.want && !was.want))) Fx.play('offer');
  }
  /** Държи показания ход във видимата част на списъка. */
  function follow() {
    const mv = app.querySelector('.moves'), cur = mv && mv.querySelector('.now'); if (!cur) return;
    const a = cur.getBoundingClientRect(), z = mv.getBoundingClientRect();
    mv.scrollTop += a.top + a.height / 2 - z.top - z.height / 2; mv.scrollLeft += a.left + a.width / 2 - z.left - z.width / 2;
  }
  addEventListener('resize', () => { if (active) follow(); });
  let last = '', dlgFor = '', shown = { m: '' }, hid = 0, endV = 0, endT = 0;
  function draw() {
    if (!active) return;
    let html;
    const s = view ? mySeat(view) : -1;
    if (S.at === 'home') html = home();
    else if (S.at === 'wait') html = waiting(S.t);
    else if (!view) html = waiting('Чакам масата…');
    else if (s < 0) html = waiting(view.seats.every(x => x.k !== 'free') ? 'Масата е пълна.' : 'Сядаш на масата…');
    else html = view.G ? game(view) : lobby(view);
    if (html !== last) {
      const f = document.activeElement, key = f && f.dataset && f.dataset.do ? `[data-do="${f.dataset.do}"]${f.dataset.x === undefined ? '' : `[data-x="${f.dataset.x}"]`}` : null;
      const keep = ['name', 'code'].map(i => [i, document.getElementById(i)]).filter(x => x[1]).map(([i, e]) => [i, e.value, e === f]);
      app.innerHTML = last = html; drag = null;
      keep.forEach(([i, val, foc]) => { const e = document.getElementById(i); if (e && !(i === 'code' && !val)) { e.value = val; if (foc) e.focus(); } });
      if (key) app.querySelector(key)?.focus({ preventScroll: true });
      follow();
    }
    if (view && view.G && s >= 0) { slide(view.G); clocks(); evaluate(); }
    // Името на раздела казва, че е мой ред, когато играя с приятел и гледам друго.
    document.title = S.at === 'game' && view && view.G && s >= 0 && view.kind === 'net' && canMove(view) ? 'Твой ред е · Шах' : 'Шах';
    results();
  }
  const cell = s => app.querySelector(`.sq[data-x="${s}"]`);
  let dropped = false;
  /** Плъзга току-що преместената фигура, а при кацането пуска звука и ефекта на хода. */
  function slide(G) {
    const was = shown.m, drop = dropped; shown = { m: G.m }; dropped = false;
    if (!G.m.startsWith(was) || E.split(G.m).length !== E.split(was).length + 1) return;
    const R = E.replay(G.m), { m, x } = R.list.at(-1), f = m & 63, to = m >> 6 & 63, castle = m >> 16, hit = m >> 15 & 1 ? to + (to > f ? -8 : 8) : to;
    const fly = Fx.live() && !drop, knight = Math.abs(R.p.b[to]) === 2 && !(m >> 12), time = fly ? knight ? 260 : 190 : 0;
    const go = (a, b, hop) => {
      const A = cell(a), B = cell(b), g = B && B.querySelector('svg:not(.gone)'); if (!g || !g.animate) return;
      const p = A.getBoundingClientRect(), q = B.getBoundingClientRect(), dx = p.left - q.left, dy = p.top - q.top; B.style.zIndex = 3;
      // Конят прескача, другите се плъзгат.
      g.animate([{ transform: `translate(${dx}px,${dy}px)` }, ...(hop ? [{ transform: `translate(${dx / 2}px,${dy / 2 - q.height * .35}px) scale(1.22)` }] : []), { transform: 'none' }], { duration: time, easing: hop ? 'ease-in-out' : 'ease-out' }).onfinish = () => { B.style.zIndex = ''; };
    };
    // Взетата фигура остава на мястото си, докато другата стигне до нея.
    if (x && fly) { const c = cell(hit); c.insertAdjacentHTML('afterbegin', svg(x).replace('class="', 'class="gone ')); const e = c.firstElementChild; setTimeout(() => e.remove(), time); }
    if (fly) { go(f, to, knight); if (castle) go(to > f ? f + 3 : f - 4, to > f ? f + 1 : f - 1); }
    const v = G.v; setTimeout(() => {
      if (!active || !view || !view.G || look !== null) return;
      const box = s => cell(s)?.getBoundingClientRect(), chk = E.inCheck(R.p) && view.G.m === G.m;
      Fx.play(castle ? 'castle' : x ? 'take' : 'move');
      if (x && box(hit)) { Fx.shatter(box(hit), x > 0, Math.min(1, WORTH[Math.abs(x)] / 9)); Fx.buzz(14); }
      if (m >> 12 & 7 && box(to)) { Fx.light(box(to)); Fx.play('promo', .06); }
      if (chk) { const k = R.p.k[R.p.t > 0 ? 0 : 1]; if (box(k)) Fx.ring(box(k)); Fx.buzz([20, 40, 20]); if (G.ph === 'play') Fx.play('check', .05); }
      if (G.ph === 'over' && view.G.v === v) finale(G, .35);
    }, Math.max(0, time - 15));
  }
  /** Краят на играта: царят пада, после жарава за победа или пепел за загуба. */
  function finale(G, after) {
    const w = G.res.w, bd = app.querySelector('.board'), k = app.querySelector('.sq svg.fell'), lost = w >= 0 && view.kind !== 'local' && w !== mySeat(view);
    Fx.play(w < 0 ? 'draw' : lost ? 'loss' : 'win', after);
    if (!bd || !Fx.live()) return;
    if (k) k.animate([{ transform: 'none' }, { transform: 'rotate(-7deg)', offset: .25 }, { transform: 'rotate(88deg)', offset: .7 }, { transform: 'rotate(74deg)', offset: .84 }, { transform: 'rotate(80deg)' }], { duration: 700, delay: after * 500, easing: 'ease-in', fill: 'backwards' });
    if (w >= 0) Fx[lost ? 'ash' : 'embers'](bd.getBoundingClientRect());
  }

  // ================= местене =================
  /** Двама на едно устройство: фигура на този, който не е на ход, и не може да се вземе с избраната. */
  const alien = s => view.kind === 'local' && canMove(view) && E.replay(view.G.m).p.b[s] * (E.turn(view.G) ? -1 : 1) < 0 && !cell(s).classList.contains('hit');
  function wrong(s) {
    Fx.play('wrong'); Fx.buzz([30, 50, 30]);
    if (Fx.live()) cell(s).querySelector('svg')?.animate([0, -9, 9, -6, 4, 0].map(x => ({ transform: `translateX(${x}%)` })), 300);
  }
  function tap(s) {
    if (!view || !view.G || !canMove(view)) return;
    const { p } = E.replay(view.G.m), all = E.legal(p), ms = all.filter(m => (m & 63) === sel && (m >> 6 & 63) === s);
    if (sel >= 0 && ms.length) return ms.length > 1 ? promote(ms, p.t) : move(ms[0]);
    if (alien(s)) { if (!warned) wrong(s); warned = false; return; }
    foc = s; sel = s !== sel && all.some(m => (m & 63) === s) ? s : -1; draw();
    if (sel >= 0) return Fx.play('pick');
    // Моя фигура, която не може да мърда: поклаща се. Ако е заради шах, светва царят.
    if (p.b[s] * p.t > 0 && !all.some(m => (m & 63) === s)) {
      Fx.play('no'); const k = p.k[p.t > 0 ? 0 : 1], g = cell(s)?.querySelector('svg');
      if (Fx.live() && g) g.animate([0, -7, 7, -4, 0].map(x => ({ transform: `translateX(${x}%)` })), 260);
      if (E.inCheck(p) && k !== s) Fx.ring(cell(k).getBoundingClientRect());
    }
  }
  function move(m) { sel = -1; draw(); send({ k: 'play', x: E.enc(m) }); }
  function promote(ms, t) {
    open(`<h2>Произведи пешката</h2><div class="promo">${ms.map(m => { const v = m >> 12 & 7; return `<button data-do="promo" data-x="${m}" aria-label="${PIECE[v][t > 0 ? 0 : 1]}">${svg(v * t)}</button>`; }).join('')}</div><button class="btn ghost" data-do="close">Отказ</button>`, 'promo' + view.G.v);
  }
  // Влачене с мишка или пръст. Кратко докосване остава обикновено натискане.
  let drag = null, mute = false, warned = false;
  document.addEventListener('pointerdown', e => {
    mute = warned = false; if (!active || e.button) return;
    // Предупреждава още при допира, за да се чуе и когато чуждата фигура се влачи.
    const any = e.target.closest('.sq'); if (any && view && view.G && alien(+any.dataset.x)) { warned = true; wrong(+any.dataset.x); return; }
    const q = e.target.closest('.sq.own'); if (!q) return;
    drag = { s: +q.dataset.x, x: e.clientX, y: e.clientY, id: e.pointerId, on: false };
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
      const d = drag; sel = d.s; draw(); drag = d; d.on = true; d.g = cell(d.s)?.querySelector('svg'); if (!d.g) { drag = null; return; }
      cell(d.s).classList.add('drag');
    }
    drag.g.style.transform = `translate(${e.clientX - drag.x}px,${e.clientY - drag.y}px) scale(1.25)`;
  });
  const drop = e => {
    const d = drag; if (!d || e.pointerId !== d.id) return; drag = null; if (!d.on) return;
    d.g.style.transform = ''; cell(d.s)?.classList.remove('drag');
    mute = true; setTimeout(() => { mute = false; });
    if (e.type === 'pointercancel') return;
    const q = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
    if (q && (q.classList.contains('to') || q.classList.contains('hit'))) { dropped = true; tap(+q.dataset.x); if (dlg.open) dropped = false; }
  };
  document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);

  // ================= прозорци =================
  function open(html, tag = 'x') { dlg.innerHTML = html; dlgFor = tag; if (!dlg.open) dlg.showModal(); }
  const shut = () => { dlgFor = ''; dlg.close(); };
  function results() {
    const G = S.at === 'game' && view && view.G, my = G ? mySeat(view) : -1;
    if (dlgFor.startsWith('promo') && (!G || dlgFor !== 'promo' + G.v)) shut();
    if (!G || G.ph !== 'over' || my < 0) { if (dlgFor.startsWith('res')) shut(); return; }
    if (dlgFor === 'times') return;
    const tag = 'res' + G.v + (view.want ? 'w' : ''); if (dlgFor === tag || hid === G.v) return;
    // Първо се вижда последният ход, после прозорецът.
    if (endV !== G.v) { endV = G.v; endT = Date.now(); if (dlgFor) shut(); setTimeout(() => { if (active) results(); }, Fx.live() ? 1750 : 950); }
    if (Date.now() - endT < (Fx.live() ? 1700 : 900)) return;
    const w = G.res.w, n = E.replay(G.m).list.length, loc = view.kind === 'local';
    const title = w < 0 ? 'Реми' : loc ? `Печелят ${w ? 'черните' : 'белите'}` : w === my ? 'Победа!' : 'Загуба';
    const why = G.res.why === 'resign' && !loc ? w === my ? `${esc(clean(view.seats[1 - my].n))} се предаде` : 'Ти се предаде' : WHY[G.res.why] || '';
    open(`<div class="trio" aria-hidden="true">${w < 0 ? svg(6) + svg(-6) : svg(w ? -6 : 6)}</div><h2>${title}</h2><p>${why}. ${n === 1 ? 'Изигран е 1 ход' : `Изиграни са ${Math.ceil(n / 2)} ${Math.ceil(n / 2) === 1 ? 'ход' : 'хода'}`}.</p>${host && view.want ? `<p><b>${esc(clean(view.seats[1 - my].n))} иска още една.</b></p>` : ''}
      ${host ? `<button class="btn main" data-do="again">${loc ? 'Още една' : 'Още една с разменени цветове'}</button>${timeBtn(view.tc, view.inc)}` : `<button class="btn main" data-do="want" ${view.want ? 'disabled' : ''}>${view.want ? 'Чакаме домакина…' : 'Искам още една'}</button>`}<button class="btn" data-do="close">Разгледай дъската</button><button class="btn ghost" data-do="leave">Излез</button>`, tag);
  }
  /** Бързи копчета върху самата игра: едно докосване включва или изключва. */
  const TOG = { sound: '<path d="M4 10v6h4l6 5V5L8 10z"/><path class="w" d="M17.500 9.500a5 5 0 0 1 0 7M20.500 6.500a9.500 9.500 0 0 1 0 13"/>', fx: '<path d="M11 4l2.200 6.300L19.500 12.500l-6.300 2.200L11 21l-2.200-6.300L2.500 12.500l6.300-2.200zM20.500 3v5M18 5.500h5M21 18.500v4M19 20.500h4"/>', ev: '<path d="M13 4v18M8 22h10M4.500 8h17M4.500 8L2 15a2.800 2.800 0 0 0 5 0zM21.500 8L19 15a2.800 2.800 0 0 0 5 0z"/>' };
  const tog = (k, name, on, cls = '') => `<button class="tg ${cls}" data-do="${k}" aria-pressed="${!!on}" aria-label="${name}" title="${name}"><svg viewBox="0 0 26 26" aria-hidden="true">${TOG[k]}${on ? '' : '<path class="no" d="M4 4l18 18"/>'}</svg></button>`;
  // ================= избор на време =================
  let own = [9, 4];                  // избраното в „Свое време“: места в MINS и INCS
  /** По средата на игра важи от следващата: времето на текущата не се пипа. */
  function times() {
    const [m, i] = host ? [host.tc, host.inc] : tcOf(me.time), now = m ? `${m}+${i}` : '0+0', later = host && host.G && host.G.ph === 'play';
    if (m) own = [Math.max(0, MINS.indexOf(+m)), Math.max(0, INCS.indexOf(+i))];
    const o = (x, t = tcNum(x)) => `<button data-do="tc" data-x="${x}" aria-pressed="${x === now}">${t}</button>`;
    const row = (d, name, id, list, k) => `<div class="tset"><label for="${id}">${name}</label><output for="${id}"></output><button data-do="${d}" data-x="-1" aria-label="${name}: по-малко">−</button><input type="range" id="${id}" min="0" max="${list.length - 1}" value="${own[k]}"><button data-do="${d}" data-x="1" aria-label="${name}: повече">+</button></div>`;
    open(`<h2>Време</h2><p>${later ? 'Важи от следващата игра. ' : ''}Първото число са минутите на играч, второто: секундите, които се добавят след всеки ход.</p><div class="tcs">${o('0+0', 'Без часовник')}</div>
      ${TIMES.map(([n, l]) => `<h3>${n}</h3><div class="tcs">${l.map(x => o(x)).join('')}</div>`).join('')}
      <h3>Свое време</h3>${row('tcm', 'Минути', 'tcm', MINS, 0)}${row('tci', 'Секунди на ход', 'tci', INCS, 1)}<button class="btn main" data-do="tcown"></button><button class="btn ghost" data-do="close">Отказ</button>`, 'times');
    custom(0, 0);
  }
  function custom(a, b) {
    own = [Math.max(0, Math.min(MINS.length - 1, own[0] + a)), Math.max(0, Math.min(INCS.length - 1, own[1] + b))];
    const [m, i] = [MINS[own[0]], INCS[own[1]]];
    [['tcm', own[0], tcNum(m)], ['tci', own[1], i]].forEach(([id, k, t]) => { const e = document.getElementById(id); e.value = k; e.setAttribute('aria-valuetext', t); dlg.querySelector(`output[for=${id}]`).textContent = t; });
    dlg.querySelector('[data-do=tcown]').textContent = `Избери ${tcTxt(m, i)} (${tcKind(m, i).toLowerCase()})`;
  }
  dlg.addEventListener('input', e => { if (active && dlgFor === 'times') { own = [+document.getElementById('tcm').value, +document.getElementById('tci').value]; custom(0, 0); } });
  function setTime(x) {
    const [m, i] = tcOf(x); me.time = `${m}+${i}`; store.set('tc', me.time); shut();
    if (!host) return draw();
    host.tc = m; host.inc = i; if (host.G && host.G.ph === 'play') toast(`Следващата игра: ${tcTxt(m, i)}`); host.changed();
  }

  const menu = () => open(`<h2>Меню</h2>${view.kind === 'net' ? `<p>Маса <b>${esc(view.code)}</b></p>` : ''}<button class="btn" data-do="turn">Обърни дъската</button>${host ? timeBtn(view.tc, view.inc) : ''}<button class="btn" data-do="sound" aria-pressed="${me.sound}">Звук: ${me.sound ? 'включен' : 'изключен'}</button><button class="btn" data-do="fx" aria-pressed="${me.fx}">Ефекти: ${me.fx ? 'включени' : 'изключени'}</button>${evFair(view) ? `<button class="btn" data-do="evm" aria-pressed="${me.ev}">Оценка: ${me.ev ? 'включена' : 'изключена'}</button>` : ''}<button class="btn" data-do="rules">Правила</button>
    ${host ? '<button class="btn" data-do="reset">Започни отначало</button>' : ''}${view.G.ph === 'play' ? '<button class="btn" data-do="askres">Предай се</button>' : ''}<button class="btn" data-do="ask">Излез от играта</button><button class="btn main" data-do="close">Обратно към играта</button>`);
  const ask = () => open(`<h2>Да излезеш ли?</h2><p>${!view.G ? 'Масата ще се затвори за теб.' : view.kind !== 'net' ? 'Играта се запазва и можеш да я продължиш по-късно.' : host ? 'Ти си домакин, затова играта ще спре и за приятеля ти. Запазва се и можеш да я продължиш със същия код.' : 'Можеш да се върнеш със същия код.'}</p><button class="btn main" data-do="close">Остани</button><button class="btn ghost" data-do="leave">Излез</button>`);
  const rules = () => open(`<h2>Правила</h2><p>Белите започват. Печели който даде мат: царят е нападнат и няма как да се спаси.</p>
    <h3>Как се местят</h3><ul class="how">${[[1, 'Пешка: едно поле напред, от началото може две. Взема по диагонал.'], [2, 'Кон: две полета и едно встрани, прескача фигури.'], [3, 'Офицер: по диагонал.'], [4, 'Топ: по права линия.'], [5, 'Дама: по права линия и по диагонал.'], [6, 'Цар: едно поле във всяка посока.']].map(([v, t]) => `<li>${svg(v)}<span>${t}</span></li>`).join('')}</ul>
    <h3>Особени ходове</h3><p>Рокада: царят минава две полета към топа, а топът го прескача. Може, ако и двамата не са местени, между тях е празно и царят не е под шах, не минава и не стига до нападнато поле. Избери царя и полето, на което отива.</p>
    <p>Ан пасан: пешка, минала с две полета до твоя пешка, може да се вземе веднага, сякаш е минала с едно.</p><p>Стигне ли пешка последния ред, става дама, топ, офицер или кон.</p>
    <h3>Реми</h3><p>При пат, при съгласие, при трикратно повторена позиция, след 50 хода без вземане и без ход с пешка, и когато фигурите не стигат за мат.</p>
    <h3>Часовник</h3><p>5+3 значи 5 минути на играч и по 3 секунди отгоре след всеки ход. Часовникът тръгва, след като всеки направи по един ход. Свърши ли времето ти, губиш, освен ако другият е останал само с цар. Докато някой е без връзка, часовникът чака.</p>
    <h3>Сила на ботовете</h3><p>Числото е приблизителната им сила по Elo: 400 е за начинаещи, 1200 за редовни любители, 1800 за силни клубни играчи. Ако печелиш всеки път, вземи следващия.</p>
    <p>Най-силният бот е Stockfish: много по-силен е от всички останали. Първия път се изтеглят около 2 MB, а докато не е готов, играе нашият бот. Stockfish 19 е отделна свободна програма с лиценз GPL-3.0: <a href="https://github.com/nmrugg/stockfish.js/tree/v19.0.2" target="_blank" rel="noopener">изходен код</a>, <a href="games/shah/stockfish/Copying.txt" target="_blank" rel="noopener">лиценз</a>.</p>
    <h3>Оценка</h3><p>Бутонът с везните показва кой е по-добре. 1,0 е предимство колкото една пешка, а М3 значи мат в 3 хода. В игра с приятел се вижда чак след края.</p>
    <h3>Запис на ходовете</h3><p>Ц цар, Д дама, Т топ, О офицер, К кон, x вземане, + шах, # мат, 0-0 рокада.</p><button class="btn main" data-do="close">Затвори</button>`);
  function toast(t) { document.querySelector('.toast')?.remove(); const e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = t; document.body.append(e); setTimeout(() => e.remove(), 2500); }

  const close = () => { if (dlgFor.startsWith('res')) hid = view.G.v; shut(); sel = -1; draw(); };
  const url = () => location.href.split('#')[0] + '#shah-' + view.code;
  const DO = {
    accept: () => join(joinCode), decline() { invited = false; joinCode = ''; S = { at: 'home' }; Hub.setHash('shah'); draw(); },
    share() { navigator.share({ title: 'Шах', text: `Ела на маса ${view.code} в шаха`, url: url() }).catch(() => {}); },
    solo, local, rules, leave, menu, ask, close,
    open: () => openTable(), join: () => join(document.getElementById('code').value), table: x => join(x),
    resume() { const s = saved(); if (!s) return draw(); Hub.rename(s.seats); if (s.kind === 'net') return openTable(s); host = new Host(s.kind, s.seats, s.G, ''); enter(); shown = { m: s.G.m }; host.changed(); },
    times: () => times(), tc: x => setTime(x),
    tcm: x => custom(+x, 0), tci: x => custom(0, +x), tcown: () => setTime(`${MINS[own[0]]}+${INCS[own[1]]}`),
    sound() { me.sound = !me.sound; store.set('sound', me.sound); Fx.set(me.sound, me.fx); Fx.unlock(); Fx.play('move'); dlg.open ? menu() : draw(); },
    ev() { me.ev = !me.ev; store.set('ev', me.ev); draw(); }, evm() { DO.ev(); menu(); },
    fx() { me.fx = !me.fx; store.set('fx', me.fx); Fx.set(me.sound, me.fx); dlg.open ? menu() : draw(); },
    want() { if (dlgFor.startsWith('res')) hid = 0; send({ k: 'want' }); },
    look(x) { sel = -1; look = +x >= E.plies(view.G) ? null : +x; draw(); }, now() { look = null; draw(); },
    step(x) { const n = E.plies(view.G); DO.look(Math.max(0, (look ?? n) + +x)); },
    level(x) { me.level = x; store.set('level', x); x === 'sf' ? Sf.warm() : Sf.stop(); draw(); }, side(x) { me.side = x; store.set('side', x); draw(); },
    seat: () => send({ k: 'seat' }), start: () => host.start(), again() { shut(); sel = -1; look = null; host.start(); }, sub: () => host.sub(),
    sq: x => tap(+x), promo(x) { shut(); move(+x); }, back() { sel = -1; send({ k: 'back' }); }, draw: () => send({ k: 'draw' }), refuse: () => send({ k: 'refuse' }),
    turn() { flipped = !flipped; close(); },
    reset: () => open(`<h2>Отначало?</h2><p>Фигурите се нареждат наново.${view.kind === 'net' ? ' Това важи за всички на масата.' : ''}</p><button class="btn main" data-do="close">Не, играй нататък</button><button class="btn ghost" data-do="reset2">Да, отначало</button>`),
    reset2() { shut(); sel = -1; look = null; Fx.clear(); host.start(true); },
    askres: () => open(`<h2>Да се предадеш ли?</h2><p>Играта свършва със загуба.</p><button class="btn main" data-do="close">Играй нататък</button><button class="btn ghost" data-do="resign">Предай се</button>`),
    resign() { shut(); send({ k: 'resign' }); },
    async copy() { try { await navigator.clipboard.writeText(url()); toast('Линкът е копиран. Прати го на приятеля си.'); } catch { toast(url()); } }
  };
  for (const t of ['pointerdown', 'pointerup', 'keydown']) document.addEventListener(t, () => { if (active) Fx.unlock(); });
  document.addEventListener('click', e => { const b = active && e.target.closest('[data-do]'); if (mute && b?.dataset.do === 'sq') { mute = false; return; } if (b && !b.disabled) DO[b.dataset.do](b.dataset.x); });
  document.addEventListener('keydown', e => {
    if (!active) return;
    warned = false;
    if (e.key === 'Enter' && e.target.id === 'code') return DO.join();
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], q = d && e.target.closest?.('.sq');
    if (d && !q && d[0] && S.at === 'game' && view?.G && !dlg.open && !e.target.matches('input')) { const n = E.plies(view.G); if (d[0] < 0 ? (look ?? n) > 0 : look !== null) { e.preventDefault(); DO.step(d[0]); } return; }
    if (!q) return;
    const n = [...q.parentNode.children].indexOf(q), x = n % 8 + d[0], y = (n >> 3) + d[1]; e.preventDefault();
    if (x >= 0 && x < 8 && y >= 0 && y < 8) { const z = q.parentNode.children[y * 8 + x]; q.tabIndex = -1; z.tabIndex = 0; foc = +z.dataset.x; z.focus(); }
  });
  dlg.addEventListener('cancel', e => { if (active) { e.preventDefault(); close(); } });

  Net.watchTables('shah', t => { tables = t; if (S.at === 'home') draw(); });
  Hub.register('shah', {
    /** arg: код на маса от линк за покана. */
    mount(arg) { active = true; last = ''; if (arg && S.at === 'home') { joinCode = arg; invited = true; } draw(); },
    /** Връща false, ако тече игра с приятел: тогава първо пита. Другите игри се запазват сами. */
    unmount() {
      if (S.at === 'game' && view && view.kind === 'net' && !(view.G && view.G.ph === 'over')) { ask(); return false; }
      quit(); active = false; return true;
    }
  });
})();
