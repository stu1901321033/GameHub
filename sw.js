/* Игра без интернет: първо мрежата, за да е всичко в една и съща версия; запазеното е за когато я няма или се бави. */
const STORE = 'igroteka-1', WAIT = 2500, HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(STORE).then(c => c.addAll(['./', 'css/hub.css', 'js/cards.js', 'js/backs.js', 'js/net.js', 'js/talk.js', 'js/hand.js', 'js/after.js', 'js/hub.js']))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('igroteka-') && x !== STORE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !HOSTS.includes(u.host))) return;
  // Нашите файлове се сверяват със сървъра всеки път: иначе телефонът държи старите до 10 минути и версиите се смесват.
  const ask = u.origin === location.origin ? fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' }) : fetch(e.request);
  const saved = async () => { const c = await caches.open(STORE); return await c.match(e.request, { ignoreSearch: u.origin === location.origin }) || (e.request.mode === 'navigate' && await c.match('./')) || null; };
  const net = ask.then(r => {
    if (r.ok || r.type === 'opaque') { const copy = r.clone(); caches.open(STORE).then(c => c.put(e.request, copy)).catch(() => {}); }
    return r;
  });
  // Бавен отговор: след WAIT играем със запазеното, а новото остава за следващия път.
  e.respondWith(new Promise((ok, no) => {
    const t = setTimeout(async () => { const hit = await saved(); if (hit) ok(hit); }, WAIT);
    net.then(r => { clearTimeout(t); ok(r); }, async err => { clearTimeout(t); const hit = await saved(); if (hit) ok(hit); else no(err); });
  }));
});
