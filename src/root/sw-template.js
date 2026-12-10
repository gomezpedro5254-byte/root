/*
 * root/ service worker — generated at build time from src/root/sw-template.js.
 * Purpose: let the installed app open without a connection.
 * - Only same-origin GET requests are handled; everything else is ignored.
 * - Pages (home + every app): network first (to get updates), cache as fallback.
 * - Static files (hashed names): cache first.
 * No data is ever sent anywhere: user data lives in localStorage, not here.
 */
const CACHE = 'root-__VERSION__'
const PRECACHE = __PRECACHE__
// Survives site updates: these files change only with a new Tesseract version.
const TESS_CACHE = 'root-tess-7.0.0'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('root-') && k !== CACHE && k !== TESS_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(url.origin + url.pathname, copy))
          }
          return res
        })
        .catch(() =>
          caches
            .match(url.origin + url.pathname, { ignoreSearch: true })
            .then((hit) => hit || caches.match('./', { ignoreSearch: true })),
        ),
    )
    return
  }

  // Text-recognition files of root / cuaderno (large, not precached):
  // kept after their first use so reading photos also works offline.
  if (url.pathname.includes('/cuaderno/tess/')) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone()
              caches.open(TESS_CACHE).then((c) => c.put(req, copy))
            }
            return res
          }),
      ),
    )
    return
  }

  event.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)))
})
