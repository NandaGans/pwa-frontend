// src/services/kejadianService.js
import api from '@/services/api' // axios instance dgn Bearer token

function isFormData(v) {
  return v && typeof FormData !== 'undefined' && v instanceof FormData
}

// Expect payload: { id_periode, id_desa, tanggal_kejadian, deskripsi, dibuat_oleh?, dokumentasi?, keep_photos?, status?, catatan? }
function toKejadianFormData(payload = {}) {
  const fd = new FormData()
  fd.append('id_periode', String(payload.id_periode ?? ''))
  fd.append('id_desa', String(payload.id_desa ?? ''))
  fd.append('tanggal_kejadian', payload.tanggal_kejadian ?? '')
  fd.append('deskripsi', payload.deskripsi ?? '')

  if (payload.dibuat_oleh != null) {
    fd.append('dibuat_oleh', String(payload.dibuat_oleh))
  }

  // dokumentasi: File[] / FileList / Quasar file obj
  if (payload.dokumentasi && typeof payload.dokumentasi[Symbol.iterator] === 'function') {
    let i = 0
    for (const f of payload.dokumentasi) {
      const raw = f?.__file || f?.file || f
      if (raw instanceof File) {
        fd.append('dokumentasi[]', raw, raw.name || `foto_${Date.now()}_${i++}.jpg`)
      }
    }
  }

  // dukung strategi keep (opsional)
  if (Array.isArray(payload.keep_photos)) {
    for (const p of payload.keep_photos) {
      if (p) {
        fd.append('keep_photos[]', p)
      }
    }
  }

  if (payload.status != null) {
    fd.append('status', payload.status)
  }
  if (payload.catatan != null) {
    fd.append('catatan', payload.catatan)
  }

  return fd
}

const BASE = '/kejadian'

export default {
  list(params = {}) {
    return api.get(BASE, { params })
  },

  show(id) {
    return api.get(`${BASE}/${id}`)
  },

  getKomoditasAktif(params = {}) {
    return api.get(`${BASE}/komoditas`, { params })
  },

  // CREATE: biarkan browser set header multipart (JANGAN set manual)
  create(payload) {
    const data = isFormData(payload) ? payload : toKejadianFormData(payload)
    return api.post(BASE, data) // ⬅️ tanpa headers
  },

  // UPDATE: spoof ke POST + _method=PUT agar multipart aman
  update(id, payload) {
    const data = isFormData(payload) ? payload : toKejadianFormData(payload)
    data.append('_method', 'PUT') // ⬅️ penting
    return api.post(`${BASE}/${id}`, data) // ⬅️ pakai POST, tanpa headers
  },

  delete(id) {
    return api.delete(`${BASE}/${id}`)
  },

  // SUBMIT (operator): baru → diajukan
  submit(id, body = {}) {
    return api.post(`${BASE}/${id}/submit`, body)
  },

  // CLOSE (operator): diproses → selesai (tanpa catatan)
  close(id) {
    return api.post(`${BASE}/${id}/close`, {})
  },

  // Verifikasi (admin): cukup JSON; gunakan PATCH/PUT sesuai route
  verify(id, body = {}) {
    return api.patch(`${BASE}/${id}`, body)
  },
}
