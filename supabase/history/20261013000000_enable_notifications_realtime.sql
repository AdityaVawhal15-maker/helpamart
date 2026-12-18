-- ============================================================================
-- HELPAMART — Enable Supabase Realtime for Notifications
-- Migration: 20261013000000_enable_notifications_realtime.sql
--
-- CRITICAL: Adds public.notifications table to the supabase_realtime publication.
-- This allows:
--   1. Mentor bell notifications to update in realtime
--   2. Frontend subscribers to receive INSERT/UPDATE events
--   3. No page refresh needed for new booking notifications
--
-- PostgreSQL has no ADD TABLE IF NOT EXISTS for a publication.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM pg_publication_tables WHERE pubname = 'supabase_realtime'
    AND schemaname = 'public' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END $$;
NOTIFY pgrst, 'reload schema';
