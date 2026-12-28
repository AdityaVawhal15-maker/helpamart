import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUpRight, Calendar, Handshake, IndianRupee, Palette, Sparkles } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { BecomeMentorHero } from '@/components/mentor/BecomeMentorHero'
import { HowYouCanHelpShowcase } from '@/components/mentor/HowYouCanHelpShowcase'
import { ExpressOnboardingWizard } from '@/components/mentor/ExpressOnboardingWizard'
import { AssistedOnboardingModal } from '@/components/mentor/AssistedOnboardingModal'
import { InviteClaimView } from '@/components/mentor/InviteClaimView'
import type { ShowcaseServiceType } from '@/data/mentorStudioPresets'
import { StudioAvatar } from '@/components/studio/StudioAvatar'

export function formatPrice(priceCents: number, currency: string = 'INR') {
  const rupees = Math.round(priceCents / 100)
  return currency === 'INR' ? `₹${rupees.toLocaleString('en-IN')}` : `${currency} ${rupees}`
}

interface RealApprovedMentor {
  id: string
  slug: string
  name: string
  role: string
  intro: string
  photo_url: string | null
  categories: string[]
  price_min_cents: number | null
}

const VERIFIED_FAQS = [
  {
    q: 'How long does it take to set up a mentor profile?',
    a: 'Most mentors finish Express Onboarding in 60–120 seconds across four focused steps: identity, guidance topics, starter session & hours, and review. You can expand your profile anytime in Mentor Studio.',
  },
  {
    q: 'How does the 70/30 revenue share work?',
    a: 'You set your own session prices in INR (minimum ₹49 per session). From every verified completed session, 70% is attributed to you and 30% goes toward platform operations, payments, reminders, and Google Meet hosting.',
  },
  {
    q: 'Do I have to create Google Meet links or send calendar invites manually?',
    a: 'No. When a learner pays and confirms a slot, Helpamart automatically generates the Google Meet room, books the calendar event, and sends 24-hour, 1-hour, and 10-minute reminders.',
  },
  {
    q: 'When does my profile become visible to learners?',
    a: 'Every mentor profile is reviewed by the Helpamart team before going live. Your draft stays private until approved, and public mentor pages never expose your personal email address.',
  },
  {
    q: 'Can someone on the Helpamart team help prepare my profile draft?',
    a: 'Yes. Use "Prefer a little help?" to share your LinkedIn or background. We prepare a private draft and email you an expiring, email-bound review link—nothing publishes until you approve it.',
  },
]

