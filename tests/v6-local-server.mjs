// Comprehensive local interactive test server for Helpamart Mentor Studio v6 (zero external calls, real auth & API mocks)
import { createServer } from 'vite'
import { availableSlots } from '../src/lib/slots.ts'

const port = Number(process.env.V6_PORT || 5198)
const base = `http://127.0.0.1:${port}`
process.env.VITE_SUPABASE_URL = base
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'local-fixture'

const MENTOR_USER_ID = '00000000-0000-4000-8000-000000000101'
const STUDENT_USER_ID = '00000000-0000-4000-8000-000000000102'
const APPLICANT_USER_ID = '00000000-0000-4000-8000-000000000103'
const APPROVED_MENTOR_ID = '11111111-1111-4111-8111-111111111101'

let currentPersona = 'student_new' // visitor | student_new | student_returning | applicant | mentor_approved | admin

function activeUser() {
  if (currentPersona === 'visitor') return null
  if (currentPersona === 'mentor_approved') {
    return {
      id: MENTOR_USER_ID,
      email: 'meera.mentor@example.invalid',
      app_metadata: {},
      user_metadata: { name: 'Meera Krishnan', full_name: 'Meera Krishnan' },
      role: 'authenticated',
      aud: 'authenticated',
    }
  }
  if (currentPersona === 'applicant') {
    return {
      id: APPLICANT_USER_ID,
      email: 'rohan.applicant@example.invalid',
      app_metadata: {},
      user_metadata: { name: 'Rohan Deshmukh', full_name: 'Rohan Deshmukh' },
      role: 'authenticated',
      aud: 'authenticated',
    }
  }
  if (currentPersona === 'admin') {
    return {
      id: '00000000-0000-4000-8000-000000000999',
      email: 'admin@example.invalid',
      app_metadata: { role: 'admin' },
      user_metadata: { name: 'Helpamart Owner', full_name: 'Helpamart Owner' },
      role: 'authenticated',
      aud: 'authenticated',
    }
  }
  return {
    id: STUDENT_USER_ID,
    email: 'aarav.student@example.invalid',
    app_metadata: {},
    user_metadata: { name: 'Aarav Sharma', full_name: 'Aarav Sharma' },
    role: 'authenticated',
    aud: 'authenticated',
  }
}

const availability = [1, 2, 3, 4, 5, 6].map(weekday => ({
  weekday,
  enabled: true,
  startTime: '18:00',
  endTime: '21:00',
}))

let applicantDraft = null
let studioSettings = {
  mentor_id: APPROVED_MENTOR_ID,
  theme_id: 'ocean',
  cover_style: 'editorial-wave',
  section_order: ['services', 'about', 'expertise', 'projects', 'certifications', 'achievements', 'testimonials', 'faqs', 'expectations'],
  hidden_sections: [],
  featured_service_id: 'svc-1',
  projects: [
    { id: 'proj-1', title: 'Design Systems Field Guide', summary: 'Component architecture playbook used across 14 product teams.' },
  ],
  certifications: [
    { id: 'cert-1', title: 'M.Des Interaction Design', issuer: 'IDC School of Design', year: '2019' },
  ],
  publications: [],
  speaking_topics: ['Portfolio Storytelling', 'Design Systems'],
  faqs: [
    { id: 'faq-1', question: 'Should I bring an unfinished portfolio?', answer: 'Yes — early case study outlines are easiest to sharpen together before visual polish.' },
  ],
  expectations: ['Candid, actionable case study critique', 'Concrete next-step checklist within 48 hours'],
  preferred_audience: 'Final-year design students and early career UI/UX designers',
  announcement: {
    enabled: true,
    title: 'August Portfolio Critique Slots Open',
    message: 'Bring 1–2 case studies for live structure and storytelling feedback.',
    ctaLabel: 'Prep checklist',
    ctaUrl: 'https://helpamart.com/how-it-works',
  },
  notification_prefs: { bookingEmails: true, reminderEmails: true, reviewEmails: true },
}

