-- RECONCILIATION MIGRATION: Align legacy hm_reminders() with the 24h / 1h / 10m / post-session
-- Resend reminder engine (api/_reminders.ts -> hm_email_queue).
--
-- SAFETY:
--   - Does NOT create any new pg_cron job (preserves existing paused 'helpamart-session-reminders').
--   - Does NOT touch or release any historical 'paused' rows in public.hm_email_queue.
--   - Prevents duplicate emails by ensuring hm_reminders() NEVER inserts into hm_deliveries;
--     instead it records deduplicated in-app bell alerts (hm_notifications) only, while
--     api/_reminders.ts handles all 24h / 1h / 10m / after emails via Resend.

set local lock_timeout = '3s';
set local statement_timeout = '30s';

create or replace function public.hm_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Emit in-app notification bell alerts only (email reminders are owned exclusively by hm_email_queue).
  with due as (
    select
      b.id as booking_id,
      b.mentee_id,
      m.user_id as mentor_user_id,
      b.start_at,
      case
        when b.start_at <= now() + interval '15 minutes' then '10m'
        when b.start_at <= now() + interval '65 minutes' then '1h'
        else '24h'
      end as win,
      case
        when b.start_at <= now() + interval '15 minutes' then 'Your Helpamart session starts in 10 minutes'
        when b.start_at <= now() + interval '65 minutes' then 'Your Helpamart session starts in 1 hour'
        else 'Your mentorship session is tomorrow'
      end as msg
    from public.hm_bookings b
    join public.hm_mentors m on m.id = b.mentor_id
    where b.status = 'confirmed'
      and b.payment_status = 'completed'
      and b.start_at > now()
      and (
        (b.start_at <= now() + interval '15 minutes')
        or (b.start_at between now() + interval '45 minutes' and now() + interval '65 minutes')
        or (b.start_at between now() + interval '23 hours 45 minutes' and now() + interval '24 hours 15 minutes')
      )
  ),
  inserted as (
    insert into public.hm_events (subject_id, kind, dedupe)
    select booking_id, 'booking.reminder.inapp', booking_id::text || ':' || extract(epoch from start_at)::text || ':' || win || ':inapp'
    from due
    on conflict (dedupe) do nothing
    returning subject_id
  )
  insert into public.hm_notifications (user_id, title, message, link)
  select d.mentee_id, 'Session reminder', d.msg, '/dashboard/bookings'
  from due d join inserted i on i.subject_id = d.booking_id
  union all
  select d.mentor_user_id, 'Session reminder', d.msg, '/mentor-dashboard/bookings'
  from due d join inserted i on i.subject_id = d.booking_id;
end $$;

revoke all on function public.hm_reminders() from public, anon, authenticated;
grant execute on function public.hm_reminders() to service_role;

-- OPTIONAL (recommended once verified): retire the 4 pre-activation Dec 24 queued rows in hm_deliveries
-- so they never appear as 'dead' after the worker skips events > 24h old.
-- update public.hm_deliveries
--   set state = 'dead', updated_at = now()
--   where state = 'queued' and due_at < '2026-12-26T00:00:00Z';

notify pgrst, 'reload schema';
