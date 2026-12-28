-- Helpamart Mentor Studio, Assisted Onboarding, Student Workspace & Verified Session Reviews Migration.
-- Additive, non-destructive, zero modifications to existing bookings, payments, mentors, or careers records.
-- Apply ONLY after verified backup and explicit owner approval.
set local lock_timeout = '3s';
set local statement_timeout = '30s';

-- 1. Assisted onboarding requests ("Prefer a little help?" public intake -> Admin queue)
create table if not exists public.hm_assisted_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  name text not null check (char_length(trim(name)) between 2 and 120),
  email text not null check (position('@' in email) > 1),
  email_normalized text generated always as (lower(trim(email))) stored,
  linkedin_url text,
  expertise text not null default '',
  experience_summary text not null default '',
  preferred_language text not null default 'English',
  notes text not null default '',
  status text not null default 'new' check (status in ('new', 'in_progress', 'invited', 'completed', 'archived')),
  admin_notes text not null default '',
  assigned_admin_id uuid references auth.users(id) on delete set null,
  invitation_id uuid,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. Admin-prepared mentor invitations (token hash stored server-side, single-use, email-bound, expiring)
create table if not exists public.hm_mentor_invitations (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  recipient_name text not null check (char_length(trim(recipient_name)) between 2 and 120),
  recipient_email text not null check (position('@' in recipient_email) > 1),
  email_normalized text generated always as (lower(trim(recipient_email))) stored,
  prepared_draft jsonb not null default '{}'::jsonb check (jsonb_typeof(prepared_draft) = 'object'),
  status text not null default 'pending' check (status in ('pending', 'claimed', 'approved', 'changes_requested', 'revoked', 'expired')),
  invited_by uuid references auth.users(id) on delete set null,
  claimed_by uuid references auth.users(id) on delete set null,
  mentor_id uuid references public.hm_mentors(id) on delete set null,
  change_request_note text not null default '',
  expires_at timestamptz not null default (timezone('utc', now()) + interval '14 days'),
  claimed_at timestamptz,
  approved_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'hm_assisted_requests_invitation_fk'
  ) then
    alter table public.hm_assisted_requests
      add constraint hm_assisted_requests_invitation_fk
      foreign key (invitation_id) references public.hm_mentor_invitations(id) on delete set null;
  end if;
end $$;

create index if not exists hm_assisted_requests_status_idx on public.hm_assisted_requests (status, created_at desc);
create index if not exists hm_mentor_invitations_email_idx on public.hm_mentor_invitations (email_normalized, status);

alter table public.hm_assisted_requests enable row level security;
alter table public.hm_mentor_invitations enable row level security;

revoke all on public.hm_assisted_requests from public, anon, authenticated, service_role;
revoke all on public.hm_mentor_invitations from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.hm_assisted_requests to service_role;
grant select, insert, update, delete on public.hm_mentor_invitations to service_role;

