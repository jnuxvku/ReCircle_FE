// Simple offline cache: the app shell works without a network.
// Map tiles and API calls are not cached.
const CACHE = 'recircle-v4'
const SHELL = ['./', './manifest.webmanifest', './favicon.svg?v=4', './icon-192.png?v=4', './icon-512.png?v=4']

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(async (c) => {
        await c.addAll(SHELL)
        // Also store the built JS/CSS files that index.html points to.
        const html = await (await fetch('./')).text()
        const files = [...html.matchAll(/(?:src|href)="(\.?\/?assets\/[^"]+)"/g)].map((m) => m[1])
        await c.addAll(files.map((f) => new URL(f, self.registration.scope).href))
      })
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  // Pages: try the network first so a new version shows up, fall back to the cache offline.
  if (req.mode === 'navigate') {
    // Only the app's own start page is cached as the app shell. Other pages on the site (such as /presentation/) go straight to the network.
    if (url.pathname !== new URL(self.registration.scope).pathname) return
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('./', copy))
          return res
        })
        .catch(() => caches.match('./')),
    )
    return
  }
  // Files (hashed JS/CSS, icons): cache first.
  e.respondWith(
    caches.match(req, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
          }
          return res
        }),
    ),
  )
})
