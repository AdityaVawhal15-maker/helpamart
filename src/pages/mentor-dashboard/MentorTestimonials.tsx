import { useEffect, useState } from 'react'
import { Eye, EyeOff, MessageSquareQuote, Star } from 'lucide-react'
import { MentorStudioLayout } from '@/components/studio/MentorStudioLayout'
import { fetchMentorStudioSummary, moderateStudioReview, type SessionReviewItem } from '@/lib/studioApi'
import { useToast } from '@/components/ui/Toast'

export default function MentorTestimonials() {
  const { toast } = useToast()
  const [reviews, setReviews] = useState<SessionReviewItem[]>([])
  const [migrationPending, setMigrationPending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({})

  useEffect(() => {
    void fetchMentorStudioSummary()
      .then(res => {
        setReviews(res.reviews || [])
        setMigrationPending(Boolean(res.reviewsPending))
        const initial: Record<string, string> = {}
        for (const r of res.reviews || []) initial[r.id] = r.mentor_reply || ''
        setReplyDrafts(initial)
      })
      .finally(() => setLoading(false))
  }, [])

  async function updateReview(id: string, patch: { featured?: boolean; hiddenByMentor?: boolean; mentorReply?: string }) {
    try {
      const updated = await moderateStudioReview({ reviewId: id, ...patch })
      setReviews(prev => prev.map(r => (r.id === id ? updated : r)))
      toast('Testimonial preference updated.', 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to update review.', 'error')
    }
  }

  const average = reviews.length
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(2)
    : null

  return (
    <MentorStudioLayout
      title="Testimonials & Verified Reviews"
      subtitle="Only learners who completed a verified session can leave a rating and review. You can feature or reply without altering student words."
      reviewCount={reviews.length}
    >
      <div className="space-y-6">
        {migrationPending && (
          <div className="rounded-xl border border-[#F3D19E] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
            Verified reviews activate as soon as the Mentor Studio database migration is approved and applied.
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#E2E6EF] bg-white p-5">
            <p className="text-xs font-medium text-[#5C6678]">Average verified rating</p>
            <p className="mt-2 font-display text-2xl font-semibold text-[#151A24]">
              {average ? `${average} / 5.0` : 'No ratings yet'}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2E6EF] bg-white p-5">
            <p className="text-xs font-medium text-[#5C6678]">Verified learner reviews</p>
            <p className="mt-2 font-display text-2xl font-semibold text-[#151A24]">{reviews.length}</p>
          </div>
          <div className="rounded-2xl border border-[#E2E6EF] bg-white p-5">
            <p className="text-xs font-medium text-[#5C6678]">Featured on public profile</p>
            <p className="mt-2 font-display text-2xl font-semibold text-[#126B65]">
              {reviews.filter(r => r.featured && !r.hidden_by_mentor).length}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#E2E6EF] bg-white p-10 text-center text-xs text-[#5C6678]">
            Loading verified reviews...
          </div>
        ) : reviews.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD3E1] bg-white p-12 text-center">
            <MessageSquareQuote className="mx-auto h-8 w-8 text-[#9AA4B5]" />
            <h2 className="mt-3 font-display text-base font-semibold text-[#151A24]">No verified reviews yet</h2>
            <p className="mt-1 text-xs text-[#5C6678] max-w-md mx-auto">
              After learners finish a session with you, Helpamart lets them share an honest reflection tied to their booking.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map(rev => (
              <div key={rev.id} className="rounded-2xl border border-[#E2E6EF] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm text-[#151A24]">{rev.reviewer_display_name}</p>
                    <p className="text-[11px] text-[#5C6678]">
                      {new Date(rev.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })} ·{' '}
                      {rev.public_consent ? 'Learner opted into public display' : 'Private feedback to mentor only'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-1 text-xs font-semibold text-[#92400E]">
                      <Star className="h-3.5 w-3.5 fill-current" /> {rev.rating}.0
                    </span>
                    <button
                      type="button"
                      onClick={() => updateReview(rev.id, { featured: !rev.featured })}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        rev.featured ? 'bg-[#172B4D] text-white' : 'border border-[#CBD3E1]'
                      }`}
                    >
                      {rev.featured ? 'Featured' : 'Feature'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateReview(rev.id, { hiddenByMentor: !rev.hidden_by_mentor })}
                      className="inline-flex items-center gap-1 rounded-full border border-[#CBD3E1] px-3 py-1 text-xs"
                    >
                      {rev.hidden_by_mentor ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5 text-[#126B65]" />}
                      {rev.hidden_by_mentor ? 'Hidden' : 'Visible'}
                    </button>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-[#364153]">&ldquo;{rev.feedback}&rdquo;</p>

                <div className="flex flex-wrap gap-2 border-t border-[#EEF1F6] pt-3">
                  <input
                    type="text"
                    value={replyDrafts[rev.id] ?? ''}
                    onChange={e => setReplyDrafts(prev => ({ ...prev, [rev.id]: e.target.value }))}
                    placeholder="Write a warm public thank-you or response..."
                    className="min-h-9 flex-1 rounded-xl border border-[#CBD3E1] px-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => updateReview(rev.id, { mentorReply: replyDrafts[rev.id] || '' })}
                    className="min-h-9 rounded-full bg-[#126B65] px-4 text-xs font-semibold text-white"
                  >
                    Save reply
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </MentorStudioLayout>
  )
}
