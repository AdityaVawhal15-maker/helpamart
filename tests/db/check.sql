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
insert into public.hm_bookings(mentor_id,mentee_id,service_id,start_at,end_at,status,price_cents,service_price_cents,cashfree_order_id)
select id,'00000000-0000-4000-8000-000000000002',(select id::text from public.hm_mentor_services where active and mentor_id=hm_mentors.id limit 1),now()+interval '2 days',now()+interval '2 days 30 minutes','reserved',9900,9900,gen_random_uuid()::text from public.hm_mentors;
do $$ begin
 begin
  insert into public.hm_bookings(mentor_id,mentee_id,service_id,start_at,end_at,status,price_cents,service_price_cents,cashfree_order_id)
  select id,'00000000-0000-4000-8000-000000000003',(select id::text from public.hm_mentor_services where active and mentor_id=hm_mentors.id limit 1),now()+interval '2 days 10 minutes',now()+interval '2 days 40 minutes','reserved',9900,9900,gen_random_uuid()::text from public.hm_mentors;
  raise exception 'overlap accepted';
 exception when exclusion_violation then null; end;
 begin update public.hm_bookings set status='confirmed'; raise exception 'missing meet'; exception when check_violation then null; end;
 update public.hm_bookings set status='cancelled';
insert into public.hm_bookings(mentor_id,mentee_id,service_id,start_at,end_at,status,price_cents,service_price_cents,cashfree_order_id)
  select id,'00000000-0000-4000-8000-000000000002',(select id::text from public.hm_mentor_services where active and mentor_id=hm_mentors.id limit 1),now()+interval '2 days',now()+interval '2 days 30 minutes','reserved',9900,9900,gen_random_uuid()::text from public.hm_mentors;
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
    svc_id uuid;
    payload jsonb;
    saved uuid;
    saved2 uuid;
    saved_neg uuid;
begin
  select * into strict m from public.hm_mentors where slug='fixture';
  select id into strict svc_id from public.hm_mentor_services where mentor_id=m.id and active=true limit 1;
  assert public.hm_operations_ready();
  payload := jsonb_build_object('id',gen_random_uuid(),'mentor_id',m.id,'mentee_id','00000000-0000-4000-8000-000000000002',
    'timezone','Asia/Kolkata','start_at',now()+interval '3 days','end_at',now()+interval '3 days 30 minutes',
    'cashfree_order_id','BOOK-'||gen_random_uuid(),'session_language','hi','service_id',svc_id::text,'price_cents',9900,'idempotency_key','same_request');
  begin
    perform public.reserve_helpamart_session(payload,m.updated_at-interval '1 second');
    raise exception 'stale availability allowed';
  exception when exclusion_violation then null; end;
   -- Client-submitted price is ignored; authoritative service price is used instead.
  saved_neg := public.reserve_helpamart_session(payload || jsonb_build_object('cashfree_order_id','BOOK-'||gen_random_uuid(),'id',gen_random_uuid(),'idempotency_key','negative_price','price_cents',-1,'start_at',now()+interval '4 days','end_at',now()+interval '4 days 30 minutes'),m.updated_at);
  assert (select price_cents=9900 and service_price_cents=9900 from public.hm_bookings where id=saved_neg);
  -- Authoritative pricing: client-submitted price is ignored, service price is used
  saved2 := public.reserve_helpamart_session(payload || jsonb_build_object('id',gen_random_uuid(),'price_cents',1),m.updated_at);
  assert (select price_cents=9900 and service_price_cents=9900 from public.hm_bookings where id=saved2);
  update public.hm_bookings set status='cancelled',payment_status='failed' where status='reserved';
  saved := public.reserve_helpamart_session(payload || jsonb_build_object('id',gen_random_uuid(),'cashfree_order_id','BOOK-'||gen_random_uuid()),m.updated_at);
  assert (select session_language='hi' and payment_status='pending' and status='reserved'
     from public.hm_bookings where id=saved);
  begin
    perform public.reserve_helpamart_session(payload || jsonb_build_object('id',gen_random_uuid(),'cashfree_order_id','BOOK-'||gen_random_uuid()),m.updated_at);
    raise exception 'duplicate request allowed';
  exception when unique_violation then null; end;
