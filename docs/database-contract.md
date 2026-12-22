# Helpamart database contract

This reference describes the candidate after all three migrations. The deployed baseline has 12 tables. The operations migration adds five tables and four columns to existing tables. See the release checklist for activation requirements.

## Relationships

```mermaid
erDiagram
  hm_profiles ||--o{ hm_bookings : mentee_id
  hm_mentors ||--o{ hm_bookings : mentor_id
  hm_languages |o--o{ hm_bookings : session_language
  hm_community_posts ||--o{ hm_community_likes : post_id
  hm_profiles ||--o{ hm_community_likes : user_id
  hm_profiles ||--o{ hm_community_posts : author_id
  hm_profiles ||--o{ hm_community_replies : author_id
  hm_community_posts ||--o{ hm_community_replies : post_id
  hm_events ||--o{ hm_deliveries : event_id
  hm_profiles |o--o{ hm_deliveries : recipient
  hm_mentors ||--o{ hm_exceptions : mentor_id
  hm_profiles ||--o| hm_mentors : user_id
  hm_community_posts |o--o{ hm_moderation : post_id
  hm_community_replies |o--o{ hm_moderation : reply_id
  hm_profiles |o--o{ hm_moderation : reporter
  hm_profiles ||--o{ hm_notifications : user_id
  hm_mentors ||--o{ hm_profile_views : mentor_id
  auth_users ||--o| hm_profiles : id
  hm_languages |o--o{ hm_profiles : student_lang_primary
  hm_languages |o--o{ hm_profiles : ui_language
  hm_mentors ||--o{ hm_review_history : mentor_id
  hm_mentors |o--o{ hm_udaan_enrollments : mentor_id
  auth_users |o--o{ hm_udaan_enrollments : user_id
```

Event subject IDs and reviewer IDs are audit references. They are deliberately retained independently from the underlying account.

## Access paths

Every static Supabase call is listed by file and source line. A wildcard selects the table row shown below. The split query builder in AuthContext inserts or updates the draft fields listed in mentorDraft.ts. The dashboard uses an allowlist in api/_dashboard.ts. Payment reconciliation chooses between bookings and Udaan. Storage operations target separate buckets.

