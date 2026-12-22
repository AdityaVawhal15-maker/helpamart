import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

export const cookieName = '__Host-meet'
export const cookieFlags = '; Path=/; HttpOnly; Secure; SameSite=Lax'

function signature(data: string, secret: string) {
  return createHmac('sha256', secret).update('meet-connect:' + data).digest('base64url')
}

export function issueState(secret: string, now = Date.now()) {
  const cookie = randomBytes(32).toString('base64url')
  const nonce = randomBytes(24).toString('base64url')
  const data = now + '.' + nonce
  return { cookie, state: data + '.' + signature(data + '.' + cookie, secret) }
}

export function validState(state: unknown, cookie?: string, secret?: string, now = Date.now()) {
  if (!secret || !cookie || typeof state !== 'string' || !/^\d{13}\.[\w-]{32}\.[\w-]{43}$/.test(state)) return false
  const [issued, nonce, sig] = state.split('.')
  const age = now - Number(issued)
  const expected = signature(issued + '.' + nonce + '.' + cookie, secret)
  return age >= 0 && age < 600_000 && timingSafeEqual(Buffer.from(expected), Buffer.from(sig))
}
