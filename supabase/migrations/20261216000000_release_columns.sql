-- Additive reconciliation for projects that missed the Meet and language migrations.
-- Check existing column types first. No data updates, drops or table-wide validation.
SET LOCAL lock_timeout = '3s';
ALTER TABLE public.mentors
  ADD COLUMN IF NOT EXISTS language_details jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS review_requested_at timestamptz;
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS ui_language text DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS student_lang_primary text,
  ADD COLUMN IF NOT EXISTS student_lang_additional text[] DEFAULT '{}';
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS meet_space_name text,
  ADD COLUMN IF NOT EXISTS session_language text,
  ADD COLUMN IF NOT EXISTS meet_claim uuid,
  ADD COLUMN IF NOT EXISTS meet_claimed_at timestamptz;
NOTIFY pgrst, 'reload schema';
