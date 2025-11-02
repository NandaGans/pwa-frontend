<template>
  <q-page class="q-pa-md">
    <q-card flat bordered>
      <!-- Toolbar -->
      <q-toolbar class="q-px-md q-py-sm">
        <q-toolbar-title tag="h1" class="text-weight-medium">Data Periodik</q-toolbar-title>

        <q-space />

        <!-- Tambah (mobile) -->
        <q-btn
          v-if="$q.screen.xs"
          color="primary"
          icon="add"
          round
          dense
          size="sm"
          class="q-ml-sm"
          @click="openCreate"
          aria-label="Tambah data periodik"
        />

        <!-- Refresh & Sync -->
        <q-btn
          flat
          round
          dense
          icon="refresh"
          class="q-ml-xs"
          :loading="syncing"
          :disable="syncing"
          @click="onRefreshClick"
          aria-label="Muat ulang dan sinkron"
        >
          <q-tooltip v-if="!syncing">Muat ulang &amp; sinkron</q-tooltip>
          <q-tooltip v-else>Proses sinkron...</q-tooltip>
        </q-btn>
      </q-toolbar>

      <!-- Banner offline -->
      <q-banner
        v-if="!online"
        dense
        class="bg-orange-2 text-orange-10 rounded-borders shadow-1 q-mt-sm"
        aria-live="polite"
      >
        <template #avatar><q-icon name="cloud_off" color="orange-10" /></template>
        Anda sedang offline. Data akan disimpan sementara dan dikirim otomatis saat koneksi kembali.
        <template #action>
          <q-chip v-if="queuedCount > 0" dense color="orange-9" text-color="white" class="q-ml-sm">
            {{ queuedCount }} antrean
          </q-chip>
        </template>
      </q-banner>

      <!-- Filter -->
      <q-expansion-item
        v-model="filterOpen"
        dense
        expand-icon="tune"
        label="Filter"
        header-class="bg-grey-1 text-grey-8"
        class="q-mx-md q-mb-sm rounded-borders"
        aria-label="Filter data"
      >
        <div class="row q-col-gutter-sm q-pa-md">
          <div class="col-12 col-sm-3">
            <q-select
              v-model="filters.id_periode"
              :options="periodeOptions"
              dense
              filled
              clearable
              emit-value
              map-options
              label="Periode"
              option-label="label"
              option-value="value"
              @update:model-value="onFilterChange"
            />
          </div>

          <div class="col-12 col-sm-3">
            <q-select
              v-model="filters.id_komoditas"
              :options="komoditasOptions"
              dense
              filled
              clearable
              emit-value
              map-options
              label="Komoditas"
              option-label="label"
              option-value="value"
              @update:model-value="onFilterChange"
            />
          </div>

          <div class="col-12 col-sm-3">
            <q-select
              v-model="filters.status"
              :options="statusOptions"
              dense
              filled
              clearable
              emit-value
              map-options
              label="Status"
              @update:model-value="onFilterChange"
            />
          </div>

          <div class="col-12 col-sm-3">
            <q-input
              v-model="filters.q"
              dense
              filled
              clearable
              debounce="0"
              label="Cari deskripsi/catatan"
              @update:model-value="onFilterChange"
              aria-label="Cari deskripsi atau catatan"
            >
              <template #prepend><q-icon name="search" /></template>
            </q-input>
          </div>

          <div class="col-12 col-sm-3 flex items-center q-mt-sm">
            <q-btn
              class="full-width"
              color="primary"
              icon="add"
              label="Tambah"
              dense
              @click="openCreate"
            />
          </div>
        </div>
      </q-expansion-item>

      <q-separator />

      <!-- Tabel / Grid -->
      <q-card-section class="section--heavy">
        <q-table
          :grid="$q.screen.lt.md"
          :columns="columns"
          :rows="rowsView"
          row-key="id"
          flat
          :loading="loading"
          no-data-label="Belum ada data periodik"
          :rows-per-page-options="[10, 25, 50, 100]"
          :pagination="tablePagination"
          @update:pagination="onTablePaginate"
          virtual-scroll
          :virtual-scroll-item-size="$q.screen.lt.md ? 180 : 52"
          :aria-label="$q.screen.lt.md ? 'Daftar data periodik (grid)' : 'Tabel data periodik'"
        >
          <!-- Loading -->
          <template #loading>
            <div class="row q-col-gutter-sm q-pa-md" v-if="$q.screen.lt.md">
              <div v-for="n in 4" :key="n" class="col-12">
                <q-skeleton type="rect" class="rounded-borders" height="96px" />
              </div>
            </div>
            <div v-else class="row items-center justify-center q-pa-md">
              <q-spinner-dots aria-label="Memuat data" />
              <div class="q-ml-sm">Memuat data...</div>
            </div>
          </template>

          <!-- GRID (mobile) -->
          <template #item="props">
            <div class="q-pa-xs col-12" :key="props.row.id">
              <q-card bordered class="rounded-borders shadow-1 card--item">
                <q-item>
                  <q-item-section>
                    <div class="text-subtitle2">
                      {{ props.row.komoditas_name || props.row.id_komoditas || '—' }}
                    </div>
                    <div class="text-caption text-grey-7">
                      {{ props.row.periode_name || props.row.id_periode || '—' }}
                    </div>
                    <div class="text-caption text-grey-7">
                      {{ props.row.desa_name || '—' }}
                    </div>
                  </q-item-section>
                  <q-item-section side top>
                    <q-badge
                      :color="statusColor(props.row.status)"
                      class="text-capitalize"
                      :label="capitalize(props.row.status || 'diajukan')"
                    />
                  </q-item-section>
                </q-item>

                <q-separator spaced />

                <div class="row q-col-gutter-sm q-pa-sm">
                  <div class="col-6">
                    <div class="text-caption text-grey-7">Luas (ha)</div>
                    <div class="text-body2">{{ fmtNum(props.row.luas_ha) }}</div>
                  </div>
                  <div class="col-6">
                    <div class="text-caption text-grey-7">Populasi</div>
                    <div class="text-body2">{{ fmtNum(props.row.populasi) }}</div>
                  </div>
                  <div class="col-6">
                    <div class="text-caption text-grey-7">Produksi</div>
                    <div class="text-body2">{{ fmtNum(props.row.produksi_qty) }}</div>
                  </div>
                  <div class="col-12">
                    <div class="text-caption text-grey-7">Deskripsi</div>
                    <div class="text-body2 ellipsis-2-lines">
                      {{ props.row.deskripsi || '-' }}
                    </div>
                  </div>
                </div>

                <q-separator />

                <div class="row items-center justify-between q-pa-sm">
                  <div class="row items-center">
                    <q-btn
                      flat
                      dense
                      round
                      icon="visibility"
                      @click="openView(props.row)"
                      aria-label="Lihat detail"
                    />
                    <q-btn
                      v-if="canEdit(props.row)"
                      flat
                      dense
                      round
                      icon="edit"
                      class="q-ml-xs"
                      @click="openEdit(props.row)"
                      aria-label="Edit data"
                    />
                    <q-btn
                      v-if="canDelete(props.row)"
                      flat
                      dense
                      round
                      icon="delete"
                      color="negative"
                      class="q-ml-xs"
                      @click="remove(props.row)"
                      aria-label="Hapus data"
                    />
                  </div>
                  <q-btn
                    v-if="canSubmit(props.row)"
                    dense
                    color="primary"
                    label="Ajukan"
                    @click="submitDraft(props.row)"
                  />
                </div>
              </q-card>
            </div>
          </template>

          <!-- TABLE cells -->
          <template #body-cell-id_periode="p">
            <q-td :props="p">{{ p.row.periode_name || p.row.id_periode || '-' }}</q-td>
          </template>
          <template #body-cell-id_desa="p">
            <q-td :props="p">{{ p.row.desa_name || '-' }}</q-td>
          </template>
          <template #body-cell-id_komoditas="p">
            <q-td :props="p">{{ p.row.komoditas_name || p.row.id_komoditas || '-' }}</q-td>
          </template>
          <template #body-cell-luas_ha="p">
            <q-td :props="p">{{ fmtNum(p.row.luas_ha) }}</q-td>
          </template>
          <template #body-cell-populasi="p">
            <q-td :props="p">{{ fmtNum(p.row.populasi) }}</q-td>
          </template>
          <template #body-cell-produksi_qty="p">
            <q-td :props="p">{{ fmtNum(p.row.produksi_qty) }}</q-td>
          </template>
          <template #body-cell-dibuat_pada="p">
            <q-td :props="p">{{ fmtDateTime(p.row.dibuat_pada) }}</q-td>
          </template>
          <template #body-cell-status="p">
            <q-td :props="p">
              <q-badge :color="statusColor(p.row.status)" class="text-capitalize">
                {{ capitalize(p.row.status) }}
              </q-badge>
            </q-td>
          </template>
        </q-table>

        <!-- Pagination mini -->
        <div class="row items-center justify-end q-mt-md" aria-label="Pagination">
          <q-btn
            dense
            flat
            round
            icon="chevron_left"
            :disabled="page <= 1"
            @click="goPage(page - 1)"
            aria-label="Sebelumnya"
          />
          <div class="q-pa-sm" aria-live="polite">{{ page }} / {{ lastPage }}</div>
          <q-btn
            dense
            flat
            round
            icon="chevron_right"
            :disabled="page >= lastPage"
            @click="goPage(page + 1)"
            aria-label="Berikutnya"
          />
        </div>
      </q-card-section>
    </q-card>

    <!-- Dialog Create/Edit -->
    <q-dialog v-model="formDialog" :maximized="$q.screen.lt.sm" persistent>
      <q-card class="form-card section--heavy">
        <q-toolbar class="q-pa-sm form-toolbar">
          <q-btn flat round dense icon="close" v-close-popup aria-label="Tutup" class="q-mr-xs" />
          <q-toolbar-title class="text-weight-medium">
            {{ form.id ? 'Edit Data Periodik' : 'Tambah Data Periodik' }}
          </q-toolbar-title>
        </q-toolbar>

        <q-separator />

        <q-card-section class="q-pa-sm form-scroll">
          <q-form @submit.prevent="submitForm" class="q-gutter-sm">
            <q-select
              v-model="form.id_periode"
              :options="periodeOptions"
              label="Periode *"
              dense
              filled
              emit-value
              map-options
              option-label="label"
              option-value="value"
              :rules="[(v) => !!v || 'Periode harus dipilih']"
            />

            <!-- Desa (readonly string agar konsisten) -->
            <q-input v-model="form.desa_name" label="Desa" dense filled readonly />

            <q-select
              v-model="form.id_komoditas"
              :options="komoditasOptions"
              label="Komoditas *"
              dense
              filled
              emit-value
              map-options
              option-label="label"
              option-value="value"
              :rules="[(v) => !!v || 'Komoditas harus dipilih']"
            />

            <div class="row">
              <div class="col-12">
                <q-input
                  v-model.number="form.luas_ha"
                  type="number"
                  min="0"
                  step="0.01"
                  label="Luas (ha)"
                  dense
                  filled
                  class="q-mb-md"
                  :rules="[(v) => v == null || v >= 0 || 'Nilai tidak valid']"
                  inputmode="decimal"
                />
              </div>
              <div class="col-12">
                <q-input
                  v-model.number="form.populasi"
                  type="number"
                  min="0"
                  step="1"
                  label="Populasi"
                  dense
                  filled
                  class="q-mb-md"
                  :rules="[(v) => v == null || v >= 0 || 'Nilai tidak valid']"
                  inputmode="numeric"
                />
              </div>
              <div class="col-12">
                <q-input
                  v-model.number="form.produksi_qty"
                  type="number"
                  min="0"
                  step="0.01"
                  label="Produksi"
                  dense
                  filled
                  :rules="[(v) => v == null || v >= 0 || 'Nilai tidak valid']"
                  inputmode="decimal"
                />
              </div>
            </div>

            <q-input
              v-model="form.deskripsi"
              type="textarea"
              autogrow
              label="Deskripsi (opsional)"
              dense
              filled
            />

            <div class="text-caption text-grey-7 q-mt-xs">
              *Jika offline, data akan tersimpan lokal &amp; dikirim otomatis saat online.
            </div>
            <div style="height: 48px"></div>
          </q-form>
        </q-card-section>

        <div class="form-actions q-pa-sm">
          <q-btn label="Batal" flat class="q-mr-sm" v-close-popup />
          <q-btn label="Simpan" color="primary" :loading="formSubmitting" @click="submitForm" />
        </div>
      </q-card>
    </q-dialog>

    <!-- Dialog View -->
    <q-dialog v-model="viewDialog">
      <q-card style="min-width: 360px; max-width: 95vw" class="section--heavy">
        <q-card-section><div class="text-h6">Detail Data Periodik</div></q-card-section>
        <q-separator />
        <q-card-section>
          <div><strong>Periode:</strong> {{ viewRow.periode_name || viewRow.id_periode }}</div>
          <div><strong>Desa:</strong> {{ viewRow.desa_name || viewRow.id_desa }}</div>
          <div>
            <strong>Komoditas:</strong> {{ viewRow.komoditas_name || viewRow.id_komoditas }}
          </div>

          <div class="q-mt-sm"><strong>Luas (ha):</strong> {{ fmtNum(viewRow.luas_ha) }}</div>
          <div><strong>Populasi:</strong> {{ fmtNum(viewRow.populasi) }}</div>
          <div><strong>Produksi:</strong> {{ fmtNum(viewRow.produksi_qty) }}</div>

          <div class="q-mt-sm"><strong>Deskripsi:</strong><br />{{ viewRow.deskripsi || '-' }}</div>

          <div class="q-mt-sm">
            <strong>Status:</strong>
            <q-badge :color="statusColor(viewRow.status)" class="q-ml-xs text-capitalize">
              {{ capitalize(viewRow.status || 'diajukan') }}
            </q-badge>
          </div>

          <div v-if="viewRow.catatan" class="q-mt-sm">
            <strong>Catatan:</strong> {{ viewRow.catatan }}
          </div>

          <div
            class="q-mt-sm text-caption text-grey-7"
            v-if="viewRow.dibuat_pada || viewRow.diperbarui_pada"
          >
            Dibuat: {{ fmtDateTime(viewRow.dibuat_pada) }} | Diperbarui:
            {{ fmtDateTime(viewRow.diperbarui_pada) }}
          </div>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Tutup" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch, onBeforeUnmount } from 'vue'
