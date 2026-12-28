import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize, serverDb } from './_auth.js'
import { isMissingTableError } from './_emailService.js'

const VALID_THEMES = new Set(['porcelain', 'ocean', 'midnight', 'lavender', 'terracotta', 'cobalt'])
const VALID_COVERS = new Set(['none', 'editorial-wave', 'warm-mesh', 'architectural-grid', 'sage-horizon', 'indigo-arc'])
const DEFAULT_ORDER = ['services', 'about', 'expertise', 'projects', 'certifications', 'achievements', 'testimonials', 'faqs', 'expectations']

export function defaultStudioSettings(mentorId = '') {
  return {
    mentor_id: mentorId,
    theme_id: 'porcelain',
    cover_style: 'editorial-wave',
    section_order: DEFAULT_ORDER,
    hidden_sections: [] as string[],
    featured_service_id: null as string | null,
    projects: [] as Array<{ id: string; title: string; summary: string; year?: string; link?: string }>,
    certifications: [] as Array<{ id: string; title: string; issuer: string; year?: string }>,
    publications: [] as Array<{ id: string; title: string; venue: string; year?: string; link?: string }>,
    speaking_topics: [] as string[],
    faqs: [] as Array<{ id: string; question: string; answer: string }>,
    expectations: [] as string[],
    preferred_audience: '',
    announcement: { enabled: false, title: '', message: '', ctaLabel: '', ctaUrl: '', startAt: '', endAt: '' },
    notification_prefs: { bookingEmails: true, reminderEmails: true, reviewEmails: true },
  }
}

function safeHttps(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  const v = raw.trim()
  if (!v) return ''
  try {
    const u = new URL(v)
    return u.protocol === 'https:' ? u.toString().slice(0, 400) : ''
  } catch {
    return ''
  }
}

function safeCsvCell(value: unknown): string {
  const s = String(value ?? '').replace(/\r?\n/g, ' ')
  const guarded = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return `"${guarded.replaceAll('"', '""')}"`
}

