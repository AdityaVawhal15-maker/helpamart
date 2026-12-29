import { calculateRevenueSplit } from '@/lib/revenue'
import { getMentorBookings, getMentorProfileVisitors, getMentorStats, type MentorBooking, type ProfileVisitor } from '@/lib/mentor'
import { supabase } from '@/lib/supabase'

export interface MentorEarningRecord {
  id: string
  bookingId: string | null
  grossCents: number
  commissionCents: number
  gatewayFeeCents: number
  taxCents: number
  payableCents: number
  currency: string
  status: string
  createdAt: string
}

export interface MentorPayoutRecord {
  id: string
  totalCents: number
  currency: string
  status: string
  reference: string | null
  scheduledAt: string | null
  paidAt: string | null
  createdAt: string
}

export interface MentorActivityItem {
  id: string
  kind: 'booking' | 'completed' | 'payment' | 'view'
  title: string
  subtitle: string
  timestamp: string
}

export interface MentorStudioSnapshot {
  stats: { upcoming: number; completed: number; views: number }
  bookings: MentorBooking[]
  visitors: ProfileVisitor[]
  earningsRows: MentorEarningRecord[]
  payouts: MentorPayoutRecord[]
  recentActivity: MentorActivityItem[]
  earningsSummary: {
    grossCents: number
    platformFeeCents: number
    mentorNetCents: number
    accruedCents: number
    payableCents: number
    paidOutCents: number
  }
}

export async function fetchMentorStudioSnapshot(mentorId: string): Promise<MentorStudioSnapshot> {
  const [statsRes, bookings, visitors, earningsQuery, payoutsQuery] = await Promise.all([
    getMentorStats(mentorId).catch(() => ({ upcomingSessions: 0, completedSessions: 0, profileViews: 0 })),
    getMentorBookings(mentorId).catch(() => [] as MentorBooking[]),
    getMentorProfileVisitors(mentorId, 60).catch(() => [] as ProfileVisitor[]),
    supabase
      .from('hm_mentor_earnings')
      .select('id,booking_id,gross_cents,commission_cents,gateway_fee_cents,tax_cents,payable_cents,currency,status,created_at')
      .eq('mentor_id', mentorId)
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('hm_payouts')
      .select('id,total_cents,currency,status,reference,scheduled_at,paid_at,created_at')
      .eq('mentor_id', mentorId)
      .order('created_at', { ascending: false })
      .limit(50),
  ])

  const earningsRows: MentorEarningRecord[] = Array.isArray(earningsQuery.data)
    ? earningsQuery.data.map((r: any) => ({
        id: r.id,
        bookingId: r.booking_id || null,
        grossCents: r.gross_cents ?? 0,
        commissionCents: r.commission_cents ?? 0,
        gatewayFeeCents: r.gateway_fee_cents ?? 0,
        taxCents: r.tax_cents ?? 0,
        payableCents: r.payable_cents ?? 0,
        currency: r.currency || 'INR',
        status: r.status || 'accrued',
        createdAt: r.created_at,
      }))
    : []

  const payouts: MentorPayoutRecord[] = Array.isArray(payoutsQuery.data)
    ? payoutsQuery.data.map((r: any) => ({
        id: r.id,
        totalCents: r.total_cents ?? 0,
        currency: r.currency || 'INR',
        status: r.status || 'pending',
        reference: r.reference || null,
        scheduledAt: r.scheduled_at || null,
        paidAt: r.paid_at || null,
        createdAt: r.created_at,
      }))
    : []

  // Summarize using hm_mentor_earnings when present; reconcile unpaid-ledger completed bookings cleanly
  let grossCents = 0
  let platformFeeCents = 0
  let mentorNetCents = 0
  let accruedCents = 0
  let payableCents = 0
  let paidOutCents = 0

  if (earningsRows.length > 0) {
    for (const row of earningsRows) {
      grossCents += row.grossCents
      platformFeeCents += row.commissionCents
      mentorNetCents += row.payableCents
      if (row.status === 'paid') paidOutCents += row.payableCents
      else if (row.status === 'payable') payableCents += row.payableCents
      else if (row.status === 'accrued') accruedCents += row.payableCents
    }
  } else {
    for (const b of bookings) {
      if (b.paymentStatus === 'completed' && (b.priceCents ?? 0) > 0 && b.status !== 'cancelled') {
        const split = calculateRevenueSplit(b.priceCents!)
        grossCents += split.priceCents
        platformFeeCents += split.platformShareCents
        mentorNetCents += split.mentorShareCents
        accruedCents += split.mentorShareCents
      }
    }
  }

  // Genuine activity timeline sorted newest first
  const activity: MentorActivityItem[] = []
  for (const b of bookings.slice(0, 12)) {
    if (b.status === 'completed') {
      activity.push({
        id: `completed-${b.id}`,
        kind: 'completed',
        title: `Completed "${b.serviceTitle}"`,
        subtitle: `Session with ${b.menteeName}`,
        timestamp: b.endAt || b.startAt,
      })
    } else if (b.paymentStatus === 'completed' && b.status === 'confirmed') {
      activity.push({
        id: `booking-${b.id}`,
        kind: 'booking',
        title: `Confirmed session with ${b.menteeName}`,
        subtitle: b.serviceTitle,
        timestamp: b.startAt,
      })
    }
  }
  for (const v of visitors.slice(0, 6)) {
    activity.push({
      id: `view-${v.id}`,
      kind: 'view',
      title: 'Profile viewed',
      subtitle: v.visitorName || 'Member visitor',
      timestamp: v.viewedAt,
    })
  }
  activity.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

  return {
    stats: {
      upcoming: statsRes.upcomingSessions,
      completed: statsRes.completedSessions,
      views: statsRes.profileViews,
    },
    bookings,
    visitors,
    earningsRows,
    payouts,
    recentActivity: activity.slice(0, 8),
    earningsSummary: {
      grossCents,
      platformFeeCents,
      mentorNetCents,
      accruedCents,
      payableCents,
      paidOutCents,
    },
  }
}