end $$;
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
do $$ begin
  assert (select count(*)=5 from public.hm_bookings);
 assert not (select success from public.mark_booking_completed_by_mentor((select id from public.hm_bookings where status='reserved')));
 assert not exists(select from public.my_helpamart_profile() where student_lang_primary='mr');
end $$;
set role service_role;
do $$
begin
  assert to_regprocedure('public.reserve_helpamart_session(jsonb,timestamp with time zone)') is not null, 'reserve function missing';
  assert to_regprocedure('public.my_helpamart_profile()') is not null, 'profile function missing';
  assert not has_function_privilege('authenticated','public.reserve_helpamart_session(jsonb,timestamptz)','execute'), 'authenticated can execute reserve';
  assert not has_column_privilege('authenticated','public.hm_bookings','payment_status','update'), 'authenticated can update payment_status';
  assert not has_column_privilege('authenticated','public.hm_google_service_connections','refresh_token','select'), 'authenticated can select refresh_token';
  assert not has_column_privilege('anon','public.hm_profiles','email','select'), 'anon can select email';
  assert not has_column_privilege('authenticated','public.hm_profiles','email','update'), 'authenticated can update email';
  assert (select count(*) = 2 from pg_trigger where tgenabled in ('O','A') and
    ((tgrelid='public.hm_bookings'::regclass and tgname='guard_mentor_reservation')
      or (tgrelid='public.hm_mentors'::regclass and tgname='enforce_mentor_review'))), 'triggers missing';
  assert (select count(*) = 14 from pg_class where relnamespace='public'::regnamespace
    and relrowsecurity and relname in (
      'hm_mentors','hm_profiles','hm_bookings','hm_notifications','hm_mentor_services',
      'hm_payment_orders','hm_payment_attempts','hm_payment_events','hm_refunds',
      'hm_financial_ledger','hm_mentor_earnings','hm_payouts','hm_payout_items','hm_admin_audit_logs')), 'RLS tables missing';
end $$;

do $$
declare c int; missing text;
begin
  select string_agg(t||'.'||n, ', ') into missing from (
    select t,n from (values
      ('hm_mentors','language_details'), ('hm_mentors','review_requested_at'),
      ('hm_mentors','archived_at'), ('hm_mentors','price_min_cents'),
      ('hm_mentors','price_max_cents'), ('hm_profiles','ui_language'),
      ('hm_profiles','student_lang_primary'), ('hm_profiles','student_lang_additional'),
      ('hm_bookings','session_language'), ('hm_bookings','meet_space_name'),
      ('hm_bookings','meet_claim'), ('hm_bookings','meet_claimed_at'),
      ('hm_bookings','service_price_cents'), ('hm_mentor_services','id'),
      ('hm_mentor_services','price_cents'), ('hm_payment_orders','id'),
      ('hm_payment_orders','amount_cents'), ('hm_financial_ledger','id')
    ) as expected(t,n)
    left join information_schema.columns c on c.table_schema='public'
      and c.table_name=t and c.column_name=n
    where c.column_name is null
  ) s;
  assert missing is null, format('missing columns: %s', missing);
