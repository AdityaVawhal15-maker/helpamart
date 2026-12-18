-- Application-owned objects. No existing public table or auth.users trigger is modified.
-- Apply via migration runner (single transaction). Abort on any namespace collision.
set local lock_timeout = '3s';
set local statement_timeout = '30s';
create schema hm_private;
revoke all on schema hm_private from public, anon, authenticated;
grant usage on schema hm_private to anon, authenticated, service_role;

create table public.hm_languages (
  code text primary key, english text unique not null, ui boolean not null
);
insert into public.hm_languages values
  ('en','English',true),
  ('hi','Hindi',true),
  ('mr','Marathi',true),
  ('bho','Bhojpuri',false),
  ('mai','Maithili',false),
  ('bn','Bengali',true),
  ('ta','Tamil',true),
  ('te','Telugu',true),
  ('gu','Gujarati',true),
  ('pa','Punjabi',true),
  ('kn','Kannada',true),
  ('ml','Malayalam',true),
  ('or','Odia',false),
  ('as','Assamese',false),
  ('ur','Urdu',false),
  ('sa','Sanskrit',false),
  ('ks','Kashmiri',false),
  ('sd','Sindhi',false),
  ('kok','Konkani',false),
  ('mni','Manipuri (Meitei)',false),
  ('ne','Nepali',false),
  ('brx','Bodo',false),
  ('doi','Dogri',false),
  ('sat','Santali',false),
  ('mag','Magahi',false),
  ('bgc','Haryanvi',false),
  ('raj','Rajasthani',false),
  ('hne','Chhattisgarhi',false),
  ('tcy','Tulu',false),
  ('gbm','Garhwali',false),
  ('kfy','Kumaoni',false),
  ('awa','Awadhi',false),
  ('mwr','Marwari',false),
  ('bns','Bundeli',false);

create table public.hm_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT,
  avatar_url TEXT,
  ui_language text references public.hm_languages(code),
  student_lang_primary text references public.hm_languages(code),
  student_lang_additional text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.hm_mentors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.hm_profiles(id) ON DELETE CASCADE UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  intro TEXT NOT NULL DEFAULT '',
  about TEXT NOT NULL DEFAULT '',
  photo_url TEXT,
  languages TEXT[] NOT NULL DEFAULT '{"English"}',
  categories TEXT[] NOT NULL DEFAULT '{}',
  skills TEXT[] NOT NULL DEFAULT '{}',
  education TEXT[] NOT NULL DEFAULT '{}',
  companies TEXT[] NOT NULL DEFAULT '{}',
  achievements TEXT[] NOT NULL DEFAULT '{}',
  years_experience INTEGER,
  linkedin_url TEXT,
  website_url TEXT,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'paused')),
  buffer_minutes INTEGER NOT NULL DEFAULT 15,
  advance_days INTEGER NOT NULL DEFAULT 30,
  min_notice_hours INTEGER NOT NULL DEFAULT 24,
  max_bookings_per_day INTEGER NOT NULL DEFAULT 4,
  services JSONB NOT NULL DEFAULT '[]'::jsonb,
  starting_price_cents INTEGER,
  availability_preview TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  published_at TIMESTAMPTZ,
  availability JSONB NOT NULL DEFAULT '[]'::jsonb,
  profile_view_count INTEGER NOT NULL DEFAULT 0,
  language_details jsonb not null default '[{"code":"en","proficiency":"native","mode":"both"}]'::jsonb,
  review_requested_at timestamptz,
  verification_state text not null default 'draft' check (verification_state in
    ('draft','submitted','under_review','changes_requested','approved','rejected','suspended')),
  is_verified boolean not null default false,
  check ((status='published') = (verification_state='approved')),
  check (not is_verified or status='published'),
  check (advance_days between 1 and 366 and buffer_minutes >= 0 and min_notice_hours >= 0 and max_bookings_per_day > 0),
  check (jsonb_typeof(services)='array' and jsonb_typeof(availability)='array' and jsonb_typeof(language_details)='array')
);

