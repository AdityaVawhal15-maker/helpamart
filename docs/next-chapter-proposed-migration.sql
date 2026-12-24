-- HELPAMART — Project Next Chapter Proposed Additive Migration
-- STATUS: PROPOSAL ONLY — DO NOT APPLY TO PRODUCTION WITHOUT EXPLICIT OWNER APPROVAL.
-- Target authorized project: evprwbxuwrmevnutrfpj (helpa)

set local lock_timeout = '3s';
set local statement_timeout = '30s';

-- 1. Re-sync stale hm_mentors.starting_price_cents from active hm_mentor_services rows
--    (Fixes stale 9900 values where active mentor services start at 19900 or higher.)
update public.hm_mentors m
set starting_price_cents = sub.min_price_cents,
    updated_at = clock_timestamp()
from (
  select mentor_id, min(price_cents) as min_price_cents
  from public.hm_mentor_services
  where active = true and price_cents > 0
  group by mentor_id
) sub
where m.id = sub.mentor_id
  and m.starting_price_cents is distinct from sub.min_price_cents;

-- 2. Keep hm_mentors.starting_price_cents automatically synchronized on service mutations
create or replace function hm_private.sync_mentor_starting_price()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  target_mentor uuid := coalesce(new.mentor_id, old.mentor_id);
  min_price integer;
begin
  select min(price_cents) into min_price
  from public.hm_mentor_services
  where mentor_id = target_mentor and active = true and price_cents > 0;

  update public.hm_mentors
  set starting_price_cents = min_price
  where id = target_mentor and starting_price_cents is distinct from min_price;
  return null;
end $$;

revoke all on function hm_private.sync_mentor_starting_price() from public, anon, authenticated;
drop trigger if exists sync_starting_price on public.hm_mentor_services;
create trigger sync_starting_price
after insert or update of price_cents, active or delete on public.hm_mentor_services
for each row execute function hm_private.sync_mentor_starting_price();

-- 3. Private student-only session preparation notes (strictly separated from mentor-shared hm_bookings.notes)
create table if not exists public.hm_booking_prep (
  booking_id uuid primary key references public.hm_bookings(id) on delete cascade,
  student_id uuid not null references public.hm_profiles(id) on delete cascade,
  questions jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array'),
  private_notes text not null default '' check (length(private_notes) <= 2000),
  checklist jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist) = 'array'),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.hm_booking_prep enable row level security;
revoke all on public.hm_booking_prep from public, anon, authenticated, service_role;
grant select, insert, update on public.hm_booking_prep to authenticated, service_role;

create policy own_prep_select on public.hm_booking_prep for select to authenticated
  using (student_id = (select auth.uid()));
create policy own_prep_write on public.hm_booking_prep for insert to authenticated
  with check (student_id = (select auth.uid()) and exists (
    select 1 from public.hm_bookings b where b.id = booking_id and b.mentee_id = (select auth.uid())
  ));
create policy own_prep_update on public.hm_booking_prep for update to authenticated
  using (student_id = (select auth.uid()))
  with check (student_id = (select auth.uid()));

notify pgrst, 'reload schema';
