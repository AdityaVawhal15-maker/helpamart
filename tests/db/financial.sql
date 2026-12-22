-- Disposable cluster only. Test the API role and RLS rather than the owner alone.
set role anon;
do $$ begin
 assert (select count(*)=1 from public.hm_mentor_services);
 assert not has_any_column_privilege(current_user,'public.hm_financial_ledger','select');
end $$;
savepoint visibility;
reset role;
update public.hm_mentors set archived_at=now() where slug='fixture';
set role anon;
do $$ begin
 assert not exists(select from public.hm_mentors);
 assert not exists(select from public.hm_mentor_services);
end $$;
rollback to visibility;
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ begin
 begin perform * from public.hm_financial_ledger; raise exception 'ledger leak'; exception when insufficient_privilege then null; end;
 assert not has_function_privilege(current_user,'hm_private.guard_mentor_reservation()','execute');
end $$;
set role service_role;
do $$ declare b public.hm_bookings; begin
 assert public.helpamart_release_ready() and public.hm_operations_ready();
 assert not has_table_privilege(current_user,'public.hm_payouts','insert,update,delete');
 assert not has_table_privilege(current_user,'public.hm_payout_items','insert,update,delete');
 assert not has_table_privilege(current_user,'public.hm_financial_ledger','insert,update,delete');
 select * into strict b from public.hm_bookings where status='confirmed';
 assert b.price_cents>0 and b.service_price_cents=b.price_cents and b.expires_at is null;
 begin update public.hm_bookings set service_price_cents=1 where id=b.id;
  raise exception 'snapshot changed'; exception when check_violation then null; end;
 begin update public.hm_bookings set status='expired' where id=b.id;
  raise exception 'paid hold expired'; exception when check_violation then null; end;
 update public.hm_bookings set status='payment_pending' where status='reserved';
 assert exists(select from public.hm_bookings where status='payment_pending' and expires_at is not null);
 begin
  update public.hm_bookings set payment_status='completed',status='paid_pending_meeting',
    cashfree_payment_id=b.cashfree_payment_id where status='payment_pending';
  raise exception 'duplicate payment'; exception when unique_violation then null;
 end;
 update public.hm_bookings set status='expired',payment_status='failed' where status='payment_pending';
 assert found;
 assert (select count(*)=1 from public.hm_financial_ledger);
 update public.hm_bookings set status='refund_pending' where id=b.id;
 update public.hm_bookings set status='cancelled',payment_status='refunded' where id=b.id and payment_status='completed';
 assert found;
 update public.hm_bookings set status='cancelled',payment_status='refunded' where id=b.id and payment_status='completed';
 assert not found;
 assert (select count(*)=1 and sum(amount_cents)=b.price_cents from public.hm_refunds);
 assert (select count(*)=2 and sum(case when entry_type='refund' then -amount_cents else amount_cents end)=0 from public.hm_financial_ledger);
 assert (select count(*)=2 from public.hm_payment_events);
end $$;
reset role;
do $$ declare b public.hm_bookings; begin
 select * into strict b from public.hm_bookings where status='expired';
 begin
   insert into public.hm_bookings(mentor_id,mentee_id,service_id,start_at,end_at,price_cents,is_historical_complimentary,cashfree_order_id)
    values(b.mentor_id,b.mentee_id,b.service_id,now()+interval '8 days',now()+interval '8 days 30 min',0,true,'zero-fixture');
   raise exception 'forged historical flag'; exception when check_violation then null;
 end;
 begin
   insert into public.hm_bookings(mentor_id,mentee_id,service_id,start_at,end_at,price_cents,service_price_cents,cashfree_order_id)
    values(b.mentor_id,b.mentee_id,b.service_id,now()+interval '9 days',now()+interval '9 days 30 min',1,1,'cheap-fixture');
   raise exception 'arbitrary price'; exception when check_violation then null;
 end;
end $$;
