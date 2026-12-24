/**
 * Deterministic INR mentorship pricing & 70% mentor / 30% Helpamart revenue sharing.
 * All monetary calculations use integer minor units (paise) — zero floating-point drift.
 */

export const MENTOR_SHARE_BPS = 7000 // 70.00%
export const PLATFORM_SHARE_BPS = 3000 // 30.00%
export const DEFAULT_MIN_PRICE_CENTS = 4900 // ₹49
export const DEFAULT_MAX_PRICE_CENTS = 5000000 // ₹50,000
export const QUICK_PRICE_SUGGESTIONS_INR = [99, 199, 299, 499, 999] as const
export const SUPPORTED_DURATIONS_MINUTES = [30, 45, 60, 90] as const

export const REVENUE_AGREEMENT_VERSION = '2026-12-v1'
export const REVENUE_POLICY_VERSION = '2026-12-v1'
export const REVENUE_AGREEMENT_TEXT =
  'I understand and agree that 70% of the applicable mentorship session revenue is allocated to me and 30% to Helpamart as a platform commission, subject to the applicable payment, cancellation, refund, tax and payout terms.'

export interface RevenueSplit {
  priceCents: number
  currency: 'INR'
  mentorShareCents: number
  platformShareCents: number
  mentorShareBps: number
  platformShareBps: number
  pricingVersion: string
}

/**
 * Deterministic half-up integer split guaranteeing:
 * mentorShareCents + platformShareCents === priceCents
 */
export function calculateRevenueSplit(
  priceCents: number,
  mentorShareBps = MENTOR_SHARE_BPS,
): RevenueSplit {
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0) {
    throw new Error('Session price must be a positive integer in paise.')
  }
  if (!Number.isSafeInteger(mentorShareBps) || mentorShareBps < 0 || mentorShareBps > 10000) {
    throw new Error('Invalid commission share basis points.')
  }
  const mentorShareCents = Math.floor((priceCents * mentorShareBps + 5000) / 10000)
  const platformShareCents = priceCents - mentorShareCents
  return {
    priceCents,
    currency: 'INR',
    mentorShareCents,
    platformShareCents,
    mentorShareBps,
    platformShareBps: 10000 - mentorShareBps,
    pricingVersion: REVENUE_AGREEMENT_VERSION,
  }
}

export function validateSessionPriceCents(
  priceCents: number,
  minCents = DEFAULT_MIN_PRICE_CENTS,
  maxCents = DEFAULT_MAX_PRICE_CENTS,
): { ok: true; value: number } | { ok: false; error: string } {
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0) {
    return { ok: false, error: 'Session price must be greater than ₹0.' }
  }
  if (priceCents < minCents) {
    return { ok: false, error: `Minimum session price is ${formatInr(minCents)}.` }
  }
  if (priceCents > maxCents) {
    return { ok: false, error: `Maximum session price is ${formatInr(maxCents)}.` }
  }
  return { ok: true, value: priceCents }
}

export function formatInr(paise: number, options?: { showZeroDecimals?: boolean }): string {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0
  const hasDecimals = safe % 100 !== 0 || Boolean(options?.showZeroDecimals)
  const rupees = safe / 100
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(rupees)}`
}

export function buildPricingSnapshot(priceCents: number, durationMinutes: number) {
  const split = calculateRevenueSplit(priceCents)
  return {
    servicePriceCents: split.priceCents,
    currency: split.currency,
    mentorShareCents: split.mentorShareCents,
    platformShareCents: split.platformShareCents,
    commissionRateBps: split.platformShareBps,
    durationMinutes,
    pricingVersion: split.pricingVersion,
  }
}
