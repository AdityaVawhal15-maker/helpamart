-- Requires the multilingual expansion. Run in a transaction after checking live grants,
-- duplicate active slots and the backup. No backfill of existing profiles or bookings.
SET LOCAL lock_timeout = '3s';
-- Public community and mentor joins use only these three columns. Keep private
-- preferences behind an owner-only function with no caller-supplied user id.
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT (id,full_name,avatar_url) ON public.profiles TO anon,authenticated;
GRANT UPDATE (full_name,avatar_url,updated_at,ui_language,student_lang_primary,student_lang_additional)
  ON public.profiles TO authenticated;
CREATE OR REPLACE FUNCTION public.my_helpamart_profile()
RETURNS TABLE(full_name text, avatar_url text, ui_language text, student_lang_primary text, student_lang_additional text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.full_name,p.avatar_url,p.ui_language,p.student_lang_primary,p.student_lang_additional
  FROM public.profiles p WHERE p.id = auth.uid()
$$;
REVOKE ALL ON FUNCTION public.my_helpamart_profile() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_helpamart_profile() TO authenticated;
REVOKE ALL ON public.google_service_connections, public.calendar_connections FROM PUBLIC,anon,authenticated;
REVOKE INSERT, DELETE ON public.udaan_enrollments FROM PUBLIC,anon,authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.notifications FROM PUBLIC,anon,authenticated;
GRANT UPDATE (read,updated_at) ON public.notifications TO authenticated;
REVOKE DELETE ON public.mentors FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.enforce_mentor_review() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('anon','authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.status <> 'draft' OR NEW.published_at IS NOT NULL OR NEW.profile_view_count <> 0 THEN
        RAISE EXCEPTION 'Administrator review required' USING ERRCODE='42501';
      END IF;
    ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.published_at IS DISTINCT FROM OLD.published_at
      OR NEW.id IS DISTINCT FROM OLD.id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Administrator review required' USING ERRCODE='42501';
    END IF;
    IF NEW.review_requested_at IS NOT NULL THEN
      IF NEW.status <> 'draft' THEN RAISE EXCEPTION 'Only drafts can request review'; END IF;
      NEW.review_requested_at := now();
    END IF;
    NEW.updated_at := clock_timestamp();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER enforce_mentor_review BEFORE INSERT OR UPDATE ON public.mentors
FOR EACH ROW EXECUTE FUNCTION public.enforce_mentor_review();

-- Private owner folders for writes. Existing public avatar URLs stay readable.
CREATE POLICY avatars_owner_write ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (bucket_id <> 'avatars' OR (split_part(name,'/',1) = auth.uid()::text AND name LIKE '%.jpg'));
CREATE POLICY avatars_owner_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
USING (bucket_id <> 'avatars' OR split_part(name,'/',1) = auth.uid()::text)
WITH CHECK (bucket_id <> 'avatars' OR split_part(name,'/',1) = auth.uid()::text);

-- A participant can read a booking, but all financial changes go through the server.
-- Preserve the existing direct student cancellation path.
REVOKE INSERT,UPDATE,DELETE ON public.bookings FROM PUBLIC,anon,authenticated;
GRANT UPDATE (status,updated_at) ON public.bookings TO authenticated;
CREATE POLICY student_cancel_only ON public.bookings AS RESTRICTIVE FOR UPDATE TO authenticated
USING (mentee_id=auth.uid() AND status='confirmed' AND start_at>now())
WITH CHECK (mentee_id=auth.uid() AND status='cancelled');

-- This lock serializes reservations per mentor. The SELECT after acquiring the lock
-- sees the prior winner at PostgREST's default READ COMMITTED isolation.
CREATE OR REPLACE FUNCTION public.guard_mentor_reservation() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE config public.mentors%ROWTYPE;
DECLARE day_start timestamptz;
DECLARE gap interval;
BEGIN
  IF NEW.status NOT IN ('pending','confirmed') THEN RETURN NEW; END IF;
  IF NEW.status='confirmed' AND (NEW.meet_link IS NULL OR NEW.meet_link !~ '^https://meet[.]google[.]com/[a-z]{3}-[a-z]{4}-[a-z]{3}$') THEN
    RAISE EXCEPTION 'A confirmed booking requires a meeting' USING ERRCODE='23514';
  END IF;
  IF TG_OP='UPDATE' AND OLD.status IN ('pending','confirmed')
      AND (OLD.mentor_id,OLD.start_at,OLD.end_at) IS NOT DISTINCT FROM (NEW.mentor_id,NEW.start_at,NEW.end_at)
      THEN RETURN NEW; END IF;
  IF NEW.idempotency_key IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.mentee_id::text || NEW.idempotency_key,0));
    IF EXISTS (SELECT FROM public.bookings b WHERE b.mentee_id=NEW.mentee_id
      AND b.idempotency_key=NEW.idempotency_key AND b.id<>NEW.id AND b.status<>'cancelled')
    THEN RAISE EXCEPTION 'Duplicate confirmation' USING ERRCODE='23505'; END IF;
  END IF;
  SELECT * INTO STRICT config FROM public.mentors WHERE id=NEW.mentor_id FOR UPDATE;
  IF config.status <> 'published' OR NEW.start_at <= now() OR NEW.end_at <= NEW.start_at THEN
    RAISE EXCEPTION 'Invalid reservation' USING ERRCODE='23514';
  END IF;
  gap := make_interval(mins=>greatest(config.buffer_minutes,0));
  day_start := date_trunc('day', NEW.start_at, config.timezone);
  IF EXISTS (SELECT FROM public.bookings b WHERE b.mentor_id=NEW.mentor_id AND b.id<>NEW.id
    AND b.status IN ('pending','confirmed') AND b.start_at<NEW.end_at+gap AND b.end_at>NEW.start_at-gap)
    OR (SELECT count(*) FROM public.bookings b WHERE b.mentor_id=NEW.mentor_id AND b.id<>NEW.id
      AND b.status IN ('pending','confirmed','completed') AND b.start_at>=day_start
      AND b.start_at<((day_start AT TIME ZONE config.timezone + interval '1 day') AT TIME ZONE config.timezone)) >= config.max_bookings_per_day
  THEN RAISE EXCEPTION 'Slot unavailable' USING ERRCODE='23P01'; END IF;
  IF NEW.price_cents=0 AND EXISTS (SELECT FROM public.bookings b WHERE b.mentor_id=NEW.mentor_id
    AND b.id<>NEW.id AND (b.status IN ('confirmed','completed') OR (b.status='pending' AND b.price_cents=0)))
  THEN RAISE EXCEPTION 'Complimentary session unavailable' USING ERRCODE='23505'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_mentor_reservation BEFORE INSERT OR UPDATE OF status,mentor_id,start_at,end_at
ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.guard_mentor_reservation();
-- Compare the exact mentor revision validated by the API under the reservation lock.
CREATE OR REPLACE FUNCTION public.reserve_helpamart_session(payload jsonb, mentor_revision timestamptz)
RETURNS uuid LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE b public.bookings%ROWTYPE;
BEGIN
  b := jsonb_populate_record(null::public.bookings, payload);
  PERFORM FROM public.mentors WHERE id=b.mentor_id AND updated_at=mentor_revision AND status='published' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Availability changed' USING ERRCODE='23P01'; END IF;
  IF b.price_cents IS DISTINCT FROM (CASE WHEN EXISTS (
    SELECT FROM public.bookings WHERE mentor_id=b.mentor_id AND status IN ('confirmed','completed')
  ) THEN 9900 ELSE 0 END) THEN RAISE EXCEPTION 'Price changed' USING ERRCODE='23514'; END IF;
  INSERT INTO public.bookings (id,mentor_id,mentee_id,mentor_email,student_email,service_title,service_id,
    start_at,end_at,timezone,status,currency,price_cents,session_language,idempotency_key,cashfree_order_id,payment_provider,payment_status)
  VALUES (b.id,b.mentor_id,b.mentee_id,b.mentor_email,b.student_email,b.service_title,b.service_id,
    b.start_at,b.end_at,b.timezone,'pending','INR',b.price_cents,b.session_language,b.idempotency_key,b.cashfree_order_id,
    CASE WHEN b.price_cents=0 THEN 'none' ELSE 'cashfree' END, CASE WHEN b.price_cents=0 THEN 'not_required' ELSE 'pending' END);
  RETURN b.id;
