-- Helpamart minimal, additive, non-destructive email reliability migration.
-- Standalone: zero changes to existing tables and zero dependency on unapplied Careers migration.
-- Apply ONLY after backup verification and explicit owner approval.
set local lock_timeout = '3s';
set local statement_timeout = '30s';

-- 1. Durable Contact Us enquiries (prevents message loss when SMTP is unavailable)
create table public.hm_contact_enquiries (
  id uuid primary key default gen_random_uuid(),
  reference_id text not null unique,
  name text not null check (length(trim(name)) between 2 and 120),
  email text not null check (length(trim(email)) between 5 and 160),
  email_normalized text not null check (length(trim(email_normalized)) between 5 and 160),
  topic text not null check (length(trim(topic)) between 1 and 120),
  message text not null check (length(trim(message)) between 10 and 4000),
  ip_hash text,
  owner_email_status text not null default 'pending' check (owner_email_status in ('pending', 'sent', 'queued', 'paused', 'failed')),
  customer_email_status text not null default 'pending' check (customer_email_status in ('pending', 'sent', 'queued', 'paused', 'failed', 'skipped')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  expires_at timestamptz not null default (timezone('utc', now()) + interval '365 days')
);

create index hm_contact_enquiries_created_idx on public.hm_contact_enquiries (created_at desc);
create index hm_contact_enquiries_email_idx on public.hm_contact_enquiries (email_normalized, created_at desc);
create index hm_contact_enquiries_expires_idx on public.hm_contact_enquiries (expires_at);

-- 2. Unified durable email queue with idempotency, bounded retries, and retention
create table public.hm_email_queue (
  id uuid primary key default gen_random_uuid(),
  reference_id text not null,
  kind text not null check (length(kind) between 1 and 60),
  idempotency_key text not null unique check (length(idempotency_key) between 1 and 180),
  recipient_email text not null check (length(recipient_email) between 5 and 160),
  reply_to text,
  subject text not null check (length(subject) between 1 and 200),
  html_body text,
  text_body text,
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'paused', 'dead', 'uncertain')),
  attempts integer not null default 0 check (attempts >= 0 and attempts <= 5),
  max_attempts integer not null default 2 check (max_attempts between 1 and 5),
  next_retry_at timestamptz not null default timezone('utc', now()),
  last_error_code text,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  expires_at timestamptz not null default (timezone('utc', now()) + interval '90 days')
);

create index hm_email_queue_due_idx on public.hm_email_queue (next_retry_at, created_at) where status = 'queued';
create index hm_email_queue_ref_idx on public.hm_email_queue (reference_id);
create index hm_email_queue_expires_idx on public.hm_email_queue (expires_at);

-- 3. Persistent SMTP circuit breaker (singleton row; trips on EAUTH / 535 / account suspension)
create table public.hm_email_circuit_breaker (
  id text primary key check (id = 'default'),
  state text not null default 'closed' check (state in ('closed', 'open')),
  reason text,
  last_error_code text,
  last_error text,
  opened_at timestamptz,
  updated_at timestamptz not null default timezone('utc', now())
);

insert into public.hm_email_circuit_breaker (id, state)
values ('default', 'closed')
on conflict (id) do nothing;

-- 4. Atomic multi-window rate limits across serverless instances
create table public.hm_email_rate_limits (
  scope text primary key check (length(scope) between 1 and 128),
  window_started_at timestamptz not null default timezone('utc', now()),
  hits integer not null check (hits > 0),
  expires_at timestamptz not null default (timezone('utc', now()) + interval '24 hours')
);

create index hm_email_rate_limits_expires_idx on public.hm_email_rate_limits (expires_at);

