set role authenticated;
set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
update public.hm_mentors set languages='{Hindi}',language_details='[{"code":"hi","proficiency":"native","mode":"both"}]',review_requested_at=now() where slug='fixture';
do $$ begin
 assert (select language_details->0->>'code'='hi' and status='draft' and review_requested_at is not null from public.hm_mentors where slug='fixture');
 begin update public.hm_mentors set status='published'; raise exception 'self-publish'; exception when insufficient_privilege then null; end;
 begin update public.hm_profiles set email='admin'; raise exception 'role'; exception when insufficient_privilege then null; end;
 begin perform email from public.hm_profiles; raise exception 'email'; exception when insufficient_privilege then null; end;
 begin perform refresh_token from public.hm_google_service_connections; raise exception 'token'; exception when insufficient_privilege then null; end;
 begin insert into storage.objects values('avatars','other/a.jpg'); raise exception 'upload'; exception when insufficient_privilege then null; end;
 insert into storage.objects values('avatars','00000000-0000-4000-8000-000000000001/a.jpg');
end $$;
set role anon;
set request.jwt.claim.sub='';
set request.jwt.claim.sub='';
do $$ begin
 assert not exists(select from public.hm_mentors);
 begin perform public.my_helpamart_profile(); raise exception 'anonymous profile'; exception when insufficient_privilege then null; end;
end $$;
set role service_role;
do $$ declare actor uuid:='00000000-0000-4000-8000-000000000003';begin
 assert not (select public.hm_review(id,updated_at,user_id,'approve',null) from public.hm_mentors);
 assert (select public.hm_review(id,updated_at,actor,'start','internal') from public.hm_mentors);
 assert (select public.hm_review(id,updated_at,actor,'approve',null) from public.hm_mentors);
 assert (select public.hm_review(id,updated_at,actor,'suspend',null) from public.hm_mentors);
 assert (select public.hm_review(id,updated_at,actor,'reactivate',null) from public.hm_mentors);
 assert (select is_verified and status='published' from public.hm_mentors);
end $$;
insert into public.hm_bookings(mentor_id,mentee_id,service_id,start_at,end_at,status,price_cents)
select id,'00000000-0000-4000-8000-000000000002','session',now()+interval '2 days',now()+interval '2 days 30 minutes','pending',0 from public.hm_mentors;
do $$ begin
 begin
  insert into public.hm_bookings(mentor_id,mentee_id,service_id,start_at,end_at,status,price_cents)
  select id,'00000000-0000-4000-8000-000000000003','session',now()+interval '2 days 10 minutes',now()+interval '2 days 40 minutes','pending',9900 from public.hm_mentors;
  raise exception 'overlap accepted';
 exception when exclusion_violation then null; end;
 begin update public.hm_bookings set status='confirmed'; raise exception 'missing meet'; exception when check_violation then null; end;
 update public.hm_bookings set status='cancelled';
 insert into public.hm_bookings(mentor_id,mentee_id,service_id,start_at,end_at,status,price_cents)
 select id,'00000000-0000-4000-8000-000000000002','session',now()+interval '2 days',now()+interval '2 days 30 minutes','pending',0 from public.hm_mentors;
end $$;
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
do $$ begin
 assert not exists(select from public.hm_bookings);
 update public.hm_mentors set role='other';
 assert not found;
end $$;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ begin
 assert (select count(*)=2 from public.hm_bookings);
 begin update public.hm_bookings set payment_status='completed'; raise exception 'payment'; exception when insufficient_privilege then null; end;
 update public.hm_bookings set status='confirmed';
 assert not found;
 update public.hm_profiles set ui_language='hi',student_lang_primary='mr' where id=auth.uid();
 assert (select ui_language='hi' and student_lang_primary='mr' from public.my_helpamart_profile());
end $$;
do $$ begin
 begin perform public.reserve_helpamart_session('{}',now()); raise exception 'client reservation'; exception when insufficient_privilege then null; end;
end $$;
set role service_role;
do $$
declare
 m public.hm_mentors%rowtype;
 payload jsonb;
 saved uuid;
begin
 select * into strict m from public.hm_mentors where slug='fixture';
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
 update public.hm_bookings set status='cancelled' where status='pending';
 saved := public.reserve_helpamart_session(payload,m.updated_at);
 assert (select session_language='hi' and payment_status='not_required' and status='pending'
    from public.hm_bookings where id=saved);
 begin
   perform public.reserve_helpamart_session(payload || jsonb_build_object('id',gen_random_uuid()),m.updated_at);
   raise exception 'duplicate request allowed';
 exception when unique_violation then null; end;
end $$;
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
do $$ begin
 assert (select count(*)=3 from public.hm_bookings);
 assert not (select success from public.mark_booking_completed_by_mentor((select id from public.hm_bookings where status='pending')));
 assert not exists(select from public.my_helpamart_profile() where student_lang_primary='mr');
