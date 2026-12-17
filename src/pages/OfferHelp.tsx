import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  Layers,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { ease, fadeUp, revealViewport } from '@/lib/motion'

const BENEFITS = [
  {
    icon: Layers,
    title: 'Define your own services',
    text: 'Host quick intro calls, 45-minute deep dives, portfolio reviews, or architecture critiques tailored to your schedule.',
  },
  {
    icon: Calendar,
    title: 'Control your weekly hours',
    text: 'Open only the days and hours that fit your calendar, and pause availability anytime in one click.',
  },
  {
    icon: Users,
    title: 'Reach people who need your path',
    text: 'Learners find you by topic, spoken language, and relevant experience — not noisy social algorithms.',
  },
  {
    icon: ShieldCheck,
    title: 'Earn and build your presence',
    text: 'Configure paid follow-up sessions transparently while sharing practical knowledge from your field.',
  },
]

export default function OfferHelp() {
  return (
    <main id="main-content" className="min-h-screen bg-ink text-white pt-10 sm:pt-14 pb-24">
      {/* Contrast Mentor Hero */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-6 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            transition={{ duration: 0.5, ease }}
            className="lg:col-span-7 space-y-6"
          >
            <span className="inline-flex items-center rounded-full bg-lime px-4 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-ink">
              Mentor Program
            </span>
            <h1 className="text-editorial-xl text-white">
              Your experience could{' '}
              <span className="italic-serif font-normal text-lime">
                change someone&apos;s future.
              </span>
            </h1>
            <p className="text-editorial-body text-white/75 max-w-2xl">
              You&apos;ve learned, built, achieved and overcome challenges. Share what you know and
              help someone take their next step with confidence.
            </p>
            <div className="pt-2 flex flex-wrap gap-3.5">
              <Link to="/become-a-mentor" className="btn-lime">
                Become a Mentor
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/how-it-works"
                className="btn-outline !border-white/25 !text-white hover:!bg-white/10"
              >
                See how it works
              </Link>
            </div>
          </motion.div>

          {/* Editorial Mentor Portrait + Preview UI */}
          <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            transition={{ duration: 0.55, delay: 0.1, ease }}
            className="lg:col-span-5"
          >
            <div className="relative rounded-3xl overflow-hidden border border-white/15 bg-ink-soft">
              <div className="aspect-[4/5] overflow-hidden">
                <img
                  src="/home-hero-portrait.jpg"
                  alt="Mentor smiling warmly in natural studio lighting"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="p-6 bg-white text-ink">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold uppercase tracking-[0.14em] text-secondary">
                    Profile Layout · Design Preview
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-lavender px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                    Sample card
                  </span>
                </div>
                <p className="font-display font-bold text-lg text-ink">
                  Ananya Sen &middot; Product &amp; Design Mentor
                </p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-secondary mt-2">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> 30–45 min sessions
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5" /> English, Bengali
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Benefits Band on Warm Ivory */}
      <section className="bg-ivory text-ink py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-2">
                Built around mentors
              </p>
              <h2 className="text-editorial-lg text-ink">
                Simple onboarding. Complete control.
              </h2>
            </div>
            <Link to="/become-a-mentor" className="btn-ink">
              Start mentor onboarding
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {BENEFITS.map((b) => {
              const Icon = b.icon
              return (
                <motion.div
                  key={b.title}
                  initial="hidden"
                  whileInView="visible"
                  viewport={revealViewport}
                  variants={fadeUp}
                  transition={{ duration: 0.4, ease }}
                  className="bg-white border border-warm-grey rounded-3xl p-7 flex flex-col justify-between"
                >
                  <div>
                    <div className="w-11 h-11 rounded-2xl bg-lavender text-ink flex items-center justify-center mb-5">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-card-title text-ink mb-2.5">{b.title}</h3>
                  </div>
                  <p className="text-sm text-secondary leading-relaxed">{b.text}</p>
                </motion.div>
              )
            })}
          </div>

          {/* 4-Step Overview Bar */}
          <div className="mt-14 bg-white border border-warm-grey rounded-3xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-lavender-deep">
                5-minute onboarding flow
              </p>
              <h3 className="text-display-md text-ink">
                Basic Info &rarr; Expertise &rarr; Services &rarr; Preview &rarr; Submit
              </h3>
              <p className="text-sm sm:text-base text-secondary">
                Preview your public mentor profile live before submitting — edit anytime from your
                Mentor Dashboard.
              </p>
            </div>
            <ul className="space-y-2 text-sm text-ink shrink-0">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-lavender-deep shrink-0" />
                <span>Real expertise over inflated claims</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-lavender-deep shrink-0" />
                <span>Free to join as a mentor</span>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  )
}
