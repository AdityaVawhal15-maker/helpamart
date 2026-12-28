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
 * Left sticky personal identity column for /mentor/:slug (v5).
 * Full-bleed edge-to-edge portrait, restrained personal accent, zero colored
 * surrounds, zero exposed theme labels, zero duplicate info.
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
      transition={{ duration: 0.42, ease: EASE }}
      className="space-y-5"
      aria-label="Mentor identity"
    >
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/find-mentor"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#59636E] hover:text-[#123D3B] transition-colors"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          All mentors
        </Link>
        {isDemo && (
          <span className="rounded-md bg-[#F7F6F2] border border-[#E5E7E8] px-2 py-0.5 text-[11px] font-semibold text-[#59636E]">
            Demo Preview
          </span>
        )}
      </div>

      {/* Full-bleed natural portrait — zero matte, zero colored frame */}
      <div className="max-w-[340px] mx-auto lg:mx-0">
        <FullBleedPortrait
          src={mentor.photoUrl}
          alt={mentor.name}
          name={mentor.name}
          variant="hero"
          transitionSlug={isDemo ? undefined : mentor.slug}
          eager
        />
      </div>

      {/* Authoritative Single Identity Presentation */}
      <div className="space-y-3">
        <div>
          <span
            className="block h-[2.5px] w-9 rounded-full mb-3"
            style={{ backgroundColor: accent.primary }}
            aria-hidden="true"
          />
          <h1
            tabIndex={-1}
            className="font-display font-bold tracking-[-0.032em] leading-[1.07] text-[clamp(1.95rem,1.4rem+1.4vw,2.6rem)] text-[#161B22] outline-none"
          >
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

          {mentor.role && (
            <p className="mt-2 text-[14.5px] leading-[1.5] font-medium text-[#303741]">
              {mentor.role}
              {mentor.company && mentor.company !== 'Sample Preview' ? ` · ${mentor.company}` : ''}
            </p>
          )}

          {hasRealReviews && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#161B22]">
              <Star className="h-3.5 w-3.5 fill-[#161B22]" aria-hidden="true" />
              {mentor.rating?.toFixed(1)}
              <span className="font-normal text-[#59636E]">({mentor.reviewCount} reviews)</span>
            </p>
          )}
        </div>

        {(mentor.location ||
          (typeof mentor.yearsExperience === 'number' && mentor.yearsExperience > 0) ||
          mentor.languages?.length > 0) && (
          <ul className="space-y-2 pt-3 border-t border-[#E5E7E8] text-[13.5px] text-[#59636E]">
            {mentor.location && (
              <li className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 shrink-0" style={{ color: accent.primary }} aria-hidden="true" />
                <span className="text-[#303741]">{mentor.location}</span>
              </li>
            )}
            {typeof mentor.yearsExperience === 'number' && mentor.yearsExperience > 0 && (
              <li className="flex items-center gap-2.5">
                <Briefcase className="h-4 w-4 shrink-0" style={{ color: accent.primary }} aria-hidden="true" />
                <span className="text-[#303741]">{mentor.yearsExperience}+ years experience</span>
              </li>
            )}
            {mentor.languages?.length > 0 && (
              <li className="flex items-start gap-2.5">
                <Globe className="h-4 w-4 shrink-0 mt-0.5" style={{ color: accent.primary }} aria-hidden="true" />
                <span className="text-[#303741]">{mentor.languages.join(' · ')}</span>
              </li>
            )}
          </ul>
        )}

        {/* Share + Approved Social Links */}
        <div className="pt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7E8] bg-white hover:border-[#161B22] px-4 min-h-[38px] text-[12.5px] font-semibold text-[#161B22] transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#123D3B]" aria-hidden="true" />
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
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7E8] bg-white hover:border-[#161B22] px-3.5 min-h-[38px] text-[12.5px] font-semibold text-[#161B22] transition-colors"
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
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7E8] bg-white hover:border-[#161B22] px-3.5 min-h-[38px] text-[12.5px] font-semibold text-[#161B22] transition-colors"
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
