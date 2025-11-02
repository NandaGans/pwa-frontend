// src/utils/photoHelper.js
export function extractPhotos(input) {
  if (!input) return []

  const toUrl = (v) => {
    if (!v) return null
    const raw = typeof v === 'string' ? v : v.url || v.path || ''
    if (!raw) return null
    // kalau sudah http(s) biarkan
    if (/^https?:\/\//i.test(raw)) return raw
    // fallback ke URL storage backend Laravel
    const BASE = import.meta.env.VITE_STORAGE_URL || '' // ex: http://localhost:8000/storage
    return BASE ? `${BASE.replace(/\/+$/, '')}/${raw.replace(/^\/+/, '')}` : raw
  }

  if (Array.isArray(input)) {
    return input.map(toUrl).filter(Boolean)
  }
  if (typeof input === 'string') {
    return input
      .split(',')
      .map((s) => s.trim())
      .map(toUrl)
      .filter(Boolean)
  }
  if (typeof input === 'object') {
    const u = toUrl(input)
    return u ? [u] : []
  }
  return []
}

export function openPhoto(url) {
  if (url) window.open(url, '_blank')
}
