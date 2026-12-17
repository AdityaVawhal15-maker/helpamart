import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  CalendarCheck,
  Compass,
  FileCheck2,
  MessageSquareText,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react'
import { ease, fadeUp, revealViewport } from '@/lib/motion'
import { FaqAccordion, type FaqItem } from '@/components/FaqAccordion'

const MENTEE_STEPS = [
  {
    step: '01',
    icon: Compass,
    title: 'Tell us what you need',
    description:
      'Start with your question or milestone — career switch, engineering systems, AI & data, business launch, exams, design, or communication.',
  },
  {
    step: '02',
    icon: Search,
    title: 'Explore relevant mentors',
    description:
      'Filter by domain, spoken language, and availability without endless clutter or noisy rankings.',
  },
  {
    step: '03',
    icon: UserCheck,
    title: 'Review profiles and expertise',
    description:
      'Read transparent backgrounds, credentials, configured service formats, and session durations before you commit.',
  },
  {
    step: '04',
    icon: CalendarCheck,
    title: 'Select an available session',
    description:
      'Choose a day and slot that fits your calendar and share a concise note so your mentor comes prepared.',
  },
  {
    step: '05',
    icon: FileCheck2,
    title: 'Complete booking and payment',
    description:
      'Your first introductory session with a mentor is ₹0. If a session fee applies, transparent pricing is shown upfront.',
  },
  {
    step: '06',
    icon: MessageSquareText,
    title: 'Join and act with clarity',
    description:
      'Receive booking confirmation and meeting details automatically — step into the call focused on real decisions.',
  },
]

const PHOTO_CHAPTERS = [
  {
    image: '/home-how-01.jpg',
    alt: 'Focused mentor preparing guidance notes at a warm wooden desk',
    tag: 'Preparation',
    title: 'Focused questions, grounded answers.',
    text: 'Before the call begins, your context note ensures you spend zero minutes explaining basics and all session time solving what matters.',
  },
  {
    image: '/home-how-02.jpg',
    alt: 'Two people engaged in an attentive one-on-one conversation',
    tag: '1:1 Conversation',
    title: 'Someone who has already walked the road.',
    text: 'Candid feedback on portfolios, product roadmaps, technical architecture, or crucial choices — direct from experience.',
  },
  {
    image: '/home-how-03.jpg',
    alt: 'Peer and mentor discussion with notebooks open',
    tag: 'Momentum',
    title: 'Walk away knowing your next step.',
    text: 'Replace weeks of overthinking with concrete actions you can start the very same evening.',
  },
]

const HOW_FAQ: FaqItem[] = [
  {
    question: 'Do I need to commit to an ongoing subscription?',
    answer:
      'No. You book individual 1:1 sessions when you need clarity. If you want a structured 30-day cadence, you can optionally explore Udaan 30.',
  },
  {
    question: 'Can I speak with mentors in my preferred language?',
    answer:
      'Yes. Mentors list the languages they speak on their profiles, and you can select your preferred session language during booking.',
  },
  {
    question: 'How long does it take to publish a mentor profile?',
    answer:
      'The guided Become a Mentor flow walks through basics, expertise, services, availability, and preview in five focused steps.',
  },
]

