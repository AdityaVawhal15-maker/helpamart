import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Award, Bookmark, CheckCircle2, ExternalLink, Megaphone, Quote, Star } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { STUDIO_THEMES } from '@/data/mentorStudioPresets'
import {
  fetchStudentWorkspace,
  postStudentWorkspace,
  type MentorStudioSettings,
  type SessionReviewItem,
} from '@/lib/studioApi'
import { useToast } from '@/components/ui/Toast'

export function MentorSaveBookmarkButton({ mentorId }: { mentorId: string }) {
  const { user } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!user?.id || !mentorId) return
    let active = true
    void fetchStudentWorkspace()
      .then(ws => {
        if (active) setSaved(ws.savedMentorIds.includes(mentorId))
      })
      .catch(() => null)
    return () => {
      active = false
    }
  }, [user?.id, mentorId])

  async function toggle() {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(window.location.pathname)}`)
      return
    }
    setBusy(true)
    try {
      const res = await postStudentWorkspace({ action: 'toggle_save_mentor', mentorId })
      setSaved(Boolean(res.saved))
      toast(res.saved ? 'Saved to your shortlist in Student Dashboard.' : 'Removed from saved mentors.', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save mentor right now.', 'info')
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      aria-pressed={saved}
      onClick={toggle}
      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition ${
        saved
          ? 'border-[#172B4D] bg-[#172B4D] text-white'
          : 'border-[#CBD3E1] bg-white text-[#151A24] hover:border-[#172B4D]'
      }`}
    >
      <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
      {saved ? 'Saved mentor' : 'Save mentor'}
    </button>
  )
}

export function MentorProfileAnnouncementBanner({ settings }: { settings: MentorStudioSettings | null }) {
  if (!settings?.announcement?.enabled) return null
  const ann = settings.announcement
  if (!ann.title?.trim() && !ann.message?.trim()) return null
  const now = Date.now()
  if (ann.startAt && Date.parse(ann.startAt) > now) return null
  if (ann.endAt && Date.parse(ann.endAt) + 86400_000 < now) return null
  const th = STUDIO_THEMES[settings.theme_id] || STUDIO_THEMES.porcelain

  return (
    <div
      className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs"
      style={{ backgroundColor: th.tintBg, color: th.tintText, borderColor: th.border }}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Megaphone className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          {ann.title && <p className="font-semibold">{ann.title}</p>}
          {ann.message && <p className="mt-0.5 opacity-90">{ann.message}</p>}
        </div>
      </div>
      {ann.ctaUrl && ann.ctaLabel && (
        <a
          href={ann.ctaUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/80 px-3 py-1 font-semibold underline"
        >
          {ann.ctaLabel} <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  )
}

export function MentorProfilePortfolioExtras({
  mentorName,
  settings,
  reviews,
  ratingAverage,
}: {
  mentorName: string
  settings: MentorStudioSettings | null
  reviews: SessionReviewItem[]
  ratingAverage: number | null
}) {
  if (!settings && reviews.length === 0) return null
  const hidden = new Set(settings?.hidden_sections || [])
  const th = STUDIO_THEMES[settings?.theme_id || 'porcelain']

  const showProjects = !hidden.has('projects') && (settings?.projects?.length || 0) > 0
  const showCerts = !hidden.has('certifications') && (settings?.certifications?.length || 0) > 0
  const showExpectations = !hidden.has('expectations') && (settings?.expectations?.length || 0) > 0
  const showFaqs = !hidden.has('faqs') && (settings?.faqs?.length || 0) > 0
  const showReviews = !hidden.has('testimonials') && reviews.length > 0

  if (!showProjects && !showCerts && !showExpectations && !showFaqs && !showReviews && !settings?.preferred_audience) {
    return null
  }

  return (
    <div className="mt-10 space-y-8 border-t border-black/10 pt-8">
      {settings?.preferred_audience && (
        <div
          className="rounded-2xl border p-4 text-xs"
          style={{ backgroundColor: th.surfaceMutedBg, borderColor: th.border, color: th.text }}
        >
          <strong>Who benefits most:</strong> {settings.preferred_audience}
        </div>
      )}

      {showExpectations && settings?.expectations && (
        <section className="rounded-2xl border border-[#DCE1EC] bg-white p-6 space-y-3">
          <h2 className="font-display text-lg font-semibold text-[#151A24]">What to expect in a session</h2>
          <ul className="grid gap-2 sm:grid-cols-2 text-xs text-[#4F596B]">
            {settings.expectations.map(item => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#126B65]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {showProjects && settings?.projects && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-[#151A24]">Featured Work &amp; Projects</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {settings.projects.map(p => (
              <div key={p.id || p.title} className="rounded-2xl border border-[#DCE1EC] bg-white p-5 space-y-1.5">
                <p className="font-semibold text-sm text-[#151A24]">{p.title}</p>
                <p className="text-xs leading-relaxed text-[#5C6678]">{p.summary}</p>
                {p.link && (
                  <a href={p.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[#172B4D] underline">
                    View project <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {showCerts && settings?.certifications && (
        <section className="rounded-2xl border border-[#DCE1EC] bg-white p-6 space-y-3">
          <h2 className="font-display text-lg font-semibold text-[#151A24]">Credentials &amp; Certifications</h2>
          <ul className="space-y-2 text-xs text-[#4F596B]">
            {settings.certifications.map(c => (
              <li key={c.id || c.title} className="flex items-center gap-2">
                <Award className="h-4 w-4 shrink-0 text-[#126B65]" />
                <span><strong className="text-[#151A24]">{c.title}</strong> · {c.issuer} {c.year ? `(${c.year})` : ''}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {showReviews && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#151A24]">Verified Session Reflections</h2>
            {ratingAverage && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#92400E]">
                <Star className="h-3.5 w-3.5 fill-current" /> {ratingAverage} ({reviews.length} review{reviews.length === 1 ? '' : 's'})
              </span>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map(rev => (
              <div key={rev.id} className="rounded-2xl border border-[#DCE1EC] bg-white p-5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#151A24]">{rev.reviewer_display_name}</span>
                  <span className="inline-flex items-center gap-0.5 font-semibold text-[#92400E]">
                    <Star className="h-3.5 w-3.5 fill-current" /> {rev.rating}.0
                  </span>
                </div>
                <p className="flex gap-2 text-xs leading-relaxed text-[#4F596B]">
                  <Quote className="h-4 w-4 shrink-0 text-[#9AA4B5]" />
                  <span>{rev.feedback}</span>
                </p>
                {rev.mentor_reply && (
                  <p className="rounded-xl bg-[#FAF8F5] p-3 text-[11px] text-[#364153]">
                    <strong>{mentorName.split(' ')[0]}&apos;s note:</strong> {rev.mentor_reply}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {showFaqs && settings?.faqs && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-[#151A24]">Mentor FAQs</h2>
          <div className="space-y-2">
            {settings.faqs.map(faq => (
              <details key={faq.id || faq.question} className="rounded-2xl border border-[#DCE1EC] bg-white px-5 py-3.5 text-xs">
                <summary className="cursor-pointer font-semibold text-[#151A24]">{faq.question}</summary>
                <p className="mt-2 leading-relaxed text-[#4F596B]">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
