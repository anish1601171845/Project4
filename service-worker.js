const CACHE_NAME = 'ebus-cache-v1';
const FILES = ['/', '/index.html','/register.html','/admin.html','/driver.html','/user.html','/style.css','/app.js','/manifest.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('fetch', e => {
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});

self.addEventListener('activate', e => {
  e.waitUntil(self.clients.claim());
});