| Source | Target | Operation | Static projection |
| --- | --- | --- | --- |
| `src/components/ui/CredentialUpload.tsx#L10` | `mentor-credentials` | `list` | — |
| `src/components/ui/CredentialUpload.tsx#L23` | `mentor-credentials` | `upload` | — |
| `src/components/ui/LanguageSelector.tsx#L96` | `hm_profiles` | `update → select` | `id` |
| `src/components/ui/NotificationBell.tsx#L35` | `hm_notifications` | `select` | `*` |
| `src/components/ui/NotificationBell.tsx#L59` | `hm_notifications` | `select` | `*` |
| `src/components/ui/NotificationBell.tsx#L114` | `hm_notifications` | `update → select` | `id` |
| `src/components/ui/StudentLanguagePreferences.tsx#L47` | `my_helpamart_profile` | `RPC` | — |
| `src/components/ui/StudentLanguagePreferences.tsx#L72` | `hm_profiles` | `update → select` | `id` |
| `src/context/AuthContext.tsx#L139` | `my_helpamart_profile` | `RPC` | — |
| `src/context/AuthContext.tsx#L169` | `hm_mentors` | `select` | `*` |
| `src/context/AuthContext.tsx#L330` | `hm_profiles` | `update → select` | `id` |
| `src/context/AuthContext.tsx#L436` | `hm_mentors` | `builder` | — |
| `src/lib/community.ts#L57` | `hm_community_posts` | `select` | `id, title, body, category, author_id, likes_count, created_at, updated_at, author:hm_profiles(id, full_name, avatar_url), replies:hm_community_replies(id)` |
| `src/lib/community.ts#L87` | `hm_community_likes` | `select` | `post_id` |
| `src/lib/community.ts#L129` | `hm_community_posts` | `select` | `id, title, body, category, author_id, likes_count, created_at, updated_at, author:hm_profiles(id, full_name, avatar_url)` |
| `src/lib/community.ts#L144` | `hm_community_likes` | `select` | `id` |
| `src/lib/community.ts#L155` | `hm_community_replies` | `select` | `id` |
| `src/lib/community.ts#L203` | `hm_community_posts` | `insert → select` | `id, title, body, category, author_id, likes_count, created_at, updated_at, author:hm_profiles(id, full_name, avatar_url)` |
| `src/lib/community.ts#L252` | `hm_community_posts` | `update → select` | `id, title, body, category, author_id, likes_count, created_at, updated_at, author:hm_profiles(id, full_name, avatar_url)` |
| `src/lib/community.ts#L268` | `hm_community_replies` | `select` | `id` |
| `src/lib/community.ts#L304` | `hm_community_posts` | `delete → select` | `id` |
| `src/lib/community.ts#L322` | `hm_community_replies` | `select` | `id, post_id, author_id, body, created_at, updated_at, author:hm_profiles(id, full_name, avatar_url)` |
| `src/lib/community.ts#L363` | `hm_community_replies` | `insert → select` | `id, post_id, author_id, body, created_at, updated_at, author:hm_profiles(id, full_name, avatar_url)` |
| `src/lib/community.ts#L407` | `hm_community_replies` | `update → select` | `id, post_id, author_id, body, created_at, updated_at, author:hm_profiles(id, full_name, avatar_url)` |
| `src/lib/community.ts#L446` | `hm_community_replies` | `delete → select` | `id` |
| `src/lib/community.ts#L472` | `hm_community_likes` | `select` | `id` |
| `src/lib/community.ts#L483` | `hm_community_likes` | `delete → select` | `id` |
| `src/lib/community.ts#L493` | `hm_community_likes` | `insert` | — |
| `src/lib/community.ts#L519` | `hm_community_posts` | `select` | `id` |
| `src/lib/community.ts#L523` | `hm_community_replies` | `select` | `id` |
| `src/lib/community.ts#L528` | `hm_community_posts` | `select` | `author_id` |
| `src/lib/mentor.ts#L24` | `hm_mentors` | `select` | `id` |
| `src/lib/mentor.ts#L52` | `hm_mentors` | `select` | `id` |
| `src/lib/mentor.ts#L62` | `hm_bookings` | `select` | `id` |
| `src/lib/mentor.ts#L72` | `hm_bookings` | `select` | `id` |
| `src/lib/mentor.ts#L82` | `hm_mentors` | `select` | `profile_view_count` |
| `src/lib/mentor.ts#L123` | `hm_mentors` | `select` | `id` |
| `src/lib/mentor.ts#L132` | `hm_bookings` | `select` | ` id, mentor_id, mentee_id, service_id, service_title, session_language, start_at, end_at, status, meet_link, mentee:hm_profiles(id, full_name) ` |
| `src/lib/mentor.ts#L200` | `hm_mentors` | `select` | `*` |
| `src/lib/mentor.ts#L267` | `record_mentor_profile_view` | `RPC` | — |
| `src/lib/mentor.ts#L316` | `hm_mentors` | `select` | `id` |
| `src/lib/mentor.ts#L325` | `hm_profile_views` | `select` | `id, visitor_id, visitor_name, visitor_avatar_url, viewed_at` |
| `src/lib/mentor.ts#L362` | `mark_booking_completed_by_mentor` | `RPC` | — |
| `src/lib/mentor.ts#L420` | `hm_mentors` | `select` | `id, user_id` |
| `src/lib/mentor.ts#L452` | `hm_mentors` | `update → select` | `*` |
| `src/lib/mentor.ts#L507` | `hm_mentors` | `select` | `services` |
| `src/lib/mentor.ts#L541` | `hm_mentors` | `select` | `id, user_id` |
| `src/lib/mentor.ts#L555` | `hm_mentors` | `update → select` | `services` |
| `src/lib/mentor.ts#L592` | `hm_mentors` | `select` | `availability, timezone` |
| `src/lib/mentor.ts#L630` | `hm_mentors` | `select` | `id, user_id` |
| `src/lib/mentor.ts#L644` | `hm_mentors` | `update → select` | `availability, timezone` |
| `src/lib/supabase.ts#L139` | `avatars` | `upload` | — |
| `src/lib/supabase.ts#L155` | `avatars` | `builder` | — |
| `src/pages/BookingFlow.tsx#L69` | `hm_mentors` | `select` | `languages` |
| `src/pages/CommunityPost.tsx#L110` | `hm_moderation` | `insert` | — |
| `src/pages/FindMentor.tsx#L92` | `hm_mentors` | `select` | `*` |
| `src/pages/Home.tsx#L141` | `hm_mentors` | `select` | `*` |
| `src/pages/MentorProfile.tsx#L106` | `hm_mentors` | `select` | `*` |
| `src/pages/MentorProfile.tsx#L115` | `hm_mentors` | `select` | `*` |
| `src/pages/MentorProfile.tsx#L125` | `hm_mentors` | `select` | `*` |
| `src/pages/dashboard/Bookings.tsx#L37` | `hm_bookings` | `select` | `id,mentor_id,mentee_id,service_id,service_title,start_at,end_at,status,timezone,payment_status,price_cents,currency,meet_link,session_language,mentors:hm_mentors(name, slug, photo_url)` |
| `src/pages/dashboard/Bookings.tsx#L130` | `hm_bookings` | `update → select` | `id` |
| `src/pages/dashboard/Dashboard.tsx#L33` | `hm_bookings` | `select` | `id,mentor_id,mentee_id,service_id,service_title,start_at,end_at,timezone,status,payment_status,price_cents,currency,meet_link,mentors:hm_mentors(name,slug)` |
| `src/pages/dashboard/Dashboard.tsx#L41` | `hm_bookings` | `select` | `id` |
| `src/pages/mentor-dashboard/MentorDashboard.tsx#L37` | `hm_mentors` | `select` | `id` |
| `src/pages/mentor-dashboard/TimeOff.tsx#L12` | `hm_exceptions` | `select` | `id,starts_at,ends_at` |
| `src/pages/mentor-dashboard/TimeOff.tsx#L21` | `hm_exceptions` | `builder` | — |
| `api/_auth.ts#L35` | `hm_take_request` | `RPC` | — |
| `api/_dashboard.ts#L22` | `hm_moderate` | `RPC` | — |
| `api/_dashboard.ts#L23` | `hm_manage` | `RPC` | — |
| `api/_dashboard.ts#L30` | `table` | `select` | `id` |
| `api/_dashboard.ts#L40` | `table` | `select` | — |
| `api/_finalize.ts#L240` | `hm_bookings` | `select` | `id,mentor_id,mentor_email,student_email,service_title,start_at,end_at,timezone,price_cents,payment_status,status,meet_link,session_language,cashfree_order_id,payment_provider,currency` |
| `api/_finalize.ts#L247` | `hm_mentors` | `select` | `name,user_id` |
| `api/_finalize.ts#L263` | `hm_bookings` | `update → select` | `id` |
| `api/_finalize.ts#L276` | `hm_bookings` | `update → select` | `id` |
| `api/_finalize.ts#L289` | `hm_bookings` | `update` | — |
| `api/_finalize.ts#L299` | `hm_profiles` | `select` | `full_name` |
| `api/_finalize.ts#L367` | `hm_notifications` | `insert` | — |
| `api/_googleMeet.ts#L232` | `hm_google_service_connections` | `select` | `key, refresh_token, access_token, expiry, status, account_email, updated_at` |
| `api/_googleMeet.ts#L348` | `hm_google_service_connections` | `update` | — |
| `api/_operations.ts#L29` | `hm_claim_delivery` | `RPC` | — |
| `api/_operations.ts#L35` | `hm_events` | `select` | `kind,subject_id` |
| `api/_operations.ts#L39` | `hm_profiles` | `select` | `email` |
| `api/_operations.ts#L57` | `hm_deliveries` | `update → select` | `id` |
| `api/_operations.ts#L65` | `hm_bookings` | `select` | `id,cashfree_order_id,price_cents,payment_status` |
| `api/_operations.ts#L78` | `hm_bookings` | `update` | — |
| `api/_operations.ts#L82` | `hm_reminders` | `RPC` | — |
| `api/_reservation.ts#L11` | `hm_mentors` | `select` | `id,user_id,slug,name,services,availability,timezone,buffer_minutes,advance_days,min_notice_hours,max_bookings_per_day,languages,updated_at` |
| `api/_reservation.ts#L16` | `hm_bookings` | `select` | `id` |
| `api/_reservation.ts#L28` | `hm_bookings` | `select` | `start_at,end_at` |
| `api/_reservation.ts#L36` | `hm_exceptions` | `select` | `starts_at,ends_at` |
| `api/_reservation.ts#L64` | `hm_profiles` | `select` | `id,email,full_name` |
| `api/_reservation.ts#L77` | `reserve_helpamart_session` | `RPC` | — |
| `api/_settle.ts#L9` | `hm_bookings` | `select` | `id,mentee_id,status,payment_status,price_cents,currency,meet_link,service_title,start_at,end_at,timezone,mentor_id,cashfree_order_id` |
| `api/_settle.ts#L21` | `hm_bookings` | `update` | — |
| `api/_settle.ts#L32` | `hm_udaan_enrollments` | `select` | `*` |
| `api/_settle.ts#L38` | `hm_udaan_enrollments` | `update → select` | `*` |
| `api/_settle.ts#L46` | `hm_udaan_enrollments` | `select` | `*` |
| `api/_settle.ts#L51` | `hm_notifications` | `insert` | — |
| `api/_settle.ts#L85` | `table` | `select` | `id,payment_status,cashfree_payment_id,currency,` |
| `api/_settle.ts#L96` | `table` | `update → select` | `id` |
| `api/_udaanEmail.ts#L437` | `hm_udaan_enrollments` | `select` | `*` |
| `api/_udaanEmail.ts#L489` | `hm_udaan_enrollments` | `update` | — |
| `api/admin-meet-callback.ts#L40` | `hm_google_service_connections` | `upsert` | — |
| `api/admin-meet-status.ts#L12` | `hm_google_service_connections` | `select` | `authorized_at` |
| `api/admin-meet-status.ts#L13` | `hm_events` | `select` | `created_at` |
| `api/admin-mentors.ts#L18` | `hm_mentors` | `select` | `id,name,role,company,location,intro,about,skills,categories,education,companies,linkedin_url,website_url,years_experience,language_details,services,availability,timezone,review_requested_at,updated_at,photo_url,verification_state,history:hm_review_history(actor_id,action,note,previous_state,next_state,created_at)` |
| `api/admin-mentors.ts#L28` | `hm_mentors` | `select` | `user_id,verification_state` |
| `api/admin-mentors.ts#L31` | `mentor-credentials` | `builder` | — |
| `api/admin-mentors.ts#L36` | `hm_review_history` | `insert` | — |
| `api/admin-mentors.ts#L46` | `hm_review` | `RPC` | — |
| `api/book.ts#L28` | `hm_bookings` | `select` | `service_id,start_at,end_at,timezone,updated_at,mentor:hm_mentors!inner(slug)` |
| `api/book.ts#L43` | `hm_reschedule` | `RPC` | — |
| `api/book.ts#L50` | `hm_bookings` | `select` | `id,start_at,service_id` |
| `api/cashfree-verify-payment.ts#L24` | `hm_bookings` | `update → select` | `id` |
| `api/cashfree-verify-payment.ts#L31` | `hm_mentors` | `select` | `name` |
| `api/cashfree-webhook.ts#L21` | `target` | `select` | `id` |
| `api/cashfree-webhook.ts#L26` | `hm_events` | `insert` | — |
| `api/cashfree.ts#L20` | `hm_bookings` | `select` | `id,cashfree_order_id,payment_status,price_cents,currency,start_at` |
| `api/cashfree.ts#L25` | `hm_mentors` | `select` | `id` |
| `api/cashfree.ts#L38` | `hm_bookings` | `update` | — |
| `api/cashfree.ts#L69` | `hm_bookings` | `update` | — |
| `api/health.ts#L27` | `operations?hm_operations_ready:helpamart_release_ready` | `RPC` | — |
| `api/udaan.ts#L94` | `hm_take_request` | `RPC` | — |
| `api/udaan.ts#L111` | `hm_udaan_enrollments` | `select` | `id, journey, ends_at, payment_status, enrollment_status` |
| `api/udaan.ts#L129` | `hm_udaan_enrollments` | `insert → select` | — |
| `api/udaan.ts#L208` | `hm_udaan_enrollments` | `select` | `user_id` |
| `api/udaan.ts#L213` | `hm_udaan_enrollments` | `select` | `*` |
| `supabase/functions/send-reminders/index.ts#L146` | `hm_bookings` | `select` | ` id, mentor_id, mentee_id, service_title, start_at, end_at, timezone, meet_link, mentor_email, student_email, ${column}, mentors:hm_mentors!inner(name), mentee:hm_profiles!mentee_id(full_name,email) ` |
| `supabase/functions/send-reminders/index.ts#L239` | `hm_bookings` | `update` | — |