import { useQuasar, Notify } from 'quasar'
import { storeToRefs } from 'pinia'
import { useMasterStore } from '@/stores/masterStore'
import { usePeriodikStore } from '@/stores/periodikstore'
import { restoreSession, setupResponseInterceptor, getCurrentUser } from '@/services/authService'
import { useOnlineStatus } from '@/composable/useOnline'
import syncService from '@/services/syncService'

const $q = useQuasar()

// Stores
const master = useMasterStore()
const periodik = usePeriodikStore()
const { online } = useOnlineStatus()
const { rows: storeRows, total, loading, filters, page, per_page, outbox } = storeToRefs(periodik)

// UI state
const syncing = ref(false)
const filterOpen = ref(false)
const viewDialog = ref(false)
const formDialog = ref(false)
const formSubmitting = ref(false)
const viewRow = reactive({})

const queuedCount = computed(() => outbox?.value?.length || 0)

// Columns (freeze agar stabil & hemat diff)
const columns = Object.freeze([
  { name: 'id_periode', label: 'Periode', field: 'id_periode', sortable: false },
  { name: 'id_desa', label: 'Desa', field: 'id_desa', sortable: false },
  { name: 'id_komoditas', label: 'Komoditas', field: 'id_komoditas', sortable: false },
  { name: 'luas_ha', label: 'Luas (ha)', field: 'luas_ha', sortable: true },
  { name: 'populasi', label: 'Populasi', field: 'populasi', sortable: true },
  { name: 'produksi_qty', label: 'Produksi', field: 'produksi_qty', sortable: true },
  { name: 'dibuat_pada', label: 'Dibuat', field: 'dibuat_pada', sortable: true },
  { name: 'status', label: 'Status', field: 'status', sortable: true },
])

