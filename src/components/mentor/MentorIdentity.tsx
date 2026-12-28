import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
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
import { FullBleedPortrait } from './FullBleedPortrait'
import type { MentorAccent } from './mentorTheme'
import type { Mentor } from '@/types'

const EASE = [0.22, 1, 0.36, 1] as const

export interface MentorIdentityProps {
  mentor: Mentor & { isDemo?: boolean }
  accent: MentorAccent
  isVerified: boolean
  isDemo: boolean
  hasRealReviews: boolean
}

/**
 * Left personal identity column for The Personal Edition (/mentor/:slug).
 * Full-bleed edge-to-edge portrait with zero colored matte, zero exposed theme
 * label, and mentor name presented once with refined typography.
 */
export function MentorIdentity({
  mentor,
  accent,
  isVerified,
  isDemo,
  hasRealReviews,
}: MentorIdentityProps) {
  const [copied, setCopied] = useState(false)
  const reduceMotion = useReducedMotion()

  async function handleShare() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href)
      }
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopied(false)
    }
  }

  return (
    <motion.aside
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="space-y-5"
      aria-label="Mentor identity"
    >
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/find-mentor"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#596273] hover:text-[#11131A] transition-colors"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          All mentors
        </Link>
        {isDemo && (
          <span className="rounded-full bg-[#F3F2EF] border border-[#E7E8EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#596273]">
            Demo Preview
          </span>
        )}
      </div>

      {/* Edge-to-edge portrait — zero colored surround, zero extra rectangle */}
      <div className="max-w-[360px] mx-auto lg:mx-0">
        <FullBleedPortrait
          src={mentor.photoUrl}
          alt={mentor.name}
          name={mentor.name}
          variant="hero"
          transitionSlug={isDemo ? undefined : mentor.slug}
          eager
        />
      </div>

      {/* Single authoritative identity presentation */}
      <div className="space-y-3">
        <div>
          <h1 className="font-display font-bold tracking-[-0.03em] leading-[1.08] text-[clamp(1.9rem,1.4rem+1.4vw,2.55rem)] text-[#11131A]">
            {mentor.name}
            {isVerified && (
              <BadgeCheck
                className="inline-block ml-2 -mt-1 h-6 w-6 shrink-0"
                style={{ color: accent.primary }}
                aria-label="Verified mentor"
                strokeWidth={2}
              />
            )}
          </h1>

          <p className="mt-1.5 text-[14.5px] leading-[1.48] font-medium text-[#343842]">
            {mentor.role}
            {mentor.company && mentor.company !== 'Sample Preview' ? ` · ${mentor.company}` : ''}
          </p>

          {hasRealReviews && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#11131A]">
              <Star className="h-3.5 w-3.5 fill-[#11131A]" aria-hidden="true" />
              {mentor.rating?.toFixed(1)}
              <span className="font-normal text-[#596273]">({mentor.reviewCount} reviews)</span>
            </p>
          )}
        </div>

        {/* Metadata */}
        <ul className="space-y-2 pt-3 border-t border-[#E7E8EC] text-[13.5px] text-[#596273]">
          {mentor.location && (
            <li className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 shrink-0" style={{ color: accent.primary }} aria-hidden="true" />
              <span className="text-[#343842]">{mentor.location}</span>
            </li>
          )}
          {typeof mentor.yearsExperience === 'number' && mentor.yearsExperience > 0 && (
            <li className="flex items-center gap-2.5">
              <Briefcase className="h-4 w-4 shrink-0" style={{ color: accent.primary }} aria-hidden="true" />
              <span className="text-[#343842]">{mentor.yearsExperience}+ years experience</span>
            </li>
          )}
          {mentor.languages?.length > 0 && (
            <li className="flex items-start gap-2.5">
              <Globe className="h-4 w-4 shrink-0 mt-0.5" style={{ color: accent.primary }} aria-hidden="true" />
              <span className="text-[#343842]">{mentor.languages.join(' · ')}</span>
            </li>
          )}
        </ul>

        {/* Share + Approved Social Links */}
        <div className="pt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E8EC] bg-white hover:border-[#11131A] px-4 min-h-[38px] text-[12.5px] font-semibold text-[#11131A] transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#123C32]" aria-hidden="true" />
                <span>Link copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Share profile</span>
              </>
            )}
          </button>

          {mentor.linkedinUrl && (
            <a
              href={mentor.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E8EC] bg-white hover:border-[#11131A] px-3.5 min-h-[38px] text-[12.5px] font-semibold text-[#11131A] transition-colors"
            >
              <Linkedin className="h-3.5 w-3.5" aria-hidden="true" />
              LinkedIn
            </a>
          )}

          {mentor.websiteUrl && (
            <a
              href={mentor.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E8EC] bg-white hover:border-[#11131A] px-3.5 min-h-[38px] text-[12.5px] font-semibold text-[#11131A] transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Website
            </a>
          )}
        </div>
      </div>
    </motion.aside>
  )
}