end $$;
set role service_role;
do $$ begin assert public.helpamart_release_ready(); end $$;
-- Student capabilities, invalid values, private storage, cross-account and audit checks.
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ declare pid uuid; begin
 assert (select count(*)=1 from public.my_helpamart_profile());
 assert (select count(*)=1 from public.my_helpamart_profile());
 assert not exists(select from storage.objects);
 begin perform * from public.hm_review_history; raise exception 'review leak'; exception when insufficient_privilege then null; end;
 begin perform cashfree_order_id from public.hm_bookings; raise exception 'payment leak'; exception when insufficient_privilege then null; end;
 begin update public.hm_profiles set ui_language='bho'; raise exception 'UI language'; exception when check_violation then null; end;
 begin update public.hm_profiles set student_lang_additional='{mr}'; raise exception 'duplicate'; exception when check_violation then null; end;
 begin update public.hm_mentors set is_verified=true; raise exception 'badge'; exception when insufficient_privilege then null; end;
 insert into public.hm_community_posts(author_id,category,title,body) values(auth.uid(),'Test','Test','Example') returning id into pid;
 insert into public.hm_community_replies(post_id,author_id,body) values(pid,auth.uid(),'Reply');
 insert into public.hm_community_likes(post_id,user_id) values(pid,auth.uid());
 assert (select likes_count=1 from public.hm_community_posts where id=pid);
 delete from public.hm_community_likes where post_id=pid;
 assert (select likes_count=0 from public.hm_community_posts where id=pid);
 assert (select success from public.record_mentor_profile_view('fixture'));
 assert (select success from public.record_mentor_profile_view('fixture'));
 assert (select profile_view_count=1 from public.hm_mentors);
end $$;

set role service_role;
do $$ declare b public.hm_bookings; rev timestamptz;
begin
 update public.hm_bookings set status='confirmed',meet_link='https://meet.google.com/abc-defg-hij'
  where status='pending' returning * into strict b;
 select updated_at into rev from public.hm_mentors where id=b.mentor_id;
 assert not public.hm_reschedule(b.id,gen_random_uuid(),b.updated_at,rev,b.start_at+interval '1 hour',b.end_at+interval '1 hour');
 assert public.hm_reschedule(b.id,b.mentee_id,b.updated_at,rev,b.start_at+interval '1 hour',b.end_at+interval '1 hour');
 assert not public.hm_reschedule(b.id,b.mentee_id,b.updated_at,rev,b.start_at+interval '2 hours',b.end_at+interval '2 hours');
 assert (select count(*)=2 from public.hm_notifications where message like 'Session moved%');
 insert into public.hm_udaan_enrollments(full_name,email,journey,user_id) values('Test Student','test@example.invalid','Test',b.mentee_id);
end $$;
-- Test the participant access paths with a confirmed future fixture.
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
do $$ begin
 assert (select count(*)=1 from public.hm_bookings where status='confirmed');
 update public.hm_bookings set status='cancelled' where status='confirmed';
 assert not found;
 assert not (select success from public.mark_booking_completed_by_mentor((select id from public.hm_bookings where status='confirmed')));
end $$;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
do $$ begin
 update public.hm_bookings set status='cancelled' where status='confirmed';
 assert not found;
end $$;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ begin
 begin update public.hm_bookings set status='completed' where status='confirmed';
  raise exception 'student completed session'; exception when insufficient_privilege then null; end;
 begin update public.hm_bookings set status='pending' where status='confirmed';
  raise exception 'student reversed confirmation'; exception when insufficient_privilege or check_violation then null; end;
 begin update public.hm_bookings set price_cents=100 where status='confirmed';
  raise exception 'student changed price'; exception when insufficient_privilege then null; end;
 begin perform * from public.hm_udaan_enrollments; raise exception 'Udaan leak'; exception when insufficient_privilege then null; end;
 update public.hm_bookings set status='cancelled' where status='confirmed'; assert found;
 update public.hm_bookings set status='confirmed' where status='cancelled'; assert not found;
 assert (select count(*)=1 from public.hm_notifications where message like 'Session moved%');
 insert into public.hm_mentors(user_id,slug,name,role,intro,services,availability)
 select auth.uid(),'second','Test','Engineer','Example',services,availability from public.hm_mentors where slug='fixture';
 insert into storage.objects values('mentor-credentials',auth.uid()::text||'/aa.pdf');
 begin update public.hm_mentors set language_details='[]' where slug='second'; raise exception 'language mismatch'; exception when check_violation then null; end;
 update public.hm_mentors set review_requested_at=now() where slug='second';
 begin update public.hm_mentors set name='Changed' where slug='second'; raise exception 'during review'; exception when insufficient_privilege then null; end;
end $$;
set role service_role;
do $$ begin
 assert (select public.hm_review(id,updated_at,'00000000-0000-4000-8000-000000000003','changes_requested','internal') from public.hm_mentors where slug='second');
end $$;
set role authenticated;
update public.hm_mentors set review_requested_at=now() where slug='second';
set role service_role;
do $$ begin
 assert (select public.hm_review(id,updated_at,'00000000-0000-4000-8000-000000000003','reject','internal') from public.hm_mentors where slug='second');
end $$;
set role anon;
set request.jwt.claim.sub='';
do $$ begin
 assert not exists(select from storage.objects where bucket_id='mentor-credentials');
 assert (select count(*)=1 from public.hm_mentors);
 assert (select count(*)=1 from public.hm_community_posts);
end $$;
