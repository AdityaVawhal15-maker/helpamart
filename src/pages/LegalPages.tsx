import { Link } from 'react-router-dom'

export function Terms() {
  return (
    <main id="main-content" className="min-h-screen bg-ivory pt-10 sm:pt-14 pb-24">
      <article className="max-w-3xl mx-auto px-5 sm:px-8 pt-6">
        <span className="inline-flex items-center rounded-full bg-warm-grey px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink mb-5">
          Legal
        </span>
        <h1 className="text-editorial-lg text-ink mb-3">Terms of Service</h1>
        <p className="text-sm text-secondary mb-10">
          Effective across Helpamart platform services, mentor sessions, and Udaan 30 cohorts.
        </p>

        <div className="bg-white border border-warm-grey rounded-3xl p-6 sm:p-10 space-y-8 text-base text-secondary leading-relaxed">
          <section className="space-y-2.5">
            <h2 className="text-card-title text-ink">1. Role of Helpamart</h2>
            <p>
              Helpamart provides an online discovery and scheduling platform connecting individuals
              seeking mentorship (&ldquo;Mentees&rdquo;) with independent professionals and
              specialists (&ldquo;Mentors&rdquo;). Mentors share advice based on personal
              experience; sessions do not constitute legal, medical, financial-advisory, or
              guaranteed placement representation.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-card-title text-ink">2. Honest Profiles &amp; Verification</h2>
            <p>
              Mentors agree to present accurate background, qualifications, and pricing details.
              Platform verification indicators are applied only after profile review and may be
              paused or removed if misleading details are reported.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-card-title text-ink">3. Bookings, Pricing &amp; Conduct</h2>
            <p>
              Session pricing is shown transparently before booking confirmation. Both mentees and
              mentors agree to uphold respectful, harassment-free communication during sessions and
              within community discussions.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-card-title text-ink">4. Questions &amp; Support</h2>
            <p>
              If you have questions about these terms or need help with a scheduled session, reach
              out via{' '}
              <Link to="/contact" className="font-semibold text-ink underline underline-offset-4">
                Contact Us
              </Link>{' '}
              or read our{' '}
              <Link to="/privacy" className="font-semibold text-ink underline underline-offset-4">
                Privacy Policy
              </Link>
              .
            </p>
          </section>
        </div>
      </article>
    </main>
  )
}

export function Privacy() {
  return (
    <main id="main-content" className="min-h-screen bg-ivory pt-10 sm:pt-14 pb-24">
      <article className="max-w-3xl mx-auto px-5 sm:px-8 pt-6">
        <span className="inline-flex items-center rounded-full bg-lavender px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink mb-5">
          Privacy
        </span>
        <h1 className="text-editorial-lg text-ink mb-3">Privacy Policy</h1>
        <p className="text-sm text-secondary mb-10">
          How Helpamart collects, protects, and respects your personal data.
        </p>

        <div className="bg-white border border-warm-grey rounded-3xl p-6 sm:p-10 space-y-8 text-base text-secondary leading-relaxed">
          <section className="space-y-2.5">
            <h2 className="text-card-title text-ink">1. Information You Provide</h2>
            <p>
              We store only the information needed to run your Helpamart experience: account name,
              email address, mentorship preferences, optional mentor profile details, and booking
              notes shared between you and a mentor.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-card-title text-ink">2. How We Use Information</h2>
            <p>
              Your data is used to authenticate sign-in, display mentor profiles you choose to
              publish, confirm bookings, process configured session payments, and send session
              confirmations. We do not sell personal data to third-party data brokers.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-card-title text-ink">3. Your Controls &amp; Deletion</h2>
            <p>
              You can update your profile, pause mentor visibility, or request account deletion by
              signing into your account settings or contacting us through{' '}
              <Link to="/contact" className="font-semibold text-ink underline underline-offset-4">
                Contact Us
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-card-title text-ink">4. Related Documents</h2>
            <p>
              See our{' '}
              <Link to="/terms" className="font-semibold text-ink underline underline-offset-4">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link to="/help" className="font-semibold text-ink underline underline-offset-4">
                Help &amp; Support
              </Link>
              .
            </p>
          </section>
        </div>
      </article>
    </main>
  )
}