// Pagination computed (obj stabil)
const tablePagination = computed(() => ({
  page: page.value,
  rowsPerPage: per_page.value,
  rowsNumber: total.value,
}))
function onTablePaginate(p) {
  if (p.rowsPerPage !== per_page.value) {
    per_page.value = p.rowsPerPage
    page.value = 1
  } else {
    page.value = p.page
  }
  fetchList()
}
const lastPage = computed(() => Math.max(1, Math.ceil((total.value || 0) / per_page.value)))

// Master options
const periodeOptions = computed(() => master.periodeOptions)
const komoditasOptions = computed(() => master.komoditasOptions)
const statusOptions = Object.freeze([
  { label: 'Draft', value: 'draft' },
  { label: 'Diajukan', value: 'diajukan' },
  { label: 'Disetujui', value: 'disetujui' },
  { label: 'Ditolak', value: 'ditolak' },
])

// Helpers
const toDesaName = (v) => {
  if (v == null) return ''
  if (typeof v === 'string') return v
  if (typeof v === 'number') return String(v)
  if (typeof v === 'object') return v.nama || v.name || v.label || v.title || String(v.id || '')
  return String(v)
}

// Label maps (memo dari options)
const periodeMap = computed(
  () => new Map(periodeOptions.value.map((o) => [String(o.value), o.label])),
)
const komoditasMap = computed(
  () => new Map(komoditasOptions.value.map((o) => [String(o.value), o.label])),
)

