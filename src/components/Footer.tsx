import { Link } from 'react-router-dom'
import { ArrowUpRight, Instagram, Linkedin } from 'lucide-react'
import type { SVGProps } from 'react'
import { HelpamartLogo } from './HelpamartLogo'

const FOR_LEARNERS_LINKS = [
  { label: 'Find a Mentor', to: '/find-mentor' },
  { label: 'Explore by Goal', to: '/explore' },
  { label: 'Courses', to: '/courses' },
  { label: 'Udaan 30', to: '/udaan-30' },
  { label: 'Pricing', to: '/pricing' },
]

const FOR_MENTORS_LINKS = [
  { label: 'Become a Mentor', to: '/become-a-mentor' },
  { label: 'Mentor Studio', to: '/mentor-dashboard' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'Help and Support', to: '/help' },
]

const COMPANY_LINKS = [
  { label: 'About Helpamart', to: '/about' },
  { label: 'Careers', to: '/careers' },
  { label: 'Stories', to: '/stories' },
  { label: 'Community', to: '/community' },
  { label: 'Contact Us', to: '/contact' },
]

const LEGAL_LINKS = [
  { label: 'Terms and Conditions', to: '/terms' },
  { label: 'Privacy Policy', to: '/privacy' },
]

// Official modern X logo (replaces the retired Twitter bird).
function XIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

const SOCIAL_LINKS = [
  { id: 'instagram', tooltip: 'Instagram', href: 'https://www.instagram.com/helpamart/', Icon: Instagram },
  { id: 'linkedin', tooltip: 'LinkedIn', href: 'https://www.linkedin.com/company/145319912/', Icon: Linkedin },
  { id: 'x', tooltip: 'X (formerly Twitter)', href: 'https://x.com/HelpaMart_India', Icon: XIcon },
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
              {SOCIAL_LINKS.map(({ id, tooltip, href, Icon }) => {
                const tooltipId = `footer-social-${id}-tooltip`
                return (
                  <a
                    key={id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Helpamart on ${tooltip}`}
                    aria-describedby={tooltipId}
                    className="group relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/75 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-lime hover:bg-lime/10 hover:text-lime focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-ink motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  >
                    <Icon
                      className="h-4 w-4 transition-transform duration-300 ease-out group-hover:scale-110 motion-reduce:transition-none"
                      aria-hidden="true"
                    />
                    <span
                      id={tooltipId}
                      role="tooltip"
                      className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-white px-2.5 py-1 text-[0.6875rem] font-medium tracking-wide text-ink opacity-0 shadow-lg ring-1 ring-black/5 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
                    >
                      {tooltip}
                    </span>
                  </a>
                )
              })}
            </div>
          </div>

          {/* Navigation Columns — Clean 4-Column IA */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-lime mb-4">
                For Learners
              </p>
              <ul className="space-y-2.5">
                {FOR_LEARNERS_LINKS.map(item => (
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
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-lime mb-4">
                For Mentors
              </p>
              <ul className="space-y-2.5">
                {FOR_MENTORS_LINKS.map(item => (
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
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-lavender mb-4">
                Company
              </p>
              <ul className="space-y-2.5">
                {COMPANY_LINKS.map(item => (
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
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-coral mb-4">
                Legal
              </p>
              <ul className="space-y-2.5">
                {LEGAL_LINKS.map(item => (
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

              <div className="mt-6 rounded-2xl border border-white/12 bg-white/5 p-3.5">
                <p className="text-xs font-semibold text-white">Share what you know</p>
                <Link
                  to="/become-a-mentor"
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-lime hover:underline"
                >
                  Start profile <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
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
