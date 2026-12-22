-- Helpamart Paid Marketplace Migration (Corrected)
-- Additive, versioned, backward-compatible. No existing table or column is modified destructively.
-- All new tables use UUID primary keys and timezone-aware UTC timestamps.
-- Migration: 20261221000000_helpamart_paid_marketplace.sql

set local lock_timeout = '3s';
set local statement_timeout = '30s';

-- ─── 1. Mentor archival columns ──────────────────────────────────────────────
-- Soft-delete: archived mentors are excluded from public discovery but
-- booking/payment history is preserved.
alter table public.hm_mentors
  add column if not exists archived_at timestamptz;

-- Price guardrails (configurable per-mentor, owner-approved defaults)
alter table public.hm_mentors
  add column if not exists price_min_cents integer check (price_min_cents >= 0),
  add column if not exists price_max_cents integer check (price_max_cents > 0);
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'hm_mentors_price_guard_check'
  ) then
    alter table public.hm_mentors
      add constraint hm_mentors_price_guard_check
      check (price_min_cents is null or price_max_cents is null or price_min_cents < price_max_cents);
  end if;
end $$;

-- ─── 2. Booking status expansion ─────────────────────────────────────────────
-- New states: reserved, payment_pending, paid_pending_meeting, expired, refund_pending
-- Existing states preserved: pending, confirmed, cancelled, completed
alter table public.hm_bookings
  drop constraint if exists hm_bookings_status_check,
  add constraint hm_bookings_status_check
  check (status in ('reserved','pending','payment_pending','paid_pending_meeting','confirmed','completed','cancelled','expired','refund_pending'));

-- New payment status: refund_pending
alter table public.hm_bookings
  drop constraint if exists hm_bookings_payment_status_check,
  add constraint hm_bookings_payment_status_check
  check (payment_status in ('not_required','pending','completed','failed','refunded','refund_pending'));

-- Snapshot of service price at booking time (paise, immutable)
alter table public.hm_bookings
  add column if not exists service_price_cents integer check (service_price_cents >= 0);

-- Populate snapshot from existing price_cents for historical records
update public.hm_bookings set service_price_cents = price_cents where service_price_cents is null;

-- Historical complimentary booking classification column (stable, protected).
-- Only records that already existed before the paid-only migration may be flagged.
-- Default false prevents clients/API payloads from assigning this classification.
alter table public.hm_bookings
  add column if not exists is_historical_complimentary boolean not null default false;

-- Mark existing complimentary bookings as historical (price_cents=0, payment_status='not_required').
-- These records survive unchanged; no deletion, cancellation, or artificial payment records.
update public.hm_bookings
  set is_historical_complimentary = true
  where price_cents = 0
    and payment_status = 'not_required'
    and is_historical_complimentary = false;

-- Paid-only: new bookings must have positive price.
-- Historical complimentary bookings (flagged during migration) retain free status.
-- No time-dependent exceptions; the flag is the stable classification.
alter table public.hm_bookings
  drop constraint if exists hm_bookings_positive_price_check,
  add constraint hm_bookings_positive_price_check
  check (price_cents > 0 or is_historical_complimentary);

-- Confirmed booking requires positive payment (except historical complimentary).
alter table public.hm_bookings
  drop constraint if exists hm_bookings_confirm_payment_check,
  add constraint hm_bookings_confirm_payment_check
  check (status <> 'confirmed' or is_historical_complimentary or (meet_link is not null and price_cents > 0 and payment_status = 'completed'));

