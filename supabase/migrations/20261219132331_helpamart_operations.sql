-- Expand the two verified helpa migrations. Rehearse with the target grants and a recovery point.
set local lock_timeout='2s';
set local statement_timeout='30s';

create table public.hm_events (
 id uuid primary key default gen_random_uuid(), subject_id uuid not null, actor_id uuid,
 kind text not null check(length(kind) between 1 and 80),
 details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
 dedupe text unique, created_at timestamptz not null default now()
);
create index hm_event_history on public.hm_events(subject_id,created_at desc);
create index hm_event_kind on public.hm_events(kind,created_at desc);
create table public.hm_deliveries (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references public.hm_events,
 recipient uuid references public.hm_profiles, audience text not null check(audience in ('account','admin')),
 state text not null default 'queued' check(state in ('queued','sending','sent','dead','uncertain')),
 attempts int not null default 0 check(attempts between 0 and 5),
 due_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check((audience='account')=(recipient is not null))
);
create unique index hm_delivery_once on public.hm_deliveries(event_id,coalesce(recipient,'00000000-0000-0000-0000-000000000000'::uuid));
create index hm_delivery_next on public.hm_deliveries(due_at) where state='queued';
create index hm_delivery_recipient on public.hm_deliveries(recipient);
create table public.hm_limits(
 scope text primary key, started_at timestamptz not null default now(), hits int not null check(hits>0)
);
create table public.hm_exceptions(
 id uuid primary key default gen_random_uuid(),mentor_id uuid not null references public.hm_mentors on delete cascade,
 starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at),
 unique(mentor_id,starts_at,ends_at)
);
create table public.hm_moderation(
 id uuid primary key default gen_random_uuid(), post_id uuid references public.hm_community_posts on delete set null,
 reply_id uuid references public.hm_community_replies on delete set null,
 reporter uuid references public.hm_profiles on delete set null, reason text not null check(length(trim(reason)) between 1 and 500),
 state text not null default 'open' check(state in ('open','hidden','dismissed')), created_at timestamptz not null default now(),
 check(num_nonnulls(post_id,reply_id)<=1)
);
create index hm_report_post on public.hm_moderation(post_id);
create index hm_report_reply on public.hm_moderation(reply_id);
create index hm_reporter on public.hm_moderation(reporter);
create index hm_report_queue on public.hm_moderation(state,created_at);
alter table public.hm_community_posts add column hidden boolean not null default false;
alter table public.hm_community_replies add column hidden boolean not null default false;
alter table public.hm_bookings add column expires_at timestamptz;
alter table public.hm_google_service_connections add column authorized_at timestamptz;
create index hm_pending_expiry on public.hm_bookings(expires_at) where status='pending';
create index hm_feed on public.hm_community_posts(created_at desc) where not hidden;
create index hm_recent_sessions on public.hm_bookings(created_at desc);
create index hm_directory_languages on public.hm_mentors using gin(languages) where status='published';
create index hm_active_enrollments on public.hm_udaan_enrollments(email,ends_at) where enrollment_status='active';

do $$ declare t text; begin
 foreach t in array array['hm_events','hm_deliveries','hm_limits','hm_exceptions','hm_moderation'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select,insert,update on public.%I to service_role',t);
 end loop;
end $$;
revoke update on public.hm_events from service_role;
grant select,insert(mentor_id,starts_at,ends_at),delete on public.hm_exceptions to authenticated;
create policy own_absences on public.hm_exceptions to authenticated using(
 mentor_id in(select id from public.hm_mentors where user_id=(select auth.uid())));
grant insert(post_id,reply_id,reporter,reason) on public.hm_moderation to authenticated;
create policy file_report on public.hm_moderation for insert to authenticated with check(
 reporter=(select auth.uid()) and num_nonnulls(post_id,reply_id)=1);
alter policy read on public.hm_community_posts using(not hidden);
alter policy read on public.hm_community_replies using(not hidden and exists(
 select from public.hm_community_posts p where p.id=post_id and not p.hidden));
create function hm_private.active() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auth.users u where u.id=auth.uid() and u.deleted_at is null
  and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now()))