const approvedMentorRow = {
  id: APPROVED_MENTOR_ID,
  user_id: MENTOR_USER_ID,
  slug: 'meera-krishnan-studio',
  name: 'Meera Krishnan',
  role: 'Principal Product Designer',
  headline: 'Design Systems & Portfolio Mentorship',
  company: 'Studio Kalpana',
  location: 'Bengaluru',
  intro: 'Helping students and early career designers build honest, crisp case studies and land thoughtful product roles.',
  about: 'Over 9 years designing consumer and SaaS tools, I enjoy helping learners move from polished Dribbble frames to problem-first product thinking.',
  photo_url: null,
  categories: ['Design', 'Career guidance'],
  skills: ['Product Design', 'Case Studies', 'Design Systems', 'UX Critique'],
  languages: ['English', 'Hindi'],
  language_details: [
    { language: 'English', proficiency: 'Fluent', teachingReady: true },
    { language: 'Hindi', proficiency: 'Fluent', teachingReady: true },
  ],
  education: ['M.Des, IIT Bombay'],
  companies: ['Studio Kalpana'],
  achievements: ['Mentored 80+ early-career designers into product teams'],
  years_experience: 9,
  services: [
    {
      id: 'svc-1',
      title: 'Portfolio Case Study Critique',
      description: 'Walk through 1–2 projects live and sharpen hierarchy, rationale, and storytelling.',
      durationMinutes: 30,
      priceCents: 29900,
      currency: 'INR',
      format: 'video',
      active: true,
    },
    {
      id: 'svc-2',
      title: 'Mock Product Design Interview',
      description: 'Practice app critique or portfolio defense with honest rubric scoring.',
      durationMinutes: 45,
      priceCents: 49900,
      currency: 'INR',
      format: 'video',
      active: true,
    },
  ],
  availability,
  timezone: 'Asia/Kolkata',
  min_notice_hours: 12,
  advance_days: 21,
  buffer_minutes: 15,
  max_bookings_per_day: 4,
  status: 'published',
  verification_state: 'approved',
  is_verified: true,
  price_min_cents: 29900,
  profile_view_count: 142,
  published_at: new Date(Date.now() - 10 * 86400_000).toISOString(),
  updated_at: new Date().toISOString(),
}

let savedMentorIds = [APPROVED_MENTOR_ID]
let studentGoals = [
  { id: 'goal-1', title: 'Sharpen product portfolio for summer internships', category_hint: 'Design', notes: 'Focus on onboarding case study', target_date: '2027-02-15', status: 'active', created_at: new Date().toISOString() },
]
let reviews = [
  {
    id: 'rev-1',
    booking_id: 'bk-completed-1',
    mentor_id: APPROVED_MENTOR_ID,
    student_id: STUDENT_USER_ID,
    reviewer_display_name: 'Aarav S.',
    rating: 5,
    feedback: 'Meera helped me restructure my messy case study into a clear problem-solution story in under 30 minutes.',
    tags: ['Clear feedback', 'Actionable'],
    public_consent: true,
    featured: true,
    hidden_by_mentor: false,
    mentor_reply: 'Glad that structure helped, Aarav — excited to see the updated draft!',
    mentor_replied_at: new Date().toISOString(),
    created_at: new Date(Date.now() - 2 * 86400_000).toISOString(),
  },
]

