import { Link } from 'react-router-dom'
import { ArrowUpRight, Instagram, Linkedin, Twitter } from 'lucide-react'
import { HelpamartLogo } from './HelpamartLogo'

const PLATFORM_LINKS = [
  { label: 'Find a Mentor', to: '/find-mentor' },
  { label: 'Become a Mentor', to: '/become-a-mentor' },
  { label: 'Udaan 30', to: '/udaan-30' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'Pricing', to: '/pricing' },
]

const DISCOVER_LINKS = [
  { label: 'About', to: '/about' },
  { label: 'Careers', to: '/careers' },
  { label: 'Stories', to: '/stories' },
  { label: 'Community', to: '/community' },
  { label: 'Contact', to: '/contact' },
]

const SUPPORT_LINKS = [
  { label: 'Help and Support', to: '/help' },
  { label: 'Terms and Conditions', to: '/terms' },
  { label: 'Privacy Policy', to: '/privacy' },
]

export default function Footer() {
  return (
    <footer className="bg-ink text-white border-t border-white/10">
      <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10 pt-16 pb-10 lg:pt-20 lg:pb-12">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10 pb-14 border-b border-white/10">
          {/* Brand Column */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-8">
            <div>
              <Link to="/" aria-label="Helpamart home" className="inline-block">
                <HelpamartLogo tone="light" size="lg" />
              </Link>
              <p className="mt-5 max-w-sm text-[0.9375rem] leading-relaxed text-white/70">
                Helpamart is a human-first mentorship platform connecting people who need
                clarity and guidance with experienced mentors ready to share what they have learned.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Helpamart on X (Twitter)"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/75 hover:border-lime hover:text-lime transition-colors"
              >
                <Twitter className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Helpamart on LinkedIn"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/75 hover:border-lime hover:text-lime transition-colors"
              >
                <Linkedin className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Helpamart on Instagram"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/75 hover:border-lime hover:text-lime transition-colors"
              >
                <Instagram className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Navigation Columns */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-lime mb-5">
                Mentorship
              </p>
              <ul className="space-y-3">
                {PLATFORM_LINKS.map(item => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="text-sm text-white/75 hover:text-white transition-colors inline-flex items-center gap-1"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-lavender mb-5">
                Platform
              </p>
              <ul className="space-y-3">
                {DISCOVER_LINKS.map(item => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="text-sm text-white/75 hover:text-white transition-colors inline-flex items-center gap-1"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-coral mb-5">
                Support &amp; Legal
              </p>
              <ul className="space-y-3">
                {SUPPORT_LINKS.map(item => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="text-sm text-white/75 hover:text-white transition-colors inline-flex items-center gap-1"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-7 rounded-2xl border border-white/12 bg-white/5 p-4">
                <p className="text-xs font-semibold text-white">Ready to guide someone?</p>
                <Link
                  to="/become-a-mentor"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-lime hover:underline"
                >
                  Start mentor profile <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Legal & Editorial Signature */}
        <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between text-xs text-white/55">
          <p>© {new Date().getFullYear()} Helpamart. Human-first mentorship.</p>
          <p className="font-serif-accent italic text-sm text-white/75">
            Your next breakthrough could begin with one conversation.
          </p>
        </div>
      </div>
    </footer>
  )
}
