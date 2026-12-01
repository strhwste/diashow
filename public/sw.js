// diashow service worker — cache-first app shell.
// The app is fully client-side; this lets it load fast and work offline.
const CACHE = 'diashow-v4'
const SHELL = [
  '/diashow/index.html',
  '/diashow/manifest.json',
  '/diashow/icon.svg',
  '/diashow/icons/icon-192.png',
  '/diashow/icons/icon-512.png',
  '/diashow/icons/icon-512-maskable.png',
  '/diashow/icons/apple-touch-icon.png',
  '/diashow/icons/splash.png',
  '/diashow/cast/index.html',
  '/diashow/audio/slide-1.mp3',
  '/diashow/audio/slide-2.mp3',
  '/diashow/audio/slide-3.mp3'
]

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return
  const url = new URL(e.request.url)
  // Never cache local LAN sync / SSE / upload API calls
  if (url.pathname.includes('/api/')) return
  e.respondWith(
    caches.match(e.request).then((cached) => {
      const network = fetch(e.request)
        .then((res) => {
          if (res && res.status === 200 && (res.type === 'basic' || res.type === 'cors')) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(e.request, copy))
          }
          return res
        })
        .catch(() => cached)
      // Cache-first: serve from cache when present, otherwise fetch and cache.
      return cached || network
    })
  )
})