## Tables and privileges

Grants describe maximum column access. RLS policies further restrict rows. The service role can bypass RLS and belongs only on trusted servers. The column list includes generated and default values.

### hm_bookings

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `calendar_event_id` | `text` | `YES` | — |
| `calendar_status` | `text` | `YES` | — |
| `cashfree_order_id` | `text` | `YES` | — |
| `cashfree_payment_id` | `text` | `YES` | — |
| `completed_at` | `timestamptz` | `YES` | — |
| `created_at` | `timestamptz` | `NO` | `timezone('utc'::text, now())` |
| `currency` | `text` | `NO` | `'INR'::text` |
| `end_at` | `timestamptz` | `NO` | — |
| `expires_at` | `timestamptz` | `YES` | — |
| `id` | `uuid` | `NO` | `gen_random_uuid()` |
| `idempotency_key` | `text` | `YES` | — |
| `meet_claim` | `uuid` | `YES` | — |
| `meet_claimed_at` | `timestamptz` | `YES` | — |
| `meet_link` | `text` | `YES` | — |
| `meet_space_name` | `text` | `YES` | — |
| `mentee_id` | `uuid` | `NO` | — |
| `mentor_email` | `text` | `YES` | — |
| `mentor_id` | `uuid` | `NO` | — |
| `notes` | `text` | `YES` | — |
| `paid_at` | `timestamptz` | `YES` | — |
| `payment_provider` | `text` | `YES` | `'cashfree'::text` |
| `payment_status` | `text` | `NO` | `'not_required'::text` |
| `price_cents` | `int4` | `NO` | `0` |
| `reminder_30_sent_at` | `timestamptz` | `YES` | — |
| `reminder_60_sent_at` | `timestamptz` | `YES` | — |
| `service_id` | `text` | `NO` | — |
| `service_title` | `text` | `YES` | — |
| `session_language` | `text` | `YES` | — |
| `start_at` | `timestamptz` | `NO` | — |
| `status` | `text` | `NO` | `'pending'::text` |
| `student_email` | `text` | `YES` | — |
| `timezone` | `text` | `NO` | `'UTC'::text` |
| `updated_at` | `timestamptz` | `NO` | `timezone('utc'::text, now())` |

