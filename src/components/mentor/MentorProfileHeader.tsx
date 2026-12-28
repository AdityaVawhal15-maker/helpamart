import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowDownRight,
  BadgeCheck,
  Briefcase,
  Check,
  ChevronLeft,
  ExternalLink,
  Globe,
  Linkedin,
  MapPin,
  Share2,
  Star,
} from 'lucide-react'
import { MentorPortraitFrame } from './MentorPortraitFrame'
import { mentorThemeVars, type MentorTheme } from './mentorTheme'
import type { Mentor } from '@/types'

const STUDIO_EASE = [0.22, 1, 0.36, 1] as const

export interface MentorProfileHeaderProps {
  mentor: Mentor & { isDemo?: boolean }
  theme: MentorTheme
  isVerified: boolean
  isDemo: boolean
  hasRealReviews: boolean
  startingPriceLabel: string | null
  hasServices: boolean
  onExploreSessions: () => void
}

export function MentorProfileHeader({
  mentor,
  theme,
  isVerified,
  isDemo,
  hasRealReviews,
  startingPriceLabel,
  hasServices,
  onExploreSessions,
}: MentorProfileHeaderProps) {
  const [copied, setCopied] = useState(false)
  const reduceMotion = useReducedMotion()
  const firstName = mentor.name.trim().split(/\s+/)[0] || mentor.name

  async function handleShare() {
    const shareUrl = window.location.href
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl)
      }
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section
      style={{
        ...mentorThemeVars(theme),
        background: `linear-gradient(155deg, ${theme.surfaceSoft} 0%, #F8F7F2 68%, #FFFFFF 100%)`,
        borderColor: theme.border,
      }}
      className="relative border-b pt-20 pb-8 lg:pt-24 lg:pb-11 overflow-x-clip"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full opacity-40"
        style={{
          background: `radial-gradient(circle, ${theme.surface} 0%, transparent 72%)`,
        }}
      />

      <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 lg:mb-6">
          <Link
            to="/find-mentor"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#5D625D] hover:text-[#171917] transition-colors"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Back to mentors
          </Link>

          <div className="flex items-center gap-2">
            {isDemo && (
              <span
                className="rounded-full px-3 py-1 text-[11px] font-semibold border"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: theme.border,
                  color: theme.deep,
                }}
              >
                Demonstration Preview
              </span>
            )}
            <span
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold border"
              style={{
                backgroundColor: theme.surface,
                borderColor: theme.border,
                color: theme.deep,
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: theme.deep }} />
              {theme.name}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-7 md:grid-cols-12 md:items-center lg:gap-12">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: STUDIO_EASE }}
            className="md:col-span-5 lg:col-span-4 max-w-[348px] mx-auto md:mx-0 w-full"
          >
            <MentorPortraitFrame
              src={mentor.photoUrl}
              alt={mentor.name}
              name={mentor.name}
              theme={theme}
              size="hero"
              transitionSlug={isDemo ? undefined : mentor.slug}
              eager
            />

            {(mentor.linkedinUrl || mentor.websiteUrl) && (
              <div className="mt-4 flex flex-wrap items-center justify-center md:justify-start gap-2.5">
                {mentor.linkedinUrl && (
                  <a
                    href={mentor.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5DE] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#171917] hover:border-[#171917]/40 transition-colors"
                  >
                    <Linkedin className="h-3.5 w-3.5" style={{ color: theme.deep }} aria-hidden="true" />
                    LinkedIn
                  </a>
                )}
                {mentor.websiteUrl && (
                  <a
                    href={mentor.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5DE] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#171917] hover:border-[#171917]/40 transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" style={{ color: theme.deep }} aria-hidden="true" />
                    Website
                  </a>
                )}
              </div>
            )}
          </motion.div>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.06, ease: STUDIO_EASE }}
            className="md:col-span-7 lg:col-span-8 min-w-0"
          >
            <div className="flex flex-wrap items-center gap-2.5 mb-2.5">
              <p
                className="italic-serif text-[21px] sm:text-[23px] leading-none"
                style={{ color: theme.deep }}
              >
                Hi, I&apos;m {firstName}.
              </p>
              {isVerified && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border"
                  style={{
                    backgroundColor: '#CEF389',
                    borderColor: 'rgba(23, 25, 23, 0.14)',
                    color: '#171917',
                  }}
                >
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified mentor
                </span>
              )}
              {hasRealReviews && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E5E5DE] px-2.5 py-0.5 text-[11px] font-semibold text-[#171917]">
                  <Star className="h-3 w-3 fill-[#171917] text-[#171917]" aria-hidden="true" />
                  {mentor.rating?.toFixed(1)} ({mentor.reviewCount})
                </span>
              )}
            </div>

            <h1 className="font-display font-bold tracking-[-0.03em] leading-[1.06] text-[clamp(2rem,1.4rem+2.1vw,3.35rem)] text-[#171917]">
              {mentor.name}
            </h1>

            <p className="mt-2.5 text-[15.5px] sm:text-[17px] leading-[1.48] font-medium text-[#2F332F] max-w-[60ch]">
              {mentor.role}
              {mentor.company && mentor.company !== 'Sample Preview' ? ` · ${mentor.company}` : ''}
            </p>

            {mentor.intro && (
              <p className="mt-3.5 text-[15px] sm:text-[16px] leading-[1.62] text-[#5D625D] max-w-[58ch]">
                {mentor.intro}
              </p>
            )}

            <div className="mt-5 pt-4 border-t flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[#5D625D]" style={{ borderColor: theme.border }}>
              {mentor.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: theme.deep }} aria-hidden="true" />
                  <span className="text-[#171917] font-medium">{mentor.location}</span>
                </span>
              )}
              {typeof mentor.yearsExperience === 'number' && mentor.yearsExperience > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase className="h-3.5 w-3.5 shrink-0" style={{ color: theme.deep }} aria-hidden="true" />
                  <span className="text-[#171917] font-medium">
                    {mentor.yearsExperience}+ yrs experience
                  </span>
                </span>
              )}
              {mentor.languages?.length > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 shrink-0" style={{ color: theme.deep }} aria-hidden="true" />
                  <span className="text-[#171917] font-medium">
                    {mentor.languages.join(' · ')}
                  </span>
                </span>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {hasServices && (
                <button
                  type="button"
                  onClick={onExploreSessions}
                  style={{ backgroundColor: theme.deep }}
                  className="inline-flex items-center justify-center gap-2 rounded-full px-6 min-h-[48px] text-[14px] font-display font-semibold text-white hover:opacity-92 active:scale-[0.98] transition-all cursor-pointer shadow-[0_10px_24px_rgba(23,25,23,0.14)]"
                >
                  <span>Explore sessions</span>
                  <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#171917]/20 bg-white px-5 min-h-[48px] text-[13.5px] font-display font-semibold text-[#171917] hover:border-[#171917]/50 active:scale-[0.98] transition-all cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-[#183C32]" aria-hidden="true" />
                    <span>Link copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    <span>Share profile</span>
                  </>
                )}
              </button>

              {startingPriceLabel && (
                <span className="ml-0 sm:ml-2 text-[13px] text-[#5D625D]">
                  Sessions from{' '}
                  <strong className="font-display font-bold text-[#171917] text-[15px]">
                    {startingPriceLabel}
                  </strong>
                </span>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