END $$;
REVOKE ALL ON FUNCTION public.reserve_helpamart_session(jsonb,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_helpamart_session(jsonb,timestamptz) TO service_role;
-- A build can query this boolean without fetching application data or token rows.
CREATE OR REPLACE FUNCTION public.helpamart_release_ready()
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$
 SELECT to_regprocedure('public.reserve_helpamart_session(jsonb,timestamp with time zone)') IS NOT NULL
   AND to_regprocedure('public.my_helpamart_profile()') IS NOT NULL
   AND NOT has_function_privilege('authenticated','public.reserve_helpamart_session(jsonb,timestamptz)','execute')
   AND NOT has_column_privilege('authenticated','public.bookings','payment_status','update')
   AND NOT has_column_privilege('authenticated','public.google_service_connections','refresh_token','select')
   AND NOT has_column_privilege('anon','public.profiles','email','select')
   AND NOT has_column_privilege('authenticated','public.profiles','role','update')
   AND (SELECT count(*)=2 FROM pg_trigger WHERE tgenabled IN ('O','A') AND
     ((tgrelid='public.bookings'::regclass AND tgname='guard_mentor_reservation')
       OR (tgrelid='public.mentors'::regclass AND tgname='enforce_mentor_review')))
   AND (SELECT count(*)=4 FROM pg_class WHERE relnamespace='public'::regnamespace
     AND relname IN ('mentors','profiles','bookings','notifications') AND relrowsecurity)
   AND (SELECT count(*)=9 FROM information_schema.columns c JOIN (VALUES
     ('mentors','language_details','jsonb'), ('mentors','review_requested_at','timestamptz'),
     ('profiles','ui_language','text'), ('profiles','student_lang_primary','text'), ('profiles','student_lang_additional','_text'),
     ('bookings','session_language','text'), ('bookings','meet_space_name','text'),
     ('bookings','meet_claim','uuid'), ('bookings','meet_claimed_at','timestamptz')
   ) AS expected(t,n,kind) ON c.table_name=t AND c.column_name=n AND c.udt_name=kind WHERE c.table_schema='public')
$$;
REVOKE ALL ON FUNCTION public.helpamart_release_ready() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.helpamart_release_ready() TO service_role;
NOTIFY pgrst, 'reload schema';