| Role | Operation | Columns |
| --- | --- | --- |
| `authenticated` | `SELECT` | `completed_at, created_at, currency, end_at, id, meet_link, mentee_id, mentor_id, payment_status, price_cents, service_id, service_title, session_language, start_at, status, timezone, updated_at` |
| `authenticated` | `UPDATE` | `status, updated_at` |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `UNIQUE (cashfree_order_id)`
- `UNIQUE (cashfree_payment_id)`
- `CHECK (((end_at > start_at) AND (price_cents >= 0)))`
- `CHECK (((status <> 'confirmed'::text) OR ((meet_link IS NOT NULL) AND (((price_cents = 0) AND (payment_status = 'not_required'::text)) OR ((price_cents > 0) AND (payment_status = 'completed'::text))))))`
- `FOREIGN KEY (mentee_id) REFERENCES hm_profiles(id) ON DELETE CASCADE`
- `FOREIGN KEY (mentor_id) REFERENCES hm_mentors(id) ON DELETE CASCADE`
- `CHECK ((payment_status = ANY (ARRAY['not_required'::text, 'pending'::text, 'completed'::text, 'failed'::text, 'refunded'::text])))`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (session_language) REFERENCES hm_languages(code)`
- `CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'cancelled'::text, 'completed'::text])))`
- `CREATE INDEX hm_booked_lang ON public.hm_bookings USING btree (session_language)`
- `CREATE UNIQUE INDEX hm_bookings_cashfree_order_id_key ON public.hm_bookings USING btree (cashfree_order_id)`
- `CREATE UNIQUE INDEX hm_bookings_cashfree_payment_id_key ON public.hm_bookings USING btree (cashfree_payment_id)`
- `CREATE UNIQUE INDEX hm_bookings_pkey ON public.hm_bookings USING btree (id)`
- `CREATE INDEX hm_calendar ON public.hm_bookings USING btree (mentor_id, status, start_at)`
- `CREATE UNIQUE INDEX hm_free ON public.hm_bookings USING btree (mentor_id) WHERE ((price_cents = 0) AND (status <> 'cancelled'::text))`
- `CREATE INDEX hm_pending_expiry ON public.hm_bookings USING btree (expires_at) WHERE (status = 'pending'::text)`
- `CREATE INDEX hm_recent_sessions ON public.hm_bookings USING btree (created_at DESC)`
- `CREATE UNIQUE INDEX hm_repeat ON public.hm_bookings USING btree (mentee_id, idempotency_key) WHERE (status <> 'cancelled'::text)`
- `CREATE INDEX hm_student ON public.hm_bookings USING btree (mentee_id, start_at)`

### hm_community_likes

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `created_at` | `timestamptz` | `NO` | `timezone('utc'::text, now())` |
| `id` | `uuid` | `NO` | `gen_random_uuid()` |
| `post_id` | `uuid` | `NO` | — |
| `user_id` | `uuid` | `NO` | — |

| Role | Operation | Columns |
| --- | --- | --- |
| `authenticated` | `INSERT` | `post_id, user_id` |
| `authenticated` | `SELECT` | `all` |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `PRIMARY KEY (id)`
- `FOREIGN KEY (post_id) REFERENCES hm_community_posts(id) ON DELETE CASCADE`
- `UNIQUE (post_id, user_id)`
- `FOREIGN KEY (user_id) REFERENCES hm_profiles(id) ON DELETE CASCADE`
- `CREATE UNIQUE INDEX hm_community_likes_pkey ON public.hm_community_likes USING btree (id)`
- `CREATE UNIQUE INDEX hm_community_likes_post_id_user_id_key ON public.hm_community_likes USING btree (post_id, user_id)`
- `CREATE INDEX hm_likes ON public.hm_community_likes USING btree (user_id)`

### hm_community_posts

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `author_id` | `uuid` | `NO` | — |
| `body` | `text` | `NO` | — |
| `category` | `text` | `NO` | — |
| `created_at` | `timestamptz` | `NO` | `timezone('utc'::text, now())` |
| `hidden` | `bool` | `NO` | `false` |
| `id` | `uuid` | `NO` | `gen_random_uuid()` |
| `likes_count` | `int4` | `NO` | `0` |
| `title` | `text` | `NO` | — |
| `updated_at` | `timestamptz` | `NO` | `timezone('utc'::text, now())` |

| Role | Operation | Columns |
| --- | --- | --- |
| `anon` | `SELECT` | `all` |
| `authenticated` | `INSERT` | `author_id, body, category, title` |
| `authenticated` | `SELECT` | `all` |
| `authenticated` | `UPDATE` | `body, category, title, updated_at` |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `FOREIGN KEY (author_id) REFERENCES hm_profiles(id) ON DELETE CASCADE`
- `PRIMARY KEY (id)`
- `CREATE UNIQUE INDEX hm_community_posts_pkey ON public.hm_community_posts USING btree (id)`
- `CREATE INDEX hm_feed ON public.hm_community_posts USING btree (created_at DESC) WHERE (NOT hidden)`
- `CREATE INDEX hm_posts ON public.hm_community_posts USING btree (author_id)`

### hm_community_replies

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `author_id` | `uuid` | `NO` | — |
| `body` | `text` | `NO` | — |
| `created_at` | `timestamptz` | `NO` | `timezone('utc'::text, now())` |
| `hidden` | `bool` | `NO` | `false` |
| `id` | `uuid` | `NO` | `gen_random_uuid()` |
| `post_id` | `uuid` | `NO` | — |
| `updated_at` | `timestamptz` | `NO` | `timezone('utc'::text, now())` |

| Role | Operation | Columns |
| --- | --- | --- |
| `anon` | `SELECT` | `all` |
| `authenticated` | `INSERT` | `author_id, body, post_id` |
| `authenticated` | `SELECT` | `all` |
| `authenticated` | `UPDATE` | `body, updated_at` |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `FOREIGN KEY (author_id) REFERENCES hm_profiles(id) ON DELETE CASCADE`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (post_id) REFERENCES hm_community_posts(id) ON DELETE CASCADE`
- `CREATE INDEX hm_authors ON public.hm_community_replies USING btree (author_id)`
- `CREATE UNIQUE INDEX hm_community_replies_pkey ON public.hm_community_replies USING btree (id)`
- `CREATE INDEX hm_threads ON public.hm_community_replies USING btree (post_id)`

### hm_deliveries

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `attempts` | `int4` | `NO` | `0` |
| `audience` | `text` | `NO` | — |
| `due_at` | `timestamptz` | `NO` | `now()` |
| `event_id` | `uuid` | `NO` | — |
| `id` | `uuid` | `NO` | `gen_random_uuid()` |
| `recipient` | `uuid` | `YES` | — |
| `state` | `text` | `NO` | `'queued'::text` |
| `updated_at` | `timestamptz` | `NO` | `now()` |

| Role | Operation | Columns |
| --- | --- | --- |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `CHECK (((attempts >= 0) AND (attempts <= 5)))`
- `CHECK ((audience = ANY (ARRAY['account'::text, 'admin'::text])))`
- `CHECK (((audience = 'account'::text) = (recipient IS NOT NULL)))`
- `FOREIGN KEY (event_id) REFERENCES hm_events(id)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (recipient) REFERENCES hm_profiles(id)`
- `CHECK ((state = ANY (ARRAY['queued'::text, 'sending'::text, 'sent'::text, 'dead'::text, 'uncertain'::text])))`
- `CREATE UNIQUE INDEX hm_deliveries_pkey ON public.hm_deliveries USING btree (id)`
- `CREATE INDEX hm_delivery_next ON public.hm_deliveries USING btree (due_at) WHERE (state = 'queued'::text)`
- `CREATE UNIQUE INDEX hm_delivery_once ON public.hm_deliveries USING btree (event_id, COALESCE(recipient, '00000000-0000-0000-0000-000000000000'::uuid))`
- `CREATE INDEX hm_delivery_recipient ON public.hm_deliveries USING btree (recipient)`

### hm_events

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `actor_id` | `uuid` | `YES` | — |
| `created_at` | `timestamptz` | `NO` | `now()` |
| `dedupe` | `text` | `YES` | — |
| `details` | `jsonb` | `NO` | `'{}'::jsonb` |
| `id` | `uuid` | `NO` | `gen_random_uuid()` |
| `kind` | `text` | `NO` | — |
| `subject_id` | `uuid` | `NO` | — |

| Role | Operation | Columns |
| --- | --- | --- |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |

- `UNIQUE (dedupe)`
- `CHECK ((jsonb_typeof(details) = 'object'::text))`
- `CHECK (((length(kind) >= 1) AND (length(kind) <= 80)))`
- `PRIMARY KEY (id)`
- `CREATE INDEX hm_event_history ON public.hm_events USING btree (subject_id, created_at DESC)`
- `CREATE INDEX hm_event_kind ON public.hm_events USING btree (kind, created_at DESC)`
- `CREATE UNIQUE INDEX hm_events_dedupe_key ON public.hm_events USING btree (dedupe)`
- `CREATE UNIQUE INDEX hm_events_pkey ON public.hm_events USING btree (id)`

### hm_exceptions

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `ends_at` | `timestamptz` | `NO` | — |
| `id` | `uuid` | `NO` | `gen_random_uuid()` |
| `mentor_id` | `uuid` | `NO` | — |
| `starts_at` | `timestamptz` | `NO` | — |

| Role | Operation | Columns |
| --- | --- | --- |
| `authenticated` | `INSERT` | `ends_at, mentor_id, starts_at` |
| `authenticated` | `SELECT` | `all` |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `CHECK ((ends_at > starts_at))`
- `FOREIGN KEY (mentor_id) REFERENCES hm_mentors(id) ON DELETE CASCADE`
- `UNIQUE (mentor_id, starts_at, ends_at)`
- `PRIMARY KEY (id)`
- `CREATE UNIQUE INDEX hm_exceptions_mentor_id_starts_at_ends_at_key ON public.hm_exceptions USING btree (mentor_id, starts_at, ends_at)`
- `CREATE UNIQUE INDEX hm_exceptions_pkey ON public.hm_exceptions USING btree (id)`

