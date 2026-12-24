import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { ease } from '@/lib/motion'
import { GuidanceThread } from './GuidanceThread'
import { QuestionCanvas } from './QuestionCanvas'
import { MentorConnection } from './MentorConnection'
import { ClarityJourney } from './ClarityJourney'
import { IntentExplorer } from './IntentExplorer'
import { GuidanceClosing } from './GuidanceClosing'
import './guidance-journey.css'

/**
 * "IT STARTS WITH A QUESTION" - Signature Homepage Storytelling Section
 * 
 * A scroll-driven narrative experience where a tangled guidance thread untangles
 * as the user scrolls, representing the journey from uncertainty to clarity.
 * 
 * Features:
 * - Scroll-synchronized SVG thread animation
 * - Cinematic typography reveals
 * - Interactive intention explorer
 * - Smooth transitions between chapters
 * - Responsive mobile experience
 * - Accessibility-first implementation
 */
export function GuidanceJourney() {
  const sectionRef = useRef<HTMLElement>(null)
  const reducedMotion = Boolean(useReducedMotion())

  return (
    <section
      ref={sectionRef}
      aria-label="It Starts with a Question – Guidance Journey"
      className="hm-guidance-journey relative overflow-hidden bg-gradient-to-b from-[#F8F7F2] via-[#FCFBF8] to-[#F5F2EA]"
    >
      {/* Soft atmospheric backdrop */}
      <div className="absolute inset-0 opacity-[0.02]" aria-hidden="true">
        <div className="absolute inset-0 bg-[radial-gradient(60%_80%_at_50%_0%,rgba(220,233,213,0.3),transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(50%_60%_at_100%_100%,rgba(201,245,140,0.15),transparent)]" />
      </div>

      <div className="relative z-10">
        {/* Chapter 1: The Questions */}
        <QuestionCanvas />

        {/* Spacer for visual breathing room */}
        <div className="h-16 md:h-24" />

        {/* Chapter 2: The Connection */}
        <MentorConnection />

        {/* Spacer */}
        <div className="h-16 md:h-24" />

        {/* Chapter 3: The Breakthrough */}
        <ClarityJourney />

        {/* Spacer */}
        <div className="h-16 md:h-24" />

        {/* Chapter 4: Interactive Intent Explorer */}
        <IntentExplorer />

        {/* Spacer */}
        <div className="h-12 md:h-16" />

        {/* Final Transition: Into Find a Mentor */}
        <GuidanceClosing />
      </div>
    </section>
  )
}

export default GuidanceJourney
