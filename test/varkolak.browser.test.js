// Истински браузъри: сам срещу ботове, двама през WebRTC и двама през „room“ на Claude (проверява и че ролите не изтичат).
// Пускане: npm install && node test/varkolak.browser.test.js   (SHOTS=папка за снимки, CHROME=път до Chrome)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { PeerServer } = require('peer'); const root = path.join(__dirname, '..'), SHOTS = process.env.SHOTS, PORT = 8124, PEER = 9124;
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css' }, FF = path.join(root, 'node_modules/@fontsource-variable');
(async () => {
  http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', MIME[f.split('.').pop()] || 'text/plain'); r.end(fs.readFileSync(f)); }).listen(PORT);
  PeerServer({ port: PEER, host: '127.0.0.1', path: '/' });
  const br = await chromium.launch({ executablePath: process.env.CHROME, args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }), errs = [];
  const ctx = async (vp, init) => {
    const c = await br.newContext({ viewport: vp });
    await c.route('**/peerjs@1.5.4/**', r => r.fulfill({ path: path.join(root, 'node_modules/peerjs/dist/peerjs.min.js'), headers: { 'access-control-allow-origin': '*' }, contentType: 'text/javascript' }));
    await c.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: !fs.existsSync(FF) ? '' : [['Sofia Sans', 'sofia-sans'], ['Sofia Sans Extra Condensed', 'sofia-sans-extra-condensed']].flatMap(([n, d]) => ['cyrillic', 'latin'].map(u => `@font-face{font-family:"${n}";font-weight:1 1000;src:url(data:font/woff2;base64,${fs.readFileSync(`${FF}/${d}/files/${d}-${u}-wght-normal.woff2`).toString('base64')});unicode-range:${u === 'latin' ? 'U+0-FF,U+2000-206F' : 'U+0400-04FF'}}`)).join('') }));
    await c.addInitScript(p => { window.VARKOLAK_SPEED = 6; window.BELOT_PEER = { host: '127.0.0.1', port: p, path: '/', config: { iceServers: [] } }; }, PEER);
    if (init) await c.addInitScript(init); return c;
  };
  const page = async c => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.stack)); await p.goto(`http://localhost:${PORT}/`); await p.click('a[href="#varkolak"].game-tile'); await p.waitForSelector('#name'); return p; };
  const shot = (p, n) => SHOTS && p.waitForTimeout(900).then(() => p.screenshot({ path: `${SHOTS}/${n}.png` }));
  const fits = async (p, w) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ' излиза извън екрана');
  // Играе с първото възможно действие, докато стане условието.
  const auto = async (ps, until, ms = 240000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await until()) return;
      for (const p of ps) await p.evaluate(() => {
        const q = s => document.querySelector(s); let b;
        if ((b = q('dialog[open] [data-do=ready], dialog[open] [data-do=close]'))) return b.click();
        if ((b = q('[data-do=prop].main:not(:disabled)'))) return b.click();
        if ((b = q('[data-do=vote]:not(:disabled), [data-do=go][data-x="1"]:not(:disabled), [data-do=skip]'))) return b.click();
        const c = [...document.querySelectorAll('.hs.can:not(.sel)')]; if (c.length) return c[Math.floor(Math.random() * c.length)].click();
        q('[data-do=ready]:not(:disabled)')?.click();
      }).catch(() => {});
      await ps[0].waitForTimeout(90);
    }
    throw new Error('времето изтече: ' + (await ps[0].innerText('#app')).slice(-300));
  };
  const sky = async (p, s) => (await p.locator(`.play[data-sky=${s}]`).count()) > 0, ended = p => p.locator('.end').isVisible(), phone = { width: 390, height: 780 };

  // ---------- сам ----------
  const c = await ctx(phone), p = await page(c); await shot(p, '1-home'); await fits(p, 'начало');
  await p.click('.top [data-do=roles]'); await shot(p, '2-roles'); await p.click('dialog [data-do=close]');
  await p.fill('#name', 'Иван'); await p.click('[data-do=solo]'); await p.waitForSelector('.lobby'); await shot(p, '3-lobby');
  await p.click('[data-do=deck][data-x=own]'); await shot(p, '4-own'); await p.click('dialog [data-do=close]'); await p.click('[data-do=deck][data-x=classic]');
  for (let i = 0; i < 6; i++) await p.click('[data-do=n][data-x="1"]'); await p.click('[data-do=start]');
  await p.waitForSelector('dialog.card[open]'); await shot(p, '5-card'); await p.click('dialog [data-do=ready]');
  await p.waitForSelector('.play[data-sky=night] .can'); await p.click('.hs.can >> nth=2'); await shot(p, '6-night');
  for (const [w, h] of [[360, 640], [844, 390], [1280, 800]]) { await p.setViewportSize({ width: w, height: h }); await fits(p, w); await shot(p, '6-night' + w); }
  await p.setViewportSize(phone);
  await p.click('.goback'); await p.waitForSelector('.tiles'); await p.click('a[href="#varkolak"].game-tile'); await p.click('[data-do=resume]'); await p.waitForSelector('.goback');
  await auto([p], async () => await sky(p, 'day') || await ended(p)); await p.waitForTimeout(1500); await shot(p, '7-day');
  if (await p.locator('[data-do=say]').count()) {
    await p.fill('#say', '<img src=x onerror=alert(1)>'); await p.press('#say', 'Enter'); await p.getByText('<img src=x onerror=alert(1)>').waitFor(); assert.equal(await p.locator('.log img').count(), 0);
    await p.click('[data-do=say]'); await p.click('.chips [data-do=sayto] >> nth=0'); await shot(p, '8-say'); await p.click('dialog [data-do=sus]');
  }
  for (const [w, h] of [[360, 640], [844, 390], [1280, 800]]) { await p.setViewportSize({ width: w, height: h }); await fits(p, w); await shot(p, '7-day' + w); }
  await p.setViewportSize(phone);
  // Умрял играч не гласува, затова играта може да стигне и до края.
  await auto([p], async () => (await p.locator('[data-do=pass]').count()) > 0 || await ended(p)); await shot(p, '9-vote');
  // Презареждане по средата на играта.
  if (!await ended(p)) { await p.reload(); await p.click('[data-do=resume]'); await p.waitForSelector('.play'); }
  await auto([p], () => ended(p)); await shot(p, '10-end'); await fits(p, 'край'); console.log('ботове ок');
  await p.click('[data-do=again]'); await p.waitForSelector('.lobby'); await c.close();

  // ---------- глутница: двама души и бот ----------
  {
    const ca = await ctx({ width: 360, height: 640 }), cb = await ctx(phone), a = await page(ca), b = await page(cb);
    await a.fill('#name', 'Иван'); await a.click('[data-do=open]'); await a.waitForSelector('.code'); const code = await a.innerText('.code');
    await b.fill('#name', 'Мария'); await b.fill('#code', code); await b.click('[data-do=join]'); await b.waitForSelector('.lobby'); await a.getByText('Мария').waitFor();
    await a.click('[data-do=mayor][data-x="0"]'); await b.getByText('Без карта „Кмет“').waitFor(); await shot(a, 'pack-lobby');
    // Хората и един бот стават върколаци.
    await a.evaluate(() => { const f = Varkolak.create; Varkolak.create = (...x) => { const G = f(...x), o = G.pl; window.GG = G; return G; }; const g = Varkolak.view; Varkolak.view = G => { if (!G.fix) { G.fix = 1; const S = JSON.parse(JSON.stringify(window.SEATS || [])); if (S.length) { const w = [...S.keys()].filter(i => S[i] !== 'bot'); w.push([...S.keys()].find(i => S[i] === 'bot')); const r = G.pl.map(p => p.r), k = r.filter(x => x !== 'varkolak'); G.pl.forEach((p, i) => p.r = w.includes(i) ? 'varkolak' : k.pop() || 'selyanin'); } } return g(G); };
      const sh = Varkolak.shuffle; Varkolak.shuffle = x => { const r = sh(x); if (r[0] && r[0].k) window.SEATS = r.map(s => s.k); return r; }; });
    await a.click('[data-do=start]'); await b.waitForSelector('dialog.card[open]');
    assert.equal(await b.innerText('dialog h2'), 'Върколак'); assert.equal(await b.locator('dialog .pack b').count(), 2); await b.locator('dialog .pack').getByText('Иван').waitFor(); await shot(b, 'pack-card');
    await b.click('dialog [data-do=ready]'); await a.click('dialog [data-do=ready]'); await a.waitForSelector('.play[data-sky=night] .can');
    assert.equal(await a.locator('.hs.mate').count(), 2); assert.equal(await a.locator('.hs.can').count(), 7, 'свой не може да е жертва');
    const pickN = async (p, n) => { await p.click(`.hs.can >> nth=${n}`); await p.click('.two [data-do=prop].main'); };
    await pickN(a, 1); await b.locator('.props').getByText('Иван').waitFor(); await fits(a, 360); await shot(a, 'pack-a'); await shot(b, 'pack-b');
    assert.ok(await a.locator('.play[data-sky=night]').count(), 'един не стига');
    const name = await a.locator('.hs.can .nm').nth(1).innerText();
    await b.locator('.props li', { hasText: name }).locator('.btn.main').click();
    await a.getByText(`Глутницата напада ${name}.`).or(a.getByText('Селото се събужда')).first().waitFor(); await shot(b, 'pack-done');
    await auto([a, b], async () => await sky(a, 'day') || await ended(a)); assert.equal(await a.locator('.hs .mayor').count(), 0, 'без карта Кмет');
    console.log('глутница ок'); await a.close(); await b.close();
  }

  // ---------- двама ----------
  async function pair(tag, init, spy) {
    const ca = await ctx(phone, init), cb = init ? ca : await ctx({ width: 1100, height: 720 }), a = await page(ca), b = await page(cb);
    await a.fill('#name', 'Иван'); await a.click('[data-do=open]'); await a.waitForSelector('.code'); const code = await a.innerText('.code');
    await b.fill('#name', 'Мария'); await b.fill('#code', code); await b.click('[data-do=join]'); await b.waitForSelector('.lobby'); await a.getByText('Мария').waitFor(); await shot(a, tag + '-lobby');
    await a.click('[data-do=start]'); await b.waitForSelector('dialog.card[open]');
    const role = await b.innerText('dialog h2'); if (spy) await spy(a, b);
    await b.click('dialog [data-do=ready]'); await a.click('dialog [data-do=ready]'); await a.waitForSelector('.play[data-sky=night]');
    // Гостът презарежда и си връща ролята; после домакинът презарежда и продължава.
    await b.reload(); await b.click('[data-do=accept]'); await b.waitForSelector('.play'); await b.click('[data-do=card]'); assert.equal(await b.innerText('dialog h2'), role); await b.click('dialog [data-do=close]');
    await auto([a, b], async () => await sky(a, 'day') || await ended(a)); await shot(b, tag + '-desk');
    if (!await ended(a)) { await a.reload(); await a.click('[data-do=resume]'); await a.waitForSelector('.play', { timeout: 60000 }); }
    await auto([a, b], async () => await ended(a) && await ended(b));
    assert.equal(await a.innerText('.end h1'), await b.innerText('.end h1')); console.log(tag, 'ок', code, await a.innerText('.end h1'));
    // Още една: гостът я иска, домакинът я пуска, и двамата веднага имат нова роля.
    await b.click('[data-do=more]'); await a.getByText('иска още една').waitFor(); await a.click('[data-do=more]'); await b.waitForSelector('dialog.card[open]'); await a.waitForSelector('dialog.card[open]');
    if (init) assert.ok(await a.evaluate(() => window.maxB) < 4096); await a.close(); await b.close();
  }
  await pair('webrtc');
  await pair('room', () => {
    const ch = new BroadcastChannel('room'), me = Math.random().toString(36).slice(2), P = new Map([[me, { peer: me, kind: 'viewer', sameTab: true, presence: {} }]]), L = [];
    window.P = P; const fire = () => L.forEach(f => f({ peers: [...P.values()] })), say = () => ch.postMessage({ id: me, p: P.get(me).presence });
    ch.onmessage = ({ data: d }) => { if (d.bye) P.delete(d.id); else { const nu = !P.has(d.id); P.set(d.id, { peer: d.id, kind: 'viewer', sameTab: false, presence: d.p }); if (nu) say(); } fire(); };
    addEventListener('pagehide', () => ch.postMessage({ id: me, bye: 1 }));
    const room = { onPeers(f) { L.push(f); setTimeout(fire); return () => L.splice(L.indexOf(f), 1); }, async presence(x) {
      const m = JSON.parse(JSON.stringify({ ...P.get(me).presence, ...x })); for (const k in m) if (m[k] === null) delete m[k];
      const n = new TextEncoder().encode(JSON.stringify(m)).length; if (n > 4096) throw setTimeout(() => { throw new Error('над 4 KB: ' + n); });
      window.maxB = Math.max(window.maxB || 0, n); P.set(me, { ...P.get(me), presence: m }); say(); fire(); } };
    window.claude = { use: async n => n === 'room' ? room : null }; setTimeout(say);
  }, async (a, b) => {
    const st = await b.evaluate(() => [...window.P.values()].find(x => x.presence.host).presence.st);
    assert.ok(st.sec && st.hk); assert.equal(st.me, undefined); assert.ok(st.G.pl.every(x => !x.r), 'ролите не се виждат в общото състояние');
  });
  assert.deepEqual(errs, []); console.log('без грешки в страницата'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
