// Истински браузъри, истински WebRTC и местен PeerJS сървър. Пускане: node test/tabla.browser.test.js (иска npm install и Chrome).
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { PeerServer } = require('peer'); const root = path.join(__dirname, '..'), SHOTS = process.env.SHOTS;
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css' }, FF = path.join(root, 'node_modules/@fontsource-variable');
(async () => {
  http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', MIME[f.split('.').pop()] || 'text/plain'); r.end(fs.readFileSync(f)); }).listen(8124);
  PeerServer({ port: 9124, host: '127.0.0.1', path: '/' });
  const br = await chromium.launch({ executablePath: process.env.CHROME, args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }), errs = [];
  const ctx = async (vp, init, slow, more) => {
    const c = await br.newContext({ viewport: vp, ...more });
    await c.route('**/peerjs@1.5.4/**', r => r.fulfill({ path: path.join(root, 'node_modules/peerjs/dist/peerjs.min.js'), headers: { 'access-control-allow-origin': '*' }, contentType: 'text/javascript' }));
    await c.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: !fs.existsSync(FF) ? '' : [['Sofia Sans', 'sofia-sans'], ['Sofia Sans Extra Condensed', 'sofia-sans-extra-condensed']].flatMap(([n, d]) => ['cyrillic', 'latin'].map(u => `@font-face{font-family:"${n}";font-weight:1 1000;src:url(data:font/woff2;base64,${fs.readFileSync(`${FF}/${d}/files/${d}-${u}-wght-normal.woff2`).toString('base64')});unicode-range:${u === 'latin' ? 'U+0-FF,U+2000-206F' : 'U+0400-04FF'}}`)).join('') }));
    // Паузите на ботовете се ускоряват, за да не чака тестът.
    if (!slow) await c.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms >= 500 && ms <= 2200 ? ms / 12 : ms, ...a); });
    await c.addInitScript(() => { window.BELOT_PEER = { host: '127.0.0.1', port: 9124, path: '/', config: { iceServers: [] } }; });
    if (init) await c.addInitScript(init);
    return c;
  };
  const page = async (c, at = '#tabla') => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:8124/' + at); if (at) await p.waitForSelector('#name'); return p; };
  const shot = (p, n) => SHOTS && p.waitForTimeout(700).then(() => p.screenshot({ path: `${SHOTS}/${n}.png` }));
  // Пул или зар може да е по средата на движение, затова се изчаква до 3 секунди.
  const fits = p => p.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.game *')].every(e => { const r = e.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= -1 && r.bottom <= innerHeight + 1; }), null, { timeout: 3000 });
  // Играе с първото позволено действие, докато стане условието.
  const auto = async (ps, until, ms = +process.env.WAIT || 240000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await until()) return;
      for (const p of ps) await p.evaluate(() => {
        const q = s => document.querySelector(s); if (q('dialog[open]')) return q('dialog[open] [data-do=next]')?.click();
        (q('[data-do=roll]') || q('[data-do=done]:not(:disabled)') || q('.pt.to') || [...document.querySelectorAll('.pt:not(:disabled)')].sort((a, b) => b.dataset.x - a.dataset.x)[0])?.click();
      }).catch(() => {});
      await ps[0].waitForTimeout(25);
    }
    if (SHOTS) for (const [i, p] of ps.entries()) { await p.screenshot({ path: `${SHOTS}/stuck${i}.png` }); console.log(await p.evaluate(() => localStorage['tabla.save'])); }
    throw new Error('времето изтече');
  };
  /** Зарове, които излизат от дъската, не са в половината на играча или покриват пул. */
  const badDice = (p, turn) => p.evaluate(turn => {
    const b = document.querySelector('.board').getBoundingClientRect(), bar = document.querySelector('.bar').getBoundingClientRect(), off = document.querySelector('.off').getBoundingClientRect(), cs = [...document.querySelectorAll('.board .ck')].map(e => e.getBoundingClientRect());
    return [...document.querySelectorAll('.zar')].map(e => e.getBoundingClientRect()).filter(r => r.left < b.left || r.right > b.right || r.top < b.top || r.bottom > b.bottom || r.width < 20 || (turn === undefined ? false : turn ? r.right > bar.left + 1 : r.left < bar.right - 1 || r.right > off.left + 1)
      || cs.some(c => c.left < r.right - 1 && c.right > r.left + 1 && c.top < r.bottom - 1 && c.bottom > r.top + 1)).map(r => [r.left, r.top, r.width].map(Math.round).join());
  }, turn);
  const res = p => p.locator('dialog[open] .stat').isVisible(), phone = { width: 390, height: 780 };
  // Равенство при тапа не свършва срещата, затова се чака истинският ѝ край.
  const over = p => p.locator('dialog[open] [data-do=again]').isVisible();
  const live = p => p.waitForFunction(() => document.querySelector('.game') && !document.querySelector('.gone'), null, { timeout: 60000 });

  async function pair(tag, mode, init) {
    const ca = await ctx(phone, init), cb = init ? ca : await ctx({ width: 1100, height: 720 }), a = await page(ca), b = await page(cb);
    await a.fill('#name', 'Иван'); await a.click(`[data-do=mode][data-x=${mode}]`); await a.click('[data-do=target][data-x="1"]'); await a.click('[data-do=open]'); await a.waitForSelector('.code');
    const code = await a.innerText('.code');
    await b.goto('http://localhost:8124/#tabla-' + code); await b.waitForSelector('[data-do=accept]'); assert.equal(await b.innerText('.code'), code);
    await b.fill('#name', '<b>Мария'); await b.click('[data-do=accept]'); await b.waitForSelector('.lobby'); await a.getByText('<b>Мария').waitFor(); await shot(a, tag + '-lobby');
    await a.click('[data-do=start]'); await b.waitForSelector('.game');
    let n = 0; await auto([a, b], async () => ++n > 60); await shot(b, tag + '-desk');
    if (!init) { // Гостът държи пул, докато пристигат състояния от домакина, пуска го, а бързият ход свършва хода му.
      const mine = () => b.locator('.mee.on').isVisible(), step = () => b.evaluate(() => { const q = s => document.querySelector(s); (q('[data-do=roll]') || q('.pt.to') || q('.pt:not(:disabled)'))?.click(); });
      await auto([a, b], async () => await mine() && await b.locator('.ck.can').count() > 0 && !await b.locator('[data-do=undo]:enabled').count());
      const mid = async q => { const r = await b.locator(q).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
      await b.waitForTimeout(800); await b.mouse.move(...await mid('.ck.can')); await b.mouse.down(); await b.mouse.move(550, 360, { steps: 5 }); await b.waitForSelector('.drag'); await b.waitForTimeout(4600);
      // Заровете на госта, видени от двамата, и след опресняване на състоянието.
      assert.deepEqual([await badDice(b, 0), await badDice(a, 1)], [[], []]);
      assert.deepEqual([await b.locator('.drag').count(), await b.locator('.held').count(), await a.locator('.drag, .held').count()], [1, 1, 0]);
      await b.mouse.move(...await mid('.pt.to'), { steps: 5 }); await b.mouse.up(); await b.waitForSelector('[data-do=undo]:enabled'); await b.waitForFunction(() => !document.querySelector('.drag, .held'));
      await b.click('[data-do=quick]'); for (let i = 0; i < 100 && await mine(); i++) { await step(); await b.waitForTimeout(100); } assert.equal(await mine(), false); await b.click('[data-do=quick]'); console.log('гост: влачене и бърз ход ок');
      await auto([a, b], async () => await mine() && await b.locator('.zar').count() > 0 && await b.locator('[data-do=undo]').count() > 0 || await a.locator('.mee.on').isVisible() && await a.locator('.zar').count() > 0); await a.waitForTimeout(900); assert.deepEqual([await badDice(a), await badDice(b)], [[], []]);
    }
    // Гостът презарежда и се връща; после домакинът презарежда и продължава.
    const left = p => p.locator('.who span').allInnerTexts().then(x => x.sort().join());
    await b.reload(); await b.click('[data-do=accept]'); await live(b); await live(a);
    await a.reload(); await a.waitForSelector('#name'); await a.click('[data-do=resume]'); await live(a); await live(b);
    await auto([a, b], async () => await res(a) && await res(b));
    const sc = p => p.locator('dialog .stat b').innerText(); assert.equal(await sc(a), (await sc(b)).split(' : ').reverse().join(' : ')); await shot(a, tag + '-result');
    // Следващата игра започва чак когато и двамата са готови, и се играе до край на срещата.
    await auto([a, b], async () => await a.locator('dialog [data-do=again]').isVisible() && await b.locator('dialog [data-do=more]').isVisible());
    // Гостът иска още една, домакинът я пуска; и двамата имат по една игра в статистиката.
    await b.click('dialog [data-do=more]'); await b.getByText('Чакаме домакина').waitFor(); await a.getByText('иска още една').waitFor();
    if (!init) { const st = await Promise.all([a, b].map(p => p.evaluate(() => JSON.parse(localStorage['gamehub.stats']).tabla))); assert.equal(st[0].w + st[1].w, st[0].l + st[1].l); assert.ok(st[0].vs.people && st[1].vs.people); }
    await a.click('[data-do=again]'); await b.waitForFunction(() => !document.querySelector('dialog[open]') && document.querySelector('.game'));
    // Гостът се предава, без значение кой е на ход; домакинът дава точката и срещата свършва.
    await b.click('.flag'); await b.getByText('и печели срещата').waitFor(); await b.click('dialog [data-do=give2]'); await a.getByText('се предаде. 1 точка за теб.').waitFor(); await b.getByText('Ти се предаде').waitFor();
    console.log(tag, mode, 'ок'); await a.close(); await b.close();
  }

  // Двама на едно устройство: чужд пул предупреждава, своят не.
  { const c = await ctx(phone), p = await page(c); await p.click('[data-do=two]'); await p.waitForSelector('.game'); await p.evaluate(() => { window.HEARD = []; const f = TablaFx.play; TablaFx.play = (k, ...a) => { HEARD.push(k); f(k, ...a); }; });
    const hit = async mine => { const r = await p.evaluate(mine => { const on = document.querySelector('.who.on .ck').classList.contains('c0') ? 0 : 1, c = 'c' + (mine ? on : 1 - on), t = [...document.querySelectorAll('.pt:not(.off)')].map(q => [...q.querySelectorAll('.ck')].pop()).find(k => k && k.classList.contains(c) && (!mine || k.classList.contains('can'))), b = t.getBoundingClientRect(); HEARD.length = 0; return [b.left + b.width / 2, b.top + b.height / 2]; }, mine); await p.mouse.click(...r); return p.evaluate(() => HEARD.slice()); };
    await p.waitForSelector('.who.on'); assert.deepEqual(await hit(false), ['wrong']); if (await p.locator('[data-do=roll]').count()) await p.click('[data-do=roll]'); await p.waitForSelector('.ck.can'); await p.waitForTimeout(900); assert.deepEqual(await hit(false), ['wrong']); assert.deepEqual(await hit(true), ['pick']);
    console.log('чужд ред ок'); await c.close(); }
  // ONLINE=1 пропуска игрите с ботове и пуска само тези между устройства.
  if (!process.env.ONLINE) {
  const c = await ctx({ width: 360, height: 640 }), p = await page(c, ''); await p.click('a[href="#tabla"].game-tile'); await p.waitForSelector('#name'); await fits(p); await shot(p, 'home360');
  await p.setViewportSize({ width: 1280, height: 800 }); await shot(p, 'home1280'); await p.setViewportSize(phone); await shot(p, 'home');
  for (const mode of ['tabla', 'gul', 'tapa']) {
    await p.click(`[data-do=mode][data-x=${mode}]`); await p.click('[data-do=target][data-x="1"]'); await p.fill('#name', 'Иван'); await p.click('[data-do=solo]');
    await p.waitForSelector('.game'); if (mode === 'tabla') { await shot(p, 'open'); await p.click('.goback'); await p.waitForSelector('.tiles'); await p.click('a[href="#tabla"].game-tile'); await p.click('[data-do=resume]'); await p.waitForSelector('.goback'); }
    let n = 0; await auto([p], async () => ++n > 60 && await p.locator('.pt.to').count() > 0); await shot(p, mode);
    for (const [w, h] of [[360, 640], [844, 390], [1280, 800]]) { await p.setViewportSize({ width: w, height: h }); await fits(p); await shot(p, mode + w); }
    await p.setViewportSize(phone);
    // Връщането на ход възстановява позицията.
    if (await p.locator('.pt.to').count()) { const was = await p.locator('.mee span').innerText(), d = await p.locator('[data-do=undo]').isDisabled(); if (d) { await p.locator('.pt.to').first().click(); while (await p.locator('[data-do=undo]:not(:disabled)').count()) await p.click('[data-do=undo]'); assert.equal(await p.locator('.mee span').innerText(), was); console.log('връщане ок'); } }
    await auto([p], () => over(p)); await shot(p, mode + '-result'); await p.click('dialog [data-do=leave]'); await p.waitForSelector('#name'); console.log('бот', mode, 'ок');
  }
  // Звукът тръгва след докосване, а изборът се помни.
  assert.equal(await p.evaluate(() => TablaFx.ctx && TablaFx.ctx.state), 'running');
  await p.click('[data-do=solo]'); await p.click('[data-do=menu]'); await p.click('dialog [data-do=sound]'); await p.getByText('Звук: изключен').waitFor(); assert.equal(await p.evaluate(() => localStorage['tabla.sound']), 'false');
  await p.click('dialog [data-do=sound]'); await p.click('dialog [data-do=ask]'); await p.click('dialog [data-do=leave]'); await p.waitForSelector('#name'); assert.equal(await p.locator('.fx').count(), 0); console.log('звук ок');
  await p.click('[data-do=two]'); await p.waitForSelector('.game'); await auto([p], () => over(p)); await p.click('dialog [data-do=leave]'); console.log('двама на едно устройство ок');
  await c.close();
  }
  await pair('webrtc', 'three');
  await pair('room', 'tapa', () => { // имитация на «room» на Claude между два раздела
    const ch = new BroadcastChannel('room'), me = Math.random().toString(36).slice(2), P = new Map([[me, { peer: me, kind: 'viewer', sameTab: true, presence: {} }]]), L = [];
    const fire = () => L.forEach(f => f({ peers: [...P.values()] })), say = () => ch.postMessage({ id: me, p: P.get(me).presence });
    ch.onmessage = ({ data: d }) => { if (d.bye) P.delete(d.id); else { const nu = !P.has(d.id); P.set(d.id, { peer: d.id, kind: 'viewer', sameTab: false, presence: d.p }); if (nu) say(); } fire(); };
    addEventListener('pagehide', () => ch.postMessage({ id: me, bye: 1 }));
    const room = { onPeers(f) { L.push(f); setTimeout(fire); return () => L.splice(L.indexOf(f), 1); }, async presence(x) {
      const m = JSON.parse(JSON.stringify({ ...P.get(me).presence, ...x })); for (const k in m) if (m[k] === null) delete m[k];
      const n = new TextEncoder().encode(JSON.stringify(m)).length; if (n > 4096) throw setTimeout(() => { throw new Error('над 4 KB: ' + n); });
      P.set(me, { ...P.get(me), presence: m }); say(); fire(); } };
    window.claude = { use: async n => n === 'room' ? room : null }; setTimeout(say);
  });
  // ---------- бързи копчета върху играта: включват и изключват с едно докосване, без меню ----------
  {
    const qc = await ctx({ width: 412, height: 780 }), q = await page(qc); await q.click('[data-do=solo]'); await q.waitForSelector('.game'); await q.waitForTimeout(1500);
    const on = k => q.getAttribute(`.game .tg[data-do=${k}]`, 'aria-pressed'), tap = k => q.click(`.game .tg[data-do=${k}]`);
    for (const k of ['sound', 'buzz']) {
      const was = await on(k); await tap(k); assert.notEqual(await on(k), was, k); assert.equal(await q.evaluate(k => localStorage['tabla.' + k], k), String(was !== 'true'));
      assert.equal(await q.locator('dialog[open]').count(), 0); await tap(k); assert.equal(await on(k), was);
    }
    for (const [w, h] of [[360, 640], [667, 375], [1280, 800]]) {
      await q.setViewportSize({ width: w, height: h }); await q.waitForTimeout(100);
      assert.deepEqual(await q.evaluate(() => [...document.querySelectorAll('.game .tg')].filter(b => { if (getComputedStyle(b).display === 'none') return false; const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width < 44 || r.height < 44 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || !b.contains(e); }).map(b => b.dataset.do)), [], `копчетата при ${w}`);
      await shot(q, 'tog' + w);
    }
    await qc.close(); console.log('бързи копчета ок');
  }
  // ---------- влачене и бърз ход: двама на едно устройство, с истинските паузи ----------
  {
    // Наредена позиция: белите са на ход с 3 и 1.
    const save = (left = [3, 1], b0, turn = 0) => { const T = require('../games/tabla/engine.js'), G = T.create('tabla', 1); G.turn = turn; G.ph = 'roll'; if (b0) G.b.p[turn] = b0; T.roll(G, turn, left); return { multi: false, code: '', opt: { mode: 'tabla', target: 1 }, G, seats: [{ k: 'me', n: 'Иван' }, { k: 'loc', n: 'Черните' }] }; };
    const begin = async (c, sv) => { const p = await page(c); await p.evaluate(s => { localStorage['tabla.save'] = JSON.stringify(s); }, sv); await p.reload(); await p.click('[data-do=resume]'); await p.waitForSelector('.game .ck.can'); await p.waitForTimeout(700); return p; };
    const mid = async (p, q) => { const r = await p.locator(q).last().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    const n = (p, id) => p.locator(`.pt[data-x="${id}"] .ck.c0`).count(), free = p => p.waitForFunction(() => !document.querySelector('.drag, .held'), null, { timeout: 2000 });
    const pull = async (p, id, to, drop = true) => { await p.mouse.move(...await mid(p, `.pt[data-x="${id}"] .ck`)); await p.mouse.down(); await p.mouse.move(...to, { steps: 6 }); if (drop) { await p.mouse.up(); await free(p); } };
    const col = async (p, id) => { const r = await p.locator(`.pt[data-x="${id}"]`).boundingBox(); return [r.x + r.width / 2, r.y + r.height * (id > 12 ? .3 : .7)]; };

    const c = await ctx(phone, null, true), p = await begin(c, save());
    // Непозволено поле: пулът се връща. Докато се влачи, полетата светят, а ново прерисуване не го пипа.
    await pull(p, 8, await col(p, 5), false); assert.equal(await p.locator('.pt.aim[data-x="5"]').count(), 1); assert.equal(await p.locator('.drag').count(), 1); assert.equal(await p.locator('.held').count(), 1);
    await p.evaluate(() => document.querySelector('.tg[data-do=sound]').click()); assert.equal(await p.locator('.drag').count(), 1); assert.equal(await p.locator('.held').count(), 1);
    await p.mouse.move(...await col(p, 2), { steps: 4 }); assert.equal(await p.locator('.aim').count(), 0); await p.mouse.up(); await free(p); assert.deepEqual([await n(p, 8), await n(p, 5), await n(p, 2)], [3, 0, 0]);
    // Пул, който не може да мърда, и чужд пул не се вдигат.
    await pull(p, 19, await col(p, 5)); assert.deepEqual([await n(p, 8), await n(p, 5)], [3, 0]);
    // Позволено поле; после с докосване; после връщане и общ ход с двата зара.
    await pull(p, 8, await col(p, 5)); assert.deepEqual([await n(p, 8), await n(p, 5)], [2, 1]);
    await p.mouse.click(...await mid(p, '.pt[data-x="6"] .ck')); await p.mouse.click(...await col(p, 5)); assert.deepEqual([await n(p, 6), await n(p, 5)], [4, 2]);
    await p.click('[data-do=undo]'); await p.click('[data-do=undo]'); await pull(p, 8, await col(p, 4)); assert.deepEqual([await n(p, 8), await n(p, 4)], [2, 1]);
    // Без бърз ход се чака „Готово“.
    await p.waitForTimeout(1100); assert.ok(await p.locator('[data-do=done]').isEnabled()); assert.equal(await p.getAttribute('[data-do=quick]', 'aria-pressed'), 'false');
    // Бързият ход се помни и свършва хода сам; „Върни“ в паузата го спира.
    await p.click('[data-do=undo]'); await p.click('[data-do=quick]'); assert.equal(await p.getAttribute('[data-do=quick]', 'aria-pressed'), 'true'); assert.equal(await p.evaluate(() => localStorage['tabla.quick']), 'true');
    await pull(p, 8, await col(p, 4)); await p.waitForTimeout(150); await p.click('[data-do=undo]'); await p.waitForTimeout(1100); assert.ok(await p.locator('.mee.on').isVisible()); assert.equal(await p.locator('.ck.can').count() > 0, true);
    await p.click('[data-do=quick]'); await pull(p, 8, await col(p, 4)); await p.waitForTimeout(1000); assert.ok(await p.locator('.mee.on').isVisible());
    await p.click('[data-do=quick]'); await p.waitForSelector('.him.on [class~=c1]', { timeout: 1500 }); await p.waitForSelector('[data-do=roll]'); assert.equal(await p.locator('[data-do=quick]').count(), 1);
    await p.reload(); await p.click('[data-do=resume]'); await p.waitForSelector('.game'); assert.equal(await p.getAttribute('[data-do=quick]', 'aria-pressed'), 'true');
    for (const [w, h] of [[360, 640], [667, 375], [1280, 800]]) { await p.setViewportSize({ width: w, height: h }); await fits(p); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.acts .btn')].filter(b => { const r = b.getBoundingClientRect(); return r.height < 44 || b.scrollWidth > b.clientWidth || !b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }).map(b => b.dataset.do)), [], `бутоните при ${w}`); }
    await c.close(); console.log('влачене с мишка и бърз ход ок');

    // Истинско докосване: вадене, връщане при прекъснато докосване, без движение на страницата.
    const home = Array(26).fill(0); Object.assign(home, { 6: 5, 3: 5, 1: 5 });
    const tc = await ctx({ width: 360, height: 640 }, null, true, { hasTouch: true, isMobile: true }), q = await begin(tc, save([6, 3], home)), cdp = await tc.newCDPSession(q);
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
    const slide = async (from, to) => { await touch('touchStart', from); for (let i = 1; i <= 8; i++) await touch('touchMove', from.map((v, k) => v + (to[k] - v) * i / 8)); };
    const from = await mid(q, '.pt[data-x="6"] .ck'), tray = await mid(q, '.off[data-x=o0]');
    await slide(from, tray); assert.equal(await q.locator('.off.aim').count(), 1); { const r = await q.locator('.drag').boundingBox(); assert.ok(r.y + r.height < tray[1] - 10, 'пулът е над пръста'); }
    await touch('touchCancel'); await free(q); assert.equal(await n(q, 6), 5);
    await slide(from, tray); await touch('touchEnd'); await free(q); assert.equal(await n(q, 6), 4); assert.equal(await q.locator('.off[data-x=o0] .sl').count(), 1); assert.equal(await q.evaluate(() => scrollY), 0);
    await q.touchscreen.tap(...await mid(q, '.pt[data-x="3"] .ck')); await q.waitForSelector('.off.to'); await q.touchscreen.tap(...tray); await q.waitForFunction(() => document.querySelectorAll('.off[data-x=o0] .sl').length === 2, null, { timeout: 2000 });
    await tc.close();

    // Заровете стоят цели в дъската и не покриват пулове: мои и на другия, 2 и 4, при всеки размер и след преоразмеряване.
    const zc = await ctx({ width: 360, height: 640 }, null, true);
    for (const turn of [0, 1]) for (const left of [[6, 5], [2, 2]]) {
      const z = await begin(zc, save(left, null, turn));
      for (const [w, h] of [[360, 640], [390, 844], [667, 375], [1280, 800], [1680, 1050]]) {
        await z.setViewportSize({ width: w, height: h }); await z.waitForTimeout(80); assert.equal(await z.locator('.zar').count(), left[0] === left[1] ? 4 : 2); assert.deepEqual(await badDice(z, turn), [], `зарове ${left} при ${w}, играч ${turn}`);
      }
      await z.close();
    }
    await zc.close(); console.log('зарове в дъската ок');

    // Всички врати са затворени: без хвърляне, със съобщение, и редът минава сам. Предаване от флагчето и от менюто.
    const sc = await ctx({ width: 360, height: 640 }, null, true), wall = save([6, 5], null, 1); const W = wall.G.b.p; W[0].fill(0); W[0][25] = 1; W[0][6] = 14; W[1].fill(0); for (let i = 1; i < 7; i++) W[1][i] = 2; W[1][12] = 3;
    { const T = require('../games/tabla/engine.js'), G = wall.G; Object.assign(G, { ph: 'move', turn: 1, by: 1, steps: [], left: [], stuck: true, rolls: [5, 5] }); T.done(G, 1); assert.ok(G.shut); }
    const x = await page(sc); await x.evaluate(s => { localStorage['tabla.save'] = JSON.stringify(s); }, wall); await x.reload(); await x.click('[data-do=resume]'); await x.getByText('Затворено е, Иван пропуска').waitFor();
    assert.equal(await x.locator('[data-do=roll]').count(), 0); await fits(x); await shot(x, 'shut'); await x.waitForSelector('.him.on', { timeout: 2500 }); await x.waitForSelector('[data-do=roll]'); assert.equal(await x.locator('.zar').count(), 0);
    { const r = await x.locator('.flag').boundingBox(); assert.ok(r.width >= 44 && r.height >= 44); } assert.equal(await x.locator('.him .flag').count(), 1);
    await x.click('.flag'); await x.getByText('Черните се предава?').waitFor(); await shot(x, 'give'); await x.click('dialog [data-do=close]'); assert.equal(await x.locator('.mee strong').innerText(), '0');
    await x.click('[data-do=menu]'); await x.click('dialog [data-do=give]'); await x.click('dialog [data-do=give2]'); await x.getByText('Черните се предаде. 1 точка за Иван.').waitFor(); assert.ok(await over(x)); await sc.close(); console.log('затворени врати и предаване ок');

    // Горният играч (черните) влачи по същата, обърната за него дъска. На чужд ред нищо не се вдига.
    const dc = await ctx(phone, null, true), d = await begin(dc, save([3, 1], null, 1)); await pull(d, 6, await col(d, 5)); assert.equal(await d.locator('.held, .drag').count(), 0);
    await pull(d, 17, await col(d, 20)); assert.equal(await d.locator('.pt[data-x="20"] .ck.c1').count(), 1); await dc.close();
    console.log('влачене с пръст ок');
  }
  // Втората мрежа се тегли чак срещу силния бот при гюлбара и тапа; без нея ботът пак играе. Процесорът е забавен 4 пъти, като на телефон.
  for (const gone of [false, true]) {
    const c = await ctx(phone), asks = []; await c.route('**/nets2.js', r => { asks.push(1); return gone ? r.abort() : r.continue(); });
    const p = await page(c), cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const play = (mode, level) => p.evaluate(([mode, level]) => { const G = Tabla.create(mode, 1), ts = []; while (G.ph !== 'over' && ts.length < 40) { if (G.ph === 'open') Tabla.begin(G); else if (G.ph === 'roll') G.shut ? Tabla.skip(G, G.turn) : Tabla.roll(G, G.turn); else if (G.ph === 'result') Tabla.next(G); else if (G.stuck) Tabla.done(G, G.turn); else { const t = performance.now(), l = TablaBot.choose(G, level); ts.push(performance.now() - t); for (const [f, d] of l) if (!Tabla.step(G, G.turn, f, d)) throw Error('непозволен ход'); } } ts.sort((a, b) => a - b); return ts.map(Math.round); }, [mode, level]);
    await play('gul', 'mid'); await play('tabla', 'hard'); await p.waitForTimeout(300); assert.equal(asks.length, 0);
    await play('tapa', 'hard'); await p.waitForTimeout(1000); assert.equal(asks.length, 1); assert.equal(await p.evaluate(() => !!window.TablaNets2), !gone);
    for (const mode of ['gul', 'tapa']) { const t = await play(mode, 'hard'); console.log(gone ? 'без втората мрежа' : 'с втората мрежа', mode, 'мисли ms: средно', t[t.length >> 1], 'най-много', t.at(-1)); assert.ok(t.at(-1) < 2500); }
    await c.close();
  }
  assert.deepEqual(errs, []); console.log('без грешки в страницата'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
