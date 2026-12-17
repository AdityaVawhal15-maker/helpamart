import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { FaqAccordion, type FaqItem } from '@/components/FaqAccordion'

interface FaqGroup {
  id: string
  badge: string
  title: string
  items: FaqItem[]
}

const FAQ_GROUPS: FaqGroup[] = [
  {
    id: 'finding-mentors',
    badge: 'Find a Mentor',
    title: 'Discovering & booking sessions',
    items: [
      {
        question: 'How do I choose the right mentor on Helpamart?',
        answer:
          'Start with what you need guidance on — careers, engineering, AI, business, competitive exams, design, or communication. Open profiles to inspect real background, languages spoken, configured services, and availability before picking a time slot.',
      },
      {
        question: 'Are ratings or reviews always shown on mentor profiles?',
        answer:
          'Ratings and reviews only appear once a mentor has completed sessions and real feedback has been recorded. New mentors and demonstration preview cards will never show fabricated scores.',
      },
      {
        question: 'What happens after I select a time slot?',
        answer:
          'You review the session details, enter a short context note on what you want to discuss, confirm your booking (with payment only when a session fee applies), and receive meeting details for your call.',
      },
    ],
  },
  {
    id: 'becoming-mentor',
    badge: 'Become a Mentor',
    title: 'Joining Helpamart as a mentor',
    items: [
      {
        question: 'Who can become a mentor on Helpamart?',
        answer:
          'Working professionals, domain specialists, founders, educators, creatives, and experienced students who have navigated real milestones and can offer practical, honest guidance.',
      },
      {
        question: 'How does mentor profile review and verification work?',
        answer:
          'You complete the 5-step guided onboarding — profile basics, expertise & languages, services & availability, preview, and submission. Verification status is granted only after profile details are checked and published.',
      },
      {
        question: 'Do I control my own pricing and weekly availability?',
        answer:
          'Yes. You configure your session titles, formats, durations, pricing, and recurring availability hours from Become a Mentor and your Mentor Dashboard.',
      },
    ],
  },
  {
    id: 'udaan-30',
    badge: 'Udaan 30',
    title: 'About the Udaan 30 program',
    items: [
      {
        question: 'What makes Udaan 30 different from a single one-off call?',
        answer:
          'Udaan 30 organizes momentum into four structured weeks across career switching, AI & software readiness, founder journeys, communication confidence, exam clarity, and creative portfolios.',
      },
      {
        question: 'Do I need prior experience to explore Udaan 30?',
        answer:
          'No. Tracks are designed for ambitious students, early-career builders, and professionals making deliberate transitions across India.',
      },
    ],
  },
  {
    id: 'payments-privacy',
    badge: 'Payments & Privacy',
    title: 'Pricing, cancellations & data protection',
    items: [
      {
        question: 'How is pricing displayed before I book?',
        answer:
          'Session fees are clearly displayed on a mentor’s profile only when configured by the mentor, and your final breakdown is shown before payment checkout.',
      },
      {
        question: 'How does Helpamart protect my personal information?',
        answer:
          'Your account details, booking notes, and authentication credentials are used solely to coordinate mentorship sessions. Review our Privacy Policy for full details or reach out anytime via Contact.',
      },
    ],
  },
]

export default function HelpSupport() {
  return (
    <main id="main-content" className="min-h-screen bg-ivory pt-10 sm:pt-14 pb-24">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 pt-6">
        {/* Header */}
        <div className="mb-12">
          <span className="inline-flex items-center gap-2 rounded-full bg-lavender px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink mb-5">
            Help &amp; Support
          </span>
          <h1 className="text-editorial-xl text-ink mb-4">
            Clear answers, no jargon.
          </h1>
          <p className="text-editorial-body text-secondary max-w-2xl">
            Everything you need to know about discovering mentors, hosting sessions, joining Udaan
            30, and managing your account.
          </p>

          {/* Topic jump pills */}
          <nav aria-label="Help topics" className="flex flex-wrap gap-2 mt-7">
            {FAQ_GROUPS.map((group) => (
              <a
                key={group.id}
                href={`#${group.id}`}
                className="pill"
              >
                {group.badge}
              </a>
            ))}
          </nav>
        </div>

        {/* Categorized Native <details> Accordions */}
        <div className="space-y-12">
          {FAQ_GROUPS.map((group) => (
            <section
              key={group.id}
              id={group.id}
              className="bg-white border border-warm-grey rounded-3xl p-6 sm:p-8 shadow-[var(--shadow-soft)]"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-secondary mb-1.5">
                {group.badge}
              </p>
              <h2 id={`${group.id}-heading`} className="text-display-md text-ink mb-6">
                {group.title}
              </h2>
              <FaqAccordion
                headingId={`${group.id}-heading`}
                items={group.items}
              />
            </section>
          ))}
        </div>

        {/* Still need help CTA */}
        <div className="mt-14 bg-ink text-white rounded-3xl p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h2 className="text-card-title text-white mb-2">Still have a question?</h2>
            <p className="text-sm sm:text-base text-white/75">
              Reach out to our team directly and we&apos;ll help you sort it out.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/contact" className="btn-lime">
              Contact support
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}
