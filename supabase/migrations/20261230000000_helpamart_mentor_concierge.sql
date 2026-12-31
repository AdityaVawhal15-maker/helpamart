-- Helpamart Mentor Concierge Migration
-- Additive, isolated, backward-compatible extension for admin-managed executive mentors,
-- weekly date-confirmed availability, complimentary (₹0) 1:1 sessions, private admin metadata,
-- circular portrait framing state, review preview tokens, and secure mentor account claiming.
-- Apply ONLY to authorized Supabase project evprwbxuwrmevnutrfpj after verified backup & approval.

set local lock_timeout = '3s';
set local statement_timeout = '30s';

-- 1. Support unclaimed admin-managed mentors & non-PII Concierge modes on hm_mentors
do $$
declare
  c_row record;
begin
  -- Replace strict bidirectional publish=approved check and is_verified=published check so approved
  -- Concierge mentors may be temporarily paused or archived without losing verification history,
  -- while still forbidding status='published' or is_verified=true unless verification_state='approved'.
  for c_row in
    select conname
    from pg_constraint
    where conrelid = 'public.hm_mentors'::regclass
      and contype = 'c'
      and (
        pg_get_constraintdef(oid) ilike '%status%published%verification_state%approved%'
        or pg_get_constraintdef(oid) ilike '%is_verified%status%published%'
      )
  loop
    execute format('alter table public.hm_mentors drop constraint %I', c_row.conname);
  end loop;
end $$;

alter table public.hm_mentors
  alter column user_id drop not null,
  add column if not exists management_mode text not null default 'self_service'
    check (management_mode in ('self_service', 'admin_managed')),
  add column if not exists availability_confirmation_mode text not null default 'recurring'
    check (availability_confirmation_mode in ('recurring', 'weekly_confirmed')),
  add column if not exists complimentary_enabled boolean not null default false;

alter table public.hm_mentors
  drop constraint if exists hm_mentors_publish_verification_check,
  add constraint hm_mentors_publish_verification_check
    check (status <> 'published' or verification_state = 'approved');

alter table public.hm_mentors
  drop constraint if exists hm_mentors_verified_publish_check,
  add constraint hm_mentors_verified_publish_check
    check (not is_verified or verification_state = 'approved');

create index if not exists hm_mentors_management_mode_idx
  on public.hm_mentors (management_mode, archived_at, updated_at desc);

-- 2. Extend storage avatars bucket to support transparent circular portrait cutouts (PNG/WebP)
update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'],
    file_size_limit = 5242880
where id = 'avatars';

-- 3. Extend hm_mentor_services to support explicit admin-authorized complimentary offerings & topic pills
do $$
declare
  c_row record;
begin
  for c_row in
    select conname
    from pg_constraint
    where conrelid = 'public.hm_mentor_services'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%price_cents > 0%'
  loop
    execute format('alter table public.hm_mentor_services drop constraint %I', c_row.conname);
  end loop;
end $$;

alter table public.hm_mentor_services
  add column if not exists is_complimentary boolean not null default false,
  add column if not exists discussion_topics text[] not null default '{}';

alter table public.hm_mentor_services
  drop constraint if exists hm_mentor_services_price_mode_check,
  add constraint hm_mentor_services_price_mode_check
    check ((is_complimentary = false and price_cents > 0) or (is_complimentary = true and price_cents = 0));

-- 4. Extend hm_bookings cleanly for legitimate Concierge complimentary sessions (distinct from forged/historical)
alter table public.hm_bookings
  add column if not exists is_complimentary boolean not null default false,
  add column if not exists discussion_topic text;

drop index if exists public.hm_free;

alter table public.hm_bookings
  drop constraint if exists hm_bookings_positive_price_check,
  add constraint hm_bookings_positive_price_check
    check (price_cents > 0 or is_historical_complimentary or is_complimentary);

alter table public.hm_bookings
  drop constraint if exists hm_bookings_confirm_payment_check,
  add constraint hm_bookings_confirm_payment_check
    check (
      status <> 'confirmed'
      or is_historical_complimentary
      or (is_complimentary and meet_link is not null and price_cents = 0 and payment_status = 'not_required')
      or (meet_link is not null and price_cents > 0 and payment_status = 'completed')
    );

-- Allow learner/concierge APIs to save optional topic tags cleanly when permitted
grant select(discussion_topic, is_complimentary) on public.hm_bookings to authenticated;