### hm_google_service_connections

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `access_token` | `text` | `YES` | — |
| `account_email` | `text` | `YES` | — |
| `authorized_at` | `timestamptz` | `YES` | — |
| `created_at` | `timestamptz` | `NO` | `timezone('utc'::text, now())` |
| `expiry` | `timestamptz` | `YES` | — |
| `key` | `text` | `NO` | — |
| `provider` | `text` | `NO` | `'google'::text` |
| `refresh_token` | `text` | `YES` | — |
| `status` | `text` | `NO` | `'disconnected'::text` |
| `updated_at` | `timestamptz` | `NO` | `timezone('utc'::text, now())` |

| Role | Operation | Columns |
| --- | --- | --- |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `PRIMARY KEY (key)`
- `CREATE UNIQUE INDEX hm_google_service_connections_pkey ON public.hm_google_service_connections USING btree (key)`

### hm_languages

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `code` | `text` | `NO` | — |
| `english` | `text` | `NO` | — |
| `ui` | `bool` | `NO` | — |

| Role | Operation | Columns |
| --- | --- | --- |
| `anon` | `SELECT` | `all` |
| `authenticated` | `SELECT` | `all` |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `UNIQUE (english)`
- `PRIMARY KEY (code)`
- `CREATE UNIQUE INDEX hm_languages_english_key ON public.hm_languages USING btree (english)`
- `CREATE UNIQUE INDEX hm_languages_pkey ON public.hm_languages USING btree (code)`

### hm_limits

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `hits` | `int4` | `NO` | — |
| `scope` | `text` | `NO` | — |
| `started_at` | `timestamptz` | `NO` | `now()` |

| Role | Operation | Columns |
| --- | --- | --- |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `CHECK ((hits > 0))`
- `PRIMARY KEY (scope)`
- `CREATE UNIQUE INDEX hm_limits_pkey ON public.hm_limits USING btree (scope)`

### hm_mentors

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `about` | `text` | `NO` | `''::text` |
| `achievements` | `_text` | `NO` | `'{}'::text[]` |
| `advance_days` | `int4` | `NO` | `30` |
| `availability` | `jsonb` | `NO` | `'[]'::jsonb` |
| `availability_preview` | `text` | `YES` | — |
| `buffer_minutes` | `int4` | `NO` | `15` |
| `categories` | `_text` | `NO` | `'{}'::text[]` |
| `companies` | `_text` | `NO` | `'{}'::text[]` |
| `company` | `text` | `NO` | `''::text` |
| `created_at` | `timestamptz` | `NO` | `timezone('utc'::text, now())` |
| `education` | `_text` | `NO` | `'{}'::text[]` |
| `id` | `uuid` | `NO` | `gen_random_uuid()` |
| `intro` | `text` | `NO` | `''::text` |
| `is_verified` | `bool` | `NO` | `false` |
| `language_details` | `jsonb` | `NO` | `'[{"code": "en", "mode": "both", "proficiency": "native"}]'::jsonb` |
| `languages` | `_text` | `NO` | `'{English}'::text[]` |
| `linkedin_url` | `text` | `YES` | — |
| `location` | `text` | `NO` | `''::text` |
| `max_bookings_per_day` | `int4` | `NO` | `4` |
| `min_notice_hours` | `int4` | `NO` | `24` |
| `name` | `text` | `NO` | `''::text` |
| `photo_url` | `text` | `YES` | — |
| `profile_view_count` | `int4` | `NO` | `0` |
| `published_at` | `timestamptz` | `YES` | — |
| `review_requested_at` | `timestamptz` | `YES` | — |
| `role` | `text` | `NO` | `''::text` |
| `services` | `jsonb` | `NO` | `'[]'::jsonb` |
| `skills` | `_text` | `NO` | `'{}'::text[]` |
| `slug` | `text` | `NO` | — |
| `starting_price_cents` | `int4` | `YES` | — |
| `status` | `text` | `NO` | `'draft'::text` |
| `timezone` | `text` | `NO` | `'UTC'::text` |
| `updated_at` | `timestamptz` | `NO` | `timezone('utc'::text, now())` |
| `user_id` | `uuid` | `NO` | — |
| `verification_state` | `text` | `NO` | `'draft'::text` |
| `website_url` | `text` | `YES` | — |
| `years_experience` | `int4` | `YES` | — |

| Role | Operation | Columns |
| --- | --- | --- |
| `anon` | `SELECT` | `all` |
| `authenticated` | `INSERT` | `about, availability, availability_preview, categories, companies, company, education, intro, language_details, languages, linkedin_url, location, name, photo_url, review_requested_at, role, services, skills, slug, starting_price_cents, timezone, updated_at, user_id, website_url, years_experience` |
| `authenticated` | `SELECT` | `all` |
| `authenticated` | `UPDATE` | `about, availability, availability_preview, categories, companies, company, education, intro, language_details, languages, linkedin_url, location, name, photo_url, review_requested_at, role, services, skills, starting_price_cents, timezone, updated_at, website_url, years_experience` |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `CHECK (((status = 'published'::text) = (verification_state = 'approved'::text)))`
- `CHECK (((NOT is_verified) OR (status = 'published'::text)))`
- `CHECK ((((advance_days >= 1) AND (advance_days <= 366)) AND (buffer_minutes >= 0) AND (min_notice_hours >= 0) AND (max_bookings_per_day > 0)))`
- `CHECK (((jsonb_typeof(services) = 'array'::text) AND (jsonb_typeof(availability) = 'array'::text) AND (jsonb_typeof(language_details) = 'array'::text)))`
- `PRIMARY KEY (id)`
- `UNIQUE (slug)`
- `CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text, 'paused'::text])))`
- `FOREIGN KEY (user_id) REFERENCES hm_profiles(id) ON DELETE CASCADE`
- `UNIQUE (user_id)`
- `CHECK ((verification_state = ANY (ARRAY['draft'::text, 'submitted'::text, 'under_review'::text, 'changes_requested'::text, 'approved'::text, 'rejected'::text, 'suspended'::text])))`
- `CREATE INDEX hm_directory ON public.hm_mentors USING btree (status, published_at DESC)`
- `CREATE INDEX hm_directory_languages ON public.hm_mentors USING gin (languages) WHERE (status = 'published'::text)`
- `CREATE UNIQUE INDEX hm_mentors_pkey ON public.hm_mentors USING btree (id)`
- `CREATE UNIQUE INDEX hm_mentors_slug_key ON public.hm_mentors USING btree (slug)`
- `CREATE UNIQUE INDEX hm_mentors_user_id_key ON public.hm_mentors USING btree (user_id)`
- `CREATE INDEX hm_queue ON public.hm_mentors USING btree (verification_state, updated_at)`

### hm_moderation

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `created_at` | `timestamptz` | `NO` | `now()` |
| `id` | `uuid` | `NO` | `gen_random_uuid()` |
| `post_id` | `uuid` | `YES` | — |
| `reason` | `text` | `NO` | — |
| `reply_id` | `uuid` | `YES` | — |
| `reporter` | `uuid` | `YES` | — |
| `state` | `text` | `NO` | `'open'::text` |

