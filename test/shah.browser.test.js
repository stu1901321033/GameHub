// Истински браузъри, истински WebRTC и местен PeerJS сървър: игра с бот, двама на едно устройство и двама приятели.
// Пускане: npm install && node test/shah.browser.test.js (иска playwright и Chrome).
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { PeerServer } = require('peer'); const root = path.join(__dirname, '..'), SHOTS = process.env.SHOTS;
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', wasm: 'application/wasm' }, FF = path.join(root, 'node_modules/@fontsource-variable');
const at = n => 'abcdefgh'.indexOf(n[0]) + (8 - n[1]) * 8;
(async () => {
  const web = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', MIME[f.split('.').pop()] || 'text/plain'); r.end(fs.readFileSync(f)); }).listen(8124);
  PeerServer({ port: 9124, host: '127.0.0.1', path: '/' });
  const br = await chromium.launch({ executablePath: process.env.CHROME, args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const errs = [];
  const ctx = async (vp, init, opt) => {
    const c = await br.newContext({ viewport: vp, deviceScaleFactor: 1, ...opt });
    await c.route('**/peerjs@1.5.4/**', r => r.fulfill({ path: path.join(root, 'node_modules/peerjs/dist/peerjs.min.js'), headers: { 'access-control-allow-origin': '*' }, contentType: 'text/javascript' }));
    await c.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: !fs.existsSync(FF) ? '' : [['Sofia Sans', 'sofia-sans'], ['Sofia Sans Extra Condensed', 'sofia-sans-extra-condensed']].flatMap(([n, d]) => ['cyrillic', 'latin'].map(u => `@font-face{font-family:"${n}";font-weight:1 1000;src:url(data:font/woff2;base64,${fs.readFileSync(`${FF}/${d}/files/${d}-${u}-wght-normal.woff2`).toString('base64')});unicode-range:${u === 'latin' ? 'U+0-FF,U+2000-206F' : 'U+0400-04FF'}}`)).join('') }));
    await c.addInitScript(() => { window.BELOT_PEER = { host: '127.0.0.1', port: 9124, path: '/', config: { iceServers: [] } }; });
    if (init) await c.addInitScript(init);
    return c;
  };
  const page = async (c, hash = '#shah') => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:8124/' + hash); if (hash) await p.waitForSelector('#name'); return p; };
  const shot = (p, n) => SHOTS && p.waitForTimeout(450).then(() => p.screenshot({ path: `${SHOTS}/${n}.png` }));
  const sq = (p, n) => p.locator(`.sq[data-x="${at(n)}"]`);
  const sync = (ps, n) => Promise.all(ps.map(p => p.waitForFunction(k => document.querySelectorAll('.moves button').length === k, n, { timeout: 30000 })));
  const mv = async (p, m) => { await sq(p, m.slice(0, 2)).click(); await sq(p, m.slice(2, 4)).click(); };
  const drag = async (p, m) => { const c = async n => { const b = await sq(p, n).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }; await p.mouse.move(...await c(m.slice(0, 2))); await p.mouse.down(); await p.mouse.move(...await c(m.slice(2, 4)), { steps: 6 }); await p.mouse.up(); };
  // Всички полета са еднакви квадрати, и след завъртане на телефона.
  const even = p => p.evaluate(() => { const z = [...document.querySelectorAll('.sq')].map(e => e.getBoundingClientRect()); return z.every(r => Math.abs(r.width - z[0].width) < .6 && Math.abs(r.height - z[0].width) < .6); });
  const fits = async p => assert.ok(await even(p), 'полетата не са еднакви') || assert.ok(await p.evaluate(() => { const b = document.querySelector('.board')?.getBoundingClientRect(), a = document.querySelector('.acts')?.getBoundingClientRect(); return document.documentElement.scrollWidth <= innerWidth && (!b || (b.left >= 0 && b.right <= innerWidth && b.top >= 0 && a.bottom <= innerHeight + 1)); }), 'излиза извън екрана');
  const phone = { width: 390, height: 780 };

  // ---------- бот ----------
  const c = await ctx(phone), p = await page(c, ''); await shot(p, 'hub'); await p.click('a[href="#shah"].game-tile'); await p.waitForSelector('#name'); await shot(p, 'home');
  await p.setViewportSize({ width: 360, height: 640 }); await fits(p); await p.setViewportSize(phone);
  await p.fill('#name', 'Иван'); assert.deepEqual(await p.locator('[data-do=level]').allInnerTexts(), ['400', '600', '800', '1000', '1200', '1400', '1600', '1800', 'Stockfish']);
  await p.click('[data-do=level][data-x="1800"]'); await p.getByText('Бот: Бай Ганчо, сила 1800 Elo').waitFor(); await shot(p, 'elo'); await p.click('[data-do=solo]'); await p.waitForSelector('.board'); assert.equal(await p.innerText('.who.up b'), 'Бай Ганчо 1800');
  await sq(p, 'e2').click(); assert.equal(await p.locator('.sq.to').count(), 2); await shot(p, 'select'); await sq(p, 'e4').click(); await sync([p], 2);
  await drag(p, 'g1f3'); await sync([p], 4); await shot(p, 'bot');
  for (const [w, h] of [[360, 640], [390, 664], [844, 390], [768, 1024], [1280, 800]]) { await p.setViewportSize({ width: w, height: h }); await fits(p); await shot(p, 'w' + w + 'x' + h); }
  await p.setViewportSize(phone);
  // Разглеждане на предишни ходове: дъската се връща, но не може да се мести.
  await p.click('[data-do=step][data-x="-1"]'); await p.click('[data-do=look][data-x="1"]'); assert.equal(await sq(p, 'g1').locator('svg').count(), 1); assert.equal(await p.locator('.sq.own').count(), 0); await shot(p, 'look');
  await p.click('[data-do=now]'); assert.equal(await sq(p, 'g1').locator('svg').count(), 0); await p.click('[data-do=back]'); await sync([p], 2);
  // Играта се запазва при излизане към другите игри и при презареждане.
  await p.goBack(); await p.waitForSelector('.tiles'); await p.click('a[href="#shah"].game-tile'); await p.click('[data-do=resume]'); await sync([p], 2);
  await p.reload(); await p.click('[data-do=resume]'); await sync([p], 2);
  // Цяла игра: натиска се първият възможен ход до края.
  const end = Date.now() + 240000;
  while (!(await p.locator('dialog[open] [data-do=again]').count())) {
    assert.ok(Date.now() < end, 'времето изтече');
    await p.evaluate(() => { const pr = document.querySelector('dialog[open] [data-do=promo]'); if (pr) return pr.click(); const t = document.querySelector('.sq.to,.sq.hit'); if (t) return t.click(); const o = [...document.querySelectorAll('.sq.own')]; o[Math.floor(Math.random() * o.length)]?.click(); });
    await p.waitForTimeout(40);
  }
  await shot(p, 'result'); await p.click('dialog [data-do=again]'); await p.waitForFunction(() => document.querySelector('.who.dn .dot.b')); await sync([p], 1);
  // Повредена запазена игра не спира страницата.
  await p.evaluate(() => localStorage.setItem('shah.save', '{"kind":"solo","G":{"m":"zzz"}}')); await p.reload(); await p.waitForSelector('#name'); assert.equal(await p.locator('[data-do=resume]').count(), 0);
  console.log('бот ок'); await c.close();

  // ---------- Stockfish: тегли се чак при избор, играе, а без него играе нашият бот ----------
  {
    const SF = '**/stockfish/**', start = async pg => { await pg.click('[data-do=level][data-x=sf]'); await pg.getByText('Бот: Stockfish, най-силният').waitFor(); await pg.click('[data-do=solo]'); await pg.waitForSelector('.board'); };
    // Ходове извън книгата с начала, за да мисли двигателят.
    const three = async pg => { await mv(pg, 'a2a3'); await sync([pg], 2); await mv(pg, 'h2h3'); await sync([pg], 4); };
    const count = () => { const m = ShahSf.move; window.SFM = []; ShahSf.move = async s => { const x = await m(s); SFM.push(x); return x; }; };
    const fc = await ctx({ width: 360, height: 640 }, () => { window.HUB_SW = true; }), f = await page(fc), got = []; f.on('request', r => { if (r.url().includes('/stockfish/')) got.push(r.url()); }); fc.on('request', r => { if (r.url().endsWith('.wasm')) got.push(r.url()); });
    await f.evaluate(() => navigator.serviceWorker.ready); await f.reload(); await f.waitForSelector('#name'); await f.evaluate(count); await f.click('[data-do=level][data-x="1800"]'); await f.waitForTimeout(5000); assert.deepEqual(got, [], 'изтеглен е, без да е избран');
    await start(f); await three(f); const ms = await f.evaluate(() => SFM); assert.equal(ms.length, 2); assert.ok(ms[1], 'вторият ход не е от Stockfish'); assert.ok(got.length > 0); assert.equal(f.workers().filter(x => x.url().includes('stockfish')).length, 1);
    await fits(f); await shot(f, 'sf'); await f.click('[data-do=menu]'); await f.click('dialog [data-do=rules]'); await f.getByRole('link', { name: 'изходен код' }).waitFor(); assert.ok(await f.evaluate(() => dlg.scrollWidth <= dlg.clientWidth)); await f.getByRole('link', { name: 'изходен код' }).scrollIntoViewIfNeeded(); await shot(f, 'sf-rules'); await f.click('dialog [data-do=close]');
    await f.evaluate(() => { location.hash = ''; }); await f.waitForSelector('.tiles'); assert.equal(f.workers().filter(x => x.url().includes('stockfish')).length, 0, 'нишката остава след излизане');
    // Без интернет след първата игра: и двата файла идват от запазеното.
    await f.waitForTimeout(1500); await fc.setOffline(true); await f.goto('http://localhost:8124/#shah'); await f.waitForSelector('#name'); await f.reload(); await f.waitForSelector('#name');
    await shot(f, 'sf-home'); assert.ok(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await f.evaluate(count); await start(f); await three(f); assert.ok((await f.evaluate(() => SFM))[1], 'без интернет не играе Stockfish'); await fc.close();
    // Блокиран файл, блокиран wasm, файл, който никога не идва, и забранени фонови нишки.
    for (const [name, prep] of [['js', c => c.route(SF, r => r.abort())], ['wasm', c => c.route('**/*.wasm', r => r.fulfill({ status: 404 }))], ['бавен', c => c.route('**/*.wasm', () => {})], ['CSP', c => c.addInitScript(() => { window.Worker = class { constructor() { throw new DOMException('CSP', 'SecurityError'); } }; })]]) {
      const bc = await ctx(phone); await prep(bc); const b = await page(bc); await b.evaluate(count); await start(b); const t = Date.now(); await three(b);
      assert.deepEqual(await b.evaluate(() => SFM), [null, null], name); assert.ok(Date.now() - t < 12000, `${name}: ${Date.now() - t} ms`); await bc.close();
    }
    // Единствената позволена грешка: нарочно скритият wasm, обявена от самия Stockfish в нишката му.
    assert.deepEqual(errs.splice(0).filter(x => !/^HTTP 404/.test(x)), []);
    console.log('Stockfish ок');
  }

  // ---------- часовник ----------
  const tc = await ctx(phone), k = await page(tc); 
  await k.evaluate(() => localStorage.setItem('shah.time', '"10"')); await k.reload(); assert.equal(await k.innerText('.tcb b'), '10+0', 'старата настройка се пази');
  // Свое време с плъзгачите, после готово.
  await k.click('.tcb'); await shot(k, 'times'); await k.setViewportSize({ width: 360, height: 640 }); assert.ok(await k.evaluate(() => dlg.scrollWidth <= dlg.clientWidth)); await shot(k, 'times360'); await k.setViewportSize(phone);
  await k.locator('#tcm').fill('0'); await k.locator('#tci').fill('4'); await k.click('[data-do=tci][data-x="1"]'); await k.getByText('Избери 0,5+5 (блиц)').click(); assert.equal(await k.innerText('.tcb b'), '0,5+5');
  await k.reload(); assert.equal(await k.innerText('.tcb b'), '0,5+5'); await k.click('.tcb'); await k.click('[data-do=tc][data-x="3+2"]'); await k.click('[data-do=local]');
  assert.deepEqual(await k.locator('.clk').allInnerTexts(), ['3:00', '3:00']); await mv(k, 'e2e4'); await mv(k, 'e7e5'); await k.waitForTimeout(1500);
  const [bl, wh] = await k.locator('.clk').allInnerTexts(); assert.equal(bl, '3:00'); assert.match(wh, /^2:5[789]$/); await shot(k, 'clock');
  // Смяна по време на игра важи от следващата.
  await k.click('[data-do=menu]'); await k.click('dialog .tcb'); await k.click('[data-do=tc][data-x="60+30"]'); assert.match((await k.locator('.clk').allInnerTexts())[1], /^2:5/);
  await k.click('[data-do=menu]'); await k.click('[data-do=ask]'); await k.click('dialog [data-do=leave]');
  await k.evaluate(() => { const s = JSON.parse(localStorage.getItem('shah.save')); s.G.tm[0] = 1500; localStorage.setItem('shah.save', JSON.stringify(s)); }); await k.reload(); await k.click('[data-do=resume]');
  await k.locator('dialog[open]').getByText('Печелят черните').waitFor({ timeout: 6000 }); await k.getByText('Времето свърши').waitFor(); await k.click('dialog .tcb'); await k.click('[data-do=tc][data-x="60+30"]'); await k.click('dialog [data-do=again]'); assert.deepEqual(await k.locator('.clk').allInnerTexts(), ['1:00:00', '1:00:00']); await fits(k); console.log('часовник ок'); await tc.close();

  // ---------- двама на едно устройство: ан пасан, рокада, произвеждане ----------
  const lc = await ctx({ width: 1100, height: 760 }), l = await page(lc); await l.click('[data-do=local]'); let n = 0;
  for (const m of ['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6', 'g8f6', 'd6c7', 'e7e5', 'g1f3', 'f8e7', 'f1e2', 'e8g8', 'e1g1', 'a6a5']) { await (n % 2 ? drag(l, m) : mv(l, m)); await sync([l], ++n); }
  await mv(l, 'c7b8'); await l.click('dialog [data-do=promo] >> nth=1'); await sync([l], ++n); assert.match(await l.innerText('.moves .now'), /cxb8=К/);
  assert.ok((await l.locator('.moves').innerText()).includes('exd6')); assert.ok((await l.locator('.moves').innerText()).includes('0-0')); await shot(l, 'local');
  console.log('двама тук ок'); await lc.close();

  // ---------- звуци и ефекти ----------
  const ec = await ctx(phone), e = await page(ec), heard = () => e.evaluate(() => { const a = window.HEARD; window.HEARD = []; return a; });
  // Всеки звук се чува, не пращи и затихва.
  const lev = await e.evaluate(async () => {
    const o = {}; for (const k of ['pick', 'move', 'take', 'castle', 'check', 'promo', 'win', 'loss', 'draw', 'start', 'offer', 'back', 'no', 'wrong', 'warn', 'tick']) {
      const c = new OfflineAudioContext(1, 44100 * 6, 44100); ShahFx.score(c, c.destination, k, .05); const d = (await c.startRendering()).getChannelData(0); let pk = 0, end = 0, last = 0;
      d.forEach((v, i) => { v = Math.abs(v); if (v > pk) pk = v; if (v > .01) last = i; if (i > 44100 * 5.8 && v > end) end = v; }); o[k] = [pk, end, last / 44100]; } return o; });
  if (SHOTS) console.log(Object.entries(lev).map(([k, v]) => `${k} ${v[0].toFixed(2)}/${v[2].toFixed(1)}s`).join('  '));
  for (const k in lev) { assert.ok(lev[k][0] > .02 && lev[k][0] < 1, `${k}: сила ${lev[k][0]}`); assert.ok(lev[k][1] < .01, `${k} не затихва`); }
  // Двадесетият ход звучи колкото втория (при първия изравняването на силата още загрява).
  const same = await e.evaluate(async () => { const c = new OfflineAudioContext(1, 44100 * 63, 44100); for (let i = 0; i < 20; i++) ShahFx.score(c, c.destination, 'take', .05 + i * 3); const d = (await c.startRendering()).getChannelData(0), en = i => { let x = 0; for (let j = 44100 * 3 * i; j < 44100 * 3 * (i + 1); j++) x += d[j] * d[j]; return x; }; return en(19) / en(1); });
  assert.ok(same > .7 && same < 1.4, 'звукът се променя с ходовете: ' + same);
  await e.evaluate(() => { window.HEARD = []; const f = ShahFx.play; ShahFx.play = (k, a) => { if (k !== 'pick') HEARD.push(k); f(k, a); }; });
  await e.click('[data-do=local]'); assert.deepEqual(await heard(), ['start']); let q = 0;
  // Двама на едно устройство: черните пипат, докато са на ход белите. Едно предупреждение и за допир, и за влачене, и за клавиш; избраната фигура остава.
  await sq(e, 'e7').click(); assert.deepEqual(await heard(), ['wrong']); await drag(e, 'd7d5'); assert.deepEqual(await heard(), ['wrong']); await sq(e, 'e7').press('Enter'); assert.deepEqual(await heard(), ['wrong']);
  await sq(e, 'e2').click(); await sq(e, 'b8').click(); assert.deepEqual(await heard(), ['wrong']); assert.equal(await e.locator('.sq.sel').getAttribute('data-x'), await sq(e, 'e2').getAttribute('data-x')); await sq(e, 'e2').click(); assert.deepEqual(await heard(), []);
  // Буквите и цифрите по дъската стоят на едно място.
  const labels = () => e.evaluate(() => [...document.querySelectorAll('.sq i')].map(i => { const r = i.getBoundingClientRect(); return [r.left, r.top, r.height].join(); }).join(' ')), l0 = await labels(); for (let i = 0; i < 8; i++) { await e.waitForTimeout(90); assert.equal(await labels(), l0, 'буквите мърдат'); }
  const say = async (m, want, name) => { await mv(e, m); await sync([e], ++q); await e.waitForTimeout(name ? 330 : 300); if (name && SHOTS) await e.screenshot({ path: `${SHOTS}/${name}.png` }); assert.deepEqual(await heard(), want, m); };
  await say('e2e4', ['move']); await say('d7d5', ['move']); await say('e4d5', ['take'], 'fx-take'); await say('d8d5', ['take']); await say('g1f3', ['move']); await say('d5e4', ['move', 'check'], 'fx-check');
  await sq(e, 'a2').click(); assert.deepEqual(await heard(), ['no']); await say('f1e2', ['move']); await say('e4c2', ['take']); await say('e1g1', ['castle']); await say('c2d1', ['take']);
  await e.click('[data-do=back]'); assert.deepEqual(await heard(), ['back']); await e.waitForFunction(() => !document.querySelector('.shah-fx,.gone'), null, { timeout: 5000 });
  await e.click('[data-do=menu]'); await e.click('dialog [data-do=fx]'); await e.click('dialog [data-do=close]'); --q; await say('c2d1', ['take']); assert.equal(await e.locator('.shah-fx').count(), 0, 'ефектите са изключени');
  await e.click('[data-do=menu]'); await e.click('dialog [data-do=fx]'); await e.click('[data-do=askres]'); await e.click('[data-do=resign]'); await e.waitForTimeout(900); assert.deepEqual(await heard(), ['win']);
  assert.equal(await e.locator('.sq svg.fell').count(), 1); if (SHOTS) await e.screenshot({ path: `${SHOTS}/fx-win.png` });
  await e.click('dialog [data-do=again]'); q = 0; await heard();
  // Произвеждане и мат.
  for (const m of ['g2g4', 'h7h5', 'g4h5', 'g7g6', 'h5g6', 'h8h6', 'g6g7', 'h6h5']) { await mv(e, m); await sync([e], ++q); } await e.waitForTimeout(300); await heard();
  await mv(e, 'g7f8'); await e.click('dialog [data-do=promo] >> nth=0'); await sync([e], ++q); await e.waitForTimeout(520); if (SHOTS) await e.screenshot({ path: `${SHOTS}/fx-promo.png` }); assert.deepEqual(await heard(), ['take', 'promo', 'check']);
  console.log('ефекти ок'); await ec.close();
  // Който е поискал по-малко движение, вижда само дъската.
  const rc = await ctx(phone, null, { reducedMotion: 'reduce' }), r = await page(rc); await r.click('[data-do=local]'); await mv(r, 'e2e4'); await mv(r, 'd7d5'); await mv(r, 'e4d5'); await sync([r], 3); await r.waitForTimeout(60); assert.equal(await r.locator('.shah-fx,.gone').count(), 0); await rc.close();

  // ---------- оценка ----------
  const vc = await ctx(phone), o = await page(vc), says = t => o.waitForFunction(x => new RegExp(x).test(document.querySelector('.ev')?.getAttribute('aria-label')), t, { timeout: 8000 });
  await o.click('[data-do=local]'); assert.equal(await o.locator('.ev').count(), 0); await o.click('.evb'); await o.waitForSelector('.ev');
  let z = 0; for (const m of ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'a7a6', 'c3d5']) { await mv(o, m); await sync([o], ++z); }
  await says('белите са по-добре с ([6-9]|1[0-9]),'); await o.waitForTimeout(700); await shot(o, 'ev-phone');
  for (const [w, h] of [[360, 640], [844, 390], [768, 1024], [1280, 800]]) { await o.setViewportSize({ width: w, height: h }); await fits(o); if (w > h) assert.ok(await o.evaluate(() => { const [a, b] = ['.ev', '.board'].map(q => document.querySelector(q).getBoundingClientRect()); return Math.abs(a.top - b.top) < 1 && Math.abs(a.bottom - b.bottom) < 1; }), 'лентата е колкото дъската'); await shot(o, 'ev-' + w); }
  await o.setViewportSize(phone); await o.click('[data-do=look][data-x="1"]'); await says('с [01],|равна'); await o.click('[data-do=now]'); await says('белите са по-добре с ([6-9]|1[0-9]),');
  await o.click('[data-do=menu]'); await o.click('[data-do=turn]'); await o.waitForSelector('.ev.flip'); await shot(o, 'ev-flip');
  await o.reload(); await o.click('[data-do=resume]'); await o.waitForSelector('.ev'); await o.click('[data-do=menu]'); await o.click('[data-do=evm]'); await o.click('dialog [data-do=close]'); assert.equal(await o.locator('.ev').count(), 0);
  console.log('оценка ок'); await vc.close();

  // ---------- двама приятели ----------
  async function pair(tag, init) {
    const ca = await ctx(phone, init), cb = init ? ca : await ctx({ width: 1100, height: 720 }), a = await page(ca), b = await page(cb);
    await a.fill('#name', 'Иван'); await a.click('[data-do=open]'); await a.waitForSelector('.code'); assert.ok(await a.locator('[data-do=start]').isDisabled());
    const code = await a.innerText('.code');
    await b.goto('http://localhost:8124/#shah-' + code); await b.waitForSelector('[data-do=accept]'); assert.equal(await b.innerText('.code'), code);
    await b.fill('#name', 'Мария'); await b.click('[data-do=accept]'); await b.waitForSelector('.seat.me'); await a.getByText('Мария').waitFor();
    await b.click('[data-do=seat]'); await a.waitForFunction(() => document.querySelectorAll('.seat')[1].classList.contains('me')); await a.click('[data-do=seat]');
    await a.waitForFunction(() => document.querySelectorAll('.seat')[0].classList.contains('me')); await shot(a, tag + '-lobby');
    await a.click('.tcb'); await a.click('[data-do=tc][data-x="10+5"]'); await b.getByText('По 10 минути на играч и 5 секунди след всеки ход').waitFor(); assert.equal(await b.locator('.tcb').count(), 0); await shot(a, tag + '-time'); await a.click('[data-do=start]'); await b.waitForSelector('.board');
    const both = [a, b]; await a.evaluate(() => localStorage.setItem('shah.ev', 'true')); assert.equal(await a.locator('.ev,.evb').count(), 0);
    await mv(a, 'e2e4'); await sync(both, 1); await mv(a, 'd2d4'); await drag(b, 'e7e5'); assert.equal(await b.locator('.moves button').count(), 2, 'гостът вижда хода си веднага'); await sync(both, 2);
    await mv(a, 'f1c4'); await sync(both, 3); await mv(b, 'b8c6'); await sync(both, 4);
    // Реми: предложение и отказ.
    await b.click('[data-do=draw]'); await a.getByText('Мария предлага реми').waitFor(); await shot(a, tag + '-offer'); await a.click('[data-do=refuse]'); await b.waitForFunction(() => document.querySelector('[data-do=draw]')?.textContent === 'Предложи реми');
    // Гостът презарежда: връща се на мястото си.
    await b.reload(); await b.click('[data-do=accept]'); await b.waitForSelector('.board'); await sync(both, 4);
    // Домакинът презарежда: продължава от същото място, гостът се свързва сам.
    await a.reload(); await a.waitForSelector('#name'); await a.click('[data-do=resume]'); await a.waitForSelector('.board', { timeout: 60000 });
    await a.waitForFunction(() => !document.querySelector('.who>small'), null, { timeout: 60000 }); await sync(both, 4);
    await mv(a, 'd1h5'); await sync(both, 5); await mv(b, 'g8f6'); await sync(both, 6); await mv(a, 'h5f7');
    if (SHOTS) { await b.waitForTimeout(1000); await b.screenshot({ path: `${SHOTS}/${tag}-mate.png` }); } await a.locator('dialog[open]').getByText('Победа!').waitFor(); await b.locator('dialog[open]').getByText('Загуба').waitFor(); await shot(b, tag + '-result');
    assert.equal(await b.locator('.evb').count(), 1, 'след края оценката е позволена'); await a.waitForSelector('.ev'); await a.waitForFunction(() => document.querySelector('.ev').getAttribute('aria-label') === 'Оценка: белите дадоха мат');
    // Втора игра: цветовете се разменят, а изпаднал приятел може да се замести с бот.
    await b.click('dialog [data-do=want]'); await a.getByText('Мария иска още една.').waitFor(); await shot(a, tag + '-again'); await a.click('dialog [data-do=again]'); await b.waitForFunction(() => document.querySelector('.who.dn .dot.w') && !document.querySelector('dialog[open]')); await sync(both, 0);
    await mv(b, 'd2d4'); await sync(both, 1); await mv(a, 'd7d5'); await sync(both, 2);
    await b.close(); await a.locator('[data-do=sub]').click({ timeout: 40000 }); await sync([a], 3);
    const b2 = await page(cb, '#shah-' + code); await b2.waitForSelector('[data-do=accept]'); assert.equal(await b2.innerText('.code'), code); await b2.click('[data-do=accept]'); await b2.waitForSelector('.board'); await a.waitForFunction(() => !document.querySelector('.who>small'));
    await a.evaluate(() => { location.hash = ''; }); await a.getByText('Да излезеш ли?').waitFor(); assert.equal(await b2.locator('.clk').count(), 2); await a.click('dialog [data-do=close]');
    await b2.click('[data-do=menu]'); await b2.click('[data-do=askres]'); await b2.click('[data-do=resign]'); await a.getByText('Мария се предаде').waitFor();
    console.log(tag, 'ок', code); await a.close(); await b2.close();
  }
  await pair('webrtc');
  // Имитация на «room» на Claude между два раздела.
  await pair('room', () => {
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
    const qc = await ctx({ width: 360, height: 640 }), q = await page(qc); await q.click('[data-do=solo]'); await q.waitForSelector('.game'); await q.waitForTimeout(1500);
    const on = k => q.getAttribute(`.game .tg[data-do=${k}]`, 'aria-pressed'), tap = k => q.click(`.game .tg[data-do=${k}]`);
    for (const k of ['sound', 'fx', 'ev']) {
      const was = await on(k); await tap(k); assert.notEqual(await on(k), was, k); assert.equal(await q.evaluate(k => localStorage['shah.' + k], k), String(was !== 'true'));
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
