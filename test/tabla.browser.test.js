// Истински браузъри, истински WebRTC и местен PeerJS сървър. Пускане: node test/tabla.browser.test.js (иска npm install и Chrome).
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { PeerServer } = require('peer'); const root = path.join(__dirname, '..'), SHOTS = process.env.SHOTS;
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css' }, FF = path.join(root, 'node_modules/@fontsource-variable');
(async () => {
  http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', MIME[f.split('.').pop()] || 'text/plain'); r.end(fs.readFileSync(f)); }).listen(8124);
  PeerServer({ port: 9124, host: '127.0.0.1', path: '/' });
  const br = await chromium.launch({ executablePath: process.env.CHROME, args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }), errs = [];
  const ctx = async (vp, init) => {
    const c = await br.newContext({ viewport: vp });
    await c.route('**/peerjs@1.5.4/**', r => r.fulfill({ path: path.join(root, 'node_modules/peerjs/dist/peerjs.min.js'), headers: { 'access-control-allow-origin': '*' }, contentType: 'text/javascript' }));
    await c.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: !fs.existsSync(FF) ? '' : [['Sofia Sans', 'sofia-sans'], ['Sofia Sans Extra Condensed', 'sofia-sans-extra-condensed']].flatMap(([n, d]) => ['cyrillic', 'latin'].map(u => `@font-face{font-family:"${n}";font-weight:1 1000;src:url(data:font/woff2;base64,${fs.readFileSync(`${FF}/${d}/files/${d}-${u}-wght-normal.woff2`).toString('base64')});unicode-range:${u === 'latin' ? 'U+0-FF,U+2000-206F' : 'U+0400-04FF'}}`)).join('') }));
    // Паузите на ботовете се ускоряват, за да не чака тестът.
    await c.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms >= 500 && ms <= 2200 ? ms / 12 : ms, ...a); });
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
  assert.deepEqual(errs, []); console.log('без грешки в страницата'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