-- ─── 3. hm_mentor_services (normalized mentor-controlled services) ──────────
create table if not exists public.hm_mentor_services (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.hm_mentors(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text not null default '',
  duration_minutes integer not null check (duration_minutes between 15 and 180),
  price_cents integer not null check (price_cents > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  format text not null default 'online' check (format in ('online','in-person','both')),
  languages text[] not null default '{"en"}',
  preparation_instructions text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (price_cents > 0)
);

create index hm_mentor_services_mentor on public.hm_mentor_services(mentor_id, active, sort_order);
create index hm_mentor_services_active on public.hm_mentor_services(active) where active;
create unique index hm_mentor_service_sort on public.hm_mentor_services(mentor_id, sort_order) where active;

-- Migrate existing valid services from hm_mentors.services JSON to normalized table.
-- Generates UUIDs for historical service records where price_cents > 0.
insert into public.hm_mentor_services (mentor_id, title, description, duration_minutes, price_cents, currency, format, languages, active, sort_order)
select
  m.id,
  coalesce(s->>'title', 'Mentorship Session'),
  coalesce(s->>'description', ''),
  coalesce(nullif(s->>'durationMinutes','')::int, 30),
  nullif(s->>'priceCents','')::int,
  coalesce(s->>'currency', 'INR'),
  coalesce(s->>'format', 'online'),
  case
    when s ? 'languages' and jsonb_typeof(s->'languages') = 'array'
    then array(select elem->>'code' from jsonb_array_elements(s->'languages') as elem where elem ? 'code')
    else array['en']
  end,
  coalesce((s->>'active')::boolean, true),
  row_number() over (partition by m.id order by (s->>'sortOrder')::int nulls last)
from public.hm_mentors m
cross join lateral jsonb_array_elements(coalesce(m.services, '[]'::jsonb)) as s
where nullif(s->>'priceCents','')::int > 0
on conflict do nothing;

-- Row level security
alter table public.hm_mentor_services enable row level security;
revoke all on public.hm_mentor_services from public, anon, authenticated, service_role;
grant select, insert, update on public.hm_mentor_services to service_role;
grant select on public.hm_mentor_services to anon, authenticated;

-- Service visibility requires parent mentor published, approved, non-archived.
create policy public_services on public.hm_mentor_services for select using (
  active
  and exists (
    select 1 from public.hm_mentors m
    where m.id = hm_mentor_services.mentor_id
      and m.status = 'published'
      and m.verification_state = 'approved'
      and m.archived_at is null
  )
);

-- Owner services: mentor can manage their own services, cannot reassign ownership.
-- Archived mentors cannot create or edit services through this path.
create policy owner_services on public.hm_mentor_services for all to authenticated
  using (
    mentor_id in (select id from public.hm_mentors where user_id = auth.uid())
    and exists (
      select 1 from public.hm_mentors m
      where m.id = hm_mentor_services.mentor_id
        and m.user_id = auth.uid()
        and m.archived_at is null
    )
  )
  with check (
    mentor_id in (select id from public.hm_mentors where user_id = auth.uid())
    and exists (
      select 1 from public.hm_mentors m
      where m.id = hm_mentor_services.mentor_id
        and m.user_id = auth.uid()
        and m.archived_at is null
    )
  );

-- ─── 4. hm_payment_orders ───────────────────────────────────────────────────
create table if not exists public.hm_payment_orders (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.hm_bookings(id) on delete restrict,
  student_id uuid not null references public.hm_profiles(id) on delete restrict,
  mentor_id uuid not null references public.hm_mentors(id) on delete restrict,
  service_id text,
  provider text not null default 'cashfree' check (provider = 'cashfree'),
  merchant_order_id text not null unique check (char_length(trim(merchant_order_id)) between 3 and 100),
  provider_order_id text unique,
  currency text not null default 'INR' check (currency = 'INR'),
  amount_cents integer not null check (amount_cents > 0),
  order_status text not null default 'created' check (order_status in ('created','active','paid','expired','terminated','failed')),
  order_expires_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index hm_payment_orders_booking on public.hm_payment_orders(booking_id);
create index hm_payment_orders_merchant on public.hm_payment_orders(merchant_order_id);
create index hm_payment_orders_status on public.hm_payment_orders(order_status) where order_status in ('created','active');

alter table public.hm_payment_orders enable row level security;
revoke all on public.hm_payment_orders from public, anon, authenticated, service_role;
grant select, insert, update on public.hm_payment_orders to service_role;
grant select on public.hm_payment_orders to authenticated;
create policy payment_orders_participant on public.hm_payment_orders for select to authenticated
  using (student_id = auth.uid() or mentor_id in (select id from public.hm_mentors where user_id = auth.uid()));

-- ─── 5. hm_payment_attempts ─────────────────────────────────────────────────
create table if not exists public.hm_payment_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.hm_payment_orders(id) on delete cascade,
  provider_payment_id text unique,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'INR',
  payment_status text not null check (payment_status in ('pending','success','failed','cancelled')),
  payment_method_category text,
  verification_result jsonb not null default '{}' check (jsonb_typeof(verification_result)='object'),
  failure_reason text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index hm_payment_attempts_order on public.hm_payment_attempts(order_id, created_at desc);
create index hm_payment_attempts_provider on public.hm_payment_attempts(provider_payment_id) where provider_payment_id is not null;

alter table public.hm_payment_attempts enable row level security;
revoke all on public.hm_payment_attempts from public, anon, authenticated, service_role;
grant select, insert, update on public.hm_payment_attempts to service_role;
grant select on public.hm_payment_attempts to authenticated;
create policy payment_attempts_participant on public.hm_payment_attempts for select to authenticated
  using (order_id in (select id from public.hm_payment_orders where student_id = auth.uid()
    or mentor_id in (select id from public.hm_mentors where user_id = auth.uid())));

-- ─── 6. hm_payment_events (webhook dedup) ───────────────────────────────────
create table if not exists public.hm_payment_events (
  id uuid primary key default gen_random_uuid(),
  provider_event_id text not null unique check (char_length(trim(provider_event_id)) between 1 and 200),
  provider_payment_id text,
  event_type text not null check (length(trim(event_type)) between 1 and 100),
  signature_verified boolean not null default false,
  processing_status text not null default 'queued' check (processing_status in ('queued','processing','completed','failed','dead')),
  processing_attempts integer not null default 0 check (processing_attempts between 0 and 10),
  diagnostic_metadata jsonb not null default '{}' check (jsonb_typeof(diagnostic_metadata)='object'),
  received_at timestamptz not null default timezone('utc', now()),
  processed_at timestamptz
);

create index hm_payment_events_provider on public.hm_payment_events(provider_event_id);
create index hm_payment_events_processing on public.hm_payment_events(processing_status) where processing_status in ('queued','processing');

alter table public.hm_payment_events enable row level security;
revoke all on public.hm_payment_events from public, anon, authenticated, service_role;
grant select, insert, update on public.hm_payment_events to service_role;

-- ─── 7. hm_refunds ──────────────────────────────────────────────────────────
create table if not exists public.hm_refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.hm_payment_orders(id) on delete restrict,
  booking_id uuid not null references public.hm_bookings(id) on delete restrict,
  provider_refund_id text unique,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'INR',
  refund_status text not null default 'pending' check (refund_status in ('pending','success','failed','reversed')),
  reason text,
  idempotency_key text not null unique check (char_length(trim(idempotency_key)) between 8 and 100),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index hm_refunds_order on public.hm_refunds(order_id);
create index hm_refunds_provider on public.hm_refunds(provider_refund_id) where provider_refund_id is not null;

alter table public.hm_refunds enable row level security;
revoke all on public.hm_refunds from public, anon, authenticated, service_role;
grant select, insert, update on public.hm_refunds to service_role;
grant select on public.hm_refunds to authenticated;
create policy refunds_participant on public.hm_refunds for select to authenticated
  using (order_id in (select id from public.hm_payment_orders where student_id = auth.uid()
    or mentor_id in (select id from public.hm_mentors where user_id = auth.uid())));

-- ─── 8. hm_financial_ledger (append-only, balanced) ─────────────────────────
create table if not exists public.hm_financial_ledger (
  id uuid primary key default gen_random_uuid(),
  entry_type text not null check (entry_type in ('payment','commission','gateway_fee','tax','refund','reversal','chargeback','settlement','adjustment')),
  reference_id uuid not null,
  reference_type text not null check (reference_type in ('booking','payment_order','refund','payout','adjustment')),
  debit_account text not null,
  credit_account text not null,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'INR',
  description text not null,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid references public.hm_profiles(id) on delete set null,
  idempotency_key text unique check (char_length(trim(idempotency_key)) between 8 and 100)
);

create index hm_financial_ledger_reference on public.hm_financial_ledger(reference_type, reference_id, created_at desc);
create index hm_financial_ledger_entry on public.hm_financial_ledger(entry_type, created_at desc);

alter table public.hm_financial_ledger enable row level security;
revoke all on public.hm_financial_ledger from public, anon, authenticated, service_role;
grant select, insert on public.hm_financial_ledger to service_role;
-- Ledger restricted to service_role only. No authenticated SELECT grant, no ledger_read policy.
-- Ordinary students, mentors, and anonymous users cannot read internal financial records.

-- ─── 9. hm_mentor_earnings ──────────────────────────────────────────────────
create table if not exists public.hm_mentor_earnings (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.hm_mentors(id) on delete restrict,
  booking_id uuid references public.hm_bookings(id) on delete set null,
  payment_order_id uuid references public.hm_payment_orders(id) on delete set null,
  gross_cents integer not null check (gross_cents > 0),
  commission_cents integer not null default 0 check (commission_cents >= 0),
  gateway_fee_cents integer not null default 0 check (gateway_fee_cents >= 0),
  tax_cents integer not null default 0 check (tax_cents >= 0),
  payable_cents integer not null check (payable_cents >= 0),
  currency text not null default 'INR',
  status text not null default 'accrued' check (status in ('accrued','payable','paid','withheld')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index hm_mentor_earnings_mentor on public.hm_mentor_earnings(mentor_id, status, created_at desc);

alter table public.hm_mentor_earnings enable row level security;
revoke all on public.hm_mentor_earnings from public, anon, authenticated, service_role;
grant select, insert, update on public.hm_mentor_earnings to service_role;
grant select on public.hm_mentor_earnings to authenticated;
create policy mentor_earnings_owner on public.hm_mentor_earnings for select to authenticated
  using (mentor_id in (select id from public.hm_mentors where user_id = auth.uid()));

-- ─── 10. hm_payouts / hm_payout_items ───────────────────────────────────────
create table if not exists public.hm_payouts (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.hm_mentors(id) on delete restrict,
  total_cents integer not null check (total_cents > 0),
  currency text not null default 'INR',
  status text not null default 'pending' check (status in ('pending','processing','paid','failed')),
  scheduled_at timestamptz,
  paid_at timestamptz,
  reference text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.hm_payout_items (
  id uuid primary key default gen_random_uuid(),
  payout_id uuid not null references public.hm_payouts(id) on delete cascade,
  earning_id uuid not null references public.hm_mentor_earnings(id) on delete restrict,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'INR',
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.hm_payouts enable row level security;
alter table public.hm_payout_items enable row level security;
revoke all on public.hm_payouts from public, anon, authenticated, service_role;
revoke all on public.hm_payout_items from public, anon, authenticated, service_role;
grant select, insert, update on public.hm_payouts to service_role;
grant select, insert on public.hm_payout_items to service_role;

-- ─── 11. hm_admin_audit_logs ────────────────────────────────────────────────
create table if not exists public.hm_admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.hm_profiles(id) on delete restrict,
  action text not null check (length(trim(action)) between 1 and 100),
  subject_type text not null check (length(trim(subject_type)) between 1 and 80),
  subject_id uuid,
  before_state jsonb,
  after_state jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz not null default timezone('utc', now())
);

create index hm_admin_audit_actor on public.hm_admin_audit_logs(actor_id, created_at desc);
create index hm_admin_audit_action on public.hm_admin_audit_logs(action, created_at desc);

alter table public.hm_admin_audit_logs enable row level security;
revoke all on public.hm_admin_audit_logs from public, anon, authenticated, service_role;
grant select, insert on public.hm_admin_audit_logs to service_role;

-- ─── 12. Indexes for booking concurrency ────────────────────────────────────
create index if not exists hm_bookings_mentor_active on public.hm_bookings(mentor_id, status, start_at) where status in ('reserved','pending','payment_pending','paid_pending_meeting','confirmed');
create index if not exists hm_bookings_idempotency_active on public.hm_bookings(idempotency_key) where status <> 'cancelled';

-- ─── 13. Release gate function update ───────────────────────────────────────
create or replace function public.helpamart_release_ready()
returns boolean language sql stable set search_path = '' as $$
  select to_regprocedure('public.reserve_helpamart_session(jsonb,timestamp with time zone)') is not null
    and to_regprocedure('public.my_helpamart_profile()') is not null
    and not has_function_privilege('authenticated','public.reserve_helpamart_session(jsonb,timestamptz)','execute')
    and not has_column_privilege('authenticated','public.hm_bookings','payment_status','update')
    and not has_column_privilege('authenticated','public.hm_google_service_connections','refresh_token','select')
    and not has_column_privilege('anon','public.hm_profiles','email','select')
    and not has_column_privilege('authenticated','public.hm_profiles','email','update')
    and (select count(*) = 2 from pg_trigger where tgenabled in ('O','A') and
      ((tgrelid='public.hm_bookings'::regclass and tgname='guard_mentor_reservation')
        or (tgrelid='public.hm_mentors'::regclass and tgname='enforce_mentor_review')))
    and (select count(*) = 14 from pg_class where relnamespace='public'::regnamespace
      and relrowsecurity and relname in (
        'hm_mentors','hm_profiles','hm_bookings','hm_notifications','hm_mentor_services',
        'hm_payment_orders','hm_payment_attempts','hm_payment_events','hm_refunds',
        'hm_financial_ledger','hm_mentor_earnings','hm_payouts','hm_payout_items','hm_admin_audit_logs'))
    and (select count(*) = 19 from information_schema.columns c join (values
      ('hm_mentors','language_details','jsonb'), ('hm_mentors','review_requested_at','timestamptz'),
      ('hm_mentors','archived_at','timestamptz'), ('hm_mentors','price_min_cents','integer'),
      ('hm_mentors','price_max_cents','integer'), ('hm_profiles','ui_language','text'),
      ('hm_profiles','student_lang_primary','text'), ('hm_profiles','student_lang_additional','_text'),
      ('hm_bookings','session_language','text'), ('hm_bookings','meet_space_name','text'),
      ('hm_bookings','meet_claim','uuid'), ('hm_bookings','meet_claimed_at','timestamptz'),
      ('hm_bookings','service_price_cents','integer'), ('hm_bookings','is_historical_complimentary','boolean'),
      ('hm_mentor_services','id','uuid'), ('hm_mentor_services','price_cents','integer'),
      ('hm_payment_orders','id','uuid'), ('hm_payment_orders','amount_cents','integer'),
      ('hm_financial_ledger','id','uuid')
    ) as expected(t,n,kind) on c.table_name=t and c.column_name=n and c.udt_name=kind where c.table_schema='public')
$$;
revoke all on function public.helpamart_release_ready() from public, anon, authenticated;
grant execute on function public.helpamart_release_ready() to service_role;

-- ─── 14. Update reserve_helpamart_session for paid-only model ──────────────
-- Every session must be paid: price is retrieved from the authoritative hm_mentor_services table.
-- Client-submitted amounts are never trusted. The function verifies service ownership,
-- mentor status, verification, archival, active service, language, price, currency,
-- duration, availability, and self-booking restrictions.
create or replace function public.reserve_helpamart_session(payload jsonb, mentor_revision timestamptz)
RETURNS uuid LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  b public.hm_bookings%ROWTYPE;
  svc public.hm_mentor_services%ROWTYPE;
  mentor_row public.hm_mentors%ROWTYPE;
BEGIN
  b := jsonb_populate_record(null::public.hm_bookings, payload);

  -- Lock the mentor row to check revision and status
  SELECT * INTO mentor_row FROM public.hm_mentors
    WHERE id = b.mentor_id AND updated_at = mentor_revision
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Availability changed' USING ERRCODE='23P01';
  END IF;

  -- Mentor must be published, verified (approved), and not archived
  IF mentor_row.status <> 'published' THEN
    RAISE EXCEPTION 'Mentor not published' USING ERRCODE='23514';
  END IF;
  IF mentor_row.verification_state <> 'approved' THEN
    RAISE EXCEPTION 'Mentor not verified' USING ERRCODE='23514';
  END IF;
  IF mentor_row.archived_at IS NOT NULL THEN
    RAISE EXCEPTION 'Mentor archived' USING ERRCODE='23514';
  END IF;

  -- Self-booking restriction
  IF mentor_row.user_id = b.mentee_id THEN
    RAISE EXCEPTION 'Self-booking not allowed' USING ERRCODE='23514';
  END IF;

  -- Retrieve the authoritative active service from hm_mentor_services.
  -- service_id in hm_bookings is text; cast to UUID for lookup.
  BEGIN
    SELECT * INTO svc FROM public.hm_mentor_services
      WHERE id = (b.service_id)::uuid
        AND mentor_id = b.mentor_id
        AND active = true
      FOR UPDATE;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'Service not found or inactive' USING ERRCODE='23514';
  END;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Service not found or inactive' USING ERRCODE='23514';
  END IF;

  -- Verify language support
  IF NOT (b.session_language = ANY(svc.languages)) THEN
    RAISE EXCEPTION 'Language not supported' USING ERRCODE='23514';
  END IF;

  -- Verify duration matches service
  IF b.end_at - b.start_at <> make_interval(mins => svc.duration_minutes) THEN
    RAISE EXCEPTION 'Duration mismatch' USING ERRCODE='23514';
  END IF;

  -- Use authoritative price from the service, not client-submitted amount.
  -- service_id stored as text for backward compatibility with existing text values.
  -- Initial status is 'reserved' (slot held, 20-minute window before checkout).
  INSERT INTO public.hm_bookings (
    id, mentor_id, mentee_id, mentor_email, student_email, service_title, service_id,
    start_at, end_at, timezone, status, currency, price_cents, session_language,
    idempotency_key, cashfree_order_id, payment_provider, payment_status,
    service_price_cents, is_historical_complimentary
  )
  VALUES (
    b.id, b.mentor_id, b.mentee_id, b.mentor_email, b.student_email, svc.title, svc.id::text,
    b.start_at, b.end_at, b.timezone, 'reserved', svc.currency, svc.price_cents,
    b.session_language, b.idempotency_key, b.cashfree_order_id, 'cashfree', 'pending',
    svc.price_cents, false
  );
  RETURN b.id;
END $$;
REVOKE ALL ON FUNCTION public.reserve_helpamart_session(jsonb,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_helpamart_session(jsonb,timestamptz) TO service_role;

-- ─── 15. Soft-archive Aditya Vawhal mentor (zero public mentors) ────────────
-- Preserves all booking/payment history; excludes from public discovery only.
-- Must clear is_verified because of CHECK (NOT is_verified OR status = 'published').
-- Verify exact UUID and slug before execution.
update public.hm_mentors
  set archived_at = timezone('utc', now()),
      status = 'paused',
      verification_state = 'suspended',
      is_verified = false
  where id = '903636c9-864a-46fc-af71-63c82a631248'::uuid
    and archived_at is null;

notify pgrst, 'reload schema';
