// Нивото „Майстори“ в истински браузър: тегли се чак при избор, играе, а при блокиран файл играе силният. node test/belot.top.test.js
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', wasm: 'application/wasm' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', TYPE[f.split('.').pop()] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(8139);
  const br = await chromium.launch({ executablePath: process.env.CHROME || undefined }), errs = [];
  for (const block of [false, true]) {
    const c = await br.newContext({ viewport: { width: 360, height: 700 }, serviceWorkers: 'block' }), p = await c.newPage(), got = []; p.on('pageerror', e => errs.push(e.message)); c.on('request', r => got.push(r.url()));
    if (block) await c.route('**/top/nets.bin', r => r.abort());
    await p.goto('http://localhost:8139/#belot'); await p.fill('#name', 'Иван'); await p.waitForFunction(() => window.BelotNet && BelotNet.ready); assert.ok(!got.some(u => u.includes('/top/')), 'не се тегли преди избора');
    await p.click('[data-do=level][data-x=top]'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (!block) await p.screenshot({ path: '/tmp/top.png', fullPage: true });
    if (!block) await p.waitForFunction(() => BelotTop.up, null, { timeout: 30000 });
    await p.evaluate(() => { window.used = [0, 0]; const f = BelotTop.card; BelotTop.card = (G, s, L) => { const r = f(G, s, L); r.then(x => used[x == null ? 1 : 0]++); return r; }; });
    await p.click('[data-do=solo]'); const n = () => p.evaluate(() => used[0] + used[1]), t0 = Date.now();
    while (await n() < 16 && Date.now() - t0 < 120000) { await p.evaluate(() => { const b = document.querySelector('dialog[open] [data-do=next]') || document.querySelector('.bids .pass') || document.querySelector('[data-do=bel], [data-do=annall], .askb button') || document.querySelector('.cards .can'); b && b.click(); }); await p.waitForTimeout(120); }
    const used = await p.evaluate(() => used); console.log(block ? 'блокиран' : 'нормално', 'ходове от Майстори и от силния:', used); assert.ok(used[0] + used[1] >= 16); assert.ok(block ? used[0] === 0 || used[1] > 0 : used[1] === 0); await c.close();
  }
  await br.close(); srv.close(); assert.deepEqual(errs, []); console.log('без грешки в страницата');
})().catch(e => { console.error(e); process.exit(1); });
