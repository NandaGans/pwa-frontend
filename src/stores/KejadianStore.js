// src/stores/KejadianStore.js
import { defineStore } from 'pinia'
import kejadianApi from '@/services/kejadianService'
import { getStaleWhileRevalidate } from '@/utils/offlineCache'
import { getCurrentUser } from '@/services/authService'

function keyFilters(f = {}) {
  const pick = {
    q: f.q || '',
    status: f.status || '',
    date_from: f.date_from || '',
    date_to: f.date_to || '',
    id_desa: f.id_desa || '', // dukung filter lintas desa (admin)
    page: f.page || 1,
    per_page: f.per_page || 10,
  }
  return pick
}

// util: idempotency key yang stabil & singkat
function makeIdemKey(seed = '') {
  // gunakan crypto jika ada, fallback ke timestamp+rand
  const rnd = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`
  return `kejadian-${seed || ''}-${rnd}`
}

export const useKejadianStore = defineStore('kejadian', {
  state: () => ({
    rows: [],
    total: 0,
    page: 1,
    per_page: 10,
    filters: { q: '', status: null, date_from: '', date_to: '', id_desa: '' },

    loading: false,
    lastError: null,

    outbox: [], // [{ op, id?, tempId?, payload?, idempotencyKey?, ts }]
    _pushing: false, // <— NEW: mutex agar push tidak paralel
    _idRemap: Object.create(null), // <— NEW: remap tempId → newId

    // master komoditas yang “boleh dipilih”
    komoditasOptions: [], // [{ value, label, satuan, kategori }]
    _komoditasDict: Object.create(null),
    komoditasLoading: false,
  }),

  getters: {
    isKomoditasAllowed: (s) => (id) => !!s._komoditasDict[String(id || '')],
  },

  actions: {
    // === LIST ===
    async fetchList() {
      if (this.loading) return
      this.loading = true
      this.lastError = null
      try {
        const params = {
          ...keyFilters({ ...this.filters, page: this.page, per_page: this.per_page }),
        }

        const res = await getStaleWhileRevalidate(
          'kejadian/list',
          params,
          async () => {
            const r = await kejadianApi.list(params)
            const data = r?.data?.data ?? r?.data?.items ?? []
            const total = r?.data?.total ?? r?.data?.meta?.total ?? data.length
            return { payload: { data, total }, meta: {} }
          },
          { ttlMs: 1000 * 60 * 30 },
        )

        let data = Array.isArray(res.data?.data)
          ? res.data.data
          : Array.isArray(res.data)
            ? res.data
            : []
        let total = res.data?.total ?? data.length

        // === Merge OUTBOX (optimistic) ===
        if (this.outbox?.length) {
          const map = new Map(data.map((d) => [String(d.id), d]))

          for (const job of this.outbox) {
            if (job.op === 'create') {
              // tampilkan item baru (lokal) dg status 'baru'
              map.set(String(job.tempId || job.payload.id), { ...job.payload })
              total = Math.max(total, map.size)
            }

            if (job.op === 'update') {
              const id = String(job.id)
              const cur = map.get(id) || {}
              map.set(id, { ...cur, ...job.payload })
            }

            if (job.op === 'delete') {
              map.delete(String(job.id))
              total = Math.max(0, map.size)
            }

            if (job.op === 'submit') {
              const id = String(job.id)
              const cur = map.get(id)
              if (cur) {
                map.set(id, {
                  ...cur,
                  status: 'diajukan',
                  catatan: null,
                })
              }
            }

            if (job.op === 'close') {
              const id = String(job.id)
              const cur = map.get(id)
              const nowIso = new Date().toISOString()
              if (cur) {
                map.set(id, {
                  ...cur,
                  status: 'selesai',
                  catatan: null,
                  tanggal_ditutup: cur.tanggal_ditutup || nowIso,
                })
              }
            }
          }

          data = [...map.values()]
          // urutkan by created_at/dibuat_pada desc
          data.sort(
            (a, b) =>
              new Date(b.dibuat_pada || b.created_at || 0) -
              new Date(a.dibuat_pada || a.created_at || 0),
          )
        }

        this.rows = data
        this.total = total
      } catch (e) {
        this.lastError = e
      } finally {
        this.loading = false
      }
    },

    // === Komoditas yang “boleh dipilih” ===
    async loadKomoditasOptions({ force = false, periode_id = null } = {}) {
      if (this.komoditasLoading) return
      const raw = getCurrentUser()
      const user = raw?.data ? raw.data : raw
      const id_desa = user?.id_desa || null

      const key = `kejadian/komoditas:${id_desa || '-'}:${periode_id || '-'}`
      this.komoditasLoading = true
      this.lastError = null
      try {
        const res = await getStaleWhileRevalidate(
          key,
          { id_desa, periode_id, force },
          async () => {
            const r = await kejadianApi.getKomoditasAktif({ periode_id })
            const list = r?.data ?? []
            return { payload: list, meta: {} }
          },
          { ttlMs: 1000 * 60 * 60 },
        )

        const arr = Array.isArray(res?.data) ? res.data : []
        this.komoditasOptions = arr.map((x) => ({
          value: String(x.value ?? x.id ?? x.id_komoditas),
          label: x.label ?? x.nama ?? `Komoditas ${x.id}`,
          satuan: x.satuan ?? null,
          kategori: x.kategori ?? null,
        }))

        // rebuild dict
        this._komoditasDict = Object.create(null)
        for (const it of this.komoditasOptions) {
          this._komoditasDict[it.value] = true
        }
      } catch (e) {
        this.lastError = e
        this.komoditasOptions = []
        this._komoditasDict = Object.create(null)
      } finally {
        this.komoditasLoading = false
      }
    },

    // === CREATE ===
    async create(fdOrPayload, { optimistic = true } = {}) {
      // Validasi komoditas
      const idKomod = await this._peekKomoditasId(fdOrPayload)
      if (idKomod && !this.isKomoditasAllowed(idKomod)) {
        throw new Error(
          'Komoditas tidak valid untuk desa ini (belum terverifikasi di data periodik).',
        )
      }

      // Jika online & tidak-optimistic → direct
      if (navigator.onLine && !optimistic) {
        const cfg = { headers: { 'X-Idempotency-Key': makeIdemKey('direct') } }
        // pastikan _client_key masuk bila FormData
        const fd = await this._ensureClientKey(fdOrPayload, cfg.headers['X-Idempotency-Key'])
        const r = await kejadianApi.create(fd, cfg)
        return r?.data
      }

      // Offline / Optimistic
      const tempId = `tmp_${Date.now()}`
      const idemKey = makeIdemKey(tempId)
      const payload = await this._normalizePayload(fdOrPayload, tempId)
      // sisipkan _client_key pada payload formdata (agar saat pushPending ikut terkirim)
      if (payload._formdata && !payload._formdata.get('_client_key')) {
        payload._formdata.append('_client_key', idemKey)
      }
      this.outbox.push({ op: 'create', tempId, payload, idempotencyKey: idemKey, ts: Date.now() })
      this.rows = [{ ...payload }, ...this.rows]
      return { id: tempId }
    },

    // === UPDATE ===
    async update(id, fdOrPayload, { optimistic = true } = {}) {
      // remap jika id masih temp & sudah punya newId
      id = String(this._idRemap[id] || id)

      const idKomod = await this._peekKomoditasId(fdOrPayload)
      if (idKomod && !this.isKomoditasAllowed(idKomod)) {
        throw new Error(
          'Komoditas tidak valid untuk desa ini (belum terverifikasi di data periodik).',
        )
      }

      if (navigator.onLine && !optimistic) {
        const cfg = { headers: { 'X-Idempotency-Key': makeIdemKey(`upd-${id}`) } }
        const fd = await this._ensureClientKey(fdOrPayload, cfg.headers['X-Idempotency-Key'])
        const r = await kejadianApi.update(id, fd, cfg)
        return r?.data
      }

      const payload = await this._normalizePayload(fdOrPayload, id)
      this.outbox.push({ op: 'update', id, payload, ts: Date.now() })
      const idx = this.rows.findIndex((r) => String(r.id) === String(id))
      if (idx >= 0) this.rows[idx] = { ...this.rows[idx], ...payload }
    },

    // === DELETE ===
    async remove(id, { optimistic = true } = {}) {
      id = String(this._idRemap[id] || id)

      if (navigator.onLine && !optimistic) {
        const cfg = { headers: { 'X-Idempotency-Key': makeIdemKey(`del-${id}`) } }
        await kejadianApi.delete(id, cfg)
        this.rows = this.rows.filter((r) => String(r.id) !== String(id))
        return
      }
      this.outbox.push({ op: 'delete', id, ts: Date.now() })
      this.rows = this.rows.filter((r) => String(r.id) !== String(id))
    },

    // === CLOSE (operator): diproses → selesai ===
    async close(id, { optimistic = true } = {}) {
      id = String(this._idRemap[id] || id)

      if (navigator.onLine && !optimistic) {
        const cfg = { headers: { 'X-Idempotency-Key': makeIdemKey(`close-${id}`) } }
        await kejadianApi.close(id, cfg)
        const idx = this.rows.findIndex((r) => String(r.id) === String(id))
        if (idx >= 0) {
          const nowIso = new Date().toISOString()
          this.rows[idx] = {
            ...this.rows[idx],
            status: 'selesai',
            catatan: null,
            tanggal_ditutup: this.rows[idx].tanggal_ditutup || nowIso,
          }
        }
        return
      }

      this.outbox.push({ op: 'close', id, ts: Date.now() })
      const idx = this.rows.findIndex((r) => String(r.id) === String(id))
      if (idx >= 0) {
        const nowIso = new Date().toISOString()
        this.rows[idx] = {
          ...this.rows[idx],
          status: 'selesai',
          catatan: null,
          tanggal_ditutup: this.rows[idx].tanggal_ditutup || nowIso,
        }
      }
    },

    // === SUBMIT (operator): baru → diajukan ===
    async submit(id, { optimistic = true } = {}) {
      id = String(this._idRemap[id] || id)

      if (navigator.onLine && !optimistic) {
        const cfg = { headers: { 'X-Idempotency-Key': makeIdemKey(`submit-${id}`) } }
        await kejadianApi.submit(id, cfg)
        const idx = this.rows.findIndex((r) => String(r.id) === String(id))
        if (idx >= 0) {
          this.rows[idx] = { ...this.rows[idx], status: 'diajukan', catatan: null }
        }
        return
      }

      this.outbox.push({ op: 'submit', id, ts: Date.now() })
      const idx = this.rows.findIndex((r) => String(r.id) === String(id))
      if (idx >= 0) this.rows[idx] = { ...this.rows[idx], status: 'diajukan', catatan: null }
    },

    // === PUSH OUTBOX ke server saat online ===
    async pushPending() {
      if (!navigator.onLine || !this.outbox.length) return

      // --- LOCK: cegah paralel ---
      if (this._pushing) return
      this._pushing = true

      try {
        const left = []

        // proses job sekuensial sesuai urutan
        for (const job of this.outbox) {
          try {
            if (job.op === 'create') {
              // siapkan config + pastikan _client_key ada
              const key = job.idempotencyKey || makeIdemKey(job.tempId)
              const cfg = { headers: { 'X-Idempotency-Key': key } }
              const payloadToSend = job.payload._formdata || job.payload
              const fd = await this._ensureClientKey(payloadToSend, key)

              const r = await kejadianApi.create(fd, cfg)
              const newItem = r?.data
              const newId = newItem?.id

              if (newId) {
                // remap temp → new
                this._idRemap[job.tempId] = String(newId)

                // ganti id pada rows
                const idx = this.rows.findIndex((x) => x.id === job.tempId)
                if (idx >= 0) {
                  this.rows[idx] = { ...this.rows[idx], id: newId, ...newItem }
                }

                // perbarui sisa job di outbox yang refer ke tempId
                for (const j2 of this.outbox) {
                  if (j2 !== job) {
                    if (String(j2.id) === String(job.tempId)) j2.id = String(newId)
                    // jika payload bawaan masih mengandung id lama (jarang), biarkan server abaikan
                  }
                }
              }
            } else if (job.op === 'update') {
              const id = String(this._idRemap[job.id] || job.id)
              const key = makeIdemKey(`upd-${id}`)
              const cfg = { headers: { 'X-Idempotency-Key': key } }
              const fd = await this._ensureClientKey(job.payload._formdata || job.payload, key)
              await kejadianApi.update(id, fd, cfg)
            } else if (job.op === 'delete') {
              const id = String(this._idRemap[job.id] || job.id)
              const cfg = { headers: { 'X-Idempotency-Key': makeIdemKey(`del-${id}`) } }
              await kejadianApi.delete(id, cfg)
            } else if (job.op === 'submit') {
              const id = String(this._idRemap[job.id] || job.id)
              const cfg = { headers: { 'X-Idempotency-Key': makeIdemKey(`submit-${id}`) } }
              await kejadianApi.submit(id, cfg)
            } else if (job.op === 'close') {
              const id = String(this._idRemap[job.id] || job.id)
              const cfg = { headers: { 'X-Idempotency-Key': makeIdemKey(`close-${id}`) } }
              await kejadianApi.close(id, cfg)
            }
          } catch (e) {
            // gagal: pertahankan di antrian (akan dicoba lagi nanti)
            console.log('[outbox] gagal kirim', job, e)
            left.push(job)
          }
        }

        this.outbox = left
      } finally {
        this._pushing = false
      }
    },

    // === utils ===
    async _normalizePayload(fdOrPayload, id) {
      // Normalisasi payload lokal untuk tampilan offline/optimistic
      if (fdOrPayload instanceof FormData) {
        const plain = { id, status: 'baru', created_at: new Date().toISOString() }
        for (const [k, v] of fdOrPayload.entries()) {
          if (k === 'dokumentasi[]' || k === 'keep_photos[]') continue
          plain[k] = v
        }
        if (plain.tanggal_kejadian && !plain.tanggal_dibuka) {
          plain.tanggal_dibuka = plain.tanggal_kejadian
        }
        plain._formdata = fdOrPayload
        return plain
      }

      const merged = { id, status: 'baru', created_at: new Date().toISOString(), ...fdOrPayload }
      if (merged.tanggal_kejadian && !merged.tanggal_dibuka) {
        merged.tanggal_dibuka = merged.tanggal_kejadian
      }
      return merged
    },

    async _peekKomoditasId(fdOrPayload) {
      if (fdOrPayload instanceof FormData) {
        return fdOrPayload.get('id_komoditas')
      }
      return fdOrPayload?.id_komoditas ?? null
    },

    // Pastikan _client_key ada jika kirim FormData, supaya backend bisa idempoten juga
    async _ensureClientKey(fdOrPayload, idemKey) {
      if (fdOrPayload instanceof FormData) {
        if (!fdOrPayload.get('_client_key') && idemKey) {
          fdOrPayload.append('_client_key', idemKey)
        }
        return fdOrPayload
      }
      // payload object biasa — biarkan header idempotency yang bekerja
      return fdOrPayload
    },
  },
})
