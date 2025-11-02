// vite.config.js
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'
import compression from 'vite-plugin-compression'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))

// 🔌 Plugin sederhana untuk menambahkan header ngrok
const addNgrokHeader = {
  name: 'add-ngrok-header',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      res.setHeader('ngrok-skip-browser-warning', 'true')
      next()
    })
  },
  // Opsional untuk vite preview juga
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      res.setHeader('ngrok-skip-browser-warning', 'true')
      next()
    })
  },
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const isProd = mode === 'production'

  return {
    base: '/',
    plugins: [
      vue({ template: { transformAssetUrls } }),
      VitePWA({
        registerType: 'autoUpdate',
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.js',
        manifest: false,
        injectRegister: 'auto',
      }),
      quasar({ sassVariables: resolve(__dirname, 'src/quasar-variables.sass') }),
      compression({ algorithm: 'brotliCompress', ext: '.br', deleteOriginFile: false }),
      compression({ algorithm: 'gzip', ext: '.gz', deleteOriginFile: false }),

      // ⬇️ Tambahkan plugin ngrok di sini
      addNgrokHeader,
    ],

    resolve: {
      alias: {
        '@': '/src',
      },
    },

    server: {
      host: true,
      port: 5173,
      strictPort: false,
      hmr: {
        host: env.HMR_HOST || 'f51c8898b290.ngrok-free.app', // ganti sesuai domain ngrok kamu
        port: 5173,
        protocol: env.HTTPS ? 'wss' : 'ws',
      },
      https: !!env.HTTPS,
    },

    build: {
      target: 'es2019',
      sourcemap: false,
      cssCodeSplit: true,
      assetsInlineLimit: 0,
      chunkSizeWarningLimit: 800,
      minify: 'esbuild',
      rollupOptions: {
        output: {
          manualChunks: {
            vue: ['vue', 'vue-router'],
            quasar: ['quasar'],
          },
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
      esbuild: isProd ? { drop: ['console', 'debugger'] } : undefined,
    },

    define: {
      __VUE_OPTIONS_API__: false,
      __VUE_PROD_DEVTOOLS__: false,
    },

    optimizeDeps: {
      include: ['vue', 'vue-router', 'quasar'],
    },
  }
})
