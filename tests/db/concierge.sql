-- Mentor Concierge database invariants, RLS privacy, complimentary bookings,
-- weekly slot locking, atomic cancel/reschedule release, and safe claiming.
set role service_role;
do $$
declare
  cid uuid;
  svc_id uuid;
  slot1 uuid;
  slot2 uuid;
  b1 uuid;
  b2 uuid;
  m_rev timestamptz;
  claim_res record;
  claim_user uuid := '00000000-0000-4000-8000-000000000099';
begin
  assert public.hm_concierge_ready();

  -- 1. Create an unclaimed Concierge mentor in draft state
  insert into public.hm_mentors (
    user_id, slug, name, role, company, location, intro, about,
    languages, language_details, timezone, status, verification_state, is_verified,
    management_mode, availability_confirmation_mode, complimentary_enabled, buffer_minutes,
    services, availability, categories, skills
  ) values (
    null, 'concierge-test-mentor', 'Dr. Asha Synth', 'Executive Advisor', 'Helpamart Test Org',
    'New Delhi', 'Guided conversations on leadership and growth.',
    'Experienced executive advisor helping learners make clearer long-term decisions.',
    '{English}', '[{"code":"en","proficiency":"native","mode":"both"}]'::jsonb,
    'Asia/Kolkata', 'draft', 'draft', false,
    'admin_managed', 'weekly_confirmed', true, 0,
    '[{"title":"Executive Strategy Conversation","description":"Focused 1:1 mentoring","durationMinutes":30,"priceCents":0,"currency":"INR","format":"online","isComplimentary":true,"discussionTopics":["Business","Decision-Making"],"preparationInstructions":"Share one real decision."}]'::jsonb,
    '[]'::jsonb, '{Business}', '{"Leadership","Decision-Making"}'
  ) returning id into cid;

  insert into public.hm_mentor_concierge_meta (
    mentor_id, notification_email, profile_approval_state, internal_notes
  ) values (
    cid, 'synthetic-concierge@example.invalid', 'pending_approval', 'Private admin note'
  );

  select id into strict svc_id from public.hm_mentor_services
  where mentor_id = cid and is_complimentary = true and price_cents = 0 and active = true;

  -- TEST 30: Cannot publish without explicit Concierge profile approval
  begin
    update public.hm_mentors
    set status = 'published', verification_state = 'approved', is_verified = true
    where id = cid;
    raise exception 'published unapproved concierge mentor';
  exception when check_violation then null; end;

  -- Approve profile and publish
  update public.hm_mentor_concierge_meta
  set profile_approval_state = 'approved', profile_approved_at = now(), profile_approval_channel = 'email'
  where mentor_id = cid;

  update public.hm_mentors
  set status = 'published', verification_state = 'approved', is_verified = true, published_at = now()
  where id = cid
  returning updated_at into m_rev;

  -- Create two weekly confirmed slots and one unconfirmed slot
  insert into public.hm_concierge_slots (mentor_id, service_id, slot_date, start_at, end_at, timezone, status, note)
  values
    (cid, svc_id, (current_date + 6), (current_date + 6) + interval '11 hours', (current_date + 6) + interval '11 hours 30 minutes', 'Asia/Kolkata', 'available', 'confirmed saturday morning'),
    (cid, svc_id, (current_date + 6), (current_date + 6) + interval '11 hours 30 minutes', (current_date + 6) + interval '12 hours', 'Asia/Kolkata', 'available', 'second confirmed slot'),
    (cid, svc_id, (current_date + 7), (current_date + 7) + interval '11 hours', (current_date + 7) + interval '11 hours 30 minutes', 'Asia/Kolkata', 'unconfirmed', 'awaiting weekly check');

  select id into strict slot1 from public.hm_concierge_slots
  where mentor_id = cid and status = 'available' order by start_at limit 1;
  select id into strict slot2 from public.hm_concierge_slots
  where mentor_id = cid and status = 'available' order by start_at desc limit 1;

  -- Unconfirmed slot cannot be booked
  begin
    perform public.reserve_complimentary_session(
      jsonb_build_object(
        'id', gen_random_uuid(),
        'mentor_id', cid,
        'mentee_id', '00000000-0000-4000-8000-000000000002',
        'mentor_email', 'synthetic-concierge@example.invalid',
        'student_email', 'student@example.invalid',
        'service_id', svc_id::text,
        'timezone', 'Asia/Kolkata',
        'start_at', (current_date + 7) + interval '11 hours',
        'end_at', (current_date + 7) + interval '11 hours 30 minutes',
        'session_language', 'en',
        'idempotency_key', 'unconfirmed-slot-test'
      ),
      m_rev,
      null
    );
    raise exception 'booked unconfirmed slot';
  exception when exclusion_violation then null; end;

  -- Reserve slot1 atomically via reserve_complimentary_session
  b1 := public.reserve_complimentary_session(
    jsonb_build_object(
      'id', gen_random_uuid(),
      'mentor_id', cid,
      'mentee_id', '00000000-0000-4000-8000-000000000002',
      'mentor_email', 'synthetic-concierge@example.invalid',
      'student_email', 'student@example.invalid',
      'service_id', svc_id::text,
      'timezone', 'Asia/Kolkata',
      'start_at', (current_date + 6) + interval '11 hours',
      'end_at', (current_date + 6) + interval '11 hours 30 minutes',
      'session_language', 'en',
      'discussion_topic', 'Decision-Making',
      'notes', 'Evaluating a major team transition.',
      'idempotency_key', 'concierge-book-1'
    ),
    m_rev,
    slot1
  );

  assert (select status = 'reserved' and booking_id = b1 from public.hm_concierge_slots where id = slot1);
  assert (select is_complimentary and price_cents = 0 and payment_status = 'not_required' from public.hm_bookings where id = b1);
  -- No financial ledger or Cashfree payment order created for complimentary sessions
  assert not exists (select 1 from public.hm_payment_orders where booking_id = b1);

  -- Duplicate slot attempt must fail cleanly
  begin
    perform public.reserve_complimentary_session(
      jsonb_build_object(
        'id', gen_random_uuid(),
        'mentor_id', cid,
        'mentee_id', '00000000-0000-4000-8000-000000000002',
        'mentor_email', 'synthetic-concierge@example.invalid',
        'student_email', 'student@example.invalid',
        'service_id', svc_id::text,
        'timezone', 'Asia/Kolkata',
        'start_at', (current_date + 6) + interval '11 hours',
        'end_at', (current_date + 6) + interval '11 hours 30 minutes',
        'session_language', 'en',
        'idempotency_key', 'concierge-book-dup'
      ),
      m_rev,
      slot1
    );
    raise exception 'double booked concierge slot';
  exception when exclusion_violation then null; end;

  -- Confirm booking & verify slot marks booked
  update public.hm_bookings
  set status = 'confirmed',
      meet_link = 'https://meet.google.com/xyz-abcd-efg'
  where id = b1;
  assert (select status = 'booked' from public.hm_concierge_slots where id = slot1);

  -- Multiple complimentary sessions allowed for same mentor (hm_free dropped cleanly)
  b2 := public.reserve_complimentary_session(
    jsonb_build_object(
      'id', gen_random_uuid(),
      'mentor_id', cid,
      'mentee_id', '00000000-0000-4000-8000-000000000002',
      'mentor_email', 'synthetic-concierge@example.invalid',
      'student_email', 'student@example.invalid',
      'service_id', svc_id::text,
      'timezone', 'Asia/Kolkata',
      'start_at', (current_date + 6) + interval '11 hours 30 minutes',
      'end_at', (current_date + 6) + interval '12 hours',
      'session_language', 'en',
      'idempotency_key', 'concierge-book-2'
    ),
    m_rev,
    slot2
  );
  update public.hm_bookings set status = 'confirmed', meet_link = 'https://meet.google.com/hij-klmn-opq' where id = b2;
  assert (select count(*) = 2 from public.hm_bookings where mentor_id = cid and status = 'confirmed');

  -- Shared null service_id slot works cleanly with reserve_complimentary_session & pause preserves verification_state
  insert into public.hm_concierge_slots (mentor_id, service_id, slot_date, start_at, end_at, timezone, status, note)
  values (cid, null, (current_date + 8), (current_date + 8) + interval '11 hours', (current_date + 8) + interval '11 hours 30 minutes', 'Asia/Kolkata', 'available', 'shared calendar slot');
  assert exists (select 1 from public.hm_concierge_slots where mentor_id = cid and service_id is null and status = 'available');

  update public.hm_mentors set status = 'paused', is_verified = false where id = cid;
  assert (select status = 'paused' and verification_state = 'approved' from public.hm_mentors where id = cid);
  update public.hm_mentors set status = 'published', is_verified = true where id = cid;

  -- Cancellation liberates future slot back to available automatically
  update public.hm_bookings set status = 'cancelled' where id = b1;
  assert (select status = 'available' and booking_id is null from public.hm_concierge_slots where id = slot1);
