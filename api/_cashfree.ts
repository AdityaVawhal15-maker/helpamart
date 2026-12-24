import { createHmac, timingSafeEqual } from 'node:crypto'

export type CashfreeMode = 'sandbox' | 'live' | 'disabled'
export type CashfreeEnv = 'sandbox' | 'production'

export const RESERVATION_WINDOW_MS = 20 * 60 * 1000 // 20-minute slot reservation

export function validOrderId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{3,45}$/.test(id)
}

export function validWebhook(
  raw: Uint8Array,
  timestamp: string | null,
  signature: string | null,
  secret = process.env.CASHFREE_WEBHOOK_SECRET || process.env.CASHFREE_SECRET_KEY,
  opts: { maxAgeSeconds?: number; nowMs?: number } = {},
) {
  if (!secret || !timestamp || !/^\d{10,16}$/.test(timestamp) || !signature) return false
  if (opts.maxAgeSeconds && opts.maxAgeSeconds > 0) {
    const nowMs = opts.nowMs ?? Date.now()
    const tsNum = Number(timestamp)
    const tsMs = timestamp.length <= 10 ? tsNum * 1000 : tsNum
    if (!Number.isFinite(tsMs) || Math.abs(nowMs - tsMs) > opts.maxAgeSeconds * 1000) return false
  }
  const mac = createHmac('sha256', secret).update(timestamp).update(raw).digest('base64')
  const actual = Buffer.from(signature)
  return actual.length === mac.length && timingSafeEqual(actual, Buffer.from(mac))
}

type Payment = {
  payment_status?: string
  order_id?: string
  cf_payment_id?: number | string
  payment_currency?: string
  payment_amount?: number | string
  payment_group?: string
  payment_message?: string
}

export function minorUnits(value: unknown) {
  if (!['string', 'number'].includes(typeof value) || !/^\d{1,12}(\.\d{1,2})?$/.test(String(value))) return null
  const [whole, part = ''] = String(value).split('.')
  return Number(whole + part.padEnd(2, '0'))
}

export function matchesPayment(payment: Payment, orderId: string, amount: number, currency: string) {
  const raw = payment.payment_amount
  return (
    validOrderId(orderId) &&
    payment.order_id === orderId &&
    payment.payment_status === 'SUCCESS' &&
    !!payment.cf_payment_id &&
    currency === 'INR' &&
    payment.payment_currency === currency &&
    (typeof raw === 'string' || typeof raw === 'number') &&
    /^\d+(\.\d{1,2})?$/.test(String(raw)) &&
    amount > 0 &&
    minorUnits(raw) === amount
  )
}

export class RejectedOrder extends Error {}

/**
 * Environment-aware Cashfree activation mode:
 * - Preview / Development / Test: sandbox ONLY (live mode is strictly forbidden).
 * - Production: live ONLY when CASHFREE_LIVE_ENABLED === 'true' AND
 *   CASHFREE_ENVIRONMENT === 'production' AND server credentials are present.
 *   Defaults to 'disabled' until explicit owner activation.
 */
export function resolvePaymentsMode(env: Record<string, string | undefined> = process.env): CashfreeMode {
  const target = env.VERCEL_ENV
  const hasCreds = !!env.CASHFREE_APP_ID?.trim() && !!env.CASHFREE_SECRET_KEY?.trim()
  if (!hasCreds) return 'disabled'
  if (target === 'production') {
    if (env.CASHFREE_LIVE_ENABLED === 'true' && env.CASHFREE_ENVIRONMENT === 'production') {
      return 'live'
    }
    return 'disabled'
  }
  const testing = target === 'preview' || target === 'development' || (!target && env.NODE_ENV !== 'production')
  if (testing && env.CASHFREE_ENVIRONMENT === 'sandbox') {
    return 'sandbox'
  }
  return 'disabled'
}

export function paymentsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return resolvePaymentsMode(env) !== 'disabled'
}

// Backwards-compatible strict sandbox check: ALWAYS returns false in Production.
export function sandboxPaymentsAllowed(env: Record<string, string | undefined> = process.env): boolean {
  return resolvePaymentsMode(env) === 'sandbox'
}

export function cashfreeBaseUrl(mode: CashfreeMode): string {
  if (mode === 'live') return 'https://api.cashfree.com/pg'
  if (mode === 'sandbox') return 'https://sandbox.cashfree.com/pg'
  throw Error('Cashfree gateway is disabled in this environment')
}

export function paymentConfiguration(env: Record<string, string | undefined> = process.env) {
  const mode = resolvePaymentsMode(env)
  const id = env.CASHFREE_APP_ID?.trim() || ''
  const key = env.CASHFREE_SECRET_KEY?.trim() || ''
  if (mode === 'disabled' || !id || !key) throw Error('Missing payment configuration')
  const cfEnv: CashfreeEnv = mode === 'live' ? 'production' : 'sandbox'
  return { id, key, env: cfEnv, mode, baseUrl: cashfreeBaseUrl(mode) }
}

export async function cashfree(path: string, body?: object) {
  const { id, key, baseUrl } = paymentConfiguration()
  const res = await fetch(baseUrl + path, {
    method: body ? 'POST' : 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(9000),
    headers: {
      'x-api-version': '2025-01-01',
      'x-client-id': id,
      'x-client-secret': key,
      'Content-Type': 'application/json',
    },
    body: body && JSON.stringify(body),
  })
  if (!res.ok) {
    console.error('[CASHFREE] provider request failed', { status: res.status })
    if (path === '/orders' && body && [400, 401, 403, 422].includes(res.status)) throw new RejectedOrder()
    throw Error('Gateway unavailable')
  }
  return (await res.json()) as Record<string, any>
}

export async function successfulPayment(id: string, amount: number, currency: string) {
  if (!validOrderId(id)) throw Error('Invalid order')
  const payments = await cashfree('/orders/' + id + '/payments')
  if (!Array.isArray(payments)) throw Error('Unexpected payment response')
  if (payments.filter(p => p.payment_status === 'SUCCESS').length > 1) {
    throw Error('Multiple payments require reconciliation')
  }
  const success = payments.find(p => p.payment_status === 'SUCCESS')
  if (success && !matchesPayment(success, id, amount, currency)) throw Error('Payment mismatch')
  return success as Payment | undefined
}
