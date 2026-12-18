set local lock_timeout='3s';
set local statement_timeout='30s';

-- Only the API can call this after verifying Auth, administrative role and MFA.
create function public.hm_review(application uuid,revision timestamptz,actor uuid,decision text,memo text)
returns boolean language plpgsql set search_path='' as $$
declare m public.hm_mentors; destination text;
begin
 select * into m from public.hm_mentors where id=application and updated_at=revision and user_id<>actor for update;
 if not found then return false; end if;
 destination:=case
  when decision='start' and m.verification_state='submitted' then 'under_review'
  when decision in ('approve','changes_requested','reject') and m.verification_state in ('submitted','under_review') then
    case decision when 'approve' then 'approved' when 'reject' then 'rejected' else 'changes_requested' end
  when decision='suspend' and m.verification_state='approved' then 'suspended'
  when decision='reactivate' and m.verification_state='suspended' then 'approved'
  when decision='note' and length(trim(memo))>0 then m.verification_state end;
 if destination is null then return false; end if;
 insert into public.hm_review_history(mentor_id,actor_id,action,previous_state,next_state,note)
 values(application,actor,decision,m.verification_state,destination,memo);
 if decision='note' then return true; end if;
 update public.hm_mentors set verification_state=destination,
  status=case destination when 'approved' then 'published' when 'suspended' then 'paused' else 'draft' end,
  published_at=case when destination='approved' then now() else published_at end,
  is_verified=destination='approved',review_requested_at=case when decision='start' then review_requested_at end
 where id=application;
 insert into public.hm_notifications(user_id,title,message,link) values(m.user_id,'Mentor verification',
  'Your application status is '||replace(destination,'_',' ')||'.',
  case when destination='changes_requested' then '/become-a-mentor' else '/mentor-dashboard' end);
 return true;
end $$;
revoke all on function public.hm_review(uuid,timestamptz,uuid,text,text) from public,anon,authenticated;
grant execute on function public.hm_review(uuid,timestamptz,uuid,text,text) to service_role;

create function hm_private.record_view(slug_in text) returns table(success boolean,error_message text)
language plpgsql security definer set search_path='' as $$
declare m public.hm_mentors;
begin
 select * into m from public.hm_mentors where slug=slug_in and status='published' for update;
 if not found or m.user_id=auth.uid() then return query select false,'Unavailable'; return; end if;
 if not exists(select from public.hm_profile_views where mentor_id=m.id and visitor_id=auth.uid()
  and viewed_at>now()-interval '1 day') then
  insert into public.hm_profile_views(mentor_id,visitor_id,visitor_name,visitor_avatar_url)
   select m.id,id,full_name,avatar_url from public.hm_profiles where id=auth.uid();
  if found then update public.hm_mentors set profile_view_count=profile_view_count+1 where id=m.id; end if;
 end if;
 return query select true,null::text;
end $$;
create function public.record_mentor_profile_view(p_mentor_slug text) returns table(success boolean,error_message text)
 language sql set search_path='' as $$select * from hm_private.record_view(p_mentor_slug)$$;
create function hm_private.complete_session(bid uuid) returns table(success boolean,error_message text)
language plpgsql security definer set search_path='' as $$
begin
 update public.hm_bookings set status='completed',completed_at=now(),updated_at=now()
 where id=bid and status='confirmed' and end_at<=now() and payment_status in ('completed','not_required')
 and mentor_id in(select id from public.hm_mentors where user_id=auth.uid());
 if found then return query select true,null::text; else return query select false,'Session cannot be completed'; end if;
end $$;
create function public.mark_booking_completed_by_mentor(p_booking_id uuid) returns table(success boolean,error_message text)
 language sql set search_path='' as $$select * from hm_private.complete_session(p_booking_id)$$;
revoke all on function hm_private.record_view(text),public.record_mentor_profile_view(text),
 hm_private.complete_session(uuid),public.mark_booking_completed_by_mentor(uuid) from public,anon;
grant execute on function hm_private.record_view(text),public.record_mentor_profile_view(text),
 hm_private.complete_session(uuid),public.mark_booking_completed_by_mentor(uuid) to authenticated;

create function hm_private.change_notice() returns trigger language plpgsql security definer set search_path='' as $$
declare msg text;
begin
 if new.status='cancelled' and old.status<>'cancelled' then msg:='Session cancelled';
 elsif new.start_at<>old.start_at then msg:='Session moved to '||to_char(new.start_at at time zone 'UTC','YYYY-MM-DD HH24:MI')||' UTC';
 else return null; end if;
 insert into public.hm_notifications(user_id,title,message,link)
 select user_id,'Booking update',msg,'/mentor-dashboard/bookings' from public.hm_mentors where id=new.mentor_id
 union all select new.mentee_id,'Booking update',msg,'/dashboard/bookings';
 return null;