// View rows (lengkapi label & normalisasi desa)
const rowsView = computed(() =>
  (storeRows.value || []).map((r) => ({
    ...r,
    status: r?.status ?? 'draft',
    periode_name: r.periode_name || periodeMap.value.get(String(r.id_periode)) || r.id_periode,
    komoditas_name:
      r.komoditas_name || komoditasMap.value.get(String(r.id_komoditas)) || r.id_komoditas,
    desa_name: r.desa_name || toDesaName(r.desa) || r.id_desa,
  })),
)

// User context
const currentUserId = ref(null)
const currentUserDesa = ref(null)
const currentUserDesaName = ref('')

// Form model
const form = reactive({
  id: null,
  id_periode: null,
  id_desa: null,
  id_komoditas: null,
  dibuat_oleh: null,
  luas_ha: null,
  populasi: null,
  produksi_qty: null,
  deskripsi: '',
  status: 'draft',
  desa_name: '',
})

// Online/offline sinkron
watch(online, async (isOnline) => {
  if (isOnline) {
    try {
      await periodik.pushPending()
      Notify.create({ type: 'positive', message: 'Kembali online. Perubahan disinkronkan.' })
      await fetchList()
    } catch (e) {
      console.warn('pushPending on online', e)
    }
  } else {
    Notify.create({ type: 'warning', message: 'Anda offline. Perubahan disimpan lokal.' })
  }
})