end $$;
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
 update public.hm_bookings set status='payment_pending' where status='reserved' and idempotency_key='same_request';
 update public.hm_bookings set status='paid_pending_meeting',payment_status='completed',cashfree_payment_id='fixture-payment' where status='payment_pending';
 assert (select count(*)=1 from public.hm_financial_ledger);
 update public.hm_bookings set status='confirmed',meet_link='https://meet.google.com/abc-defg-hij'
  where status='paid_pending_meeting' returning * into strict b;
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
  assert not found; exception when insufficient_privilege then null; end;
 begin update public.hm_bookings set status='pending' where status='confirmed';
  assert not found; exception when insufficient_privilege or check_violation then null; end;
 begin update public.hm_bookings set price_cents=100 where status='confirmed';
  raise exception 'student changed price'; exception when insufficient_privilege then null; end;
 begin perform * from public.hm_udaan_enrollments; raise exception 'Udaan leak'; exception when insufficient_privilege then null; end;
 update public.hm_bookings set status='cancelled' where status='confirmed'; assert not found;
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
 -- Careers RLS: departments readable, draft jobs hidden, applications/events/emails/resumes denied
 assert (select count(*)=10 from public.hm_career_departments);
 assert (select count(*)=0 from public.hm_career_jobs);
 begin perform * from public.hm_career_applications; raise exception 'anon career apps'; exception when insufficient_privilege then null; end;
 begin perform * from public.hm_career_application_events; raise exception 'anon career events'; exception when insufficient_privilege then null; end;
 begin perform * from public.hm_career_email_queue; raise exception 'anon career email queue'; exception when insufficient_privilege then null; end;
 assert not exists(select from storage.objects where bucket_id='career-resumes');
end $$;
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ begin
 assert (select count(*)=10 from public.hm_career_departments);
 assert (select count(*)=0 from public.hm_career_jobs);
 begin perform * from public.hm_career_applications; raise exception 'auth career apps'; exception when insufficient_privilege then null; end;
 begin perform * from public.hm_career_email_queue; raise exception 'auth career email queue'; exception when insufficient_privilege then null; end;
end $$;
set role service_role;
do $$ declare j uuid; a1 uuid; begin
 assert public.hm_careers_ready();
 assert (select count(*)=22 and bool_and(status='draft') from public.hm_career_jobs);
 select id into strict j from public.hm_career_jobs where slug='frontend-developer-intern';
 insert into public.hm_career_applications(
  application_ref,job_id,job_slug,job_title,department_name,idempotency_key,
  full_name,email,email_normalized,city,education_status,relevant_skills,availability,
  why_helpamart,role_question_prompt,role_question_answer,
  resume_object_path,resume_original_name,resume_size_bytes,resume_sha256,
  unpaid_acknowledged,privacy_acknowledged
 ) values (
  'HM-INT-2026-TEST1',j,'frontend-developer-intern','Frontend Developer Intern','Engineering & Technology','idem-test-1',
  'Test Applicant','  Applicant@Example.INVALID  ','','Pune','Undergraduate','React, TS','15 hrs/week',
  'I care about mentorship.','Prompt','Answer',
  'quarantined/test1.pdf','resume.pdf',1024,repeat('a',64),true,true
 ) returning id into a1;
 assert (select email='Applicant@Example.INVALID' and email_normalized='applicant@example.invalid' from public.hm_career_applications where id=a1);
 begin
  insert into public.hm_career_applications(
   application_ref,job_id,job_slug,job_title,department_name,idempotency_key,
   full_name,email,email_normalized,city,education_status,relevant_skills,availability,
   why_helpamart,role_question_prompt,role_question_answer,
   resume_object_path,resume_original_name,resume_size_bytes,resume_sha256,
   unpaid_acknowledged,privacy_acknowledged
  ) values (
   'HM-INT-2026-TEST2',j,'frontend-developer-intern','Frontend Developer Intern','Engineering & Technology','idem-test-2',
   'Test Applicant','applicant@example.invalid','','Pune','Undergraduate','React, TS','15 hrs/week',
   'Duplicate.','Prompt','Answer',
   'quarantined/test2.pdf','resume2.pdf',1024,repeat('b',64),true,true
  );
  raise exception 'duplicate active application allowed';
 exception when unique_violation then null; end;
end $$;
