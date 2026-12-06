// https://nuxt.com/docs/api/configuration/nuxt-config

/** The design's stand-in browser tab icon: a red "T" on black. */
const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%230B0B0B'/%3E%3Ctext x='32' y='50' text-anchor='middle' font-family='Sedgwick Ave Display,cursive' font-size='52' fill='%23C9281E'%3ET%3C/text%3E%3C/svg%3E"

export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@pinia/nuxt', '@nuxtjs/i18n'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  devServer: {
    port: 3000,
  },

  // The TUNIVIBE look, shared with the dashboard (D-021)
  css: ['@tunivibe/ui/fonts.css', '@tunivibe/ui/tokens.css'],
  build: {
    transpile: ['@tunivibe/ui'],
  },

  app: {
    head: {
      title: 'TUNIVIBE',
      link: [{ rel: 'icon', href: FAVICON }],
    },
  },

  runtimeConfig: {
    public: {
      // Override with NUXT_PUBLIC_API_BASE in apps/web/.env
      apiBase: 'http://localhost:4000/api',
    },
  },

  // French and English, each address with its own words (D-016, D-021)
  i18n: {
    strategy: 'prefix',
    defaultLocale: 'fr',
    locales: [
      { code: 'fr', language: 'fr', name: 'Français', file: 'fr.json' },
      { code: 'en', language: 'en', name: 'English', file: 'en.json' },
    ],
    detectBrowserLanguage: false,
    // Override with NUXT_PUBLIC_I18N_BASE_URL (https://tuni-vibe.com on the server)
    baseUrl: 'http://localhost:3000',
    customRoutes: 'config',
    pages: {
      'nouveau-drop': { fr: '/nouveau-drop', en: '/new-drop' },
      homme: { fr: '/homme', en: '/men' },
      femme: { fr: '/femme', en: '/women' },
      'notre-histoire': { fr: '/notre-histoire', en: '/our-story' },
      'aide-livraison': { fr: '/aide/livraison', en: '/help/delivery' },
      'aide-retours': { fr: '/aide/retours', en: '/help/returns' },
      'aide-guide-des-tailles': { fr: '/aide/guide-des-tailles', en: '/help/size-guide' },
      'conditions-de-vente': { fr: '/conditions-de-vente', en: '/terms-of-sale' },
      confidentialite: { fr: '/confidentialite', en: '/privacy' },
      sac: { fr: '/sac', en: '/bag' },
    },
  },
})
