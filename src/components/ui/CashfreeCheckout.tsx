/**
 * HELPAMART — CashfreeCheckout Component
 *
 * Opens the official Cashfree Web Checkout v3 using a server-issued payment_session_id.
 * Supports isolated environments dynamically ('sandbox' in Preview/Dev, 'production' in
 * explicitly activated Live Production). Never creates a second order or handles raw card/UPI data.
 */

import { useState, useEffect, useRef } from 'react'
import { Loader2, ShieldCheck } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Button } from './Button'

declare global {
  interface Window {
    Cashfree?: (opts: { mode: 'sandbox' | 'production' }) => {
      checkout: (opts: { paymentSessionId: string; redirectTarget: '_self' | '_blank' | '_top' }) => Promise<unknown>
    }
  }
}

interface CashfreeCheckoutProps {
  bookingId: string
  orderId: string
  paymentSessionId: string
  amount: number
  currency: string
  environment?: 'sandbox' | 'production'
  onSuccess?: (data: { bookingId: string; orderId: string }) => void
  onError?: (error: string) => void
  onCancel?: () => void
  onRetry?: () => void
}

export function CashfreeCheckout({
  bookingId,
  orderId,
  paymentSessionId,
  amount,
  environment,
  onSuccess,
  onError,
  onCancel,
  onRetry,
}: CashfreeCheckoutProps) {
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [paymentFailed, setPaymentFailed] = useState(false)
  const scriptLoadedRef = useRef(false)
  const checkoutOpenedRef = useRef(false)

  const buildMode = import.meta.env.HELPAMART_PAYMENTS_MODE
  const isExpectedMode =
    (buildMode === 'live' && environment === 'production') ||
    ((buildMode === 'sandbox' || import.meta.env.HELPAMART_SANDBOX) && environment === 'sandbox')
  const available = Boolean(isExpectedMode && paymentSessionId)

  useEffect(() => {
    if (!available || scriptLoadedRef.current) return

    const script = document.createElement('script')
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js'
    script.async = true
    script.onload = () => {
      scriptLoadedRef.current = true
      void openCheckout()
    }
    script.onerror = () => {
      setError('Could not load Cashfree checkout. Please check your connection and try again.')
      onError?.('Failed to load payment service')
    }
    document.body.appendChild(script)

    return () => {
      script.onload = script.onerror = null
      if (document.body.contains(script)) {
        document.body.removeChild(script)
      }
    }
  }, [available])

  const openCheckout = async () => {
    if (!available || checkoutOpenedRef.current || !environment) return
    checkoutOpenedRef.current = true

    if (!window.Cashfree) {
      setError('Checkout could not initialize. Please refresh and try again.')
      onError?.('Payment service not available')
      return
    }

    try {
      const cashfree = window.Cashfree({
        mode: environment === 'production' ? 'production' : 'sandbox',
      })
      await cashfree.checkout({
        paymentSessionId,
        redirectTarget: '_self',
      })
      window.setTimeout(() => {
        void handleVerifyPayment()
      }, 1000)
    } catch {
      setError('Your connection was interrupted. We are checking your booking status.')
      onCancel?.()
    }
  }

  const handleVerifyPayment = async () => {
    if (verifying) return
    setVerifying(true)
    setError(null)

    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) {
        throw new Error('Your session has expired. Please sign in again.')
      }

      const response = await fetch('/api/cashfree', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: 'verify-payment', bookingId, orderId }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || "We're checking your payment with Cashfree. Please don't pay again.")
      }

      const result = await response.json()

      if (result.payment_status === 'completed') {
        setPaymentFailed(false)
        onSuccess?.({ bookingId, orderId })
      } else if (result.payment_status === 'failed') {
        setPaymentFailed(true)
        setError("Your payment wasn't completed. You can try again.")
        onError?.(result.error || 'Payment failed')
      } else {
        setPaymentFailed(false)
        setError("We're checking your payment with Cashfree. Please don't pay again.")
      }
    } catch (err: any) {
      const msg = err?.message || 'Could not confirm payment status yet. Please check My Bookings.'
      setError(msg)
      onError?.(msg)
    } finally {
      setVerifying(false)
    }
  }

  const amountDisplay = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: amount % 100 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount / 100)

  const handleRetry = () => {
    setError(null)
    setPaymentFailed(false)
    checkoutOpenedRef.current = false
    onRetry?.()
  }

  if (!available) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-[#191B18]/12 bg-[#F8F7F2] px-5 py-4 text-sm text-[#191B18] leading-relaxed"
      >
        <p className="font-semibold">Online payments are currently unavailable.</p>
        <p className="mt-1 text-xs text-[#60665F]">
          Please try again later or contact Helpamart support at hello@helpamart.com. If you already paid, check My Bookings before retrying.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#191B18]/10 bg-[#EAE7F8]/55 p-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#60665F]">Amount due</p>
          <p className="text-xl font-display font-bold text-[#191B18]">₹{amountDisplay}</p>
        </div>
        <div className="text-right">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#263D31]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Cashfree Checkout
          </p>
          {environment === 'sandbox' && (
            <p className="mt-0.5 text-[11px] font-medium text-[#60665F]">Sandbox test mode</p>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-coral bg-coral/12 p-4" role="alert">
          <p className="text-sm font-medium text-[#191B18]">{error}</p>
        </div>
      )}

      {verifying && (
        <div className="rounded-2xl border border-[#263D31]/18 bg-[#C8EF83]/30 p-4 flex items-center gap-2.5" role="status">
          <Loader2 className="h-4 w-4 animate-spin text-[#263D31]" aria-hidden="true" />
          <p className="text-sm font-medium text-[#191B18]">Confirming your payment…</p>
        </div>
      )}

      {!error && !verifying && (
        <p className="text-xs text-[#60665F] flex items-center gap-2" role="status">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Opening secure Cashfree checkout…
        </p>
      )}

      {paymentFailed && (
        <Button onClick={handleRetry} variant="secondary" className="w-full">
          Try again
        </Button>
      )}
    </div>
  )
}
