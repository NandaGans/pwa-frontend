import { defineStore } from 'pinia'
import periodikService from '@/services/periodikService'
import { getStaleWhileRevalidate } from '@/utils/offlineCache'

function normalizeRow(r = {}) {
  // JANGAN paksa default status 'draft' di sini — biar UI yang handle
  return { ...r, id: r.id, status: r.status ?? null }
}

// utility kecil untuk membedakan temp
//eslint-disable-next-line
const isTempId = (id) => typeof id === 'string' && id.startsWith('tmp_')

export const usePeriodikStore = defineStore('periodik', {
  state: () => ({
    byId: Object.create(null),
    ids: [],
    total: 0,
    loading: false,
    lastError: null,
    isReady: false,

    filters: { id_periode: null, id_komoditas: null, status: null, q: '' },
    page: 1,
    per_page: 10,

    lastServerTs: null,
    outbox: [], // [{op:'create'|'update'|'delete'|'submit', id?, payload, tempId?}]

    // FIX: concurrency flag
    isPushing: false,
  }),

  getters: {
    rows(state) {
      if (!Array.isArray(state.ids)) return []
      return state.ids.map((id) => state.byId[id]).filter(Boolean)
    },
    byIdSafe: (s) => (id) => s.byId?.[id] || null,
    pages(s) {
      return Math.max(1, Math.ceil((s.total || 0) / (s.per_page || 10)))
    },
  },

  actions: {
    setFilters(patch) {
      this.filters = { ...this.filters, ...patch }
      this.page = 1
    },
    setPage(p) {
      this.page = Math.max(1, Number(p) || 1)
    },
    setPerPage(n) {
      const v = Math.max(1, Number(n) || 10)
      if (v !== this.per_page) {
        this.per_page = v
        this.page = 1
      }
    },
    clear() {
      this.byId = Object.create(null)
      this.ids = []
      this.total = 0
      this.loading = false
      this.lastError = null
      this.isReady = false
      this.outbox = []
      this.isPushing = false
    },

    // ===== Fetch list (SWR + server override utk non-temp) =====
    async fetchList(extra = {}) {
      const force = !!extra.force
      this.loading = true
      this.lastError = null
      try {
        const params = keyFilters({
          ...this.filters,
          page: this.page,
          per_page: this.per_page,
        })

        // Tambah cache-buster saat force
        const networkParams = force ? { ...params, _ts: Date.now() } : params

        const res = await getStaleWhileRevalidate(
          'periodik/list',
          params, // key untuk cache (tanpa _ts agar tidak pecah)
          async () => {
            const r = await periodikService.list(networkParams, { force })
            const payload = r?.data?.data ?? r?.data
            const data = Array.isArray(payload)
              ? payload
              : Array.isArray(payload?.data)
                ? payload.data
                : []
            const total = payload?.total ?? payload?.meta?.total ?? data.length
            return { payload: { data, total }, meta: {} }
          },
          { ttlMs: 1000 * 60 * 30, force }, // 30 menit, tapi hormati force
        )

        const payload = res?.data
        const data = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.data)
            ? payload.data
            : []
        const serverTotal = payload?.total ?? payload?.meta?.total ?? data.length

        // MERGE: server override untuk record non-temp, temp lokal tetap dibiarkan
        const nextById = { ...this.byId }
        const nextIds = []

        for (const raw of data) {
          const r = normalizeRow(raw)
          if (r?.id == null) continue
          const local = nextById[r.id]
          if (local?._temp) {
            // record temp ‘tak mungkin’ datang dari server — biarkan local menang
            nextById[r.id] = { ...r, ...local }
          } else {
            // server adalah sumber kebenaran
            const merged = { ...(local || {}), ...r }
            // kalau ingin pastikan status dari server, biarkan merged.status = r.status (sudah tercakup)
            nextById[r.id] = merged
          }
          nextIds.push(r.id)
        }

        // Pertahankan draft/temp lokal yang belum ada di server
        const tempIds = Object.keys(this.byId).filter(
          (id) => this.byId[id]?._temp && !nextIds.includes(id),
        )
        const mergedIds = [...tempIds, ...nextIds]

        this.byId = nextById
        this.ids = mergedIds
        // FIX: gunakan angka dari server agar konsisten dengan pagination
        this.total = Number(serverTotal || mergedIds.length)
        this.isReady = true
      } catch (err) {
        this.lastError = err
      } finally {
        this.loading = false
      }
    },

    async fetchById(id, { force = false } = {}) {
      try {
        const res = await periodikService.show?.(id, { force })
        const row = normalizeRow(res?.data?.data ?? res?.data)
        if (row?.id != null) {
          const local = this.byId[row.id]
          // server override utk non-temp
          this.byId[row.id] = local?._temp ? { ...row, ...local } : { ...(local || {}), ...row }
          if (!this.ids.includes(row.id)) {
            // kalau ada temp yang map ke id server, itu ditangani di pushPending
            this.ids.unshift(row.id)
          }
        }
        return row
      } catch (e) {
        this.lastError = e
        throw e
      }
    },

    // ===== CRUD (optimistic-first) =====
    async create(payload, { optimistic = true } = {}) {
      if (optimistic) {
        const tempId = `tmp_${Date.now()}_${Math.random().toString(36).slice(2)}`
        const draft = normalizeRow({
          id: tempId,
          ...payload,
          status: payload.status ?? 'draft',
          dibuat_oleh:
            payload.dibuat_oleh ?? (typeof window !== 'undefined' ? window.__currentUserId : null),
          _temp: true,
        })
        this.byId[tempId] = draft
        this.ids = [tempId, ...this.ids]
        this.outbox.push({ op: 'create', payload, tempId })
        return tempId
      }
      const res = await periodikService.create(payload)
      const row = normalizeRow(res?.data?.data ?? res?.data)
      if (row?.id != null) {
        this.byId[row.id] = row
        this.ids = [row.id, ...this.ids.filter((x) => x !== row.id)]
      }
      return row.id
    },

    async update(id, payload, { optimistic = true } = {}) {
      if (optimistic) {
        const local = this.byId[id] || { id }
        this.byId[id] = normalizeRow({ ...local, ...payload })
        this.outbox.push({ op: 'update', id, payload })
        return
      }
      const res = await periodikService.update(id, payload)
      const row = normalizeRow(res?.data?.data ?? res?.data)
      if (row?.id != null) {
        const local = this.byId[row.id]
        this.byId[row.id] = local?._temp ? { ...row, ...local } : { ...(local || {}), ...row }
      }
    },

    async remove(id, { optimistic = true } = {}) {
      if (optimistic) {
        delete this.byId[id]
        this.ids = this.ids.filter((x) => x !== id)
        this.outbox.push({ op: 'delete', id })
        return
      }
      await (periodikService.remove?.(id) ?? periodikService.delete(id))
      delete this.byId[id]
      this.ids = this.ids.filter((x) => x !== id)
    },

    async submit(id, { optimistic = true } = {}) {
      if (optimistic && this.byId[id]) {
        // UI akan menampilkan status ini sambil menunggu server
        this.byId[id] = { ...this.byId[id], status: 'diajukan' }
      }
      this.outbox.push({ op: 'submit', id })
      if (navigator.onLine) {
        await this.pushPending()
      }
    },

    // ===== Sinkronisasi antrean =====
    async pushPending(api = periodikService) {
      if (this.isPushing) return { skipped: true }
      this.isPushing = true
      try {
        const still = []
        for (const job of this.outbox) {
          try {
            if (job.op === 'create') {
              const res = await api.create(job.payload, { force: true })
              const row = normalizeRow(res?.data?.data ?? res?.data)
              if (job.tempId && this.byId[job.tempId]) {
                // ganti semua referensi id temp di list
                delete this.byId[job.tempId]
                this.ids = this.ids.map((x) => (x === job.tempId ? row.id : x))
              }
              if (row?.id != null) {
                const local = this.byId[row.id]
                this.byId[row.id] = local?._temp
                  ? { ...row, ...local }
                  : { ...(local || {}), ...row }
              }
            } else if (job.op === 'update') {
              const res = await api.update(job.id, job.payload, { force: true })
              const row = normalizeRow(res?.data?.data ?? res?.data)
              if (row?.id != null) {
                const local = this.byId[row.id]
                this.byId[row.id] = local?._temp
                  ? { ...row, ...local }
                  : { ...(local || {}), ...row }
              }
            } else if (job.op === 'delete') {
              await (api.remove?.(job.id, { force: true }) ?? api.delete(job.id, { force: true }))
              // sudah dihapus optimistik — tidak perlu apa-apa
            } else if (job.op === 'submit') {
              if (typeof api.submit === 'function') {
                await api.submit(job.id, { force: true })
              } else {
                await api.update(job.id, { status: 'diajukan' }, { force: true })
              }
              if (this.byId[job.id]) {
                // biarkan server override saat fetch berikutnya; sementara ini set local
                this.byId[job.id] = { ...this.byId[job.id], status: 'diajukan' }
              }
            }
          } catch (e) {
            console.log('pushPending job failed:', e)
            still.push(job) // pertahankan utk retry berikutnya
          }
        }
        this.outbox = still
        return { remaining: still.length }
      } finally {
        this.isPushing = false
      }
    },

    applyServerDelta({ upserts = [], deletes = [], serverTs = null } = {}) {
      const nextById = { ...this.byId }
      for (const raw of upserts) {
        const r = normalizeRow(raw)
        if (r?.id == null) continue
        const local = nextById[r.id]
        nextById[r.id] = local?._temp ? { ...r, ...local } : { ...(local || {}), ...r }
        if (!this.ids.includes(r.id)) {
          this.ids.unshift(r.id)
        }
      }
      if (Array.isArray(deletes) && deletes.length) {
        for (const id of deletes) delete nextById[id]
        this.ids = this.ids.filter((x) => !deletes.includes(x))
      }
      this.byId = nextById
      if (serverTs) this.lastServerTs = serverTs
    },
  },

  persist: {
    key: 'periodik-store',
    paths: ['byId', 'ids', 'total', 'filters', 'page', 'per_page', 'lastServerTs', 'outbox'],
  },
})

// tetap
function keyFilters(f = {}) {
  return {
    q: f.q || '',
    status: f.status || '',
    id_periode: f.id_periode || '',
    id_komoditas: f.id_komoditas || '',
    page: f.page || 1,
    per_page: f.per_page || 10,
  }
}
