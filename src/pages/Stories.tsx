import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Compass, Quote, Sparkles } from 'lucide-react'
import { ease, fadeUp, revealViewport } from '@/lib/motion'

interface PreviewScenario {
  id: string
  category: string
  headline: string
  before: string
  conversation: string
  outcome: string
  portrait: string
  portraitAlt: string
  surface: string
}

const PREVIEW_SCENARIOS: PreviewScenario[] = [
  {
    id: 'preview-engineering',
    category: 'Technology & Engineering · Preview Scenario',
    headline: 'From scattered prep to targeted systems practice.',
    before:
      'Spending evenings jumping between dozens of disconnected tutorials without knowing how senior engineers evaluate architectural trade-offs.',
    conversation:
      'A 45-minute 1:1 design review focusing on two real production trade-offs, identifying exactly where clarity broke down under interview timing.',
    outcome:
      'Replaced generic rote prep with focused weekly architecture drills tailored to backend product teams.',
    portrait: '/images/mentor-kavita.jpg',
    portraitAlt: 'Editorial portrait representing an experienced engineering mentor',
    surface: 'bg-white',
  },
  {
    id: 'preview-transition',
    category: 'Career & Growth · Preview Scenario',
    headline: 'Moving from execution into product ownership.',
    before:
      'Strong operational track record, but unsure how to frame transferable skills when applying for product and strategy roles.',
    conversation:
      'Structured storytelling walk-through reframing existing project metrics into user problem statements and clear trade-off narratives.',
    outcome:
      'Built a cohesive two-page case study and clear interview story instead of rewriting a generic resume twenty times.',
    portrait: '/images/learner-kabir.jpg',
    portraitAlt: 'Editorial portrait representing an early-career builder navigating a switch',
    surface: 'bg-lavender',
  },
  {
    id: 'preview-design',
    category: 'Creative & Design · Preview Scenario',
    headline: 'Tightening a design portfolio for senior critique.',
    before:
      'Showing screens and polished mockups without explaining research decisions, constraints, or iterations.',
    conversation:
      'Candid portfolio walk-through restructuring the opening case study around problem framing, rejected concepts, and measurable craft.',
    outcome:
      'Cut slide clutter in half and centered every conversation around clear product reasoning.',
    portrait: '/images/mentor-meera.jpg',
    portraitAlt: 'Editorial portrait representing a creative design leader',
    surface: 'bg-white',
  },
]

export default function Stories() {
  return (
    <main id="main-content" className="min-h-screen bg-ivory pt-10 sm:pt-14 pb-24">
      {/* Editorial Lead */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-6 pb-14">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          transition={{ duration: 0.5, ease }}
          className="max-w-4xl"
        >
          <span className="inline-flex items-center gap-2 rounded-full bg-lavender px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink mb-6">
            Illustrative Journeys · Design Preview
          </span>
          <h1 className="text-editorial-xl text-ink mb-6">
            Sometimes, one conversation{' '}
            <span className="italic-serif font-normal text-lavender-deep">
              changes everything.
            </span>
          </h1>
          <p className="text-editorial-body text-secondary max-w-2xl">
            These illustrative preview scenarios show how one honest conversation turns uncertainty
            into a concrete next step. Real verified mentee stories will appear here as completed
            sessions grow.
          </p>
        </motion.div>
      </section>

      {/* Scenario Spreads */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 space-y-8 pb-20">
        {PREVIEW_SCENARIOS.map((item) => (
          <motion.article
            key={item.id}
            initial="hidden"
            whileInView="visible"
            viewport={revealViewport}
            variants={fadeUp}
            transition={{ duration: 0.45, ease }}
            className={`${item.surface} border border-warm-grey rounded-3xl p-6 sm:p-10 shadow-[var(--shadow-soft)]`}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-4">
                <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-warm-grey">
                  <img
                    src={item.portrait}
                    alt={item.portraitAlt}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              </div>

              <div className="lg:col-span-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full bg-ivory border border-warm-grey px-3.5 py-1 text-xs font-semibold text-ink">
                    {item.category}
                  </span>
                </div>

                <h2 className="text-display-lg text-ink">{item.headline}</h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
                  <div className="rounded-2xl bg-ivory/90 border border-warm-grey p-5">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-secondary mb-2">
                      Before
                    </p>
                    <p className="text-sm text-ink/85 leading-relaxed">{item.before}</p>
                  </div>
                  <div className="rounded-2xl bg-ink text-white p-5">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-lime mb-2">
                      1:1 Conversation
                    </p>
                    <p className="text-sm text-white/85 leading-relaxed">{item.conversation}</p>
                  </div>
                  <div className="rounded-2xl bg-lime/55 border border-ink/15 p-5">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink mb-2">
                      Next Step
                    </p>
                    <p className="text-sm text-ink leading-relaxed font-medium">{item.outcome}</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.article>
        ))}
      </section>

      {/* Editorial Quote + CTA */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="bg-ink text-white rounded-3xl p-8 sm:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-5">
            <Quote className="w-8 h-8 text-lime" />
            <blockquote className="text-display-lg text-white">
              &ldquo;You don&apos;t have to figure it all out alone — start with someone who has
              already faced the question in front of you.&rdquo;
            </blockquote>
          </div>
          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3 lg:items-end">
            <Link to="/find-mentor" className="btn-lime w-full sm:w-auto">
              <Compass className="w-4 h-4" />
              Find a Mentor
            </Link>
            <Link
              to="/become-a-mentor"
              className="btn-outline !border-white/25 !text-white hover:!bg-white/10 w-full sm:w-auto"
            >
              <Sparkles className="w-4 h-4 text-lime" />
              Become a Mentor
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
