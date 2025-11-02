// src/boot/echo.js (atau main.js)
import Echo from 'laravel-echo'
import Pusher from 'pusher-js'
import { getToken } from '@/services/authService' // fungsi ambil Bearer token kamu

window.Pusher = Pusher

window.Echo = new Echo({
  broadcaster: 'pusher',
  key: import.meta.env.VITE_PUSHER_APP_KEY || 'ff165bc4f15303ed05f2', // sama seperti di dashboard
  cluster: import.meta.env.VITE_PUSHER_APP_CLUSTER || 'ap1',
  forceTLS: true, // gunakan HTTPS/WSS
  authEndpoint: '/broadcasting/auth',
  auth: {
    headers: {
      Authorization: `Bearer ${getToken()}`, // penting untuk private channel
      Accept: 'application/json',
    },
  },
})
