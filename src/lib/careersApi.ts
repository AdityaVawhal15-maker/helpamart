import {
  CAREER_DEPARTMENTS,
  PREPARED_CAREER_ROLES,
  type CareerDepartment,
  type CareerJob,
} from '@/data/careersCatalog'

export interface CareersDirectoryPayload {
  departments: CareerDepartment[]
  jobs: CareerJob[]
  source: 'live' | 'unavailable'
  error?: string
}

export async function fetchPublishedCareers(): Promise<CareersDirectoryPayload> {
  try {
    const res = await fetch('/api/careers', { headers: { Accept: 'application/json' } })
    if (!res.ok) {
      return {
        departments: CAREER_DEPARTMENTS,
        jobs: [],
        source: 'unavailable',
      }
    }
    const data = (await res.json()) as { departments?: CareerDepartment[]; jobs?: CareerJob[] }
    return {
      departments: Array.isArray(data.departments) && data.departments.length > 0 ? data.departments : CAREER_DEPARTMENTS,
      jobs: Array.isArray(data.jobs) ? data.jobs : [],
      source: 'live',
    }
  } catch {
    return {
      departments: CAREER_DEPARTMENTS,
      jobs: [],
      source: 'unavailable',
    }
  }
}

export async function fetchPublishedRole(slug: string): Promise<{
  job: CareerJob | null
  source: 'live' | 'not_found' | 'unavailable'
}> {
  try {
    const res = await fetch(`/api/careers?slug=${encodeURIComponent(slug)}`, {
      headers: { Accept: 'application/json' },
    })
    if (res.status === 404) return { job: null, source: 'not_found' }
    if (!res.ok) return { job: null, source: 'unavailable' }
    const data = (await res.json()) as { job?: CareerJob }
    return data.job ? { job: data.job, source: 'live' } : { job: null, source: 'not_found' }
  } catch {
    return { job: null, source: 'unavailable' }
  }
}

export function getPreparedDraftSummary() {
  const byDept = CAREER_DEPARTMENTS.map(dept => ({
    department: dept,
    roles: PREPARED_CAREER_ROLES.filter(r => r.departmentSlug === dept.slug),
  }))
  return {
    departmentCount: CAREER_DEPARTMENTS.length,
    draftCount: PREPARED_CAREER_ROLES.length,
    publishedCount: 0,
    byDept,
  }
}

export interface SubmitCareerApplicationInput {
  jobSlug: string
  idempotencyKey: string
  fullName: string
  email: string
  city: string
  educationStatus: string
  relevantSkills: string
  availability: string
  whyHelpamart: string
  roleQuestionAnswer: string
  phone?: string
  collegeUniversity?: string
  degreeSpecialization?: string
  graduationYear?: string
  linkedinUrl?: string
  githubUrl?: string
  portfolioUrl?: string
  projectLinks?: string
  previousExperience?: string
  additionalInfo?: string
  resumeFileName: string
  resumeBase64: string
  unpaidAcknowledged: boolean
  privacyAcknowledged: boolean
  companyWebsite?: string
}

export interface SubmitCareerApplicationResult {
  saved: boolean
  duplicate?: boolean
  applicationRef?: string
  jobTitle?: string
  confirmationEmailSent?: boolean
  notificationQueued?: boolean
  error?: string
}

export async function submitCareerApplication(
  input: SubmitCareerApplicationInput,
): Promise<SubmitCareerApplicationResult> {
  try {
    const res = await fetch('/api/careers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    const data = (await res.json().catch(() => ({}))) as SubmitCareerApplicationResult
    if (!res.ok) {
      return { saved: false, error: data.error || 'Could not submit your application. Please try again.' }
    }
    return data
  } catch {
    return {
      saved: false,
      error: 'Network interruption while submitting. Your answers are preserved—please retry.',
    }
  }
}

export function setPageSeo(opts: {
  title: string
  description: string
  canonicalUrl?: string | null
  robots?: 'index, follow' | 'noindex, nofollow'
  jsonLd?: Record<string, unknown> | null
}) {
  document.title = opts.title
  const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
    let el = document.querySelector<HTMLMetaElement>(selector)
    if (!el) {
      el = document.createElement('meta')
      el.setAttribute(attr, key)
      document.head.appendChild(el)
    }
    el.setAttribute('content', content)
  }

  setMeta('meta[name="description"]', 'name', 'description', opts.description)
  setMeta('meta[property="og:title"]', 'property', 'og:title', opts.title)
  setMeta('meta[property="og:description"]', 'property', 'og:description', opts.description)
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', opts.title)
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', opts.description)

  const robotsEl = document.querySelector<HTMLMetaElement>('meta[name="robots"]')
  if (opts.robots) {
    setMeta('meta[name="robots"]', 'name', 'robots', opts.robots)
  } else if (robotsEl) {
    robotsEl.remove()
  }

  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]')
  if (opts.canonicalUrl) {
    const link = canonical ?? document.createElement('link')
    link.rel = 'canonical'
    link.href = opts.canonicalUrl
    document.head.appendChild(link)
    setMeta('meta[property="og:url"]', 'property', 'og:url', opts.canonicalUrl)
  } else {
    canonical?.remove()
    ogUrl?.remove()
  }

  const existingLd = document.getElementById('hm-careers-jsonld')
  if (existingLd) existingLd.remove()
  if (opts.jsonLd) {
    const script = document.createElement('script')
    script.id = 'hm-careers-jsonld'
    script.type = 'application/ld+json'
    script.textContent = JSON.stringify(opts.jsonLd)
    document.head.appendChild(script)
  }
}