| Role | Operation | Columns |
| --- | --- | --- |
| `authenticated` | `INSERT` | `post_id, reason, reply_id, reporter` |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `CHECK ((num_nonnulls(post_id, reply_id) <= 1))`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (post_id) REFERENCES hm_community_posts(id) ON DELETE SET NULL`
- `CHECK (((length(TRIM(BOTH FROM reason)) >= 1) AND (length(TRIM(BOTH FROM reason)) <= 500)))`
- `FOREIGN KEY (reply_id) REFERENCES hm_community_replies(id) ON DELETE SET NULL`
- `FOREIGN KEY (reporter) REFERENCES hm_profiles(id) ON DELETE SET NULL`
- `CHECK ((state = ANY (ARRAY['open'::text, 'hidden'::text, 'dismissed'::text])))`
- `CREATE UNIQUE INDEX hm_moderation_pkey ON public.hm_moderation USING btree (id)`
- `CREATE INDEX hm_report_post ON public.hm_moderation USING btree (post_id)`
- `CREATE INDEX hm_report_queue ON public.hm_moderation USING btree (state, created_at)`
- `CREATE INDEX hm_report_reply ON public.hm_moderation USING btree (reply_id)`
- `CREATE INDEX hm_reporter ON public.hm_moderation USING btree (reporter)`

### hm_notifications

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `created_at` | `timestamptz` | `NO` | `timezone('utc'::text, now())` |
| `id` | `uuid` | `NO` | `gen_random_uuid()` |
| `link` | `text` | `YES` | — |
| `message` | `text` | `NO` | — |
| `read` | `bool` | `NO` | `false` |
| `title` | `text` | `NO` | — |
| `updated_at` | `timestamptz` | `NO` | `timezone('utc'::text, now())` |
| `user_id` | `uuid` | `NO` | — |

| Role | Operation | Columns |
| --- | --- | --- |
| `authenticated` | `SELECT` | `all` |
| `authenticated` | `UPDATE` | `read` |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `PRIMARY KEY (id)`
- `FOREIGN KEY (user_id) REFERENCES hm_profiles(id) ON DELETE CASCADE`
- `CREATE INDEX hm_inbox ON public.hm_notifications USING btree (user_id, created_at DESC)`
- `CREATE UNIQUE INDEX hm_notifications_pkey ON public.hm_notifications USING btree (id)`

### hm_profile_views

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `created_at` | `timestamptz` | `NO` | `now()` |
| `id` | `uuid` | `NO` | `gen_random_uuid()` |
| `mentor_id` | `uuid` | `NO` | — |
| `viewed_at` | `timestamptz` | `NO` | `now()` |
| `visitor_avatar_url` | `text` | `YES` | — |
| `visitor_id` | `uuid` | `YES` | — |
| `visitor_name` | `text` | `YES` | — |

| Role | Operation | Columns |
| --- | --- | --- |
| `authenticated` | `SELECT` | `all` |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `FOREIGN KEY (mentor_id) REFERENCES hm_mentors(id) ON DELETE CASCADE`
- `PRIMARY KEY (id)`
- `CREATE UNIQUE INDEX hm_profile_views_pkey ON public.hm_profile_views USING btree (id)`
- `CREATE INDEX hm_views ON public.hm_profile_views USING btree (mentor_id, viewed_at DESC)`

### hm_profiles

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `avatar_url` | `text` | `YES` | — |
| `email` | `text` | `YES` | — |
| `full_name` | `text` | `NO` | `''::text` |
| `id` | `uuid` | `NO` | — |
| `student_lang_additional` | `_text` | `NO` | `'{}'::text[]` |
| `student_lang_primary` | `text` | `YES` | — |
| `ui_language` | `text` | `YES` | — |
| `updated_at` | `timestamptz` | `NO` | `now()` |

| Role | Operation | Columns |
| --- | --- | --- |
| `anon` | `SELECT` | `avatar_url, full_name, id` |
| `authenticated` | `SELECT` | `avatar_url, full_name, id` |
| `authenticated` | `UPDATE` | `avatar_url, full_name, student_lang_additional, student_lang_primary, ui_language, updated_at` |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (student_lang_primary) REFERENCES hm_languages(code)`
- `FOREIGN KEY (ui_language) REFERENCES hm_languages(code)`
- `CREATE INDEX hm_primary_lang ON public.hm_profiles USING btree (student_lang_primary)`
- `CREATE UNIQUE INDEX hm_profiles_pkey ON public.hm_profiles USING btree (id)`
- `CREATE INDEX hm_ui_lang ON public.hm_profiles USING btree (ui_language)`

### hm_review_history

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `action` | `text` | `NO` | — |
| `actor_id` | `uuid` | `NO` | — |
| `created_at` | `timestamptz` | `NO` | `now()` |
| `id` | `uuid` | `NO` | `gen_random_uuid()` |
| `mentor_id` | `uuid` | `NO` | — |
| `next_state` | `text` | `NO` | — |
| `note` | `text` | `YES` | — |
| `previous_state` | `text` | `NO` | — |

| Role | Operation | Columns |
| --- | --- | --- |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |

- `FOREIGN KEY (mentor_id) REFERENCES hm_mentors(id)`
- `CHECK ((length(note) <= 3000))`
- `PRIMARY KEY (id)`
- `CREATE INDEX hm_history_by_mentor ON public.hm_review_history USING btree (mentor_id, created_at DESC)`
- `CREATE UNIQUE INDEX hm_review_history_pkey ON public.hm_review_history USING btree (id)`

### hm_udaan_enrollments

| Column | PostgreSQL type | Nullable | Default |
| --- | --- | --- | --- |
| `amount_cents` | `int4` | `NO` | `14900` |
| `availability_preference` | `text` | `YES` | — |
| `cashfree_order_id` | `text` | `YES` | — |
| `cashfree_payment_id` | `text` | `YES` | — |
| `communication_preference` | `text` | `YES` | — |
| `created_at` | `timestamptz` | `NO` | `now()` |
| `currency` | `text` | `NO` | `'INR'::text` |
| `custom_goal` | `text` | `YES` | — |
| `email` | `text` | `NO` | — |
| `ends_at` | `timestamptz` | `YES` | — |
| `enrollment_status` | `text` | `NO` | `'pending'::text` |
| `experience_level` | `text` | `YES` | — |
| `full_name` | `text` | `NO` | — |
| `id` | `uuid` | `NO` | `gen_random_uuid()` |
| `journey` | `text` | `NO` | — |
| `mentor_id` | `uuid` | `YES` | — |
| `notes` | `text` | `YES` | — |
| `paid_at` | `timestamptz` | `YES` | — |
| `payment_provider` | `text` | `NO` | `'cashfree'::text` |
| `payment_status` | `text` | `NO` | `'pending'::text` |
| `phone` | `text` | `YES` | — |
| `starts_at` | `timestamptz` | `YES` | — |
| `updated_at` | `timestamptz` | `NO` | `now()` |
| `user_id` | `uuid` | `YES` | — |

| Role | Operation | Columns |
| --- | --- | --- |
| `service_role` | `INSERT` | `all` |
| `service_role` | `SELECT` | `all` |
| `service_role` | `UPDATE` | `all` |