$$;
revoke all on function hm_private.active() from public,anon;
grant execute on function hm_private.active() to authenticated;
do $$ declare t text; begin
 foreach t in array array['hm_profiles','hm_mentors','hm_bookings','hm_community_posts','hm_community_likes',
  'hm_community_replies','hm_notifications','hm_profile_views','hm_moderation','hm_exceptions'] loop
  execute format('create policy active_account on public.%I as restrictive to authenticated using((select hm_private.active())) with check((select hm_private.active()))',t);
 end loop;
end $$;
create policy hm_active_storage on storage.objects as restrictive to authenticated using(
 bucket_id not in ('mentor-credentials','avatars') or (select hm_private.active()));
create function hm_private.staff(actor uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auth.users u where u.id=actor and u.email_confirmed_at is not null and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<now()) and u.raw_app_meta_data->>'role' in ('admin','super_admin')
 and exists(select from auth.mfa_factors f where f.user_id=u.id and f.status='verified' and f.factor_type='totp'))
$$;
revoke all on function hm_private.staff(uuid) from public,anon,authenticated;
grant usage on schema hm_private to service_role;
grant execute on function hm_private.staff(uuid) to service_role;
create function hm_private.protect_review() returns trigger language plpgsql set search_path='' as $$
begin
 if not hm_private.staff(new.actor_id) or exists(select from public.hm_mentors where id=new.mentor_id and user_id=new.actor_id)
 then raise exception 'Reviewer ineligible' using errcode='42501'; end if;
 return new;
end $$;
create trigger verify_reviewer before insert on public.hm_review_history for each row execute function hm_private.protect_review();

-- The existing review guard runs first. Material changes remove publication in the same write.
create function hm_private.rereview() returns trigger language plpgsql set search_path='' as $$
begin
 if current_user='authenticated' and old.verification_state='approved' and
  (new.name,new.role,new.company,new.education,new.companies,new.years_experience,new.linkedin_url,new.website_url,new.photo_url,
   new.categories,new.skills,new.language_details,new.intro,new.about) is distinct from
  (old.name,old.role,old.company,old.education,old.companies,old.years_experience,old.linkedin_url,old.website_url,old.photo_url,
   old.categories,old.skills,old.language_details,old.intro,old.about)
 then
  new.verification_state:='submitted'; new.status:='draft'; new.is_verified:=false;
  new.review_requested_at:=clock_timestamp();
 end if;
 return new;
end $$;
create trigger material_change before update on public.hm_mentors for each row execute function hm_private.rereview();

create function public.hm_take_request(bucket text, ceiling int) returns boolean language plpgsql set search_path='' as $$
declare total integer;
begin
 if length(bucket)>128 or ceiling not between 1 and 300 then return false; end if;
 insert into public.hm_limits as l(scope,hits) values(bucket,1)
 on conflict(scope) do update set
  hits=case when l.started_at<=now()-interval '1 minute' then 1 else l.hits+1 end,
  started_at=case when l.started_at<=now()-interval '1 minute' then now() else l.started_at end
 returning hits into total;
 return total<=ceiling;
end $$;

create function hm_private.booking_checks() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
  new.expires_at:=now()+interval '20 minutes';
  if new.status is null then new.status:='reserved'; end if;
 end if;
 if tg_op='UPDATE' and old.status<>new.status then
  if old.status in ('cancelled','completed','expired') then
   raise exception 'Terminal booking' using errcode='23514';
  end if;
  if not
   ((old.status='reserved' and new.status in ('payment_pending','expired','cancelled')) or
    (old.status='pending' and new.status in ('payment_pending','confirmed','cancelled','expired')) or
    (old.status='payment_pending' and new.status in ('paid_pending_meeting','cancelled')) or
    (old.status='paid_pending_meeting' and new.status in ('confirmed','cancelled','expired')) or
    (old.status='confirmed' and new.status in ('completed','cancelled','refund_pending')) or
    (old.status='refund_pending' and new.status in ('cancelled')))
  then raise exception 'Invalid booking transition: % -> %', old.status, new.status using errcode='23514'; end if;
 end if;
 if new.status='confirmed' and not exists(select from public.hm_mentors where id=new.mentor_id and status='published') then
  raise exception 'Mentor no longer active' using errcode='23514';
 end if;
 if new.status in ('reserved','pending','payment_pending','paid_pending_meeting','confirmed') and exists(select from public.hm_exceptions e where
  e.mentor_id=new.mentor_id and e.starts_at<new.end_at and e.ends_at>new.start_at) then
  raise exception 'Mentor unavailable' using errcode='23P01';
 end if;
 if new.status not in ('reserved','payment_pending') or new.payment_status='completed' then new.expires_at:=null; end if;
 new.updated_at:=clock_timestamp();
 return new;
