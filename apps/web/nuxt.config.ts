// https://nuxt.com/docs/api/configuration/nuxt-config

export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@pinia/nuxt', '@nuxtjs/i18n'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  // Sends nothing to Nuxt. Without this line, `nuxt dev` asks the question and waits: under `pnpm dev` the store never starts
  telemetry: false,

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
      // The tab icon: the logo's "T" in bone on burgundy (D-024), drawn as a shape
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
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
      commande: { fr: '/commande', en: '/checkout' },
      'commande-merci': { fr: '/commande/merci', en: '/checkout/thanks' },
      'hoodie-slug': { fr: '/hoodie/[slug]', en: '/hoodie/[slug]' },
    },
  },
})
