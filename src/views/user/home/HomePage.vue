<template>
  <q-page class="q-pa-md">
    <!-- Header / App Bar -->
    <q-toolbar class="q-pa-none q-mb-md">
      <q-toolbar-title class="text-weight-medium">
        Dashboard Desa {{ desaName || '-' }}
      </q-toolbar-title>

      <q-btn
        flat
        round
        dense
        icon="cloud_upload"
        :color="syncColor"
        :title="syncTitle"
        :disable="!isOnline || syncingBtn"
        @click="onManualSync"
        aria-label="Sinkronisasi data"
      />
      <q-btn flat round dense icon="account_circle" aria-label="Profil" @click="onGoProfile" />
    </q-toolbar>

    <!-- Ringkasan -->
    <div class="row q-col-gutter-sm" aria-live="polite">
      <div class="col-6">
        <q-card
          class="rounded-borders"
          bordered
          clickable
          role="button"
          aria-label="Buka Data Periodik"
          @click="onOpenPeriodik"
        >
          <q-card-section class="q-pa-sm">
            <div class="row items-center no-wrap">
              <q-icon name="insights" size="28px" class="q-mr-sm" />
              <div class="text-subtitle2">Data Periodik</div>
            </div>

            <div v-if="!loadingSummary" class="q-mt-sm text-h5">
              {{ summary.periodik.total }}
            </div>
            <q-skeleton v-else type="text" width="40%" height="28px" class="q-mt-sm" />

            <div v-if="!loadingSummary" class="text-caption text-grey-7">
              Diajukan: {{ summary.periodik.pending }}
            </div>
            <q-skeleton v-else type="text" width="60%" />
          </q-card-section>
        </q-card>
      </div>

      <div class="col-6">
        <q-card
          class="rounded-borders"
          bordered
          clickable
          role="button"
          aria-label="Buka Laporan Kejadian"
          @click="onOpenKejadian"
        >
          <q-card-section class="q-pa-sm">
            <div class="row items-center no-wrap">
              <q-icon name="warning_amber" size="28px" class="q-mr-sm" />
              <div class="text-subtitle2">Laporan Kejadian</div>
            </div>

            <div v-if="!loadingSummary" class="q-mt-sm text-h5">
              {{ summary.kejadian.open }}
            </div>
            <q-skeleton v-else type="text" width="40%" height="28px" class="q-mt-sm" />

            <div v-if="!loadingSummary" class="text-caption text-grey-7">
              Diajukan {{ summary.kejadian.pending }}
            </div>
            <q-skeleton v-else type="text" width="60%" />
          </q-card-section>
        </q-card>
      </div>
    </div>

    <!-- Status koneksi / sinkron -->
    <div class="q-mt-lg text-caption text-grey-7" aria-live="polite">
      <q-icon :name="isOnline ? 'wifi' : 'wifi_off'" class="q-mr-xs" />
      <span>{{ isOnline ? 'Online' : 'Offline' }}</span>
      <span v-if="lastSync" class="q-ml-sm">
        • Sinkron terakhir: {{ formatDateTime(lastSync) }}
      </span>
    </div>
  </q-page>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { date, Notify } from 'quasar'

// Services
import { restoreSession, getCurrentUser } from '@/services/authService'
import periodikService from '@/services/periodikService'
import kejadianService from '@/services/kejadianService'
import syncService from '@/services/syncService'
import { cacheGet, cacheSet } from '@/utils/offlineHome'

// ====== State dasar ======
const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true)
const lastSync = ref(null)
const desaName = ref('')
const loadingSummary = ref(true)
const syncingBtn = ref(false)

// Ringkasan
const summary = reactive({
  periodik: { total: 0, pending: 0 },
  kejadian: { open: 0, pending: 0 },
})

// Tombol sinkron
const syncColor = computed(() => (isOnline.value ? 'primary' : 'grey'))
const syncTitle = computed(() => (isOnline.value ? 'Sinkronisasi' : 'Offline'))

