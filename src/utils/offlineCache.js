// /src/utils/offlineCache.js
import localforage from 'localforage'

localforage.config({
  name: 'pwa-frontend',
  storeName: 'masterdata', // IndexedDB object store
})

function cleanParams(obj = {}) {
  const out = {}
  for (const k of Object.keys(obj).sort()) {
    const v = obj[k]
    if (v === null || v === undefined) continue
    // hanya izinkan primitif
    if (typeof v === 'object' || typeof v === 'function') continue
    out[k] = String(v)
  }
  return out
}

const KEY = (name, params = {}) => {
  const p = cleanParams(params)
  const qs = new URLSearchParams(p).toString()
  return qs ? `${name}?${qs}` : name
}

/** Simpan payload + meta (ts, etag/lastModified optional) */
export async function cacheSet(name, params, payload, meta = {}) {
  const key = KEY(name, params)
  const now = Date.now()
  await localforage.setItem(key, { payload, meta: { ...meta, savedAt: now } })
  return { key, savedAt: now }
}

/** Ambil dari cache. Return {payload, meta} | null */
export async function cacheGet(name, params) {
  const key = KEY(name, params)
  return (await localforage.getItem(key)) || null
}

/**
 * SWR: ambil cache dulu (cepat), lalu refresh.
 * Catatan: sekarang kita tulis cache juga saat ADA cache lama (untuk bump timestamp),
 * dan saat network gagal tapi cache sudah ada — opsional.
 */
export async function getStaleWhileRevalidate(
  name,
  params,
  fetcher,
  { ttlMs = 1000 * 60 * 60 * 12 } = {},
) {
  const cached = await cacheGet(name, params)
  const isFresh = cached && Date.now() - (cached.meta?.savedAt || 0) < ttlMs
  const firstData = cached?.payload ?? null

  let refreshed = null
  try {
    const net = await fetcher()
    await cacheSet(name, params, net.payload, net.meta)
    refreshed = net.payload
  } catch (e) {
    console.log('[SWR] network failed:', e?.message || e)
    // opsional: kalau ada cache lama, perbarui timestamp agar terlihat di devtools
    if (firstData) {
      await cacheSet(name, params, firstData, cached.meta || {})
    }
  }

  return {
    data: refreshed ?? firstData ?? [],
    from: refreshed ? 'network' : firstData ? 'cache' : 'empty',
    fresh: !!refreshed || isFresh,
  }
}
