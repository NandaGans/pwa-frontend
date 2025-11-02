// src/services/notifService.js
import api from '@/services/api'

function mapNotification(n) {
  const d = n.data || {}
  return {
    id: n.id,
    title: d.title || '(Notifikasi)',
    summary: d.summary || null,
    status: d.status || null,

    model: d.model || null,
    model_id: d.model_id || null,

    actor_id: d.actor_id || null,
    actor_name: d.actor_name || null,

    deeplink: d.deeplink || null,

    read: !!n.read_at,
    read_at: n.read_at,
    created_at: n.created_at,
    raw: n, // simpan mentah kalau butuh
  }
}

const notifService = {
  /**
   * Ambil daftar notifikasi (pagination Laravel paginator).
   * @param {Object} params { page?: number, per_page?: number }
   * Catatan: endpoint contoh dari backend:
   *  GET /me/notifications -> paginate(20)
   */
  async list(params = {}) {
    const res = await api.get('/me/notifications', { params })
    // Laravel paginate payload: { data, current_page, last_page, per_page, total, ... }
    const payload = res.data || {}
    const items = Array.isArray(payload.data) ? payload.data.map(mapNotification) : []
    return {
      items,
      pagination: {
        page: payload.current_page || 1,
        perPage: payload.per_page || items.length || 20,
        total: payload.total ?? items.length,
        lastPage: payload.last_page || 1,
        from: payload.from ?? null,
        to: payload.to ?? null,
      },
      raw: payload,
    }
  },

  /**
   * Hitung notifikasi belum dibaca
   * GET /me/notifications/unread-count -> { count: number }
   */
  async unreadCount() {
    const res = await api.get('/me/notifications/unread-count')
    return res.data?.count ?? 0
  },

  /**
   * Tandai satu notifikasi sebagai read
   * POST /me/notifications/{id}/read -> { ok: true }
   */
  async markRead(id) {
    if (!id) {
      throw new Error('Notification id is required')
    }
    const res = await api.post(`/me/notifications/${id}/read`)
    return !!res.data?.ok
  },

  /**
   * Tandai banyak notifikasi sebagai read (fallback loop).
   * Jika di backend nanti ada endpoint bulk, ganti implementasi ini.
   */
  async markAllRead(ids = []) {
    if (!ids?.length) {
      return true
    }
    const tasks = ids.map((id) => this.markRead(id).catch(() => false))
    const results = await Promise.all(tasks)
    return results.every(Boolean)
  },

  /**
   * OPTIONAL: Dengarkan notifikasi real-time via Laravel Echo (broadcast).
   * Pastikan backend notifikasi menambahkan 'broadcast' pada via().
   * Channel: private-App.Models.User.{userId}
   * Event: Illuminate\\Notifications\\Events\\BroadcastNotificationCreated
   *
   * @param {number|string} userId
   * @param {(payload:any)=>void} handler - dipanggil saat notifikasi baru datang
   * @returns {() => void} unsubscribe
   */
  listen(userId, handler) {
    // Guard: hanya jalan jika Echo terpasang (diset di boot file)
    const Echo = window && window.Echo ? window.Echo : null
    if (!Echo || !userId) {
      // No-op: kembalikan unsubscribe dummy
      return () => {}
    }
    const channel = Echo.private(`App.Models.User.${userId}`)
    const subscription = channel.notification((payload) => {
      try {
        // Payload bentuknya sama dengan data broadcast dari Laravel Notification
        handler?.(
          mapNotification({
            id: payload?.id || crypto.randomUUID?.(),
            data: payload,
            read_at: null,
            created_at: new Date().toISOString(),
          }),
        )
      } catch (error) {
        error
      }
    })
    // Unsubscribe helper
    return () => {
      try {
        subscription.stopListening(
          '.Illuminate\\Notifications\\Events\\BroadcastNotificationCreated',
        )
      } catch {
        Error
      }
      try {
        Echo.leave(`private-App.Models.User.${userId}`)
      } catch {
        Error
      }
    }
  },
}

export default notifService
