import { createHmac, timingSafeEqual } from 'node:crypto'

export function validOrderId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{3,45}$/.test(id)
}

export function validWebhook(raw: Uint8Array, timestamp: string | null, signature: string | null,
  secret = process.env.CASHFREE_WEBHOOK_SECRET || process.env.CASHFREE_SECRET_KEY) {
  if (!secret || !timestamp || !/^\d{10,16}$/.test(timestamp) || !signature) return false
  const mac = createHmac('sha256', secret).update(timestamp).update(raw).digest('base64')
  const actual = Buffer.from(signature)
  return actual.length === mac.length && timingSafeEqual(actual, Buffer.from(mac))
}

type Payment = {
  payment_status?: string; order_id?: string; cf_payment_id?: number | string
  payment_currency?: string; payment_amount?: number | string
}

export function minorUnits(value:unknown) {
  if(!['string','number'].includes(typeof value) || !/^\d{1,12}(\.\d{1,2})?$/.test(String(value))) return null
  const [whole,part='']=String(value).split('.')
  return Number(whole+part.padEnd(2,'0'))
}

export function matchesPayment(payment: Payment, orderId: string, amount: number, currency: string) {
  const raw = payment.payment_amount
  return validOrderId(orderId) && payment.order_id === orderId && payment.payment_status === 'SUCCESS' &&
    !!payment.cf_payment_id && currency === 'INR' && payment.payment_currency === currency &&
    (typeof raw === 'string' || typeof raw === 'number') && /^\d+(\.\d{1,2})?$/.test(String(raw)) &&
    amount > 0 && minorUnits(raw) === amount
}

export class RejectedOrder extends Error {}

export function cashfreeEnvironment() {
  const env = process.env.CASHFREE_ENVIRONMENT
  if (env === 'production') return 'production'
  if (env === 'sandbox') return 'sandbox'
  return 'sandbox'
}

export function sandboxPaymentsAllowed() {
  // Sandbox payments are always allowed when credentials are configured.
  // Production payments require CASHFREE_ENVIRONMENT=production and explicit owner authorization.
  if (process.env.CASHFREE_ENVIRONMENT === 'production') return false;
  return !!process.env.CASHFREE_APP_ID?.trim() && !!process.env.CASHFREE_SECRET_KEY?.trim();
}

export function productionPaymentsAllowed() {
  // Production payments are only allowed when explicitly configured and approved.
  return process.env.CASHFREE_ENVIRONMENT === 'production'
    && !!process.env.CASHFREE_APP_ID?.trim()
    && !!process.env.CASHFREE_SECRET_KEY?.trim();
}

export function paymentConfiguration() {
  const { CASHFREE_APP_ID: id, CASHFREE_SECRET_KEY: key } = process.env
  if (!id || !key) throw Error('Missing payment configuration')
  return { id, key, env: cashfreeEnvironment(), production: productionPaymentsAllowed() }
}

export function cashfreeBaseUrl() {
  return process.env.CASHFREE_ENVIRONMENT === 'production'
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg'
}

export async function cashfree(path: string, body?: object) {
  const { id, key } = paymentConfiguration()
  const base = cashfreeBaseUrl()
  const res = await fetch(base + path, {
    method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(9000),
    headers: { 'x-api-version': '2025-01-01', 'x-client-id': id, 'x-client-secret': key, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  })
  if (!res.ok) {
    console.error('[CASHFREE] provider request failed', { status: res.status })
    if (path === '/orders' && body && [400,401,403,422].includes(res.status)) throw new RejectedOrder()
    throw Error('Gateway unavailable')
  }
  return await res.json() as Record<string, any>
}

export async function successfulPayment(id: string, amount: number, currency: string) {
  if (!validOrderId(id)) throw Error('Invalid order')
  const payments = await cashfree('/orders/' + id + '/payments')
  if (!Array.isArray(payments)) throw Error('Unexpected payment response')
  const success = payments.find(p => p.payment_status === 'SUCCESS')
  if (success && !matchesPayment(success, id, amount, currency)) throw Error('Payment mismatch')
  return success as Payment | undefined
}
