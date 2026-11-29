// Caches the app shell so Saathi still opens (and can explain the problem out loud) without internet.
const SHELL = 'saathi-shell-v4';
const FILES = ['/', '/index.html', '/styles.css', '/app.js', '/dashboard.js', '/personalvoice.js', '/login.js', '/audio.js', '/i18n.js', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('saathi-shell') && k !== SHELL).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.startsWith('/api/') || url.origin !== location.origin) return;
  // network first (so updates arrive), cache as fallback when offline
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && FILES.includes(url.pathname)) { const copy = r.clone(); caches.open(SHELL).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request).then((m) => m || caches.match('/index.html'))));
});
