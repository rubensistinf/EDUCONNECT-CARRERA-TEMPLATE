const CACHE_NAME = 'educonnect-carrera-v1';
const ASSETS = [
  './',
  './index.html',
  './public.html',
  './tercer_grupo.html',
  './login.html',
  './css/styles.css',
  './js/api.js',
  './js/carrera-ui.js',
  './js/public.js',
  './js/multimedia.js',
  './data/carrera.json',
  './images/logo.png',
  './instalar/manifest.json'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)).catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (!e.request.url.startsWith(self.location.origin)) return;
  if (e.request.url.includes('/api/') || e.request.url.includes('/.netlify/functions/')) return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