export async function handleMentorStudio(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'private, no-store')
  const auth = await authorize(req, res)
  if (!auth) return

  const db = serverDb()
  const mentorRes = await db
    .from('hm_mentors')
    .select('*')
    .eq('user_id', auth.user.id)
    .is('archived_at', null)
    .maybeSingle()

  if (mentorRes.error) return res.status(500).json({ error: 'Unable to load mentor workspace.' })
  if (!mentorRes.data) return res.status(403).json({ error: 'Mentor profile required for Mentor Studio.' })

  const mentor = mentorRes.data

  if (req.method === 'GET') {
    const [settingsRes, viewsRes, bookingsRes, earningsRes, reviewsRes, exceptionsRes] = await Promise.all([
      db.from('hm_mentor_studio_settings').select('*').eq('mentor_id', mentor.id).maybeSingle(),
      db
        .from('hm_profile_views')
        .select('viewed_at')
        .eq('mentor_id', mentor.id)
        .gte('viewed_at', new Date(Date.now() - 30 * 86400_000).toISOString())
        .order('viewed_at', { ascending: false })
        .limit(500),
      db
        .from('hm_bookings')
        .select('id, mentee_id, service_id, service_title, start_at, end_at, status, payment_status, price_cents, mentor_share_cents, platform_share_cents, commission_rate_bps, meet_link, notes, session_language, created_at, completed_at')
        .eq('mentor_id', mentor.id)
        .order('start_at', { ascending: false })
        .limit(200),
      db
        .from('hm_mentor_earnings')
        .select('id, booking_id, gross_cents, commission_cents, gateway_fee_cents, tax_cents, payable_cents, currency, status, created_at, updated_at')
        .eq('mentor_id', mentor.id)
        .order('created_at', { ascending: false })
        .limit(200),
      db
        .from('hm_session_reviews')
        .select('id, booking_id, reviewer_display_name, rating, feedback, tags, public_consent, featured, hidden_by_mentor, mentor_reply, mentor_replied_at, created_at')
        .eq('mentor_id', mentor.id)
        .order('created_at', { ascending: false })
        .limit(100),
      db.from('hm_exceptions').select('id, starts_at, ends_at').eq('mentor_id', mentor.id).order('starts_at', { ascending: true }),
    ])

    const settingsPending = isMissingTableError(settingsRes.error)
    const reviewsPending = isMissingTableError(reviewsRes.error)
    const settings = settingsRes.data || defaultStudioSettings(mentor.id)

    const bookings = bookingsRes.data || []
    const views = viewsRes.data || []
    const earnings = earningsRes.data || []
    const reviews = reviewsRes.data || []

    // Privacy-first analytics aggregates
    const dailyMap = new Map<string, number>()
    for (let i = 13; i >= 0; i--) {
      const day = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10)
      dailyMap.set(day, 0)
    }
    for (const v of views) {
      const day = String(v.viewed_at || '').slice(0, 10)
      if (dailyMap.has(day)) dailyMap.set(day, (dailyMap.get(day) || 0) + 1)
    }

    const learnerSessionCounts = new Map<string, number>()
    const servicePopularity = new Map<string, { title: string; count: number }>()
    let completedCount = 0
    let upcomingCount = 0
    let cancelledCount = 0
    const nowMs = Date.now()
    for (const b of bookings) {
      if (b.status === 'completed') completedCount++
      if (b.status === 'confirmed' && Date.parse(b.end_at) > nowMs) upcomingCount++
      if (b.status === 'cancelled') cancelledCount++
      if (['confirmed', 'completed'].includes(b.status) && b.mentee_id) {
        learnerSessionCounts.set(b.mentee_id, (learnerSessionCounts.get(b.mentee_id) || 0) + 1)
      }
      if (['confirmed', 'completed'].includes(b.status) && b.service_title) {
        const key = b.service_id || b.service_title
        const cur = servicePopularity.get(key) || { title: b.service_title, count: 0 }
        cur.count++
        servicePopularity.set(key, cur)
      }
    }

    const repeatLearners = [...learnerSessionCounts.values()].filter(n => n >= 2).length
    const confirmedBookings = completedCount + upcomingCount

    const grossCents = earnings.reduce((s, e) => s + Number(e.gross_cents || 0), 0)
    const payableCents = earnings.filter(e => e.status === 'payable').reduce((s, e) => s + Number(e.payable_cents || 0), 0)
    const paidCents = earnings.filter(e => e.status === 'paid').reduce((s, e) => s + Number(e.payable_cents || 0), 0)
    const pendingCents = earnings.filter(e => e.status === 'pending').reduce((s, e) => s + Number(e.payable_cents || 0), 0)
    const commissionCents = earnings.reduce((s, e) => s + Number(e.commission_cents || 0), 0)

    if (String(req.query.format || '') === 'csv' && String(req.query.export || '') === 'earnings') {
      const header = ['Date', 'Status', 'Gross (INR)', 'Helpamart Share (INR)', 'Gateway Fee (INR)', 'Net Payable (INR)'].join(',')
      const rows = earnings.map(e =>
        [
          safeCsvCell(String(e.created_at || '').slice(0, 10)),
          safeCsvCell(e.status),
          safeCsvCell((Number(e.gross_cents || 0) / 100).toFixed(2)),
          safeCsvCell((Number(e.commission_cents || 0) / 100).toFixed(2)),
          safeCsvCell((Number(e.gateway_fee_cents || 0) / 100).toFixed(2)),
          safeCsvCell((Number(e.payable_cents || 0) / 100).toFixed(2)),
        ].join(','),
      )
      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader('Content-Disposition', 'attachment; filename="helpamart-mentor-earnings.csv"')
      return res.status(200).send([header, ...rows].join('\n'))
    }

    return res.status(200).json({
      migrationPending: settingsPending || reviewsPending,
      settingsPending,
      reviewsPending,
      settings,
      exceptions: exceptionsRes.data || [],
      analytics: {
        viewsTotal: Number(mentor.profile_view_count || views.length || 0),
        views30d: views.length,
        dailyViews: [...dailyMap.entries()].map(([date, count]) => ({ date, count })),
        bookingsTotal: bookings.length,
        confirmedBookings,
        completedCount,
        upcomingCount,
        cancelledCount,
        repeatLearners,
        topServices: [...servicePopularity.values()].sort((a, b) => b.count - a.count).slice(0, 5),
      },
      earningsSummary: {
        grossCents,
        payableCents,
        paidCents,
        pendingCents,
        commissionCents,
      },
      earnings,
      reviews,
    })
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' })
  const body = (req.body || {}) as Record<string, unknown>
  const action = String(body.action || '')

  if (action === 'save_settings') {
    const raw = (body.settings && typeof body.settings === 'object' ? body.settings : {}) as Record<string, unknown>
    const theme_id = VALID_THEMES.has(String(raw.theme_id || '')) ? String(raw.theme_id) : 'porcelain'
    const cover_style = VALID_COVERS.has(String(raw.cover_style || '')) ? String(raw.cover_style) : 'editorial-wave'
    const section_order = Array.isArray(raw.section_order)
      ? raw.section_order.map(s => String(s).trim()).filter(s => DEFAULT_ORDER.includes(s))
      : DEFAULT_ORDER
    const hidden_sections = Array.isArray(raw.hidden_sections)
      ? raw.hidden_sections.map(s => String(s).trim()).filter(s => DEFAULT_ORDER.includes(s))
      : []

    const rawAnn = (raw.announcement && typeof raw.announcement === 'object' ? raw.announcement : {}) as Record<string, unknown>
    const announcement = {
      enabled: Boolean(rawAnn.enabled),
      title: String(rawAnn.title || '').trim().slice(0, 120),
      message: String(rawAnn.message || '').trim().slice(0, 320),
      ctaLabel: String(rawAnn.ctaLabel || '').trim().slice(0, 48),
      ctaUrl: safeHttps(rawAnn.ctaUrl),
      startAt: String(rawAnn.startAt || '').trim().slice(0, 40),
      endAt: String(rawAnn.endAt || '').trim().slice(0, 40),
    }

    const payload = {
      mentor_id: mentor.id,
      theme_id,
      cover_style,
      section_order: section_order.length ? section_order : DEFAULT_ORDER,
      hidden_sections,
      featured_service_id: raw.featured_service_id ? String(raw.featured_service_id).slice(0, 120) : null,
      projects: Array.isArray(raw.projects) ? raw.projects.slice(0, 12) : [],
      certifications: Array.isArray(raw.certifications) ? raw.certifications.slice(0, 15) : [],
      publications: Array.isArray(raw.publications) ? raw.publications.slice(0, 12) : [],
      speaking_topics: Array.isArray(raw.speaking_topics)
        ? raw.speaking_topics.map(x => String(x).trim().slice(0, 120)).filter(Boolean).slice(0, 12)
        : [],
      faqs: Array.isArray(raw.faqs) ? raw.faqs.slice(0, 12) : [],
      expectations: Array.isArray(raw.expectations)
        ? raw.expectations.map(x => String(x).trim().slice(0, 160)).filter(Boolean).slice(0, 8)
        : [],
      preferred_audience: String(raw.preferred_audience || '').trim().slice(0, 400),
      announcement,
      notification_prefs: (raw.notification_prefs && typeof raw.notification_prefs === 'object'
        ? raw.notification_prefs
        : { bookingEmails: true, reminderEmails: true, reviewEmails: true }),
      updated_at: new Date().toISOString(),
    }

    const upserted = await db
      .from('hm_mentor_studio_settings')
      .upsert(payload, { onConflict: 'mentor_id' })
      .select('*')
      .single()

    if (upserted.error) {
      if (isMissingTableError(upserted.error)) {
        return res.status(503).json({
          migrationPending: true,
          settings: payload,
          error: 'Mentor Studio settings table requires the approved database migration.',
        })
      }
      return res.status(400).json({ error: upserted.error.message })
    }
    return res.status(200).json({ settings: upserted.data })
  }

  if (action === 'moderate_review') {
    const reviewId = String(body.reviewId || '').trim()
    if (!reviewId) return res.status(400).json({ error: 'Review id required.' })
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (typeof body.featured === 'boolean') patch.featured = body.featured
    if (typeof body.hiddenByMentor === 'boolean') patch.hidden_by_mentor = body.hiddenByMentor
    if (typeof body.mentorReply === 'string') {
      const cleanReply = body.mentorReply.trim().slice(0, 600)
      patch.mentor_reply = cleanReply || null
      patch.mentor_replied_at = cleanReply ? new Date().toISOString() : null
    }
    const upd = await db
      .from('hm_session_reviews')
      .update(patch)
      .eq('id', reviewId)
      .eq('mentor_id', mentor.id)
      .select('id, booking_id, reviewer_display_name, rating, feedback, tags, public_consent, featured, hidden_by_mentor, mentor_reply, mentor_replied_at, created_at')
      .single()
    if (upd.error) {
      if (isMissingTableError(upd.error)) {
        return res.status(503).json({ error: 'Verified reviews await database migration.' })
      }
      return res.status(400).json({ error: upd.error.message })
    }
    return res.status(200).json({ review: upd.data })
  }

  return res.status(400).json({ error: 'Unknown Mentor Studio action.' })
}
