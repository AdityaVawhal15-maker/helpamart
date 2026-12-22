import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, FileText, Loader2, Upload } from 'lucide-react'
import {
  COMPENSATION_DISCLOSURE_TEXT,
  ZERO_FEE_DISCLOSURE_TEXT,
  type CareerJob,
} from '@/data/careersCatalog'
import {
  fetchPublishedRole,
  setPageSeo,
  submitCareerApplication,
} from '@/lib/careersApi'
import '@/components/careers/careers.css'

const MAX_RESUME_BYTES = 5 * 1024 * 1024

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Could not read the selected PDF file.'))
    reader.readAsDataURL(file)
  })
}

export default function CareerApply() {
  const { slug = '' } = useParams()
  const [job, setJob] = useState<CareerJob | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [errorSummary, setErrorSummary] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const errorRef = useRef<HTMLDivElement>(null)
  const idempotencyRef = useRef<string>(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  )

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [educationStatus, setEducationStatus] = useState('')
  const [collegeUniversity, setCollegeUniversity] = useState('')
  const [degreeSpecialization, setDegreeSpecialization] = useState('')
  const [graduationYear, setGraduationYear] = useState('')
  const [relevantSkills, setRelevantSkills] = useState('')
  const [availability, setAvailability] = useState('')
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [githubUrl, setGithubUrl] = useState('')
  const [portfolioUrl, setPortfolioUrl] = useState('')
  const [projectLinks, setProjectLinks] = useState('')
  const [previousExperience, setPreviousExperience] = useState('')
  const [whyHelpamart, setWhyHelpamart] = useState('')
  const [roleQuestionAnswer, setRoleQuestionAnswer] = useState('')
  const [additionalInfo, setAdditionalInfo] = useState('')
  const [unpaidAcknowledged, setUnpaidAcknowledged] = useState(false)
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false)
  const [companyWebsite, setCompanyWebsite] = useState('') // Honeypot

  const [resumeFileName, setResumeFileName] = useState('')
  const [resumeSize, setResumeSize] = useState(0)
  const [resumeBase64, setResumeBase64] = useState('')

  const [submitted, setSubmitted] = useState<{
    applicationRef: string
    jobTitle: string
    confirmationEmailSent: boolean
    notificationQueued: boolean
  } | null>(null)

  useEffect(() => {
    setPageSeo({
      title: 'Apply | Careers at Helpamart',
      description: 'Submit your internship application directly to Helpamart. No account required.',
      canonicalUrl: null,
      robots: 'noindex, nofollow',
    })

    let active = true
    fetchPublishedRole(slug).then(res => {
      if (!active) return
      setJob(res.job && res.job.status === 'published' ? res.job : null)
      if (res.job?.title) {
        document.title = `Apply — ${res.job.title} | Careers at Helpamart`
      }
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [slug])

  function clearError(key: string) {
    setFieldErrors(prev => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  async function handleResumeChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    clearError('resume')
    if (!file) {
      setResumeFileName('')
      setResumeBase64('')
      setResumeSize(0)
      return
    }
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setFieldErrors(prev => ({ ...prev, resume: 'Only PDF files are accepted.' }))
      return
    }
    if (file.size > MAX_RESUME_BYTES) {
      setFieldErrors(prev => ({ ...prev, resume: 'Resume must be 5 MB or smaller.' }))
      return
    }
    try {
      const encoded = await readFileAsBase64(file)
      setResumeFileName(file.name)
      setResumeSize(file.size)
      setResumeBase64(encoded)
    } catch {
      setFieldErrors(prev => ({ ...prev, resume: 'Could not read the selected file. Please try another PDF.' }))
    }
  }

  function validateForm(): boolean {
    const errors: Record<string, string> = {}
    if (fullName.trim().length < 2) errors.fullName = 'Please enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) errors.email = 'Please enter a valid email address.'
    if (phone.trim() && !/^[+0-9 ()-]{7,25}$/.test(phone.trim())) errors.phone = 'Enter a valid phone number or leave blank.'
    if (city.trim().length < 2) errors.city = 'Please enter your current city.'
    if (educationStatus.trim().length < 2) errors.educationStatus = 'Enter your current education or professional status.'
    if (relevantSkills.trim().length < 3) errors.relevantSkills = 'List the skills relevant to this internship.'
    if (availability.trim().length < 2) errors.availability = 'Share when you can start and your general availability.'
    if (!resumeBase64 || !resumeFileName) errors.resume = 'Please upload your resume as a PDF (max 5 MB).'
    if (whyHelpamart.trim().length < 20) errors.whyHelpamart = 'Please share a brief note (at least 20 characters).'
    if (roleQuestionAnswer.trim().length < 15) errors.roleQuestionAnswer = 'Please answer the role-specific question.'
    for (const [k, v] of [
      ['linkedinUrl', linkedinUrl],
      ['githubUrl', githubUrl],
      ['portfolioUrl', portfolioUrl],
    ] as const) {
      if (v.trim()) {
        try {
          const parsed = new URL(v.trim())
          if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw Error()
        } catch {
          errors[k] = 'Use a valid URL starting with https://'
        }
      }
    }
    if (!unpaidAcknowledged) errors.unpaidAcknowledged = 'Please acknowledge the unpaid internship terms.'
    if (!privacyAcknowledged) errors.privacyAcknowledged = 'Please agree to the privacy policy acknowledgement.'

    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setErrorSummary('Please review the highlighted fields before submitting.')
      requestAnimationFrame(() => errorRef.current?.focus())
      return false
    }
    setErrorSummary(null)
    return true
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!job || submitting) return
    if (!validateForm()) return

    setSubmitting(true)
    setErrorSummary(null)
    const result = await submitCareerApplication({
      jobSlug: job.slug,
      idempotencyKey: idempotencyRef.current,
      fullName: fullName.trim(),
      email: email.trim(),
      city: city.trim(),
      educationStatus: educationStatus.trim(),
      relevantSkills: relevantSkills.trim(),
      availability: availability.trim(),
      whyHelpamart: whyHelpamart.trim(),
      roleQuestionAnswer: roleQuestionAnswer.trim(),
      phone: phone.trim() || undefined,
      collegeUniversity: collegeUniversity.trim() || undefined,
      degreeSpecialization: degreeSpecialization.trim() || undefined,
      graduationYear: graduationYear.trim() || undefined,
      linkedinUrl: linkedinUrl.trim() || undefined,
      githubUrl: githubUrl.trim() || undefined,
      portfolioUrl: portfolioUrl.trim() || undefined,
      projectLinks: projectLinks.trim() || undefined,
      previousExperience: previousExperience.trim() || undefined,
      additionalInfo: additionalInfo.trim() || undefined,
      resumeFileName,
      resumeBase64,
      unpaidAcknowledged,
      privacyAcknowledged,
      companyWebsite,
    })

    setSubmitting(false)
    if (!result.saved || !result.applicationRef) {
      setErrorSummary(result.error || 'Could not save your application. Your entries are preserved—please retry.')
      requestAnimationFrame(() => errorRef.current?.focus())
      return
    }

    setSubmitted({
      applicationRef: result.applicationRef,
      jobTitle: result.jobTitle || job.title,
      confirmationEmailSent: Boolean(result.confirmationEmailSent),
      notificationQueued: Boolean(result.notificationQueued),
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (loading) {
    return (
      <main id="main-content" className="hm-careers-scope min-h-screen pt-20 pb-24">
        <div className="mx-auto max-w-2xl px-5 sm:px-8 space-y-5">
          <div className="skeleton h-4 w-32" />
          <div className="skeleton h-10 w-3/4" />
          <div className="skeleton h-96 w-full" />
        </div>
      </main>
    )
  }

  if (submitted) {
    return (
      <main id="main-content" className="hm-careers-scope min-h-screen pt-20 pb-24">
        <div className="mx-auto max-w-[42rem] px-5 sm:px-8 py-14" role="status" aria-live="polite">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-lime text-ink mb-6">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-4xl font-medium tracking-tight text-ink">
            Application received.
          </h1>
          <p className="mt-4 text-base text-secondary leading-relaxed">
            Thank you for your interest in joining Helpamart. Your application has been received
            successfully.
          </p>

          <dl className="mt-8 border-y border-ink/12 divide-y divide-ink/10 text-sm">
            <div className="py-4 flex justify-between gap-4">
              <dt className="text-secondary">Application reference</dt>
              <dd className="font-mono font-semibold text-ink">{submitted.applicationRef}</dd>
            </div>
            <div className="py-4 flex justify-between gap-4">
              <dt className="text-secondary">Applied role</dt>
              <dd className="font-medium text-ink">{submitted.jobTitle}</dd>
            </div>
            <div className="py-4 flex justify-between gap-4">
              <dt className="text-secondary">Confirmation email</dt>
              <dd className="font-medium text-ink">
                {submitted.confirmationEmailSent
                  ? 'Sent to your inbox'
                  : 'Queued for delivery'}
              </dd>
            </div>
          </dl>

          <p className="mt-6 text-xs leading-relaxed text-secondary">
            {COMPENSATION_DISCLOSURE_TEXT}
          </p>

          <div className="mt-9 flex flex-wrap gap-3">
            <Link to="/careers/jobs" className="btn-ink">
              Explore other roles
            </Link>
            <Link to="/" className="btn-outline">
              Return to homepage
            </Link>
          </div>
        </div>
      </main>
    )
  }

  if (!job) {
    return (
      <main id="main-content" className="hm-careers-scope min-h-screen pt-20 pb-24">
        <div className="mx-auto max-w-[42rem] px-5 sm:px-8 py-14">
          <Link to="/careers/jobs" className="inline-flex items-center gap-2 text-sm text-secondary hover:text-ink mb-8">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Open Roles</span>
          </Link>
          <h1 className="font-display text-3xl font-medium text-ink">
            Applications are not currently open for this role.
          </h1>
          <p className="mt-3 text-base text-secondary leading-relaxed">
            Only published positions accept applications. Please explore open roles on our Careers
            directory.
          </p>
          <div className="mt-8">
            <Link to="/careers/jobs" className="btn-ink">
              View Open Roles
            </Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main id="main-content" className="hm-careers-scope min-h-screen pt-14 sm:pt-18 pb-24">
      <div className="mx-auto max-w-[46rem] px-5 sm:px-8 pt-8 sm:pt-10">
        <Link
          to={`/careers/jobs/${job.slug}`}
          className="inline-flex items-center gap-2 text-sm text-secondary hover:text-ink mb-8"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to {job.title}</span>
        </Link>

        <header className="pb-8 border-b border-ink/12">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-2">
            {job.departmentName} · {job.workMode}
          </p>
          <h1 className="font-display text-[clamp(1.9rem,1.35rem+1.6vw,2.75rem)] font-medium leading-[1.1] tracking-[-0.025em] text-ink">
            Apply for {job.title}
          </h1>
          <p className="mt-3 text-sm text-secondary leading-relaxed">
            No Helpamart account required. We do not ask for Aadhaar, PAN, bank details, passwords,
            or any payment. {ZERO_FEE_DISCLOSURE_TEXT}
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate className="mt-10 space-y-8">
          {errorSummary && (
            <div
              ref={errorRef}
              tabIndex={-1}
              role="alert"
              className="rounded-lg border border-coral-deep bg-coral/12 px-4 py-3.5 text-sm font-medium text-ink"
            >
              {errorSummary}
            </div>
          )}

          {/* Honeypot field hidden from real users & assistive technologies */}
          <div className="visually-hidden" aria-hidden="true">
            <label htmlFor="company-website-hp">Leave this blank</label>
            <input
              id="company-website-hp"
              name="companyWebsite"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={companyWebsite}
              onChange={e => setCompanyWebsite(e.target.value)}
            />
          </div>

          <section className="space-y-5">
            <h2 className="font-display text-lg font-semibold text-ink border-b border-ink/10 pb-2">
              Basic Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <Field label="Full name" id="apply-name" required error={fieldErrors.fullName}>
                <input
                  id="apply-name"
                  type="text"
                  autoComplete="name"
                  maxLength={120}
                  required
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  value={fullName}
                  onChange={e => {
                    setFullName(e.target.value)
                    clearError('fullName')
                  }}
                  className="hm-career-input"
                />
              </Field>
              <Field label="Email address" id="apply-email" required error={fieldErrors.email}>
                <input
                  id="apply-email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={160}
                  required
                  aria-invalid={Boolean(fieldErrors.email)}
                  value={email}
                  onChange={e => {
                    setEmail(e.target.value)
                    clearError('email')
                  }}
                  className="hm-career-input"
                />
              </Field>
              <Field label="Current city" id="apply-city" required error={fieldErrors.city}>
                <input
                  id="apply-city"
                  type="text"
                  maxLength={100}
                  required
                  aria-invalid={Boolean(fieldErrors.city)}
                  value={city}
                  onChange={e => {
                    setCity(e.target.value)
                    clearError('city')
                  }}
                  className="hm-career-input"
                />
              </Field>
              <Field label="Phone number (optional)" id="apply-phone" error={fieldErrors.phone}>
                <input
                  id="apply-phone"
                  type="tel"
                  autoComplete="tel"
                  maxLength={25}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  value={phone}
                  onChange={e => {
                    setPhone(e.target.value)
                    clearError('phone')
                  }}
                  className="hm-career-input"
                />
              </Field>
            </div>
          </section>

          <section className="space-y-5">
            <h2 className="font-display text-lg font-semibold text-ink border-b border-ink/10 pb-2">
              Education &amp; Profile
            </h2>
            <Field
              label="Current education or professional status"
              id="apply-edu"
              required
              hint="e.g. 3rd-year B.Tech student, Recent graduate, Working professional"
              error={fieldErrors.educationStatus}
            >
              <input
                id="apply-edu"
                type="text"
                maxLength={140}
                required
                aria-invalid={Boolean(fieldErrors.educationStatus)}
                value={educationStatus}
                onChange={e => {
                  setEducationStatus(e.target.value)
                  clearError('educationStatus')
                }}
                className="hm-career-input"
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <Field label="College / university (optional)" id="apply-college">
                <input
                  id="apply-college"
                  type="text"
                  maxLength={180}
                  value={collegeUniversity}
                  onChange={e => setCollegeUniversity(e.target.value)}
                  className="hm-career-input"
                />
              </Field>
              <Field label="Degree & specialisation (optional)" id="apply-degree">
                <input
                  id="apply-degree"
                  type="text"
                  maxLength={180}
                  value={degreeSpecialization}
                  onChange={e => setDegreeSpecialization(e.target.value)}
                  className="hm-career-input"
                />
              </Field>
              <Field label="Graduation year (optional)" id="apply-grad">
                <input
                  id="apply-grad"
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  value={graduationYear}
                  onChange={e => setGraduationYear(e.target.value)}
                  className="hm-career-input"
                />
              </Field>
            </div>
            <Field label="Selected internship role" id="apply-role">
              <input
                id="apply-role"
                type="text"
                value={`${job.title} (${job.departmentName})`}
                readOnly
                className="hm-career-input bg-ivory text-secondary cursor-default"
              />
            </Field>
          </section>

          <section className="space-y-5">
            <h2 className="font-display text-lg font-semibold text-ink border-b border-ink/10 pb-2">
              Skills, Availability &amp; Resume
            </h2>
            <Field
              label="Relevant skills"
              id="apply-skills"
              required
              error={fieldErrors.relevantSkills}
            >
              <textarea
                id="apply-skills"
                rows={3}
                maxLength={1200}
                required
                aria-invalid={Boolean(fieldErrors.relevantSkills)}
                value={relevantSkills}
                onChange={e => {
                  setRelevantSkills(e.target.value)
                  clearError('relevantSkills')
                }}
                className="hm-career-input resize-y"
              />
            </Field>
            <Field
              label="Availability"
              id="apply-availability"
              required
              hint="When can you begin, and how many weeks/hours generally work for you?"
              error={fieldErrors.availability}
            >
              <input
                id="apply-availability"
                type="text"
                maxLength={240}
                required
                aria-invalid={Boolean(fieldErrors.availability)}
                value={availability}
                onChange={e => {
                  setAvailability(e.target.value)
                  clearError('availability')
                }}
                className="hm-career-input"
              />
            </Field>

            <Field
              label="Resume (PDF only, max 5 MB)"
              id="apply-resume"
              required
              error={fieldErrors.resume}
            >
              <label
                htmlFor="apply-resume"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-dashed border-ink/30 bg-white px-4 py-4 cursor-pointer hover:border-ink transition-colors"
              >
                <span className="flex items-center gap-3 text-sm text-ink min-w-0">
                  {resumeFileName ? (
                    <FileText className="h-5 w-5 shrink-0 text-ink" aria-hidden="true" />
                  ) : (
                    <Upload className="h-5 w-5 shrink-0 text-secondary" aria-hidden="true" />
                  )}
                  <span className="truncate">
                    {resumeFileName
                      ? `${resumeFileName} (${Math.max(1, Math.round(resumeSize / 1024))} KB)`
                      : 'Choose PDF resume from your device'}
                  </span>
                </span>
                <span className="text-xs font-semibold text-ink underline underline-offset-4 shrink-0">
                  {resumeFileName ? 'Replace PDF' : 'Select file'}
                </span>
              </label>
              <input
                id="apply-resume"
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleResumeChange}
                className="visually-hidden"
                aria-invalid={Boolean(fieldErrors.resume)}
              />
            </Field>
          </section>

          <section className="space-y-5">
            <h2 className="font-display text-lg font-semibold text-ink border-b border-ink/10 pb-2">
              Links &amp; Experience (Optional)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <Field label="LinkedIn profile" id="apply-linkedin" error={fieldErrors.linkedinUrl}>
                <input
                  id="apply-linkedin"
                  type="url"
                  autoCapitalize="none"
                  placeholder="https://linkedin.com/in/…"
                  value={linkedinUrl}
                  onChange={e => {
                    setLinkedinUrl(e.target.value)
                    clearError('linkedinUrl')
                  }}
                  className="hm-career-input"
                />
              </Field>
              <Field label="GitHub profile" id="apply-github" error={fieldErrors.githubUrl}>
                <input
                  id="apply-github"
                  type="url"
                  autoCapitalize="none"
                  placeholder="https://github.com/…"
                  value={githubUrl}
                  onChange={e => {
                    setGithubUrl(e.target.value)
                    clearError('githubUrl')
                  }}
                  className="hm-career-input"
                />
              </Field>
              <Field label="Portfolio website" id="apply-portfolio" error={fieldErrors.portfolioUrl}>
                <input
                  id="apply-portfolio"
                  type="url"
                  autoCapitalize="none"
                  placeholder="https://…"
                  value={portfolioUrl}
                  onChange={e => {
                    setPortfolioUrl(e.target.value)
                    clearError('portfolioUrl')
                  }}
                  className="hm-career-input"
                />
              </Field>
            </div>
            <Field label="Relevant project links" id="apply-projects">
              <textarea
                id="apply-projects"
                rows={2}
                maxLength={1000}
                value={projectLinks}
                onChange={e => setProjectLinks(e.target.value)}
                className="hm-career-input resize-y"
              />
            </Field>
            <Field label="Previous internship experience (optional)" id="apply-exp">
              <textarea
                id="apply-exp"
                rows={3}
                maxLength={2000}
                value={previousExperience}
                onChange={e => setPreviousExperience(e.target.value)}
                className="hm-career-input resize-y"
              />
            </Field>
          </section>

          <section className="space-y-5">
            <h2 className="font-display text-lg font-semibold text-ink border-b border-ink/10 pb-2">
              Questions
            </h2>
            <Field
              label="Why do you want to join Helpamart?"
              id="apply-why"
              required
              hint={`${whyHelpamart.length} / 2500 characters`}
              error={fieldErrors.whyHelpamart}
            >
              <textarea
                id="apply-why"
                rows={4}
                maxLength={2500}
                required
                aria-invalid={Boolean(fieldErrors.whyHelpamart)}
                value={whyHelpamart}
                onChange={e => {
                  setWhyHelpamart(e.target.value)
                  clearError('whyHelpamart')
                }}
                className="hm-career-input resize-y"
              />
            </Field>
            <Field
              label={job.roleQuestion}
              id="apply-role-q"
              required
              hint={`${roleQuestionAnswer.length} / 2500 characters`}
              error={fieldErrors.roleQuestionAnswer}
            >
              <textarea
                id="apply-role-q"
                rows={4}
                maxLength={2500}
                required
                aria-invalid={Boolean(fieldErrors.roleQuestionAnswer)}
                value={roleQuestionAnswer}
                onChange={e => {
                  setRoleQuestionAnswer(e.target.value)
                  clearError('roleQuestionAnswer')
                }}
                className="hm-career-input resize-y"
              />
            </Field>
            <Field label="Additional information (optional)" id="apply-extra">
              <textarea
                id="apply-extra"
                rows={2}
                maxLength={1500}
                value={additionalInfo}
                onChange={e => setAdditionalInfo(e.target.value)}
                className="hm-career-input resize-y"
              />
            </Field>
          </section>

          {/* Explicit Unchecked Acknowledgements */}
          <section className="border-t border-ink/12 pt-7 space-y-4">
            <label className="flex items-start gap-3 text-sm leading-relaxed text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={unpaidAcknowledged}
                onChange={e => {
                  setUnpaidAcknowledged(e.target.checked)
                  clearError('unpaidAcknowledged')
                }}
                aria-invalid={Boolean(fieldErrors.unpaidAcknowledged)}
                className="mt-1 h-4 w-4 accent-[#151515] shrink-0"
              />
              <span>
                I understand that this is an unpaid internship and that future paid opportunities
                are subject to performance and availability, with no guarantee of employment.
              </span>
            </label>
            {fieldErrors.unpaidAcknowledged && (
              <p className="text-xs font-medium text-coral-deep pl-7">{fieldErrors.unpaidAcknowledged}</p>
            )}

            <label className="flex items-start gap-3 text-sm leading-relaxed text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={privacyAcknowledged}
                onChange={e => {
                  setPrivacyAcknowledged(e.target.checked)
                  clearError('privacyAcknowledged')
                }}
                aria-invalid={Boolean(fieldErrors.privacyAcknowledged)}
                className="mt-1 h-4 w-4 accent-[#151515] shrink-0"
              />
              <span>
                I agree that Helpamart may process my application information for recruitment
                purposes in accordance with its{' '}
                <Link to="/privacy" className="underline underline-offset-4 font-medium">
                  privacy policy
                </Link>
                .
              </span>
            </label>
            {fieldErrors.privacyAcknowledged && (
              <p className="text-xs font-medium text-coral-deep pl-7">{fieldErrors.privacyAcknowledged}</p>
            )}
          </section>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-secondary">
              Resumes are stored privately and never made publicly accessible.
            </p>
            <button type="submit" disabled={submitting} className="btn-ink disabled:opacity-60">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Submitting…</span>
                </>
              ) : (
                <>
                  <span>Submit Application</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}

function Field({
  label,
  id,
  required,
  hint,
  error,
  children,
}: {
  label: string
  id: string
  required?: boolean
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label} {required && <span className="text-coral-deep" aria-hidden="true">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-coral-deep">{error}</p>
      ) : hint ? (
        <p className="text-xs text-secondary">{hint}</p>
      ) : null}
    </div>
  )
}
