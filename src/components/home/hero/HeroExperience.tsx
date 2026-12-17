import { useEffect, useState } from 'react'
import { FloatingMentorshipLabels } from './FloatingMentorshipLabels'
import { MentorOverlay, type HeroMentorRecord } from './MentorOverlay'
import type { HeroMotionState } from './useHeroMotion'
import './hero-experience.css'

interface HeroExperienceProps {
  mentors: HeroMentorRecord[]
  motionState: HeroMotionState
}

/**
 * Layer 3–5 composition occupying the right hero column:
 * Subtle curved SVG pathways, continuously floating mentorship labels, understated serif statement,
 * and the crisp full-opacity mentor profile card resting over the background photograph.
 */
export function HeroExperience({ mentors, motionState }: HeroExperienceProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [cardEngaged, setCardEngaged] = useState(false)

  useEffect(() => {
    if (mentors.length > 0 && activeIndex >= mentors.length) {
      setActiveIndex(0)
    }
  }, [mentors.length, activeIndex])

  // Calmly advance across existing homepage mentors when multiple exist
  useEffect(() => {
    if (mentors.length <= 1 || cardEngaged || motionState.isMotionPaused) return
    const timer = window.setInterval(() => {
      setActiveIndex(prev => (prev + 1) % mentors.length)
    }, 9000)
    return () => window.clearInterval(timer)
  }, [mentors.length, cardEngaged, motionState.isMotionPaused])

  return (
    <div className="hm-hero-right-stage flex flex-col justify-between pt-2 lg:pt-0">
      <FloatingMentorshipLabels motionState={motionState} />

      {/* Open window on mobile/tablet so the full 16:9 study photo shows clearly above MentorOverlay */}
      <div className="h-44 sm:h-52 lg:hidden" aria-hidden="true" />

      <MentorOverlay
        mentors={mentors}
        activeIndex={activeIndex}
        onSelectIndex={setActiveIndex}
        showMotionToggle={!motionState.reducedMotion}
        isPaused={motionState.userPaused}
        onTogglePause={motionState.togglePause}
        onCardInteractionChange={setCardEngaged}
      />
    </div>
  )
}
