/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the TUNIVIBE API, e.g. http://localhost:4000/api */
  readonly VITE_API_BASE_URL?: string
  /** Address of the web store, opened by "Voir la boutique", e.g. http://localhost:3000/fr/ */
  readonly VITE_STORE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