const upcomingBooking = {
  id: 'bk-upcoming-1',
  mentor_id: APPROVED_MENTOR_ID,
  mentee_id: STUDENT_USER_ID,
  mentee_name: 'Aarav Sharma',
  mentee: { full_name: 'Aarav Sharma' },
  mentor_name: 'Meera Krishnan',
  service_id: 'svc-1',
  service_title: 'Portfolio Case Study Critique',
  start_at: new Date(Date.now() + 26 * 3600_000).toISOString(),
  end_at: new Date(Date.now() + 26.5 * 3600_000).toISOString(),
  timezone: 'Asia/Kolkata',
  status: 'confirmed',
  payment_status: 'completed',
  price_cents: 29900,
  meet_link: 'https://meet.google.com/abc-defg-hij',
  notes: 'Reviewing my mobile banking redesign before placement interviews.',
  session_language: 'English',
  created_at: new Date(Date.now() - 86400_000).toISOString(),
  mentor: { name: 'Meera Krishnan', role: 'Principal Product Designer', slug: 'meera-krishnan-studio' },
}

const completedBooking = {
  id: 'bk-completed-1',
  mentor_id: APPROVED_MENTOR_ID,
  mentee_id: STUDENT_USER_ID,
  mentee_name: 'Aarav Sharma',
  mentee: { full_name: 'Aarav Sharma' },
  mentor_name: 'Meera Krishnan',
  service_id: 'svc-1',
  service_title: 'Portfolio Case Study Critique',
  start_at: new Date(Date.now() - 72 * 3600_000).toISOString(),
  end_at: new Date(Date.now() - 71.5 * 3600_000).toISOString(),
  timezone: 'Asia/Kolkata',
  status: 'completed',
  payment_status: 'completed',
  price_cents: 29900,
  meet_link: 'https://meet.google.com/abc-defg-hij',
  notes: 'First session walkthrough.',
  session_language: 'English',
  created_at: new Date(Date.now() - 96 * 3600_000).toISOString(),
  mentor: { name: 'Meera Krishnan', role: 'Principal Product Designer', slug: 'meera-krishnan-studio' },
}

const earningsRows = [
  {
    id: 'earn-1',
    booking_id: 'bk-completed-1',
    gross_cents: 29900,
    commission_cents: 8970,
    gateway_fee_cents: 0,
    tax_cents: 0,
    payable_cents: 20930,
    currency: 'INR',
    status: 'payable',
    created_at: completedBooking.created_at,
  },
]

const dailyViews = Array.from({ length: 14 }, (_, i) => ({
  date: new Date(Date.now() - (13 - i) * 86400_000).toISOString().slice(0, 10),
  count: [4, 7, 5, 11, 9, 14, 18, 12, 8, 16, 15, 22, 19, 25][i],
}))

const inviteStore = {
  id: 'inv-demo-1',
  recipientName: 'Dr. Kavita Iyer',
  maskedEmail: 'k***@example.invalid',
  status: 'pending',
  expiresAt: new Date(Date.now() + 14 * 86400_000).toISOString(),
  signedIn: true,
  emailMatched: true,
  preparedDraft: {
    name: 'Dr. Kavita Iyer',
    role: 'Research Mentor & Admissions Advisor',
    intro: 'Guiding fellowships, SOP writing, and Masters admissions cleanly without hype.',
    categories: ['Education', 'Career guidance'],
    languages: ['English', 'Hindi'],
    service: {
      title: 'SOP & Research Roadmap Review',
      durationMinutes: 30,
      priceCents: 29900,
    },
  },
}

