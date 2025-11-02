// src/utils/url.js
export function toAssetUrl(path) {
  if (!path) return ''

  if (/^https?:\/\//i.test(path)) return path

  const base = (import.meta.env.VITE_ASSET_BASE_URL || '').replace(/\/+$/, '') // trim trailing /
  let clean = String(path).replace(/^\/+/, '') // trim leading /

  if (!clean.startsWith('storage/')) {
    clean = `storage/${clean}`
  }

  return `${base}/${clean}`
}