-- 3. Mentor Studio presentation settings (separate from material identity columns so themes/sections never drop published verification)
create table if not exists public.hm_mentor_studio_settings (
  mentor_id uuid primary key references public.hm_mentors(id) on delete cascade,
  theme_id text not null default 'porcelain' check (theme_id in ('porcelain', 'ocean', 'midnight', 'lavender', 'terracotta', 'cobalt')),
  cover_style text not null default 'editorial-wave' check (cover_style in ('none', 'editorial-wave', 'warm-mesh', 'architectural-grid', 'sage-horizon', 'indigo-arc')),
  section_order text[] not null default array['services', 'about', 'expertise', 'projects', 'certifications', 'achievements', 'testimonials', 'faqs', 'expectations']::text[],
  hidden_sections text[] not null default array[]::text[],
  featured_service_id text,
  projects jsonb not null default '[]'::jsonb check (jsonb_typeof(projects) = 'array'),
  certifications jsonb not null default '[]'::jsonb check (jsonb_typeof(certifications) = 'array'),
  publications jsonb not null default '[]'::jsonb check (jsonb_typeof(publications) = 'array'),
  speaking_topics jsonb not null default '[]'::jsonb check (jsonb_typeof(speaking_topics) = 'array'),
  faqs jsonb not null default '[]'::jsonb check (jsonb_typeof(faqs) = 'array'),
  expectations jsonb not null default '[]'::jsonb check (jsonb_typeof(expectations) = 'array'),
  preferred_audience text not null default '',
  announcement jsonb not null default '{}'::jsonb check (jsonb_typeof(announcement) = 'object'),
  notification_prefs jsonb not null default '{"bookingEmails":true,"reminderEmails":true,"reviewEmails":true}'::jsonb check (jsonb_typeof(notification_prefs) = 'object'),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.hm_mentor_studio_settings enable row level security;
revoke all on public.hm_mentor_studio_settings from public, anon, authenticated, service_role;
grant select on public.hm_mentor_studio_settings to anon, authenticated;
grant insert, update, delete on public.hm_mentor_studio_settings to authenticated;
grant select, insert, update, delete on public.hm_mentor_studio_settings to service_role;

drop policy if exists hm_mentor_studio_settings_read on public.hm_mentor_studio_settings;
create policy hm_mentor_studio_settings_read on public.hm_mentor_studio_settings
  for select using (
    exists (
      select 1 from public.hm_mentors m
      where m.id = mentor_id
        and (
          m.user_id = auth.uid()
          or (m.status = 'published' and m.verification_state = 'approved' and m.archived_at is null)
        )
    )
  );

drop policy if exists hm_mentor_studio_settings_write on public.hm_mentor_studio_settings;
create policy hm_mentor_studio_settings_write on public.hm_mentor_studio_settings
  for insert with check (
    hm_private.active()
    and exists (
      select 1 from public.hm_mentors m
      where m.id = mentor_id and m.user_id = auth.uid() and m.archived_at is null
    )
  );

drop policy if exists hm_mentor_studio_settings_update on public.hm_mentor_studio_settings;
create policy hm_mentor_studio_settings_update on public.hm_mentor_studio_settings
  for update using (
    hm_private.active()
    and exists (
      select 1 from public.hm_mentors m
      where m.id = mentor_id and m.user_id = auth.uid() and m.archived_at is null
    )
  )
  with check (
    hm_private.active()
    and exists (
      select 1 from public.hm_mentors m
      where m.id = mentor_id and m.user_id = auth.uid() and m.archived_at is null
    )
  );

-- 4. Verified Session Reviews (anchored 1:1 to a completed booking, student authored, mentor reply-only moderation)
create table if not exists public.hm_session_reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.hm_bookings(id) on delete cascade,
  mentor_id uuid not null references public.hm_mentors(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  reviewer_display_name text not null check (char_length(trim(reviewer_display_name)) between 1 and 80),
  rating integer not null check (rating between 1 and 5),
  feedback text not null check (char_length(trim(feedback)) between 8 and 1200),
  tags text[] not null default array[]::text[],
  public_consent boolean not null default true,
  featured boolean not null default false,
  hidden_by_mentor boolean not null default false,
  mentor_reply text,
  mentor_replied_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists hm_session_reviews_mentor_idx on public.hm_session_reviews (mentor_id, public_consent, hidden_by_mentor, created_at desc);

create or replace function hm_private.guard_session_review() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.hm_bookings;
  is_mentor boolean := false;
begin
  if auth.role() = 'service_role' then
    new.updated_at := timezone('utc', now());
    return new;
  end if;

  if tg_op = 'INSERT' then
    select * into b from public.hm_bookings where id = new.booking_id;
    if not found then
      raise exception 'Verified booking not found for review';
    end if;
    if b.mentee_id is distinct from auth.uid() or new.student_id is distinct from auth.uid() then
      raise exception 'Only the attending student can review a completed session';
    end if;
    if b.mentor_id is distinct from new.mentor_id then
      raise exception 'Review mentor mismatch';
    end if;
    if not (b.status = 'completed' or (b.status = 'confirmed' and b.end_at <= timezone('utc', now()))) then
      raise exception 'Reviews are enabled only after the mentorship session is completed';
    end if;
    new.featured := false;
    new.hidden_by_mentor := false;
    new.mentor_reply := null;
    new.mentor_replied_at := null;
    new.created_at := timezone('utc', now());
    new.updated_at := timezone('utc', now());
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.booking_id is distinct from old.booking_id or new.mentor_id is distinct from old.mentor_id or new.student_id is distinct from old.student_id then
      raise exception 'Review ownership references are immutable';
    end if;

    select exists (
      select 1 from public.hm_mentors m
      where m.id = old.mentor_id and m.user_id = auth.uid() and m.archived_at is null
    ) into is_mentor;

    if auth.uid() = old.student_id then
      -- Student can edit their own review content & public visibility consent, never mentor flags/replies
      new.featured := old.featured;
      new.hidden_by_mentor := old.hidden_by_mentor;
      new.mentor_reply := old.mentor_reply;
      new.mentor_replied_at := old.mentor_replied_at;
    elsif is_mentor then
      -- Mentor can feature, hide from profile, or add a reply, never alter student feedback or score
      new.reviewer_display_name := old.reviewer_display_name;
      new.rating := old.rating;
      new.feedback := old.feedback;
      new.tags := old.tags;
      new.public_consent := old.public_consent;
      if new.mentor_reply is distinct from old.mentor_reply then
        new.mentor_replied_at := case when length(trim(coalesce(new.mentor_reply, ''))) > 0 then timezone('utc', now()) else null end;
      end if;
    else
      raise exception 'Not authorized to modify this review';
    end if;

    new.created_at := old.created_at;
    new.updated_at := timezone('utc', now());
    return new;
  end if;

  return new;
end $$;

drop trigger if exists hm_session_reviews_guard on public.hm_session_reviews;
create trigger hm_session_reviews_guard
  before insert or update on public.hm_session_reviews
  for each row execute function hm_private.guard_session_review();

alter table public.hm_session_reviews enable row level security;
revoke all on public.hm_session_reviews from public, anon, authenticated, service_role;
grant select on public.hm_session_reviews to anon, authenticated;
grant insert, update, delete on public.hm_session_reviews to authenticated;
grant select, insert, update, delete on public.hm_session_reviews to service_role;

drop policy if exists hm_session_reviews_read on public.hm_session_reviews;
create policy hm_session_reviews_read on public.hm_session_reviews
  for select using (
    (
      public_consent = true
      and hidden_by_mentor = false
      and exists (
        select 1 from public.hm_mentors m
        where m.id = mentor_id and m.status = 'published' and m.verification_state = 'approved' and m.archived_at is null
      )
    )
    or student_id = auth.uid()
    or exists (select 1 from public.hm_mentors m where m.id = mentor_id and m.user_id = auth.uid())
  );

drop policy if exists hm_session_reviews_insert on public.hm_session_reviews;
create policy hm_session_reviews_insert on public.hm_session_reviews
  for insert with check (hm_private.active() and student_id = auth.uid());

drop policy if exists hm_session_reviews_update on public.hm_session_reviews;
create policy hm_session_reviews_update on public.hm_session_reviews
  for update using (
    hm_private.active()
    and (
      student_id = auth.uid()
      or exists (select 1 from public.hm_mentors m where m.id = mentor_id and m.user_id = auth.uid() and m.archived_at is null)
    )
  )
  with check (
    hm_private.active()
    and (
      student_id = auth.uid()
      or exists (select 1 from public.hm_mentors m where m.id = mentor_id and m.user_id = auth.uid() and m.archived_at is null)
    )
  );

drop policy if exists hm_session_reviews_delete on public.hm_session_reviews;
create policy hm_session_reviews_delete on public.hm_session_reviews
  for delete using (hm_private.active() and student_id = auth.uid());

-- 5. Student Saved Mentors (owner-only privacy + published mentor check)
create table if not exists public.hm_saved_mentors (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  mentor_id uuid not null references public.hm_mentors(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (student_id, mentor_id)
);

create index if not exists hm_saved_mentors_student_idx on public.hm_saved_mentors (student_id, created_at desc);

alter table public.hm_saved_mentors enable row level security;
revoke all on public.hm_saved_mentors from public, anon, authenticated, service_role;
grant select, insert, delete on public.hm_saved_mentors to authenticated;
grant select, insert, update, delete on public.hm_saved_mentors to service_role;

drop policy if exists hm_saved_mentors_owner on public.hm_saved_mentors;
create policy hm_saved_mentors_owner on public.hm_saved_mentors
  for all using (student_id = auth.uid())
  with check (
    hm_private.active()
    and student_id = auth.uid()
    and exists (
      select 1 from public.hm_mentors m
      where m.id = mentor_id and m.status = 'published' and m.verification_state = 'approved' and m.archived_at is null
    )
  );

-- 6. Private Student Goals (owner-only privacy)
create table if not exists public.hm_student_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 160),
  category_hint text not null default '',
  notes text not null default '',
  target_date date,
  status text not null default 'active' check (status in ('active', 'paused', 'completed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists hm_student_goals_user_idx on public.hm_student_goals (user_id, created_at desc);

alter table public.hm_student_goals enable row level security;
revoke all on public.hm_student_goals from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.hm_student_goals to authenticated;
grant select, insert, update, delete on public.hm_student_goals to service_role;

drop policy if exists hm_student_goals_owner on public.hm_student_goals;
create policy hm_student_goals_owner on public.hm_student_goals
  for all using (user_id = auth.uid())
  with check (hm_private.active() and user_id = auth.uid());

-- 7. User Dashboard Tour & Workspace Preferences (owner-only)
create table if not exists public.hm_user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tour_student_status text not null default 'not_started' check (tour_student_status in ('not_started', 'dismissed', 'completed')),
  tour_mentor_status text not null default 'not_started' check (tour_mentor_status in ('not_started', 'dismissed', 'completed')),
  selected_interest_tags text[] not null default array[]::text[],
  notification_prefs jsonb not null default '{"bookingEmails":true,"reminderEmails":true,"learningUpdates":false}'::jsonb check (jsonb_typeof(notification_prefs) = 'object'),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.hm_user_preferences enable row level security;
revoke all on public.hm_user_preferences from public, anon, authenticated, service_role;
grant select, insert, update on public.hm_user_preferences to authenticated;
grant select, insert, update, delete on public.hm_user_preferences to service_role;

drop policy if exists hm_user_preferences_owner on public.hm_user_preferences;
create policy hm_user_preferences_owner on public.hm_user_preferences
  for all using (user_id = auth.uid())
  with check (hm_private.active() and user_id = auth.uid());

-- Readiness helper for the Mentor Studio migration
create or replace function public.hm_mentor_studio_ready() returns boolean
language sql
stable
set search_path = ''
as $$
  select to_regclass('public.hm_mentor_invitations') is not null
     and to_regclass('public.hm_assisted_requests') is not null
     and to_regclass('public.hm_mentor_studio_settings') is not null
     and to_regclass('public.hm_session_reviews') is not null
     and to_regclass('public.hm_saved_mentors') is not null
     and to_regclass('public.hm_student_goals') is not null
     and to_regclass('public.hm_user_preferences') is not null;
$$;

revoke all on function public.hm_mentor_studio_ready() from public, anon, authenticated;
grant execute on function public.hm_mentor_studio_ready() to anon, authenticated, service_role;

notify pgrst, 'reload schema';
