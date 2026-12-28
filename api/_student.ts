import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize, serverDb } from './_auth.js'
import { isMissingTableError } from './_emailService.js'
import { defaultStudioSettings } from './_studio.js'

const PUBLIC_MENTOR_COLS = 'id, user_id, slug, name, role, headline, company, intro, photo_url, categories, skills, languages, services, status, verification_state, is_verified'

function safeReviewerDisplayName(fullName: string | null | undefined, email: string | null | undefined): string {
  const clean = (fullName || '').trim()
  if (clean.length >= 2) {
    const parts = clean.split(/\s+/)
    if (parts.length > 1) return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`
    return parts[0]
  }
  if (email && email.includes('@')) {
    return `${email.split('@')[0].slice(0, 1).toUpperCase()}***`
  }
  return 'Helpamart Learner'
}

export async function handlePublicMentorProfileExtras(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60')
  const mentorId = String(req.query.mentorId || '').trim()
  if (!mentorId) return res.status(400).json({ error: 'mentorId is required.' })

  const db = serverDb()
  const mentor = await db
    .from('hm_mentors')
    .select('id, status, verification_state, archived_at')
    .eq('id', mentorId)
    .maybeSingle()

  if (mentor.error || !mentor.data) return res.status(404).json({ error: 'Mentor not found.' })
  if (mentor.data.status !== 'published' || mentor.data.verification_state !== 'approved' || mentor.data.archived_at) {
    return res.status(404).json({ error: 'Mentor profile is not public.' })
  }

  const [settingsRes, reviewsRes] = await Promise.all([
    db.from('hm_mentor_studio_settings').select('*').eq('mentor_id', mentorId).maybeSingle(),
    db
      .from('hm_session_reviews')
      .select('id, reviewer_display_name, rating, feedback, tags, featured, mentor_reply, mentor_replied_at, created_at')
      .eq('mentor_id', mentorId)
      .eq('public_consent', true)
      .eq('hidden_by_mentor', false)
      .order('featured', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(24),
  ])

  const reviews = reviewsRes.data || []
  const ratingCount = reviews.length
  const ratingAverage = ratingCount
    ? Number((reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / ratingCount).toFixed(2))
    : null

  return res.status(200).json({
    settings: settingsRes.data || defaultStudioSettings(mentorId),
    reviews,
    ratingAverage,
    ratingCount,
  })
}

export async function handleStudentWorkspace(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method === 'GET' && String(req.query.publicReviews || '') === '1') {
    return handlePublicMentorProfileExtras(req, res)
  }

  const auth = await authorize(req, res)
  if (!auth) return
  const db = serverDb()

  if (req.method === 'GET') {
    const [savedRes, goalsRes, prefsRes, reviewsRes] = await Promise.all([
      db.from('hm_saved_mentors').select('mentor_id, created_at').eq('student_id', auth.user.id).order('created_at', { ascending: false }),
      db.from('hm_student_goals').select('*').eq('user_id', auth.user.id).order('created_at', { ascending: false }),
      db.from('hm_user_preferences').select('*').eq('user_id', auth.user.id).maybeSingle(),
      db.from('hm_session_reviews').select('*').eq('student_id', auth.user.id).order('created_at', { ascending: false }),
    ])

    const savedIds = (savedRes.data || []).map(r => r.mentor_id)
    let savedMentors: unknown[] = []
    if (savedIds.length) {
      const mRes = await db
        .from('hm_mentors')
        .select(PUBLIC_MENTOR_COLS)
        .in('id', savedIds)
        .eq('status', 'published')
        .eq('verification_state', 'approved')
        .is('archived_at', null)
      savedMentors = mRes.data || []
    }

    const migrationPending =
      isMissingTableError(savedRes.error) ||
      isMissingTableError(goalsRes.error) ||
      isMissingTableError(prefsRes.error) ||
      isMissingTableError(reviewsRes.error)

    return res.status(200).json({
      migrationPending,
      savedMentorIds: savedIds,
      savedMentors,
      goals: goalsRes.data || [],
      preferences: prefsRes.data || {
        user_id: auth.user.id,
        tour_student_status: 'not_started',
        tour_mentor_status: 'not_started',
        selected_interest_tags: [],
        notification_prefs: { bookingEmails: true, reminderEmails: true, learningUpdates: false },
      },
      myReviews: reviewsRes.data || [],
    })
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' })
  const body = (req.body || {}) as Record<string, unknown>
  const action = String(body.action || '')

  if (action === 'toggle_save_mentor') {
    const mentorId = String(body.mentorId || '').trim()
    if (!mentorId) return res.status(400).json({ error: 'mentorId required.' })
    const mentor = await db
      .from('hm_mentors')
      .select('id, status, verification_state, archived_at')
      .eq('id', mentorId)
      .maybeSingle()
    if (!mentor.data || mentor.data.status !== 'published' || mentor.data.verification_state !== 'approved' || mentor.data.archived_at) {
      return res.status(404).json({ error: 'Only published verified mentors can be saved.' })
    }

    const existing = await db
      .from('hm_saved_mentors')
      .select('id')
      .eq('student_id', auth.user.id)
      .eq('mentor_id', mentorId)
      .maybeSingle()

    if (isMissingTableError(existing.error)) {
      return res.status(503).json({ migrationPending: true, error: 'Saved mentors migration is awaiting approval.' })
    }

    if (existing.data) {
      await db.from('hm_saved_mentors').delete().eq('id', existing.data.id)
      return res.status(200).json({ saved: false, mentorId })
    }
    const ins = await db.from('hm_saved_mentors').insert({ student_id: auth.user.id, mentor_id: mentorId })
    if (ins.error) return res.status(400).json({ error: ins.error.message })
    return res.status(200).json({ saved: true, mentorId })
  }

  if (action === 'save_goal') {
    const title = String(body.title || '').trim().slice(0, 160)
    const categoryHint = String(body.categoryHint || '').trim().slice(0, 80)
    const notes = String(body.notes || '').trim().slice(0, 600)
    const targetDate = typeof body.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.targetDate) ? body.targetDate : null
    if (title.length < 2) return res.status(400).json({ error: 'Goal title must be at least 2 characters.' })
    const ins = await db
      .from('hm_student_goals')
      .insert({
        user_id: auth.user.id,
        title,
        category_hint: categoryHint,
        notes,
        target_date: targetDate,
        status: 'active',
      })
      .select('*')
      .single()
    if (ins.error) {
      if (isMissingTableError(ins.error)) return res.status(503).json({ migrationPending: true, error: 'Goals migration pending.' })
      return res.status(400).json({ error: ins.error.message })
    }
    return res.status(201).json({ goal: ins.data })
  }

  if (action === 'update_goal_status') {
    const goalId = String(body.goalId || '').trim()
    const status = String(body.status || '').trim()
    if (!goalId || !['active', 'paused', 'completed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid goal update.' })
    }
    const upd = await db
      .from('hm_student_goals')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', goalId)
      .eq('user_id', auth.user.id)
      .select('*')
      .single()
    if (upd.error) return res.status(400).json({ error: upd.error.message })
    return res.status(200).json({ goal: upd.data })
  }

  if (action === 'delete_goal') {
    const goalId = String(body.goalId || '').trim()
    if (!goalId) return res.status(400).json({ error: 'goalId required.' })
    await db.from('hm_student_goals').delete().eq('id', goalId).eq('user_id', auth.user.id)
    return res.status(200).json({ ok: true })
  }

  if (action === 'save_preferences') {
    const current = await db.from('hm_user_preferences').select('*').eq('user_id', auth.user.id).maybeSingle()
    if (isMissingTableError(current.error)) {
      return res.status(503).json({ migrationPending: true, error: 'User preferences migration pending.' })
    }
    const existing = current.data || {}
    const payload = {
      user_id: auth.user.id,
      tour_student_status: ['not_started', 'dismissed', 'completed'].includes(String(body.tourStudentStatus || ''))
        ? String(body.tourStudentStatus)
        : existing.tour_student_status || 'not_started',
      tour_mentor_status: ['not_started', 'dismissed', 'completed'].includes(String(body.tourMentorStatus || ''))
        ? String(body.tourMentorStatus)
        : existing.tour_mentor_status || 'not_started',
      selected_interest_tags: Array.isArray(body.selectedInterestTags)
        ? body.selectedInterestTags.map(x => String(x).trim().slice(0, 64)).filter(Boolean).slice(0, 8)
        : existing.selected_interest_tags || [],
      notification_prefs: body.notificationPrefs && typeof body.notificationPrefs === 'object'
        ? body.notificationPrefs
        : existing.notification_prefs || { bookingEmails: true, reminderEmails: true, learningUpdates: false },
      updated_at: new Date().toISOString(),
    }
    const up = await db.from('hm_user_preferences').upsert(payload, { onConflict: 'user_id' }).select('*').single()
    if (up.error) return res.status(400).json({ error: up.error.message })
    return res.status(200).json({ preferences: up.data })
  }

  if (action === 'submit_review') {
    const bookingId = String(body.bookingId || '').trim()
    const rating = Math.round(Number(body.rating || 0))
    const feedback = String(body.feedback || '').trim().slice(0, 1200)
    const tags = Array.isArray(body.tags)
      ? body.tags.map(x => String(x).trim().slice(0, 40)).filter(Boolean).slice(0, 5)
      : []
    const publicConsent = body.publicConsent !== false

    if (!bookingId) return res.status(400).json({ error: 'bookingId required.' })
    if (rating < 1 || rating > 5) return res.status(400).json({ error: 'Please select a rating between 1 and 5.' })
    if (feedback.length < 8) return res.status(400).json({ error: 'Please share at least 8 characters of feedback.' })

    const booking = await db
      .from('hm_bookings')
      .select('id, mentor_id, mentee_id, status, end_at')
      .eq('id', bookingId)
      .maybeSingle()

    if (!booking.data || booking.data.mentee_id !== auth.user.id) {
      return res.status(403).json({ error: 'Only the attending learner can review this booking.' })
    }
    const sessionCompleted =
      booking.data.status === 'completed' ||
      (booking.data.status === 'confirmed' && Date.parse(booking.data.end_at) <= Date.now())
    if (!sessionCompleted) {
      return res.status(400).json({ error: 'You can leave a verified review once the session has finished.' })
    }

    const prof = await db.from('hm_profiles').select('full_name, email').eq('id', auth.user.id).maybeSingle()
    const displayName = safeReviewerDisplayName(prof.data?.full_name, prof.data?.email || auth.user.email)

    const saved = await db
      .from('hm_session_reviews')
      .upsert(
        {
          booking_id: bookingId,
          mentor_id: booking.data.mentor_id,
          student_id: auth.user.id,
          reviewer_display_name: displayName,
          rating,
          feedback,
          tags,
          public_consent: publicConsent,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'booking_id' },
      )
      .select('*')
      .single()

    if (saved.error) {
      if (isMissingTableError(saved.error)) {
        return res.status(503).json({ migrationPending: true, error: 'Verified reviews await database migration.' })
      }
      return res.status(400).json({ error: saved.error.message })
    }

    return res.status(200).json({ review: saved.data })
  }

  return res.status(400).json({ error: 'Unknown student workspace action.' })
}
