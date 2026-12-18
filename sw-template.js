// Service worker for offline use. Generated into dist/sw.js at build time by
// the `pwa-sw` plugin in vite.config.ts, which fills in the version and the
// list of files to cache (every file in dist). A new build → new version → old cache dropped.
const VERSION = '__VERSION__';
const CACHE = `earlessly-${VERSION}`;
const RUNTIME = 'earlessly-runtime';
const PRECACHE = __PRECACHE__;
// Third-party files the page loads (Tailwind runtime, font CSS). Cached so the
// app still renders offline; fetched no-cors because they're plain <script>/<link>.
const EXTERNAL = [
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(PRECACHE);
    const rt = await caches.open(RUNTIME);
    await Promise.all(EXTERNAL.map(async (url) => {
      try {
        const res = await fetch(new Request(url, { mode: 'no-cors' }));
        await rt.put(url, res);
      } catch { /* offline during install — picked up on a later visit */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('earlessly-') && k !== CACHE && k !== RUNTIME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Page itself: network first so updates show up when online, cache when offline.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        const cache = await caches.open(CACHE);
        cache.put('./', res.clone());
        return res;
      } catch {
        return (await caches.match('./')) || (await caches.match('index.html')) || Response.error();
      }
    })());
    return;
  }

  // Own files (hashed JS, icons): cache first.
  if (url.origin === self.location.origin) {
    event.respondWith((async () => (await caches.match(req)) || fetch(req))());
    return;
  }

  // Third-party (Tailwind, fonts): serve cached copy, refresh it in the background.
  event.respondWith((async () => {
    const cache = await caches.open(RUNTIME);
    const cached = await cache.match(req, { ignoreVary: true });
    const network = fetch(req).then((res) => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }).catch(() => undefined);
    if (cached) { event.waitUntil(network); return cached; }
    return (await network) || Response.error();
  })());
});
