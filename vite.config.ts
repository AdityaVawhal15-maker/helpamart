import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { defineConfig } from 'vite'

export default defineConfig({
  define: {
    // Expose a boolean only. Checkout never runs in a Production bundle.
    'import.meta.env.HELPAMART_SANDBOX': JSON.stringify(
      ['preview', 'development'].includes(process.env.VERCEL_ENV ?? '') &&
      process.env.CASHFREE_ENVIRONMENT === 'sandbox' &&
      !!process.env.CASHFREE_APP_ID?.trim() && !!process.env.CASHFREE_SECRET_KEY?.trim()
    ),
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