end $$;
revoke all on function hm_private.change_notice() from public,anon,authenticated;
create trigger schedule_notice after update of status,start_at on public.hm_bookings for each row execute function hm_private.change_notice();

create function public.hm_reschedule(booking uuid,student uuid,revision timestamptz,mentor_revision timestamptz,
 new_start timestamptz,new_end timestamptz) returns boolean language plpgsql set search_path='' as $$
begin
 perform from public.hm_mentors where id=(select mentor_id from public.hm_bookings where id=booking)
  and updated_at=mentor_revision and status='published' for update;
 if not found then return false; end if;
 update public.hm_bookings set start_at=new_start,end_at=new_end,updated_at=clock_timestamp(),
  reminder_60_sent_at=null,reminder_30_sent_at=null
 where id=booking and mentee_id=student and status='confirmed' and start_at>now() and start_at<>new_start
  and updated_at=revision and end_at-start_at=new_end-new_start;
 return found;
end $$;
revoke all on function public.hm_reschedule(uuid,uuid,timestamptz,timestamptz,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.hm_reschedule(uuid,uuid,timestamptz,timestamptz,timestamptz,timestamptz) to service_role;
-- This lock serializes reservations per mentor. The SELECT after acquiring the lock
-- sees the prior winner at PostgREST's default READ COMMITTED isolation.
CREATE FUNCTION hm_private.guard_mentor_reservation() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE config public.hm_mentors%ROWTYPE;
DECLARE day_start timestamptz;
DECLARE gap interval;
BEGIN
  NEW.updated_at:=clock_timestamp();
  IF TG_OP='UPDATE' AND OLD.status IN ('cancelled','completed') AND NEW.status<>OLD.status THEN
    RAISE EXCEPTION 'Terminal booking' USING ERRCODE='23514';
  END IF;
  IF NEW.status NOT IN ('pending','confirmed') THEN RETURN NEW; END IF;
  IF NEW.status='confirmed' AND (NEW.meet_link IS NULL OR NEW.meet_link !~ '^https://meet[.]google[.]com/[a-z]{3}-[a-z]{4}-[a-z]{3}$') THEN
    RAISE EXCEPTION 'A confirmed booking requires a meeting' USING ERRCODE='23514';
  END IF;
  IF TG_OP='UPDATE' AND OLD.status IN ('pending','confirmed')
      AND (OLD.mentor_id,OLD.start_at,OLD.end_at) IS NOT DISTINCT FROM (NEW.mentor_id,NEW.start_at,NEW.end_at)
      THEN RETURN NEW; END IF;
  IF NEW.idempotency_key IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.mentee_id::text || NEW.idempotency_key,0));
    IF EXISTS (SELECT FROM public.hm_bookings b WHERE b.mentee_id=NEW.mentee_id
      AND b.idempotency_key=NEW.idempotency_key AND b.id<>NEW.id AND b.status<>'cancelled')
    THEN RAISE EXCEPTION 'Duplicate confirmation' USING ERRCODE='23505'; END IF;
  END IF;
  SELECT * INTO STRICT config FROM public.hm_mentors WHERE id=NEW.mentor_id FOR UPDATE;
  IF config.status <> 'published' OR NEW.start_at <= now() OR NEW.end_at <= NEW.start_at THEN
    RAISE EXCEPTION 'Invalid reservation' USING ERRCODE='23514';
  END IF;
  gap := make_interval(mins=>greatest(config.buffer_minutes,0));
  day_start := date_trunc('day', NEW.start_at, config.timezone);
  IF EXISTS (SELECT FROM public.hm_bookings b WHERE b.mentor_id=NEW.mentor_id AND b.id<>NEW.id
    AND b.status IN ('pending','confirmed') AND b.start_at<NEW.end_at+gap AND b.end_at>NEW.start_at-gap)
    OR (SELECT count(*) FROM public.hm_bookings b WHERE b.mentor_id=NEW.mentor_id AND b.id<>NEW.id
      AND b.status IN ('pending','confirmed','completed') AND b.start_at>=day_start
      AND b.start_at<((day_start AT TIME ZONE config.timezone + interval '1 day') AT TIME ZONE config.timezone)) >= config.max_bookings_per_day
  THEN RAISE EXCEPTION 'Slot unavailable' USING ERRCODE='23P01'; END IF;
  IF NEW.price_cents=0 AND EXISTS (SELECT FROM public.hm_bookings b WHERE b.mentor_id=NEW.mentor_id
    AND b.id<>NEW.id AND (b.status IN ('confirmed','completed') OR (b.status='pending' AND b.price_cents=0)))
  THEN RAISE EXCEPTION 'Complimentary session unavailable' USING ERRCODE='23505'; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION hm_private.guard_mentor_reservation() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_mentor_reservation BEFORE INSERT OR UPDATE OF status,mentor_id,start_at,end_at
