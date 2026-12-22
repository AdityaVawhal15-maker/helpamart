import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import {
  COMPENSATION_DISCLOSURE_TEXT,
  FOUNDING_INTERNS_BENEFITS,
  ZERO_FEE_DISCLOSURE_TEXT,
  type CareerJob,
} from '@/data/careersCatalog'
import { fetchPublishedCareers, fetchPublishedRole, setPageSeo } from '@/lib/careersApi'
import '@/components/careers/careers.css'

export default function CareerJobDetail() {
  const { slug = '' } = useParams()
  const [job, setJob] = useState<CareerJob | null>(null)
  const [related, setRelated] = useState<CareerJob[]>([])
  const [loading, setLoading] = useState(true)
  const [state, setState] = useState<'ready' | 'not_found' | 'unavailable'>('ready')

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([fetchPublishedRole(slug), fetchPublishedCareers()]).then(([detail, list]) => {
      if (!active) return
      if (detail.job) {
        setJob(detail.job)
        setRelated(
          list.jobs
            .filter(item => item.slug !== detail.job!.slug)
            .sort((a, b) => Number(b.departmentSlug === detail.job!.departmentSlug) - Number(a.departmentSlug === detail.job!.departmentSlug))
            .slice(0, 3),
        )
        setState('ready')
        setPageSeo({
          title: `${detail.job.title} | Careers at Helpamart`,
          description: detail.job.aboutRole.slice(0, 155),
          canonicalUrl: `https://helpamart.com/careers/jobs/${detail.job.slug}`,
          robots: detail.job.status === 'published' ? 'index, follow' : 'noindex, nofollow',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://helpamart.com/' },
              { '@type': 'ListItem', position: 2, name: 'Careers', item: 'https://helpamart.com/careers' },
              { '@type': 'ListItem', position: 3, name: 'Open Roles', item: 'https://helpamart.com/careers/jobs' },
              {
                '@type': 'ListItem',
                position: 4,
                name: detail.job.title,
                item: `https://helpamart.com/careers/jobs/${detail.job.slug}`,
              },
            ],
          },
        })
      } else {
        setJob(null)
        setState(detail.source === 'unavailable' ? 'unavailable' : 'not_found')
        setPageSeo({
          title: 'Role Unavailable | Careers at Helpamart',
          description: 'Explore open internship positions at Helpamart.',
          canonicalUrl: null,
          robots: 'noindex, nofollow',
        })
      }
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [slug])

  if (loading) {
    return (
      <main id="main-content" className="hm-careers-scope min-h-screen pt-20 pb-24">
        <div className="mx-auto max-w-[74rem] px-5 sm:px-8 space-y-6">
          <div className="skeleton h-4 w-32" />
          <div className="skeleton h-12 w-2/3" />
          <div className="skeleton h-6 w-1/2" />
          <div className="skeleton h-64 w-full" />
        </div>
      </main>
    )
  }

  if (!job) {
    return (
      <main id="main-content" className="hm-careers-scope min-h-screen pt-20 pb-24">
        <div className="mx-auto max-w-[44rem] px-5 sm:px-8 py-16">
          <Link to="/careers/jobs" className="inline-flex items-center gap-2 text-sm text-secondary hover:text-ink mb-8">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>All Open Roles</span>
          </Link>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
            {state === 'unavailable' ? 'Roles directory temporarily unavailable.' : 'This position is not currently open.'}
          </h1>
          <p className="mt-4 text-base text-secondary leading-relaxed">
            {state === 'unavailable'
              ? 'Live internship listings could not be loaded right now. Please check back shortly.'
              : 'It may still be in draft review or may have closed for applications. Browse current published positions below.'}
          </p>
          <div className="mt-8">
            <Link to="/careers/jobs" className="btn-ink">
              Explore Open Roles
            </Link>
          </div>
        </div>
      </main>
    )
  }

  const isClosed = job.status === 'closed'
  const metaRows = [
    { label: 'Work mode', value: job.workMode },
    { label: 'Location', value: job.location },
    { label: 'Duration', value: job.duration || 'Confirmed prior to offer' },
    { label: 'Weekly commitment', value: job.weeklyCommitment || 'Confirmed prior to offer' },
    { label: 'Internship type', value: job.internshipType },
    { label: 'Compensation', value: 'Unpaid internship (certificate upon completion)' },
    ...(job.applicationDeadline
      ? [
          {
            label: 'Application deadline',
            value: new Date(job.applicationDeadline).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }),
          },
        ]
      : []),
  ]

  return (
    <main id="main-content" className="hm-careers-scope min-h-screen pt-14 sm:pt-18 pb-28 sm:pb-24">
      <div className="mx-auto max-w-[76rem] px-5 sm:px-8 lg:px-10 pt-8 sm:pt-10">
        <Link to="/careers/jobs" className="inline-flex items-center gap-2 text-sm text-secondary hover:text-ink mb-8">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>All Open Roles</span>
        </Link>

        {/* Role Header */}
        <header className="pb-10 border-b border-ink/12">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-3">
            {job.departmentName}
          </p>
          <h1 className="font-display text-[clamp(2rem,1.35rem+2vw,3.25rem)] font-medium leading-[1.08] tracking-[-0.03em] text-ink max-w-3xl">
            {job.title}
          </h1>
          {isClosed && (
            <p className="mt-4 inline-block rounded-full border border-coral px-3.5 py-1 text-xs font-semibold text-ink">
              Applications closed
            </p>
          )}
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 pt-10 items-start">
          {/* Main Content Column */}
          <article className="lg:col-span-8 space-y-12 text-[1rem] leading-[1.7] text-ink/85">
            <section className="space-y-3">
              <h2 className="font-display text-2xl font-medium text-ink">About Helpamart</h2>
              <p className="text-secondary">
                Helpamart is a human-first mentorship platform connecting students and early-career
                builders with experienced practitioners for honest, practical 1:1 conversations and
                guided programmes.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-2xl font-medium text-ink">About the role</h2>
              <p className="text-secondary">{job.aboutRole}</p>
            </section>

            <BulletSection title="What you will learn" items={job.whatYouWillLearn} />
            <BulletSection title="What you will work on" items={job.whatYouWillWorkOn} />
            <BulletSection title="Skills that would help" items={job.helpfulSkills} />
            <BulletSection title="Who should apply" items={job.whoShouldApply} />
            <BulletSection title="Sample learning projects" items={job.sampleProjects} />

            <section className="space-y-3">
              <h2 className="font-display text-2xl font-medium text-ink">Supervision and feedback</h2>
              <p className="text-secondary">{job.supervisionFeedback}</p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-2xl font-medium text-ink">Internship benefits</h2>
              <ul className="space-y-2.5 text-secondary">
                {FOUNDING_INTERNS_BENEFITS.map(item => (
                  <li key={item.title} className="flex gap-3">
                    <span className="mt-2.5 h-1.5 w-1.5 rounded-full bg-ink shrink-0" aria-hidden="true" />
                    <span>
                      <strong className="font-medium text-ink">{item.title}:</strong> {item.detail}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="border-y border-ink/12 py-7 space-y-3">
              <h2 className="font-display text-xl font-medium text-ink">Compensation transparency</h2>
              <p className="text-sm leading-relaxed text-secondary">{COMPENSATION_DISCLOSURE_TEXT}</p>
              <p className="text-sm font-medium text-ink">{ZERO_FEE_DISCLOSURE_TEXT}</p>
            </section>

            <section className="space-y-4">
              <h2 className="font-display text-2xl font-medium text-ink">Application process</h2>
              <ol className="space-y-3 text-secondary">
                {job.applicationProcess.map((step, i) => (
                  <li key={step} className="flex gap-3.5">
                    <span className="text-xs font-semibold tabular-nums text-ink pt-1.5 shrink-0">
                      0{i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section className="space-y-4">
              <h2 className="font-display text-2xl font-medium text-ink">Frequently asked questions</h2>
              <div className="hm-dept-list">
                {job.faqs.map(faq => (
                  <details key={faq.question}>
                    <summary className="py-4 flex items-center justify-between gap-4 font-display text-[1rem] font-medium text-ink">
                      <span>{faq.question}</span>
                      <span className="hm-dept-icon" aria-hidden="true" />
                    </summary>
                    <p className="pb-5 text-sm leading-relaxed text-secondary max-w-[60ch]">
                      {faq.answer}
                    </p>
                  </details>
                ))}
              </div>
            </section>

            {!isClosed && (
              <div className="pt-2">
                <Link to={`/careers/jobs/${job.slug}/apply`} className="btn-ink">
                  <span>Apply for this role</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            )}

            {related.length > 0 && (
              <section className="pt-10 border-t border-ink/12 space-y-4">
                <h2 className="font-display text-xl font-medium text-ink">Related roles</h2>
                <ul className="divide-y divide-ink/10 border-t border-ink/10">
                  {related.map(item => (
                    <li key={item.slug}>
                      <Link
                        to={`/careers/jobs/${item.slug}`}
                        className="hm-job-row flex items-center justify-between gap-4 py-4 px-2 -mx-2 rounded-md"
                      >
                        <div>
                          <span className="block font-display text-base font-medium text-ink">
                            {item.title}
                          </span>
                          <span className="text-xs text-secondary">
                            {item.departmentName} · {item.workMode}
                          </span>
                        </div>
                        <ArrowRight className="h-4 w-4 text-ink/70 shrink-0" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </article>

          {/* Desktop Sticky Sidebar Metadata & Apply Action */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 border-t lg:border-t-0 lg:border-l border-ink/12 pt-8 lg:pt-0 lg:pl-8 space-y-6">
            {!isClosed ? (
              <Link to={`/careers/jobs/${job.slug}/apply`} className="btn-ink w-full">
                <span>Apply for this role</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <span className="inline-flex w-full items-center justify-center rounded-full border border-ink/20 px-5 py-3 text-sm font-medium text-secondary">
                Applications Closed
              </span>
            )}

            <dl className="divide-y divide-ink/10 border-y border-ink/10 text-sm">
              {metaRows.map(row => (
                <div key={row.label} className="py-3.5 flex flex-col gap-0.5">
                  <dt className="text-xs uppercase tracking-[0.1em] text-secondary">{row.label}</dt>
                  <dd className="font-medium text-ink">{row.value}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>
      </div>

      {/* Mobile Sticky Bottom Apply Bar */}
      {!isClosed && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-ink/12 bg-ivory/95 backdrop-blur-md px-5 py-3.5">
          <Link to={`/careers/jobs/${job.slug}/apply`} className="btn-ink w-full">
            <span>Apply for this role</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}
    </main>
  )
}

function BulletSection({ title, items }: { title: string; items: string[] }) {
  if (!items || items.length === 0) return null
  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl font-medium text-ink">{title}</h2>
      <ul className="space-y-2.5 text-secondary">
        {items.map(item => (
          <li key={item} className="flex gap-3">
            <span className="mt-2.5 h-1.5 w-1.5 rounded-full bg-ink shrink-0" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
