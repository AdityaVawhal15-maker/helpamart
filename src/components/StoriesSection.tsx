import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { ease } from '@/lib/motion'

export interface Story {
  id: string
  label: string
  name: string
  role: string
  quote: string
  problem: string
  turning: string
  outcome: string
  photo: string
  photoAlt: string
  tone: 'ivory' | 'lavender' | 'ink'
}

/**
 * Clearly labeled placeholder stories for design demonstration.
 * No fabricated numerical statistics or fake verified claims.
 */
export const STORIES: Story[] = [
  {
    id: 'ananya',
    label: 'Illustrative Story · Design Preview',
    name: 'Ananya',
    role: 'Early-career communicator & recent graduate',
    quote: 'I did not need another playlist of tutorials. I needed thirty honest minutes with someone a few steps ahead.',
    problem:
      'Too many conflicting options made every decision feel permanent before it even began.',
    turning:
      'One focused conversation broke a vague ambition into three calm, realistic steps.',
    outcome:
      'Stopped second-guessing and moved forward with a clear weekly rhythm.',
    photo: '/images/mentor-ananya.jpg',
    photoAlt: 'Portrait of a learner writing reflections at a sunlit table',
    tone: 'ivory',
  },
  {
    id: 'kabir',
    label: 'Illustrative Story · Design Preview',
    name: 'Kabir',
    role: 'First-time builder & product learner',
    quote: 'Hearing how someone navigated the messy middle removed half the noise in my head.',
    problem:
      'Trying to figure out product validation and positioning in isolation stalled every launch.',
    turning:
      'Speaking with an operator who had made the same mistakes shifted focus from perfection to learning.',
    outcome:
      'Walked away with practical critique and started real conversations with users.',
    photo: '/images/learner-kabir.jpg',
    photoAlt: 'Portrait of a builder taking notes during a mentoring session',
    tone: 'ink',
  },
  {
    id: 'tara',
    label: 'Illustrative Story · Design Preview',
    name: 'Tara',
    role: 'Designer transitioning into leadership',
    quote: 'Sometimes guidance simply helps you trust the judgment you have already built.',
    problem:
      'Imposter syndrome kept holding back portfolio conversations and senior applications.',
    turning:
      'A candid portfolio review reframed years of scattered work into a clear story.',
    outcome:
      'Approached interviews with grounded confidence rather than hesitation.',
    photo: '/images/mentor-tara.jpg',
    photoAlt: 'Portrait of a designer smiling warmly across a wooden desk',
    tone: 'lavender',
  },
]

interface StoriesSectionProps {
  preview?: boolean
}

export default function StoriesSection({ preview = false }: StoriesSectionProps) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })
  const reduce = useReducedMotion()

  const displayedStories = preview ? STORIES.slice(0, 3) : STORIES

  return (
    <section className="bg-ivory py-20 lg:py-28 border-t border-warm-grey">
      <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
        {/* Header */}
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between mb-14 lg:mb-16">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.16em] uppercase text-secondary mb-4">
              <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
              Real People. Real Progress.
            </p>
            <h2 className="text-editorial-lg font-display text-ink">
              Every journey deserves{' '}
              <span className="italic-serif font-normal">a little guidance.</span>
            </h2>
            <p className="mt-4 text-editorial-body text-secondary max-w-xl">
              Illustrative perspectives on how a single conversation turns uncertainty into clarity.
            </p>
          </div>

          <div className="flex flex-col items-start md:items-end gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-warm-grey bg-white px-3.5 py-1.5 text-xs font-medium text-secondary">
              Placeholder design previews · Live stories publish as shared
            </span>
            {preview && (
              <Link
                to="/stories"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:underline"
              >
                Explore all stories <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>

        {/* Asymmetric Editorial Portrait Spread */}
        <div ref={ref} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {displayedStories.map((story, idx) => {
            const isHeroFeature = idx === 0
            const surfaceClasses =
              story.tone === 'ink'
                ? 'bg-ink text-white border-ink'
                : story.tone === 'lavender'
                  ? 'bg-lavender text-ink border-ink/10'
                  : 'bg-white text-ink border-warm-grey'

            return (
              <motion.article
                key={story.id}
                initial={reduce ? false : { opacity: 0, y: 20 }}
                animate={inView ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.65, ease, delay: idx * 0.08 }}
                className={`rounded-3xl border overflow-hidden flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1 ${surfaceClasses} ${
                  isHeroFeature ? 'lg:col-span-5' : idx === 1 ? 'lg:col-span-4' : 'lg:col-span-3'
                }`}
              >
                <div>
                  <div className="aspect-[4/3.6] overflow-hidden bg-warm-grey relative">
                    <img
                      src={story.photo}
                      alt={story.photoAlt}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-top"
                    />
                    <span className="absolute top-3.5 left-3.5 rounded-full bg-white/92 backdrop-blur-sm px-3 py-1 text-[11px] font-semibold text-ink border border-ink/10">
                      {story.label}
                    </span>
                  </div>

                  <div className="p-6 sm:p-7">
                    <blockquote className="font-serif-accent text-[1.45rem] sm:text-[1.6rem] leading-[1.2] tracking-[-0.01em]">
                      &ldquo;{story.quote}&rdquo;
                    </blockquote>
                  </div>
                </div>

                <div
                  className={`px-6 sm:px-7 pb-6 sm:pb-7 pt-4 border-t ${
                    story.tone === 'ink' ? 'border-white/12' : 'border-ink/10'
                  }`}
                >
                  <p className="text-sm font-semibold">{story.name}</p>
                  <p
                    className={`text-xs mt-0.5 ${
                      story.tone === 'ink' ? 'text-white/65' : 'text-secondary'
                    }`}
                  >
                    {story.role}
                  </p>
                  {!preview && (
                    <p
                      className={`mt-3 text-xs leading-relaxed ${
                        story.tone === 'ink' ? 'text-white/75' : 'text-secondary'
                      }`}
                    >
                      {story.outcome}
                    </p>
                  )}
                </div>
              </motion.article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export function FadeIn({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode
  delay?: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })
  const reduce = useReducedMotion()

  return (
    <motion.div
      ref={ref}
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={inView ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.65, ease, delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
