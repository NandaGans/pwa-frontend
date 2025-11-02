// src/main.js
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import piniaPersist from 'pinia-plugin-persistedstate'
import { kejadianIndexedDbPlugin } from '@/persist/IndexedDb'
import App from './App.vue'

import { Quasar, Notify } from 'quasar'
import quasarLang from 'quasar/lang/id'
import quasarIconSet from 'quasar/icon-set/material-icons'
import router from './router'
import { initApi } from '@/services/api'

import 'quasar/src/css/index.sass'
import '@quasar/extras/material-icons/material-icons.css'

// === Auth ===
import { restoreSession, setupResponseInterceptor } from '@/services/authService'
import { useAuthStore } from '@/stores/authStore'
import periodikAutoPushPlugin from '@/persist/periodikAutoPushPlugin'
import syncService from '@/services/syncService'

// ⛔️ HAPUS baris ini:
// await initApi()

const app = createApp(App)
const pinia = createPinia()
pinia.use(piniaPersist)
pinia.use(kejadianIndexedDbPlugin)
pinia.use(periodikAutoPushPlugin)
syncService.setupAuto()

app.use(pinia)
app.use(Quasar, {
  plugins: { Notify },
  lang: quasarLang,
  iconSet: quasarIconSet,
  config: { notify: { position: 'top', timeout: 3000 } },
})

async function boot() {
  // ✅ PANGGIL di sini supaya sebelum auth/session & sebelum router ready
  await initApi() // hanya inisialisasi axios (baseURL, dll) - tidak call API

  setupResponseInterceptor()

  const auth = useAuthStore()
  await auth.restore({ validate: false })
  await restoreSession({ validate: false })

  app.use(router)

  window.addEventListener('auth:logout', () => {
    try {
      auth?.$reset?.()
    } catch {
      console.error('Anda telah di logout')
    }
    router.push({ name: 'login' }).catch(() => {})
  })

  await router.isReady()
  app.mount('#app')
}

boot()
