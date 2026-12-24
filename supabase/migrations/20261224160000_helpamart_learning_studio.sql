-- Helpamart Learning Studio minimal additive migration.
-- Creates isolated course & registration tables with strict service_role-only RLS for private participant records.
-- Apply ONLY after backup verification and explicit owner approval.
set local lock_timeout = '3s';
set local statement_timeout = '30s';

create table if not exists public.hm_courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  campaign_headline text,
  course_date date,
  price_cents integer not null check (price_cents > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  level text not null default 'Beginner-friendly',
  instructor_name text,
  session_time text,
  duration text,
  delivery_mode text,
  capacity integer check (capacity is null or capacity > 0),
  status text not null default 'draft' check (status in ('draft', 'published', 'closed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.hm_course_registrations (
  id uuid primary key default gen_random_uuid(),
  reference_id text not null unique,
  course_slug text not null,
  course_title text not null,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  full_name text not null,
  email text not null,
  phone text,
  current_status text not null,
  institution text,
  ai_level text not null,
  coding_experience text not null,
  learning_objective text not null,
  preferred_language text not null default 'English',
  enrollment_status text not null default 'interest_registered' check (enrollment_status in ('interest_registered', 'awaiting_payment', 'confirmed', 'cancelled')),
  payment_status text not null default 'awaiting_payment' check (payment_status in ('awaiting_payment', 'completed', 'failed', 'refunded')),
  review_notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (course_slug, email)
);

alter table public.hm_courses enable row level security;
alter table public.hm_course_registrations enable row level security;

revoke all on public.hm_courses from public, anon, authenticated, service_role;
revoke all on public.hm_course_registrations from public, anon, authenticated, service_role;

grant select on public.hm_courses to anon, authenticated;
grant select, insert, update, delete on public.hm_courses to service_role;
grant select, insert, update, delete on public.hm_course_registrations to service_role;

create policy hm_courses_public_read on public.hm_courses for select using (status = 'published');
create policy hm_course_registrations_deny_client on public.hm_course_registrations for all to anon, authenticated using (false) with check (false);

insert into public.hm_courses (slug, title, campaign_headline, course_date, price_cents, currency, level, status)
values (
  'ai-development',
  'AI Development: From Curiosity to Creation',
  'Don''t just use AI. Build with it.',
  '2027-01-25',
  900,
  'INR',
  'Beginner-friendly',
  'published'
)
on conflict (slug) do nothing;

notify pgrst, 'reload schema';
