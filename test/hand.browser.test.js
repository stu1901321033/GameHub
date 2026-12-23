// Подреждане на картите в ръката с пръст: белот и сантасе. node test/hand.browser.test.js
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', TYPE[f.split('.').pop()] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(8137);
  const br = await chromium.launch({ executablePath: process.env.CHROME || undefined }), errs = [];
  for (const g of ['belot', 'santase']) {
    const c = await br.newContext({ viewport: { width: 360, height: 700 }, hasTouch: true, isMobile: true }), p = await c.newPage(), cdp = await c.newCDPSession(p); p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:8137/#' + g); await p.waitForSelector('#name'); await p.fill('#name', 'Иван'); await p.click('[data-do=solo]');
    const ord = () => p.evaluate(() => [...document.querySelectorAll('.cards [data-x]')].map(e => +e.dataset.x)), at = i => p.evaluate(i => { const r = document.querySelectorAll('.cards .slot')[i].getBoundingClientRect(); return [r.left + 12, r.top + 60]; }, i);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    for (let i = 0; i < 300 && !await p.locator('.cards .can').count(); i++) { await p.evaluate(() => { const b = document.querySelector('.bids [data-x="5"]:not(:disabled)') || document.querySelector('.bids .pass'); (document.querySelector('dialog[open] [data-do=next]') || b)?.click(); }); await p.waitForTimeout(150); }
    const o = await ord(), a = await at(0), b = await at(o.length - 1);
    await touch('touchStart', ...a); for (let i = 1; i <= 8; i++) await touch('touchMove', a[0] + (b[0] - a[0]) * i / 8 + 6, a[1] - 10);
    assert.ok(await p.locator('.carried').count()); await touch('touchEnd'); await p.waitForTimeout(400);
    const n = await ord(); assert.deepEqual(n, [...o.slice(1), o[0]], 'първата карта отива най-вдясно'); assert.equal(await p.locator('.carried').count(), 0);
    await p.click('.sortb'); await p.waitForTimeout(100); assert.deepEqual(await ord(), o, 'сортирай връща реда'); assert.ok(await p.locator('.sortb').isDisabled());
    // Докосването пак играе картата, и веднага след влачене.
    const t = await at(0); await touch('touchStart', ...t); await touch('touchMove', t[0] + 60, t[1]); await touch('touchEnd'); await p.waitForTimeout(250);
    const x = await p.evaluate(() => { const e = document.querySelector('.cards .can'), r = e.getBoundingClientRect(); return [+e.dataset.x, r.left + 10, r.top + 40]; }); await p.touchscreen.tap(x[1], x[2]); await p.waitForTimeout(200);
    if (await p.locator('[data-do=bel]').count()) await p.locator('[data-do=bel]').first().click(); await p.waitForFunction(c => !document.querySelector(`.cards [data-x="${c}"]`), x[0], { timeout: 5000 });
    console.log(g, 'ок'); await c.close();
  }
  await br.close(); srv.close(); assert.deepEqual(errs, []); console.log('без грешки в страницата');
})().catch(e => { console.error(e); process.exit(1); });
