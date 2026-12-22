import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react'
import { ease, fadeUp } from '@/lib/motion'
import { FaqAccordion, type FaqItem } from '@/components/FaqAccordion'

const PRICING_FAQ: FaqItem[] = [
  {
    question: 'How is 1:1 mentorship pricing decided?',
    answer:
      'Each mentor sets transparent INR pricing for their own sessions based on duration and format. You always see the exact fee on the mentor profile before selecting a time slot.',
  },
  {
    question: 'Are there monthly membership fees or hidden platform charges?',
    answer:
      'No subscriptions required. You only pay when booking a 1:1 mentorship session (mentor-configured INR pricing shown clearly before checkout) or enrolling in Udaan 30.',
  },
  {
    question: 'Does it cost anything to join Helpamart as a mentor?',
    answer:
      'Creating and submitting a mentor profile on Helpamart is completely free. You decide which session services, durations, and pricing tiers to offer.',
  },
]

export default function Pricing() {
  return (
    <main id="main-content" className="min-h-screen bg-ivory pt-10 sm:pt-14 pb-24">
      {/* Editorial Header */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-14">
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
            Pay per session.{' '}
            <span className="italic-serif font-normal text-lavender-deep">
              Always clear upfront.
            </span>
          </h1>
          <p className="text-editorial-body text-secondary max-w-2xl">
            No lock-in retainers or surprise subscriptions. Each mentor configures straightforward INR
            pricing for their 1:1 sessions, visible before you book.
          </p>
        </motion.div>
      </section>

      {/* Main Comparison Block */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {/* Card 1: Mentor-Configured 1:1 */}
          <div className="bg-ink text-white rounded-3xl p-8 sm:p-9 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center rounded-full bg-lime px-3.5 py-1 text-xs font-bold uppercase tracking-[0.14em] text-ink mb-6">
                1:1 Mentorship
              </span>
              <p className="text-4xl sm:text-5xl font-display font-bold tracking-tight text-white mb-3">
                Mentor-set
              </p>
              <h2 className="text-card-title text-white mb-3">Tailored Session Formats</h2>
              <p className="text-white/75 text-sm sm:text-base leading-relaxed mb-6">
                Explore mentors across domains with transparent INR fees tailored to each session
                length, portfolio critique, or interview simulation.
              </p>
              <ul className="space-y-3 text-sm text-white/85">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-lime shrink-0 mt-0.5" />
                  <span>Direct 1:1 call + Google Meet link</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-lime shrink-0 mt-0.5" />
                  <span>Zero subscriptions or platform retainers</span>
                </li>
              </ul>
            </div>
            <div className="pt-8">
              <Link to="/find-mentor" className="btn-lime w-full">
                Find a Mentor
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Card 2: Accessible Follow-up & 1:1 Sessions */}
          <div className="bg-white border border-warm-grey rounded-3xl p-8 sm:p-9 flex flex-col justify-between shadow-[var(--shadow-soft)]">
            <div>
              <span className="inline-flex items-center rounded-full bg-lavender px-3.5 py-1 text-xs font-bold uppercase tracking-[0.14em] text-ink mb-6">
                Pay-Per-Session
              </span>
              <p className="text-5xl sm:text-6xl font-display font-bold tracking-tight text-ink mb-3">
                ₹99+
              </p>
              <h2 className="text-card-title text-ink mb-3">Focused Guidance</h2>
              <p className="text-secondary text-sm sm:text-base leading-relaxed mb-6">
                Book individual 1:1 conversations, mock interviews, portfolio reviews, or strategy
                sessions without recurring commitments.
              </p>
              <ul className="space-y-3 text-sm text-ink/80">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-lavender-deep shrink-0 mt-0.5" />
                  <span>Clear pricing shown before booking</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-lavender-deep shrink-0 mt-0.5" />
                  <span>Zero recurring subscription fees</span>
                </li>
              </ul>
            </div>
            <div className="pt-8">
              <Link to="/how-it-works" className="btn-outline w-full">
                See how booking works
              </Link>
            </div>
          </div>

          {/* Card 3: Udaan 30 */}
          <div className="bg-lavender border border-lavender-deep/15 rounded-3xl p-8 sm:p-9 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1 text-xs font-bold uppercase tracking-[0.14em] text-white mb-6">
                <Sparkles className="w-3.5 h-3.5 text-lime" />
                Udaan 30 Cohort
              </span>
              <p className="text-5xl sm:text-6xl font-display font-bold tracking-tight text-ink mb-3">
                ₹149
              </p>
              <h2 className="text-card-title text-ink mb-3">30-Day Structured Sprint</h2>
              <p className="text-ink/80 text-sm sm:text-base leading-relaxed mb-6">
                A dedicated four-week track pairing curated milestones, mentor check-ins, and
                accountability across six focus tracks.
              </p>
              <ul className="space-y-3 text-sm text-ink/85">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-ink shrink-0 mt-0.5" />
                  <span>Week-by-week guided roadmap</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-ink shrink-0 mt-0.5" />
                  <span>Designed for students &amp; professionals</span>
                </li>
              </ul>
            </div>
            <div className="pt-8">
              <Link to="/udaan-30" className="btn-ink w-full">
                Explore Udaan 30
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Mentor Fee Note */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pb-16">
        <div className="bg-white border border-warm-grey rounded-3xl p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-secondary mb-2">
              For Mentors
            </p>
            <h2 className="text-card-title text-ink mb-2">
              Joining Helpamart as a mentor is free.
            </h2>
            <p className="text-sm sm:text-base text-secondary leading-relaxed">
              Publish your profile, configure your own session formats and availability, and host
              conversations without any upfront platform fee.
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