const server = await createServer({
  server: { host: '127.0.0.1', port, strictPort: true },
  plugins: [
    {
      name: 'v6-local-qa-fixture',
      configureServer(srv) {
        srv.middlewares.use(async (req, res, next) => {
          const parsed = new URL(req.url || '/', base)
          const { pathname, searchParams } = parsed

          if (pathname === '/__set_persona') {
            currentPersona = searchParams.get('p') || 'visitor'
            if (searchParams.get('resetDraft') === '1') applicantDraft = null
            res.setHeader('Content-Type', 'application/json')
            return res.end(JSON.stringify({ ok: true, persona: currentPersona }))
          }

          if (!/^\/(api|rest|auth|storage)\//.test(pathname)) return next()

          res.setHeader('Content-Type', 'application/json')
          const send = (data, status = 200) => {
            res.statusCode = status
            res.end(JSON.stringify(data))
          }
          let raw = ''
          for await (const c of req) raw += c
          const body = raw ? JSON.parse(raw) : {}
          const one = req.headers.accept?.includes('vnd.pgrst.object')
          const rowOut = data => send(one ? data : data ? [data] : [])

          const u = activeUser()

          if (pathname === '/auth/v1/otp') return send({})
          if (pathname === '/auth/v1/verify') {
            return u
              ? send({
                  user: u,
                  token_type: 'bearer',
                  expires_in: 3600,
                  access_token: 'local-fixture',
                  refresh_token: 'local-fixture',
                })
              : send({ error: 'No persona user' }, 401)
          }
          if (pathname === '/auth/v1/user') return u ? send(u) : send({ error: 'Unauthorized' }, 401)
          if (pathname === '/auth/v1/token') {
            return u ? send({ user: u, access_token: 'local-v6-token', refresh_token: 'local-v6-refresh', token_type: 'bearer', expires_in: 3600 }) : send({}, 401)
          }

          if (pathname === '/rest/v1/rpc/my_helpamart_profile') {
            return rowOut(u ? { id: u.id, email: u.email, full_name: u.user_metadata.full_name, ui_language: 'en' } : null)
          }

          if (pathname === '/rest/v1/hm_profiles') {
            return rowOut(u ? { id: u.id, email: u.email, full_name: u.user_metadata.full_name } : null)
          }

          if (pathname === '/rest/v1/hm_mentors') {
            if (req.method === 'GET') {
              const userFilter = searchParams.get('user_id')
              const slugFilter = searchParams.get('slug')
              if (userFilter) {
                if (currentPersona === 'mentor_approved') return rowOut(approvedMentorRow)
                if (currentPersona === 'applicant') return rowOut(applicantDraft)
                return one ? send(null, 406) : send([])
              }
              if (slugFilter) return rowOut(approvedMentorRow)
              return send([approvedMentorRow])
            }
            if (req.method === 'POST' || req.method === 'PATCH') {
              applicantDraft = {
                id: 'draft-mentor-1',
                user_id: u?.id || APPLICANT_USER_ID,
                slug: 'rohan-deshmukh-draft',
                status: 'draft',
                ...applicantDraft,
                ...body,
                verification_state: body.review_requested_at ? 'submitted' : 'draft',
                updated_at: new Date().toISOString(),
              }
              return rowOut(applicantDraft)
            }
          }

          if (pathname === '/rest/v1/hm_mentor_services') {
            return send(
              approvedMentorRow.services.map(s => ({
                id: s.id,
                mentor_id: APPROVED_MENTOR_ID,
                title: s.title,
                description: s.description,
                duration_minutes: s.durationMinutes,
                price_cents: s.priceCents,
                currency: 'INR',
                active: true,
              })),
            )
          }

          if (pathname === '/rest/v1/hm_bookings') {
            if (currentPersona === 'mentor_approved') return send([upcomingBooking, completedBooking])
            if (currentPersona === 'student_returning') return send([upcomingBooking, completedBooking])
            return send([])
          }

          if (pathname === '/rest/v1/hm_notifications') return send([])
          if (pathname === '/rest/v1/hm_exceptions') return send([])
          if (pathname === '/rest/v1/hm_profile_views') return send([])
          if (pathname === '/rest/v1/hm_mentor_earnings') return send(earningsRows)

          if (pathname === '/api/assisted-onboarding') {
            return send({ id: 'ast-1', referenceId: 'HM-AST-DEMO0001', message: 'Your assisted setup request has been saved.' }, 201)
          }

          if (pathname === '/api/mentor-invites') {
            if (req.method === 'GET') return send(inviteStore)
            return send({ ok: true, status: 'submitted' })
          }

          if (pathname === '/api/mentor-studio') {
            if (req.method === 'GET') {
              return send({
                migrationPending: false,
                settings: studioSettings,
                exceptions: [],
                analytics: {
                  viewsTotal: 142,
                  views30d: 142,
                  dailyViews,
                  bookingsTotal: 2,
                  confirmedBookings: 2,
                  completedCount: 1,
                  upcomingCount: 1,
                  cancelledCount: 0,
                  repeatLearners: 1,
                  topServices: [{ title: 'Portfolio Case Study Critique', count: 2 }],
                },
                earningsSummary: { grossCents: 29900, payableCents: 20930, paidCents: 0, pendingCents: 0, commissionCents: 8970 },
                earnings: earningsRows,
                reviews,
              })
            }
            if (body.action === 'save_settings') {
              studioSettings = { ...studioSettings, ...body.settings }
              return send({ settings: studioSettings })
            }
            if (body.action === 'moderate_review') {
              reviews = reviews.map(r => (r.id === body.reviewId ? { ...r, ...body } : r))
              return send({ review: reviews[0] })
            }
          }

          if (pathname === '/api/student-workspace') {
            if (req.method === 'GET' && searchParams.get('publicReviews') === '1') {
              return send({ settings: studioSettings, reviews, ratingAverage: 5, ratingCount: reviews.length })
            }
            if (req.method === 'GET') {
              const saved = currentPersona === 'student_new' ? [] : savedMentorIds
              const goals = currentPersona === 'student_new' ? [] : studentGoals
              return send({
                migrationPending: false,
                savedMentorIds: saved,
                savedMentors: saved.length ? [approvedMentorRow] : [],
                goals,
                preferences: {
                  tour_student_status: 'not_started',
                  tour_mentor_status: 'not_started',
                  selected_interest_tags: [],
                  notification_prefs: { bookingEmails: true, reminderEmails: true, learningUpdates: false },
                },
                myReviews: currentPersona === 'student_new' ? [] : reviews,
              })
            }
            if (body.action === 'toggle_save_mentor') {
              const exists = savedMentorIds.includes(body.mentorId)
              savedMentorIds = exists ? savedMentorIds.filter(x => x !== body.mentorId) : [...savedMentorIds, body.mentorId]
              return send({ saved: !exists, mentorId: body.mentorId })
            }
            if (body.action === 'save_goal') {
              const g = {
                id: 'goal-' + crypto.randomUUID().slice(0, 6),
                title: body.title,
                category_hint: body.categoryHint || '',
                notes: body.notes || '',
                target_date: body.targetDate || null,
                status: 'active',
                created_at: new Date().toISOString(),
              }
              studentGoals = [g, ...studentGoals]
              return send({ goal: g }, 201)
            }
            if (body.action === 'update_goal_status') {
              studentGoals = studentGoals.map(g => (g.id === body.goalId ? { ...g, status: body.status } : g))
              return send({ goal: studentGoals.find(g => g.id === body.goalId) })
            }
            if (body.action === 'delete_goal') {
              studentGoals = studentGoals.filter(g => g.id !== body.goalId)
              return send({ ok: true })
            }
            if (body.action === 'save_preferences') return send({ preferences: body })
            if (body.action === 'submit_review') {
              const r = { ...reviews[0], ...body, id: 'rev-' + crypto.randomUUID().slice(0, 6) }
              reviews = [r, ...reviews.filter(x => x.booking_id !== body.bookingId)]
              return send({ review: r })
            }
          }

          if (pathname === '/api/book' && req.method === 'GET') {
            return send({
              slots: availableSlots(
                { timezone: 'Asia/Kolkata', availability, minNoticeHours: 0, advanceDays: 14, bufferMinutes: 15, maxBookingsPerDay: 4 },
                30,
              ),
            })
          }

          return send({})
        })
      },
    },
  ],
})

await server.listen()
console.log(`V6_QA_SERVER_READY ${base}`)
