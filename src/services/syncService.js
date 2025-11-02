// src/services/syncService.js
// Sinkronisasi offline-first (queue internal) + dorong outbox store (periodik/kejadian)

import dataPeriodikService from '@/services/periodikService' // pastikan nama file tepat
import kejadianService from '@/services/kejadianService' // optional, jika ada

/**
 * Model → service pemanggil API
 * Sesuaikan dengan endpoint backend (umumnya kebab-case: /data-periodik, /kejadian, dst.)
 */
const MODEL_SERVICE = {
  periodik: dataPeriodikService,
  kejadian: kejadianService,
}

/** Key penyimpanan lokal */
const STORAGE = {
  QUEUE: 'sync_queue_v1', // antrian operasi offline milik syncService
  CACHE: {
    periodik: 'cache_periodik_v1',
    kejadian: 'cache_kejadian_v1',
  },
}

/* =========================
 * Util JSON storage sederhana
 * ========================= */
export function readJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch (e) {
    console.warn('[syncService.readJSON] parse gagal', e)
    return fallback
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch (e) {
    console.warn('[syncService.writeJSON] gagal', e)
    return false
  }
}

/* =========================
 * Queue internal syncService
 * ========================= */
function getQueue() {
  return readJSON(STORAGE.QUEUE, []) || []
}
function setQueue(items) {
  writeJSON(STORAGE.QUEUE, items || [])
}
function enqueue(item) {
  const q = getQueue()
  q.push(item)
  setQueue(q)
}
function dequeueByIndex(idx) {
  const q = getQueue()
  q.splice(idx, 1)
  setQueue(q)
}

