import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Compass, HeartHandshake, ShieldCheck, Sparkles } from 'lucide-react'
import { ease, fadeUp, revealViewport } from '@/lib/motion'

const PRINCIPLES = [
  {
    icon: HeartHandshake,
    tag: 'Human-first',
    title: 'Real conversations, never scripted playbooks.',
    description:
      'Every milestone — a first job interview, a career switch, launching a business, or preparing for an exam — carries nuances no search result can answer for you.',
    surface: 'bg-white',
  },
  {
    icon: ShieldCheck,
    tag: 'Honest profiles',
    title: 'Credibility earned in practice, shown transparently.',
    description:
      'We only display verification badges, session pricing, and ratings when they reflect real mentor activity and published profile checks — never inflated claims.',
    surface: 'bg-lavender',
  },
  {
    icon: Compass,
    tag: 'Accessible by design',
    title: 'Built for first-generation learners and seasoned builders alike.',
    description:
      'From regional-language guidance to structured 30-day Udaan 30 pathways, Helpamart keeps mentorship practical, respectful, and within reach.',
    surface: 'bg-lime',
  },
]

export default function About() {
  return (
    <main id="main-content" className="min-h-screen bg-ivory pt-10 sm:pt-14 pb-24">
      {/* Editorial Header */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-6 pb-16">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          transition={{ duration: 0.55, ease }}
          className="max-w-4xl"
        >
          <span className="inline-flex items-center gap-2 rounded-full bg-lavender px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink mb-6">
            About Helpamart
          </span>
          <h1 className="text-editorial-xl text-ink mb-6">
            One thoughtful conversation can{' '}
            <span className="italic-serif font-normal text-lavender-deep">
              change the direction
            </span>{' '}
            of someone&apos;s year.
          </h1>
          <p className="text-editorial-body text-secondary max-w-2xl">
            Helpamart connects people seeking clarity in careers, technology, business, education,
            and creative craft with experienced practitioners generous enough to share what they know.
          </p>
        </motion.div>
      </section>

      {/* Human Photography Spread */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center bg-white border border-warm-grey rounded-3xl p-6 sm:p-10 lg:p-12 shadow-[var(--shadow-soft)]">
          <div className="lg:col-span-7 overflow-hidden rounded-2xl aspect-[16/10] bg-warm-grey">
            <img
              src="/home-how-02.jpg"
              alt="Two people engaged in an attentive one-on-one mentorship conversation"
              className="w-full h-full object-cover object-center"
            />
          </div>
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-secondary">
              Why we built Helpamart
            </p>
            <h2 className="text-display-lg text-ink">
              Access shouldn&apos;t depend on who happens to be in your family network.
            </h2>
            <p className="text-base text-secondary leading-relaxed">
              Too many capable people lose months guessing what hiring managers look for, how to
              structure a venture, or how to prepare for competitive milestones — simply because they
              never met someone two steps ahead.
            </p>
            <p className="text-base text-secondary leading-relaxed">
              Helpamart bridges that distance directly: clear profiles, practical 1:1 sessions,
              regional language comfort, and purposeful mentorship cohorts under Udaan 30.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link to="/find-mentor" className="btn-ink">
                Find a Mentor
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/become-a-mentor" className="btn-outline">
                Become a Mentor
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Three Pillars */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pb-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-2">
              How we operate
            </p>
            <h2 className="text-editorial-lg text-ink">Built around clarity and trust.</h2>
          </div>
          <Link to="/how-it-works" className="text-sm font-semibold text-ink underline underline-offset-4 hover:text-lavender-deep">
            See how sessions work
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PRINCIPLES.map((item) => {
            const Icon = item.icon
            return (
              <motion.article
                key={item.title}
                initial="hidden"
                whileInView="visible"
                viewport={revealViewport}
                variants={fadeUp}
                transition={{ duration: 0.45, ease }}
                className={`${item.surface} border border-warm-grey rounded-3xl p-8 flex flex-col justify-between`}
              >
                <div>
                  <div className="w-11 h-11 rounded-2xl bg-ink text-white flex items-center justify-center mb-6">
                    <Icon className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-secondary mb-3">
                    {item.tag}
                  </p>
                  <h3 className="text-card-title text-ink mb-3">{item.title}</h3>
                </div>
                <p className="text-sm sm:text-base text-ink/80 leading-relaxed">
                  {item.description}
                </p>
              </motion.article>
            )
          })}
        </div>
      </section>

      {/* Udaan 30 Highlight Banner */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="bg-ink text-white rounded-3xl p-8 sm:p-12 lg:p-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-lime px-3.5 py-1 text-xs font-bold uppercase tracking-[0.14em] text-ink">
              <Sparkles className="w-3.5 h-3.5" />
              Udaan 30 Initiative
            </span>
            <h2 className="text-display-lg text-white">
              Structured 30-day direction for focused breakthroughs.
            </h2>
            <p className="text-white/75 text-base sm:text-lg max-w-2xl leading-relaxed">
              Alongside 1:1 mentor discovery, Udaan 30 gives ambitious learners across India a
              clear 30-day structure across career, technology, design, and entrepreneurship tracks.
            </p>
          </div>
          <div className="lg:col-span-4 flex lg:justify-end">
            <Link to="/udaan-30" className="btn-lime">
              Explore Udaan 30
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