create table public.hm_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.hm_mentors(id) ON DELETE CASCADE,
  mentee_id UUID NOT NULL REFERENCES public.hm_profiles(id) ON DELETE CASCADE,
  service_id TEXT NOT NULL,
  mentor_email TEXT,
  student_email TEXT,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','cancelled','completed')),
  payment_status TEXT NOT NULL DEFAULT 'not_required',
  price_cents INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  meet_link TEXT,
  calendar_event_id TEXT,
  calendar_status TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  service_title TEXT,
  reminder_60_sent_at TIMESTAMPTZ,
  reminder_30_sent_at TIMESTAMPTZ,
  meet_space_name TEXT,
  completed_at TIMESTAMPTZ,
  payment_provider TEXT DEFAULT 'cashfree',
  cashfree_order_id TEXT UNIQUE,
  paid_at TIMESTAMPTZ,
  idempotency_key TEXT,
  session_language text references public.hm_languages(code),
  cashfree_payment_id text unique,
  meet_claim uuid,
  meet_claimed_at timestamptz,
  check (end_at > start_at and price_cents >= 0),
  check (payment_status in ('not_required','pending','completed','failed','refunded')),
  check (status <> 'confirmed' or (meet_link is not null and
    ((price_cents=0 and payment_status='not_required') or (price_cents>0 and payment_status='completed'))))
);

create table public.hm_google_service_connections (
  key TEXT PRIMARY KEY,
  provider TEXT NOT NULL DEFAULT 'google',
  account_email TEXT,
  refresh_token TEXT,
  access_token TEXT,
  expiry TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'disconnected',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

create table public.hm_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.hm_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

create table public.hm_community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES public.hm_profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  likes_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

create table public.hm_community_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.hm_community_posts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.hm_profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

create table public.hm_community_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.hm_community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.hm_profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  unique(post_id,user_id)
);

create table public.hm_profile_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.hm_mentors(id) ON DELETE CASCADE,
  visitor_id UUID,
  visitor_name TEXT,
  visitor_avatar_url TEXT,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

create table public.hm_udaan_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
  email TEXT NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone TEXT CHECK (phone IS NULL OR char_length(phone) BETWEEN 7 AND 20),
  journey TEXT NOT NULL CHECK (char_length(journey) BETWEEN 2 AND 100),
  custom_goal TEXT CHECK (custom_goal IS NULL OR char_length(custom_goal) <= 1000),
  experience_level TEXT CHECK (experience_level IS NULL OR char_length(experience_level) <= 100),
  communication_preference TEXT CHECK (communication_preference IS NULL OR char_length(communication_preference) <= 100),
  availability_preference TEXT CHECK (availability_preference IS NULL OR char_length(availability_preference) <= 100),
  amount_cents INTEGER NOT NULL DEFAULT 14900 CHECK (amount_cents = 14900),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
  enrollment_status TEXT NOT NULL DEFAULT 'pending' CHECK (enrollment_status IN ('pending', 'active', 'completed', 'cancelled')),
  payment_provider TEXT NOT NULL DEFAULT 'cashfree',
  cashfree_order_id TEXT UNIQUE,
  cashfree_payment_id TEXT,
  mentor_id UUID REFERENCES public.hm_mentors(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  check (ends_at is null or starts_at is null or ends_at>starts_at)
);