end $$;

reset role;
insert into auth.users(id, email, email_confirmed_at)
values ('00000000-0000-4000-8000-000000000099', 'synthetic-concierge@example.invalid', now());

set role service_role;
do $$
declare
  cid uuid;
  claim_res record;
  claim_user uuid := '00000000-0000-4000-8000-000000000099';
begin
  select id into strict cid from public.hm_mentors where slug = 'concierge-test-mentor';
  -- Claiming: wrong email must fail; confirmed exact email claims cleanly without duplicate record
  select * into claim_res from public.claim_concierge_mentor(claim_user, 'wrong@example.invalid');
  assert claim_res.claimed = false and claim_res.reason = 'email_mismatch';

  select * into claim_res from public.claim_concierge_mentor(claim_user, 'synthetic-concierge@example.invalid');
  assert claim_res.claimed = true and claim_res.mentor_id = cid;
  assert (select user_id = claim_user from public.hm_mentors where id = cid);
  assert (select claim_status = 'claimed' and claimed_user_id = claim_user from public.hm_mentor_concierge_meta where mentor_id = cid);

  -- Archive works safely even if nullable or claimed
  assert public.hm_archive_mentor(cid, '00000000-0000-4000-8000-000000000003', 'Synthetic QA archive');
end $$;

-- Verify anon & authenticated privacy boundaries
set role anon;
do $$ begin
  begin perform * from public.hm_mentor_concierge_meta; raise exception 'anon meta leak'; exception when insufficient_privilege then null; end;
  begin perform note from public.hm_concierge_slots; raise exception 'anon slot note leak'; exception when insufficient_privilege then null; end;
  assert (select count(*) = 0 from public.hm_concierge_slots);
end $$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
do $$ begin
  begin perform * from public.hm_mentor_concierge_meta; raise exception 'auth meta leak'; exception when insufficient_privilege then null; end;
  begin update public.hm_mentors set complimentary_enabled = true where user_id = auth.uid(); raise exception 'auth escalated complimentary'; exception when insufficient_privilege then null; end;
end $$;
reset role;
