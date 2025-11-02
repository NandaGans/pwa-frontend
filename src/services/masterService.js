import api from '@/services/api'
import { fetchWithCache } from '@/utils/masterCache'

async function fetchList(path, { etag, lastModified } = {}) {
  const headers = {}
  if (etag) {
    headers['If-None-Match'] = etag
  }
  if (lastModified) {
    headers['If-Modified-Since'] = lastModified
  }
  try {
    const res = await api.get(path, { headers })
    const newEtag = res.headers?.etag || res.headers?.ETag
    const newLast = res.headers?.['last-modified'] || res.headers?.['Last-Modified']
    const data = res?.data?.data ?? res?.data ?? []
    return { data, etag: newEtag, lastModified: newLast }
  } catch (err) {
    if (err?.response?.status === 304) {
      return { data: null }
    }
    throw err
  }
}

export function getPeriodeCached() {
  return fetchWithCache('periode:v1', (cond) => fetchList('/periode?no_paginate=1', cond))
}
export function getKomoditasCached() {
  return fetchWithCache('komoditas:v1', (cond) => fetchList('/komoditas?no_paginate=1', cond))
}
