const config = {"version":"ab35424e1b4d287a","routes":["/","/en/","/guia/","/en/guide/","/guia/finales/","/en/guide/endings/","/about/","/privacy/","/contact/","/terms/"],"files":["/media/killdemocracy-title.webp","/media/killdemocracy-rally.webp","/media/killdemocracy-locked.webp","/media/killdemocracy-applied.webp","/media/killdemocracy-government.webp","/media/killdemocracy-crisis.webp","/media/killdemocracy-endings.webp","/media/killdemocracy-congress.webp","/media/killdemocracy-party.webp","/media/killdemocracy-victory.webp","/media/killdemocracy-summary.webp","/media/killdemocracy-first-run.webp","/media/killdemocracy-influence-loop.webp","/media/killdemocracy-meter-key.webp","/media/killdemocracy-crisis-check.webp","/media/killdemocracy-first-run-es.webp","/media/killdemocracy-influence-loop-es.webp","/media/killdemocracy-meter-key-es.webp","/media/killdemocracy-crisis-check-es.webp","/media/killdemocracy-home-context-es.webp","/media/killdemocracy-home-stores-es.webp","/media/killdemocracy-home-compatibility-es.webp","/media/killdemocracy-home-follow-es.webp","/media/killdemocracy-home-context.webp","/media/killdemocracy-home-stores.webp","/media/killdemocracy-home-compatibility.webp","/media/killdemocracy-home-follow.webp","/media/killdemocracy-campaign-chamber.webp","/media/killdemocracy-map-screenshot.webp","/media/killdemocracy-app-store-badge-es.svg","/media/killdemocracy-google-play-badge-es.webp","/media/killdemocracy-app-store-badge.svg","/media/killdemocracy-google-play-badge.webp","/media/killdemocracy-logo-192.png","/media/killdemocracy-logo-512.png","/assets/site.css?v=11415f70bce5","/assets/site.js?v=9947e8749c23","/manifest.webmanifest"]};
const prefix = 'killdemocracy-guide:';
const cacheName = `${prefix}${config.version}`;
const assets = new Set(config.files);
const routes = new Set(config.routes);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(config.files.concat(config.routes))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((key) => key.startsWith(prefix) && key !== cacheName)
    .map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' && !url.search && routes.has(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      try {
        const response = await fetch(request);
        if (response.ok && !response.redirected && !response.headers.get('Cache-Control')?.includes('no-store')) {
          try { await cache.put(url.pathname, response.clone()); } catch { /* Continue with the response if storage is full. */ }
        }
        return response;
      } catch {
        return await cache.match(url.pathname) || await cache.match('/') || Response.error();
      }
    })());
    return;
  }
  const resource = url.pathname + url.search;
  if (assets.has(resource)) event.respondWith(caches.open(cacheName).then(async (cache) => await cache.match(resource) || fetch(request)));
});
