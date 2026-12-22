insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000001','mentor@example.invalid'),
 ('00000000-0000-4000-8000-000000000002','student@example.invalid'),
 ('00000000-0000-4000-8000-000000000003','other@example.invalid');
insert into public.hm_profiles(id,email) select id,email from auth.users;
insert into public.hm_mentors(user_id,slug,name,role,intro,services,availability) values
 ('00000000-0000-4000-8000-000000000001','fixture','Test','Engineer','Example',
 '[{"title":"example","durationMinutes":30,"priceCents":9900,"currency":"INR"}]','[{"weekday":3,"enabled":true,"startTime":"08:00","endTime":"17:00"}]');
-- Migrate fixture mentor services to normalized table (required by review_guard for approval)
insert into public.hm_mentor_services (mentor_id, title, description, duration_minutes, price_cents, currency, format, languages, active, sort_order)
select id, 'example', '', 30, 9900, 'INR', 'online', array['en'], true, 1
from public.hm_mentors where slug='fixture'
on conflict do nothing;
update auth.users set raw_app_meta_data='{"role":"admin"}' where id='00000000-0000-4000-8000-000000000003';
insert into auth.mfa_factors values ('00000000-0000-4000-8000-000000000003','verified','totp');
