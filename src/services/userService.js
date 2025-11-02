import api from '@/services/api'

// Ambil user yang sedang login + relasi 'desa' (kamu sudah load('desa') di route)
export default {
  getMe() {
    // jika backend butuh query tertentu, sesuaikan (mis. { with:'desa' })
    return api.get('/user', { params: {} })
  },
}
