// Всички игри заедно: превключване между тях и затваряне на маса.
// Пускане: node test/hub.browser.test.js (иска npm install и Chrome).
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { PeerServer } = require('peer'), { Aedes } = require('aedes'), { WebSocketServer, createWebSocketStream } = require('ws'); const root = path.join(__dirname, '..'), SHOTS = process.env.SHOTS;
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/manifest+json' };
const FF = path.join(root, 'node_modules/@fontsource-variable');
(async () => {
  const web = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', MIME[f.split('.').pop()] || 'text/plain'); r.end(fs.readFileSync(f)); }).listen(8127);
  PeerServer({ port: 9127, host: '127.0.0.1', path: '/' });
  const mq = await Aedes.createBroker(); let wire = 0; new WebSocketServer({ port: 9128, host: '127.0.0.1' }).on('connection', s => mq.handle(createWebSocketStream(s)));
  mq.on('publish', p => { if (p.topic.startsWith('igroteka/')) { wire++; assert.ok(!/Иван|Мария|seats/.test(p.payload.toString()), 'нешифровано съобщение'); } });
  const br = await chromium.launch({ executablePath: process.env.CHROME, args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const errs = [];
  const ctx = async (vp, init) => {
    const c = await br.newContext({ viewport: vp, deviceScaleFactor: 1 });
    await c.route('**/peerjs@1.5.4/**', r => r.fulfill({ path: path.join(root, 'node_modules/peerjs/dist/peerjs.min.js'), headers: { 'access-control-allow-origin': '*' }, contentType: 'text/javascript' }));
    await c.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: !fs.existsSync(FF) ? '' : [['Sofia Sans', 'sofia-sans'], ['Sofia Sans Extra Condensed', 'sofia-sans-extra-condensed']].flatMap(([n, d]) => ['cyrillic', 'latin'].map(u => `@font-face{font-family:"${n}";font-weight:1 1000;src:url(data:font/woff2;base64,${fs.readFileSync(`${FF}/${d}/files/${d}-${u}-wght-normal.woff2`).toString('base64')});unicode-range:${u === 'latin' ? 'U+0-FF,U+2000-206F' : 'U+0400-04FF'}}`)).join('') }));
    await c.addInitScript(() => { window.BELOT_PEER = { host: '127.0.0.1', port: 9127, path: '/', config: { iceServers: [] } }; });
    if (init) await c.addInitScript(init);
    // Паузите на ботовете се ускоряват, за да не чака тестът.
    await c.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms >= 700 && ms <= 1700 ? ms / 10 : ms, ...a); });
    return c;
  };
  const page = async (c, at = '') => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:8127/' + at); if (at) await p.waitForSelector('#name'); return p; };
  const shot = (p, n) => SHOTS && p.waitForTimeout(450).then(() => p.screenshot({ path: `${SHOTS}/${n}.png` }));
  const IDS = ['belot', 'varkolak', 'tabla', 'santase', 'shah'], phone = { width: 360, height: 640 };
  const c = await ctx(phone), p = await page(c, ''); await shot(p, 'hub'); const looks = {};
  assert.equal(await p.locator('a.game-tile').count(), IDS.length); assert.equal(await p.locator('.soon').count(), 0);
  // Два пъти подред през всички: стиловете на едната не бива да остават в другата.
  for (const round of [0, 1]) for (const id of IDS) {
    await p.click(`a[href="#${id}"].game-tile`); await p.waitForSelector('#name'); await p.waitForTimeout(150);
    const look = await p.evaluate(() => { const s = e => { const c = getComputedStyle(e); return [c.color, c.backgroundColor, c.fontSize, c.padding, e.getBoundingClientRect().width].join(); }; return [document.body.className, s(document.body), s(document.querySelector('h1')), ...[...document.querySelectorAll('#app .btn')].map(s)].join('|'); });
    if (round) assert.equal(look, looks[id], id); else looks[id] = look;
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id);
    await p.click('text=Всички игри'); await p.waitForSelector('.tiles');
  }
  console.log('превключване ок');
  // Един прякор за всички игри: от главната влиза в игрите, от игра се връща на главната, пази се след презареждане.
  await p.fill('#nick', 'Котарака'); await shot(p, 'nick');
  for (const id of IDS) { await p.click(`a[href="#${id}"].game-tile`); await p.waitForSelector('#name'); assert.equal(await p.inputValue('#name'), 'Котарака', id); await p.fill('#name', 'Дядо ' + id); await p.click('text=Всички игри'); await p.waitForSelector('.tiles'); assert.equal(await p.inputValue('#nick'), 'Дядо ' + id); await p.fill('#nick', 'Котарака'); }
  await p.fill('#nick', '"><b>х'); await p.reload(); assert.equal(await p.inputValue('#nick'), '"><b>х');
  await p.evaluate(() => { localStorage.removeItem('gamehub.nick'); localStorage.setItem('shah.name', '"Стар"'); }); await p.reload(); assert.equal(await p.inputValue('#nick'), 'Стар');
  await c.close();
  // Двама с един и същ прякор: вторият получава номер, а след презареждане пак е същият.
  for (const id of IDS) {
    const a = await page(await ctx(phone), '#' + id), b = await page(await ctx(phone), ''); await a.waitForSelector('#name'); await a.fill('#name', 'Вълчо'); await a.click('[data-do=open]'); await a.waitForSelector('.code'); const code = (await a.innerText('.code')).trim();
    await b.goto('http://localhost:8127/#' + id + '-' + code); await b.waitForSelector('[data-do=accept]'); await b.fill('#name', 'Вълчо'); await b.click('[data-do=accept]'); await a.getByText('Вълчо 2').first().waitFor();
    await b.reload(); await b.waitForSelector('[data-do=accept]'); await b.click('[data-do=accept]'); await b.getByText('Вълчо 2').first().waitFor(); await a.waitForTimeout(500); assert.equal(await a.getByText('Вълчо 3').count(), 0);
    // Чат и фрази между двама души; спамът се спира и при домакина, а HTML остава текст.
    if (id !== 'varkolak') {
      await a.click('[data-do=start]'); await b.waitForSelector('.talkb'); await b.waitForTimeout(400); await b.evaluate(() => document.querySelector('dialog[open] [data-do=close]')?.click());
      await b.click('.talkb.chat'); assert.equal(await b.evaluate(() => document.activeElement.id), ''); assert.equal(await b.locator('dialog[open]').count(), 0); await b.fill('#talk-in', 'Здрасти <b>x'); await b.press('#talk-in', 'Enter'); await a.locator('.talk-feed p', { hasText: 'Здрасти' }).waitFor({ timeout: 6000 }); assert.equal(await a.locator('.talk-feed b').count(), 1); await shot(a, id + '-chat'); await shot(b, id + '-chat-dlg');
      await b.fill('#talk-in', 'второ'); await b.press('#talk-in', 'Enter'); await b.getByText('Не толкова бързо').waitFor(); assert.equal(await b.inputValue('#talk-in'), 'второ');
      await a.waitForSelector('.talk-new'); await b.waitForTimeout(2300); await b.click('.talkb.phr'); await shot(b, id + '-phr'); await b.click('[data-talk=phr][data-x="1"]'); await a.click('.talkb.chat'); await a.locator('#talk-log', { hasText: 'Добра игра!' }).waitFor({ timeout: 6000 }); await a.click('[data-talk=close]');
      assert.deepEqual(await a.evaluate(() => { const m = {}, r = []; for (let i = 0; i < 9; i++) r.push(Talk.gate(m, 'т' + i, 1e6 + i * 2100) > 0 ? 0 : 1); return r; }), [1, 1, 1, 1, 1, 0, 0, 0, 0]);
    }
    await a.context().close(); await b.context().close();
  }
  console.log('прякори ок');
  // Домакинът затваря масата, преди да е почнала играта: гостът разбира.
  const NOP2P = () => { window.BELOT_PEER = { host: '127.0.0.1', port: 9127, path: '/', config: { iceServers: [], iceTransportPolicy: 'relay' } }; window.NET_RELAY = ['ws://127.0.0.1:9128']; };
  for (const [how, init] of [['директно', undefined], ['през сървър', NOP2P]]) for (const id of IDS) {
    const w0 = wire;
    const a = await page(await ctx(phone, init), '#' + id), b = await page(await ctx(phone, init), '');
    await a.waitForSelector('#name'); await a.fill('#name', 'Иван'); await a.click('[data-do=open]'); await a.waitForSelector('.code'); const code = (await a.innerText('.code')).trim();
    await b.goto('http://localhost:8127/#' + id + '-' + code); await b.waitForSelector('[data-do=accept]'); assert.equal((await b.innerText('.code')).trim(), code); await b.fill('#name', 'Мария'); await b.click('[data-do=accept]');
    await a.getByText('Мария').first().waitFor(); await b.waitForTimeout(300);
    if (init) {
      // Мрежа без директна връзка: играта започва, ходовете минават, гостът презарежда и се връща.
      assert.ok(wire > w0 + 2, 'не мина през сървъра'); await a.click('[data-do=start]'); await b.waitForFunction(() => !/ще започне/.test(document.querySelector('#app').innerText), null, { timeout: 15000 });
      await b.reload(); await b.waitForSelector('[data-do=accept]'); await b.click('[data-do=accept]'); await b.waitForFunction(() => !document.querySelector('#name') && !document.querySelector('.home'), null, { timeout: 30000 }); await b.waitForTimeout(500);
      if (await a.locator('dialog[open] [data-do=close]').count()) await a.locator('dialog[open] [data-do=close]').first().click();
    }
    if (init) { await a.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) d.close(); }); await a.evaluate(() => { if (location.hash.length > 1) location.hash = ''; }); await a.waitForTimeout(200); } else await a.locator('[data-do=leave],[data-do=ask]').first().click(); await a.waitForTimeout(100); const q = a.locator('dialog[open] [data-do=leave]'); if (await q.count()) await q.click();
    await b.getByText('Домакинът затвори масата').waitFor({ timeout: 8000 }); await b.waitForSelector('#name');
    console.log(how, id, 'ок'); await a.context().close(); await b.context().close();
  }
  // Злонамерен домакин: подменя имена, код и резултати с HTML. При госта не бива да се изпълни нищо.
  const EVIL = () => { const H = Net.host, X = '"><img src=x onerror="window.pwn=1">', bad = (o, k) => Array.isArray(o) ? o.map(x => bad(x, k)) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([q, v]) => [q, bad(v, q)])) : ['n', 'code', 'sc', 'hang', 'pts', 'left', 'tc', 'min', 'raw', 'target'].includes(k) && (k !== 'n' || typeof o === 'string') && k !== 'left' ? X : o;
    Net.host = async (c, cb) => { const n = await H(c, cb); return { ...n, publish: f => n.publish(p => bad(f(p))) }; }; };
  for (const id of IDS) {
    const a = await page(await ctx(phone), '#' + id), b = await page(await ctx(phone), ''), quiet = errs.length;
    await a.waitForSelector('#name'); await a.evaluate(EVIL); await a.click('[data-do=open]'); await a.waitForSelector('.code'); const code = (await a.innerText('.code')).trim();
    await b.goto('http://localhost:8127/#' + id + '-' + code); await b.waitForSelector('[data-do=accept]'); await b.click('[data-do=accept]'); await b.waitForTimeout(900); const L = await b.locator('.lobby').count();
    await a.click('[data-do=start]').catch(() => {}); await b.waitForTimeout(900);
    assert.equal(await b.evaluate(() => window.pwn), undefined, id); assert.equal(await b.locator('#app img, dialog img').count(), 0, id); assert.ok(L, id + ': гостът не видя масата'); errs.length = quiet;
    await a.context().close(); await b.context().close();
  }
  console.log('злонамерен домакин ок');
  // Без интернет: след едно отваряне игрите тръгват от запазеното.
  { const c = await ctx(phone, () => { window.HUB_SW = 1; }), p = await page(c, ''); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(6500);
    await c.setOffline(true); await p.goto('http://localhost:8127/#santase'); await p.reload(); await p.waitForSelector('#name');
    for (const id of IDS) { await p.click('text=Всички игри'); await p.waitForSelector('.tiles'); await p.click(`a[href="#${id}"].game-tile`); await p.waitForSelector('#name', { timeout: 8000 }); }
    await p.click('text=Всички игри'); await p.click('a[href="#belot"].game-tile'); await p.click('[data-do=solo]'); await p.waitForSelector('.game'); await p.reload(); await p.goto('http://localhost:8127/#'); await p.waitForSelector('.tiles'); assert.equal(await p.locator('a[href="#belot"] .go').innerText(), 'Продължи');
    console.log('без интернет ок'); await c.close(); }
  assert.deepEqual(errs, []); console.log('без грешки в страницата'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
