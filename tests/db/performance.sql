-- Only inside the private test cluster. Avoid invalidating measured data on future runs.
insert into auth.users(id) select gen_random_uuid() from generate_series(1,5000);
insert into public.hm_profiles(id) select id from auth.users on conflict do nothing;
insert into public.hm_mentors(user_id,slug,name,role,intro,verification_state,status,services,availability,published_at)
select p.id,p.id::text,'Sample','Advisor','Sample','draft','draft',m.services,m.availability,now()-row_number() over() * interval '1 minute'
from public.hm_profiles p cross join public.hm_mentors m where m.slug='fixture' and p.email is null;
update public.hm_mentors set verification_state='approved',status='published',is_verified=true
 where name='Sample' and verification_state='draft';
analyze public.hm_mentors;
analyze public.hm_notifications;
set role anon;
explain(analyze,buffers) select id,slug,name from public.hm_mentors where status='published' order by published_at desc limit 20;
