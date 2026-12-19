const config = {"version":"18413f2bbd5dabfd","routes":["/","/en/","/guia/","/en/guide/","/guia/finales/","/en/guide/endings/","/guia/crisis/","/en/guide/crises/","/guia/resistencia-democratica/","/en/guide/democratic-resistance/","/guia/ganar-elecciones/","/en/guide/win-elections/","/guia/finales/control-de-medios/","/en/guide/endings/media-control/","/guia/medidas-1100-influencia/","/en/guide/1100-influence-cards/","/guia/influencia-automatica/","/en/guide/automatic-influence/","/about/","/privacy/","/contact/","/terms/"],"files":["/media/killdemocracy-flag-preview.webp","/media/killdemocracy-flag-locked.webp","/media/killdemocracy-government-map.webp","/media/killdemocracy-global-report.webp","/media/killdemocracy-crisis-tutorial.webp","/media/killdemocracy-report-media.webp","/media/killdemocracy-report-institutions.webp","/media/killdemocracy-report-opposition.webp","/media/killdemocracy-report-social.webp","/media/killdemocracy-report-international.webp","/media/killdemocracy-resist-opposition.webp","/media/killdemocracy-resist-institutions.webp","/media/killdemocracy-resist-media.webp","/media/killdemocracy-security-law.webp","/media/killdemocracy-client-network.webp","/media/killdemocracy-media-group.webp","/media/killdemocracy-measure-before.webp","/media/killdemocracy-measure-after.webp","/media/killdemocracy-measure-next.webp","/media/killdemocracy-title.webp","/media/killdemocracy-rally.webp","/media/killdemocracy-locked.webp","/media/killdemocracy-applied.webp","/media/killdemocracy-government.webp","/media/killdemocracy-crisis.webp","/media/killdemocracy-endings.webp","/media/killdemocracy-congress.webp","/media/killdemocracy-party.webp","/media/killdemocracy-victory.webp","/media/killdemocracy-summary.webp","/media/killdemocracy-first-run.webp","/media/killdemocracy-influence-loop.webp","/media/killdemocracy-meter-key.webp","/media/killdemocracy-crisis-check.webp","/media/killdemocracy-first-run-es.webp","/media/killdemocracy-influence-loop-es.webp","/media/killdemocracy-meter-key-es.webp","/media/killdemocracy-crisis-check-es.webp","/media/killdemocracy-home-context-es.webp","/media/killdemocracy-home-stores-es.webp","/media/killdemocracy-home-compatibility-es.webp","/media/killdemocracy-home-follow-es.webp","/media/killdemocracy-home-context.webp","/media/killdemocracy-home-stores.webp","/media/killdemocracy-home-compatibility.webp","/media/killdemocracy-home-follow.webp","/media/killdemocracy-campaign-chamber.webp","/media/killdemocracy-map-screenshot.webp","/media/killdemocracy-app-store-badge-es.svg","/media/killdemocracy-google-play-badge-es.webp","/media/killdemocracy-app-store-badge.svg","/media/killdemocracy-google-play-badge.webp","/media/killdemocracy-logo-192.png","/media/killdemocracy-logo-512.png","/assets/site.css?v=18a22b3a9339","/assets/site.js?v=0a87afb62655","/assets/guide-search.js?v=9604c3935e67","/assets/guide-updates.css?v=3eb588ce8cee","/assets/guide-updates.js?v=3c6faafcb502","/manifest.webmanifest"]};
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