end $$;
create trigger validate_booking before insert or update on public.hm_bookings for each row execute function hm_private.booking_checks();

create function hm_private.absence_checks() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform from public.hm_mentors where id=new.mentor_id for update;
 if exists(select from public.hm_bookings where mentor_id=new.mentor_id and status in ('reserved','pending','payment_pending','paid_pending_meeting','confirmed')
   and start_at<new.ends_at and end_at>new.starts_at) then raise exception 'Resolve existing reservations first' using errcode='23P01'; end if;
 return new;
end $$;
create trigger validate_absence before insert on public.hm_exceptions for each row execute function hm_private.absence_checks();

create function hm_private.enqueue() returns trigger language plpgsql security definer set search_path='' as $$
declare e uuid; k text; owner_id uuid; mentor_user uuid; details jsonb:='{}'; send_admin boolean:=false;
begin
 if tg_table_name='hm_mentors' then
  if new.verification_state='draft' or (tg_op='UPDATE' and new.verification_state=old.verification_state) then return null; end if;
  owner_id:=new.user_id; k:='mentor.'||new.verification_state;
  send_admin:=new.verification_state='submitted';
  if send_admin then
   insert into public.hm_notifications(user_id,title,message,link) values(owner_id,'Application received','Your application is awaiting review.','/mentor-dashboard');
  end if;
 elsif tg_table_name='hm_bookings' then
  owner_id:=new.mentee_id;
  select user_id into mentor_user from public.hm_mentors where id=new.mentor_id;
  k:=case when tg_op='INSERT' then 'booking.reserved'
   when old.payment_status<>new.payment_status and new.payment_status in ('completed','refunded') then 'payment.'||new.payment_status
   when old.status<>new.status then 'booking.'||new.status
   when old.start_at<>new.start_at then 'booking.rescheduled'
   when old.meet_claim is distinct from new.meet_claim then case when new.meet_claim is null then 'meet.released' else 'meet.claimed' end end;
  if k is null then return null; end if;
  details:=jsonb_build_object('start',new.start_at,'end',new.end_at,'status',new.status,'payment',new.payment_status,'minor',new.price_cents,
   'previous_start',case when tg_op='UPDATE' then old.start_at end,'meeting',new.meet_link is not null);
  if k='booking.confirmed' then
   insert into public.hm_notifications(user_id,title,message,link) values
    (owner_id,'Session confirmed','Your Google Meet link is ready.',new.meet_link),
    (mentor_user,'Session confirmed','Your Google Meet link is ready.',new.meet_link);
  elsif k like 'payment.%' then
   insert into public.hm_notifications(user_id,title,message,link) values(owner_id,'Payment update',replace(k,'.',' '),'/dashboard/bookings');
   mentor_user:=null;
  end if;
 else
  if new.status is not distinct from old.status or new.status<>'disconnected' then return null; end if;
  k:='meet.disconnected';send_admin:=true;
 end if;
 insert into public.hm_events(subject_id,actor_id,kind,details) values(
  case when tg_table_name='hm_google_service_connections' then '00000000-0000-0000-0000-000000000000'::uuid else (to_jsonb(new)->>'id')::uuid end,
  auth.uid(),k,details) returning id into e;
 if k in ('booking.reserved','meet.claimed','meet.released') then return null; end if;
 if send_admin then
  insert into public.hm_deliveries(event_id,audience) values(e,'admin');
  insert into public.hm_notifications(user_id,title,message,link)
   select p.id,'Action required',case when k='meet.disconnected' then 'Reconnect Google Meet.' else 'A mentor application is ready for review.' end,
    case when k='meet.disconnected' then '/admin/meet' else '/admin' end from public.hm_profiles p join auth.users u on u.id=p.id
    where u.raw_app_meta_data->>'role' in ('admin','super_admin') and hm_private.staff(u.id);
 end if;
 insert into public.hm_deliveries(event_id,audience,recipient)
  select distinct e,'account',id from unnest(array[owner_id,mentor_user]) as x(id) where id is not null;
 return null;
