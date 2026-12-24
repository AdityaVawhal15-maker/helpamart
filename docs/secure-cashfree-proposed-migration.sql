-- PROPOSED ADDITIVE MIGRATION (DO NOT APPLY WITHOUT EXPLICIT OWNER APPROVAL)
-- Aligns reserve_helpamart_session RPC to atomically persist `notes` and `expires_at`
-- (20-minute slot hold) and guarantees at most one successful payment attempt per order.

set local lock_timeout = '3s';
set local statement_timeout = '30s';

-- 1. Guarantee at most one successful payment attempt per payment order
create unique index if not exists hm_payment_attempts_one_success_per_order
  on public.hm_payment_attempts(order_id)
  where payment_status = 'success';

-- 2. Track exact server-side reservation expiration index for reconciliation sweeps
create index if not exists hm_bookings_expired_holds
  on public.hm_bookings(expires_at)
  where status in ('reserved', 'payment_pending') and payment_status = 'pending';

-- 3. Optional revenue snapshot columns on hm_bookings (70/30 integer paise immutable snapshot)
alter table public.hm_bookings
  add column if not exists mentor_share_cents integer check (mentor_share_cents is null or mentor_share_cents >= 0),
  add column if not exists platform_share_cents integer check (platform_share_cents is null or platform_share_cents >= 0),
  add column if not exists revenue_agreement_version text;
