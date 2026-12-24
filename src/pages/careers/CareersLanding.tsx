import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import {
  FOUNDING_INTERNS_BENEFITS,
  PUBLIC_CAREERS_EMAIL,
  type CareerDepartment,
  type CareerJob,
} from '@/data/careersCatalog'
import { fetchPublishedCareers } from '@/lib/careersApi'
import { CompensationDisclosure } from '@/components/careers/CareersDisclosures'
import '@/components/careers/careers.css'

export default function CareersLanding() {
  const [departments, setDepartments] = useState<CareerDepartment[]>([])
  const [publishedJobs, setPublishedJobs] = useState<CareerJob[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    fetchPublishedCareers().then(res => {
      if (!active) return
      setDepartments(res.departments)
      setPublishedJobs(res.jobs)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  const openRoleCount = publishedJobs.length

  return (
    <main id="main-content" className="hm-careers-scope min-h-screen pt-16 sm:pt-20 pb-24">
      {/* Editorial Hero */}
      <section className="mx-auto max-w-[78rem] px-5 sm:px-8 lg:px-10 pt-8 sm:pt-12 pb-16 sm:pb-24 border-b border-ink/12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
          <div className="lg:col-span-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-secondary mb-6">
              CAREERS AT HELPAMART
            </p>
            <h1 className="font-display text-[clamp(2.5rem,1.4rem+3.4vw,4.75rem)] font-medium leading-[1.03] tracking-[-0.035em] text-ink text-balance">
              Your ambition. Real-world impact.
            </h1>
            <p className="mt-7 max-w-[54ch] text-[clamp(1.0625rem,1rem+0.25vw,1.25rem)] leading-[1.6] text-secondary">
              Join a team building a future where meaningful guidance, opportunity and mentorship
              are accessible to everyone.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-6">
              <Link to="/careers/jobs" className="btn-ink">
                <span>Explore Open Roles</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#life-at-helpamart"
                className="inline-flex items-center gap-1.5 text-[0.9375rem] font-medium text-ink underline underline-offset-4 decoration-ink/30 hover:decoration-ink transition-colors"
              >
                <span>Discover Life at Helpamart</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Minimal understated connection motif */}
          <div className="lg:col-span-4 lg:pb-2">
            <div className="border-t border-ink/15 pt-5 space-y-2 text-sm text-secondary">
              <svg
                aria-hidden="true"
                viewBox="0 0 240 44"
                fill="none"
                className="w-44 h-9 mb-3 text-ink/70"
              >
                <path
                  d="M4 34 C 66 34, 86 10, 120 10 C 154 10, 174 34, 236 10"
                  stroke="currentColor"
                  strokeWidth="1.25"
                />
                <circle cx="4" cy="34" r="3" fill="#151515" />
                <circle cx="120" cy="10" r="3.5" fill="#DCD6F5" stroke="#151515" strokeWidth="1" />
                <circle cx="236" cy="10" r="3.5" fill="#C9EE8B" stroke="#151515" strokeWidth="1" />
              </svg>
              <p className="font-medium text-ink">
                {loading
                  ? 'Checking current openings…'
                  : openRoleCount > 0
                    ? `${openRoleCount} published internship ${openRoleCount === 1 ? 'role' : 'roles'}`
                    : 'No roles published yet'}
              </p>
              <p className="leading-relaxed">
                {departments.length || 10} departments across engineering, design, AI, research,
                growth, operations, and mentorship.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Meaningful work. Real impact. */}
      <section id="life-at-helpamart" className="mx-auto max-w-[78rem] px-5 sm:px-8 lg:px-10 py-16 sm:py-24 border-b border-ink/12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-3">
              Life at Helpamart
            </p>
            <h2 className="font-display text-[clamp(1.85rem,1.25rem+1.6vw,2.75rem)] font-medium leading-[1.1] tracking-[-0.025em] text-ink">
              Meaningful work. Real impact.
            </h2>
          </div>
          <div className="lg:col-span-7 space-y-6 text-[1.0625rem] leading-[1.7] text-secondary max-w-[60ch]">
            <p>
              At Helpamart, we are building a platform where students can discover the right
              mentors, professionals can share their experience, and meaningful conversations can
              create lasting opportunities.
            </p>
            <p>
              We welcome curious, responsible and ambitious people who want to learn, contribute
              and grow alongside an early-stage startup.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {['Ownership', 'Curiosity', 'Empathy', 'Collaboration'].map(value => (
                <div key={value} className="rounded-xl border border-ink/10 bg-white/70 px-3.5 py-3 text-center text-sm font-medium text-ink">
                  {value}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How We Hire */}
      <section className="mx-auto max-w-[78rem] px-5 sm:px-8 lg:px-10 py-14 sm:py-20 border-b border-ink/12">
        <div className="max-w-xl mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-3">
            How We Hire
          </p>
          <h2 className="font-display text-[clamp(1.75rem,1.2rem+1.4vw,2.4rem)] font-medium leading-[1.1] tracking-[-0.025em] text-ink">
            Clear, respectful, human review.
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { step: '01', title: 'Apply directly', detail: 'Complete the role-specific 5-step application and attach a PDF resume—no account required.' },
            { step: '02', title: 'Human review', detail: 'Our team reviews your answers, project context, and motivation—no opaque AI rejections.' },
            { step: '03', title: 'Short conversation', detail: 'If shortlisted, we discuss your goals, collaboration style, and expectations openly.' },
            { step: '04', title: 'Clear confirmation', detail: 'Scope, duration, work mode, and terms are shared clearly before anyone starts.' },
          ].map(item => (
            <div key={item.step} className="rounded-2xl border border-ink/10 bg-white p-5 space-y-2">
              <p className="font-mono text-xs font-semibold text-secondary">{item.step}</p>
              <h3 className="text-base font-semibold text-ink">{item.title}</h3>
              <p className="text-sm text-secondary leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Helpamart Founding Interns Programme */}
      <section className="mx-auto max-w-[78rem] px-5 sm:px-8 lg:px-10 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-secondary">
              Helpamart Founding Interns Programme
            </p>
            <h2 className="font-display text-[clamp(1.85rem,1.2rem+1.5vw,2.6rem)] font-medium leading-[1.1] tracking-[-0.025em] text-ink">
              Learn by building something that matters.
            </h2>
            <p className="text-[1rem] leading-[1.68] text-secondary max-w-[46ch]">
              Our internship programme gives students and aspiring professionals an opportunity to
              develop practical skills, explore their interests and contribute to the growth of a
              mentorship platform.
            </p>
            <p className="text-sm text-secondary leading-relaxed">
              Benefits listed are subject to actual availability, agreed milestones, and company
              commitments. Role-specific duration, weekly commitment, and eligibility are confirmed
              before each position is published.
            </p>
            <div className="pt-2">
              <Link
                to="/careers/jobs"
                className="inline-flex items-center gap-2 text-[0.9375rem] font-semibold text-ink underline underline-offset-4 decoration-ink/35 hover:decoration-ink"
              >
                <span>Browse departments &amp; roles</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <ul className="border-t border-ink/12">
              {FOUNDING_INTERNS_BENEFITS.map((benefit, index) => (
                <li
                  key={benefit.title}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 py-5 border-b border-ink/12 items-baseline"
                >
                  <span className="sm:col-span-1 text-xs font-medium tabular-nums text-secondary">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="sm:col-span-11">
                    <h3 className="font-display text-[1.0625rem] font-medium text-ink">
                      {benefit.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-secondary">
                      {benefit.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Explicit Compensation & Zero-Fee Disclosure */}
        <div className="mt-16 sm:mt-20">
          <CompensationDisclosure />
        </div>

        {/* Restrained Bottom Call-to-Action */}
        <div className="mt-14 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-2xl font-medium tracking-tight text-ink">
              Ready to see our teams?
            </h2>
            <p className="mt-1 text-sm text-secondary">
              Explore published positions by department, or write to{' '}
              <a
                href={`mailto:${PUBLIC_CAREERS_EMAIL}`}
                className="underline underline-offset-4 text-ink"
              >
                {PUBLIC_CAREERS_EMAIL}
              </a>
              .
            </p>
          </div>
          <Link to="/careers/jobs" className="btn-ink shrink-0">
            <span>View Open Positions</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </main>
  )
}
