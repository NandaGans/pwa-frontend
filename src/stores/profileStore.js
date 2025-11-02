// src/stores/profileStore.js
import { defineStore } from 'pinia'
import { Notify } from 'quasar'
import profileService from '@/services/profileService'
import { getCurrentUser, setCurrentUser, clearSession } from '@/services/authService'
import { toAssetUrl as _toAssetUrl } from '@/utils/url'
import { markRaw } from 'vue'

/* ---------------- util ringan & aman ---------------- */

function pickUser(u) {
  // pilih field yang dipakai UI saja agar persist & reactivity kecil
  if (!u || typeof u !== 'object') return null
  const {
    id,
    nama,
    name,
    email,
    no_hp,
    peran,
    role,
    desa,
    desa_name,
    foto_url,
    foto,
    avatar,
    photo_url,
    preferensi,
    updated_at,
  } = u
  return {
    id,
    nama,
    name,
    email,
    no_hp,
    peran,
    role,
    desa: desa ?? null,
    desa_name: desa_name ?? null,
    foto_url,
    foto,
    avatar,
    photo_url,
    preferensi: preferensi ?? null,
    updated_at: updated_at ?? null,
  }
}

// memoize sederhana utk konversi URL aset
const assetCache = new Map()
function toAssetUrl(p) {
  try {
    if (!p) return p
    if (assetCache.has(p)) return assetCache.get(p)
    const out = _toAssetUrl ? _toAssetUrl(p) : p
    assetCache.set(p, out)
    return out
  } catch {
    return p
  }
}

/* ---------------- store ---------------- */

