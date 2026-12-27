-- PROPOSED OWNER-APPROVED SQL: Minute-Level Reminder Scheduler (Supabase pg_cron + pg_net)
-- DO NOT APPLY WITHOUT EXPLICIT OWNER APPROVAL.
--
-- Prerequisites in Supabase Dashboard (project evprwbxuwrmevnutrfpj):
--   1. Enable extensions: pg_cron, pg_net (Database -> Extensions)
--   2. Store CRON_SECRET in Supabase Vault (Settings -> Vault) with name 'helpamart_cron_secret'
--      matching Vercel Production CRON_SECRET (>= 32 chars). Never hardcode the secret in SQL!
--   3. Set Vercel Production env var: HELPAMART_OPERATIONS=enabled (and VITE_OPERATIONS=enabled)
--      only after verifying `rpc/hm_operations_ready` returns `true` (already verified true on 2026-12-27).

-- 1. Schedule every-minute worker invocation via pg_cron + pg_net
-- create extension if not exists pg_cron;
-- create extension if not exists pg_net;
--
-- select cron.schedule(
--   'helpamart-booking-worker-every-minute',
--   '* * * * *',
--   $$
--   select net.http_get(
--     url := 'https://helpamart.com/api/health?worker=1',
--     headers := jsonb_build_object(
--       'Authorization', 'Bearer ' || (
--         select decrypted_secret from vault.decrypted_secrets
--         where name = 'helpamart_cron_secret'
--         limit 1
--       )
--     ),
--     timeout_milliseconds := 10000
--   );
--   $$
-- );

-- 2. Optional index to keep reminder & expiry sweeps sub-millisecond
set local lock_timeout = '3s';
set local statement_timeout = '30s';

create index if not exists hm_bookings_confirmed_reminders_idx
  on public.hm_bookings(start_at, end_at)
  where status in ('confirmed', 'completed') and payment_status = 'completed';

create index if not exists hm_email_queue_reminders_due_idx
  on public.hm_email_queue(next_retry_at)
  where status = 'queued' and kind like 'booking_reminder_%';
