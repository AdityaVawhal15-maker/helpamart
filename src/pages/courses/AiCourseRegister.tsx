import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { AI_COURSE_DETAILS } from '@/data/learningStudio'

const LEVELS = ['Complete beginner', 'Some basics', 'Intermediate']
const EXP = ['No coding yet', 'Basic scripting / college coursework', 'Comfortable building projects']
const STATUSES = ['Student', 'Recent graduate', 'Working professional', 'Founder / Builder', 'Career transition']

export default function AiCourseRegister() {
  const { user } = useAuth()
  const [step, setStep] = useState(0)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [currentStatus, setCurrentStatus] = useState(STATUSES[0])
  const [institution, setInstitution] = useState('')
  const [aiLevel, setAiLevel] = useState(LEVELS[0])
  const [codingExp, setCodingExp] = useState(EXP[0])
  const [objective, setObjective] = useState('')
  const [language, setLanguage] = useState('English')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<{ referenceId: string; status: string; paymentStatus: string } | null>(null)

  useEffect(() => {
    if (user?.name && !fullName) setFullName(user.name)
    if (user?.email && !email) setEmail(user.email)
  }, [user, fullName, email])

  function next() {
    setError(null)
    if (step === 0) {
      if (fullName.trim().length < 2) return setError('Please enter your full name.')
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError('Please enter a valid email address.')
    }
    if (step === 1 && objective.trim().length < 10) {
      return setError('Share at least a short sentence on what you want to learn or build.')
    }
    setStep(s => Math.min(2, s + 1))
  }

  async function submit() {
    if (!consent) {
      setError('Please confirm the terms and privacy notice to continue.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseSlug: AI_COURSE_DETAILS.slug,
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim() || undefined,
          currentStatus,
          institution: institution.trim() || undefined,
          aiLevel,
          codingExperience: codingExp,
          learningObjective: objective.trim(),
          preferredLanguage: language,
          consentAccepted: true,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(json.error || 'Could not save your registration right now.')
      }
      setConfirmation({
        referenceId: json.referenceId,
        status: json.enrollmentStatus || 'interest_registered',
        paymentStatus: json.paymentStatus || 'awaiting_payment',
      })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main id="main-content" className="min-h-screen bg-[#F7F5EF] text-[#171715] pt-14 sm:pt-20 pb-24">
      <div className="mx-auto max-w-2xl px-5 sm:px-8 pt-6 space-y-8">
        <Link to="/courses/ai-development" className="inline-flex items-center gap-2 text-sm text-[#171715]/65 hover:text-[#171715]">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to course details
        </Link>

        {confirmation ? (
          <div className="rounded-3xl bg-white border border-[#E8DFD0] p-8 sm:p-12 text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-[#C9ED91] flex items-center justify-center mx-auto border border-[#171715]/15">
              <CheckCircle2 className="w-7 h-7 text-[#171715]" aria-hidden="true" />
            </div>
            <h1 className="font-display text-3xl font-semibold text-[#171715]">
              Your AI journey starts here.
            </h1>
            <p className="text-sm text-[#171715]/70 max-w-md mx-auto leading-relaxed">
              Your registration for <strong>{AI_COURSE_DETAILS.title}</strong> ({AI_COURSE_DETAILS.dateDisplay}) has been recorded. Email confirmation may arrive later once mail service resumes.
            </p>
            <div className="rounded-2xl bg-[#F7F5EF] border border-[#E8DFD0] p-5 text-left text-sm space-y-2">
              <div className="flex justify-between"><span className="text-[#171715]/60">Reference</span><strong className="font-mono">{confirmation.referenceId}</strong></div>
              <div className="flex justify-between"><span className="text-[#171715]/60">Enrollment status</span><strong className="capitalize">{confirmation.status.replaceAll('_', ' ')}</strong></div>
              <div className="flex justify-between"><span className="text-[#171715]/60">Payment status</span><strong className="capitalize">{confirmation.paymentStatus.replaceAll('_', ' ')}</strong></div>
              <div className="flex justify-between"><span className="text-[#171715]/60">Course fee</span><strong>₹{AI_COURSE_DETAILS.priceRupees} INR</strong></div>
            </div>
            <p className="text-xs text-[#171715]/55">
              Support: <a href="mailto:hello@helpamart.com" className="underline">hello@helpamart.com</a>
            </p>
          </div>
        ) : (
          <div className="rounded-3xl bg-white border border-[#E8DFD0] p-7 sm:p-10 space-y-7">
            <header className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#65538D]">
                Step 0{step + 1} of 03 · ₹{AI_COURSE_DETAILS.priceRupees} · {AI_COURSE_DETAILS.dateDisplay}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#171715]">
                {step === 0 ? 'Introduce yourself' : step === 1 ? 'Tell us what you want to learn' : 'Review and register'}
              </h1>
            </header>

            {step === 0 && (
              <div className="space-y-4">
                <label className="field-label block">Full name *<input className="field-input mt-1" value={fullName} onChange={e => setFullName(e.target.value)} /></label>
                <label className="field-label block">Email address *<input className="field-input mt-1" type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
                <label className="field-label block">Phone / WhatsApp (optional)<input className="field-input mt-1" type="tel" value={phone} onChange={e => setPhone(e.target.value)} /></label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="field-label block">Current status
                    <select className="field-input mt-1" value={currentStatus} onChange={e => setCurrentStatus(e.target.value)}>
                      {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </label>
                  <label className="field-label block">Institution / Org (optional)<input className="field-input mt-1" value={institution} onChange={e => setInstitution(e.target.value)} /></label>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="field-label block">Current AI knowledge level
                    <select className="field-input mt-1" value={aiLevel} onChange={e => setAiLevel(e.target.value)}>
                      {LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </label>
                  <label className="field-label block">Programming experience
                    <select className="field-input mt-1" value={codingExp} onChange={e => setCodingExp(e.target.value)}>
                      {EXP.map(x => <option key={x} value={x}>{x}</option>)}
                    </select>
                  </label>
                </div>
                <label className="field-label block">Preferred learning language<input className="field-input mt-1" value={language} onChange={e => setLanguage(e.target.value)} /></label>
                <label className="field-label block">Primary learning objective *
                  <textarea rows={3} maxLength={600} className="field-input mt-1 py-2.5" value={objective} onChange={e => setObjective(e.target.value)} placeholder="What do you hope to understand or build?" />
                </label>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-[#F7F5EF] border border-[#E8DFD0] p-5 text-sm space-y-2">
                  <div className="flex justify-between"><span className="text-[#171715]/60">Participant</span><strong>{fullName}</strong></div>
                  <div className="flex justify-between"><span className="text-[#171715]/60">Course</span><strong>{AI_COURSE_DETAILS.title}</strong></div>
                  <div className="flex justify-between"><span className="text-[#171715]/60">Date</span><strong>{AI_COURSE_DETAILS.dateDisplay}</strong></div>
                  <div className="flex justify-between"><span className="text-[#171715]/60">Fee</span><strong>₹{AI_COURSE_DETAILS.priceRupees} INR</strong></div>
                  <div className="flex justify-between"><span className="text-[#171715]/60">Payment state</span><strong>Interest registration (live payments paused)</strong></div>
                </div>
                <label className="flex items-start gap-3 rounded-2xl bg-[#F7F5EF] border border-[#E8DFD0] p-4 cursor-pointer">
                  <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#171715]" />
                  <span className="text-xs text-[#171715]/80 leading-relaxed">
                    I agree to Helpamart&apos;s <a href="/terms" className="underline">Terms</a> and <a href="/privacy" className="underline">Privacy Policy</a> for this course registration.
                  </span>
                </label>
              </div>
            )}

            {error && <p role="alert" className="rounded-xl bg-coral/15 border border-coral px-4 py-2.5 text-xs font-medium text-[#171715]">{error}</p>}

            <div className="flex items-center justify-between pt-4 border-t border-[#E8DFD0]">
              <button type="button" onClick={() => setStep(s => Math.max(0, s - 1))} disabled={step === 0 || busy} className="btn-outline disabled:opacity-40">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              {step < 2 ? (
                <button type="button" onClick={next} className="btn-ink">
                  Continue <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button type="button" disabled={busy || !consent} onClick={() => void submit()} className="btn-ink disabled:opacity-50">
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Register interest — ₹{AI_COURSE_DETAILS.priceRupees}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
