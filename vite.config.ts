import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { defineConfig } from 'vite'

const target = process.env.VERCEL_ENV ?? ''
const isNonProd = ['preview', 'development'].includes(target)
const hasCreds = !!process.env.CASHFREE_APP_ID?.trim() && !!process.env.CASHFREE_SECRET_KEY?.trim()
const sandboxReady = isNonProd && process.env.CASHFREE_ENVIRONMENT === 'sandbox' && hasCreds
const liveReady =
  target === 'production' &&
  process.env.CASHFREE_LIVE_ENABLED === 'true' &&
  process.env.CASHFREE_ENVIRONMENT === 'production' &&
  hasCreds
const paymentsMode = liveReady ? 'live' : sandboxReady ? 'sandbox' : 'disabled'

export default defineConfig({
  define: {
    // Boolean / enum flags only — zero credentials ever enter client bundles.
    'import.meta.env.HELPAMART_SANDBOX': JSON.stringify(sandboxReady),
    'import.meta.env.HELPAMART_PAYMENTS_MODE': JSON.stringify(paymentsMode),
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:8787', changeOrigin: true },
      '/uploads': { target: 'http://127.0.0.1:8787', changeOrigin: true },
    },
  },
})
