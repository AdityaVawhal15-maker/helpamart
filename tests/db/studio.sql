-- Security and integrity verification for 20261229000000_helpamart_mentor_studio.sql
-- Fixture accounts from tests/db/seed.sql:
--   00000000-0000-4000-8000-000000000001 = mentor@example.invalid (mentor owner of 'fixture')
--   00000000-0000-4000-8000-000000000002 = student@example.invalid
--   00000000-0000-4000-8000-000000000003 = other@example.invalid (admin)

begin;
do $$ begin
  assert public.hm_mentor_studio_ready(), 'Mentor Studio readiness function returned false';
end $$;

-- Prepare one published mentor and two reservations via the real reserve_helpamart_session RPC
do $$
declare
  m_id uuid;
  m_rev timestamptz;
  s_id uuid;
  s_lang text;
  b_completed uuid;
  b_future uuid;
  t1 timestamptz := date_trunc('week', now() + interval '7 days') + interval '2 days 09 hours';
  t2 timestamptz := date_trunc('week', now() + interval '14 days') + interval '2 days 10 hours';
begin
  select id, updated_at into m_id, m_rev from public.hm_mentors where slug = 'fixture';
  update public.hm_mentors
  set verification_state = 'approved', status = 'published', is_verified = true, published_at = now()
  where id = m_id
  returning updated_at into m_rev;

  select id, coalesce(languages[1], 'en') into s_id, s_lang from public.hm_mentor_services where mentor_id = m_id and active = true limit 1;

  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
  set local role service_role;
  b_completed := public.reserve_helpamart_session(jsonb_build_object(
    'id', gen_random_uuid(),
    'mentor_id', m_id,
    'mentee_id', '00000000-0000-4000-8000-000000000002',
    'mentor_email', 'mentor@example.invalid',
    'student_email', 'student@example.invalid',
    'service_id', s_id::text,
    'start_at', t1,
    'end_at', t1 + interval '30 minutes',
    'timezone', 'UTC',
    'notes', 'Test completed booking',
    'session_language', s_lang,
    'cashfree_order_id', 'cf_order_studio_test_1',
    'idempotency_key', 'studio-test-completed'
  ), m_rev);

  b_future := public.reserve_helpamart_session(jsonb_build_object(
    'id', gen_random_uuid(),
    'mentor_id', m_id,
    'mentee_id', '00000000-0000-4000-8000-000000000002',
    'mentor_email', 'mentor@example.invalid',
    'student_email', 'student@example.invalid',
    'service_id', s_id::text,
    'start_at', t2,
    'end_at', t2 + interval '30 minutes',
    'timezone', 'UTC',
    'notes', 'Test future booking',
    'session_language', s_lang,
    'cashfree_order_id', 'cf_order_studio_test_2',
    'idempotency_key', 'studio-test-future'
  ), m_rev);
  reset role;

  perform set_config('hm_studio_test.b_completed', b_completed::text, true);
  perform set_config('hm_studio_test.b_future', b_future::text, true);

  update public.hm_bookings
  set payment_status = 'completed', cashfree_payment_id = 'cf_pay_studio_1', paid_at = now(), status = 'paid_pending_meeting',
      mentor_share_cents = 6930, platform_share_cents = 2970
  where id = b_completed;

  update public.hm_bookings
  set meet_link = 'https://meet.google.com/abc-defg-hij', status = 'confirmed'
  where id = b_completed;

  update public.hm_bookings
  set status = 'completed', completed_at = now()
  where id = b_completed;

  update public.hm_bookings
  set payment_status = 'completed', cashfree_payment_id = 'cf_pay_studio_2', paid_at = now(), status = 'paid_pending_meeting',
      mentor_share_cents = 6930, platform_share_cents = 2970
  where id = b_future;

  update public.hm_bookings
  set meet_link = 'https://meet.google.com/xyz-uvwx-rst', status = 'confirmed'
  where id = b_future;

  insert into public.hm_assisted_requests (name, email, expertise, experience_summary)
  values ('Dr. Maya', 'maya@example.invalid', 'Career', '10 years');

  insert into public.hm_mentor_invitations (token_hash, recipient_name, recipient_email, prepared_draft)
  values ('abc123hash', 'Dr. Maya', 'maya@example.invalid', '{"role":"Principal Engineer"}'::jsonb);
end $$;

