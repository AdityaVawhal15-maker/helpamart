import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle2, XCircle, X } from 'lucide-react'

type Toast = {
  id: string
  message: string
  type: 'success' | 'error' | 'info'
}

type ToastCtx = {
  toast: (message: string, type?: Toast['type']) => void
}

const Ctx = createContext<ToastCtx | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const toast = useCallback((message: string, type: Toast['type'] = 'success') => {
    const id = crypto.randomUUID()
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4500)
  }, [])

  const remove = (id: string) => setToasts(prev => prev.filter(t => t.id !== id))

  return (
    <Ctx.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3 max-w-sm w-[calc(100%-3rem)] pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map(t => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 24, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl border border-warm-grey bg-white p-4 shadow-[0_14px_40px_rgba(21,21,21,0.12)] ${
                t.type === 'success' ? 'toast-success' : t.type === 'error' ? 'toast-error' : ''
              }`}
            >
              {t.type === 'success' && (
                <CheckCircle2 className="h-5 w-5 text-ink shrink-0 mt-0.5" aria-hidden="true" />
              )}
              {t.type === 'error' && (
                <XCircle className="h-5 w-5 text-coral-deep shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <p className="text-sm text-ink flex-1 leading-snug">{t.message}</p>
              <button
                type="button"
                onClick={() => remove(t.id)}
                className="text-secondary hover:text-ink transition-colors shrink-0 cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

export function useToast() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
