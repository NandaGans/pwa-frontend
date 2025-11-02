import { defineStore } from 'pinia'
import notifService from '@/services/notifService'

export const useNotifStore = defineStore('notif', {
  state: () => ({
    items: [], // array notifikasi (pakai bentuk mentah Laravel agar cocok dengan template)
    loading: false,
    page: 1,
    lastPage: 1,
    perPage: 20,
    unreadCount: 0,
    _unsub: null, // untuk realtime listener (opsional)
    _userId: null,
  }),

  getters: {
    hasMore: (s) => s.page < s.lastPage,
  },

  actions: {
    /**
     * Ambil daftar notifikasi (pagination).
     * @param {{reset?: boolean}} opt
     */
    async fetch(opt = {}) {
      if (this.loading) {
        return
      }
      try {
        this.loading = true

        const reset = !!opt.reset
        if (reset) {
          this.page = 1
        }

        //eslint-disable-next-line
        const { items, pagination, raw } = await notifService.list({ page: this.page })
        // Gunakan payload raw.data agar cocok dengan template (n.data.route, n.type, dll)
        // notifService.list() mengembalikan mapNotification; di sini kita ambil raw.data supaya field tetap utuh.
        const rawItems = Array.isArray(raw?.data) ? raw.data : []

        if (reset) {
          this.items = rawItems
        } else {
          this.items = [...this.items, ...rawItems]
        }

        this.page = pagination.page
        this.lastPage = pagination.lastPage ?? 1
        this.perPage = pagination.perPage ?? 20

        // refresh unread counter
        this.unreadCount = await notifService.unreadCount()

        // siapkan page berikutnya jika masih ada
        if (this.page < this.lastPage) {
          this.page += 1
        }
      } finally {
        this.loading = false
      }
    },

    async reload() {
      return this.fetch({ reset: true })
    },

    /**
     * Tandai satu notifikasi terbaca
     */
    async markRead(id) {
      const ok = await notifService.markRead(id)
      if (ok) {
        const idx = this.items.findIndex((n) => n.id === id)
        if (idx !== -1) {
          const n = this.items[idx]
          this.items[idx] = { ...n, read_at: new Date().toISOString() }
        }
        if (this.unreadCount > 0) {
          this.unreadCount -= 1
        }
      }
      return ok
    },

    /**
     * Tandai semua notifikasi yang belum dibaca sebagai terbaca (fallback one-by-one)
     * Jika kamu punya endpoint bulk, ganti ke satu request di notifService lalu set local state sekaligus.
     */
    async markAllRead() {
      const unreadIds = this.items.filter((n) => !n.read_at).map((n) => n.id)
      if (unreadIds.length === 0) {
        return true
      }

      const ok = await notifService.markAllRead(unreadIds)
      if (ok) {
        this.items = this.items.map((n) =>
          n.read_at ? n : { ...n, read_at: new Date().toISOString() },
        )
        this.unreadCount = 0
      }
      return ok
    },

    /**
     * Terima item realtime dari Echo/Socket (opsional).
     * Payload disesuaikan agar mirip struktur Laravel Notification bawaan:
     * { id, data: {...}, type?, created_at, read_at: null }
     */
    pushRealtime(n) {
      // jaga-jaga: jika payload dari notifService.listen sudah map sederhana,
      // bungkus ke bentuk "raw" yang dipakai template:
      const isRawLaravel = n?.data && (n?.created_at || n?.read_at !== undefined)
      const raw = isRawLaravel
        ? n
        : {
            id: n?.id || crypto.randomUUID?.(),
            type: n?.type || null,
            data: n?.raw?.data ||
              n?.data || {
                title: n?.title,
                summary: n?.summary,
                status: n?.status,
                model: n?.model,
                model_id: n?.model_id,
                actor_id: n?.actor_id,
                actor_name: n?.actor_name,
                deeplink: n?.deeplink,
                route: n?.deeplink, // samakan nama kunci bila perlu
              },
            created_at: n?.created_at || new Date().toISOString(),
            read_at: null,
          }

      this.items = [raw, ...this.items]
      this.unreadCount += 1
    },

    /**
     * Mulai dengarkan kanal private user (opsional). Panggil ini saat user login/app boot.
     * @param {number|string} userId
     */
    startRealtime(userId) {
      if (this._unsub) {
        return
      }
      this._userId = userId
      this._unsub = notifService.listen(userId, (payload) => {
        // payload sudah dimap di notifService.listen -> pushRealtime di store
        this.pushRealtime(payload)
      })
    },

    /**
     * Hentikan listener realtime (opsional). Panggil saat logout.
     */
    stopRealtime() {
      try {
        this._unsub?.()
      } catch {
        Error
      }
      this._unsub = null
      this._userId = null
    },
  },
})
