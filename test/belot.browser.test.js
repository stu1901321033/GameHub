// Истински браузъри, истински WebRTC и местен PeerJS сървър: двама играчи и два бота.
// Пускане: npm run test:browser (иска playwright и Chrome).
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { PeerServer } = require('peer'); const root = path.join(__dirname, '..'), SHOTS = process.env.SHOTS;
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', mp3: 'audio/mpeg' };
const FF = path.join(root, 'node_modules/@fontsource-variable');
(async () => {
  const web = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', MIME[f.split('.').pop()] || 'text/plain'); r.end(fs.readFileSync(f)); }).listen(8123);
  PeerServer({ port: 9123, host: '127.0.0.1', path: '/' });
  const br = await chromium.launch({ executablePath: process.env.CHROME, args: ['--disable-features=WebRtcHideLocalIpsWithMdns', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const ctx = async (vp, init) => {
    const c = await br.newContext({ viewport: vp, deviceScaleFactor: 1 });
    await c.route('**/peerjs@1.5.4/**', r => r.fulfill({ path: path.join(root, 'node_modules/peerjs/dist/peerjs.min.js'), headers: { 'access-control-allow-origin': '*' }, contentType: 'text/javascript' }));
    await c.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: !fs.existsSync(FF) ? '' : [['Sofia Sans', 'sofia-sans'], ['Sofia Sans Extra Condensed', 'sofia-sans-extra-condensed']].flatMap(([n, d]) => ['cyrillic', 'latin'].map(u => `@font-face{font-family:"${n}";font-weight:1 1000;src:url(data:font/woff2;base64,${fs.readFileSync(`${FF}/${d}/files/${d}-${u}-wght-normal.woff2`).toString('base64')});unicode-range:${u === 'latin' ? 'U+0-FF,U+2000-206F' : 'U+0400-04FF'}}`)).join('') }));
    await c.addInitScript(() => { window.BELOT_PEER = { host: '127.0.0.1', port: 9123, path: '/', config: { iceServers: [] } }; });
    if (init) await c.addInitScript(init);
    // Паузите на ботовете се ускоряват, за да не чака тестът.
    await c.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms >= 700 && ms <= 1700 ? ms / 10 : ms, ...a); });
    return c;
  };
  const page = async (c, at = '#belot') => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:8123/' + at); if (at) await p.waitForSelector('#name'); return p; };
  const shot = (p, n) => SHOTS && p.waitForTimeout(450).then(() => p.screenshot({ path: `${SHOTS}/${n}.png` }));
  // Играе с първото позволено действие, докато стане условието.
  const auto = async (ps, until, ms = 200000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await until()) return;
      for (const p of ps) await p.evaluate(() => {
        const d = document.querySelector('dialog[open] [data-do=next]'); if (d) return d.click();
        const b = document.querySelector('.bids'); if (b) return (b.querySelector('[data-do=bid]:not(:disabled)[data-x="5"]') || b.querySelector('.pass')).click();
        (document.querySelector('[data-do=bel]') || document.querySelector('.cards .can'))?.click();
      }).catch(() => {});
      await ps[0].waitForTimeout(120);
    }
    throw new Error('времето изтече');
  };
  const dlgOpen = p => p.locator('dialog[open] table').isVisible();
  const phone = { width: 390, height: 780 };
  async function pair(tag, init) {
    const ca = await ctx(phone, init), cb = init ? ca : await ctx({ width: 1100, height: 720 });
    const a = await page(ca), b = await page(cb);
    await a.fill('#name', 'Иван'); await a.click('[data-do=open]'); await a.waitForSelector('.code');
    const code = await a.innerText('.code');
    await b.goto('http://localhost:8123/#belot-' + code); await b.waitForSelector('[data-do=accept]'); assert.equal(await b.innerText('.code'), code); await shot(b, tag + '-invite');
    await b.fill('#name', 'Мария'); await b.click('[data-do=accept]');
    await b.waitForSelector('.seat.me'); await a.getByText('Мария').waitFor();
    await b.click('.seat.free'); await shot(a, tag + '-lobby');
    await a.click('[data-do=start]'); await b.waitForSelector('.game'); await shot(b, tag + '-desk');
    // Реплика от госта стига до домакина.
    await b.click('.talkb.phr'); await shot(b, tag + '-chat'); await b.click('[data-talk=phr][data-x="5"]');
    await a.locator('.say.chat', { hasText: 'Наздраве!' }).waitFor({ timeout: 4000 }); await shot(a, tag + '-say');
    if (!init) {
      // Никой не играе: броячът се появява, после ходът се изиграва сам.
      await a.waitForFunction(() => /\d+ сек/.test(document.querySelector('#tick')?.textContent), null, { timeout: 100000 }); await shot(a, tag + '-tick');
      const v = await a.innerText('.msg'); await a.waitForFunction(o => !document.querySelector('#tick')?.textContent, v, { timeout: 30000 });
    }
    await auto([a, b], async () => await dlgOpen(a) && await dlgOpen(b));
    await shot(a, tag + '-result');
    const sum = p => p.locator('dialog .sum').innerText();
    const [x, y] = [await sum(a), await sum(b)].map(s => s.match(/\d+/g).sort().join()); assert.equal(x, y);
    // Гостът презарежда и се връща на мястото си; после домакинът презарежда и продължава играта.
    await b.reload(); await b.waitForSelector('#name'); await b.click('[data-do=accept]'); await b.waitForSelector('.game');
    await auto([a, b], async () => !(await dlgOpen(a)));
    await a.reload(); await a.waitForSelector('#name'); await a.click('[data-do=resume]'); await a.waitForSelector('.game', { timeout: 60000 });
    await a.waitForFunction(() => !document.querySelector('.pl.off'), null, { timeout: 60000 });
    await auto([a, b], async () => await dlgOpen(a) && await dlgOpen(b));
    if (!init) {
      // Приспан телефон: часовникът скача с минута, а връзката остава.
      for (const p of [a, b]) await p.evaluate(() => { const d = Date.now; Date.now = () => d() + 60000; });
      await a.waitForTimeout(9000); assert.equal(await a.locator('.pl.off').count(), 0); assert.ok(!(await b.innerText('.msg')).includes('прекъсна'));
      // Резултатът продължава сам, ако никой не натисне.
      await a.waitForFunction(() => !document.querySelector('dialog[open] table'), null, { timeout: 40000 });
    }
    // Домакинът излиза: гостът разбира веднага.
    if (await dlgOpen(a)) for (const p of [a, b]) await p.evaluate(() => document.querySelector('dialog [data-do=next]')?.click());
    await a.waitForFunction(() => !document.querySelector('dialog[open]')); await a.click('[data-do=menu]'); await a.click('[data-do=ask]'); await a.click('dialog [data-do=leave]');
    await b.getByText('Домакинът затвори масата').waitFor({ timeout: 8000 }); assert.equal(await b.locator('dialog[open]').count(), 0);
    console.log(tag, 'ок', code); await a.close(); await b.close();
  }
  // Четирима истински играчи: размяна на отбори, пълна маса, раздаване докрай, нов избор на отбори.
  async function four(tag, init) {
    const one = init && await ctx(phone, init), ps = [];
    for (const n of ['Иван', 'Мария', 'Гошо', 'Ели']) { const p = await page(one || await ctx(phone)); p.n = n; ps.push(p); await p.fill('#name', n); }
    const [a, b, c, d] = ps, team = p => p.evaluate(() => [...document.querySelectorAll('.seat')].findIndex(x => x.matches('.me')) % 2);
    await a.click('[data-do=open]'); await a.waitForSelector('.code'); const code = await a.innerText('.code');
    for (const p of [b, c, d]) { await p.fill('#code', code); await p.click('[data-do=join]'); await p.waitForSelector('.seat.me'); }
    for (const p of ps) await p.getByText('4 от 4 играчи').waitFor();
    const e = await page(one || await ctx(phone)); await e.fill('#name', 'Пети'); await e.fill('#code', code); await e.click('[data-do=join]'); await e.getByText('Масата е пълна').waitFor(); await e.close();
    // Домакинът мести другите: избира Ели, после мястото на Гошо, и обратно.
    const order = () => a.evaluate(() => [...document.querySelectorAll('.seat b')].map(x => x.textContent).join()), o0 = await order(), put = async (x, y) => { await a.locator('.seat', { hasText: x }).click(); await a.waitForSelector('.seat.pick'); await a.locator('.seat', { hasText: y }).click(); };
    await put('Ели', 'Гошо'); await a.waitForFunction(o => [...document.querySelectorAll('.seat b')].map(x => x.textContent).join() !== o, o0); assert.equal((await order()).split(',').sort().join(), o0.split(',').sort().join()); await put('Ели', 'Гошо'); await a.waitForFunction(o => [...document.querySelectorAll('.seat b')].map(x => x.textContent).join() === o, o0); await d.waitForTimeout(300);
    // b е партньор на a; d иска мястото на b: първо отказ, после съгласие.
    const was = [await team(b), await team(d)]; assert.notEqual(was[0], was[1]);
    const ask = () => d.locator('.seat', { hasText: 'Мария' }).click();
    await ask(); await b.click('.ask [data-do=no]'); await d.waitForFunction(() => !document.body.innerText.includes('Чакаш отговор'));
    await ask(); await b.waitForSelector('.ask'); await shot(b, tag + '-swap'); await b.click('.ask [data-do=seat]');
    await d.waitForFunction(t => [...document.querySelectorAll('.seat')].findIndex(x => x.matches('.me')) % 2 === t, was[0]); assert.equal(await team(b), was[1]);
    await a.click('[data-do=start]'); for (const p of ps) await p.waitForSelector('.game');
    assert.equal(await a.locator('.pl.p2').innerText().then(t => t.includes('Ели')), true);
    await auto(ps, async () => (await Promise.all(ps.map(dlgOpen))).every(Boolean));
    const sums = await Promise.all(ps.map(p => p.locator('dialog .sum').innerText().then(t => t.match(/\d+/g)))); await shot(d, tag + '-res');
    assert.deepEqual(sums[0], sums[3]); assert.deepEqual(sums[1], sums[2]); assert.deepEqual(sums[0], [...sums[1]].reverse());
    if (init) console.log('най-голямо състояние, байтове:', await a.evaluate(() => window.maxB));
    if (!init) {
      // Домакинът се връща при 150:150, играта свършва и всички избират отбори наново.
      const save = await a.evaluate(() => { const s = JSON.parse(localStorage['belot.save']); s.G.sc = [150, 150]; return JSON.stringify(s); });
      await a.addInitScript(s => { if (!sessionStorage.once) { sessionStorage.once = 1; localStorage['belot.save'] = s; } }, save);
      await a.reload(); await a.waitForSelector('#name'); await a.click('[data-do=resume]'); await a.waitForSelector('.game', { timeout: 60000 });
      await a.waitForFunction(() => !document.querySelector('.pl.off'), null, { timeout: 60000 });
      await auto(ps, () => a.locator('dialog [data-do=regroup]').isVisible()); await shot(a, tag + '-over');
      await a.click('[data-do=regroup]'); for (const p of ps) { await p.waitForSelector('.seat.me'); await p.getByText('4 от 4 играчи').waitFor(); assert.equal(await p.locator('dialog[open]').count(), 0); }
      await a.click('[data-do=start]'); for (const p of ps) await p.waitForSelector('.game');
    }
    console.log(tag, 'ок', code); for (const p of ps) await p.close();
  }
  // Един играч
  const c = await ctx(phone), p = await page(c, ''); await shot(p, 'hub');
  for (const [w, h] of [[360, 640], [720, 800], [1280, 800]]) { await p.setViewportSize({ width: w, height: h }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await shot(p, 'hub' + w); }
  await p.setViewportSize(phone);
  await p.click('a[href="#belot"].game-tile'); await p.waitForSelector('#name'); await shot(p, 'home');
  for (const k of ['nargile', 'f1']) { await p.click(`[data-do=back][data-x=${k}]`); assert.equal(await p.getAttribute(`[data-do=back][data-x=${k}]`, 'aria-pressed'), 'true'); }
  await p.screenshot({ path: SHOTS ? SHOTS + '/homefull.png' : undefined, fullPage: true });
  await p.click('text=Всички игри'); await p.waitForSelector('.tiles'); await p.click('a[href="#belot"].game-tile'); await p.waitForSelector('#name');
  await p.fill('#name', 'Иван'); await p.click('[data-do=solo]');
  await p.waitForSelector('.game');
  // Бутонът «назад» по време на игра пита, вместо да я прекъсне.
  await p.click('.goback'); await p.waitForSelector('.tiles'); await p.click('a[href="#belot"].game-tile'); await p.click('[data-do=resume]'); await p.waitForSelector('.goback');
  await p.waitForSelector('.bids', { timeout: 30000 }); await shot(p, 'bid');
  // Всяка фраза има подходящ отговор от партньор и от противник, и ботът го казва на глас.
  await p.click('.talkb.phr'); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('[data-talk=phr]')].map(b => b.textContent).concat(Talk.PHR).filter(t => !Talk.answers(t, true)?.length || !Talk.answers(t, false)?.length)), []);
  await p.evaluate(() => { window.rnd = Math.random; Math.random = () => .1; window.said = []; const f = BelotFx.say; BelotFx.say = (k, ...r) => { said.push(k); return f(k, ...r); }; });
  await p.click('[data-talk=phr][data-x="15"]'); await p.waitForFunction(() => said.includes('s28'), null, { timeout: 9000 }); await p.evaluate(() => { Math.random = window.rnd; });
  await auto([p], async () => (await p.locator('.tr').count()) === 3 && (await p.locator('.can').count()) > 0); await shot(p, 'play');
  for (const w of [360, 844]) { await p.setViewportSize(w === 844 ? { width: 844, height: 390 } : { width: 360, height: 640 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await shot(p, 'w' + w); }
  await p.setViewportSize(phone);
  await auto([p], () => dlgOpen(p)); await shot(p, 'result'); await p.click('dialog [data-do=next]'); await p.waitForSelector('.game'); await p.click('[data-do=menu]'); await p.click('[data-do=sound]'); await p.getByText('Звук: изключен').waitFor(); await shot(p, 'menu');
  // Звук, глас и движение: събитията стигат до ефектите, слоят се изчиства сам, а при намалено движение нищо не лети.
  await p.click('dialog [data-do=sound]'); await p.getByText('Звук: включен').waitFor(); await p.getByText('Гласове: включени').waitFor(); await p.waitForFunction(() => BelotFx.state().ctx === 'running' && BelotFx.state().words && BelotFx.state().clips, null, { timeout: 8000 });
  await p.evaluate(() => { window.heard = []; for (const k of ['play', 'say', 'sweep', 'banner']) { const f = BelotFx[k]; BelotFx[k] = (...a) => { heard.push(k + ':' + (typeof a[0] === 'string' || typeof a[0] === 'number' ? String(a[0]).slice(0, 12) : '')); return f(...a); }; } });
  // Бързите бутони спират поотделно звуците и гласовете.
  await p.click('dialog [data-do=close]'); for (const k of ['sound', 'voice']) { const q = p.locator(`[data-do=q${k}]`), on = () => p.evaluate(k => BelotFx.on[k], k); await q.click(); assert.equal(await q.getAttribute('aria-pressed'), 'false'); assert.equal(await on(), false); assert.equal(await p.evaluate(k => localStorage.getItem('belot.' + k), k), 'false'); await q.click(); assert.equal(await on(), true); }
  await p.click('[data-do=menu]');
  // Цветът на масата се сменя веднага и се помни.
  await p.click('dialog [data-do=pick]'); const lit = () => p.evaluate(() => getComputedStyle(document.querySelector('.table')).backgroundImage), red = await lit(); await p.click('dialog [data-do=cloth][data-x=space]'); assert.notEqual(await lit(), red); assert.equal(await p.evaluate(() => localStorage.getItem('belot.cloth')), '"space"');
  await p.click('dialog [data-do=close]'); await auto([p], async () => p.evaluate(() => heard.some(k => k.startsWith('sweep')))); 
  const heard = await p.evaluate(() => window.heard); for (const k of ['play:card', 'play:sweep', 'play:turn']) assert.ok(heard.includes(k), k + ' липсва: ' + heard.join()); assert.ok(heard.some(k => k.startsWith('say:')), 'без глас');
  await p.waitForFunction(() => !document.querySelector('#bfx') || !document.querySelector('#bfx').children.length, null, { timeout: 15000 });
  await p.emulateMedia({ reducedMotion: 'reduce' }); await auto([p], async () => p.evaluate(() => heard.filter(x => x === 'sweep:').length > 1)); assert.equal(await p.locator('.fc').count(), 0); await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.click('[data-do=menu]');
  // Резултат с показани анонси.
  await p.click('dialog [data-do=close]'); await p.evaluate(() => { const s = JSON.parse(localStorage['belot.save']), G = s.G; G.ph = 'result'; G.con = { t: 5, s: 0, m: 1 };
    G.res = { ...Belot.score(G.con, [150, 108], [5, 3], [100, 0], [20, 0], 0), raw: [150, 108], decl: [120, 0], bel: [20, 0], was: 0, shown: [{ s: 0, c: [16, 17, 18] }, { s: 2, c: [7, 15, 23, 31] }] }; window.keep = JSON.stringify(s); });
  const saved = await p.evaluate(() => window.keep); await p.addInitScript(s => { if (!sessionStorage.once) { sessionStorage.once = 1; localStorage['belot.save'] = s; } }, saved);
  await p.reload(); await p.waitForSelector('#name'); await p.click('[data-do=resume]'); await p.waitForSelector('.ann'); await shot(p, 'ann');
  // Анонсите: каре и терца се питат поотделно; карето се казва, терцата се пропуска.
  const q = await c.newPage(); q.on('pageerror', e => errs.push(e.message)); await q.goto(p.url()); await q.waitForSelector('#name');
  await q.evaluate(() => { const s = JSON.parse(localStorage['belot.save']), h = [0, 1, 2, 4, 12, 20, 28, 31], r = [...Array(32).keys()].filter(x => !h.includes(x)), G = Belot.create(151);
    G.hands = [h, r.slice(0, 8), r.slice(8, 16), r.slice(16, 24)]; G.ph = 'play'; G.con = { t: 3, s: 2, m: 1 }; G.turn = 0; G.dealer = 3; G.deck = []; G.decl = G.hands.map(Belot.declarations); s.G = G; localStorage['belot.save'] = JSON.stringify(s); });
  await q.reload(); await q.click('[data-do=resume]'); await q.getByRole('button', { name: 'Каре! +200' }).click(); await q.getByText('терца', { exact: true }).waitFor(); await q.getByRole('button', { name: 'Пропусни' }).click(); await q.waitForSelector('.annp.said');
  await q.evaluate(() => document.querySelector('.cards .can').click()); await q.waitForFunction(() => JSON.parse(localStorage['belot.save']).G.log.length > 0); assert.deepEqual(await q.evaluate(() => JSON.parse(localStorage['belot.save']).G.ann[0]), ['c']); await q.close();
  console.log('ботове ок');
  await c.close();
  await pair('webrtc');
  // Имитация на «room» на Claude между два раздела.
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
  await pair('room', room);
  await four('webrtc4'); await four('room4', room);
  assert.deepEqual(errs, []); console.log('без грешки в страницата'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
