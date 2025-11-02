import localforage from 'localforage'
import { currentOnlineStatus, subscribeOnlineStatus } from '@/utils/online'

const STORE_ID = 'kejadian'
const STORAGE_KEY = 'pwa-frontend'
const PERSISTED_FIELDS = [
  'byId',
  'ids',
  'total',
  'filters',
  'page',
  'per_page',
  'lastServerTs',
  'outbox',
]

const kejadianForage = localforage.createInstance({
  name: 'pwa-frontend',
  storeName: STORE_ID,
  description: 'Snapshot state Kejadian (Pinia + IndexedDB)',
  driver: [localforage.INDEXEDDB, localforage.LOCALSTORAGE],
})

let persistQueue = Promise.resolve()
let pushQueuePromise = null

function pickPersistedState(state) {
  const snapshot = {}
  for (const key of PERSISTED_FIELDS) {
    if (state[key] !== undefined) {
      snapshot[key] = state[key]
    }
  }
  // pastikan tersimpan sebagai plain JSON
  return JSON.parse(JSON.stringify(snapshot))
}

async function hydrateStore(store) {
  try {
    const savedState = await kejadianForage.getItem(STORAGE_KEY)
    if (savedState && typeof savedState === 'object') {
      store.$patch((current) => {
        for (const key of PERSISTED_FIELDS) {
          if (Object.prototype.hasOwnProperty.call(savedState, key)) {
            current[key] = savedState[key]
          }
        }
      })
    }
  } catch (error) {
    console.error('[KejadianIndexedDb] gagal memuat state dari IndexedDB', error)
  }
}

function schedulePersist(snapshot) {
  persistQueue = persistQueue
    .then(() => kejadianForage.setItem(STORAGE_KEY, snapshot))
    .catch((error) => {
      console.error('[KejadianIndexedDb] gagal menyimpan state ke IndexedDB', error)
    })
}

export const kejadianIndexedDbPlugin = ({ store }) => {
  if (store.$id !== STORE_ID) {
    return
  }

  const hydration = hydrateStore(store)

  const tryFlushOutbox = () => {
    if (!store?.pushPending || !Array.isArray(store.outbox) || store.outbox.length === 0) {
      return pushQueuePromise || Promise.resolve()
    }
    if (!currentOnlineStatus()) {
      return pushQueuePromise || Promise.resolve()
    }
    if (pushQueuePromise) {
      return pushQueuePromise
    }

    pushQueuePromise = Promise.resolve()
      .then(() => store.pushPending())
      .catch((error) => {
        console.error('[KejadianIndexedDb] gagal menjalankan pushPending', error)
      })
      .finally(() => {
        pushQueuePromise = null
      })

    return pushQueuePromise
  }

  const unsubscribeOnline = subscribeOnlineStatus(
    (status) => {
      if (status) {
        tryFlushOutbox()
      }
    },
    { immediate: false },
  )

  hydration
    .catch(() => {})
    .then(() => {
      if (currentOnlineStatus()) {
        tryFlushOutbox()
      }
    })

  store.$subscribe(
    (_mutation, state) => {
      hydration
        .catch(() => {})
        .then(() => {
          const snapshot = pickPersistedState(state)
          schedulePersist(snapshot)
          if (Array.isArray(state.outbox) && state.outbox.length > 0) {
            tryFlushOutbox()
          }
        })
    },
    { detached: true },
  )

  if (typeof store.$dispose === 'function') {
    const originalDispose = store.$dispose.bind(store)
    store.$dispose = () => {
      if (typeof unsubscribeOnline === 'function') {
        unsubscribeOnline()
      }
      originalDispose()
    }
  }
}

export async function clearKejadianIndexedDb() {
  try {
    await kejadianForage.removeItem(STORAGE_KEY)
  } catch (error) {
    console.error('[KejadianIndexedDb] gagal menghapus state di IndexedDB', error)
  }
}

export async function getKejadianSnapshot() {
  try {
    const data = await kejadianForage.getItem(STORAGE_KEY)
    return data && typeof data === 'object' ? data : null
  } catch (error) {
    console.error('[KejadianIndexedDb] gagal mengambil snapshot IndexedDB', error)
    return null
  }
}
