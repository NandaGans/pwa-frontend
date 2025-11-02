// src/services/periodeService.js
import api from '@/services/api'

const periodeService = {
  async getPeriode(params = {}) {
    return api.get('master/periode', { params }) // /api/periode
  },
  async list(params = {}) {
    return this.getPeriode(params) // alias agar kompatibel
  },
  async getPeriodeById(id) {
    return api.get(`master/periode/${id}`)
  },
}

export default periodeService
