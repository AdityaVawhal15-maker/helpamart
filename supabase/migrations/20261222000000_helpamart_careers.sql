-- Helpamart isolated Careers, Internships, Applications & Private Resume Storage migration.
-- Forward-only, additive, standalone (no dependency on deferred operations migration).
-- Apply via single transaction after verified backup and owner approval.
set local lock_timeout = '3s';
set local statement_timeout = '30s';

create table public.hm_career_departments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null unique,
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.hm_career_jobs (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.hm_career_departments(id) on delete restrict,
  slug text not null unique,
  title text not null,
  status text not null default 'draft' check (status in ('draft', 'published', 'closed')),
  work_mode text not null default 'Remote' check (work_mode in ('Remote', 'Hybrid', 'On-site')),
  location text not null default 'Remote (India)',
  duration text,
  weekly_commitment text,
  internship_type text not null default 'Unpaid Learning Internship',
  compensation_summary text not null default 'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
  eligibility_notes text,
  application_deadline timestamptz,
  openings_count integer check (openings_count is null or openings_count > 0),
  about_role text not null,
  what_you_will_learn text[] not null default '{}',
  what_you_will_work_on text[] not null default '{}',
  helpful_skills text[] not null default '{}',
  who_should_apply text[] not null default '{}',
  sample_projects text[] not null default '{}',
  supervision_feedback text not null default '',
  role_question text not null,
  application_process text[] not null default '{}',
  faqs jsonb not null default '[]'::jsonb check (jsonb_typeof(faqs) = 'array'),
  sort_order integer not null default 0,
  published_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.hm_career_applications (
  id uuid primary key default gen_random_uuid(),
  application_ref text not null unique,
  job_id uuid not null references public.hm_career_jobs(id) on delete restrict,
  job_slug text not null,
  job_title text not null,
  department_name text not null,
  idempotency_key text not null unique,
  full_name text not null,
  email text not null,
  email_normalized text not null,
  city text not null,
  education_status text not null,
  relevant_skills text not null,
  availability text not null,
  why_helpamart text not null,
  role_question_prompt text not null,
  role_question_answer text not null,
  phone text,
  college_university text,
  degree_specialization text,
  graduation_year text,
  linkedin_url text,
  github_url text,
  portfolio_url text,
  project_links text,
  previous_experience text,
  additional_info text,
  resume_object_path text not null,
  resume_original_name text not null,
  resume_size_bytes integer not null check (resume_size_bytes > 0 and resume_size_bytes <= 5242880),
  resume_sha256 text not null,
  resume_scan_status text not null default 'quarantined' check (resume_scan_status in ('quarantined', 'clean', 'flagged')),
  unpaid_acknowledged boolean not null check (unpaid_acknowledged = true),
  privacy_acknowledged boolean not null check (privacy_acknowledged = true),
  status text not null default 'received' check (status in ('received', 'under_review', 'shortlisted', 'interview_scheduled', 'selected', 'rejected', 'withdrawn')),
  review_notes text,
  retention_until timestamptz not null default (timezone('utc', now()) + interval '365 days'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.hm_career_application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.hm_career_applications(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('submitted', 'status_changed', 'note_added', 'resume_accessed', 'email_queued', 'email_sent', 'email_failed', 'retention_purged')),
  previous_status text,
  next_status text,
  note text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default timezone('utc', now())
);

create table public.hm_career_email_queue (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('career_internal', 'career_applicant', 'contact_enquiry')),
  reference_id text not null,
  application_id uuid references public.hm_career_applications(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  last_error text,
  next_retry_at timestamptz not null default timezone('utc', now()),
  sent_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index hm_career_jobs_status_dept_idx on public.hm_career_jobs(status, department_id, sort_order);
create index hm_career_applications_job_created_idx on public.hm_career_applications(job_id, created_at desc);
create index hm_career_applications_status_created_idx on public.hm_career_applications(status, created_at desc);
create index hm_career_applications_retention_idx on public.hm_career_applications(retention_until);
create unique index hm_career_applications_unique_active on public.hm_career_applications(job_id, email_normalized) where status <> 'withdrawn';
create index hm_career_application_events_app_idx on public.hm_career_application_events(application_id, created_at desc);
create index hm_career_email_queue_retry_idx on public.hm_career_email_queue(status, next_retry_at) where status in ('queued', 'failed');

create function hm_private.careers_normalize_and_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  if tg_table_name = 'hm_career_applications' then
    new.email := trim(new.email);
    new.email_normalized := lower(trim(new.email));
  end if;
  return new;
end $$;
revoke all on function hm_private.careers_normalize_and_stamp() from public, anon, authenticated;

create trigger hm_career_departments_stamp before update on public.hm_career_departments
  for each row execute function hm_private.careers_normalize_and_stamp();
create trigger hm_career_jobs_stamp before update on public.hm_career_jobs
  for each row execute function hm_private.careers_normalize_and_stamp();
create trigger hm_career_applications_stamp before insert or update on public.hm_career_applications
  for each row execute function hm_private.careers_normalize_and_stamp();
create trigger hm_career_email_queue_stamp before update on public.hm_career_email_queue
  for each row execute function hm_private.careers_normalize_and_stamp();

-- RLS and strict least-privilege grants
do $$
declare t text;
begin
  foreach t in array array[
    'hm_career_departments',
    'hm_career_jobs',
    'hm_career_applications',
    'hm_career_application_events',
    'hm_career_email_queue'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

grant select on public.hm_career_departments, public.hm_career_jobs to anon, authenticated;
create policy hm_career_departments_public_read on public.hm_career_departments
  for select using (true);
create policy hm_career_jobs_published_read on public.hm_career_jobs
  for select using (status = 'published');

create policy hm_career_applications_deny_client on public.hm_career_applications
  for all to anon, authenticated using (false) with check (false);
create policy hm_career_application_events_deny_client on public.hm_career_application_events
  for all to anon, authenticated using (false) with check (false);
create policy hm_career_email_queue_deny_client on public.hm_career_email_queue
  for all to anon, authenticated using (false) with check (false);

-- Private resume storage bucket (5 MB PDFs only; server-side signed URLs only; zero public access)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('career-resumes', 'career-resumes', false, 5242880, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['application/pdf'];

-- Verification readiness RPC checked by schema verification gate
create function public.hm_careers_ready()
returns boolean language sql stable security definer set search_path = '' as $$
  select (
    select count(*) = 5
    from pg_class
    where relnamespace = 'public'::regnamespace
      and relname in (
        'hm_career_departments',
        'hm_career_jobs',
        'hm_career_applications',
        'hm_career_application_events',
        'hm_career_email_queue'
      )
      and relrowsecurity
  )
  and not has_table_privilege('anon', 'public.hm_career_applications', 'select')
  and not has_table_privilege('authenticated', 'public.hm_career_applications', 'select')
  and not has_table_privilege('anon', 'public.hm_career_email_queue', 'select')
  and not has_table_privilege('authenticated', 'public.hm_career_application_events', 'select')
  and exists (
    select from storage.buckets
    where id = 'career-resumes' and public = false and file_size_limit = 5242880
  )
$$;
revoke all on function public.hm_careers_ready() from public, anon, authenticated;
grant execute on function public.hm_careers_ready() to service_role;

-- Seed all 10 initial Helpamart departments
insert into public.hm_career_departments (slug, name, description, sort_order) values
  ('engineering-technology', 'Engineering & Technology', 'Building fast, accessible interfaces, reliable APIs, and dependable platform workflows.', 1),
  ('artificial-intelligence', 'Artificial Intelligence', 'Exploring discovery relevance, structured evaluation, and responsible productivity tooling.', 2),
  ('product-design', 'Product & Design', 'Shaping human-centered research, calm interfaces, and thoughtful visual storytelling.', 3),
  ('marketing-growth', 'Marketing & Growth', 'Connecting learners across colleges and early careers through organic storytelling and search.', 4),
  ('content-communications', 'Content & Communications', 'Crafting honest career guides, mentor perspectives, and educational multimedia.', 5),
  ('business-development', 'Business Development', 'Researching growth ecosystems and building institutional and campus collaborations.', 6),
  ('mentor-relations', 'Mentor Relations', 'Inviting thoughtful practitioners onto Helpamart and supporting a great hosting experience.', 7),
  ('community-outreach', 'Community & Outreach', 'Cultivating respectful peer conversations and campus chapters across cities and colleges.', 8),
  ('operations', 'Operations', 'Keeping onboarding quality checks, process notes, and learner support calm and reliable.', 9),
  ('research-analytics', 'Research & Analytics', 'Turning anonymised product signals and education market research into clear product insights.', 10)
on conflict (slug) do nothing;

-- Seed all 22 prepared internship roles strictly as editable drafts (status = 'draft')
insert into public.hm_career_jobs (
  department_id,
  slug,
  title,
  status,
  work_mode,
  location,
  duration,
  weekly_commitment,
  internship_type,
  compensation_summary,
  eligibility_notes,
  application_deadline,
  openings_count,
  about_role,
  what_you_will_learn,
  what_you_will_work_on,
  helpful_skills,
  who_should_apply,
  sample_projects,
  supervision_feedback,
  role_question,
  application_process,
  faqs,
  sort_order
) values
  (
    (select id from public.hm_career_departments where slug = 'engineering-technology'),
    'frontend-developer-intern',
    'Frontend Developer Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on React, TypeScript, responsive interfaces, accessibility, performance, and user experience across student and mentor journeys.',
    ARRAY['Structuring maintainable React and TypeScript UI components without over-engineering.', 'Semantic HTML, keyboard navigation, ARIA states, and prefers-reduced-motion accessibility.', 'Core Web Vitals habits, bundle hygiene, and clean CSS design systems with Tailwind CSS.']::text[],
    ARRAY['Refining responsive interface views for mentorship discovery, profile pages, and guides in isolated branches.', 'Auditing forms and navigation flows for contrast, mobile tap targets, and screen-reader clarity.', 'Writing component and UI regression tests before submitting pull requests for mentor review.']::text[],
    ARRAY['React & TypeScript fundamentals', 'HTML5, CSS3, and responsive layouts', 'Git workflow and pull request discipline', 'Curiosity about web accessibility']::text[],
    ARRAY['Students or recent graduates who have built personal, hackathon, or college web projects with React.', 'Builders who care about readable typography, fast loading, and calm, clutter-free interfaces.']::text[],
    ARRAY['Accessible keyboard-navigable filter bar prototype in an isolated sandbox branch.', 'Mobile viewport layout audit and responsive polish for mentorship discovery cards.']::text[],
    'Weekly code reviews, UI architecture walkthroughs, and constructive written feedback on pull requests—working exclusively in isolated feature branches without unrestricted production database access.',
    'Tell us about something you built and one technical challenge you solved.',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    1
  ),
  (
    (select id from public.hm_career_departments where slug = 'engineering-technology'),
    'backend-developer-intern',
    'Backend Developer Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on API development, PostgreSQL, Supabase, backend testing, and secure data handling in isolated development environments.',
    ARRAY['Designing defensive API handlers with input validation, idempotency, and safe error handling.', 'PostgreSQL schema modeling, Row Level Security principles, and repeatable SQL migration testing.', 'Automated backend integration testing using Node test runner and isolated local Postgres instances.']::text[],
    ARRAY['Prototyping server endpoints, validation helpers, and webhook/email reliability tests in local sandboxes.', 'Writing isolated PostgreSQL schema checks and seed fixtures without touching production data or credentials.', 'Documenting API request/response contracts and boundary conditions clearly.']::text[],
    ARRAY['TypeScript or Node.js basics', 'Relational databases & SQL fundamentals', 'Understanding HTTP APIs and status codes', 'Attention to edge cases and validation']::text[],
    ARRAY['Students or early-career developers interested in API correctness, data integrity, and security.', 'Candidates who enjoy understanding how requests travel from browser to database cleanly.']::text[],
    ARRAY['Idempotent form-submission endpoint with automated duplicate-request unit tests in a mock sandbox.', 'Local PostgreSQL migration verification script checking constraints with synthetic rows.']::text[],
    'Structured code reviews and threat-modeling walkthroughs inside local/test environments only—interns never receive production credentials, payment keys, or direct access to private user records.',
    'Describe a backend bug, race condition, or API edge case you handled or analyzed.',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    2
  ),
  (
    (select id from public.hm_career_departments where slug = 'engineering-technology'),
    'full-stack-developer-intern',
    'Full-Stack Developer Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on end-to-end feature development, frontend and backend integration, and automated testing across Helpamart learning tracks.',
    ARRAY['Connecting React/TypeScript interfaces cleanly with stateless serverless API routes.', 'Managing loading states, retry UX, and end-to-end browser test verification.', 'Shipping cohesive small slices from data model through polished accessible UI.']::text[],
    ARRAY['Building self-contained product features end-to-end in staging/development branches.', 'Connecting form validation on frontend and backend without leaking internal errors.', 'Adding automated unit and browser smoke tests using synthetic test fixtures.']::text[],
    ARRAY['React + TypeScript on the frontend', 'Node.js REST APIs and SQL basics', 'End-to-end debugging across network & state']::text[],
    ARRAY['Tinkerers who have shipped full small projects (frontend + backend + DB) during coursework or independently.', 'People comfortable moving smoothly between UI craft and clean server logic.']::text[],
    ARRAY['End-to-end directory search and saved-draft form prototype running against synthetic API data.', 'Automated browser check covering form error recovery and keyboard tab order.']::text[],
    'Regular milestone check-ins covering full-stack architecture trade-offs, test coverage, and readable TypeScript patterns within isolated staging branches.',
    'Tell us about something you built and one technical challenge you solved.',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    3
  ),
  (
    (select id from public.hm_career_departments where slug = 'artificial-intelligence'),
    'ai-ml-engineer-intern',
    'AI/ML Engineer Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on mentorship recommendations, search relevance, machine learning experiments, and evaluation using approved, anonymised, or synthetic datasets.',
    ARRAY['Framing matching and search-relevance problems clearly before choosing model complexity.', 'Designing reproducible offline evaluation benchmarks using synthetic and anonymised datasets.', 'Balancing semantic retrieval with transparent rules around languages, topics, and availability.']::text[],
    ARRAY['Experimenting with lightweight ranking and query-expansion prototypes on synthetic mentor/learner datasets.', 'Measuring precision, calibration, and multilingual query handling without overfitting.', 'Documenting reproducible evaluation reports for engineering review.']::text[],
    ARRAY['Python data & ML fundamentals', 'Search ranking or recommendation basics', 'Clear experimental evaluation habits']::text[],
    ARRAY['Students or self-taught builders who enjoy applied NLP, retrieval, or evaluation beyond prompt wrappers.', 'Applicants who value privacy-preserving experimentation on synthetic/anonymised data.']::text[],
    ARRAY['Synthetic mentor-learner relevance benchmark comparing keyword matching with hybrid similarity.', 'Multilingual topic-taxonomy mapper tested across English and transliterated Indian queries.']::text[],
    'Weekly experiment design reviews emphasizing reproducible metrics and strict privacy boundaries—experiments use only approved synthetic or anonymised datasets.',
    'Describe an ML, ranking, or evaluation experiment you ran and how you judged whether it genuinely improved.',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    4
  ),
  (
    (select id from public.hm_career_departments where slug = 'artificial-intelligence'),
    'ai-automation-intern',
    'AI Automation Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on workflow automation, AI-assisted productivity, internal tools, and responsible AI experimentation with clear human oversight.',
    ARRAY['Identifying repetitive internal workflows where structured scripts outperform brittle AI prompts.', 'Building reliable human-in-the-loop automation checks and deterministic validations.', 'Evaluating accuracy, latency, failure modes, and data-minimization guardrails.']::text[],
    ARRAY['Prototyping internal content tagging helpers, FAQ taxonomy organizers, and QA scripts on synthetic inputs.', 'Building verification checklists so automation assists team judgment rather than replacing human decisions.', 'Writing concise operational runbooks for repeatable tooling.']::text[],
    ARRAY['Python or TypeScript scripting', 'JSON schemas, APIs, and structured prompts', 'Practical judgment on when not to use AI']::text[],
    ARRAY['Builders curious about practical developer tooling, scripts, and safe workflow automation.', 'Applicants excited by clean, verifiable internal utilities that save small teams real hours.']::text[],
    ARRAY['Deterministic broken-link and metadata validator script paired with an editorial readability summary helper.', 'Synthetic topic-classification pipeline with explicit confidence thresholds and human review flags.']::text[],
    'Regular pairing and architecture feedback centered on reliability, zero accidental data leakage, and human-in-the-loop safeguards.',
    'Share one workflow you automated (or would automate) and how you would keep mistakes from slipping through silently.',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    5
  ),
  (
    (select id from public.hm_career_departments where slug = 'product-design'),
    'ui-ux-design-intern',
    'UI/UX Design Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on user research, wireframes, interactive prototypes, usability testing, and design systems tailored to calm mentorship discovery.',
    ARRAY['Conducting structured user interviews and synthesizing actionable friction points without leading questions.', 'Translating complex flows (onboarding, discovery, booking clarity) into crisp, low-friction wireframes.', 'Maintaining consistent typography, spacing, contrast, and reusable Figma components.']::text[],
    ARRAY['Mapping learner discovery and mentor onboarding journeys to spot confusion early.', 'Prototyping responsive desktop and mobile screen flows aligned with Helpamart’s editorial visual system.', 'Supporting structured usability walkthroughs and documenting concrete interface improvements.']::text[],
    ARRAY['Figma component & auto-layout craft', 'User flow thinking & clean hierarchy', 'Mobile-first responsiveness & contrast sensitivity']::text[],
    ARRAY['Design students or self-taught designers with case studies showing how they reasoned through real problems.', 'Designers who appreciate editorial calm over cluttered dashboards.']::text[],
    ARRAY['Mobile filter drawer & empty-state redesign study for first-time learners exploring mentors.', 'Design-system token audit covering type scale, spacing rhythm, and focus visibility.']::text[],
    'Bi-weekly design critiques on problem framing, typographic craft, accessibility states, and rationale clarity.',
    'Walk us through a design decision you changed after observing someone struggle with a flow you created.',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    6
  ),
  (
    (select id from public.hm_career_departments where slug = 'product-design'),
    'graphic-design-intern',
    'Graphic Design Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on brand communication, educational graphics, social media creatives, and visual storytelling rooted in authentic mentorship.',
    ARRAY['Building recognizable editorial layouts that balance restraint, color discipline, and typographic voice.', 'Translating mentorship concepts and career insights into crisp, shareable visual explainers.', 'Preparing clean multi-format assets for web, LinkedIn, Instagram, and campus materials.']::text[],
    ARRAY['Designing educational carousel templates, mentor spotlight graphics, and Udaan 30 visual explainers.', 'Helping refine Helpamart’s visual asset library while avoiding noisy stock clutter.', 'Collaborating closely with Content and Community interns on cohesive storytelling campaigns.']::text[],
    ARRAY['Figma, Illustrator, or Canva editorial layout craft', 'Strong sense of typography and alignment', 'Visual storytelling portfolio samples']::text[],
    ARRAY['Creatives with college festival, club, publication, or personal visual-design work to share.', 'Designers drawn to modern editorial aesthetics rather than loud template graphics.']::text[],
    ARRAY['Six-slide editorial visual guide on preparing thoughtful questions for a 1:1 mentor session.', 'Campus mentorship poster series adapting Helpamart’s warm ivory, ink, and lime system.']::text[],
    'Constructive portfolio critiques focused on grid structure, typographic hierarchy, and brand consistency.',
    'Share a piece of visual communication you created and explain what you wanted the viewer to notice in the first three seconds.',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    7
  ),
  (
    (select id from public.hm_career_departments where slug = 'marketing-growth'),
    'digital-marketing-intern',
    'Digital Marketing Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on organic growth campaigns, marketing research, campaign analysis, and respectful audience engagement for learners and mentors.',
    ARRAY['Designing honest, student-helpful growth campaigns without clickbait or exaggerated claims.', 'Tracking organic funnel conversions and learning which messages resonate with distinct learner groups.', 'Coordinating content, landing messaging, and campus distribution cohesively.']::text[],
    ARRAY['Researching where aspiring professionals and students look for trustworthy career and skill guidance.', 'Planning small organic experiments across webinars, newsletters, and educational landing themes.', 'Preparing structured weekly learnings on campaign clarity and engagement.']::text[],
    ARRAY['Clear written communication', 'Analytical curiosity & spreadsheet comfort', 'Empathy for student & early-career audiences']::text[],
    ARRAY['Students or recent graduates curious about ethical startup growth and audience positioning.', 'Communicators who prefer substance and relevance over hype.']::text[],
    ARRAY['Zero-budget launch plan introducing 1:1 mentorship workshops to final-year engineering & arts students.', 'Landing-page messaging audit comparing clarity across different learner backgrounds.']::text[],
    'Weekly campaign brainstorms and honest post-campaign reviews emphasizing positioning, clarity, and ethical growth practices.',
    'How would you introduce Helpamart to college students with a limited marketing budget?',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    8
  ),
  (
    (select id from public.hm_career_departments where slug = 'marketing-growth'),
    'social-media-management-intern',
    'Social Media Management Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on LinkedIn and Instagram planning, brand storytelling, mentor spotlights, and thoughtful community conversation.',
    ARRAY['Building consistent editorial calendars tailored separately to LinkedIn and Instagram formats.', 'Turning authentic mentor advice and student questions into crisp visual and written posts.', 'Interpreting saves, shares, and comment quality rather than chasing shallow impressions.']::text[],
    ARRAY['Drafting recurring LinkedIn and Instagram series around real mentorship moments and Udaan 30 themes.', 'Collaborating with Graphic Design and Video Editing interns to ship cohesive weekly posts.', 'Engaging respectfully with student and mentor comments to spark helpful dialogue.']::text[],
    ARRAY['Editorial voice on LinkedIn & Instagram', 'Content calendar organization', 'Eye for clear visual hooks and captions']::text[],
    ARRAY['Storytellers who run student pages, clubs, newsletters, or personal LinkedIn/Instagram writing.', 'People who naturally spot insights worth sharing cleanly.']::text[],
    ARRAY['Two-week sample editorial calendar balancing mentor insights, student Q&As, and short study reels.', 'Rewriting an abstract career tip into a crisp, warm LinkedIn post with zero buzzwords.']::text[],
    'Editorial voice reviews, headline refinement feedback, and transparent performance retrospectives.',
    'How would you introduce Helpamart to college students with a limited marketing budget?',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    9
  ),
  (
    (select id from public.hm_career_departments where slug = 'marketing-growth'),
    'seo-intern',
    'SEO Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on keyword research, organic search visibility, on-page SEO, and helpful content optimisation across mentorship domains.',
    ARRAY['Mapping real student and career-switcher search intent instead of keyword stuffing.', 'Auditing title tags, meta descriptions, canonical links, internal linking, and structured data cleanly.', 'Measuring search-console impressions, click-through clarity, and topical coverage.']::text[],
    ARRAY['Conducting topic research around high-intent mentorship questions across tech, design, exams, and business.', 'Proposing clean title, H1/H2 structure, and internal link improvements for Helpamart public pages.', 'Partnering with Content Writing interns to create deeply helpful, indexable resource guides.']::text[],
    ARRAY['On-page SEO fundamentals', 'Analytical keyword & intent research', 'Familiarity with structured data & clean writing']::text[],
    ARRAY['Analytical thinkers who have grown a personal blog, student publication, or project page organically.', 'Candidates who believe good SEO starts with genuinely answering a reader’s question.']::text[],
    ARRAY['Topic cluster & internal linking blueprint connecting career-transition guides to mentor discovery.', 'Metadata and content-structure audit across five public educational landing pages.']::text[],
    'Bi-weekly technical & content SEO reviews covering search intent accuracy, clean structured markup, and editorial quality.',
    'How would you discover what first-time job seekers in India search for when they feel stuck—and avoid generic clickbait?',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    10
  ),
  (
    (select id from public.hm_career_departments where slug = 'content-communications'),
    'content-writing-intern',
    'Content Writing Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on educational articles, practical career guidance, mentor perspective pieces, and clear platform communication.',
    ARRAY['Writing crisp, warm, human prose that avoids empty clichés and respects the reader’s time.', 'Interviewing mentors and turning spoken insights into well-structured long-form guides.', 'Adapting tone cleanly across long-form articles, email notes, and UI microcopy.']::text[],
    ARRAY['Drafting grounded articles on preparing for mentorship calls, portfolio building, and career pivots.', 'Shaping mentor Q&A spotlights with authentic, non-exaggerated storytelling.', 'Refining help-centre explanations so processes stay crystal clear for new learners.']::text[],
    ARRAY['Clear, structured English writing (extra Indian language fluency a bonus)', 'Editorial curiosity & interviewing sensitivity', 'Ability to simplify complex advice cleanly']::text[],
    ARRAY['Writers with blogs, Substack/Medium essays, campus magazines, or well-crafted project documentation.', 'People who care deeply about clarity, rhythm, and factual honesty in words.']::text[],
    ARRAY['800-word practical guide: "How to prepare three honest questions before your first mentorship call."', 'Drafting a concise FAQ & microcopy pass for a multi-step web flow.']::text[],
    'Line-by-line editorial edits focused on structure, voice restraint, active phrasing, and clarity.',
    'Tell us about a piece you wrote that actually helped someone understand a confusing decision or topic.',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    11
  ),
  (
    (select id from public.hm_career_departments where slug = 'content-communications'),
    'video-editing-intern',
    'Video Editing Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on educational videos, short-form mentorship clips, mentor conversations, and calm visual storytelling.',
    ARRAY['Pacing educational conversations so key human insights land naturally without noisy distractions.', 'Clean typography, caption legibility, audio leveling, and colour consistency across formats.', 'Structuring horizontal explainers alongside crisp vertical clips for mobile viewers.']::text[],
    ARRAY['Editing short-form mentorship clips, mentor introductions, and platform walkthrough snippets.', 'Adding clean accessible captions, lower thirds, and understated visual transitions.', 'Collaborating with Social Media & Content interns on visual narrative structure.']::text[],
    ARRAY['Premiere Pro, DaVinci Resolve, CapCut, or Final Cut fluency', 'Clean audio balance & pacing sense', 'Editorial subtitle & typography care']::text[],
    ARRAY['Student creators or editors with YouTube explainers, short films, club recaps, or podcast edits.', 'Editors who prefer crisp pacing and clear sound over flashy templates.']::text[],
    ARRAY['60-second vertical cut from a mock mentor conversation highlighting one clear takeaway with captions.', 'Calm, two-minute product walkthrough storyboard for first-time learners.']::text[],
    'Frame-by-frame pacing notes, audio clarity checks, and storytelling structure coaching.',
    'Link a short video edit you made and tell us what you chose to cut out—and why cutting it made the story stronger.',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    12
  ),
  (
    (select id from public.hm_career_departments where slug = 'business-development'),
    'business-development-intern',
    'Business Development Intern',
    'draft',
    'Hybrid',
    'Mumbai / Remote (Flexible)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on market research, ecosystem growth opportunities, and supervised professional outreach with clear communication standards.',
    ARRAY['Mapping student, bootcamp, and early-career ecosystems systematically before sending outreach.', 'Writing personalized, respectful, zero-spam outreach emails that open real conversations.', 'Tracking outreach stages cleanly and learning from structured call notes.']::text[],
    ARRAY['Researching relevant student chapters, societies, and career-readiness teams across institutions.', 'Preparing tailored collaboration briefs and supporting supervised founder outreach calls.', 'Synthesizing feedback from prospective partners to refine Helpamart’s value communication.']::text[],
    ARRAY['Structured communication & note-taking', 'Desk research & spreadsheet hygiene', 'Calm, respectful follow-through']::text[],
    ARRAY['Initiative-takers who have organized college sponsorships, society events, or student partnerships.', 'People comfortable hearing questions, listening well, and summarizing clearly.']::text[],
    ARRAY['Curated landscape map of 25 student engineering/management clubs with tailored outreach angles.', 'Concise one-page institutional collaboration overview deck draft.']::text[],
    'Supervised outreach reviews, live call shadowing, and constructive feedback on written messaging and follow-up discipline.',
    'Describe a time you convinced a club, speaker, or partner to collaborate—what objection did you hear first and how did you respond?',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    13
  ),
  (
    (select id from public.hm_career_departments where slug = 'business-development'),
    'strategic-partnerships-intern',
    'Strategic Partnerships Intern',
    'draft',
    'Hybrid',
    'Mumbai / Remote (Flexible)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on identifying thoughtful collaborations with colleges, student organisations, and professional communities.',
    ARRAY['Designing mutually beneficial partnership formats (career sessions, mentor Q&As, portfolio clinics).', 'Preparing crisp partnership proposals anchored in student outcomes rather than vague promises.', 'Coordinating timelines cleanly with college placement cells, clubs, and community leads.']::text[],
    ARRAY['Building a vetted pipeline of colleges, student technical societies, and professional alumni groups.', 'Co-drafting workshop formats such as group mentorship orientations and Q&A roundtables.', 'Documenting partnership outcomes and student feedback for ongoing improvement.']::text[],
    ARRAY['Clear verbal and written coordination', 'Partnership proposal structuring', 'Reliability across timelines and follow-ups']::text[],
    ARRAY['Students or early professionals active in placement cells, technical chapters, or alumni networks.', 'Relationship builders who value long-term trust over one-off events.']::text[],
    ARRAY['Blueprint for a co-hosted 45-minute college career transition clinic with feedback capture.', 'Partnership tracker template covering outreach stage, mutual goals, and follow-up cadence.']::text[],
    'Mentored proposal reviews and co-hosted planning sessions inside supervised partnership workflows.',
    'If a college placement cell asked what their students gain from partnering with Helpamart without charging any fee, how would you structure a pilot session?',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    14
  ),
  (
    (select id from public.hm_career_departments where slug = 'mentor-relations'),
    'mentor-acquisition-intern',
    'Mentor Acquisition Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on identifying experienced professionals, building authentic relationships, and supporting smooth mentor onboarding.',
    ARRAY['Spotting thoughtful practitioners across engineering, design, research, startups, exams, and finance.', 'Writing warm, respectful invitations that convey why mentorship on Helpamart feels meaningful.', 'Helping prospective mentors articulate their background clearly during onboarding.']::text[],
    ARRAY['Researching domain specialists, builders, and educators who actively enjoy helping students.', 'Drafting tailored invitation notes for founder/team review—never automated spam blasts.', 'Capturing common mentor onboarding questions to simplify future profile guidance.']::text[],
    ARRAY['Thoughtful research & LinkedIn reading comprehension', 'Warm, respectful business writing', 'Comfort engaging with senior practitioners politely']::text[],
    ARRAY['Communicators who have invited guest speakers, panelists, or alumni mentors for college events.', 'People who genuinely appreciate the value of experienced practitioners sharing real lessons.']::text[],
    ARRAY['Research brief identifying 15 accomplished practitioners across five non-overlapping mentorship domains.', 'Three custom outreach note drafts explaining Helpamart’s mission without generic fluff.']::text[],
    'Direct feedback on prospect selection quality, personalized outreach tone, and onboarding clarity.',
    'How would you introduce Helpamart to a professional who has never considered becoming a mentor?',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    15
  ),
  (
    (select id from public.hm_career_departments where slug = 'mentor-relations'),
    'mentor-success-intern',
    'Mentor Success Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on mentor communication, onboarding assistance, structured feedback collection, and experience improvement.',
    ARRAY['Running thoughtful check-ins that surface friction in scheduling, profile clarity, or session preparation.', 'Turning qualitative mentor conversations into concise product and UX improvement briefs.', 'Building clear mentor resource guides without exposing sensitive operational systems.']::text[],
    ARRAY['Supporting new mentors as they structure clear session topics, availability habits, and bio introductions.', 'Designing and organizing short feedback surveys using only approved non-sensitive channels.', 'Compiling common questions and onboarding tips for Product and Operations teams.']::text[],
    ARRAY['Empathetic communication & active listening', 'Structured note-taking & synthesis', 'Process organization & kindness']::text[],
    ARRAY['People who naturally make speakers, teammates, or community members feel prepared and welcomed.', 'Applicants interested in customer/mentor experience and user-centered operations.']::text[],
    ARRAY['One-page "First Week Mentor Welcome Guide" helping new mentors write relatable introductions.', 'Structured synthesis framework organizing qualitative mentor feedback into actionable themes.']::text[],
    'Weekly coaching on stakeholder communication, expectation setting, and writing clear product-feedback memos.',
    'How would you introduce Helpamart to a professional who has never considered becoming a mentor?',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    16
  ),
  (
    (select id from public.hm_career_departments where slug = 'community-outreach'),
    'community-management-intern',
    'Community Management Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on student engagement, educational discussions, community activities, and respectful member feedback.',
    ARRAY['Moderating constructive peer conversations so first-time learners feel safe asking honest questions.', 'Designing recurring prompts, AMA themes, and topic threads that encourage practical sharing.', 'Distilling recurring learner questions into high-signal feedback for Content and Product.']::text[],
    ARRAY['Curating weekly educational discussion prompts across career, skills, exams, and projects.', 'Highlighting thoughtful community answers and flagging off-topic or unsafe behavior under supervision.', 'Gathering structured learner suggestions to inform community circles.']::text[],
    ARRAY['Community facilitation & warm tone', 'Moderation judgment & empathy', 'Consistent engagement rhythm']::text[],
    ARRAY['Students who have nurtured active college clubs, Discord/WhatsApp study groups, or peer forums.', 'People who enjoy bringing thoughtful questions and helpful peers into the same room.']::text[],
    ARRAY['Four-week theme calendar for Helpamart Community Circles tailored to students preparing for transitions.', 'Short community guidelines summary focused on constructive feedback and mutual respect.']::text[],
    'Weekly community health reviews, tone coaching, and clear escalation boundaries for moderation decisions.',
    'Tell us about a group or community you helped stay active and respectful—what kept people coming back?',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    17
  ),
  (
    (select id from public.hm_career_departments where slug = 'community-outreach'),
    'campus-ambassador-intern',
    'Campus Ambassador Intern',
    'draft',
    'Hybrid',
    'Campus / Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on college communities, student awareness programmes, peer engagement, and campus mentorship initiatives.',
    ARRAY['Organizing focused student conversations, Q&A circles, and awareness drives on campus.', 'Gathering authentic feedback from peers in different academic years and degree streams.', 'Coordinating transparently between campus student groups and the Helpamart team.']::text[],
    ARRAY['Hosting small peer orientation circles introducing how mentorship works honestly on campus.', 'Sharing helpful campus feedback—what guidance topics classmates actually struggle to find.', 'Partnering with departmental clubs to promote open, no-fee learning events.']::text[],
    ARRAY['Campus network & initiative', 'Clear speaking and organizing skills', 'Honesty & reliability representing Helpamart']::text[],
    ARRAY['Undergraduate or postgraduate students eager to make mentorship accessible within their college.', 'Connectors who love helping juniors and batchmates discover clarity early.']::text[],
    ARRAY['Plan for a 45-minute peer discussion circle on navigating internships, research, or non-linear careers.', 'Campus needs snapshot summarizing top five questions from first- and final-year peers.']::text[],
    'Bi-weekly check-ins with outreach leads, event playbook templates, and clear public representation guidelines.',
    'How would you organize a genuinely helpful 30-student mentorship awareness session on your campus without any paid advertising?',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    18
  ),
  (
    (select id from public.hm_career_departments where slug = 'operations'),
    'platform-operations-intern',
    'Platform Operations Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on process documentation, supervised quality checks, and calm operational coordination—without access to sensitive financial or production admin systems.',
    ARRAY['Documenting crisp standard operating procedures so processes remain predictable as teams grow.', 'Running supervised quality checklists on public guides, copy consistency, and onboarding clarity.', 'Coordinating cross-functional handoffs calmly when issues or edge cases arise.']::text[],
    ARRAY['Reviewing public documentation, onboarding walkthroughs, and FAQ accuracy in staging environments.', 'Creating clear checklists for recurring programme and content workflows.', 'Logging structured quality findings for Engineering and Product prioritization without accessing private user data.']::text[],
    ARRAY['High attention to detail & checklist discipline', 'Clear documentation (Notion/Docs/Markdown)', 'Structured problem isolation']::text[],
    ARRAY['Organized thinkers who notice tiny broken flows and enjoy making operations smoother for everyone.', 'Students or graduates curious about how startup operations keep trust high.']::text[],
    ARRAY['Clear multi-step checklist auditing public discovery and help pages for broken copy or unclear expectations.', 'Concise SOP document mapping how a non-sensitive support inquiry should be triaged.']::text[],
    'Supervised operations reviews emphasizing documentation precision, zero unverified assumptions, and strict least-privilege data boundaries.',
    'Describe a messy process (college event, team project, or club handover) you turned into a clear checklist or workflow.',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    19
  ),
  (
    (select id from public.hm_career_departments where slug = 'operations'),
    'customer-support-intern',
    'Customer Support Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on supervised user assistance, FAQ maintenance, and clear support documentation with warm, respectful communication.',
    ARRAY['Writing empathetic, accurate responses that resolve questions cleanly on the first reply.', 'Identifying patterns in user confusion and turning recurring questions into self-serve FAQs.', 'Following strict privacy boundaries while coordinating supervised support escalations.']::text[],
    ARRAY['Drafting helpful FAQ updates, how-to explanations, and template replies for supervisor approval.', 'Helping categorize common public questions from students and prospective mentors using anonymised summaries.', 'Testing help documentation against real user flows in staging environments.']::text[],
    ARRAY['Warm, calm, unambiguous written communication', 'Empathy under pressure & careful listening', 'Multilingual comprehension in Indian languages helpful']::text[],
    ARRAY['Patient communicators who genuinely enjoy helping people get unstuck clearly and politely.', 'Applicants who value clear answers without robotic boilerplate.']::text[],
    ARRAY['Rewriting three confusing technical answers into calm, plain-language help articles for students.', 'Structured escalation decision table distinguishing user confusion from engineering bugs.']::text[],
    'Supervised support communication reviews focused on accuracy, kindness, and strict data-privacy etiquette.',
    'Draft a calm, helpful four-sentence reply to a worried student who asks whether mentorship sessions have any hidden fee.',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    20
  ),
  (
    (select id from public.hm_career_departments where slug = 'research-analytics'),
    'data-analyst-intern',
    'Data Analyst Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on approved anonymised metrics, lightweight dashboards, performance analysis, and learner engagement trends.',
    ARRAY['Asking sharp product questions before building charts so analysis drives clear decisions.', 'Cleaning, aggregating, and visualizing anonymised funnel trends accurately without misleading scales.', 'Communicating caveats, sample sizes, and uncertainty clearly to non-technical stakeholders.']::text[],
    ARRAY['Analyzing approved anonymised or synthetic funnel and discovery engagement datasets.', 'Building clear visual summaries of topic demand, search zero-result patterns, and guide readership.', 'Writing reproducible SQL or Python notebooks strictly on anonymised/synthetic snapshots.']::text[],
    ARRAY['SQL, Python/Pandas, or clean spreadsheet modeling', 'Clear chart design & statistical sanity checking', 'Comfort summarizing findings in plain English']::text[],
    ARRAY['Students or graduates who enjoy turning messy numbers into honest, one-page answers.', 'Analysts who verify denominators and edge cases before presenting numbers.']::text[],
    ARRAY['Funnel drop-off and search-topic gap memo built on a synthetic discovery-event dataset.', 'Clean cohort retention & content-readership visualization report with stated limitations.']::text[],
    'Weekly analytical reviews focused on metric definitions, sample-size discipline, and strict privacy compliance using anonymised data only.',
    'Share an analysis project where the data surprised your initial assumption—how did you check that the result wasn’t a measurement artifact?',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    21
  ),
  (
    (select id from public.hm_career_departments where slug = 'research-analytics'),
    'market-research-intern',
    'Market Research Intern',
    'draft',
    'Remote',
    'Remote (India)',
    NULL,
    NULL,
    'Unpaid Learning Internship',
    'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    NULL,
    NULL,
    NULL,
    'Focus on education technology, mentorship trends across India, competitor analysis, and real student requirement research.',
    ARRAY['Designing unbiased student/professional surveys and structured qualitative interview guides.', 'Comparing platform positioning, pricing transparency, and trust gaps rigorously.', 'Synthesizing primary & secondary research into concise product and outreach recommendations.']::text[],
    ARRAY['Researching how learners across Tier 1, Tier 2, and Tier 3 cities discover career guidance today.', 'Evaluating regional-language accessibility needs and mentorship pricing expectations across segments.', 'Delivering well-sourced, decision-ready research memos with clear limitations.']::text[],
    ARRAY['Structured primary & secondary research craft', 'Clear executive synthesis & citation discipline', 'Curiosity about education, careers & India’s regional diversity']::text[],
    ARRAY['Curious researchers from any discipline who have authored reports, survey studies, or market analyses.', 'Thinkers who verify primary sources instead of repeating generic statistics.']::text[],
    ARRAY['Comparative landscape memo evaluating mentorship accessibility across three student personas in India.', 'Unbiased 8-question survey design exploring why students hesitate to book 1:1 guidance.']::text[],
    'Research methodology reviews covering question neutrality, source verification, and concise decision-oriented writing.',
    'How would you research whether college students outside metro cities prefer short 1:1 calls or structured 30-day tracks—without asking leading questions?',
    ARRAY['Submit your concise application form and PDF resume—no Helpamart account required.', 'Initial human review focused on curiosity, clarity of thought, and relevant project examples.', 'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.', 'Clear confirmation of scope, supervision cadence, and schedule before starting.']::text[],
    '[{"question":"Do I need prior work experience to apply?","answer":"No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed."},{"question":"Will I have to build free production work as an interview test?","answer":"No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening."},{"question":"Is this internship paid or guaranteed to convert to a full-time role?","answer":"This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed."},{"question":"Is there any registration or programme fee?","answer":"Helpamart does not charge any application, registration, training or internship participation fee."}]'::jsonb,
    22
  )
on conflict (slug) do nothing;

notify pgrst, 'reload schema';