-- 5. Rolling 24-hour global send log for Hostinger sending-limit protection
create table public.hm_email_send_log (
  id uuid primary key default gen_random_uuid(),
  reference_id text not null,
  kind text not null,
  status text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index hm_email_send_log_created_idx on public.hm_email_send_log (created_at desc);

-- Strict RLS & least-privilege grants (server-side service_role ONLY)
do $$
declare t text;
begin
  foreach t in array array[
    'hm_contact_enquiries',
    'hm_email_queue',
    'hm_email_circuit_breaker',
    'hm_email_rate_limits',
    'hm_email_send_log'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format('create policy %I on public.%I for all to anon, authenticated using (false) with check (false)', t || '_deny_client', t);
  end loop;
end $$;

-- Atomic arbitrary-window rate limiter RPC (IP 15m, email 60m, etc.)
create function public.hm_take_window_limit(
  p_scope text,
  p_window_seconds integer,
  p_ceiling integer
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  total integer;
  v_window interval;
begin
  if length(p_scope) > 128 or p_window_seconds not between 1 and 86400 or p_ceiling not between 1 and 1000 then
    return false;
  end if;
  v_window := make_interval(secs => p_window_seconds);
  insert into public.hm_email_rate_limits as l (scope, window_started_at, hits, expires_at)
  values (p_scope, timezone('utc', now()), 1, timezone('utc', now()) + v_window)
  on conflict (scope) do update set
    hits = case when l.window_started_at <= timezone('utc', now()) - v_window then 1 else l.hits + 1 end,
    window_started_at = case when l.window_started_at <= timezone('utc', now()) - v_window then timezone('utc', now()) else l.window_started_at end,
    expires_at = timezone('utc', now()) + v_window
  returning hits into total;
  return total <= p_ceiling;
end $$;

-- Atomic rolling 24-hour global email budget check
create function public.hm_email_budget_available(p_daily_limit integer default 500)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) < least(greatest(p_daily_limit, 1), 900)
  from public.hm_email_send_log
  where status = 'sent'
    and created_at >= timezone('utc', now()) - interval '24 hours'
$$;

-- Atomic bounded queue claim (never bursts an entire backlog at once)
create function public.hm_claim_email_jobs(p_limit integer default 5)
returns setof public.hm_email_queue
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 5), 1), 10);
begin
  -- Ambiguous in-flight jobs after 10 minutes are marked uncertain, never blindly replayed.
  update public.hm_email_queue
  set status = 'uncertain',
      last_error_code = 'STALE_SENDING',
      last_error = 'Worker timeout while sending; manual reconciliation required',
      updated_at = timezone('utc', now())
  where status = 'sending'
    and updated_at < timezone('utc', now()) - interval '10 minutes';

  return query
  update public.hm_email_queue q
  set status = 'sending',
      attempts = q.attempts + 1,
      updated_at = timezone('utc', now())
  where q.id in (
    select id
    from public.hm_email_queue
    where status = 'queued'
      and next_retry_at <= timezone('utc', now())
      and attempts < max_attempts
    order by next_retry_at asc, created_at asc
    limit v_limit
    for update skip locked
  )
  returning q.*;
end $$;

-- Retention cleanup helper (prunes expired rate limits, send logs > 7d, expired queue/enquiries)
create function public.hm_prune_email_records()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted_count integer := 0;
  step_count integer := 0;
begin
  delete from public.hm_email_rate_limits where expires_at < timezone('utc', now());
  get diagnostics step_count = row_count;
  deleted_count := deleted_count + step_count;

  delete from public.hm_email_send_log where created_at < timezone('utc', now()) - interval '7 days';
  get diagnostics step_count = row_count;
  deleted_count := deleted_count + step_count;

  delete from public.hm_email_queue where expires_at < timezone('utc', now()) and status in ('sent', 'dead', 'uncertain');
  get diagnostics step_count = row_count;
  deleted_count := deleted_count + step_count;

  delete from public.hm_contact_enquiries where expires_at < timezone('utc', now());
  get diagnostics step_count = row_count;
  deleted_count := deleted_count + step_count;

  return deleted_count;
end $$;

-- Readiness verification RPC
create function public.hm_email_reliability_ready()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (
    select count(*) = 5
    from pg_class
    where relnamespace = 'public'::regnamespace
      and relname in (
        'hm_contact_enquiries',
        'hm_email_queue',
        'hm_email_circuit_breaker',
        'hm_email_rate_limits',
        'hm_email_send_log'
      )
      and relrowsecurity
  )
  and not has_table_privilege('anon', 'public.hm_contact_enquiries', 'select')
  and not has_table_privilege('authenticated', 'public.hm_email_queue', 'select')
  and not has_function_privilege('anon', 'public.hm_claim_email_jobs(integer)', 'execute')
  and not has_function_privilege('authenticated', 'public.hm_take_window_limit(text,integer,integer)', 'execute')
$$;

revoke all on function
  public.hm_take_window_limit(text, integer, integer),
  public.hm_email_budget_available(integer),
  public.hm_claim_email_jobs(integer),
  public.hm_prune_email_records(),
  public.hm_email_reliability_ready()
from public, anon, authenticated;

grant execute on function
  public.hm_take_window_limit(text, integer, integer),
  public.hm_email_budget_available(integer),
  public.hm_claim_email_jobs(integer),
  public.hm_prune_email_records(),
  public.hm_email_reliability_ready()
to service_role;

notify pgrst, 'reload schema';
