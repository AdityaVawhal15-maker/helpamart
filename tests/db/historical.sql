-- Run on the original two migrations in a disposable second database.
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000001','owner@example.invalid'),
 ('00000000-0000-4000-8000-000000000002','student@example.invalid');
insert into public.hm_profiles(id,email) select id,email from auth.users;
insert into public.hm_mentors(user_id,slug,name,role,intro,verification_state,status,is_verified,services,availability)
values('00000000-0000-4000-8000-000000000001','historic','Example','Example','Example','approved','published',true,
 '[{"title":"Paid","durationMinutes":30,"priceCents":12345,"currency":"INR"}]',
 '[{"weekday":2,"enabled":true,"startTime":"09:00","endTime":"12:00"}]');
insert into public.hm_bookings(mentor_id,mentee_id,service_id,start_at,end_at,status,price_cents,payment_status,meet_link)
select id,'00000000-0000-4000-8000-000000000002','old',now()+interval '5 days',now()+interval '5 days 30 minutes',
 'confirmed',0,'not_required','https://meet.google.com/abc-defg-hij' from public.hm_mentors;
create table fixture_before as select to_jsonb(b) as original from public.hm_bookings b;