export default function HowItWorks() {
  return (
    <main id="main-content" className="min-h-screen bg-ivory pt-10 sm:pt-14 pb-24">
      {/* Editorial Hero */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-6 pb-16">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          transition={{ duration: 0.5, ease }}
          className="max-w-4xl"
        >
          <span className="inline-flex items-center gap-2 rounded-full bg-lavender px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink mb-6">
            How Helpamart Works
          </span>
          <h1 className="text-editorial-xl text-ink mb-6">
            From your first question to{' '}
            <span className="italic-serif font-normal text-lavender-deep">
              confident momentum.
            </span>
          </h1>
          <p className="text-editorial-body text-secondary max-w-2xl">
            No complex intake queues or vague promises. Every part of Helpamart is built to turn an
            important question into a useful 1:1 conversation.
          </p>
        </motion.div>
      </section>

      {/* Six-Step Mentee Journey */}
      <section className="bg-white border-y border-warm-grey py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-2">
                Finding a mentor
              </p>
              <h2 className="text-editorial-lg text-ink">Six clear steps from search to call.</h2>
            </div>
            <Link to="/find-mentor" className="btn-ink">
              Find a Mentor
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {MENTEE_STEPS.map((item) => {
              const Icon = item.icon
              return (
                <motion.div
                  key={item.step}
                  initial="hidden"
                  whileInView="visible"
                  viewport={revealViewport}
                  variants={fadeUp}
                  transition={{ duration: 0.4, ease }}
                  className="rounded-3xl bg-ivory border border-warm-grey p-7 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-ink text-white">
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-bold tracking-[0.18em] text-secondary">
                        STEP {item.step}
                      </span>
                    </div>
                    <h3 className="text-card-title text-ink mb-2.5">{item.title}</h3>
                  </div>
                  <p className="text-sm sm:text-base text-secondary leading-relaxed">
                    {item.description}
                  </p>
                </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Human Photography Chapters */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-2">
            Inside a session
          </p>
          <h2 className="text-editorial-lg text-ink">Designed for meaningful human exchange.</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
          {PHOTO_CHAPTERS.map((chapter) => (
            <article
              key={chapter.tag}
              className="bg-white border border-warm-grey rounded-3xl overflow-hidden flex flex-col shadow-[var(--shadow-soft)]"
            >
              <div className="aspect-[4/3] overflow-hidden bg-warm-grey">
                <img
                  src={chapter.image}
                  alt={chapter.alt}
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div className="p-7 flex-1 flex flex-col justify-between">
                <div>
                  <span className="inline-flex items-center rounded-full bg-lime px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-ink mb-4">
                    {chapter.tag}
                  </span>
                  <h3 className="text-card-title text-ink mb-2.5">{chapter.title}</h3>
                </div>
                <p className="text-sm sm:text-base text-secondary leading-relaxed">{chapter.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Dual Role Split: Become a Mentor & Udaan 30 */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-ink text-white rounded-3xl p-8 sm:p-11 flex flex-col justify-between">
            <div className="space-y-4">
              <span className="inline-flex items-center rounded-full bg-white/12 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-white">
                For Mentors
              </span>
              <h2 className="text-display-lg text-white">
                Share what you&apos;ve learned on your own schedule.
              </h2>
              <p className="text-white/75 text-base leading-relaxed">
                Set up your headline, expertise domains, services, session lengths, pricing, and
                weekly availability in five straightforward steps.
              </p>
            </div>
            <div className="pt-8">
              <Link to="/become-a-mentor" className="btn-lime">
                Become a Mentor
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="bg-lavender border border-lavender-deep/15 rounded-3xl p-8 sm:p-11 flex flex-col justify-between">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-white">
                <Sparkles className="w-3.5 h-3.5 text-lime" />
                Udaan 30
              </span>
              <h2 className="text-display-lg text-ink">
                Need a focused 30-day structure instead?
              </h2>
              <p className="text-ink/80 text-base leading-relaxed">
                Explore weekly milestones across career transitions, software &amp; AI foundations,
                communication skills, startups, exams, and design.
              </p>
            </div>
            <div className="pt-8">
              <Link to="/udaan-30" className="btn-ink">
                Explore Udaan 30
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-4xl mx-auto px-5 sm:px-8">
        <h2 id="how-faq-heading" className="text-display-lg text-ink mb-6">
          Common questions
        </h2>
        <div className="bg-white border border-warm-grey rounded-3xl p-6 sm:p-8 shadow-[var(--shadow-soft)]">
          <FaqAccordion headingId="how-faq-heading" items={HOW_FAQ} />
        </div>
      </section>
    </main>
  )
}
