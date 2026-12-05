// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@pinia/nuxt'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  devServer: {
    port: 3000,
  },

  app: {
    head: {
      title: '3AFSA',
      htmlAttrs: { lang: 'en' },
    },
  },

  runtimeConfig: {
    public: {
      // Override with NUXT_PUBLIC_API_BASE in apps/web/.env
      apiBase: 'http://localhost:4000/api',
    },
  },
})
