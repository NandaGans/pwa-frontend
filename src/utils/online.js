const listeners = new Set()
let initialized = false

export function currentOnlineStatus() {
  if (typeof navigator === 'undefined') {
    return true
  }
  if (typeof navigator.onLine === 'boolean') {
    return navigator.onLine
  }
  return true
}

function notifyAll(status) {
  for (const listener of Array.from(listeners)) {
    try {
      listener(status)
    } catch (error) {
      console.error('[online] listener error', error)
    }
  }
}

const handleStatusChange = () => {
  notifyAll(currentOnlineStatus())
}

function ensureInitialized() {
  if (initialized) {
    return
  }
  if (typeof window === 'undefined') {
    return
  }
  window.addEventListener('online', handleStatusChange)
  window.addEventListener('offline', handleStatusChange)
  initialized = true
}

export function subscribeOnlineStatus(callback, { immediate = true } = {}) {
  if (typeof callback !== 'function') {
    throw new TypeError('subscribeOnlineStatus callback must be a function')
  }
  ensureInitialized()
  listeners.add(callback)
  if (immediate) {
    callback(currentOnlineStatus())
  }
  return () => {
    listeners.delete(callback)
  }
}

export function triggerOnlineRefresh() {
  handleStatusChange()
}