- `CHECK ((amount_cents = 14900))`
- `CHECK (((availability_preference IS NULL) OR (char_length(availability_preference) <= 100)))`
- `UNIQUE (cashfree_order_id)`
- `CHECK (((ends_at IS NULL) OR (starts_at IS NULL) OR (ends_at > starts_at)))`
- `CHECK (((communication_preference IS NULL) OR (char_length(communication_preference) <= 100)))`
- `CHECK ((currency = 'INR'::text))`
- `CHECK (((custom_goal IS NULL) OR (char_length(custom_goal) <= 1000)))`
- `CHECK ((email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text))`
- `CHECK ((enrollment_status = ANY (ARRAY['pending'::text, 'active'::text, 'completed'::text, 'cancelled'::text])))`
- `CHECK (((experience_level IS NULL) OR (char_length(experience_level) <= 100)))`
- `CHECK (((char_length(full_name) >= 2) AND (char_length(full_name) <= 100)))`
- `CHECK (((char_length(journey) >= 2) AND (char_length(journey) <= 100)))`
- `FOREIGN KEY (mentor_id) REFERENCES hm_mentors(id) ON DELETE SET NULL`
- `CHECK ((payment_status = ANY (ARRAY['pending'::text, 'completed'::text, 'failed'::text, 'refunded'::text])))`
- `CHECK (((phone IS NULL) OR ((char_length(phone) >= 7) AND (char_length(phone) <= 20))))`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- `CREATE INDEX hm_active_enrollments ON public.hm_udaan_enrollments USING btree (email, ends_at) WHERE (enrollment_status = 'active'::text)`
- `CREATE INDEX hm_assigned ON public.hm_udaan_enrollments USING btree (mentor_id)`
- `CREATE INDEX hm_enrolled ON public.hm_udaan_enrollments USING btree (user_id)`
- `CREATE UNIQUE INDEX hm_udaan_enrollments_cashfree_order_id_key ON public.hm_udaan_enrollments USING btree (cashfree_order_id)`
- `CREATE UNIQUE INDEX hm_udaan_enrollments_pkey ON public.hm_udaan_enrollments USING btree (id)`

## Policy matrix

| Table | Policy | Roles | Mode | Command | Using | With check |
| --- | --- | --- | --- | --- | --- | --- |
| `hm_bookings` | `active_account` | `authenticated` | `RESTRICTIVE` | `ALL` | `( SELECT hm_private.active() AS active)` | `( SELECT hm_private.active() AS active)` |
| `hm_bookings` | `cancel` | `authenticated` | `PERMISSIVE` | `UPDATE` | `((mentee_id = ( SELECT auth.uid() AS uid)) AND (status = 'confirmed'::text) AND (start_at > now()))` | `((mentee_id = ( SELECT auth.uid() AS uid)) AND (status = 'cancelled'::text))` |
| `hm_bookings` | `participants` | `authenticated` | `PERMISSIVE` | `SELECT` | `((mentee_id = ( SELECT auth.uid() AS uid)) OR (mentor_id IN ( SELECT hm_mentors.id    FROM hm_mentors   WHERE (hm_mentors.user_id = ( SELECT auth.uid() AS uid)))))` | — |
| `hm_community_likes` | `active_account` | `authenticated` | `RESTRICTIVE` | `ALL` | `( SELECT hm_private.active() AS active)` | `( SELECT hm_private.active() AS active)` |
| `hm_community_likes` | `likes` | `authenticated` | `PERMISSIVE` | `ALL` | `(user_id = ( SELECT auth.uid() AS uid))` | `(user_id = ( SELECT auth.uid() AS uid))` |
| `hm_community_posts` | `active_account` | `authenticated` | `RESTRICTIVE` | `ALL` | `( SELECT hm_private.active() AS active)` | `( SELECT hm_private.active() AS active)` |
| `hm_community_posts` | `edit` | `authenticated` | `PERMISSIVE` | `UPDATE` | `(author_id = ( SELECT auth.uid() AS uid))` | — |
| `hm_community_posts` | `post` | `authenticated` | `PERMISSIVE` | `INSERT` | — | `(author_id = ( SELECT auth.uid() AS uid))` |
| `hm_community_posts` | `read` | `public` | `PERMISSIVE` | `SELECT` | `(NOT hidden)` | — |
| `hm_community_posts` | `remove` | `authenticated` | `PERMISSIVE` | `DELETE` | `(author_id = ( SELECT auth.uid() AS uid))` | — |
| `hm_community_replies` | `active_account` | `authenticated` | `RESTRICTIVE` | `ALL` | `( SELECT hm_private.active() AS active)` | `( SELECT hm_private.active() AS active)` |
| `hm_community_replies` | `edit` | `authenticated` | `PERMISSIVE` | `UPDATE` | `(author_id = ( SELECT auth.uid() AS uid))` | — |
| `hm_community_replies` | `post` | `authenticated` | `PERMISSIVE` | `INSERT` | — | `(author_id = ( SELECT auth.uid() AS uid))` |
| `hm_community_replies` | `read` | `public` | `PERMISSIVE` | `SELECT` | `((NOT hidden) AND (EXISTS ( SELECT    FROM hm_community_posts p   WHERE ((p.id = hm_community_replies.post_id) AND (NOT p.hidden)))))` | — |
| `hm_community_replies` | `remove` | `authenticated` | `PERMISSIVE` | `DELETE` | `(author_id = ( SELECT auth.uid() AS uid))` | — |
| `hm_exceptions` | `active_account` | `authenticated` | `RESTRICTIVE` | `ALL` | `( SELECT hm_private.active() AS active)` | `( SELECT hm_private.active() AS active)` |
| `hm_exceptions` | `own_absences` | `authenticated` | `PERMISSIVE` | `ALL` | `(mentor_id IN ( SELECT hm_mentors.id    FROM hm_mentors   WHERE (hm_mentors.user_id = ( SELECT auth.uid() AS uid))))` | — |
| `hm_languages` | `catalogue` | `public` | `PERMISSIVE` | `SELECT` | `true` | — |
| `hm_mentors` | `active_account` | `authenticated` | `RESTRICTIVE` | `ALL` | `( SELECT hm_private.active() AS active)` | `( SELECT hm_private.active() AS active)` |
| `hm_mentors` | `application` | `authenticated` | `PERMISSIVE` | `INSERT` | — | `(user_id = ( SELECT auth.uid() AS uid))` |
| `hm_mentors` | `directory` | `public` | `PERMISSIVE` | `SELECT` | `((status = 'published'::text) OR (user_id = ( SELECT auth.uid() AS uid)))` | — |
| `hm_mentors` | `edit` | `authenticated` | `PERMISSIVE` | `UPDATE` | `(user_id = ( SELECT auth.uid() AS uid))` | `(user_id = ( SELECT auth.uid() AS uid))` |
| `hm_moderation` | `active_account` | `authenticated` | `RESTRICTIVE` | `ALL` | `( SELECT hm_private.active() AS active)` | `( SELECT hm_private.active() AS active)` |
| `hm_moderation` | `file_report` | `authenticated` | `PERMISSIVE` | `INSERT` | — | `((reporter = ( SELECT auth.uid() AS uid)) AND (num_nonnulls(post_id, reply_id) = 1))` |
| `hm_notifications` | `active_account` | `authenticated` | `RESTRICTIVE` | `ALL` | `( SELECT hm_private.active() AS active)` | `( SELECT hm_private.active() AS active)` |
| `hm_notifications` | `mark_read` | `authenticated` | `PERMISSIVE` | `UPDATE` | `(user_id = ( SELECT auth.uid() AS uid))` | — |
| `hm_notifications` | `recipient` | `authenticated` | `PERMISSIVE` | `SELECT` | `(user_id = ( SELECT auth.uid() AS uid))` | — |
| `hm_profile_views` | `active_account` | `authenticated` | `RESTRICTIVE` | `ALL` | `( SELECT hm_private.active() AS active)` | `( SELECT hm_private.active() AS active)` |
| `hm_profile_views` | `analytics` | `authenticated` | `PERMISSIVE` | `SELECT` | `(mentor_id IN ( SELECT hm_mentors.id    FROM hm_mentors   WHERE (hm_mentors.user_id = ( SELECT auth.uid() AS uid))))` | — |
| `hm_profiles` | `active_account` | `authenticated` | `RESTRICTIVE` | `ALL` | `( SELECT hm_private.active() AS active)` | `( SELECT hm_private.active() AS active)` |
| `hm_profiles` | `attribution` | `anon,authenticated` | `PERMISSIVE` | `SELECT` | `((id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT    FROM hm_community_posts   WHERE (hm_community_posts.author_id = hm_profiles.id))) OR (EXISTS ( SELECT    FROM hm_community_replies   WHERE (hm_community_replies.author_id = hm_profiles.id))) OR hm_private.is_mentee(id))` | — |
| `hm_profiles` | `own_details` | `authenticated` | `PERMISSIVE` | `UPDATE` | `(id = ( SELECT auth.uid() AS uid))` | — |
| `objects` | `hm_active_storage` | `authenticated` | `RESTRICTIVE` | `ALL` | `((bucket_id <> ALL (ARRAY['mentor-credentials'::text, 'avatars'::text])) OR ( SELECT hm_private.active() AS active))` | — |
| `objects` | `hm_own_file` | `authenticated` | `PERMISSIVE` | `SELECT` | `((bucket_id = ANY (ARRAY['avatars'::text, 'mentor-credentials'::text])) AND (split_part(name, '/'::text, 1) = (( SELECT auth.uid() AS uid))::text))` | — |
| `objects` | `hm_own_upload` | `authenticated` | `PERMISSIVE` | `INSERT` | — | `((bucket_id = ANY (ARRAY['avatars'::text, 'mentor-credentials'::text])) AND (split_part(name, '/'::text, 1) = (( SELECT auth.uid() AS uid))::text) AND (name ~ '^[a-f0-9-]+/[a-f0-9-]+[.](jpg&#124;png&#124;pdf)$'::text) AND ((bucket_id = 'avatars'::text) OR (EXISTS ( SELECT    FROM hm_mentors m   WHERE ((m.user_id = ( SELECT auth.uid() AS uid)) AND (m.verification_state = ANY (ARRAY['draft'::text, 'changes_requested'::text])))))))` |

