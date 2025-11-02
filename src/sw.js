/// <reference lib="webworker" />
import { clientsClaim, setCacheNameDetails } from 'workbox-core'
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching'
import { registerRoute, setDefaultHandler } from 'workbox-routing'
import { NetworkFirst, StaleWhileRevalidate, CacheFirst } from 'workbox-strategies'
import { ExpirationPlugin } from 'workbox-expiration'
import { CacheableResponsePlugin } from 'workbox-cacheable-response'
import { BackgroundSyncPlugin } from 'workbox-background-sync'
import * as navigationPreload from 'workbox-navigation-preload'

// ====== Boot & housekeeping ======
self.skipWaiting()
clientsClaim()
setCacheNameDetails({ prefix: 'myapp', suffix: 'v1' }) // bump suffix saat ada perubahan besar

// Precache file build (diisi otomatis oleh VitePWA injectManifest)
precacheAndRoute(self.__WB_MANIFEST || [], {
  // cegah cache miss untuk query trivial (utm, fbclid, v=)
  ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^v$/],
})
cleanupOutdatedCaches()

// Aktifkan Navigation Preload untuk percepat HTML saat SW belum punya cache
navigationPreload.enable()

// ====== HTML shell (SPA) ======
// Gunakan NetworkFirst (dengan preload) + fallback ke precached shell
const htmlStrategy = new NetworkFirst({
  cacheName: 'html-shell',
  networkTimeoutSeconds: 3,
  plugins: [
    new CacheableResponsePlugin({ statuses: [0, 200] }),
    new ExpirationPlugin({ maxEntries: 20, purgeOnQuotaError: true }),
  ],
})
registerRoute(
  ({ request }) => request.mode === 'navigate',
  async (args) => {
    // coba gunakan response dari navigation preload kalau ada
    const preloaded = await args.event.preloadResponse
    if (preloaded) return preloaded
    try {
      return await htmlStrategy.handle(args)
    } catch {
      // fallback offline (pastikan kamu punya /offline.html di /public)
      return caches.match('/offline.html') || Response.error()
    }
  },
)

// (opsional) hangatkan cache HTML untuk halaman populer
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const reqs = ['/', '/index.html']
      const cache = await caches.open('html-shell')
      await cache.addAll(reqs)
    })(),
  )
})

// ====== Immutable hashed assets (JS/CSS/Font) -> CacheFirst ======
// Cocok untuk file build Vite: /assets/[name]-[hash].js|css|woff2
registerRoute(
  ({ request, url }) =>
    ['script', 'style', 'font'].includes(request.destination) &&
    url.pathname.startsWith('/assets/') &&
    /-[a-f0-9]{8,}\.(js|css|woff2)$/.test(url.pathname),
  new CacheFirst({
    cacheName: 'assets-immutable',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 365 * 24 * 3600 }),
    ],
  }),
)

// ====== Static non-hashed & images umum -> StaleWhileRevalidate ======
registerRoute(
  ({ request }) => ['image', 'style', 'script', 'font'].includes(request.destination),
  new StaleWhileRevalidate({
    cacheName: 'assets',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 30 * 24 * 3600 }),
    ],
  }),
)

// ====== Gambar bukti/upload besar -> CacheFirst terbatas ======
registerRoute(
  ({ url }) => url.pathname.startsWith('/storage/') || url.pathname.includes('/uploads/'),
  new CacheFirst({
    cacheName: 'images',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 7 * 24 * 3600 }),
    ],
  }),
)

// ====== API (GET) ======
// Catatan: hindari cache untuk endpoint auth atau data sangat volatile.
registerRoute(
  ({ url, request }) =>
    request.method === 'GET' &&
    url.origin === self.location.origin &&
    url.pathname.startsWith('/api/') &&
    !url.pathname.includes('/auth'),
  // Untuk data yang harus up-to-date → NetworkFirst (dengan cache tipis)
  new NetworkFirst({
    cacheName: 'api-get',
    networkTimeoutSeconds: 3,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 60 * 60 }),
    ],
  }),
)

// ====== API (POST/PUT/DELETE) offline-safe dengan Background Sync ======
const bgSync = new BackgroundSyncPlugin('api-write-queue', {
  maxRetentionTime: 24 * 60, // menit
})
registerRoute(
  ({ url, request }) =>
    url.origin === self.location.origin &&
    url.pathname.startsWith('/api/') &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method),
  new NetworkFirst({
    cacheName: 'api-write',
    plugins: [bgSync],
  }),
  'POST',
)

// ====== Default handler (jaga-jaga) ======
setDefaultHandler(
  new StaleWhileRevalidate({
    cacheName: 'default',
    plugins: [new CacheableResponsePlugin({ statuses: [0, 200] })],
  }),
)