end $$;
create trigger mentor_events after insert or update of verification_state,review_requested_at,name,role,company,education,companies,
 years_experience,linkedin_url,website_url,photo_url,categories,skills,language_details,intro,about on public.hm_mentors
 for each row execute function hm_private.enqueue();
create trigger booking_events after insert or update on public.hm_bookings for each row execute function hm_private.enqueue();
create trigger meet_events after update of status on public.hm_google_service_connections for each row execute function hm_private.enqueue();

create function public.hm_claim_delivery() returns setof public.hm_deliveries language plpgsql set search_path='' as $$
begin
 -- A crash after handing a message to SMTP is ambiguous. Require reconciliation instead of sending twice.
 update public.hm_deliveries set state='uncertain',updated_at=now() where state='sending' and updated_at<now()-interval '10 minutes';
 return query update public.hm_deliveries d set state='sending',attempts=attempts+1,updated_at=now()
 where d.id=(select id from public.hm_deliveries where state='queued' and due_at<=now() and attempts<5
 order by due_at,id limit 1 for update skip locked) returning d.*;
end $$;

create function public.hm_moderate(report uuid,actor uuid,decision text) returns boolean language plpgsql set search_path='' as $$
declare r public.hm_moderation;
begin
 if not hm_private.staff(actor) or decision not in ('hidden','dismissed') then return false; end if;
 update public.hm_moderation set state=decision where id=report and state='open' returning * into r;
 if not found then return false; end if;
 if decision='hidden' then
  update public.hm_community_posts set hidden=true where id=r.post_id;
  update public.hm_community_replies set hidden=true where id=r.reply_id;
 end if;
 insert into public.hm_events(subject_id,actor_id,kind) values(report,actor,'moderation.'||decision);
 return true;
end $$;
create function public.hm_operations_ready() returns boolean language sql stable set search_path='' as $$
 select public.helpamart_release_ready() and
 (select count(*)=5 from pg_class where relnamespace='public'::regnamespace and relrowsecurity
 and relname in ('hm_events','hm_deliveries','hm_limits','hm_exceptions','hm_moderation'))
 and not has_table_privilege('authenticated','public.hm_events','select')
 and not has_function_privilege('authenticated','public.hm_claim_delivery()','execute')
 and exists(select from pg_trigger where tgname='verify_reviewer' and tgenabled='O')
$$;
revoke all on function hm_private.enqueue(),hm_private.absence_checks(),hm_private.protect_review(),
 hm_private.rereview(),hm_private.booking_checks() from public,anon,authenticated;