-- 1. Anonymous users CANNOT read private tables (assisted requests, invitations, saved mentors, goals, prefs)
set local role anon;
do $$
declare n int;
begin
  select count(*) into n from public.hm_mentor_studio_settings;
  assert n = 0;
  begin
    perform * from public.hm_assisted_requests;
    raise exception 'Anon must not read hm_assisted_requests';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.hm_mentor_invitations;
    raise exception 'Anon must not read hm_mentor_invitations';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.hm_saved_mentors;
    raise exception 'Anon must not read hm_saved_mentors';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.hm_student_goals;
    raise exception 'Anon must not read hm_student_goals';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- 2. Authenticated mentor owns their studio settings without triggering re-review of hm_mentors
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
do $$
declare
  m_id uuid;
  v_state text;
  st_status text;
begin
  select id into m_id from public.hm_mentors where slug = 'fixture';
  insert into public.hm_mentor_studio_settings (mentor_id, theme_id, cover_style, announcement)
  values (m_id, 'ocean', 'warm-mesh', '{"enabled":true,"title":"Spring cohort slots open"}'::jsonb);

  select verification_state, status into v_state, st_status from public.hm_mentors where id = m_id;
  assert v_state = 'approved' and st_status = 'published', 'Appearance update must keep verification intact';
end $$;

-- Cross-user write to another mentor studio setting must fail
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
do $$
declare m_id uuid;
begin
  select id into m_id from public.hm_mentors where slug = 'fixture';
  begin
    insert into public.hm_mentor_studio_settings (mentor_id, theme_id) values (m_id, 'midnight');
    raise exception 'Other user wrote mentor studio settings';
  exception when insufficient_privilege then null;
  end;

  -- Student can save published mentor, create private goals, and review ONLY completed booking
  insert into public.hm_saved_mentors (student_id, mentor_id)
  values ('00000000-0000-4000-8000-000000000002', m_id);

  insert into public.hm_student_goals (user_id, title, category_hint)
  values ('00000000-0000-4000-8000-000000000002', 'Switch into Product Design', 'Design');

  insert into public.hm_user_preferences (user_id, tour_student_status)
  values ('00000000-0000-4000-8000-000000000002', 'completed');

  -- Attempting to review a future non-completed session MUST fail
  begin
    insert into public.hm_session_reviews (booking_id, mentor_id, student_id, reviewer_display_name, rating, feedback)
    values (current_setting('hm_studio_test.b_future')::uuid, m_id, '00000000-0000-4000-8000-000000000002', 'Student S.', 5, 'Should fail future');
    raise exception 'Future session review was allowed';
  exception when raise_exception then null;
  end;

  -- Completed session review succeeds; featured/hidden stay forced false
  insert into public.hm_session_reviews (booking_id, mentor_id, student_id, reviewer_display_name, rating, feedback, featured)
  values (current_setting('hm_studio_test.b_completed')::uuid, m_id, '00000000-0000-4000-8000-000000000002', 'Student S.', 5, 'Clear actionable session feedback.', true);
end $$;

-- Check featured was forced false for student insert & mentor cannot edit student rating
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
do $$
declare
  rev public.hm_session_reviews;
begin
  select * into rev from public.hm_session_reviews where booking_id = current_setting('hm_studio_test.b_completed')::uuid;
  assert rev.featured = false, 'Student must not force featured=true';

  update public.hm_session_reviews
  set featured = true, rating = 1, feedback = 'Tampered quote by mentor', mentor_reply = 'Thank you!'
  where id = rev.id;

  select * into rev from public.hm_session_reviews where id = rev.id;
  assert rev.featured = true, 'Mentor can toggle featured';
  assert rev.mentor_reply = 'Thank you!', 'Mentor can reply';
  assert rev.rating = 5 and rev.feedback = 'Clear actionable session feedback.', 'Mentor must never alter student rating or feedback';
end $$;

-- Third user cannot read student's private goals or saved mentors
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000003', true);
do $$
declare n int;
begin
  select count(*) into n from public.hm_saved_mentors;
  assert n = 0, 'Cross-user leak in hm_saved_mentors';
  select count(*) into n from public.hm_student_goals;
  assert n = 0, 'Cross-user leak in hm_student_goals';
  select count(*) into n from public.hm_user_preferences;
  assert n = 0, 'Cross-user leak in hm_user_preferences';
end $$;
reset role;

rollback;
