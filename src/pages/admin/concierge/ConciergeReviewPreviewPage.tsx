import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { BadgeCheck, Calendar, CheckCircle2, Globe, Loader2, Shield } from 'lucide-react'
import { fetchPublicConciergePreview } from '@/lib/conciergeApi'
import { formatConciseIdentity } from '@/components/mentor-redesign/mentorPresentation'

export default function ConciergeReviewPreviewPage() {
  const { mentorId = '' } = useParams<{ mentorId: string }>()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchPublicConciergePreview>> | null>(null)

  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => {
      document.head.removeChild(meta)
    }
  }, [])

  useEffect(() => {
    if (!mentorId || !token) {
      setError('Invalid or missing preview token.')
      setLoading(false)
      return
    }
    let alive = true
    setLoading(true)
    fetchPublicConciergePreview(mentorId, token)
      .then(res => {
        if (alive) setData(res)
      })
      .catch(err => {
        if (alive) setError(err?.message || 'This private preview link has expired or been revoked.')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [mentorId, token])

  return (
    <main id="main-content" className="min-h-screen bg-[#FAF7F2] text-[#201E20] py-16 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-2xl bg-[#30121C] text-[#FAF7F2] p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-[#E9D5BE]" aria-hidden="true" />
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#E9D5BE]">
              Private Concierge Profile Draft · Not Published Yet
            </span>
          </div>
          {data?.expiresAt && (
            <span className="text-[11px] text-[#EAD8DC]">
              Expires {new Date(data.expiresAt).toLocaleDateString('en-IN')}
            </span>
          )}
        </div>

        {loading ? (
          <div className="py-20 flex justify-center text-[#501C2B]">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : error || !data ? (
          <div className="rounded-3xl border border-[#E5DDD5] bg-white p-10 text-center">
            <h1 className="font-display text-2xl font-bold text-[#201E20]">Preview Unavailable</h1>
            <p className="mt-2 text-sm text-[#615D60]">{error}</p>
          </div>
        ) : (
          <article className="rounded-3xl border border-[#E5DDD5] bg-white p-6 sm:p-10 space-y-7 shadow-soft">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#E5DDD5]">
              <div className="w-24 h-24 rounded-full bg-[#F1D1BB] border border-[#E5DDD5] overflow-hidden shrink-0 flex items-center justify-center">
                {data.mentor.photo_url ? (
                  <img src={data.mentor.photo_url} alt={data.mentor.name} className="w-full h-full object-cover rounded-full" />
                ) : (
                  <span className="font-display font-bold text-2xl text-[#501C2B]">
                    {(data.mentor.name || 'M').slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#201E20]">
                    {data.mentor.name}
                  </h1>
                  <BadgeCheck className="w-5 h-5 text-[#166534]" aria-hidden="true" />
                </div>
                <p className="text-sm font-medium text-[#615D60] mt-1">
                  {formatConciseIdentity(data.mentor.role, data.mentor.company)}
                  {data.mentor.location ? ` · ${data.mentor.location}` : ''}
                </p>
                <div className="flex flex-wrap gap-2 mt-3 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] border border-[#E5DDD5] px-3 py-1 font-semibold">
                    <Globe className="w-3.5 h-3.5 text-[#501C2B]" aria-hidden="true" />
                    {(data.mentor.languages || ['English']).join(' · ')}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] border border-[#E5DDD5] px-3 py-1 font-semibold">
                    <Calendar className="w-3.5 h-3.5 text-[#501C2B]" aria-hidden="true" />
                    {data.mentor.availability_confirmation_mode === 'weekly_confirmed'
                      ? 'Weekly Confirmed Availability'
                      : 'Flexible Weekly Schedule'}
                  </span>
                </div>
              </div>
            </div>

            {data.mentor.intro && (
              <p className="font-display text-lg font-semibold leading-snug text-[#201E20]">
                {data.mentor.intro}
              </p>
            )}

            {data.mentor.about && (
              <div className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#501C2B]">Biography</h2>
                <p className="text-sm leading-relaxed text-[#453E42] whitespace-pre-line">{data.mentor.about}</p>
              </div>
            )}

            {(data.mentor.skills?.length || 0) > 0 && (
              <div className="flex flex-wrap gap-2">
                {data.mentor.skills.map((s: string) => (
                  <span
                    key={s}
                    className="rounded-full bg-[#F3EDE6] border border-[#E2D5C8] px-3 py-1 text-xs font-semibold text-[#30121C]"
                  >
                    {s}
                  </span>
                ))}
              </div>
            )}

            {data.services?.length > 0 && (
              <div className="space-y-3 pt-2">
                <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#501C2B]">
                  Proposed 1:1 Session
                </h2>
                {data.services.map((svc: any) => (
                  <div
                    key={svc.id}
                    className="rounded-2xl border border-[#E5DDD5] bg-[#FAF7F2] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-display font-bold text-base text-[#201E20]">{svc.title}</p>
                      <p className="text-xs text-[#615D60] mt-0.5">{svc.description}</p>
                    </div>
                    <span className="rounded-full bg-[#501C2B] text-[#FAF7F2] px-3.5 py-1.5 text-xs font-bold shrink-0">
                      {svc.is_complimentary || svc.price_cents === 0
                        ? `Complimentary (₹0) · ${svc.duration_minutes}m`
                        : `₹${Math.round(svc.price_cents / 100)} · ${svc.duration_minutes}m`}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-[#BBF7D0] bg-[#ECFDF5] p-4 flex items-start gap-3 text-xs text-[#166534]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                <strong>Feedback for the Helpamart Concierge team:</strong> Reply to your Helpamart Concierge thread or email{' '}
                <a href="mailto:hello@helpamart.com" className="underline font-bold">hello@helpamart.com</a>{' '}
                to approve publication or request refinements.
              </p>
            </div>
          </article>
        )}
      </div>
    </main>
  )
}
