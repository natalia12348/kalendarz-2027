const CACHE = 'kalendarz-1';
const FILES = ['./', 'theme.css', 'config.js', 'cloud.js', 'scene.js', 'vendor/three.min.js', 'vendor/supabase.js', 'icon.svg', 'icon-192.png', 'manifest.webmanifest'];
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !FONTS.includes(url.hostname))) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    try {
      const fresh = await fetch(e.request);
      if (fresh.ok) cache.put(e.request, fresh.clone());
      return fresh;
    } catch (error) {
      const saved = await cache.match(e.request, { ignoreSearch: url.origin === location.origin });
      if (saved) return saved;
      throw error;
    }
  }));
});
