-- Rollback for 20261230000000_helpamart_mentor_concierge.sql
-- Only run manually if reverting the Mentor Concierge migration cleanly.
set local lock_timeout = '3s';
set local statement_timeout = '30s';

drop trigger if exists sync_concierge_slot_on_booking on public.hm_bookings;
drop function if exists hm_private.sync_concierge_slot_on_booking();
drop function if exists public.hm_concierge_ready();
drop function if exists public.claim_concierge_mentor(uuid, text);
drop function if exists public.reserve_complimentary_session(jsonb, timestamptz, uuid);

drop table if exists public.hm_concierge_slots;
drop table if exists public.hm_mentor_concierge_meta;

alter table public.hm_bookings
  drop column if exists discussion_topic,
  drop column if exists is_complimentary;

alter table public.hm_mentor_services
  drop column if exists discussion_topics,
  drop column if exists is_complimentary;

alter table public.hm_mentors
  drop constraint if exists hm_mentors_publish_verification_check,
  drop constraint if exists hm_mentors_verified_publish_check,
  drop column if exists complimentary_enabled,
  drop column if exists availability_confirmation_mode,
  drop column if exists management_mode;

notify pgrst, 'reload schema';