ON public.hm_bookings FOR EACH ROW EXECUTE FUNCTION hm_private.guard_mentor_reservation();
-- Compare the exact mentor revision validated by the API under the reservation lock.
CREATE FUNCTION public.reserve_helpamart_session(payload jsonb, mentor_revision timestamptz)
RETURNS uuid LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE b public.hm_bookings%ROWTYPE;
BEGIN
  b := jsonb_populate_record(null::public.hm_bookings, payload);
  PERFORM FROM public.hm_mentors WHERE id=b.mentor_id AND updated_at=mentor_revision AND status='published' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Availability changed' USING ERRCODE='23P01'; END IF;
  IF NOT EXISTS (SELECT FROM public.hm_mentors m JOIN public.hm_languages l ON l.english=ANY(m.languages)
    WHERE m.id=b.mentor_id AND m.user_id<>b.mentee_id AND l.code=b.session_language)
  THEN RAISE EXCEPTION 'Invalid participant or language' USING ERRCODE='23514'; END IF;
  IF b.price_cents IS DISTINCT FROM (CASE WHEN EXISTS (
    SELECT FROM public.hm_bookings WHERE mentor_id=b.mentor_id AND status IN ('confirmed','completed')
  ) THEN 9900 ELSE 0 END) THEN RAISE EXCEPTION 'Price changed' USING ERRCODE='23514'; END IF;
  INSERT INTO public.hm_bookings (id,mentor_id,mentee_id,mentor_email,student_email,service_title,service_id,
    start_at,end_at,timezone,status,currency,price_cents,session_language,idempotency_key,cashfree_order_id,payment_provider,payment_status)
  VALUES (b.id,b.mentor_id,b.mentee_id,b.mentor_email,b.student_email,b.service_title,b.service_id,
    b.start_at,b.end_at,b.timezone,'pending','INR',b.price_cents,b.session_language,b.idempotency_key,b.cashfree_order_id,
    CASE WHEN b.price_cents=0 THEN 'none' ELSE 'cashfree' END, CASE WHEN b.price_cents=0 THEN 'not_required' ELSE 'pending' END);
  RETURN b.id;
END $$;
REVOKE ALL ON FUNCTION public.reserve_helpamart_session(jsonb,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_helpamart_session(jsonb,timestamptz) TO service_role;
-- A build can query this boolean without fetching application data or token rows.
CREATE FUNCTION public.helpamart_release_ready()
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$
 SELECT to_regprocedure('public.reserve_helpamart_session(jsonb,timestamp with time zone)') IS NOT NULL
   AND to_regprocedure('public.my_helpamart_profile()') IS NOT NULL
   AND NOT has_function_privilege('authenticated','public.reserve_helpamart_session(jsonb,timestamptz)','execute')
   AND NOT has_column_privilege('authenticated','public.hm_bookings','payment_status','update')
   AND NOT has_column_privilege('authenticated','public.hm_google_service_connections','refresh_token','select')
   AND NOT has_column_privilege('anon','public.hm_profiles','email','select')
   AND NOT has_column_privilege('authenticated','public.hm_profiles','email','update')
   AND (SELECT count(*)=2 FROM pg_trigger WHERE tgenabled IN ('O','A') AND
     ((tgrelid='public.hm_bookings'::regclass AND tgname='guard_mentor_reservation')
       OR (tgrelid='public.hm_mentors'::regclass AND tgname='enforce_mentor_review')))
   AND (SELECT count(*)=4 FROM pg_class WHERE relnamespace='public'::regnamespace
     AND relname IN ('hm_mentors','hm_profiles','hm_bookings','hm_notifications') AND relrowsecurity)
   AND (SELECT count(*)=9 FROM information_schema.columns c JOIN (VALUES
     ('hm_mentors','language_details','jsonb'), ('hm_mentors','review_requested_at','timestamptz'),
     ('hm_profiles','ui_language','text'), ('hm_profiles','student_lang_primary','text'), ('hm_profiles','student_lang_additional','_text'),
     ('hm_bookings','session_language','text'), ('hm_bookings','meet_space_name','text'),
     ('hm_bookings','meet_claim','uuid'), ('hm_bookings','meet_claimed_at','timestamptz')
   ) AS expected(t,n,kind) ON c.table_name=t AND c.column_name=n AND c.udt_name=kind WHERE c.table_schema='public')
$$;
REVOKE ALL ON FUNCTION public.helpamart_release_ready() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.helpamart_release_ready() TO service_role;
NOTIFY pgrst, 'reload schema';
