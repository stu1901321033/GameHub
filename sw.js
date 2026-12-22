/* Игра без интернет: винаги първо мрежата, за да е всичко в една и съща версия; запазеното е само за когато я няма. */
const STORE = 'igroteka-1', HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(STORE).then(c => c.addAll(['./', 'css/hub.css', 'js/cards.js', 'js/backs.js', 'js/net.js', 'js/hub.js']))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('igroteka-') && x !== STORE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !HOSTS.includes(u.host))) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok || r.type === 'opaque') { const copy = r.clone(); caches.open(STORE).then(c => c.put(e.request, copy)).catch(() => {}); }
    return r;
  }).catch(async err => {
    const c = await caches.open(STORE), hit = await c.match(e.request, { ignoreSearch: u.origin === location.origin }) || (e.request.mode === 'navigate' && await c.match('./'));
    if (hit) return hit; throw err;
  }));
});
