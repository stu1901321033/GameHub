// Всички игри заедно: превключване между тях и затваряне на маса.
// Пускане: node test/hub.browser.test.js (иска npm install и Chrome).
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { PeerServer } = require('peer'), { Aedes } = require('aedes'), { WebSocketServer, createWebSocketStream } = require('ws'); const root = path.join(__dirname, '..'), SHOTS = process.env.SHOTS;
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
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
  console.log('превключване ок'); await c.close();
  // Домакинът затваря масата, преди да е почнала играта: гостът разбира.
  const NOP2P = () => { window.BELOT_PEER = { host: '127.0.0.1', port: 9127, path: '/', config: { iceServers: [], iceTransportPolicy: 'relay' } }; window.NET_RELAY = ['ws://127.0.0.1:9128']; };
  for (const [how, init] of [['директно', undefined], ['през сървър', NOP2P]]) for (const id of IDS) {
    const w0 = wire;
    const a = await page(await ctx(phone, init), '#' + id), b = await page(await ctx(phone, init), '');
    await a.waitForSelector('#name'); await a.fill('#name', 'Иван'); await a.click('[data-do=open]'); await a.waitForSelector('.code'); const code = (await a.innerText('.code')).trim();
    await b.goto('http://localhost:8127/#' + id + '-' + code); await b.waitForSelector('#name'); await b.fill('#name', 'Мария'); await b.click('[data-do=accept],[data-do=join]');
    await a.getByText('Мария').first().waitFor(); await b.waitForTimeout(300);
    if (init) {
      // Мрежа без директна връзка: играта започва, ходовете минават, гостът презарежда и се връща.
      assert.ok(wire > w0 + 2, 'не мина през сървъра'); await a.click('[data-do=start]'); await b.waitForFunction(() => !/ще започне/.test(document.querySelector('#app').innerText), null, { timeout: 15000 });
      await b.reload(); await b.waitForSelector('#name'); await b.click('[data-do=accept],[data-do=join]'); await b.waitForFunction(() => !document.querySelector('#name') && !document.querySelector('.home'), null, { timeout: 30000 }); await b.waitForTimeout(500);
      if (await a.locator('dialog[open] [data-do=close]').count()) await a.locator('dialog[open] [data-do=close]').first().click();
    }
    if (init) { await a.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) d.close(); }); await a.evaluate(() => { if (location.hash.length > 1) location.hash = ''; }); await a.waitForTimeout(200); } else await a.locator('[data-do=leave],[data-do=ask]').first().click(); await a.waitForTimeout(100); const q = a.locator('dialog[open] [data-do=leave]'); if (await q.count()) await q.click();
    await b.getByText('Домакинът затвори масата').waitFor({ timeout: 8000 }); await b.waitForSelector('#name');
    console.log(how, id, 'ок'); await a.context().close(); await b.context().close();
  }
  assert.deepEqual(errs, []); console.log('без грешки в страницата'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
