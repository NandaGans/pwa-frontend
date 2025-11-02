import axios from 'axios'

// === Konfigurasi dasar ===
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: {
    Accept: 'application/json',
  },
  withCredentials: false,
})

// === Interceptor untuk token auth ===
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token') // atau dari Pinia/Vuex
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error),
)

export async function initApi() {
  const token = await localStorage.getItem('token')
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`
  }
}

export default api
