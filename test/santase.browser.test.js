// Сантасе в истински браузъри, с истински WebRTC и местен PeerJS сървър.
// Пускане: node test/santase.browser.test.js (иска npm install и Chrome).
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { PeerServer } = require('peer'); const root = path.join(__dirname, '..'), SHOTS = process.env.SHOTS;
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', mp3: 'audio/mpeg' };
const FF = path.join(root, 'node_modules/@fontsource-variable');
(async () => {
  const web = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', MIME[f.split('.').pop()] || 'text/plain'); r.end(fs.readFileSync(f)); }).listen(8126);
  PeerServer({ port: 9126, host: '127.0.0.1', path: '/' });
  const br = await chromium.launch({ executablePath: process.env.CHROME, args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const errs = [];
  const ctx = async (vp, init) => {
    const c = await br.newContext({ viewport: vp, deviceScaleFactor: 1 });
    await c.route('**/peerjs@1.5.4/**', r => r.fulfill({ path: path.join(root, 'node_modules/peerjs/dist/peerjs.min.js'), headers: { 'access-control-allow-origin': '*' }, contentType: 'text/javascript' }));
    await c.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: !fs.existsSync(FF) ? '' : [['Sofia Sans', 'sofia-sans'], ['Sofia Sans Extra Condensed', 'sofia-sans-extra-condensed']].flatMap(([n, d]) => ['cyrillic', 'latin'].map(u => `@font-face{font-family:"${n}";font-weight:1 1000;src:url(data:font/woff2;base64,${fs.readFileSync(`${FF}/${d}/files/${d}-${u}-wght-normal.woff2`).toString('base64')});unicode-range:${u === 'latin' ? 'U+0-FF,U+2000-206F' : 'U+0400-04FF'}}`)).join('') }));
    await c.addInitScript(() => { window.BELOT_PEER = { host: '127.0.0.1', port: 9126, path: '/', config: { iceServers: [] } }; });
    if (init) await c.addInitScript(init);
    // Паузите на ботовете се ускоряват, за да не чака тестът.
    await c.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms >= 700 && ms <= 1700 ? ms / 10 : ms, ...a); });
    return c;
  };
  const page = async (c, at = '#santase') => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:8126/' + at); if (at) await p.waitForSelector('#name'); return p; };
  const shot = (p, n) => SHOTS && p.waitForTimeout(450).then(() => p.screenshot({ path: `${SHOTS}/${n}.png` }));
  const auto = async (ps, until, ms = 200000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await until()) return;
      for (const p of ps) await p.evaluate(() => {
        const q = s => document.querySelector(s); if (q('dialog[open]')) return q('dialog[open] [data-do=next]')?.click();
        (q('[data-do=swap]') || q('.cards .can'))?.click();
      }).catch(() => {});
      await ps[0].waitForTimeout(60);
    }
    throw new Error('времето изтече');
  };
  const res = p => p.locator('dialog[open] .stat').isVisible(), over = p => p.locator('dialog[open] [data-do=leave]').isVisible(), phone = { width: 390, height: 780 };
  const fits = async p => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.cards .card,.acts button,.tal')].every(e => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; })));
  const room = () => {
    const ch = new BroadcastChannel('room'), me = Math.random().toString(36).slice(2), P = new Map([[me, { peer: me, kind: 'viewer', sameTab: true, presence: {} }]]), L = [];
    const fire = () => L.forEach(f => f({ peers: [...P.values()] })), say = () => ch.postMessage({ id: me, p: P.get(me).presence });
    ch.onmessage = ({ data: d }) => { if (d.bye) P.delete(d.id); else { const nu = !P.has(d.id); P.set(d.id, { peer: d.id, kind: 'viewer', sameTab: false, presence: d.p }); if (nu) say(); } fire(); };
    addEventListener('pagehide', () => ch.postMessage({ id: me, bye: 1 }));
    const room = { onPeers(f) { L.push(f); setTimeout(fire); return () => L.splice(L.indexOf(f), 1); }, async presence(x) {
      const m = JSON.parse(JSON.stringify({ ...P.get(me).presence, ...x })); for (const k in m) if (m[k] === null) delete m[k];
      const n = new TextEncoder().encode(JSON.stringify(m)).length; if (n > 4096) throw setTimeout(() => { throw new Error('над 4 KB: ' + n); });
      window.maxB = Math.max(window.maxB || 0, n); P.set(me, { ...P.get(me), presence: m }); say(); fire(); } };
    window.claude = { use: async n => n === 'room' ? room : null }; setTimeout(say);
  };
  // Звуците се чуват и срещу бот: карта, взета ръка, моят ред.
  { const c = await ctx(phone); await c.addInitScript(() => { window.HEARD = []; const f = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (t, o, d) { HEARD.push(+o.toFixed(2)); return f.call(this, t, o, d); }; });
    const p = await page(c); await p.click('[data-do=solo]'); await auto([p], async () => p.evaluate(() => new Set(HEARD).size === 3)); assert.ok(await p.evaluate(() => HEARD.filter(x => x === .11).length > 1)); console.log('звуци ок'); await c.close(); }
  // С бот: цяла игра до 11, с презареждане по средата.
  const c = await ctx(phone), p = await page(c, ''); await p.click('a[href="#santase"]'); await p.waitForSelector('#name'); await shot(p, 'home');
  await p.fill('#name', 'Иван'); await p.click('[data-do=solo]'); await p.waitForSelector('.can', { timeout: 20000 }); await shot(p, 'start');
  await auto([p], async () => (await p.locator('.tr').count()) === 1 && (await p.locator('.can').count()) > 0 && (await p.locator('.slot').count()) > 0); await shot(p, 'play');
  for (const [w, h] of [[360, 640], [844, 390], [1280, 800]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(350); await fits(p); await shot(p, 'w' + w); }
  await p.setViewportSize(phone);
  await p.click('.goback'); await p.waitForSelector('.tiles'); await p.click('a[href="#santase"].game-tile'); await p.click('[data-do=resume]'); await p.waitForSelector('.goback');
  await auto([p], async () => await p.locator('[data-do=close66]').isVisible() || await res(p));
  if (!await res(p)) { await shot(p, 'canclose'); await p.click('[data-do=close66]'); await shot(p, 'ask'); await p.click('[data-do=yes66]'); await p.waitForSelector('.tal.shut'); await shot(p, 'closed'); }
  await p.reload(); await p.waitForSelector('#name'); await p.click('[data-do=resume]');
  await auto([p], () => res(p)); await shot(p, 'result'); await auto([p], () => over(p)); await shot(p, 'over'); console.log('бот ок'); await c.close();

  async function pair(tag, init) {
    const ca = await ctx(phone, init), cb = init ? ca : await ctx({ width: 1100, height: 720 }), a = await page(ca), b = await page(cb);
    await a.fill('#name', 'Иван'); await a.click('[data-do=open]'); await a.waitForSelector('.code'); const code = await a.innerText('.code');
    await b.goto('http://localhost:8126/#santase-' + code); await b.waitForSelector('[data-do=accept]'); await b.fill('#name', 'Мария'); await b.click('[data-do=accept]');
    await b.waitForSelector('.seat.me'); await a.getByText('Мария').waitFor(); await shot(a, tag + '-lobby');
    await a.click('[data-do=start]'); await b.waitForSelector('.game'); await shot(b, tag + '-desk');
    await auto([a, b], async () => await res(a) && await res(b));
    const sc = x => x.locator('dialog .stat b').innerText(), rev = s => s.split(' : ').reverse().join(' : '); assert.equal(await sc(a), rev(await sc(b)));
    await b.reload(); await b.waitForSelector('#name'); await b.click('[data-do=accept]'); await b.waitForSelector('.game');
    await auto([a, b], async () => !(await res(a)));
    await a.reload(); await a.waitForSelector('#name'); await a.click('[data-do=resume]'); await a.waitForSelector('.game', { timeout: 60000 }); await a.waitForFunction(() => !document.querySelector('.who.off'), null, { timeout: 60000 });
    await auto([a, b], async () => await a.locator('dialog[open] [data-do=again]').isVisible() && await over(b)); assert.equal(await sc(a), rev(await sc(b))); await shot(b, tag + '-over');
    await a.click('[data-do=leave]'); await b.getByText('Домакинът затвори масата').waitFor({ timeout: 8000 });
    console.log(tag, 'ок', code); await a.close(); await b.close();
  }
  await pair('webrtc'); await pair('room', room);
  // ---------- бързи копчета върху играта: включват и изключват с едно докосване, без меню ----------
  {
    const qc = await ctx({ width: 360, height: 640 }), q = await page(qc); await q.click('[data-do=solo]'); await q.waitForSelector('.game'); await q.waitForTimeout(1500);
    const on = k => q.getAttribute(`.game .tg[data-do=${k}]`, 'aria-pressed'), tap = k => q.click(`.game .tg[data-do=${k}]`);
    for (const k of ['sound']) {
      const was = await on(k); await tap(k); assert.notEqual(await on(k), was, k); assert.equal(await q.evaluate(k => localStorage['santase.' + k], k), String(was !== 'true'));
      assert.equal(await q.locator('dialog[open]').count(), 0); await tap(k); assert.equal(await on(k), was);
    }
    for (const [w, h] of [[360, 640], [667, 375], [1280, 800]]) {
      await q.setViewportSize({ width: w, height: h }); await q.waitForTimeout(100);
      assert.deepEqual(await q.evaluate(() => [...document.querySelectorAll('.game .tg')].filter(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width < 44 || r.height < 44 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || !b.contains(e); }).map(b => b.dataset.do)), [], `копчетата при ${w}`);
      await shot(q, 'tog' + w);
    }
    await qc.close(); console.log('бързи копчета ок');
  }
  assert.deepEqual(errs, []); console.log('без грешки в страницата'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
