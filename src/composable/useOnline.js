import { ref, onMounted, onUnmounted } from 'vue'
import { currentOnlineStatus, subscribeOnlineStatus } from '@/utils/online'

export function useOnlineStatus({ immediate = true } = {}) {
  const online = ref(currentOnlineStatus())
  let unsubscribe

  const update = (status) => {
    online.value = status
  }

  onMounted(() => {
    unsubscribe = subscribeOnlineStatus(update, { immediate })
  })

  onUnmounted(() => {
    if (typeof unsubscribe === 'function') {
      unsubscribe()
    }
  })

  return { online }
}