// src/services/profileService.js
import api from '@/services/api'
import { setCurrentUser } from '@/services/authService'

// Unwrap helper (resource { data: {...} } atau payload langsung)
function unwrap(res) {
  return res?.data?.data ?? res?.data ?? res
}

const profileService = {
  /**
   * Ambil data user login saat ini
   * GET /api/user
   */
  async getMe() {
    const res = await api.get('/user')
    const user = unwrap(res)
    // (opsional) simpan ke cache auth agar global konsisten
    try {
      setCurrentUser(user)
    } catch {
      Error
    }
    return user
  },

  async updateProfile(payload = {}) {
    const { nama, email, no_hp, foto } = payload
    const fd = new FormData()
    fd.append('nama', nama)
    fd.append('email', email)
    if (no_hp != null) fd.append('no_hp', no_hp)
    if (foto instanceof File) fd.append('foto', foto)

    // ⬇️ pindahkan spoofing ke body
    fd.append('_method', 'PUT')

    const res = await api.post('/profile', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    const user = unwrap(res)
    setCurrentUser(user)
    return user
  },

  async updatePassword({ current_password, password, password_confirmation }) {
    const res = await api.put('/profile/password', {
      current_password,
      password,
      password_confirmation,
    })
    return unwrap(res) // biasanya { message: '...' }
  },

  async updatePreferences({ tema, bahasa }) {
    const res = await api.put('profile/preferences', { tema, bahasa })
    const data = unwrap(res)
    try {
      if (data?.preferensi) {
        const merged = {
          ...(unwrap(await api.get('/user')) || {}),
          preferensi: data.preferensi,
        }
        setCurrentUser(merged)
      }
    } catch {
      Error
    }
    return data
  },
}

export default profileService
