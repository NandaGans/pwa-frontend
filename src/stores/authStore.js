// src/stores/authStore.js
import { defineStore } from 'pinia'
import authService from '@/services/authService'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: null,
    user: null,
  }),
  getters: {
    isLoggedIn: (s) => !!s.token,
    role: (s) => s.user?.role || 'user',
  },
  actions: {
    async doLogin({ email, password, remember = true }) {
      const { token, user } = await authService.login(email, password, { remember })
      this.token = token
      this.user = user
      return user
    },

    async doLogout() {
      await authService.logout()
      this.token = null
      this.user = null
    },

    // Pulihkan session dari storage; opsional validasi ke server
    async restore({ validate = false } = {}) {
      const { token, user } = await authService.restoreSession({ validate })
      this.token = token
      this.user = user
    },

    setUser(user) {
      this.user = user
      authService.setCurrentUser(user)
    },

    // Opsional: reaksi saat event global auth:logout
    bindAutoClearOnLogoutEvent() {
      window.addEventListener('auth:logout', () => {
        this.token = null
        this.user = null
      })
    },
  },
})
