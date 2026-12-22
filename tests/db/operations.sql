set role service_role;
do $$ declare first_job uuid; next_job uuid; admin uuid:='00000000-0000-4000-8000-000000000003';begin
  assert public.hm_take_request('example',1);
  assert not public.hm_take_request('example',1);
  assert exists(select from public.hm_deliveries where audience='admin');
  assert exists(select from public.hm_events where kind='booking.rescheduled');
  select id into strict first_job from public.hm_claim_delivery();
  select id into strict next_job from public.hm_claim_delivery();
  assert first_job<>next_job;
  assert not public.hm_manage(gen_random_uuid(),admin,'notify','hello');
  assert public.hm_manage(admin,admin,'notify','hello');
  begin
   insert into public.hm_review_history(mentor_id,actor_id,action,previous_state,next_state)
   select id,user_id,'note','approved','approved' from public.hm_mentors where slug='fixture';
   raise exception 'invalid admin accepted';
  exception when insufficient_privilege then null; end;
end $$;
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
do $$ begin
 begin perform * from public.hm_deliveries; raise exception 'delivery disclosure';exception when insufficient_privilege then null;end;
 begin perform public.hm_take_request('test',25);raise exception 'spoof rate';exception when insufficient_privilege then null;end;
 insert into public.hm_moderation(reporter,post_id,reason) select auth.uid(),id,'review' from public.hm_community_posts;
 insert into public.hm_exceptions(mentor_id,starts_at,ends_at) select id,now()+interval '12 days',now()+interval '13 days' from public.hm_mentors where slug='fixture';
end $$;
set role service_role;
do $$ begin
 assert (select public.hm_moderate(id,'00000000-0000-4000-8000-000000000003','hidden') from public.hm_moderation);
 begin
  insert into public.hm_bookings(mentor_id,mentee_id,service_id,start_at,end_at,price_cents,service_price_cents,cashfree_order_id)
  select id,'00000000-0000-4000-8000-000000000002',(select id::text from public.hm_mentor_services where active and mentor_id=hm_mentors.id limit 1),now()+interval '12 days',now()+interval '12 days 30 minutes',9900,9900,gen_random_uuid()::text from public.hm_mentors where slug='fixture';
  raise exception 'exception ignored';
 exception when exclusion_violation then null; end;
end $$;
set role anon;
set request.jwt.claim.sub='';
do $$ begin
 assert not exists(select from public.hm_community_posts);
 assert not exists(select from public.hm_community_replies);
end $$;
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
savepoint edited;
update public.hm_mentors set company='Changed' where slug='fixture';
do $$ begin
 assert (select verification_state='submitted' and not is_verified and status='draft' from public.hm_mentors where slug='fixture');
end $$;
set role anon;
do $$ begin assert not exists(select from public.hm_mentor_services); end $$;
rollback to edited;
do $$ begin assert (select status='published' from public.hm_mentors where slug='fixture');end $$;
reset role;
update auth.users set banned_until=now()+interval '1 day' where id='00000000-0000-4000-8000-000000000001';
set role authenticated;
do $$ begin
 assert not exists(select from public.hm_mentors);
 begin perform public.my_helpamart_profile(); raise exception 'banned'; exception when insufficient_privilege then null;end;
end $$;
