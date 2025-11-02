import { ref, onMounted, onBeforeUnmount } from 'vue'
import { db } from '@/db'
import api from '@/services/http'

export function useOnlineSync() {
  const online = ref(navigator.onLine)
  const syncing = ref(false)

  async function flushQueue() {
    if (syncing.value) return
    syncing.value = true
    try {
      const jobs = await db.queue.toArray()
      for (const j of jobs) {
        try {
          const { entity, op, payload } = j
          // mapping endpoint
          if (entity === 'periodik' && op === 'create') await api.post('/periodik', payload)
          if (entity === 'kejadian' && op === 'create') await api.post('/kejadian', payload)
          // ... tambahkan entity lain
          await db.queue.delete(j.id)
          // eslint-disable-next-line no-unused-vars
        } catch (_) {
          break
        }
      }
    } finally {
      syncing.value = false
    }
  }

  const onOnline = () => {
    online.value = true
    flushQueue()
  }
  const onOffline = () => {
    online.value = false
  }

  onMounted(() => {
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('online', onOnline)
    window.removeEventListener('offline', onOffline)
  })

  return {
    online,
    syncing,
    flushQueue,
    enqueue: (e, o, p) => db.queue.add({ entity: e, op: o, payload: p, createdAt: Date.now() }),
  }
}
