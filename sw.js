// עבודה בלי רשת: קודם מהרשת, ואם אין, מהעותק השמור.
// בכל עדכון של הקבצים מעלים כאן את המספר, וגם את v= ב-index.html.
const CACHE = 'plate-v4';
const FILES = ['./', 'index.html', 'styles.css', 'staples.js', 'engine.js', 'balance.js', 'suggest.js', 'store.js', 'profiles.js', 'screens.js', 'sheet.js', 'guide.js', 'app.js', 'foods.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const plain = url => url.split(/[?#]/)[0]; // בלי ?v=, כדי שיהיה עותק אחד לכל קובץ

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('plate-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), key = plain(request.url);
    try {
      const r = await fetch(request, { cache: 'no-cache' }); // בודק מול השרת אם יש גרסה חדשה
      if (r.ok) e.waitUntil(cache.put(key, r.clone()));
      return r;
    } catch {
      return await cache.match(key) || (request.mode === 'navigate' && await cache.match('./')) || Response.error();
    }
  })());
});
