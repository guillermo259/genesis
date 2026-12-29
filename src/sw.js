// The build supplies the hashed filenames. A scope-specific cache keeps other
// GitHub Pages projects on this origin independent from the game.
const scope = self.registration.scope;
const cacheName = 'genesis:' + scope;
const absolute = (path) => new URL(path, scope).href;
const files = new Set(ASSETS.map(absolute));
const fallback = new Map(
  Object.entries(LANDSCAPES).map(([file, mini]) => [absolute(file), absolute(mini)]),
);
const fixed = [
  scope,
  absolute('genesis.svg'),
  absolute('manifest.webmanifest'),
  ...fallback.values(),
];
const deferred = new Set([...fallback.keys(), ...TEXTURES.map(absolute)]);

async function install() {
  const cache = await caches.open(cacheName);
  const existing = new Set((await cache.keys()).map((request) => request.url));
  // Keep a complete playable copy. Full landscapes and WebGL maps can be
  // fetched as needed. Reuse immutable files from the first page load.
  const missing = [...files].filter((url) => !existing.has(url) && !deferred.has(url));
  await cache.addAll([
    ...fixed.map((url) => new Request(url, { cache: 'no-cache' })),
    ...missing.map((url) => new Request(url, { cache: 'force-cache' })),
  ]);
}

self.addEventListener('install', (event) => event.waitUntil(install()));

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      const stale = (await cache.keys()).filter(
        (req) => !files.has(req.url) && !fixed.includes(req.url),
      );
      await Promise.all(stale.map((req) => cache.delete(req)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const path = request.url.split('?')[0];
  if (request.mode === 'navigate' && (path === scope || path === absolute('index.html'))) {
    // Only installation updates the cached HTML, together with its matching JS and CSS.
    event.respondWith(
      fetch(request).catch(async () => (await caches.open(cacheName)).match(scope)),
    );
    return;
  }
  if (!files.has(request.url) && !fixed.includes(request.url)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      // These are known static files. A module preload can send an Origin
      // header that was absent from the install request (Vary: Origin).
      const hit = await cache.match(request, { ignoreVary: true });
      if (hit) return hit;
      const mini = fallback.get(request.url);
      try {
        const response = await fetch(request);
        if (response.ok && response.type === 'basic') {
          event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
        } else if (mini) return cache.match(mini);
        return response;
      } catch (error) {
        if (mini) return cache.match(mini);
        throw error;
      }
    })(),
  );
});
