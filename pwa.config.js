// pwa.config.js
export default {
  registerType: 'autoUpdate',
  includeAssets: ['favicon.ico', 'robots.txt'],
  manifest: {
    name: 'Aplikasi Pertanian Desa',
    short_name: 'PWA Desa',
    description: 'Pendataan periodik, distribusi, dan kejadian lapangan',
    theme_color: '#1976d2',
    background_color: '#ffffff',
    display: 'standalone',
    orientation: 'portrait',
    start_url: '/',
    icons: [
      {
        src: '/pwa-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/pwa-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  },
}
