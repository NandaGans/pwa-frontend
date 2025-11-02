// utils/OfflineHome.js
const DB_NAME = 'pwa-frontend'
const STORE = 'homeData'
let dbPromise = null

function hasIndexedDB() {
  return typeof indexedDB !== 'undefined'
}

function openDB() {
  if (!hasIndexedDB()) return null
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

export async function cacheSet(key, value) {
  try {
    const db = await openDB()
    if (db) {
      await new Promise((res, rej) => {
        const tx = db.transaction(STORE, 'readwrite')
        tx.objectStore(STORE).put(value, key)
        tx.oncomplete = res
        tx.onerror = () => rej(tx.error)
      })
    } else {
      localStorage.setItem(key, JSON.stringify(value))
    }
  } catch {
    localStorage.setItem(key, JSON.stringify(value))
  }
}

export async function cacheGet(key, fallback = null) {
  try {
    const db = await openDB()
    if (db) {
      const out = await new Promise((res, rej) => {
        const tx = db.transaction(STORE, 'readonly')
        const req = tx.objectStore(STORE).get(key)
        req.onsuccess = () => res(req.result ?? fallback)
        req.onerror = () => rej(req.error)
      })
      return out ?? fallback
    }
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  }
}