## Routines

The private schema is outside PostgREST. Trigger execution is controlled through the invoking write.

| Function | Parameters | Definer | Anon | Signed in | Server |
| --- | --- | --- | --- | --- | --- |
| `hm_private.absence_checks` | `` | `true` | `false` | `false` | `false` |
| `hm_private.active` | `` | `true` | `false` | `true` | `false` |
| `hm_private.booking_checks` | `` | `false` | `false` | `false` | `false` |
| `hm_private.change_notice` | `` | `true` | `false` | `false` | `false` |
| `hm_private.complete_session` | `bid uuid` | `true` | `false` | `true` | `false` |
| `hm_private.enqueue` | `` | `true` | `false` | `false` | `false` |
| `hm_private.guard_mentor_reservation` | `` | `false` | `false` | `false` | `false` |
| `hm_private.is_mentee` | `person uuid` | `true` | `true` | `true` | `false` |
| `hm_private.likes` | `` | `true` | `false` | `false` | `false` |
| `hm_private.preferences` | `` | `false` | `false` | `false` | `false` |
| `hm_private.profile` | `` | `true` | `false` | `true` | `false` |
| `hm_private.protect_review` | `` | `false` | `false` | `false` | `false` |
| `hm_private.record_view` | `slug_in text` | `true` | `false` | `true` | `false` |
| `hm_private.rereview` | `` | `false` | `false` | `false` | `false` |
| `hm_private.review_guard` | `` | `false` | `false` | `false` | `false` |
| `hm_private.staff` | `actor uuid` | `true` | `false` | `false` | `true` |
| `public.helpamart_release_ready` | `` | `false` | `false` | `false` | `true` |
| `public.hm_claim_delivery` | `` | `false` | `false` | `false` | `true` |
| `public.hm_manage` | `actor uuid, subject uuid, action text, value text` | `false` | `false` | `false` | `true` |
| `public.hm_moderate` | `report uuid, actor uuid, decision text` | `false` | `false` | `false` | `true` |
| `public.hm_operations_ready` | `` | `false` | `false` | `false` | `true` |
| `public.hm_reminders` | `` | `false` | `false` | `false` | `true` |
| `public.hm_reschedule` | `booking uuid, student uuid, revision timestamp with time zone, mentor_revision timestamp with time zone, new_start timestamp with time zone, new_end timestamp with time zone` | `false` | `false` | `false` | `true` |
| `public.hm_review` | `application uuid, revision timestamp with time zone, actor uuid, decision text, memo text` | `false` | `false` | `false` | `true` |
| `public.hm_take_request` | `bucket text, ceiling integer` | `false` | `false` | `false` | `true` |
| `public.mark_booking_completed_by_mentor` | `p_booking_id uuid` | `false` | `false` | `true` | `false` |
| `public.my_helpamart_profile` | `` | `false` | `false` | `true` | `false` |
| `public.record_mentor_profile_view` | `p_mentor_slug text` | `false` | `false` | `true` | `false` |
| `public.reserve_helpamart_session` | `payload jsonb, mentor_revision timestamp with time zone` | `false` | `false` | `false` | `true` |

## Triggers

| Table | Name | Timing | Events | Handler |
| --- | --- | --- | --- | --- |
| `hm_bookings` | `booking_events` | `AFTER` | `INSERT, UPDATE` | `EXECUTE FUNCTION hm_private.enqueue()` |
| `hm_bookings` | `guard_mentor_reservation` | `BEFORE` | `INSERT, UPDATE` | `EXECUTE FUNCTION hm_private.guard_mentor_reservation()` |
| `hm_bookings` | `schedule_notice` | `AFTER` | `UPDATE` | `EXECUTE FUNCTION hm_private.change_notice()` |
| `hm_bookings` | `validate_booking` | `BEFORE` | `INSERT, UPDATE` | `EXECUTE FUNCTION hm_private.booking_checks()` |
| `hm_community_likes` | `count_likes` | `AFTER` | `DELETE, INSERT` | `EXECUTE FUNCTION hm_private.likes()` |
| `hm_exceptions` | `validate_absence` | `BEFORE` | `INSERT` | `EXECUTE FUNCTION hm_private.absence_checks()` |
| `hm_google_service_connections` | `meet_events` | `AFTER` | `UPDATE` | `EXECUTE FUNCTION hm_private.enqueue()` |
| `hm_mentors` | `enforce_mentor_review` | `BEFORE` | `INSERT, UPDATE` | `EXECUTE FUNCTION hm_private.review_guard()` |
| `hm_mentors` | `material_change` | `BEFORE` | `UPDATE` | `EXECUTE FUNCTION hm_private.rereview()` |
| `hm_mentors` | `mentor_events` | `AFTER` | `INSERT, UPDATE` | `EXECUTE FUNCTION hm_private.enqueue()` |
| `hm_profiles` | `preferences` | `BEFORE` | `INSERT, UPDATE` | `EXECUTE FUNCTION hm_private.preferences()` |
| `hm_review_history` | `verify_reviewer` | `BEFORE` | `INSERT` | `EXECUTE FUNCTION hm_private.protect_review()` |