-- 5. Private admin-only Concierge metadata table (strictly locked to service_role; zero anon/auth access)
create table if not exists public.hm_mentor_concierge_meta (
  mentor_id uuid primary key references public.hm_mentors(id) on delete cascade,
  notification_email text check (notification_email is null or position('@' in notification_email) > 1),
  claim_status text not null default 'unclaimed' check (claim_status in ('unclaimed', 'invited', 'claimed')),
  claim_invited_at timestamptz,
  claim_invited_by uuid references auth.users(id) on delete set null,
  claimed_at timestamptz,
  claimed_user_id uuid references auth.users(id) on delete set null,
  profile_approval_state text not null default 'pending_approval'
    check (profile_approval_state in ('pending_approval', 'approved', 'revision_requested')),
  profile_approved_at timestamptz,
  profile_approved_by uuid references auth.users(id) on delete set null,
  profile_approval_channel text check (profile_approval_channel is null or length(profile_approval_channel) <= 40),
  profile_approval_note text check (profile_approval_note is null or length(profile_approval_note) <= 2000),
  original_photo_path text,
  portrait_crop jsonb not null default '{"zoom":1,"offsetX":0,"offsetY":0,"backdrop":"#F1D1BB","shape":"circle"}'::jsonb
    check (jsonb_typeof(portrait_crop) = 'object'),
  preview_token_hash text,
  preview_token_expires_at timestamptz,
  preview_token_revoked_at timestamptz,
  preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(preferences) = 'object'),
  internal_notes text check (internal_notes is null or length(internal_notes) <= 5000),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists hm_concierge_meta_claim_idx
  on public.hm_mentor_concierge_meta (claim_status, profile_approval_state);

alter table public.hm_mentor_concierge_meta enable row level security;
revoke all on public.hm_mentor_concierge_meta from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.hm_mentor_concierge_meta to service_role;

