-- Repair missing public.mentors.language_details column in production.
-- 20261116000000_multilingual_support.sql defined this column along with
-- profiles/bookings multilingual columns, which were not yet applied to prod.
-- Isolating only mentors.language_details here unblocks BecomeMentor/MentorProfileEdit
-- without falsely marking 20261116000000 as applied.
-- Additive, nullable (AuthContext.tsx may send null), and idempotent:
-- in PostgreSQL 15, adding a nullable column with a constant DEFAULT does not rewrite rows.

BEGIN;

SET LOCAL lock_timeout = '3s';

ALTER TABLE public.mentors
  ADD COLUMN IF NOT EXISTS language_details jsonb DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.mentors.language_details IS
  'Structured mentorship language entries: [{code, proficiency, mode}]. The languages text[] column is unchanged.';

CREATE INDEX IF NOT EXISTS idx_mentors_language_details
  ON public.mentors USING GIN (language_details);

NOTIFY pgrst, 'reload schema';

COMMIT;
