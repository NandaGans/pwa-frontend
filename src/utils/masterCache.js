// src/utils/masterCache.js
import localforage from 'localforage'

export const masterForage = localforage.createInstance({
  name: 'pwa-frontend',
  storeName: 'masterdata',
  description: 'Cache master Periode & Komoditas',
  driver: [localforage.INDEXEDDB, localforage.LOCALSTORAGE],
})

export async function fetchWithCache(
  key,
  fetcher,
  { ttlMs = 7 * 24 * 3600 * 1000, revalidate = true } = {},
) {
  const now = Date.now()
  const cached = await masterForage.getItem(key) // { data, ts, etag?, lastModified? }
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true
  const fresh = cached && now - (cached.ts || 0) < ttlMs

  if (!online) {
    if (cached) {
      return cached.data
    }
    throw new Error('Offline & cache kosong: ' + key)
  }

  if (cached && fresh) {
    if (revalidate) {
      fetcher({ etag: cached.etag, lastModified: cached.lastModified })
        .then((res) => {
          if (res?.data) {
            masterForage.setItem(key, {
              data: res.data,
              etag: res.etag,
              lastModified: res.lastModified,
              ts: Date.now(),
            })
          }
        })
        .catch(() => {})
    }
    return cached.data
  }

  const res = await fetcher({ etag: cached?.etag, lastModified: cached?.lastModified })
  if (res?.data) {
    await masterForage.setItem(key, {
      data: res.data,
      etag: res.etag,
      lastModified: res.lastModified,
      ts: Date.now(),
    })
    return res.data
  }
  if (cached) {
    return cached.data
  } // 304
  throw new Error('Gagal memuat ' + key)
}