revoke all on function public.hm_operations_ready(),public.hm_claim_delivery(),public.hm_take_request(text,int),
 public.hm_moderate(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.hm_operations_ready(),public.hm_claim_delivery(),public.hm_take_request(text,int),
 public.hm_moderate(uuid,uuid,text) to service_role;
notify pgrst,'reload schema';

-- Single, audited administrative entry point. No auth.users writes or role grants.
create function public.hm_manage(actor uuid,subject uuid,action text,value text) returns boolean
language plpgsql set search_path='' as $$
begin
 if not hm_private.staff(actor) then return false; end if;
 if action='booking.cancel' then
  update public.hm_bookings set status='cancelled' where id=subject and start_at>now() and status='confirmed'
    and mentee_id<>actor and mentor_id not in(select id from public.hm_mentors where user_id=actor);
 elsif action='udaan.assign' then
  update public.hm_udaan_enrollments set mentor_id=value::uuid,updated_at=now() where id=subject and enrollment_status='active'
    and value::uuid in(select id from public.hm_mentors where status='published');
 elsif action='udaan.complete' then
  update public.hm_udaan_enrollments set enrollment_status='completed',updated_at=now() where id=subject and enrollment_status='active' and ends_at<=now();
 elsif action='notify' and length(trim(value)) between 1 and 400 then
  insert into public.hm_notifications(user_id,title,message) select id,'Helpamart support',value from public.hm_profiles where id=subject;
 elsif action='delivery.retry' then
  update public.hm_deliveries set attempts=0,state='queued',due_at=now(),updated_at=now() where id=subject and state='dead';
 else return false;
 end if;
 if not found then return false; end if;
 insert into public.hm_events(subject_id,actor_id,kind,details) values(subject,actor,action,
 case when action='udaan.assign' then jsonb_build_object('mentor_id',value) else '{}' end);
 return true;
end $$;
revoke all on function public.hm_manage(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.hm_manage(uuid,uuid,text,text) to service_role;

create function public.hm_reminders() returns void language plpgsql set search_path='' as $$
begin
 with due as (
  insert into public.hm_events(subject_id,kind,dedupe)
   select id,'booking.reminder',id::text||':'||extract(epoch from start_at)::text||case when start_at<=now()+interval '30 minutes' then ':30' else ':60' end
    from public.hm_bookings where status='confirmed' and start_at>now() and start_at<=now()+interval '1 hour'
   on conflict(dedupe) do nothing returning id,subject_id
 )
 insert into public.hm_deliveries(event_id,recipient,audience)
  select d.id,x.recipient,'account' from due d join public.hm_bookings b on b.id=d.subject_id
  join public.hm_mentors m on m.id=b.mentor_id cross join lateral unnest(array[b.mentee_id,m.user_id]) x(recipient);
end $$;
revoke all on function public.hm_reminders() from public,anon,authenticated;
grant execute on function public.hm_reminders() to service_role;
notify pgrst,'reload schema';

create or replace function hm_private.profile() returns setof public.hm_profiles language plpgsql security definer set search_path='' as $$
begin
 if not hm_private.active() then raise exception 'Account inactive' using errcode='42501'; end if;
 insert into public.hm_profiles(id,email,full_name,avatar_url)
 select id,email,left(coalesce(raw_user_meta_data->>'full_name',raw_user_meta_data->>'name',''),150),
 raw_user_meta_data->>'avatar_url' from auth.users where id=auth.uid()
 on conflict(id) do update set email=excluded.email where hm_profiles.email is distinct from excluded.email;
 return query select * from public.hm_profiles where id=auth.uid();
end $$;

create or replace function hm_private.record_view(slug_in text) returns table(success boolean,error_message text)
language plpgsql security definer set search_path='' as $$
declare m public.hm_mentors;
begin
 if not hm_private.active() then raise exception 'Account inactive' using errcode='42501'; end if;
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

create or replace function hm_private.complete_session(bid uuid) returns table(success boolean,error_message text)
language plpgsql security definer set search_path='' as $$
begin
 if not hm_private.active() then raise exception 'Account inactive' using errcode='42501'; end if;
 update public.hm_bookings set status='completed',completed_at=now(),updated_at=now()
 where id=bid and status='confirmed' and end_at<=now() and payment_status in ('completed','not_required')
 and mentor_id in(select id from public.hm_mentors where user_id=auth.uid() and archived_at is null);
 if found then return query select true,null::text; else return query select false,'Session cannot be completed'; end if;
end $$;

-- ─── Upgraded trigger: guard_mentor_reservation ─────────────────────────────
-- Extends overlap protection to all active states (reserved, payment_pending,
-- paid_pending_meeting, confirmed). Removes complimentary-session logic
-- (replaced by paid-only model). Preserves terminal booking protection,
-- double-booking prevention, buffer time, daily limits, idempotency,
-- meeting-link validation, timezone handling.
create or replace function hm_private.guard_mentor_reservation() returns trigger language plpgsql security definer set search_path = '' as $$
declare config public.hm_mentors%rowtype;
declare day_start timestamptz;
declare gap interval;
begin
  new.updated_at := clock_timestamp();
  if tg_op='update' and old.status in ('cancelled','completed','expired') and new.status<>old.status then
    raise exception 'Terminal booking' using errcode='23514';
  end if;
  if new.status not in ('reserved','pending','payment_pending','paid_pending_meeting','confirmed') then return new; end if;
  if new.status in ('confirmed','paid_pending_meeting') and (new.meet_link is null or new.meet_link !~ '^https://meet[.]google[.]com/[a-z]{3}-[a-z]{4}-[a-z]{3}$') then
    raise exception 'A confirmed booking requires a meeting' using errcode='23514';
  end if;
  if tg_op='update' and old.status in ('reserved','pending','payment_pending','paid_pending_meeting','confirmed')
      and (old.mentor_id,old.start_at,old.end_at) is not distinct from (new.mentor_id,new.start_at,new.end_at)
    then return new; end if;
  if new.idempotency_key is not null then
    perform pg_advisory_xact_lock(hashtextextended(new.mentee_id::text || new.idempotency_key,0));
    if exists (select from public.hm_bookings b where b.mentee_id=new.mentee_id
      and b.idempotency_key=new.idempotency_key and b.id<>new.id and b.status<>'cancelled')
    then raise exception 'Duplicate confirmation' using errcode='23505'; end if;
  end if;
  select * into strict config from public.hm_mentors where id=new.mentor_id for update;
  if config.status <> 'published' or new.start_at <= now() or new.end_at <= new.start_at then
    raise exception 'Invalid reservation' using errcode='23514';
  end if;
  gap := make_interval(mins=>greatest(config.buffer_minutes,0));
  day_start := date_trunc('day', new.start_at, config.timezone);
  if exists (select from public.hm_bookings b where b.mentor_id=new.mentor_id and b.id<>new.id
    and b.status in ('reserved','pending','payment_pending','paid_pending_meeting','confirmed')
    and b.start_at<new.end_at+gap and b.end_at>new.start_at-gap)
    or (select count(*) from public.hm_bookings b where b.mentor_id=new.mentor_id and b.id<>new.id
      and b.status in ('reserved','pending','payment_pending','paid_pending_meeting','confirmed','completed')
      and b.start_at>=day_start
      and b.start_at<((day_start at time zone config.timezone + interval '1 day') at time zone config.timezone)) >= config.max_bookings_per_day
  then raise exception 'Slot unavailable' using errcode='23P01'; end if;
  return new;
end $$;
revoke all on function hm_private.guard_mentor_reservation() from public, anon, authenticated;
drop trigger if exists guard_mentor_reservation on public.hm_bookings;
create trigger guard_mentor_reservation before insert or update of status,mentor_id,start_at,end_at
on public.hm_bookings for each row execute function hm_private.guard_mentor_reservation();

-- ─── Upgraded trigger: review_guard ─────────────────────────────────────────
-- Updated for normalized service storage and paid-only submission requirements.
-- Requires at least one valid active paid service in hm_mentor_services for
-- mentor publication.
create or replace function hm_private.review_guard() returns trigger language plpgsql set search_path='' as $$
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
 -- Require at least one active paid service in hm_mentor_services for publication
 if new.verification_state='approved' and not exists(
   select 1 from public.hm_mentor_services s where s.mentor_id=new.id and s.active=true and s.price_cents>0
 ) then
   raise exception 'At least one active paid service required for publication' using errcode='23514';
 end if;
 new.updated_at:=clock_timestamp();
 return new;
end $$;
revoke all on function hm_private.review_guard() from public, anon, authenticated;
drop trigger if exists enforce_mentor_review on public.hm_mentors;
create trigger enforce_mentor_review before insert or update on public.hm_mentors for each row execute function hm_private.review_guard();

-- ─── Upgraded trigger: change_notice ────────────────────────────────────────
-- Reviewed alongside booking_events trigger to prevent duplicate notifications.
-- Dedup check skips if the same notification was recently sent for this booking.
create or replace function hm_private.change_notice() returns trigger language plpgsql security definer set search_path='' as $$
declare msg text;
begin
  if old.status=new.status and old.start_at=new.start_at then return null; end if;
  if new.status='cancelled' and old.status<>'cancelled' then msg:='Session cancelled';
  elsif new.start_at<>old.start_at then msg:='Session moved to '||to_char(new.start_at at time zone 'UTC','YYYY-MM-DD HH24:MI')||' UTC';
  else return null; end if;
  if exists(select 1 from public.hm_notifications
    where user_id=new.mentee_id and title='Booking update' and message=msg
    and created_at>now()-interval '2 minutes') then return null; end if;
  insert into public.hm_notifications(user_id,title,message,link)
  select user_id,'Booking update',msg,'/mentor-dashboard/bookings' from public.hm_mentors where id=new.mentor_id
  union all select new.mentee_id,'Booking update',msg,'/dashboard/bookings';
  return null;
end $$;
revoke all on function hm_private.change_notice() from public, anon, authenticated;
drop trigger if exists schedule_notice on public.hm_bookings;
create trigger schedule_notice after update of status,start_at on public.hm_bookings for each row execute function hm_private.change_notice();

notify pgrst,'reload schema';