create table public.hm_review_history (
 id uuid primary key default gen_random_uuid(),
 mentor_id uuid not null references public.hm_mentors,
 actor_id uuid not null, action text not null, previous_state text not null, next_state text not null,
 note text check(length(note)<=3000), created_at timestamptz not null default now()
);
create index hm_history_by_mentor on public.hm_review_history(mentor_id,created_at desc);
create index hm_queue on public.hm_mentors(verification_state,updated_at);
create index hm_directory on public.hm_mentors(status,published_at desc);
create index hm_student on public.hm_bookings(mentee_id,start_at);
create index hm_calendar on public.hm_bookings(mentor_id,status,start_at);
create unique index hm_repeat on public.hm_bookings(mentee_id,idempotency_key) where status<>'cancelled';
create unique index hm_free on public.hm_bookings(mentor_id) where price_cents=0 and status<>'cancelled';
create index hm_inbox on public.hm_notifications(user_id,created_at desc);
create index hm_posts on public.hm_community_posts(author_id);
create index hm_threads on public.hm_community_replies(post_id);
create index hm_authors on public.hm_community_replies(author_id);
create index hm_likes on public.hm_community_likes(user_id);
create index hm_views on public.hm_profile_views(mentor_id,viewed_at desc);
create index hm_enrolled on public.hm_udaan_enrollments(user_id);
create index hm_assigned on public.hm_udaan_enrollments(mentor_id);
create index hm_primary_lang on public.hm_profiles(student_lang_primary);
create index hm_ui_lang on public.hm_profiles(ui_language);
create index hm_booked_lang on public.hm_bookings(session_language);
do $$
declare t text;
begin
 foreach t in array array['hm_languages','hm_profiles','hm_mentors','hm_bookings','hm_notifications',
  'hm_google_service_connections','hm_review_history','hm_udaan_enrollments','hm_profile_views',
  'hm_community_posts','hm_community_replies','hm_community_likes'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select,insert,update on public.%I to service_role',t);
 end loop;
end $$;
revoke update on public.hm_review_history from service_role;
grant select on public.hm_languages,public.hm_mentors,public.hm_community_posts,public.hm_community_replies to anon,authenticated;
create policy catalogue on public.hm_languages for select using(true);
create policy directory on public.hm_mentors for select using(status='published' or user_id=(select auth.uid()));
create policy application on public.hm_mentors for insert to authenticated with check(user_id=(select auth.uid()));
create policy edit on public.hm_mentors for update to authenticated using(user_id=(select auth.uid()))
 with check(user_id=(select auth.uid()));
grant insert(user_id,slug,name,role,company,location,intro,about,photo_url,languages,language_details,categories,
 skills,education,companies,years_experience,linkedin_url,website_url,timezone,services,availability,updated_at,
 starting_price_cents,availability_preview,review_requested_at),
 update(name,role,company,location,intro,about,photo_url,languages,language_details,categories,skills,
 education,companies,years_experience,linkedin_url,website_url,timezone,services,availability,updated_at,
 starting_price_cents,availability_preview,review_requested_at) on public.hm_mentors to authenticated;

grant select(id,full_name,avatar_url) on public.hm_profiles to anon,authenticated;
grant update(full_name,avatar_url,updated_at,ui_language,student_lang_primary,student_lang_additional) on public.hm_profiles to authenticated;
create function hm_private.is_mentee(person uuid) returns boolean language sql security definer stable set search_path='' as $$
 select exists(select from public.hm_bookings b join public.hm_mentors m on m.id=b.mentor_id
 where b.mentee_id=person and m.user_id=auth.uid())
$$;
revoke all on function hm_private.is_mentee(uuid) from public;
grant execute on function hm_private.is_mentee(uuid) to anon,authenticated;
create policy attribution on public.hm_profiles for select to anon,authenticated using(
 id=(select auth.uid()) or exists(select from public.hm_community_posts where author_id=hm_profiles.id)
 or exists(select from public.hm_community_replies where author_id=hm_profiles.id)
 or hm_private.is_mentee(id));
create policy own_details on public.hm_profiles for update to authenticated using(id=(select auth.uid()));
grant select(id,mentor_id,mentee_id,service_id,service_title,start_at,end_at,timezone,status,
 payment_status,price_cents,currency,meet_link,session_language,created_at,updated_at,completed_at),
 update(status,updated_at) on public.hm_bookings to authenticated;
create policy participants on public.hm_bookings for select to authenticated using(
 mentee_id=(select auth.uid()) or mentor_id in(select id from public.hm_mentors where user_id=(select auth.uid())));
create policy cancel on public.hm_bookings for update to authenticated
 using(mentee_id=(select auth.uid()) and status='confirmed' and start_at>now())
 with check(mentee_id=(select auth.uid()) and status='cancelled');
grant select,update(read) on public.hm_notifications to authenticated;
create policy recipient on public.hm_notifications for select to authenticated using(user_id=(select auth.uid()));
create policy mark_read on public.hm_notifications for update to authenticated using(user_id=(select auth.uid()));
grant select on public.hm_profile_views to authenticated;
create policy analytics on public.hm_profile_views for select to authenticated using(
 mentor_id in(select id from public.hm_mentors where user_id=(select auth.uid())));
grant insert(author_id,title,body,category),update(title,body,category,updated_at),delete on public.hm_community_posts to authenticated;
grant insert(author_id,post_id,body),update(body,updated_at),delete on public.hm_community_replies to authenticated;
grant select,insert(post_id,user_id),delete on public.hm_community_likes to authenticated;
create policy likes on public.hm_community_likes to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
do $$ declare t text;
begin
 foreach t in array array['hm_community_posts','hm_community_replies'] loop
  execute format('create policy read on public.%I for select using(true)',t);
  execute format('create policy post on public.%I for insert to authenticated with check(author_id=(select auth.uid()))',t);
  execute format('create policy edit on public.%I for update to authenticated using(author_id=(select auth.uid()))',t);
  execute format('create policy remove on public.%I for delete to authenticated using(author_id=(select auth.uid()))',t);
 end loop;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('avatars','avatars',true,4194304,array['image/jpeg']),
 ('mentor-credentials','mentor-credentials',false,5242880,array['image/jpeg','image/png','application/pdf']);
create policy hm_own_upload on storage.objects for insert to authenticated with check(
 bucket_id in ('avatars','mentor-credentials') and split_part(name,'/',1)=(select auth.uid())::text
 and name ~ '^[a-f0-9-]+/[a-f0-9-]+[.](jpg|png|pdf)$'
 and (bucket_id='avatars' or exists(select from public.hm_mentors m where m.user_id=(select auth.uid())
 and m.verification_state in ('draft','changes_requested'))));
create policy hm_own_file on storage.objects for select to authenticated using(
 bucket_id in ('avatars','mentor-credentials') and split_part(name,'/',1)=(select auth.uid())::text);
-- Never publish payment, provider, or document columns through realtime.
alter publication supabase_realtime add table public.hm_notifications,public.hm_profile_views;
do $$ begin
 if current_setting('server_version_num')::integer>=150000 then
  execute 'alter publication supabase_realtime add table public.hm_bookings(id,mentor_id,mentee_id,start_at,end_at,status)';
 end if;
end $$;


create function hm_private.profile() returns setof public.hm_profiles language plpgsql security definer set search_path='' as $$
begin
 insert into public.hm_profiles(id,email,full_name,avatar_url)
 select id,email,left(coalesce(raw_user_meta_data->>'full_name',raw_user_meta_data->>'name',''),150),
 raw_user_meta_data->>'avatar_url' from auth.users where id=auth.uid()
 on conflict(id) do update set email=excluded.email where hm_profiles.email is distinct from excluded.email;
 return query select * from public.hm_profiles where id=auth.uid();
end $$;
create function public.my_helpamart_profile() returns setof public.hm_profiles language sql set search_path='' as $$
 select * from hm_private.profile()
$$;
revoke all on function hm_private.profile(),public.my_helpamart_profile() from public,anon;
grant execute on function hm_private.profile(),public.my_helpamart_profile() to authenticated;

create function hm_private.preferences() returns trigger language plpgsql set search_path='' as $$
begin
 if (new.ui_language is not null and not exists(select from public.hm_languages where code=new.ui_language and ui))
 or cardinality(new.student_lang_additional)<>(select count(*) from public.hm_languages
 where code=any(new.student_lang_additional) and code is distinct from new.student_lang_primary)
 then raise exception 'Invalid language preferences' using errcode='23514'; end if;
 new.updated_at:=clock_timestamp();
 return new;
end $$;
create trigger preferences before insert or update on public.hm_profiles for each row execute function hm_private.preferences();

create function hm_private.review_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' and new.profile_view_count<>old.profile_view_count then return new; end if;
 if current_user='authenticated' then
  if new.verification_state not in ('draft','changes_requested','approved') then
    raise exception 'Application locked' using errcode='42501';
  end if;
  if new.review_requested_at is not null and (tg_op='INSERT' or new.review_requested_at is distinct from old.review_requested_at) then
    if new.verification_state='approved' then raise exception 'Already approved' using errcode='42501'; end if;
    new.review_requested_at:=clock_timestamp();
    new.verification_state:='submitted';
  end if;
 end if;
 if not exists(select from pg_catalog.pg_timezone_names where name=new.timezone)
 or cardinality(new.languages)<>jsonb_array_length(new.language_details)
 or cardinality(new.languages)<>(select count(distinct l.code) from jsonb_array_elements(new.language_details) with ordinality a(v,n)
 join public.hm_languages l on l.code=v->>'code' and l.english=new.languages[n]
 where v->>'proficiency' in ('native','professional','conversational','basic') and v->>'mode' in ('spoken','written','both'))
 then raise exception 'Invalid timezone or language details' using errcode='23514'; end if;
 if new.verification_state in ('submitted','under_review','approved') and
  (trim(new.name)='' or trim(new.role)='' or trim(new.intro)='' or cardinality(new.languages)=0
   or not exists(select from jsonb_array_elements(new.services) v where length(trim(v->>'title'))>0
    and (v->>'durationMinutes')::integer between 15 and 180 and coalesce(v->>'active','true')='true')
   or not exists(select from jsonb_array_elements(new.availability) v where v->>'enabled'='true'
    and (v->>'weekday')::integer between 0 and 6 and (v->>'startTime')::time < (v->>'endTime')::time))
 then raise exception 'Incomplete application' using errcode='23514'; end if;
 new.updated_at:=clock_timestamp();
 return new;
end $$;
create trigger enforce_mentor_review before insert or update on public.hm_mentors for each row execute function hm_private.review_guard();

create function hm_private.likes() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.hm_community_posts set likes_count=likes_count+case when tg_op='INSERT' then 1 else -1 end
 where id=coalesce(new.post_id,old.post_id);
 return null;
end $$;
create trigger count_likes after insert or delete on public.hm_community_likes for each row execute function hm_private.likes();
revoke all on function hm_private.preferences(),hm_private.review_guard(),hm_private.likes() from public,anon,authenticated;
notify pgrst,'reload schema';
