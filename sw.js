/* CMMS service worker — shell cached, data always from the network, new deploy never stuck */
const BUILD = 'v47-2026-12-31';
const CACHE = 'cmms-' + BUILD;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' }))))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase and everything else: always the network
  if (req.mode === 'navigate') {
    // v37: الكاش الأول (فتح فوري) + تحديث في الخلفية
    const update = fetch(req).then((res) => {
      if (res && res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone())).catch(() => {});
      return res;
    });
    e.waitUntil(update.catch(() => {}));
    e.respondWith(caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true })).then((hit) => {
      if (hit) return hit;
      return update.catch(() => caches.match('./index.html'));
    }));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => {
    if (hit) return hit;
    return fetch(req).then((res) => {
      // v45: ما نكاشش إلا الردود الناجحة (404/500 ما تتخزنش)
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    });
  }));
});
/* ===== CMMS v36 — Web Push handlers =====
   لازم تتضاف جوّه sw.js الموجود على GitHub Pages (نفس الـworker اللي بيسيطر على /blood-bank-cmms/).
   الإضافة مالهاش أي تأثير على الكاش أو الأوفلاين — مجرد listenerين جداد.
*/

self.addEventListener('push', function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { title: 'حركة جديدة', body: event.data ? event.data.text() : '' }; }
  var title = data.title || 'حركة جديدة';
  var body = data.body || '';
  var at = data.at ? new Date(data.at) : new Date();
  var timeStr = at.toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  event.waitUntil(
    self.registration.showNotification(title, {
      body: body + '\n' + timeStr,
      icon: './icon-192.png',
      badge: './icon-192.png',
      dir: 'rtl',
      lang: 'ar',
      tag: data.tag || ('cmms-' + Date.now()),
      renotify: false,
      data: { url: data.url || './' }
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var target = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url.indexOf(self.registration.scope) === 0) { return list[i].focus(); }
      }
      if (self.clients.openWindow) { return self.clients.openWindow(target); }
    })
  );
});