// ====== Lifecycle & Events ======
function onOnline() {
  isOnline.value = true
}
function onOffline() {
  isOnline.value = false
}
async function onVisibilityChange() {
  // Saat tab kembali aktif & online → refresh ringan
  if (document.visibilityState === 'visible' && isOnline.value) {
    await refreshSummaryIdle()
  }
}
async function onAppSyncDone() {
  lastSync.value = new Date()
  await cacheSet('dashboard:lastSync', lastSync.value)
  await refreshSummaryIdle()
}

onMounted(async () => {
  // event listeners (passive true untuk Lighthouse)
  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline, { passive: true })
    window.addEventListener('offline', onOffline, { passive: true })
    window.addEventListener('app:sync-done', onAppSyncDone, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange, { passive: true })
  }

  // cache-first
  const cachedSummary = await cacheGet('dashboard:summary', null)
  if (cachedSummary) {
    applySummarySafely(cachedSummary)
    loadingSummary.value = false
  }
  const cachedLastSync = await cacheGet('dashboard:lastSync', null)
  if (cachedLastSync) lastSync.value = cachedLastSync

  // user → nama desa
  try {
    await restoreSession({ validate: true, validateEndpoint: '/user' })
    const me = getCurrentUser()?.data ?? getCurrentUser()
    const maybeName = me?.desa
    desaName.value =
      me?.desa_name ||
      (typeof maybeName === 'string' && !/^\d+$/.test(maybeName) ? maybeName : null) ||
      '-'
  } catch (e) {
    console.warn('restore session gagal; desaName "-"', e)
  }

  // init summary di idle agar TTI cepat
  await refreshSummaryIdle()
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('online', onOnline, { passive: true })
    window.removeEventListener('offline', onOffline, { passive: true })
    window.removeEventListener('app:sync-done', onAppSyncDone, { passive: true })
    document.removeEventListener('visibilitychange', onVisibilityChange, { passive: true })
  }
})

// ====== Sinkron ======
const SYNC_DEBOUNCE_MS = 1200
let _lastSyncClick = 0
async function onManualSync() {
  // debounce klik sinkron
  const now = Date.now()
  if (now - _lastSyncClick < SYNC_DEBOUNCE_MS) return
  _lastSyncClick = now

  if (typeof syncService?.isOnline === 'function' && !syncService.isOnline()) {
    Notify.create({ type: 'warning', message: 'Tidak bisa sinkron saat offline' })
    return
  }
  syncingBtn.value = true
  try {
    await syncService.run()
    lastSync.value = new Date()
    await cacheSet('dashboard:lastSync', lastSync.value)
    await refreshSummaryIdle()
    Notify.create({ type: 'positive', message: 'Sinkronisasi selesai' })
  } catch (e) {
    console.error(e)
    Notify.create({ type: 'negative', message: 'Sinkronisasi gagal' })
  } finally {
    syncingBtn.value = false
  }
}

// ====== Summary (cache-first → network) ======
function applySummarySafely(src) {
  try {
    summary.periodik.total = Number(src?.periodik?.total ?? 0)
    summary.periodik.pending = Number(src?.periodik?.pending ?? 0)
    summary.kejadian.open = Number(src?.kejadian?.open ?? 0)
    summary.kejadian.pending = Number(src?.kejadian?.pending ?? 0)
  } catch (e) {
    console.warn('applySummarySafely', e)
  }
}

async function refreshSummaryIdle() {
  // Jalankan di idle/tidak blok UI
  await new Promise((res) =>
    window.requestIdleCallback ? requestIdleCallback(res, { timeout: 600 }) : setTimeout(res, 0),
  )
  await initSummary()
}

async function initSummary() {
  loadingSummary.value = true
  try {
    const [p, k] = await Promise.allSettled([fetchPeriodikSummary(), fetchKejadianSummary()])
    const pVal =
      p.status === 'fulfilled'
        ? p.value
        : { approved: summary.periodik.total, diajukan: summary.periodik.pending }
    const kVal =
      k.status === 'fulfilled'
        ? k.value
        : { approved: summary.kejadian.open, diajukan: summary.kejadian.pending }

    summary.periodik.total = pVal.approved
    summary.periodik.pending = pVal.diajukan
    summary.kejadian.open = kVal.approved
    summary.kejadian.pending = kVal.diajukan

    await cacheSet('dashboard:summary', JSON.parse(JSON.stringify(summary)))
    if (lastSync.value) await cacheSet('dashboard:lastSync', lastSync.value)
  } catch (e) {
    console.error('initSummary', e)
  } finally {
    loadingSummary.value = false
  }
}