-- 6. Weekly confirmed availability slots for weekly_confirmed mentors
create table if not exists public.hm_concierge_slots (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.hm_mentors(id) on delete cascade,
  service_id uuid references public.hm_mentor_services(id) on delete set null,
  slot_date date not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  timezone text not null default 'Asia/Kolkata',
  status text not null default 'unconfirmed'
    check (status in ('unconfirmed', 'available', 'reserved', 'booked', 'blocked', 'completed', 'cancelled')),
  booking_id uuid references public.hm_bookings(id) on delete set null,
  confirmed_at timestamptz,
  confirmed_by uuid references auth.users(id) on delete set null,
  confirmation_channel text,
  note text check (note is null or length(note) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (end_at > start_at)
);

create unique index if not exists hm_concierge_slots_unique_start
  on public.hm_concierge_slots (mentor_id, start_at);

create index if not exists hm_concierge_slots_open_idx
  on public.hm_concierge_slots (mentor_id, start_at)
  where status = 'available';

create index if not exists hm_concierge_slots_booking_idx
  on public.hm_concierge_slots (booking_id)
  where booking_id is not null;

alter table public.hm_concierge_slots enable row level security;
revoke all on public.hm_concierge_slots from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.hm_concierge_slots to service_role;
grant select (id, mentor_id, service_id, slot_date, start_at, end_at, timezone, status)
  on public.hm_concierge_slots to anon, authenticated;

create policy hm_concierge_slots_public_read
  on public.hm_concierge_slots
  for select
  to anon, authenticated
  using (
    (
      status = 'available'
      and start_at > now()
      and exists (
        select 1 from public.hm_mentors m
        where m.id = hm_concierge_slots.mentor_id
          and m.status = 'published'
          and m.verification_state = 'approved'
          and m.archived_at is null
      )
    )
    or exists (
      select 1 from public.hm_mentors m
      where m.id = hm_concierge_slots.mentor_id
        and m.user_id = (select auth.uid())
    )
  );

-- 7. Safely handle nullable hm_mentors.user_id in notification, review, & archive functions
create or replace function hm_private.enqueue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  e uuid;
  k text;
  owner_id uuid;
  mentor_user uuid;
  details jsonb := '{}';
  send_admin boolean := false;
begin
  if tg_table_name = 'hm_mentors' then
    if new.verification_state = 'draft' or (tg_op = 'UPDATE' and new.verification_state = old.verification_state) then
      return null;
    end if;
    owner_id := new.user_id;
    k := 'mentor.' || new.verification_state;
    send_admin := new.verification_state = 'submitted';
    if send_admin and owner_id is not null then
      insert into public.hm_notifications(user_id, title, message, link)
      values (owner_id, 'Application received', 'Your application is awaiting review.', '/mentor-dashboard');
    end if;
  elsif tg_table_name = 'hm_bookings' then
    owner_id := new.mentee_id;
    select user_id into mentor_user from public.hm_mentors where id = new.mentor_id;
    k := case
      when tg_op = 'INSERT' then 'booking.reserved'
      when old.payment_status <> new.payment_status and new.payment_status in ('completed', 'refunded') then 'payment.' || new.payment_status
      when old.status <> new.status then 'booking.' || new.status
      when old.start_at <> new.start_at then 'booking.rescheduled'
      when old.meet_claim is distinct from new.meet_claim then
        case when new.meet_claim is null then 'meet.released' else 'meet.claimed' end
    end;
    if k is null then return null; end if;
    details := jsonb_build_object(
      'start', new.start_at,
      'end', new.end_at,
      'status', new.status,
      'payment', new.payment_status,
      'minor', new.price_cents,
      'previous_start', case when tg_op = 'UPDATE' then old.start_at end,
      'meeting', new.meet_link is not null
    );
    if k = 'booking.confirmed' then
      insert into public.hm_notifications(user_id, title, message, link)
      select x.uid, 'Session confirmed', 'Your Google Meet link is ready.', new.meet_link
      from unnest(array[owner_id, mentor_user]) as x(uid)
      where x.uid is not null;
    elsif k like 'payment.%' then
      insert into public.hm_notifications(user_id, title, message, link)
      values (owner_id, 'Payment update', replace(k, '.', ' '), '/dashboard/bookings');
      mentor_user := null;
    end if;
  else
    if new.status is not distinct from old.status or new.status <> 'disconnected' then return null; end if;
    k := 'meet.disconnected';
    send_admin := true;
  end if;

  insert into public.hm_events(subject_id, actor_id, kind, details)
  values (
    case when tg_table_name = 'hm_google_service_connections' then '00000000-0000-0000-0000-000000000000'::uuid else (to_jsonb(new)->>'id')::uuid end,
    auth.uid(),
    k,
    details
  )
  returning id into e;

  if k in ('booking.reserved', 'meet.claimed', 'meet.released') then return null; end if;

  if send_admin then
    insert into public.hm_deliveries(event_id, audience) values (e, 'admin');
    insert into public.hm_notifications(user_id, title, message, link)
    select p.id, 'Action required',
      case when k = 'meet.disconnected' then 'Reconnect Google Meet.' else 'A mentor application is ready for review.' end,
      case when k = 'meet.disconnected' then '/admin/meet' else '/admin' end
    from public.hm_profiles p
    join auth.users u on u.id = p.id
    where u.raw_app_meta_data->>'role' in ('admin', 'super_admin') and hm_private.staff(u.id);
  end if;

  insert into public.hm_deliveries(event_id, audience, recipient)
  select distinct e, 'account', id
  from unnest(array[owner_id, mentor_user]) as x(id)
  where id is not null;

  return null;
end $$;

create or replace function hm_private.change_notice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare msg text;
begin
  if old.status = new.status and old.start_at = new.start_at then return null; end if;
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    msg := 'Session cancelled';
  elsif new.start_at <> old.start_at then
    msg := 'Session moved to ' || to_char(new.start_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC';
  else
    return null;
  end if;
  if exists (
    select 1 from public.hm_notifications
    where user_id = new.mentee_id and title = 'Booking update' and message = msg
      and created_at > now() - interval '2 minutes'
  ) then
    return null;
  end if;
  insert into public.hm_notifications(user_id, title, message, link)
  select user_id, 'Booking update', msg, '/mentor-dashboard/bookings'
  from public.hm_mentors
  where id = new.mentor_id and user_id is not null
  union all
  select new.mentee_id, 'Booking update', msg, '/dashboard/bookings';
  return null;
end $$;

create or replace function public.hm_archive_mentor(
  p_mentor_id uuid,
  p_actor uuid,
  p_reason text default null
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.hm_mentors;
begin
  select * into m from public.hm_mentors where id = p_mentor_id and archived_at is null for update;
  if not found then return false; end if;

  update public.hm_mentors
  set archived_at = timezone('utc', now()),
      status = 'paused',
      is_verified = false,
      updated_at = clock_timestamp()
  where id = p_mentor_id;

  insert into public.hm_review_history (mentor_id, actor_id, action, previous_state, next_state, note)
  values (p_mentor_id, p_actor, 'archive', m.verification_state, m.verification_state, left(coalesce(p_reason, 'Archived by administrator'), 3000));

  insert into public.hm_admin_audit_logs (actor_id, action, subject_type, subject_id, before_state, after_state)
  values (
    p_actor,
    'mentor.archived',
    'mentor',
    p_mentor_id,
    jsonb_build_object('verification_state', m.verification_state, 'status', m.status, 'archived_at', m.archived_at),
    jsonb_build_object('verification_state', m.verification_state, 'status', 'paused', 'reason', left(coalesce(p_reason, ''), 500))
  );

  if m.user_id is not null then
    insert into public.hm_notifications (user_id, title, message, link)
    values (m.user_id, 'Mentor profile archived', 'Your mentor profile has been archived and removed from public discovery.', '/mentor-dashboard');
  end if;

  return true;
end $$;

-- 8. Update review_guard() and sync_services() for weekly_confirmed & complimentary offerings
create or replace function hm_private.review_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  has_valid_schedule boolean;
begin
  if tg_op = 'UPDATE' and new.profile_view_count <> old.profile_view_count then
    return new;
  end if;

  if current_user = 'authenticated' then
    if new.management_mode <> 'self_service' or new.complimentary_enabled <> false
       or new.availability_confirmation_mode <> 'recurring' then
      raise exception 'Concierge mode restricted' using errcode = '42501';
    end if;
    if new.verification_state not in ('draft', 'changes_requested', 'approved') then
      raise exception 'Application locked' using errcode = '42501';
    end if;
    if new.review_requested_at is not null and (tg_op = 'INSERT' or new.review_requested_at is distinct from old.review_requested_at) then
      if new.verification_state = 'approved' then
        raise exception 'Already approved' using errcode = '42501';
      end if;
      new.review_requested_at := clock_timestamp();
      new.verification_state := 'submitted';
    end if;
  end if;

  if not exists (select from pg_catalog.pg_timezone_names where name = new.timezone)
    or cardinality(new.languages) <> jsonb_array_length(new.language_details)
    or cardinality(new.languages) <> (
      select count(distinct l.code)
      from jsonb_array_elements(new.language_details) with ordinality a(v, n)
      join public.hm_languages l on l.code = v->>'code' and l.english = new.languages[n]
      where v->>'proficiency' in ('native', 'professional', 'conversational', 'basic')
        and v->>'mode' in ('spoken', 'written', 'both')
    )
  then
    raise exception 'Invalid timezone or language details' using errcode = '23514';
  end if;

  has_valid_schedule := (
    new.availability_confirmation_mode = 'weekly_confirmed'
    or exists (
      select from jsonb_array_elements(new.availability) v
      where v->>'enabled' = 'true'
        and (v->>'weekday')::integer between 0 and 6
        and (v->>'startTime')::time < (v->>'endTime')::time
    )
  );

  if new.verification_state in ('submitted', 'under_review', 'approved') and (
    trim(new.name) = '' or trim(new.role) = '' or trim(new.intro) = '' or cardinality(new.languages) = 0
    or not exists (
      select from jsonb_array_elements(new.services) v
      where length(trim(v->>'title')) > 0
        and (v->>'durationMinutes')::integer between 15 and 180
        and coalesce(v->>'active', 'true') = 'true'
    )
    or not has_valid_schedule
  ) then
    raise exception 'Incomplete application' using errcode = '23514';
  end if;

  if new.verification_state = 'approved' and (tg_op = 'INSERT' or old.verification_state <> 'approved') then
    if not exists (
      select 1 from public.hm_mentor_services s
      where s.mentor_id = new.id
        and s.active = true
        and (
          s.price_cents > 0
          or (new.complimentary_enabled = true and s.is_complimentary = true and s.price_cents = 0)
        )
    ) then
      raise exception 'At least one active eligible service required for publication' using errcode = '23514';
    end if;
  end if;

  if new.management_mode = 'admin_managed' and new.status = 'published' then
    if coalesce(trim(new.about), '') = ''
       or not exists (
         select 1 from public.hm_mentor_concierge_meta cm
         where cm.mentor_id = new.id and cm.profile_approval_state = 'approved'
       )
    then
      raise exception 'Concierge profile approval required before publishing' using errcode = '23514';
    end if;
  end if;

  new.updated_at := clock_timestamp();
  return new;
end $$;

create or replace function hm_private.sync_services()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  elem jsonb;
  idx integer := 0;
  kept_ids uuid[] := '{}';
  incoming_ids uuid[];
  existing_id uuid;
  parsed_price integer;
  parsed_complimentary boolean;
  parsed_topics text[];
  lang_codes text[];
begin
  if tg_op = 'UPDATE' and (new.services, new.language_details, new.complimentary_enabled)
     is not distinct from (old.services, old.language_details, old.complimentary_enabled)
  then
    return new;
  end if;

  lang_codes := array(select lang->>'code' from jsonb_array_elements(new.language_details) lang);
  if coalesce(cardinality(lang_codes), 0) = 0 then
    lang_codes := array['en'];
  end if;

  incoming_ids := array(
    select (elem_id)::uuid
    from jsonb_array_elements(new.services) as s(v),
         lateral (select v->>'id' as elem_id) x
    where elem_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  );

  -- Release stale active rows and shift kept sort_order indices before rewriting 1..N
  update public.hm_mentor_services
  set active = false, updated_at = now()
  where mentor_id = new.id
    and active = true
    and not (id = any(coalesce(incoming_ids, '{}'::uuid[])));

  update public.hm_mentor_services
  set sort_order = -10000 - sort_order
  where mentor_id = new.id
    and active = true;

  for elem in select value from jsonb_array_elements(new.services)
  loop
    idx := idx + 1;
    if coalesce(elem->>'active', 'true') <> 'true' then continue; end if;
    if coalesce(elem->>'currency', 'INR') <> 'INR' then continue; end if;
    if nullif(trim(elem->>'title'), '') is null then continue; end if;
    if coalesce(nullif(elem->>'durationMinutes', ''), '0')::int not between 15 and 180 then continue; end if;

    parsed_price := coalesce(nullif(elem->>'priceCents', ''), '-1')::int;
    parsed_complimentary := new.complimentary_enabled = true
      and coalesce((elem->>'isComplimentary')::boolean, false) = true
      and parsed_price = 0;

    if not parsed_complimentary and parsed_price <= 0 then
      continue;
    end if;

    parsed_topics := case
      when jsonb_typeof(elem->'discussionTopics') = 'array' then
        array(select trim(x) from jsonb_array_elements_text(elem->'discussionTopics') as x where length(trim(x)) > 0)
      else '{}'::text[]
    end;

    existing_id := null;
    if elem->>'id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select id into existing_id from public.hm_mentor_services
      where id = (elem->>'id')::uuid and mentor_id = new.id;
    end if;

    if existing_id is not null then
      update public.hm_mentor_services
      set title = elem->>'title',
          description = coalesce(elem->>'description', ''),
          duration_minutes = (elem->>'durationMinutes')::int,
          price_cents = parsed_price,
          is_complimentary = parsed_complimentary,
          languages = lang_codes,
          discussion_topics = parsed_topics,
          preparation_instructions = nullif(trim(elem->>'preparationInstructions'), ''),
          sort_order = idx,
          format = coalesce(elem->>'format', 'online'),
          active = true,
          updated_at = now()
      where id = existing_id;
      kept_ids := array_append(kept_ids, existing_id);
    else
      insert into public.hm_mentor_services (
        mentor_id, title, description, duration_minutes, price_cents,
        is_complimentary, languages, discussion_topics, preparation_instructions,
        sort_order, format, active
      )
      values (
        new.id, elem->>'title', coalesce(elem->>'description', ''),
        (elem->>'durationMinutes')::int, parsed_price,
        parsed_complimentary, lang_codes, parsed_topics,
        nullif(trim(elem->>'preparationInstructions'), ''),
        idx, coalesce(elem->>'format', 'online'), true
      )
      returning id into existing_id;
      kept_ids := array_append(kept_ids, existing_id);
    end if;
  end loop;

  update public.hm_mentor_services
  set active = false, updated_at = now()
  where mentor_id = new.id
    and active = true
    and not (id = any(kept_ids));

  return new;
end $$;

drop trigger if exists sync_services on public.hm_mentors;
create trigger sync_services after insert or update of services, language_details, complimentary_enabled
on public.hm_mentors for each row execute function hm_private.sync_services();

-- 9. Update booking triggers so complimentary Concierge bookings are protected while paid invariants remain strict
create or replace function hm_private.price_snapshot()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.is_complimentary then
      if new.is_historical_complimentary
         or new.price_cents <> 0
         or new.service_price_cents <> 0
         or new.status <> 'reserved'
         or new.cashfree_order_id is not null
         or new.cashfree_payment_id is not null
         or new.payment_provider is distinct from 'complimentary'
         or new.payment_status <> 'not_required'
         or new.currency <> 'INR'
      then
        raise exception 'Invalid complimentary reservation' using errcode = '23514';
      end if;
      if not exists (
        select 1
        from public.hm_mentor_services s
        join public.hm_mentors m on m.id = s.mentor_id
        where s.mentor_id = new.mentor_id
          and s.id::text = new.service_id
          and s.active = true
          and s.is_complimentary = true
          and s.price_cents = 0
          and m.complimentary_enabled = true
          and s.currency = new.currency
          and new.end_at - new.start_at = make_interval(mins => s.duration_minutes)
      ) then
        raise exception 'Invalid complimentary service snapshot' using errcode = '23514';
      end if;
    else
      if new.price_cents <= 0
         or new.is_historical_complimentary
         or new.status <> 'reserved'
         or new.cashfree_order_id is null
         or new.payment_provider is distinct from 'cashfree'
         or new.payment_status <> 'pending'
         or new.currency <> 'INR'
         or new.cashfree_payment_id is not null
      then
        raise exception 'Invalid reservation' using errcode = '23514';
      end if;
      if not exists (
        select 1 from public.hm_mentor_services s
        where s.mentor_id = new.mentor_id
          and s.id::text = new.service_id
          and s.active = true
          and s.is_complimentary = false
          and new.end_at - new.start_at = make_interval(mins => s.duration_minutes)
          and s.price_cents = new.price_cents
          and s.price_cents = new.service_price_cents
          and s.currency = new.currency
      ) then
        raise exception 'Invalid service snapshot' using errcode = '23514';
      end if;
    end if;
  else
    if (
      new.price_cents, new.service_price_cents, new.currency,
      new.is_historical_complimentary, new.is_complimentary,
      new.service_id, new.mentor_id, new.mentee_id,
      new.cashfree_order_id, new.payment_provider
    ) is distinct from (
      old.price_cents, old.service_price_cents, old.currency,
      old.is_historical_complimentary, old.is_complimentary,
      old.service_id, old.mentor_id, old.mentee_id,
      old.cashfree_order_id, old.payment_provider
    ) then
      raise exception 'Invalid payment transition' using errcode = '23514';
    end if;

    if old.is_complimentary then
      if new.payment_status <> 'not_required'
         or new.cashfree_payment_id is not null
         or new.status not in ('reserved', 'paid_pending_meeting', 'confirmed', 'completed', 'cancelled', 'expired')
      then
        raise exception 'Invalid complimentary transition' using errcode = '23514';
      end if;
    else
      if (old.cashfree_payment_id is not null and new.cashfree_payment_id is distinct from old.cashfree_payment_id)
         or (old.payment_status = 'completed' and new.payment_status not in ('completed', 'refunded'))
         or (old.payment_status = 'refunded' and new.payment_status <> 'refunded')
         or (new.status = 'expired' and new.payment_status <> 'failed')
         or (new.status = 'refund_pending' and new.payment_status <> 'completed')
         or (new.payment_status = 'completed' and new.status not in ('confirmed', 'paid_pending_meeting', 'refund_pending', 'completed'))
         or (new.status = 'cancelled' and new.payment_status = 'completed')
         or (new.status = 'paid_pending_meeting' and new.payment_status <> 'completed')
      then
        raise exception 'Invalid payment transition' using errcode = '23514';
      end if;
    end if;
  end if;
  return new;
end $$;

create or replace function hm_private.record_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_key uuid;
  event_key text;
  reversal boolean;
begin
  if new.is_complimentary then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status = 'reserved' then
      insert into public.hm_payment_orders(booking_id, student_id, mentor_id, service_id, merchant_order_id, amount_cents, order_expires_at)
      values (new.id, new.mentee_id, new.mentor_id, new.service_id, new.cashfree_order_id, new.price_cents, new.expires_at);
    end if;
    return new;
  end if;
  if new.status = 'cancelled' and new.payment_status = 'pending' then
    update public.hm_payment_orders set order_status = 'terminated', updated_at = now() where booking_id = new.id;
  end if;
  if new.status = 'payment_pending' and old.status = 'reserved' then
    update public.hm_payment_orders set order_status = 'active', updated_at = now() where booking_id = new.id;
  end if;
  if new.status in ('expired', 'cancelled') and new.payment_status = 'failed' then
    update public.hm_payment_orders set order_status = 'expired', updated_at = now() where booking_id = new.id;
  end if;
  if old.payment_status = new.payment_status or new.payment_status not in ('completed', 'refunded') then
    return new;
  end if;

  reversal := new.payment_status = 'refunded';
  select id into strict order_key
  from public.hm_payment_orders
  where booking_id = new.id
    and merchant_order_id = new.cashfree_order_id
    and amount_cents = new.price_cents
    and currency = new.currency
  for update;

  if nullif(trim(new.cashfree_payment_id), '') is null then
    raise exception 'Missing verified payment';
  end if;
  event_key := new.payment_status || ':' || order_key;

  if reversal then
    if old.payment_status <> 'completed' or new.status not in ('cancelled', 'completed')
       or exists (select from public.hm_mentor_earnings where payment_order_id = order_key and status in ('paid', 'payable'))
    then
      raise exception 'Refund requires reconciliation';
    end if;
    insert into public.hm_refunds(order_id, booking_id, amount_cents, refund_status, idempotency_key)
    values (order_key, new.id, new.price_cents, 'success', event_key);
  else
    if new.status <> 'paid_pending_meeting' or old.status not in ('reserved', 'payment_pending', 'pending') then
      raise exception 'Invalid capture' using errcode = '23514';
    end if;
    insert into public.hm_payment_attempts(order_id, provider_payment_id, amount_cents, payment_status)
    values (order_key, new.cashfree_payment_id, new.price_cents, 'success');
    update public.hm_payment_orders set order_status = 'paid', updated_at = now() where id = order_key;
  end if;

  insert into public.hm_payment_events(provider_event_id, provider_payment_id, event_type, processing_status, processed_at)
  values (event_key, new.cashfree_payment_id, 'provider_verified.' || new.payment_status, 'completed', now());

  insert into public.hm_financial_ledger(entry_type, reference_id, reference_type, debit_account, credit_account, amount_cents, description, idempotency_key)
  values (
    case when reversal then 'refund' else 'payment' end,
    order_key,
    'payment_order',
    case when reversal then 'booking_liability' else 'gateway_clearing' end,
    case when reversal then 'gateway_clearing' else 'booking_liability' end,
    new.price_cents,
    'Provider reconciliation',
    event_key
  );
  return new;
end $$;

create or replace function hm_private.booking_checks()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.expires_at := now() + interval '20 minutes';
    if new.status is null then new.status := 'reserved'; end if;
  end if;
  if tg_op = 'UPDATE' and old.status <> new.status then
    if old.status in ('cancelled', 'completed', 'expired') then
      raise exception 'Terminal booking' using errcode = '23514';
    end if;
    if not (
      (old.status = 'reserved' and new.status in ('payment_pending', 'paid_pending_meeting', 'expired', 'cancelled')) or
      (old.status = 'reserved' and new.status = 'confirmed' and new.is_complimentary and new.payment_status = 'not_required' and new.price_cents = 0) or
      (old.status = 'pending' and new.status in ('payment_pending', 'paid_pending_meeting', 'confirmed', 'cancelled', 'expired')) or
      (old.status = 'payment_pending' and new.status in ('paid_pending_meeting', 'expired', 'cancelled')) or
      (old.status = 'paid_pending_meeting' and new.status in ('confirmed', 'cancelled', 'refund_pending')) or
      (old.status = 'confirmed' and new.status in ('completed', 'cancelled', 'refund_pending')) or
      (old.status = 'refund_pending' and new.status in ('cancelled'))
    ) then
      raise exception 'Invalid booking transition: % -> %', old.status, new.status using errcode = '23514';
    end if;
  end if;
  if new.status = 'confirmed' and not exists (select from public.hm_mentors where id = new.mentor_id and status = 'published') then
    raise exception 'Mentor no longer active' using errcode = '23514';
  end if;
  if new.status in ('reserved', 'pending', 'payment_pending', 'paid_pending_meeting', 'confirmed')
     and exists (
       select from public.hm_exceptions e
       where e.mentor_id = new.mentor_id and e.starts_at < new.end_at and e.ends_at > new.start_at
     )
  then
    raise exception 'Mentor unavailable' using errcode = '23P01';
  end if;
  if new.status not in ('reserved', 'payment_pending') or new.payment_status = 'completed' then
    new.expires_at := null;
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;

-- Sync hm_concierge_slots whenever a booking changes status or start_at (reschedule/cancel/confirm/complete)
create or replace function hm_private.sync_concierge_slot_on_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('cancelled', 'expired') and old.status not in ('cancelled', 'expired') then
    update public.hm_concierge_slots
    set status = case when start_at > now() then 'available' else 'cancelled' end,
        booking_id = null,
        updated_at = clock_timestamp()
    where booking_id = new.id
      and status in ('reserved', 'booked');
    return null;
  end if;

  if new.status = 'confirmed' and old.status <> 'confirmed' then
    update public.hm_concierge_slots
    set status = 'booked',
        updated_at = clock_timestamp()
    where booking_id = new.id
      and status = 'reserved';
  elsif new.status = 'completed' and old.status <> 'completed' then
    update public.hm_concierge_slots
    set status = 'completed',
        updated_at = clock_timestamp()
    where booking_id = new.id;
  end if;

  if new.start_at is distinct from old.start_at and new.status in ('reserved', 'confirmed', 'paid_pending_meeting') then
    update public.hm_concierge_slots
    set status = case when start_at > now() then 'available' else 'cancelled' end,
        booking_id = null,
        updated_at = clock_timestamp()
    where booking_id = new.id
      and start_at <> new.start_at;

    update public.hm_concierge_slots
    set status = case when new.status = 'confirmed' then 'booked' else 'reserved' end,
        booking_id = new.id,
        updated_at = clock_timestamp()
    where mentor_id = new.mentor_id
      and start_at = new.start_at
      and status in ('available', 'reserved');
  end if;

  return null;
end $$;

drop trigger if exists sync_concierge_slot_on_booking on public.hm_bookings;
create trigger sync_concierge_slot_on_booking
after update of status, start_at on public.hm_bookings
for each row execute function hm_private.sync_concierge_slot_on_booking();

-- 10. Atomic Concierge complimentary booking & secure account-claiming RPCs (service_role only)
create or replace function public.reserve_complimentary_session(
  payload jsonb,
  mentor_revision timestamptz,
  p_slot_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.hm_bookings%rowtype;
  svc public.hm_mentor_services%rowtype;
  mentor_row public.hm_mentors%rowtype;
  slot_row public.hm_concierge_slots%rowtype;
begin
  b := jsonb_populate_record(null::public.hm_bookings, payload);

  select * into mentor_row
  from public.hm_mentors
  where id = b.mentor_id and updated_at = mentor_revision
  for update;

  if not found then
    raise exception 'Availability changed' using errcode = '23P01';
  end if;

  if mentor_row.status <> 'published'
     or mentor_row.verification_state <> 'approved'
     or mentor_row.archived_at is not null
     or mentor_row.complimentary_enabled <> true
  then
    raise exception 'Complimentary booking unavailable' using errcode = '23514';
  end if;

  if mentor_row.user_id is not null and mentor_row.user_id = b.mentee_id then
    raise exception 'Self-booking not allowed' using errcode = '23514';
  end if;

  begin
    select * into svc
    from public.hm_mentor_services
    where id = (b.service_id)::uuid
      and mentor_id = b.mentor_id
      and active = true
      and is_complimentary = true
      and price_cents = 0;
  exception when invalid_text_representation then
    raise exception 'Complimentary service not found' using errcode = '23514';
  end;

  if not found then
    raise exception 'Complimentary service not found' using errcode = '23514';
  end if;

  if b.session_language is null or not (b.session_language = any(svc.languages)) then
    raise exception 'Language not supported' using errcode = '23514';
  end if;

  if b.end_at - b.start_at <> make_interval(mins => svc.duration_minutes) then
    raise exception 'Duration mismatch' using errcode = '23514';
  end if;

  if mentor_row.availability_confirmation_mode = 'weekly_confirmed' then
    select * into slot_row
    from public.hm_concierge_slots
    where mentor_id = b.mentor_id
      and start_at = b.start_at
      and end_at = b.end_at
      and (p_slot_id is null or id = p_slot_id)
      and status = 'available'
      and start_at > now()
    for update;

    if not found then
      raise exception 'Slot is not confirmed available' using errcode = '23P01';
    end if;
  end if;

  insert into public.hm_bookings (
    id, mentor_id, mentee_id, mentor_email, student_email,
    service_title, service_id, start_at, end_at, timezone,
    status, currency, price_cents, session_language,
    idempotency_key, cashfree_order_id, payment_provider, payment_status,
    service_price_cents, is_historical_complimentary, is_complimentary,
    discussion_topic, notes
  )
  values (
    b.id, b.mentor_id, b.mentee_id, b.mentor_email, b.student_email,
    svc.title, svc.id::text, b.start_at, b.end_at, b.timezone,
    'reserved', svc.currency, 0, b.session_language,
    b.idempotency_key, null, 'complimentary', 'not_required',
    0, false, true,
    b.discussion_topic, b.notes
  );

  if mentor_row.availability_confirmation_mode = 'weekly_confirmed' then
    update public.hm_concierge_slots
    set status = 'reserved',
        booking_id = b.id,
        updated_at = clock_timestamp()
    where id = slot_row.id;
  end if;

  return b.id;
end $$;

create or replace function public.claim_concierge_mentor(
  p_user_id uuid,
  p_email text
) returns table (claimed boolean, mentor_id uuid, slug text, reason text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  u_email text;
  u_confirmed timestamptz;
  target_mentor public.hm_mentors%rowtype;
  target_meta public.hm_mentor_concierge_meta%rowtype;
begin
  select lower(trim(email)), email_confirmed_at
  into u_email, u_confirmed
  from auth.users
  where id = p_user_id
    and deleted_at is null
    and (banned_until is null or banned_until < now());

  if u_email is null or u_confirmed is null then
    return query select false, null::uuid, null::text, 'unverified_account';
    return;
  end if;

  if lower(trim(coalesce(p_email, ''))) <> u_email then
    return query select false, null::uuid, null::text, 'email_mismatch';
    return;
  end if;

  if exists (select 1 from public.hm_mentors where user_id = p_user_id) then
    select id, hm_mentors.slug into target_mentor.id, target_mentor.slug
    from public.hm_mentors where user_id = p_user_id limit 1;
    return query select false, target_mentor.id, target_mentor.slug, 'already_linked';
    return;
  end if;

  select m.* into target_mentor
  from public.hm_mentors m
  join public.hm_mentor_concierge_meta cm on cm.mentor_id = m.id
  where m.user_id is null
    and m.management_mode = 'admin_managed'
    and m.archived_at is null
    and cm.claim_status <> 'claimed'
    and lower(trim(coalesce(cm.notification_email, ''))) = u_email
  order by m.created_at asc
  limit 1
  for update of m;

  if not found then
    return query select false, null::uuid, null::text, 'no_matching_concierge_profile';
    return;
  end if;

  select * into target_meta
  from public.hm_mentor_concierge_meta
  where hm_mentor_concierge_meta.mentor_id = target_mentor.id
  for update;

  insert into public.hm_profiles (id, email, full_name, avatar_url)
  select
    id,
    email,
    left(coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', target_mentor.name, ''), 150),
    raw_user_meta_data->>'avatar_url'
  from auth.users
  where id = p_user_id
  on conflict (id) do update
  set email = excluded.email
  where hm_profiles.email is distinct from excluded.email;

  update public.hm_mentors
  set user_id = p_user_id,
      updated_at = clock_timestamp()
  where id = target_mentor.id;

  update public.hm_mentor_concierge_meta
  set claim_status = 'claimed',
      claimed_at = timezone('utc', now()),
      claimed_user_id = p_user_id,
      updated_at = timezone('utc', now())
  where hm_mentor_concierge_meta.mentor_id = target_mentor.id;

  insert into public.hm_admin_audit_logs (actor_id, action, subject_type, subject_id, before_state, after_state)
  values (
    p_user_id,
    'concierge.mentor_claimed',
    'mentor',
    target_mentor.id,
    jsonb_build_object('user_id', null, 'claim_status', target_meta.claim_status),
    jsonb_build_object('user_id', p_user_id, 'claim_status', 'claimed')
  );

  return query select true, target_mentor.id, target_mentor.slug, 'claimed';
end $$;

create or replace function public.hm_concierge_ready()
returns boolean
language sql
stable
set search_path = ''
as $$
  select
    to_regclass('public.hm_mentor_concierge_meta') is not null
    and to_regclass('public.hm_concierge_slots') is not null
    and to_regprocedure('public.reserve_complimentary_session(jsonb,timestamp with time zone,uuid)') is not null
    and to_regprocedure('public.claim_concierge_mentor(uuid,text)') is not null
    and not has_table_privilege('anon', 'public.hm_mentor_concierge_meta', 'select')
    and not has_table_privilege('authenticated', 'public.hm_mentor_concierge_meta', 'select')
    and not has_column_privilege('anon', 'public.hm_concierge_slots', 'note', 'select')
    and not has_column_privilege('authenticated', 'public.hm_concierge_slots', 'confirmation_channel', 'select')
    and not has_function_privilege('authenticated', 'public.reserve_complimentary_session(jsonb,timestamptz,uuid)', 'execute')
    and not has_function_privilege('authenticated', 'public.claim_concierge_mentor(uuid,text)', 'execute')
    and (select count(*) = 2 from pg_class where relnamespace = 'public'::regnamespace
         and relrowsecurity and relname in ('hm_mentor_concierge_meta', 'hm_concierge_slots'))
    and exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'hm_mentors'
        and column_name = 'user_id' and is_nullable = 'YES'
    )
    and exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'hm_bookings'
        and column_name = 'is_complimentary' and udt_name = 'bool'
    );
$$;

revoke all on function
  public.reserve_complimentary_session(jsonb, timestamptz, uuid),
  public.claim_concierge_mentor(uuid, text),
  public.hm_concierge_ready(),
  hm_private.sync_concierge_slot_on_booking()
from public, anon, authenticated;

grant execute on function
  public.reserve_complimentary_session(jsonb, timestamptz, uuid),
  public.claim_concierge_mentor(uuid, text),
  public.hm_concierge_ready()
to service_role;

notify pgrst, 'reload schema';