// Lifecycle
onMounted(async () => {
  try {
    setupResponseInterceptor()
    await restoreSession({ validate: navigator.onLine, validateEndpoint: '/user' })
    const raw = getCurrentUser()
    const user = raw?.data ? raw.data : raw

    currentUserId.value = user?.id ?? null
    currentUserDesa.value = user?.id_desa ?? null
    currentUserDesaName.value = toDesaName(user?.desa ?? user?.desa_name ?? '')

    // seed form default
    form.id_desa = currentUserDesa.value
    form.dibuat_oleh = currentUserId.value
    form.desa_name = currentUserDesaName.value

    await master.loadAll()

    if (navigator.onLine) {
      try {
        await periodik.pushPending()
      } catch (e) {
        console.warn('init pushPending', e)
      }
      await periodik.fetchList({ force: true })
    } else {
      await reload()
    }
  } catch (err) {
    console.error('Auth restore error', err)
  }

  // warn before unload if there is outbox
  const onBeforeUnload = (e) => {
    if (periodik.outbox?.length) {
      e.preventDefault()
      e.returnValue = ''
    }
  }
  window.addEventListener('beforeunload', onBeforeUnload)
  onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))
})

// Actions
async function onRefreshClick() {
  if (syncing.value) return
  syncing.value = true
  try {
    await reload()
    const { pushed } = await syncService.run()
    const count = pushed?.queue ?? 0
    Notify.create({ type: 'positive', message: `Sinkron selesai. Queue pushed: ${count}.` })
    await fetchList()
  } catch (e) {
    console.error('onRefreshClick', e)
    Notify.create({ type: 'negative', message: 'Sinkron gagal. Coba lagi.' })
  } finally {
    syncing.value = false
  }
}

