import api from '@/services/api' // axios instance

const TOKEN_KEY = 'token'
const USER_KEY = 'user'
const REMEMBER_KEY = 'auth_remember'

// === Endpoints backend (sesuaikan dgn routes/api.php kamu)
const LOGIN_ENDPOINT = '/login'
const LOGOUT_ENDPOINT = '/logout'
const DEFAULT_VALIDATE_ENDPOINT = '/user' // AuthController@me

let _useSession = false // true => sessionStorage, false => localStorage

/* ================= Storage helpers ================= */
export function setRemember(remember = true) {
  _useSession = !remember // remember=false -> pakai sessionStorage
  localStorage.setItem(REMEMBER_KEY, String(Boolean(remember)))
}

function saveToStorage(key, value) {
  const store = _useSession ? sessionStorage : localStorage
  if (value == null) {
    store.removeItem(key)
  } else {
    store.setItem(key, value)
  }
}

function removeFromBoth(key) {
  localStorage.removeItem(key)
  sessionStorage.removeItem(key)
}

function saveToken(token) {
  if (token) {
    saveToStorage(TOKEN_KEY, token)
  } // simpan RAW token
  else {
    removeFromBoth(TOKEN_KEY)
  }
}

function loadToken() {
  return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || null
}

function saveUser(user) {
  if (user == null) {
    removeFromBoth(USER_KEY)
  } else {
    saveToStorage(USER_KEY, JSON.stringify(user))
  }
}

function loadUser() {
  const s = sessionStorage.getItem(USER_KEY) || localStorage.getItem(USER_KEY) || null
  if (!s) {
    return null
  }
  try {
    return JSON.parse(s)
  } catch {
    return null
  }
}

/* ================= Header/Auth management ================= */
export function setAuthHeader(token, { remember = true } = {}) {
  setRemember(remember)
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`
    api.defaults.headers.common.Accept = 'application/json'
    saveToken(token)
  } else {
    delete api.defaults.headers.common.Authorization
    saveToken(null)
  }
}

function clearAuth() {
  removeFromBoth(TOKEN_KEY)
  removeFromBoth(USER_KEY)
  delete api.defaults.headers.common.Authorization
}

/* ================= Error normalizer ================= */
export function normalizeError(err) {
  const status = err?.response?.status
  const data = err?.response?.data
  const msg = data?.message || data?.error || null
  const url = err?.config?.url || ''

  if (status === 401) {
    if (url.includes(LOGIN_ENDPOINT)) {
      return msg || 'Email atau password salah.'
    }
    return msg || 'Sesi habis. Silakan login lagi.'
  }
  if (status === 403) {
    return msg || 'Akses ditolak.'
  }
  if (status === 422) {
    if (data?.errors) {
      const all = Object.values(data.errors).flat()
      return all.join(' ') || 'Validasi gagal.'
    }
    return msg || 'Validasi gagal.'
  }
  return msg || 'Terjadi kesalahan jaringan. Coba lagi.'
}

/* ================= Interceptor 401 selektif ================= */
let interceptorId = null
export function setupResponseInterceptor() {
  if (interceptorId !== null) {
    return
  }
  interceptorId = api.interceptors.response.use(
    (res) => res,
    (err) => {
      const status = err?.response?.status
      if (status === 401) {
        const hadAuthHeader =
          Boolean(err?.config?.headers?.Authorization) ||
          Boolean(api.defaults.headers.common?.Authorization)
        if (hadAuthHeader) {
          clearAuth()
          window.dispatchEvent(new Event('auth:logout'))
        }
      }
      return Promise.reject(err)
    },
  )
}

export function teardownResponseInterceptor() {
  if (interceptorId !== null) {
    api.interceptors.response.eject(interceptorId)
    interceptorId = null
  }
}

/* ================= Auth actions ================= */
export async function login(email, password, { remember = true } = {}) {
  try {
    const { data } = await api.post(LOGIN_ENDPOINT, { email, password })
    const { user, token } = data
    if (!token) {
      throw new Error('Token tidak diterima dari server.')
    }

    setAuthHeader(token, { remember })
    saveUser(user ?? null)

    return { user, token }
  } catch (err) {
    throw new Error(normalizeError(err))
  }
}

export async function logout() {
  try {
    await api.post(LOGOUT_ENDPOINT)
  } catch (error) {
    console.error(error)
  } finally {
    clearAuth()
    window.dispatchEvent(new Event('auth:logout'))
  }
}

/**
 * Pulihkan token dari storage dan (opsional) validasi ke server.
 * - validate=false: hanya set header dari storage (cepat)
 * - validate=true : GET ke validateEndpoint (default: '/user') untuk memastikan token valid
 */
export async function restoreSession({
  validate = false,
  validateEndpoint = DEFAULT_VALIDATE_ENDPOINT,
} = {}) {
  const token = loadToken()
  const user = loadUser()

  if (token) {
    const rem = localStorage.getItem(REMEMBER_KEY)
    const rememberFlag = rem == null ? true : rem === 'true'
    setAuthHeader(token, { remember: rememberFlag })
  }

  if (validate && token) {
    try {
      const { data } = await api.get(validateEndpoint)
      // /user mengembalikan OBJEK user (UserResource), jadi langsung simpan
      if (data) {
        saveUser(data)
        return { token, user: data }
      }
      return { token, user }
    } catch (clearAuth) {
      clearAuth()
      return { token: null, user: null }
    }
  }

  return { token, user }
}

/* ================= Utils ================= */
export function getCurrentUser() {
  return loadUser()
}
export function setCurrentUser(nextUser) {
  saveUser(nextUser)
}

export function clearSession() {
  clearAuth()
  try {
    window.dispatchEvent(new Event('auth:logout'))
  } catch {
    Error
  }
}

export default {
  login,
  logout,
  restoreSession,
  getCurrentUser,
  setCurrentUser,
  setAuthHeader,
  normalizeError,
  setupResponseInterceptor,
  teardownResponseInterceptor,
  setRemember,
}
