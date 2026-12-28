import { Link } from 'react-router-dom'
import {
  Award,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Megaphone,
  Quote,
  ShieldCheck,
  Star,
} from 'lucide-react'
import { STUDIO_THEMES } from '@/data/mentorStudioPresets'
import type { MentorStudioSettings, SessionReviewItem } from '@/lib/studioApi'
import { StudioAvatar } from '@/components/studio/StudioAvatar'
import { formatInr } from '@/lib/revenue'

export interface PublicMentorViewModel {
  id: string
  slug: string
  name: string
  role: string
  headline?: string
  company?: string
  location?: string
  intro: string
  about?: string
  photoUrl?: string | null
  categories: string[]
  skills: string[]
  languages: string[]
  education?: string[]
  achievements?: string[]
  yearsExperience?: number
  isVerified?: boolean
  services: Array<{
    id: string
    title: string
    description?: string
    durationMinutes: number
    priceCents: number
    currency?: string
    active?: boolean
  }>
}

export interface MentorPublicRendererProps {
  mentor: PublicMentorViewModel
  settings: MentorStudioSettings
  reviews: SessionReviewItem[]
  previewMode?: 'desktop' | 'mobile' | 'live'
  saved?: boolean
  onToggleSave?: () => void
  onSelectService?: (serviceId: string) => void
  selectedServiceId?: string | null
}

function CoverPattern({ style, accent }: { style: string; accent: string }) {
  if (style === 'none') return null
  if (style === 'architectural-grid') {
    return (
      <div
        aria-hidden="true"
        className="h-24 w-full opacity-25"
        style={{
          backgroundImage: `linear-gradient(to right, ${accent}30 1px, transparent 1px), linear-gradient(to bottom, ${accent}30 1px, transparent 1px)`,
          backgroundSize: '28px 28px',
        }}
      />
    )
  }
  if (style === 'warm-mesh' || style === 'sage-horizon') {
    return (
      <div
        aria-hidden="true"
        className="h-24 w-full"
        style={{
          background: `radial-gradient(85% 130% at 15% 15%, ${accent}24, transparent 70%), radial-gradient(75% 120% at 88% 80%, ${accent}18, transparent 65%)`,
        }}
      />
    )
  }
  return (
    <div
      aria-hidden="true"
      className="h-24 w-full relative overflow-hidden"
      style={{
        background: `linear-gradient(120deg, ${accent}16, ${accent}05 60%, ${accent}22)`,
      }}
    >
      <svg className="absolute inset-0 h-full w-full opacity-20" preserveAspectRatio="none" viewBox="0 0 800 100">
        <path d="M0,75 C220,25 560,115 800,30 L800,100 L0,100 Z" fill={accent} />
      </svg>
    </div>
  )
}

