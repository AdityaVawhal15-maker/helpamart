/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly HELPAMART_SANDBOX?: boolean
  readonly HELPAMART_PAYMENTS_MODE?: 'sandbox' | 'live' | 'disabled'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
