do $$ begin
 assert (select languages = '{Hindi}' and language_details = '[]'::jsonb from public.mentors where slug='fixture');
end $$;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
update public.mentors set language_details='[{"code":"hi","proficiency":"native","mode":"both"}]',review_requested_at=now() where slug='fixture';
do $$ begin
 assert (select language_details->0->>'code'='hi' and status='draft' and review_requested_at is not null from public.mentors where slug='fixture');
 begin update public.mentors set status='published'; raise exception 'self-publish'; exception when insufficient_privilege then null; end;
 begin update public.profiles set role='admin'; raise exception 'role'; exception when insufficient_privilege then null; end;
 begin perform email from public.profiles; raise exception 'email'; exception when insufficient_privilege then null; end;
 begin perform refresh_token from public.google_service_connections; raise exception 'token'; exception when insufficient_privilege then null; end;
 begin insert into storage.objects values('avatars','other/a.jpg'); raise exception 'upload'; exception when insufficient_privilege then null; end;
 insert into storage.objects values('avatars','00000000-0000-4000-8000-000000000001/a.jpg');
end $$;
set role anon;
set request.jwt.claim.sub='';
do $$ begin
 assert not exists(select from public.mentors);
 begin perform public.my_helpamart_profile(); raise exception 'anonymous profile'; exception when insufficient_privilege then null; end;
end $$;
set role service_role;
update public.mentors set status='published',published_at=now(),review_requested_at=null where slug='fixture';
insert into public.bookings(mentor_id,mentee_id,service_id,start_at,end_at,status,price_cents)
select id,'00000000-0000-4000-8000-000000000002','session',now()+interval '2 days',now()+interval '2 days 30 minutes','pending',0 from public.mentors;
do $$ begin
 begin
  insert into public.bookings(mentor_id,mentee_id,service_id,start_at,end_at,status,price_cents)
  select id,'00000000-0000-4000-8000-000000000003','session',now()+interval '2 days 10 minutes',now()+interval '2 days 40 minutes','pending',9900 from public.mentors;
  raise exception 'overlap accepted';
 exception when exclusion_violation then null; end;
 begin update public.bookings set status='confirmed'; raise exception 'missing meet'; exception when check_violation then null; end;
 update public.bookings set status='cancelled';
 insert into public.bookings(mentor_id,mentee_id,service_id,start_at,end_at,status,price_cents)
 select id,'00000000-0000-4000-8000-000000000002','session',now()+interval '2 days',now()+interval '2 days 30 minutes','pending',0 from public.mentors;
end $$;
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
do $$ begin
 assert not exists(select from public.bookings);
 update public.mentors set role='other';
 assert not found;
end $$;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ begin
 assert (select count(*)=2 from public.bookings);
 begin update public.bookings set payment_status='completed'; raise exception 'payment'; exception when insufficient_privilege then null; end;
 update public.bookings set status='confirmed';
 assert not found;
 update public.profiles set ui_language='hi',student_lang_primary='mr' where id=auth.uid();
 assert (select ui_language='hi' and student_lang_primary='mr' from public.my_helpamart_profile());
end $$;
do $$ begin
 begin perform public.reserve_helpamart_session('{}',now()); raise exception 'client reservation'; exception when insufficient_privilege then null; end;
end $$;
set role service_role;
do $$
declare
 m public.mentors%rowtype;
 payload jsonb;
 saved uuid;
begin
 select * into strict m from public.mentors where slug='fixture';
 payload := jsonb_build_object('id',gen_random_uuid(),'mentor_id',m.id,'mentee_id','00000000-0000-4000-8000-000000000002',
   'timezone','Asia/Kolkata','start_at',now()+interval '3 days','end_at',now()+interval '3 days 30 minutes',
   'session_language','hi','service_id','example','price_cents',0,'idempotency_key','same_request');
 begin
   perform public.reserve_helpamart_session(payload,m.updated_at-interval '1 second');
   raise exception 'stale availability allowed';
 exception when exclusion_violation then null; end;
 begin
   perform public.reserve_helpamart_session(payload || '{"price_cents":9900}',m.updated_at);
   raise exception 'stale price allowed';
 exception when check_violation then null; end;
 begin
   perform public.reserve_helpamart_session(payload,m.updated_at);
   raise exception 'second free pending slot';
 exception when unique_violation then null; end;
 update public.bookings set status='cancelled' where status='pending';
 saved := public.reserve_helpamart_session(payload,m.updated_at);
 assert (select session_language='hi' and payment_status='not_required' and status='pending'
    from public.bookings where id=saved);
 begin
   perform public.reserve_helpamart_session(payload || jsonb_build_object('id',gen_random_uuid()),m.updated_at);
   raise exception 'duplicate request allowed';
 exception when unique_violation then null; end;
end $$;
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
do $$ begin
 assert (select count(*)=3 from public.bookings);
 assert not (select success from public.mark_booking_completed_by_mentor((select id from public.bookings where status='pending')));
 assert not exists(select from public.my_helpamart_profile() where student_lang_primary='mr');
end $$;
set role service_role;
do $$ begin assert public.helpamart_release_ready(); end $$;
