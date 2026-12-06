import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import { requireStoreUrl } from './requireStoreUrl'

/** Stops a build that doesn't know the store's address. */
const requireStoreUrlOnBuild: Plugin = {
  name: 'tunivibe:require-store-url',
  config(_, { command, mode }) {
    if (command === 'build') requireStoreUrl(loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'VITE_'))
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    requireStoreUrlOnBuild,
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // Fixed port so the API's CORS_ORIGINS always matches
    port: 5173,
    strictPort: true,
  },
})
