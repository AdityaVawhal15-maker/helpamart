import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Search } from 'lucide-react'
import {
  CAREER_DEPARTMENTS,
  type CareerDepartment,
  type CareerJob,
} from '@/data/careersCatalog'
import { fetchPublishedCareers, setPageSeo } from '@/lib/careersApi'
import { CompensationDisclosure } from '@/components/careers/CareersDisclosures'
import '@/components/careers/careers.css'

const WORK_MODES = ['All Modes', 'Remote', 'Hybrid', 'On-site'] as const

export default function CareersJobs() {
  const [departments, setDepartments] = useState<CareerDepartment[]>(CAREER_DEPARTMENTS)
  const [jobs, setJobs] = useState<CareerJob[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedTeam, setSelectedTeam] = useState<string>('all')
  const [selectedMode, setSelectedMode] = useState<string>('All Modes')
  const [query, setQuery] = useState<string>('')
  const [source, setSource] = useState<'live' | 'unavailable'>('live')

  useEffect(() => {
    setPageSeo({
      title: 'Open Internship Roles | Careers at Helpamart',
      description:
        'Browse open internship positions across Helpamart departments including Engineering, AI, Design, Marketing, Mentor Relations, Operations, and Research.',
      canonicalUrl: 'https://helpamart.com/careers/jobs',
      robots: 'index, follow',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://helpamart.com/' },
          { '@type': 'ListItem', position: 2, name: 'Careers', item: 'https://helpamart.com/careers' },
          { '@type': 'ListItem', position: 3, name: 'Open Roles', item: 'https://helpamart.com/careers/jobs' },
        ],
      },
    })

    let active = true
    fetchPublishedCareers().then(res => {
      if (!active) return
      setDepartments(res.departments)
      setJobs(res.jobs)
      setSource(res.source)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  const normalizedQuery = query.trim().toLowerCase()

  const filteredJobs = useMemo(() => {
    return jobs.filter(job => {
      if (selectedTeam !== 'all' && job.departmentSlug !== selectedTeam) return false
      if (selectedMode !== 'All Modes' && job.workMode !== selectedMode) return false
      if (normalizedQuery) {
        const haystack = [
          job.title,
          job.departmentName,
          job.location,
          job.workMode,
          job.aboutRole,
          ...job.helpfulSkills,
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(normalizedQuery)) return false
      }
      return true
    })
  }, [jobs, selectedTeam, selectedMode, normalizedQuery])

  const groupedDepartments = useMemo(() => {
    return departments
      .filter(dept => selectedTeam === 'all' || dept.slug === selectedTeam)
      .map(dept => ({
        department: dept,
        roles: filteredJobs.filter(job => job.departmentSlug === dept.slug),
      }))
  }, [departments, filteredJobs, selectedTeam])

  const hasActiveFilters = selectedTeam !== 'all' || selectedMode !== 'All Modes' || normalizedQuery.length > 0
  const totalPublished = jobs.length

  function clearFilters() {
    setSelectedTeam('all')
    setSelectedMode('All Modes')
    setQuery('')
  }

  return (
    <main id="main-content" className="hm-careers-scope min-h-screen pt-14 sm:pt-18 pb-24">
      <div className="mx-auto max-w-[82rem] px-5 sm:px-8 lg:px-10 pt-8 sm:pt-10">
        {/* Back link */}
        <Link
          to="/careers"
          className="inline-flex items-center gap-2 text-sm text-secondary hover:text-ink transition-colors mb-8"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Careers</span>
        </Link>

        {/* Reference-inspired Horizontal Header + Filters Row */}
        <search aria-label="Filter open roles">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-end pb-12 sm:pb-14">
            <div className="lg:col-span-4">
              <h1 className="font-display text-[clamp(2.25rem,1.4rem+2.2vw,3.35rem)] font-medium leading-[1.06] tracking-[-0.03em] text-ink">
                Join our team.
              </h1>
              <p className="mt-2.5 text-sm text-secondary" role="status" aria-live="polite">
                {loading
                  ? 'Loading published positions…'
                  : totalPublished === 0
                    ? '0 open roles published right now.'
                    : `${filteredJobs.length} ${filteredJobs.length === 1 ? 'role' : 'roles'} matching${hasActiveFilters ? ' your filters' : ' across Helpamart'}.`}
              </p>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              <div>
                <label htmlFor="careers-filter-team" className="block text-xs font-medium text-secondary mb-1.5">
                  Team
                </label>
                <select
                  id="careers-filter-team"
                  name="team"
                  value={selectedTeam}
                  onChange={e => setSelectedTeam(e.target.value)}
                  className="hm-career-control"
                >
                  <option value="all">All Teams</option>
                  {departments.map(dept => (
                    <option key={dept.slug} value={dept.slug}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="careers-filter-mode" className="block text-xs font-medium text-secondary mb-1.5">
                  Work Mode
                </label>
                <select
                  id="careers-filter-mode"
                  name="workMode"
                  value={selectedMode}
                  onChange={e => setSelectedMode(e.target.value)}
                  className="hm-career-control"
                >
                  {WORK_MODES.map(mode => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="careers-search-roles" className="block text-xs font-medium text-secondary mb-1.5">
                  Search Roles
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-secondary"
                    aria-hidden="true"
                  />
                  <input
                    id="careers-search-roles"
                    type="search"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Search roles, skills…"
                    autoComplete="off"
                    className="hm-career-control hm-career-control--search"
                  />
                </div>
              </div>
            </div>
          </div>
        </search>

        {/* Directory Table Header */}
        <div
          aria-hidden="true"
          className="hidden sm:grid sm:grid-cols-12 gap-4 pb-3.5 text-[0.75rem] font-medium uppercase tracking-[0.12em] text-secondary"
        >
          <span className="sm:col-span-5">Team</span>
          <span className="sm:col-span-4">Role</span>
          <span className="sm:col-span-3 text-right pr-8">Location</span>
        </div>

        {/* Expandable Department Accordion Directory */}
        {loading ? (
          <div className="border-t border-ink/12 divide-y divide-ink/12">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="py-6 flex items-center justify-between">
                <div className="skeleton h-6 w-56" />
                <div className="skeleton h-5 w-24" />
              </div>
            ))}
          </div>
        ) : (
          <div className="hm-dept-list" aria-label="Departments and open internship roles">
            {groupedDepartments.map(({ department, roles }) => {
              const roleLabel =
                roles.length === 1 ? '1 Open Role' : `${roles.length} Open Roles`
              const shouldAutoOpen = Boolean(hasActiveFilters && roles.length > 0)

              return (
                <details
                  key={department.slug}
                  open={shouldAutoOpen || undefined}
                >
                  <summary className="py-5 sm:py-6 px-2 -mx-2 flex items-center justify-between gap-4">
                    <span className="font-display text-[1.0625rem] sm:text-[1.25rem] font-semibold tracking-[-0.015em] text-ink">
                      {department.name}
                    </span>
                    <span className="flex items-center gap-5 sm:gap-8 shrink-0">
                      <span
                        className={`text-sm tabular-nums ${
                          roles.length > 0 ? 'text-ink font-medium' : 'text-secondary'
                        }`}
                      >
                        {roleLabel}
                      </span>
                      <span className="hm-dept-icon" aria-hidden="true" />
                    </span>
                  </summary>

                  <div className="pb-4 sm:pb-6">
                    {roles.length === 0 ? (
                      <div className="py-4 px-2 sm:px-4 text-sm text-secondary flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-ink/8">
                        <span>
                          No published openings in {department.name} right now.{' '}
                          {source === 'unavailable'
                            ? 'Live listings will appear once the Careers directory database is active.'
                            : 'Positions open only after owner confirmation and publication.'}
                        </span>
                      </div>
                    ) : (
                      <ul className="divide-y divide-ink/8 border-t border-ink/8">
                        {roles.map(role => (
                          <li key={role.slug}>
                            <Link
                              to={`/careers/jobs/${role.slug}`}
                              className="hm-job-row grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-center py-4 sm:py-5 px-2 sm:px-3 -mx-2 sm:-mx-3 rounded-md"
                            >
                              <span className="hidden sm:block sm:col-span-5 text-sm text-secondary">
                                {role.departmentName}
                              </span>
                              <div className="sm:col-span-4">
                                <span className="block font-display text-[1rem] font-medium text-ink">
                                  {role.title}
                                </span>
                                <span className="block mt-0.5 text-xs text-secondary">
                                  Unpaid Internship · Certificate on completion
                                </span>
                              </div>
                              <div className="sm:col-span-3 flex items-center sm:justify-end gap-3 text-sm text-secondary">
                                <span>
                                  {role.workMode} · {role.location}
                                </span>
                                <ArrowRight
                                  className="h-4 w-4 text-ink/70 shrink-0"
                                  aria-hidden="true"
                                />
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </details>
              )
            })}
          </div>
        )}

        {/* Helpful Empty Search / Filter State */}
        {!loading && totalPublished > 0 && filteredJobs.length === 0 && (
          <div className="py-12 border-b border-ink/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-display text-lg font-medium text-ink">
                No matching roles found.
              </p>
              <p className="mt-1 text-sm text-secondary">
                Try clearing your search term or switching to All Teams and All Modes.
              </p>
            </div>
            <button type="button" onClick={clearFilters} className="btn-outline shrink-0">
              Clear filters
            </button>
          </div>
        )}

        {/* Compensation & Zero-Fee Transparency Footer */}
        <div className="mt-14">
          <CompensationDisclosure compact />
        </div>
      </div>
    </main>
  )
}
