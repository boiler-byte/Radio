/* Radio PWA — app-shell-only caching; never cache external live streams. */
const CACHE_NAME = 'radio-shell-2026-12-v28';
const BASE = new URL('./', self.location.href);
const INDEX = new URL('index.html', BASE).href;
const PRECACHE = [
  'index.html',
  'style.css?v=28',
  'css/radio.css?v=28',
  'css/panels.css?v=28',
  'css/filters.css?v=28',
  'css/station-cards.css?v=28',
  'css/player.css?v=28',
  'css/dialogs.css?v=28',
  'css/responsive.css?v=28',
  'css/radio-controls.css?v=28',
  'css/favorites-sort.css?v=28',
  'css/spectrum.css?v=28',
  'css/presets.css?v=28',
  'css/responsive-refinements.css?v=28',
  'css/menu-tabs.css?v=28',
  'css/diagnostics.css?v=28',
  'js/core/config.js?v=28',
  'js/core/state.js?v=28',
  'js/core/settings.js?v=28',
  'js/platform/pwa.js?v=28',
  'js/audio/spectrum.js?v=28',
  'js/audio/recovery.js?v=28',
  'js/audio/diagnostics.js?v=28',
  'js/ui/common.js?v=28',
  'js/stations/model.js?v=28',
  'js/stations/api.js?v=28',
  'js/core/database.js?v=28',
  'js/favorites/store.js?v=28',
  'js/stations/artwork.js?v=28',
  'js/favorites/presets.js?v=28',
  'js/ui/station-cards.js?v=28',
  'js/favorites/sorting.js?v=28',
  'js/stations/discovery.js?v=28',
  'js/ui/menu.js?v=28',
  'js/audio/volume.js?v=28',
  'js/audio/player.js?v=28',
  'app.js?v=28',
  'radio.webp',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
].map(path => new URL(path, BASE).href);
const STATIC_PATHS = new Set(PRECACHE);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE.map(url => new Request(url, {cache:'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('radio-shell-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Do not intercept the Radio Browser API, radio streams, or remote station artwork.
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          event.waitUntil(cache.put(INDEX, response.clone()));
        }
        return response;
      } catch {
        return (await caches.match(INDEX)) || Response.error();
      }
    })());
    return;
  }

  if (STATIC_PATHS.has(url.href)) {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request)));
  }
});