const uid = () => `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
const isOnline = () => (typeof navigator !== 'undefined' ? navigator.onLine : true)

/** Deteksi error jaringan (axios-like) */
function isNetworkError(err) {
  const code = err?.code || err?.response?.status
  if (code === 'ERR_NETWORK') {
    return true
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true
  }
  if (!err?.response) {
    return true
  }
  return false
}

/* =========================
 * Dorong outbox milik STORE
 * =========================
 * Agar tidak menggandakan sistem antrean, kita selalu
 * memprioritaskan outbox milik store untuk model yang memilikinya.
 */
async function pushStoreOutboxes() {
  // Periodik (wajib)
  try {
    const { usePeriodikStore } = await import('@/stores/periodikstore') // pastikan nama file-nya
    if (typeof usePeriodikStore === 'function') {
      const s = usePeriodikStore()
      if (typeof s.pushPending === 'function') {
        await s.pushPending()
      }
    }
  } catch (e) {
    console.log(e)
    // Tidak fatal; mungkin store belum ada atau nama file berbeda
    // console.debug('[syncService] skip periodik store push', e)
  }

  // Kejadian (opsional)
  try {
    const { useKejadianStore } = await import('@/stores/KejadianStore') // kalau tidak ada, akan kena catch
    if (typeof useKejadianStore === 'function') {
      const s = useKejadianStore()
      if (typeof s.pushPending === 'function') {
        await s.pushPending()
      }
    }
  } catch (e) {
    console.log(e)
  }
}

/* =====================================
 * Dorong queue internal milik syncService
 * ===================================== */
async function pushServiceQueue() {
  if (!isOnline()) {
    return { pushed: 0, failed: getQueue().length }
  }

  let pushed = 0
  let failed = 0

  let q = getQueue()
  let i = 0
  while (i < q.length) {
    const item = q[i]
    const svc = MODEL_SERVICE[item.model]
    try {
      if (!svc) {
        throw new Error(`Service tidak ditemukan untuk model: ${item.model}`)
      }

      switch (item.action) {
        case 'create': {
          // payload: { data }
          await svc.create(item.payload?.data ?? item.payload ?? {})
          break
        }
        case 'update': {
          // payload: { id, data }
          const id = item.payload?.id
          if (!id) {
            throw new Error('Update membutuhkan payload.id')
          }
          await svc.update(id, item.payload?.data ?? {})
          break
        }
        case 'remove': {
          // payload: { id }
          const id = item.payload?.id
          if (!id) {
            throw new Error('Remove membutuhkan payload.id')
          }
          await (svc.remove?.(id) ?? svc.delete?.(id))
          break
        }
        case 'submit': {
          // payload: { id }
          const id = item.payload?.id
          if (!id) {
            throw new Error('Submit membutuhkan payload.id')
          }
          if (typeof svc.submit !== 'function') {
            // fallback: update status jadi diajukan jika API submit tidak ada
            await svc.update?.(id, { status: 'diajukan' })
          } else {
            await svc.submit(id)
          }
          break
        }
        default:
          throw new Error(`Action tidak dikenal: ${item.action}`)
      }

      // sukses → hapus item dari queue tanpa menaikkan i
      dequeueByIndex(i)
      pushed++
      q = getQueue()
      continue
    } catch (err) {
      if (isNetworkError(err)) {
        // putus koneksi → hentikan, sisanya dicoba lagi nanti
        failed = q.length - i
        break
      }
      // error validasi/server → buang item ini, lanjut berikutnya
      console.warn(
        '[syncService] drop item gagal',
        item,
        err?.response?.status,
        err?.response?.data || err?.message,
      )
      dequeueByIndex(i)
      q = getQueue()
      continue
    }
  }

  return { pushed, failed }
}

/* =========================
 * Cache offline untuk listing
 * ========================= */
function getCache(model) {
  const key = STORAGE.CACHE[model]
  return key ? readJSON(key, []) || [] : []
}
function setCache(model, rows) {
  const key = STORAGE.CACHE[model]
  if (!key) {
    return
  }
  writeJSON(key, Array.isArray(rows) ? rows : [])
}

/** Tarik data terbaru untuk cache offline */
async function pullFresh() {
  const result = { periodik: 0, kejadian: 0 }

  async function pullModel(model, svc) {
    try {
      const res = await svc.list?.({ no_paginate: 1 }) // kalau tidak didukung, backend boleh abaikan param ini
      const payload = res?.data?.data ?? res?.data ?? []
      const rows = Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload)
          ? payload
          : []
      setCache(model, rows)
      return rows.length
    } catch (err) {
      console.warn(`[syncService] gagal pull ${model}`, err?.response?.status, err?.message)
      return 0
    }
  }

  if (MODEL_SERVICE.periodik?.list) {
    result.periodik = await pullModel('periodik', MODEL_SERVICE.periodik)
  }
  if (MODEL_SERVICE.kejadian?.list) {
    result.kejadian = await pullModel('kejadian', MODEL_SERVICE.kejadian)
  }

  return result
}

/* =========================
 * Orkestrator utama (run)
 * ========================= */
let isRunning = false

async function run() {
  if (isRunning) {
    return { pushed: { stores: 0, queue: 0 }, pulled: { periodik: 0, kejadian: 0 } }
  }
  isRunning = true
  try {
    let pushedStores = 0
    let pushedQueue = 0

    if (isOnline()) {
      // 1) Dorong outbox milik STORE (prioritas)
      try {
        await pushStoreOutboxes()
        pushedStores = 1 // indikator eksekusi (bukan hitungan item)
      } catch {
        Error
      }

      // 2) Dorong queue internal syncService (jika dipakai modul lain)
      const r = await pushServiceQueue()
      pushedQueue = r.pushed
    }

    // 3) Pull cache fresh
    const pulled = isOnline() ? await pullFresh() : { periodik: 0, kejadian: 0 }

    // Broadcast event (opsional)
    try {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('app:sync-done', {
            detail: {
              pushed: { stores: pushedStores, queue: pushedQueue },
              pulled,
              at: new Date().toISOString(),
            },
          }),
        )
      }
    } catch {
      Error
    }

    return { pushed: { stores: pushedStores, queue: pushedQueue }, pulled }
  } finally {
    isRunning = false
  }
}

/* =========================
 * API antrian untuk modul yang
 * masih ingin titip di syncService
 * ========================= */
function queueCreate(model, data) {
  enqueue({
    id: uid(),
    model,
    action: 'create',
    payload: { data },
    createdAt: new Date().toISOString(),
  })
}
function queueUpdate(model, id, data) {
  enqueue({
    id: uid(),
    model,
    action: 'update',
    payload: { id, data },
    createdAt: new Date().toISOString(),
  })
}
function queueRemove(model, id) {
  enqueue({
    id: uid(),
    model,
    action: 'remove',
    payload: { id },
    createdAt: new Date().toISOString(),
  })
}
function queueSubmit(model, id) {
  enqueue({
    id: uid(),
    model,
    action: 'submit',
    payload: { id },
    createdAt: new Date().toISOString(),
  })
}
function clearQueue() {
  setQueue([])
}
function size() {
  return getQueue().length
}

/* =========================
 * Auto hook (optional)
 * =========================
 * Pasang listener supaya sinkron jalan sendiri ketika:
 * - Kembali online
 * - Tab kembali aktif
 */
let isAutoSetup = false
function setupAuto() {
  if (isAutoSetup) {
    return
  }
  isAutoSetup = true

  const onOnline = () => run()
  const onVisible = () => {
    if (document.visibilityState === 'visible' && isOnline()) {
      run()
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline)
    document?.addEventListener?.('visibilitychange', onVisible)
  }
}

export default {
  // utama
  run,
  setupAuto,

  // antrian internal (opsional)
  queueCreate,
  queueUpdate,
  queueRemove,
  queueSubmit,
  clearQueue,
  size,

  // cache
  getCache,

  // utils
  isOnline,
  readJSON,
  writeJSON,
}