// Util: total fleksibel dari response
function readTotal(res) {
  const payload = res?.data?.data ?? res?.data
  if (Array.isArray(payload)) return payload.length
  if (payload?.total != null) return Number(payload.total)
  if (payload?.meta?.total != null) return Number(payload.meta.total)
  if (Array.isArray(payload?.data)) return payload.data.length
  return 0
}

// Network helper: timeout + abort
async function withTimeout(promiseFactory, ms = 8000) {
  const controller = new AbortController()
  const id = setTimeout(() => controller.abort('timeout'), ms)
  try {
    const res = await promiseFactory(controller.signal)
    return res
  } finally {
    clearTimeout(id)
  }
}

// ====== PERIODIK ======
async function fetchPeriodikSummary() {
  // Endpoint summary jika ada
  if (typeof periodikService?.summary === 'function') {
    try {
      const res = await withTimeout((signal) => periodikService.summary({ scope: 'me', signal }))
      const data = res?.data?.data ?? res?.data ?? {}
      const approved = Number(data.approved ?? data.disetujui ?? data.terverifikasi ?? 0)
      const diajukan = Number(data.diajukan ?? data.pending ?? 0)
      return { approved, diajukan }
    } catch (e) {
      console.warn('periodikService.summary gagal, fallback ke list()', e)
    }
  }
  // Fallback via list()
  const [okRes, ajukanRes] = await Promise.all([
    withTimeout((signal) => periodikService.list({ per_page: 1, status: 'disetujui', signal })),
    withTimeout((signal) => periodikService.list({ per_page: 1, status: 'diajukan', signal })),
  ])
  const approved = readTotal(okRes)
  const diajukan = readTotal(ajukanRes)
  return { approved, diajukan }
}

// ====== KEJADIAN ======
async function fetchKejadianSummary() {
  if (typeof kejadianService?.summary === 'function') {
    try {
      const res = await withTimeout((signal) => kejadianService.summary({ scope: 'me', signal }))
      const data = res?.data?.data ?? res?.data ?? {}
      const approved = Number(data.approved ?? data.disetujui ?? data.terverifikasi ?? 0)
      const diajukan = Number(data.diajukan ?? data.pending ?? 0)
      return { approved, diajukan }
    } catch (e) {
      console.warn('kejadianService.summary gagal, fallback ke list()', e)
    }
  }
  const [okRes, ajukanRes] = await Promise.all([
    withTimeout((signal) => kejadianService.list({ per_page: 1, status: 'disetujui', signal })),
    withTimeout((signal) => kejadianService.list({ per_page: 1, status: 'diajukan', signal })),
  ])
  const approved = readTotal(okRes)
  const diajukan = readTotal(ajukanRes)
  return { approved, diajukan }
}

// ====== UI helpers & Navigation ======
function formatDateTime(d) {
  if (!d) return '-'
  try {
    return date.formatDate(d, 'DD MMM YYYY HH:mm')
  } catch {
    return String(d)
  }
}
function onOpenPeriodik() {
  goRoute('/user/periodik')
}
function onOpenKejadian() {
  goRoute('/user/kejadian')
}
function onGoProfile() {
  goRoute('/user/profile')
}

function goRoute(path) {
  if (typeof window !== 'undefined') {
    const r = window?.$router
    if (r?.push) r.push(path)
    else location.hash ? (location.hash = '#' + path) : (location.href = path)
  }
}
</script>

<style scoped>
.rounded-borders {
  border-radius: 12px;
}

/* reduce motion for users pref */
@media (prefers-reduced-motion: reduce) {
  * {
    animation: none !important;
    transition: none !important;
  }
}
</style>
