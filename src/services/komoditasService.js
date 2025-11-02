// src/services/komoditasService.js
import api from '@/services/api'

const komoditasService = {
  async getKomoditas(params = {}) {
    return api.get('master/komoditas', { params }) // /api/komoditas
  },
  async list(params = {}) {
    return this.getKomoditas(params) // alias agar kompatibel
  },
  async getKomoditasById(id) {
    return api.get(`master/komoditas/${id}`)
  },
}

export default komoditasService
