import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react'
import { ease, fadeUp } from '@/lib/motion'
import { FaqAccordion, type FaqItem } from '@/components/FaqAccordion'

const PRICING_FAQ: FaqItem[] = [
  {
    question: 'How is 1:1 mentorship pricing decided?',
    answer:
      'Every mentor sets their own transparent INR session pricing based on duration and format. You always see the exact fee on the mentor profile before selecting a time slot.',
  },
  {
    question: 'Are there monthly membership fees or hidden platform charges?',
    answer:
      'No subscriptions required. You only pay when booking a 1:1 mentorship session (mentor-defined INR pricing shown upfront) or enrolling in Udaan 30 (one-time ₹399 enrollment).',
  },
  {
    question: 'Does it cost anything to join Helpamart as a mentor?',
    answer:
      'Creating and submitting a mentor profile on Helpamart is completely free. You control your session services, durations, and pricing under our transparent 70% mentor / 30% Helpamart revenue split.',
  },
]

export default function Pricing() {
  return (
    <main id="main-content" className="min-h-screen bg-ivory pt-10 sm:pt-14 pb-24">
      {/* Editorial Header */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-6 pb-14">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          transition={{ duration: 0.5, ease }}
          className="max-w-3xl"
        >
          <span className="inline-flex items-center rounded-full bg-lime px-4 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-ink mb-6">
            Transparent Pricing
          </span>
          <h1 className="text-editorial-xl text-ink mb-5">
            Clear pricing.{' '}
            <span className="italic-serif font-normal text-lavender-deep">
              Built around your goals.
            </span>
          </h1>
          <p className="text-editorial-body text-secondary max-w-2xl">
            No lock-in retainers or surprise subscriptions. Choose personalized 1:1 sessions with
            mentor-defined pricing, or join a structured 30-day Udaan sprint.
          </p>
        </motion.div>
      </section>

      {/* Two Differentiated Offerings */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* Offering 1 — Personalized 1:1 Mentorship */}
          <div className="bg-ink text-white rounded-3xl p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center rounded-full bg-lime px-3.5 py-1 text-xs font-bold uppercase tracking-[0.14em] text-ink mb-6">
                1:1 Mentorship
              </span>
              <p className="text-4xl sm:text-5xl font-display font-bold tracking-tight text-white mb-3">
                Mentor-set pricing
              </p>
              <h2 className="text-card-title text-white mb-3">Personalized 1:1 Mentorship</h2>
              <p className="text-white/75 text-sm sm:text-base leading-relaxed mb-7">
                Choose the right mentor for your goals, with transparent session pricing defined by
                each mentor.
              </p>
              <ul className="space-y-3 text-sm text-white/85">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-lime shrink-0 mt-0.5" />
                  <span>Personalized one-to-one mentorship</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-lime shrink-0 mt-0.5" />
                  <span>Mentor-defined session pricing</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-lime shrink-0 mt-0.5" />
                  <span>Flexible session formats</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-lime shrink-0 mt-0.5" />
                  <span>Transparent fees before booking</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-lime shrink-0 mt-0.5" />
                  <span>No recurring subscription commitments</span>
                </li>
              </ul>
            </div>
            <div className="pt-9">
              <Link to="/find-mentor" className="btn-lime w-full justify-center">
                Find your mentor
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Offering 2 — Udaan 30 */}
          <div className="bg-lavender border border-lavender-deep/15 rounded-3xl p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1 text-xs font-bold uppercase tracking-[0.14em] text-white mb-6">
                <Sparkles className="w-3.5 h-3.5 text-lime" />
                Udaan 30
              </span>
              <p className="text-5xl sm:text-6xl font-display font-bold tracking-tight text-ink mb-3 tabular-nums">
                ₹399
              </p>
              <h2 className="text-card-title text-ink mb-3">One meaningful goal. Thirty purposeful days.</h2>
              <p className="text-ink/80 text-sm sm:text-base leading-relaxed mb-7">
                A focused 30-day direction designed around clarity, accountability, and real
                forward momentum — including your own custom direction.
              </p>
              <ul className="space-y-3 text-sm text-ink/85">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-ink shrink-0 mt-0.5" />
                  <span>Structured 30-day roadmap</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-ink shrink-0 mt-0.5" />
                  <span>Multiple focus directions</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-ink shrink-0 mt-0.5" />
                  <span>Personalized goal selection</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-ink shrink-0 mt-0.5" />
                  <span>Guidance and accountability</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-ink shrink-0 mt-0.5" />
                  <span>A custom direction for individual ambitions</span>
                </li>
              </ul>
            </div>
            <div className="pt-9">
              <Link to="/udaan-30" className="btn-ink w-full justify-center">
                Explore Udaan 30
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Mentor Fee Note */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 pb-16">
        <div className="bg-white border border-warm-grey rounded-3xl p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-secondary mb-2">
              For Mentors
            </p>
            <h2 className="text-card-title text-ink mb-2">
              Joining Helpamart as a mentor is free.
            </h2>
            <p className="text-sm sm:text-base text-secondary leading-relaxed">
              Submit your profile, set your own session formats and INR pricing, and receive 70% of
              applicable mentorship session revenue.
            </p>
          </div>
          <Link to="/become-a-mentor" className="btn-ink shrink-0">
            Become a Mentor
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Pricing FAQ */}
      <section className="max-w-4xl mx-auto px-5 sm:px-8">
        <h2 id="pricing-faq-heading" className="text-display-lg text-ink mb-6">
          Pricing questions
        </h2>
        <div className="bg-white border border-warm-grey rounded-3xl p-6 sm:p-8 shadow-[var(--shadow-soft)]">
          <FaqAccordion headingId="pricing-faq-heading" items={PRICING_FAQ} />
        </div>
      </section>
    </main>
  )
}