async function fetchList() {
  try {
    await periodik.fetchList()
  } catch (err) {
    console.error(err)
    Notify.create({ type: 'negative', message: 'Gagal memuat data' })
  }
}
async function reload() {
  page.value = 1
  await fetchList()
}
function goPage(p) {
  if (p < 1) return
  page.value = p
  fetchList()
}

// ===== Formatters hemat (Intl dicache) =====
const nfID = new Intl.NumberFormat('id-ID')
const dtID = new Intl.DateTimeFormat('id-ID', { dateStyle: 'short', timeStyle: 'medium' })
function fmtNum(v) {
  return v == null ? '-' : nfID.format(Number(v))
}
function fmtDateTime(v) {
  if (!v) return '-'
  const d = new Date(v)
  return Number.isNaN(+d) ? v : dtID.format(d)
}
function statusColor(s) {
  const v = (s || '').toLowerCase()
  if (v === 'draft') return 'grey'
  if (v === 'diajukan') return 'blue'
  if (v === 'disetujui') return 'positive'
  if (v === 'ditolak') return 'negative'
  return 'grey'
}
const capitalize = (v) => (v ? String(v).charAt(0).toUpperCase() + String(v).slice(1) : v)

// Ownership & guards
const sameId = (a, b) => a != null && b != null && String(a) === String(b)
const ownedByCurrent = (row) =>
  !!row && !!currentUserId.value && sameId(row.dibuat_oleh, currentUserId.value)
const canEdit = (row) => ownedByCurrent(row) && (row.status ?? 'draft') === 'draft'
const canDelete = (row) => ownedByCurrent(row) && (row.status ?? 'draft') === 'draft'
const canSubmit = (row) => ownedByCurrent(row) && (row.status ?? 'draft') === 'draft'

// Form handlers
function openCreate() {
  resetForm()
  formDialog.value = true
}
function openEdit(row) {
  Object.assign(form, {
    id: row.id,
    id_periode: row.id_periode ?? null,
    id_desa: row.id_desa ?? currentUserDesa.value,
    id_komoditas: row.id_komoditas ?? null,
    dibuat_oleh: row.dibuat_oleh ?? currentUserId.value,
    luas_ha: row.luas_ha ?? null,
    populasi: row.populasi ?? null,
    produksi_qty: row.produksi_qty ?? null,
    deskripsi: row.deskripsi ?? '',
    status: row.status ?? 'draft',
    desa_name: toDesaName(row.desa_name ?? row.desa ?? currentUserDesaName.value),
  })
  formDialog.value = true
}
function openView(row) {
  Object.assign(viewRow, row)
  viewDialog.value = true
}
function resetForm() {
  form.id = null
  form.id_periode = null
  form.id_desa = currentUserDesa.value
  form.id_komoditas = null
  form.dibuat_oleh = currentUserId.value
  form.luas_ha = null
  form.populasi = null
  form.produksi_qty = null
  form.deskripsi = ''
  form.status = 'draft'
  form.desa_name = currentUserDesaName.value
}

