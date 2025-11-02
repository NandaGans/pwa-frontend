// src/services/dataPeriodikService.js
import api from '@/services/api'

const BASE_URL = '/dataPeriodik'

/**
 * List data periodik (paginated)
 * @param {Object} params
 *  - page?: number
 *  - per_page?: number
 *  - id_periode?: string
 *  - id_desa?: string        // admin only
 *  - id_komoditas?: string
 *  - status?: 'draft'|'tervalidasi'|'ditolak'
 *  - q?: string              // search deskripsi
 */
function list(params = {}) {
  return api.get(BASE_URL, { params })
}

/**
 * Detail data periodik
 * @param {string|number} id
 */
function getById(id) {
  return api.get(`${BASE_URL}/${id}`)
}

/**
 * Buat data periodik
 * Catatan:
 * - Operator: id_desa & dibuat_oleh akan diambil dari user login di backend.
 * - Boleh kirim JSON biasa atau FormData.
 * @param {Object|FormData} payload
 */
function create(payload) {
  // Jika payload sudah FormData (mis. ada file di masa depan), langsung kirim
  if (payload instanceof FormData) {
    return api.post(BASE_URL, payload)
  }
  // JSON biasa
  return api.post(BASE_URL, payload)
}

/**
 * Update data periodik
 * - Operator hanya bisa update saat status = 'draft'
 * - Admin bisa set status & catatan
 * @param {string|number} id
 * @param {Object|FormData} payload
 */
function update(id, payload) {
  if (payload instanceof FormData) {
    // PUT multipart
    return api.put(`${BASE_URL}/${id}`, payload)
  }
  return api.put(`${BASE_URL}/${id}`, payload)
}

function remove(id) {
  return api.delete(`${BASE_URL}/${id}`)
}

function submit(id) {
  return api.post(`${BASE_URL}/${id}/submit`)
}

function toFormData(obj = {}) {
  const fd = new FormData()
  Object.entries(obj).forEach(([k, v]) => {
    if (v === undefined || v === null) {
      return
    }
    // Array -> append banyak
    if (Array.isArray(v)) {
      v.forEach((item) => fd.append(`${k}[]`, item))
    } else {
      fd.append(k, v)
    }
  })
  return fd
}

export default {
  list,
  getById,
  create,
  update,
  delete: remove,
  remove,
  toFormData,
  submit,
}
