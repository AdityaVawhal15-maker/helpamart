/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly HELPAMART_SANDBOX?: boolean
  readonly HELPAMART_PAYMENTS_MODE?: 'sandbox' | 'live' | 'disabled'
  readonly HELPAMART_RELEASE_SHA?: string
  readonly HELPAMART_BUILD_TIME?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