export default function BecomeMentor() {
  const { user, mentor, refresh } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const wizardRef = useRef<HTMLDivElement | null>(null)

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [selectedTemplate, setSelectedTemplate] = useState<ShowcaseServiceType | null>(null)
  const [assistedModalOpen, setAssistedModalOpen] = useState(false)
  const [calcRupees, setCalcRupees] = useState(299)
  const [showcaseTheme, setShowcaseTheme] = useState<'porcelain' | 'ocean' | 'midnight'>('porcelain')

  const [approvedMentors, setApprovedMentors] = useState<RealApprovedMentor[]>([])
  const [activeMentorIdx, setActiveMentorIdx] = useState(0)

  const inviteToken = new URLSearchParams(location.search).get('invite') || ''

  useEffect(() => {
    let active = true
    supabase
      .from('hm_mentors')
      .select('id, slug, name, role, intro, photo_url, categories, price_min_cents')
      .eq('status', 'published')
      .eq('verification_state', 'approved')
      .is('archived_at', null)
      .order('published_at', { ascending: false })
      .limit(5)
      .then(({ data }) => {
        if (active && Array.isArray(data) && data.length) {
          setApprovedMentors(data as RealApprovedMentor[])
        }
      })
    return () => {
      active = false
    }
  }, [])

  function scrollToWizard() {
    wizardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function handleStartExpress(presetCat?: string) {
    if (mentor && ['approved', 'submitted', 'under_review'].includes(mentor.verificationState || '')) {
      navigate('/mentor-dashboard')
      return
    }
    if (presetCat) setSelectedCategory(presetCat)
    scrollToWizard()
  }

  const activeApproved = approvedMentors[activeMentorIdx] || null

  return (
    <div className="bg-white text-[#151A24]">
      {/* Email-bound invitation review banner when ?invite= token is present */}
      {inviteToken && (
        <InviteClaimView
          token={inviteToken}
          userEmail={user?.email || null}
          onClaimComplete={() => void refresh()}
        />
      )}

      {/* 1. Warm Editorial Hero with Interactive Live Profile Sample */}
      <BecomeMentorHero
        hasExistingDraft={Boolean(mentor && mentor.verificationState === 'draft')}
        isSubmittedOrApproved={Boolean(
          mentor && ['submitted', 'under_review', 'approved'].includes(mentor.verificationState || ''),
        )}
        onStartExpressOnboarding={handleStartExpress}
        onContinueApplication={scrollToWizard}
        onRequestAssisted={() => setAssistedModalOpen(true)}
      />

      {/* 2. "How would you like to help?" Interactive 9-Format Showcase */}
      <HowYouCanHelpShowcase
        onSelectTemplate={tpl => {
          setSelectedTemplate(tpl)
          scrollToWizard()
        }}
      />

      {/* 3. Compact Miniature UI Benefits Strip */}
      <section aria-labelledby="benefits-heading" className="border-b border-[#E5E8EF] bg-[#F8F9FB] py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#172B4D]">
              Built for busy practitioners
            </p>
            <h2 id="benefits-heading" className="mt-1.5 font-display text-2xl font-semibold text-[#151A24] sm:text-3xl">
              Everything you need in one quiet workspace
            </h2>
          </div>

          <div className="mt-7 grid gap-5 lg:grid-cols-3">
            {/* Benefit 1: Interactive 70/30 calculator */}
            <div className="rounded-2xl border border-[#DCE1EC] bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#126B65]">
                  <IndianRupee className="h-4 w-4" aria-hidden="true" />
                  Transparent 70/30 Split
                </div>
                <p className="mt-2 font-display text-lg font-semibold text-[#151A24]">
                  Set your own fee per session
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#5C6678]">
                  Tap a session price to preview your transparent 70% mentor earnings.
                </p>
              </div>
              <div className="mt-4 rounded-xl bg-[#F4F8FF] p-3.5 border border-[#DCE6F5]">
                <div className="flex flex-wrap gap-1.5">
                  {[199, 299, 499, 999].map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setCalcRupees(amt)}
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        calcRupees === amt ? 'bg-[#172B4D] text-white' : 'bg-white text-[#151A24] border border-[#DCE1EC]'
                      }`}
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex items-baseline justify-between text-xs">
                  <span className="text-[#5C6678]">Your 70% share:</span>
                  <strong className="font-display text-base text-[#126B65]">
                    ₹{Math.round(calcRupees * 0.7)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Benefit 2: Automated Google Meet & Calendar card */}
            <div className="rounded-2xl border border-[#DCE1EC] bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#172B4D]">
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                  Automated Booking Logistics
                </div>
                <p className="mt-2 font-display text-lg font-semibold text-[#151A24]">
                  Meet links &amp; reminders handled
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#5C6678]">
                  Calendar invites plus 24h, 1h, and 10m reminders go out reliably before every call.
                </p>
              </div>
              <div className="mt-4 rounded-xl border border-[#E2E6EF] bg-[#FAFBFD] p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#151A24]">1:1 Career Guidance</span>
                  <span className="rounded-full bg-[#E0F4EC] px-2 py-0.5 text-[10px] font-semibold text-[#126B65]">Confirmed</span>
                </div>
                <p className="text-[#5C6678]">Thu · 7:00 PM IST · Google Meet link attached</p>
              </div>
            </div>

            {/* Benefit 3: Mini Studio Theme Switcher preview */}
            <div className="rounded-2xl border border-[#DCE1EC] bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#54429E]">
                  <Palette className="h-4 w-4" aria-hidden="true" />
                  Mentor Studio Customization
                </div>
                <p className="mt-2 font-display text-lg font-semibold text-[#151A24]">
                  Make your page unmistakably yours
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#5C6678]">
                  Switch clean surface palettes, organize sections, and export QR share cards.
                </p>
              </div>
              <div
                className={`mt-4 rounded-xl border p-3.5 transition ${
                  showcaseTheme === 'midnight'
                    ? 'border-[#2A3956] bg-[#111827] text-white'
                    : showcaseTheme === 'ocean'
                      ? 'border-[#CBE5DE] bg-[#F2F8F9] text-[#0E242B]'
                      : 'border-[#E2E6EF] bg-[#FAF8F5] text-[#151A24]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">Live theme preview</span>
                  <div className="flex gap-1.5">
                    {(['porcelain', 'ocean', 'midnight'] as const).map(th => (
                      <button
                        key={th}
                        type="button"
                        aria-label={`Preview ${th} theme`}
                        onClick={() => setShowcaseTheme(th)}
                        className={`h-5 w-5 rounded-full border ${
                          showcaseTheme === th ? 'ring-2 ring-[#126B65] ring-offset-1' : ''
                        } ${
                          th === 'porcelain' ? 'bg-[#FAF8F5]' : th === 'ocean' ? 'bg-[#126B65]' : 'bg-[#172B4D]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="mt-2 text-[11px] opacity-80">Desktop + mobile live preview before publishing changes.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Real Approved Helpamart Mentors (only rendered when live published mentors exist) */}
      {approvedMentors.length > 0 && activeApproved && (
        <section aria-labelledby="real-mentors-heading" className="border-b border-[#E5E8EF] bg-white py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#126B65]">
                  Live on Helpamart
                </p>
                <h2 id="real-mentors-heading" className="mt-1.5 font-display text-2xl font-semibold text-[#151A24]">
                  Meet mentors already guiding learners
                </h2>
              </div>
              <Link to="/find-mentor" className="text-xs font-semibold text-[#172B4D] hover:underline">
                Browse all mentors →
              </Link>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[260px_1fr]">
              <div className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
                {approvedMentors.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setActiveMentorIdx(idx)}
                    className={`flex shrink-0 items-center gap-3 rounded-xl border p-3 text-left transition ${
                      idx === activeMentorIdx
                        ? 'border-[#172B4D] bg-[#EEF3FC]'
                        : 'border-[#E5E8EF] bg-white hover:border-[#172B4D]/40'
                    }`}
                  >
                    <StudioAvatar
                      src={m.photo_url}
                      name={m.name}
                      className="h-10 w-10 rounded-lg"
                      textClassName="text-xs font-bold"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#151A24]">{m.name}</p>
                      <p className="truncate text-xs text-[#5C6678]">{m.role}</p>
                    </div>
                  </button>
                ))}
              </div>

              <div className="rounded-2xl border border-[#DCE1EC] bg-[#FAF8F5] p-6 sm:p-7 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#E0F4EC] px-3 py-1 text-xs font-semibold text-[#126B65]">
                      Approved Helpamart Mentor
                    </span>
                    {activeApproved.price_min_cents && (
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#151A24] border border-[#DCE1EC]">
                        Sessions from {formatPrice(activeApproved.price_min_cents)}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3 font-display text-xl font-semibold text-[#151A24]">
                    {activeApproved.name} — {activeApproved.role}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4F596B]">{activeApproved.intro}</p>
                </div>
                <div>
                  <Link
                    to={`/mentor/${activeApproved.slug}`}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#172B4D] px-5 text-xs font-semibold text-white hover:bg-[#1E3A68]"
                  >
                    View {activeApproved.name.split(' ')[0]}&apos;s public page
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. 4-Step Express Onboarding Wizard */}
      <ExpressOnboardingWizard
        wizardRef={wizardRef}
        preselectedCategory={selectedCategory}
        preselectedTemplate={selectedTemplate}
        onOpenAssistedModal={() => setAssistedModalOpen(true)}
      />

      {/* 6. "Prefer a little help?" Assisted Onboarding Callout */}
      <section className="border-t border-[#E5E8EF] bg-white py-10">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4E0F5] bg-[#F4F8FF] p-6">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E0F4EC] text-[#126B65]">
                <Handshake className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold text-[#151A24]">
                  Prefer a little help getting started?
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#4F596B] sm:text-sm">
                  Share your LinkedIn or background in 30 seconds. Our team can craft a private draft and send an email-bound review link—nothing publishes without your confirmation.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAssistedModalOpen(true)}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-[#172B4D] bg-white px-5 text-xs font-semibold text-[#172B4D] hover:bg-[#172B4D] hover:text-white transition"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Help me set up my profile
            </button>
          </div>
        </div>
      </section>

      {/* 7. Verified Policy FAQs (native details elements, no heading inside summary) */}
      <section aria-labelledby="bm-faq-heading" className="border-t border-[#E5E8EF] bg-[#FAF8F5] py-12 sm:py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 id="bm-faq-heading" className="font-display text-2xl font-semibold text-[#151A24]">
            Questions mentors ask before joining
          </h2>
          <div className="mt-6 space-y-3">
            {VERIFIED_FAQS.map(item => (
              <details
                key={item.q}
                className="group rounded-2xl border border-[#DCE1EC] bg-white px-5 py-4"
              >
                <summary className="cursor-pointer list-none font-semibold text-sm text-[#151A24] flex items-center justify-between gap-4">
                  <span>{item.q}</span>
                  <span aria-hidden="true" className="text-lg font-normal text-[#5C6678] group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[#4F596B]">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Native <dialog> Assisted Onboarding Intake Modal */}
      <AssistedOnboardingModal
        open={assistedModalOpen}
        defaultName={user?.name || ''}
        defaultEmail={user?.email || ''}
        onClose={() => setAssistedModalOpen(false)}
        onSwitchToExpress={scrollToWizard}
      />
    </div>
  )
}
