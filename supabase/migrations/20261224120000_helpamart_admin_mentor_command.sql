-- Helpamart Admin Command Center, Mentor Revenue Agreement & Pricing Settings Migration.
-- Additive, non-destructive, standalone. Zero changes to existing rows or historical bookings.
-- Apply ONLY after verified backup and explicit owner approval.
set local lock_timeout = '3s';
set local statement_timeout = '30s';

-- 1. Mentor revenue agreement & structured change-request metadata
alter table public.hm_mentors
  add column if not exists revenue_agreement_accepted_at timestamptz,
  add column if not exists revenue_agreement_version text,
  add column if not exists revenue_agreement_rate_bps integer check (revenue_agreement_rate_bps is null or revenue_agreement_rate_bps between 0 and 10000),
  add column if not exists policy_version text,
  add column if not exists change_request_sections text[] not null default '{}',
  add column if not exists rejection_reason text;

-- 2. Immutable booking pricing snapshot columns (70% mentor / 30% Helpamart)
alter table public.hm_bookings
  add column if not exists mentor_share_cents integer check (mentor_share_cents is null or mentor_share_cents >= 0),
  add column if not exists platform_share_cents integer check (platform_share_cents is null or platform_share_cents >= 0),
  add column if not exists commission_rate_bps integer check (commission_rate_bps is null or commission_rate_bps between 0 and 10000),
  add column if not exists pricing_version text;

-- 3. Platform pricing & revenue settings (singleton row, owner-configured)
create table if not exists public.hm_platform_settings (
  id text primary key check (id = 'default'),
  min_session_price_cents integer not null default 4900 check (min_session_price_cents > 0),
  max_session_price_cents integer not null default 5000000 check (max_session_price_cents > min_session_price_cents),
  mentor_share_bps integer not null default 7000 check (mentor_share_bps between 1 and 9999),
  platform_share_bps integer not null default 3000 check (platform_share_bps = 10000 - mentor_share_bps),
  revenue_policy_version text not null default '2026-12-v1',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now())
);

insert into public.hm_platform_settings (id)
values ('default')
on conflict (id) do nothing;

alter table public.hm_platform_settings enable row level security;
revoke all on public.hm_platform_settings from public, anon, authenticated, service_role;
grant select on public.hm_platform_settings to anon, authenticated;
grant select, insert, update on public.hm_platform_settings to service_role;
create policy hm_platform_settings_read on public.hm_platform_settings for select using (true);

-- 4. Safe mentor archival & restoration RPCs (soft delete preserves bookings & financial records)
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

  insert into public.hm_notifications (user_id, title, message, link)
  values (m.user_id, 'Mentor profile archived', 'Your mentor profile has been archived and removed from public discovery.', '/mentor-dashboard');

  return true;
end $$;

create or replace function public.hm_restore_mentor(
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
  select * into m from public.hm_mentors where id = p_mentor_id and archived_at is not null for update;
  if not found then return false; end if;

  update public.hm_mentors
  set archived_at = null,
      status = case when m.verification_state = 'approved' then 'paused' else 'draft' end,
      updated_at = clock_timestamp()
  where id = p_mentor_id;

  insert into public.hm_review_history (mentor_id, actor_id, action, previous_state, next_state, note)
  values (p_mentor_id, p_actor, 'restore', m.verification_state, m.verification_state, left(coalesce(p_reason, 'Restored by administrator'), 3000));

  insert into public.hm_admin_audit_logs (actor_id, action, subject_type, subject_id, before_state, after_state)
  values (
    p_actor,
    'mentor.restored',
    'mentor',
    p_mentor_id,
    jsonb_build_object('verification_state', m.verification_state, 'archived_at', m.archived_at),
    jsonb_build_object('verification_state', m.verification_state, 'archived_at', null, 'reason', left(coalesce(p_reason, ''), 500))
  );

  return true;
end $$;

revoke all on function
  public.hm_archive_mentor(uuid, uuid, text),
  public.hm_restore_mentor(uuid, uuid, text)
from public, anon, authenticated;

grant execute on function
  public.hm_archive_mentor(uuid, uuid, text),
  public.hm_restore_mentor(uuid, uuid, text)
to service_role;

notify pgrst, 'reload schema';