export const useProfileStore = defineStore('profile', {
  state: () => ({
    // user ditandai markRaw agar tidak dilacak deep (kita selalu replace utuh)
    user: /** @type {any} */ (null),
    loading: false,
    lastError: null,

    // guard promise utk mencegah fetchMe ganda
    _inflight: null,
    // versi persist utk migrasi ringan
    _persistVersion: 1,
  }),

  getters: {
    isLoggedIn: (s) => !!(s.user && s.user.id),
    name: (s) => s.user?.nama ?? s.user?.name ?? '',
    email: (s) => s.user?.email ?? '',
    role: (s) => s.user?.peran ?? s.user?.role ?? 'operator',
    isAdmin: (s) => String(s.user?.peran ?? s.user?.role ?? '').toLowerCase() === 'admin',
    isOperator: (s) => {
      const r = String(s.user?.peran ?? s.user?.role ?? '').toLowerCase()
      return r === 'user' || r === '' // fallback bukan admin
    },
    desaName: (s) => s.user?.desa?.nama ?? s.user?.desa_name ?? '',

    // avatar: memoized + prioritaskan *_url
    avatarUrl: (s) => {
      const src = s.user?.foto_url || s.user?.foto || s.user?.avatar || s.user?.photo_url
      return src ? toAssetUrl(src) : null
    },

    // preferensi
    prefs: (s) => s.user?.preferensi ?? {},
    theme: (s) => s.user?.preferensi?.tema ?? 'system',
    language: (s) => s.user?.preferensi?.bahasa ?? 'id',
  },

  actions: {
    /* ---- cache <-> state ---- */
    _applyUser(u) {
      // kecilkan payload + tandai non-reactive dalam
      const slim = pickUser(u)
      this.user = slim ? markRaw(slim) : null
      try {
        setCurrentUser(this.user)
      } catch {
        /* no-op */
      }
    },

    hydrateFromAuthCache() {
      try {
        const raw = getCurrentUser()
        const u = raw?.data ? raw.data : raw
        this._applyUser(u)
      } catch {
        /* ignore */
      }
    },

    /* ---- network ---- */
    async fetchMe({ silent = false } = {}) {
      if (this._inflight) return this._inflight
      this.loading = !silent
      this.lastError = null

      this._inflight = (async () => {
        try {
          const me = await profileService.getMe() // service boleh setCurrentUser juga
          const data = me?.data ? me.data : me
          this._applyUser(data)
          return this.user
        } catch (e) {
          this.lastError = e
          if (!silent) {
            Notify.create({ type: 'negative', message: 'Gagal memuat profil pengguna' })
          }
          throw e
        } finally {
          this.loading = false
          this._inflight = null
        }
      })()

      return this._inflight
    },

    setUser(u) {
      this._applyUser(u)
    },

    /* ---- update profile (optimistic ringan) ---- */
    async updateProfile(payload = {}) {
      this.lastError = null
      const prev = this.user ? { ...this.user } : null

      // patch kecil (tanpa clone deep)
      const optimistic = { ...(this.user || {}) }
      if ('nama' in payload && payload.nama != null) optimistic.nama = payload.nama
      if ('email' in payload && payload.email != null) optimistic.email = payload.email
      if ('no_hp' in payload) optimistic.no_hp = payload.no_hp

      this._applyUser(optimistic)

      try {
        const updated = await profileService.updateProfile(payload)
        const data = updated?.data ? updated.data : updated
        this._applyUser(data)
        Notify.create({ type: 'positive', message: 'Profil diperbarui' })
        return this.user
      } catch (e) {
        if (prev) this._applyUser(prev) // rollback
        this.lastError = e
        Notify.create({
          type: 'negative',
          message: e?.response?.data?.message || 'Gagal memperbarui profil',
        })
        throw e
      }
    },

    async updatePassword({ current_password, password, password_confirmation }) {
      this.lastError = null
      try {
        const res = await profileService.updatePassword({
          current_password,
          password,
          password_confirmation,
        })
        Notify.create({ type: 'positive', message: res?.message || 'Kata sandi diperbarui' })
        return res
      } catch (e) {
        this.lastError = e
        const msg =
          e?.response?.data?.message ||
          e?.response?.data?.errors?.[0] ||
          'Gagal memperbarui kata sandi'
        Notify.create({ type: 'negative', message: msg })
        throw e
      }
    },

    async updatePreferences({ tema, bahasa }) {
      this.lastError = null
      try {
        const res = await profileService.updatePreferences({ tema, bahasa })
        // sinkronkan state dari server (silent, tertahan oleh _inflight guard)
        await this.fetchMe({ silent: true })
        Notify.create({ type: 'positive', message: 'Preferensi disimpan' })
        return res
      } catch (e) {
        this.lastError = e
        Notify.create({ type: 'negative', message: 'Gagal menyimpan preferensi' })
        throw e
      }
    },

    logout() {
      this.user = null
      this.lastError = null
      try {
        clearSession()
      } catch {
        /* no-op */
      }
    },
  },

  /* ---- Persist hemat ----
     - Simpan hanya field penting (via serializer custom)
     - Tambah versi agar gampang migrasi
  */
  persist: {
    key: 'profile-store',
    paths: ['user', '_persistVersion'],
    serializer: {
      serialize: (state) => {
        const s = typeof state === 'string' ? JSON.parse(state) : state
        const out = {
          _persistVersion: 1,
          user: pickUser(s.user),
        }
        return JSON.stringify(out)
      },
      deserialize: (str) => {
        try {
          const obj = JSON.parse(str)
          if (!obj || typeof obj !== 'object') return { user: null, _persistVersion: 1 }
          // Validasi minimal bentuk user agar aman
          const u = obj.user && typeof obj.user === 'object' ? pickUser(obj.user) : null
          return { user: u, _persistVersion: 1 }
        } catch {
          return { user: null, _persistVersion: 1 }
        }
      },
    },
    // validasi setelah restore agar reactivity tetap sehat
    afterRestore: (ctx) => {
      const store = ctx.store
      if (store.user && typeof store.user === 'object') {
        store.user = markRaw(pickUser(store.user))
      } else {
        store.user = null
      }
    },
  },
})