async function submitForm() {
  formSubmitting.value = true
  try {
    const payload = {
      id_periode: form.id_periode,
      id_komoditas: form.id_komoditas,
      id_desa: form.id_desa,
      luas_ha: form.luas_ha,
      populasi: form.populasi,
      produksi_qty: form.produksi_qty,
      deskripsi: form.deskripsi,
    }
    const isOffline = !navigator.onLine

    if (form.id) {
      await periodik.update(form.id, payload, { optimistic: true })
      if (isOffline) {
        Notify.create({
          type: 'warning',
          message: 'Tidak ada koneksi. Perubahan disimpan lokal & akan tersinkron.',
        })
      } else {
        await periodik.pushPending()
        Notify.create({ type: 'positive', message: 'Data periodik diperbarui' })
      }
    } else {
      await periodik.create(payload, { optimistic: true })
      if (isOffline) {
        Notify.create({
          type: 'warning',
          message: 'Tidak ada koneksi. Data dibuat & disimpan lokal (antri sinkron).',
        })
      } else {
        await periodik.pushPending()
        Notify.create({ type: 'positive', message: 'Data periodik dibuat' })
      }
    }

    formDialog.value = false
    resetForm()
    await fetchList()
  } catch (err) {
    console.error('submitForm', err?.response?.data || err)
    Notify.create({
      type: 'negative',
      message: err?.response?.data?.message || 'Gagal menyimpan data',
    })
  } finally {
    formSubmitting.value = false
  }
}

async function submitDraft(row) {
  try {
    await periodik.submit(row.id, { optimistic: true })
    Notify.create({ type: 'positive', message: 'Draft diajukan' })
    await fetchList()
  } catch (e) {
    console.error(e)
    Notify.create({ type: 'negative', message: e?.response?.data?.message || 'Gagal mengajukan' })
  }
}

async function remove(row) {
  if (!confirm('Hapus data periodik ini?')) return
  try {
    await periodik.remove(row.id, { optimistic: true })
    if (navigator.onLine) await periodik.pushPending()
    Notify.create({ type: 'positive', message: 'Data dihapus' })
    await fetchList()
  } catch (err) {
    console.error(err)
    Notify.create({ type: 'negative', message: 'Gagal menghapus data' })
  }
}

// ===== Debounce filter terpusat =====
function debounce(fn, wait = 350) {
  let t
  return (...args) => {
    clearTimeout(t)
    t = setTimeout(() => fn(...args), wait)
  }
}
const triggerReload = debounce(() => reload(), 350)
function onFilterChange() {
  triggerReload()
}
watch(
  () => ({ ...filters.value }),
  () => triggerReload(),
  { deep: true },
)
</script>

<style scoped>
.rounded-borders {
  border-radius: 8px;
}
.text-capitalize {
  text-transform: capitalize;
}
.ellipsis-2-lines {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

/* Panel berat (tabel, dialog) → browser boleh skip layout saat offscreen */
.section--heavy {
  content-visibility: auto;
  contain-intrinsic-size: 1200px;
}

/* kartu grid (mobile) */
.card--item {
  content-visibility: auto;
  contain-intrinsic-size: 180px;
}

/* Dialog mobile-first + sticky bars (A11y-friendly) */
.form-card {
  max-width: 900px;
  width: 95vw;
}
.form-toolbar {
  position: sticky;
  top: 0;
  z-index: 2;
  background: white;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}
.form-scroll {
  overflow: auto;
  max-height: calc(100vh - 120px);
}
.form-actions {
  position: sticky;
  bottom: 0;
  z-index: 2;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  background: white;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
}
</style>