export function MentorPublicRenderer({
  mentor,
  settings,
  reviews,
  previewMode = 'live',
  saved = false,
  onToggleSave,
  onSelectService,
  selectedServiceId,
}: MentorPublicRendererProps) {
  const theme = STUDIO_THEMES[settings.theme_id] || STUDIO_THEMES.porcelain
  const hiddenSet = new Set(settings.hidden_sections || [])
  const order = settings.section_order?.length
    ? settings.section_order
    : ['services', 'about', 'expertise', 'projects', 'certifications', 'achievements', 'testimonials', 'faqs', 'expectations']

  const isLive = previewMode === 'live'
  const ann = settings.announcement
  const nowMs = Date.now()
  const annVisible =
    Boolean(ann?.enabled && (ann.title?.trim() || ann.message?.trim())) &&
    (!ann?.startAt || Date.parse(ann.startAt) <= nowMs) &&
    (!ann?.endAt || Date.parse(ann.endAt) + 86400_000 >= nowMs)

  const visibleReviews = reviews.filter(r => r.public_consent && !r.hidden_by_mentor)
  const ratingAverage = visibleReviews.length
    ? (visibleReviews.reduce((s, r) => s + r.rating, 0) / visibleReviews.length).toFixed(1)
    : null

  const activeServices = (mentor.services || []).filter(s => s.active !== false)

  const renderSection = (key: string) => {
    if (hiddenSet.has(key)) return null

    if (key === 'services' && activeServices.length > 0) {
      return (
        <section key="services" className="space-y-3">
          <h2 className="font-display text-lg font-semibold" style={{ color: theme.text }}>
            Sessions &amp; Offerings
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {activeServices.map(svc => {
              const featured = settings.featured_service_id === svc.id
              const isSelected = selectedServiceId === svc.id
              return (
                <div
                  key={svc.id}
                  onClick={() => onSelectService?.(svc.id)}
                  className="rounded-2xl p-4 transition cursor-pointer"
                  style={{
                    backgroundColor: theme.surfaceBg,
                    border: `1.5px solid ${isSelected || featured ? theme.accent : theme.border}`,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {featured && (
                        <span
                          className="mb-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold"
                          style={{ backgroundColor: theme.tintBg, color: theme.tintText }}
                        >
                          Recommended starting session
                        </span>
                      )}
                      <p className="font-semibold text-sm" style={{ color: theme.text }}>
                        {svc.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed" style={{ color: theme.textMuted }}>
                        {svc.description || `${svc.durationMinutes}-minute focused 1:1 session via Google Meet.`}
                      </p>
                    </div>
                    <span
                      className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold"
                      style={{ backgroundColor: theme.tintBg, color: theme.tintText }}
                    >
                      {formatInr(svc.priceCents)}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px]" style={{ color: theme.textMuted }}>
                    <span>{svc.durationMinutes} min · Video call</span>
                    {onSelectService ? (
                      <span className="font-semibold" style={{ color: theme.accent }}>
                        Book slot →
                      </span>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )
    }

    if (key === 'about' && (mentor.about || mentor.intro)) {
      return (
        <section
          key="about"
          className="rounded-2xl p-5"
          style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
        >
          <h2 className="font-display text-lg font-semibold" style={{ color: theme.text }}>
            Background &amp; Mentorship Approach
          </h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed" style={{ color: theme.textMuted }}>
            {mentor.about || mentor.intro}
          </p>
          {settings.preferred_audience && (
            <div className="mt-4 rounded-xl p-3 text-xs" style={{ backgroundColor: theme.surfaceMutedBg, color: theme.text }}>
              <strong>Who benefits most:</strong> {settings.preferred_audience}
            </div>
          )}
        </section>
      )
    }

    if (key === 'expertise' && (mentor.categories.length > 0 || mentor.skills.length > 0)) {
      return (
        <section key="expertise" className="space-y-2.5">
          <h2 className="font-display text-lg font-semibold" style={{ color: theme.text }}>
            Focus Areas &amp; Skills
          </h2>
          <div className="flex flex-wrap gap-2">
            {mentor.categories.map(cat => (
              <span
                key={cat}
                className="rounded-full px-3 py-1 text-xs font-semibold"
                style={{ backgroundColor: theme.tintBg, color: theme.tintText }}
              >
                {cat}
              </span>
            ))}
            {mentor.skills.map(skill => (
              <span
                key={skill}
                className="rounded-full px-3 py-1 text-xs"
                style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}`, color: theme.textMuted }}
              >
                {skill}
              </span>
            ))}
          </div>
        </section>
      )
    }

    if (key === 'projects' && settings.projects?.length > 0) {
      return (
        <section key="projects" className="space-y-3">
          <h2 className="font-display text-lg font-semibold" style={{ color: theme.text }}>
            Featured Work &amp; Projects
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {settings.projects.map(p => (
              <div
                key={p.id || p.title}
                className="rounded-2xl p-4"
                style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-sm" style={{ color: theme.text }}>{p.title}</p>
                  {p.year && <span className="text-[11px]" style={{ color: theme.textMuted }}>{p.year}</span>}
                </div>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: theme.textMuted }}>{p.summary}</p>
                {p.link && (
                  <a
                    href={p.link}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold underline"
                    style={{ color: theme.accent }}
                  >
                    View link <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )
    }

    if (key === 'certifications' && (settings.certifications?.length > 0 || (mentor.education && mentor.education.length > 0))) {
      return (
        <section
          key="certifications"
          className="rounded-2xl p-5 space-y-2.5"
          style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
        >
          <h2 className="font-display text-lg font-semibold" style={{ color: theme.text }}>
            Education &amp; Credentials
          </h2>
          <ul className="space-y-2 text-xs" style={{ color: theme.textMuted }}>
            {settings.certifications.map(c => (
              <li key={c.id || c.title} className="flex items-center gap-2">
                <Award className="h-4 w-4 shrink-0" style={{ color: theme.accent }} />
                <span>
                  <strong style={{ color: theme.text }}>{c.title}</strong> · {c.issuer} {c.year ? `(${c.year})` : ''}
                </span>
              </li>
            ))}
            {(mentor.education || []).map(ed => (
              <li key={ed} className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accent }} />
                <span>{ed}</span>
              </li>
            ))}
          </ul>
        </section>
      )
    }

    if (key === 'achievements' && ((mentor.achievements && mentor.achievements.length > 0) || settings.publications?.length > 0)) {
      return (
        <section
          key="achievements"
          className="rounded-2xl p-5 space-y-2.5"
          style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
        >
          <h2 className="font-display text-lg font-semibold" style={{ color: theme.text }}>
            Selected Highlights &amp; Writing
          </h2>
          <ul className="space-y-1.5 text-xs" style={{ color: theme.textMuted }}>
            {(mentor.achievements || []).map(item => (
              <li key={item}>• {item}</li>
            ))}
            {(settings.publications || []).map(pub => (
              <li key={pub.id || pub.title}>
                • <strong style={{ color: theme.text }}>{pub.title}</strong> ({pub.venue})
              </li>
            ))}
          </ul>
        </section>
      )
    }

    if (key === 'testimonials' && visibleReviews.length > 0) {
      return (
        <section key="testimonials" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold" style={{ color: theme.text }}>
              Verified Learner Reflections
            </h2>
            {ratingAverage && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold"
                style={{ backgroundColor: theme.tintBg, color: theme.tintText }}
              >
                <Star className="h-3.5 w-3.5 fill-current" />
                {ratingAverage} ({visibleReviews.length})
              </span>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {visibleReviews.map(rev => (
              <div
                key={rev.id}
                className="rounded-2xl p-4 space-y-2"
                style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold" style={{ color: theme.text }}>{rev.reviewer_display_name}</span>
                  <span className="flex items-center gap-0.5" style={{ color: theme.accent }}>
                    <Star className="h-3.5 w-3.5 fill-current" />
                    {rev.rating}.0
                  </span>
                </div>
                <p className="text-xs leading-relaxed flex gap-1.5" style={{ color: theme.textMuted }}>
                  <Quote className="h-3.5 w-3.5 shrink-0 opacity-60" />
                  <span>{rev.feedback}</span>
                </p>
                {rev.mentor_reply && (
                  <p className="rounded-xl p-2.5 text-[11px]" style={{ backgroundColor: theme.surfaceMutedBg, color: theme.text }}>
                    <strong>Reply from {mentor.name.split(' ')[0]}:</strong> {rev.mentor_reply}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )
    }

    if (key === 'faqs' && settings.faqs?.length > 0) {
      return (
        <section key="faqs" className="space-y-2.5">
          <h2 className="font-display text-lg font-semibold" style={{ color: theme.text }}>
            Mentor FAQs
          </h2>
          <div className="space-y-2">
            {settings.faqs.map(faq => (
              <details
                key={faq.id || faq.question}
                className="rounded-xl px-4 py-3 text-xs"
                style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
              >
                <summary className="cursor-pointer font-semibold" style={{ color: theme.text }}>
                  {faq.question}
                </summary>
                <p className="mt-2 leading-relaxed" style={{ color: theme.textMuted }}>
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      )
    }

    if (key === 'expectations' && settings.expectations?.length > 0) {
      return (
        <section
          key="expectations"
          className="rounded-2xl p-5 space-y-2"
          style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
        >
          <h2 className="font-display text-lg font-semibold" style={{ color: theme.text }}>
            What to expect in a session
          </h2>
          <ul className="space-y-1.5 text-xs" style={{ color: theme.textMuted }}>
            {settings.expectations.map(exp => (
              <li key={exp} className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" style={{ color: theme.accent }} />
                <span>{exp}</span>
              </li>
            ))}
          </ul>
        </section>
      )
    }

    return null
  }

  return (
    <div
      className="rounded-3xl overflow-hidden transition-colors"
      style={{
        backgroundColor: theme.pageBg,
        color: theme.text,
        border: isLive ? 'none' : `1px solid ${theme.border}`,
      }}
    >
      <CoverPattern style={settings.cover_style} accent={theme.accent} />

      <div className={previewMode === 'mobile' ? 'p-4 space-y-5' : 'p-6 sm:p-8 space-y-6'}>
        {/* Optional Active Announcement Banner */}
        {annVisible && (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs"
            style={{ backgroundColor: theme.tintBg, color: theme.tintText, border: `1px solid ${theme.border}` }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Megaphone className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                {ann.title && <p className="font-semibold">{ann.title}</p>}
                {ann.message && <p className="opacity-90">{ann.message}</p>}
              </div>
            </div>
            {ann.ctaUrl && ann.ctaLabel && (
              <a
                href={ann.ctaUrl}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 rounded-full px-3 py-1 font-semibold underline"
              >
                {ann.ctaLabel}
              </a>
            )}
          </div>
        )}

        {/* Header Card */}
        <div
          className="rounded-2xl p-5 flex flex-wrap items-start justify-between gap-4"
          style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
        >
          <div className="flex items-start gap-4 min-w-0">
            <StudioAvatar
              src={mentor.photoUrl}
              name={mentor.name}
              className="h-14 w-14 rounded-2xl sm:h-16 sm:w-16"
              textClassName="text-lg font-bold"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl font-semibold sm:text-2xl" style={{ color: theme.text }}>
                  {mentor.name}
                </h1>
                {mentor.isVerified && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{ backgroundColor: theme.tintBg, color: theme.tintText }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Verified Mentor
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm font-medium" style={{ color: theme.textMuted }}>
                {mentor.role}
                {mentor.company ? ` · ${mentor.company}` : ''}
              </p>
              <p className="mt-2 text-xs leading-relaxed" style={{ color: theme.textMuted }}>
                {mentor.intro}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px]" style={{ color: theme.textMuted }}>
                <span>Speaks: {(mentor.languages || ['English']).join(', ')}</span>
                {mentor.yearsExperience ? <span>· {mentor.yearsExperience}+ yrs exp</span> : null}
                {isLive && mentor.categories?.[0] && (
                  <Link
                    to={`/explore/${mentor.categories[0].toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    className="underline font-semibold"
                    style={{ color: theme.accent }}
                  >
                    More in {mentor.categories[0]}
                  </Link>
                )}
              </div>
            </div>
          </div>

          {onToggleSave && (
            <button
              type="button"
              onClick={onToggleSave}
              aria-pressed={saved}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition"
              style={{
                backgroundColor: saved ? theme.accent : theme.surfaceMutedBg,
                color: saved ? theme.accentText : theme.text,
              }}
            >
              <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
              {saved ? 'Saved' : 'Save mentor'}
            </button>
          )}
        </div>

        {/* Ordered Customizable Sections */}
        {order.map(secKey => renderSection(secKey))}
      </div>
    </div>
  )
}
