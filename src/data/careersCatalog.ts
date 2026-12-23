export type CareerWorkMode = 'Remote' | 'Hybrid' | 'On-site'
export type CareerJobStatus = 'draft' | 'published' | 'closed'
export type CareerApplicationStatus =
  | 'received'
  | 'under_review'
  | 'shortlisted'
  | 'interview_scheduled'
  | 'selected'
  | 'rejected'
  | 'withdrawn'

export interface CareerDepartment {
  id?: string
  slug: string
  name: string
  description: string
  sortOrder: number
}

export interface CareerFaqItem {
  question: string
  answer: string
}

export interface CareerJob {
  id?: string
  departmentSlug: string
  departmentName: string
  slug: string
  title: string
  status: CareerJobStatus
  workMode: CareerWorkMode
  location: string
  duration: string | null
  weeklyCommitment: string | null
  internshipType: string
  compensationSummary: string
  eligibilityNotes: string | null
  applicationDeadline: string | null
  openingsCount: number | null
  aboutRole: string
  whatYouWillLearn: string[]
  whatYouWillWorkOn: string[]
  helpfulSkills: string[]
  whoShouldApply: string[]
  sampleProjects: string[]
  supervisionFeedback: string
  roleQuestion: string
  applicationProcess: string[]
  faqs: CareerFaqItem[]
  sortOrder: number
  publishedAt?: string | null
  closedAt?: string | null
  updatedAt?: string | null
}

export const PUBLIC_CAREERS_EMAIL = 'hello@helpamart.com'

export const COMPENSATION_DISCLOSURE_TEXT =
  'This is an unpaid internship. Interns who successfully complete the programme and fulfil the agreed requirements will receive a certificate of completion. High-performing interns may be considered for future paid opportunities, subject to performance, business requirements and available positions. A paid position is not guaranteed.'

export const ZERO_FEE_DISCLOSURE_TEXT =
  'Helpamart does not charge any application, registration, training or internship participation fee.'

export const FOUNDING_INTERNS_BENEFITS: readonly { title: string; detail: string }[] = [
  {
    title: 'Practical learning opportunities',
    detail: 'Work on scoped real-world deliverables across product, engineering, design, research, or mentorship.',
  },
  {
    title: 'Exposure to an early-stage startup',
    detail: 'See how product decisions, community trust, and operational quality come together inside a growing platform.',
  },
  {
    title: 'Collaborative project experience',
    detail: 'Partner closely with founders and fellow interns across technical, content, and mentor-facing functions.',
  },
  {
    title: 'Professional skill development',
    detail: 'Strengthen communication, structured problem-solving, documentation habits, and domain craft.',
  },
  {
    title: 'Constructive feedback',
    detail: 'Receive clear review notes and regular check-ins designed to help you leave stronger than you arrived.',
  },
  {
    title: 'Internship completion certificate',
    detail: 'Awarded upon fulfilling the agreed internship tenure, project milestones, and review requirements.',
  },
  {
    title: 'Consideration for future paid opportunities',
    detail: 'Strong contributors may be considered if paid roles open later, subject to business needs and performance—never guaranteed upfront.',
  },
]

export const DEFAULT_APPLICATION_PROCESS: readonly string[] = [
  'Submit your concise application form and PDF resume—no Helpamart account required.',
  'Initial human review focused on curiosity, clarity of thought, and relevant project examples.',
  'Short conversation with the Helpamart team to discuss learning goals and mutual expectations.',
  'Clear confirmation of scope, supervision cadence, and schedule before starting.',
]

export const DEFAULT_ROLE_FAQS: readonly CareerFaqItem[] = [
  {
    question: 'Do I need prior work experience to apply?',
    answer:
      'No prior corporate experience is required. Well-documented college assignments, personal projects, portfolios, writing samples, or student community initiatives are warmly welcomed.',
  },
  {
    question: 'Will I have to build free production work as an interview test?',
    answer:
      'No. We review your application answers, past projects, and conversation clarity. We do not assign unpaid production deliverables during screening.',
  },
  {
    question: 'Is this internship paid or guaranteed to convert to a full-time role?',
    answer:
      COMPENSATION_DISCLOSURE_TEXT,
  },
  {
    question: 'Is there any registration or programme fee?',
    answer:
      ZERO_FEE_DISCLOSURE_TEXT,
  },
]

export const CAREER_DEPARTMENTS: CareerDepartment[] = [
  {
    slug: 'engineering-technology',
    name: 'Engineering & Technology',
    description: 'Building fast, accessible interfaces, reliable APIs, and dependable platform workflows.',
    sortOrder: 1,
  },
  {
    slug: 'artificial-intelligence',
    name: 'Artificial Intelligence',
    description: 'Exploring discovery relevance, structured evaluation, and responsible productivity tooling.',
    sortOrder: 2,
  },
  {
    slug: 'product-design',
    name: 'Product & Design',
    description: 'Shaping human-centered research, calm interfaces, and thoughtful visual storytelling.',
    sortOrder: 3,
  },
  {
    slug: 'marketing-growth',
    name: 'Marketing & Growth',
    description: 'Connecting learners across colleges and early careers through organic storytelling and search.',
    sortOrder: 4,
  },
  {
    slug: 'content-communications',
    name: 'Content & Communications',
    description: 'Crafting honest career guides, mentor perspectives, and educational multimedia.',
    sortOrder: 5,
  },
  {
    slug: 'business-development',
    name: 'Business Development',
    description: 'Researching growth ecosystems and building institutional and campus collaborations.',
    sortOrder: 6,
  },
  {
    slug: 'mentor-relations',
    name: 'Mentor Relations',
    description: 'Inviting thoughtful practitioners onto Helpamart and supporting a great hosting experience.',
    sortOrder: 7,
  },
  {
    slug: 'community-outreach',
    name: 'Community & Outreach',
    description: 'Cultivating respectful peer conversations and campus chapters across cities and colleges.',
    sortOrder: 8,
  },
  {
    slug: 'operations',
    name: 'Operations',
    description: 'Keeping onboarding quality checks, process notes, and learner support calm and reliable.',
    sortOrder: 9,
  },
  {
    slug: 'research-analytics',
    name: 'Research & Analytics',
    description: 'Turning anonymised product signals and education market research into clear product insights.',
    sortOrder: 10,
  },
]

function makeRole(
  input: Omit<
    CareerJob,
    | 'status'
    | 'internshipType'
    | 'compensationSummary'
    | 'duration'
    | 'weeklyCommitment'
    | 'eligibilityNotes'
    | 'applicationDeadline'
    | 'openingsCount'
    | 'applicationProcess'
    | 'faqs'
  > & Partial<Pick<CareerJob, 'faqs' | 'applicationProcess'>>,
): CareerJob {
  return {
    status: 'draft',
    internshipType: 'Unpaid Learning Internship',
    compensationSummary:
      'Unpaid internship · Certificate of Completion upon fulfilment (future paid roles not guaranteed)',
    duration: null,
    weeklyCommitment: null,
    eligibilityNotes: null,
    applicationDeadline: null,
    openingsCount: null,
    applicationProcess: [...DEFAULT_APPLICATION_PROCESS],
    faqs: [...DEFAULT_ROLE_FAQS],
    ...input,
  }
}

// Keep draft templates out of public bundles when only the department list is used.
export const PREPARED_CAREER_ROLES: CareerJob[] = /* @__PURE__ */ ((): CareerJob[] => [
  // 1. Engineering & Technology (3)
  makeRole({
    departmentSlug: 'engineering-technology',
    departmentName: 'Engineering & Technology',
    slug: 'frontend-developer-intern',
    title: 'Frontend Developer Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 1,
    aboutRole:
      'Focus on React, TypeScript, responsive interfaces, accessibility, performance, and user experience across student and mentor journeys.',
    whatYouWillLearn: [
      'Structuring maintainable React and TypeScript UI components without over-engineering.',
      'Semantic HTML, keyboard navigation, ARIA states, and prefers-reduced-motion accessibility.',
      'Core Web Vitals habits, bundle hygiene, and clean CSS design systems with Tailwind CSS.',
    ],
    whatYouWillWorkOn: [
      'Refining responsive interface views for mentorship discovery, profile pages, and guides in isolated branches.',
      'Auditing forms and navigation flows for contrast, mobile tap targets, and screen-reader clarity.',
      'Writing component and UI regression tests before submitting pull requests for mentor review.',
    ],
    helpfulSkills: [
      'React & TypeScript fundamentals',
      'HTML5, CSS3, and responsive layouts',
      'Git workflow and pull request discipline',
      'Curiosity about web accessibility',
    ],
    whoShouldApply: [
      'Students or recent graduates who have built personal, hackathon, or college web projects with React.',
      'Builders who care about readable typography, fast loading, and calm, clutter-free interfaces.',
    ],
    sampleProjects: [
      'Accessible keyboard-navigable filter bar prototype in an isolated sandbox branch.',
      'Mobile viewport layout audit and responsive polish for mentorship discovery cards.',
    ],
    supervisionFeedback:
      'Weekly code reviews, UI architecture walkthroughs, and constructive written feedback on pull requests—working exclusively in isolated feature branches without unrestricted production database access.',
    roleQuestion: 'Tell us about something you built and one technical challenge you solved.',
  }),
  makeRole({
    departmentSlug: 'engineering-technology',
    departmentName: 'Engineering & Technology',
    slug: 'backend-developer-intern',
    title: 'Backend Developer Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 2,
    aboutRole:
      'Focus on API development, PostgreSQL, Supabase, backend testing, and secure data handling in isolated development environments.',
    whatYouWillLearn: [
      'Designing defensive API handlers with input validation, idempotency, and safe error handling.',
      'PostgreSQL schema modeling, Row Level Security principles, and repeatable SQL migration testing.',
      'Automated backend integration testing using Node test runner and isolated local Postgres instances.',
    ],
    whatYouWillWorkOn: [
      'Prototyping server endpoints, validation helpers, and webhook/email reliability tests in local sandboxes.',
      'Writing isolated PostgreSQL schema checks and seed fixtures without touching production data or credentials.',
      'Documenting API request/response contracts and boundary conditions clearly.',
    ],
    helpfulSkills: [
      'TypeScript or Node.js basics',
      'Relational databases & SQL fundamentals',
      'Understanding HTTP APIs and status codes',
      'Attention to edge cases and validation',
    ],
    whoShouldApply: [
      'Students or early-career developers interested in API correctness, data integrity, and security.',
      'Candidates who enjoy understanding how requests travel from browser to database cleanly.',
    ],
    sampleProjects: [
      'Idempotent form-submission endpoint with automated duplicate-request unit tests in a mock sandbox.',
      'Local PostgreSQL migration verification script checking constraints with synthetic rows.',
    ],
    supervisionFeedback:
      'Structured code reviews and threat-modeling walkthroughs inside local/test environments only—interns never receive production credentials, payment keys, or direct access to private user records.',
    roleQuestion: 'Describe a backend bug, race condition, or API edge case you handled or analyzed.',
  }),
  makeRole({
    departmentSlug: 'engineering-technology',
    departmentName: 'Engineering & Technology',
    slug: 'full-stack-developer-intern',
    title: 'Full-Stack Developer Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 3,
    aboutRole:
      'Focus on end-to-end feature development, frontend and backend integration, and automated testing across Helpamart learning tracks.',
    whatYouWillLearn: [
      'Connecting React/TypeScript interfaces cleanly with stateless serverless API routes.',
      'Managing loading states, retry UX, and end-to-end browser test verification.',
      'Shipping cohesive small slices from data model through polished accessible UI.',
    ],
    whatYouWillWorkOn: [
      'Building self-contained product features end-to-end in staging/development branches.',
      'Connecting form validation on frontend and backend without leaking internal errors.',
      'Adding automated unit and browser smoke tests using synthetic test fixtures.',
    ],
    helpfulSkills: [
      'React + TypeScript on the frontend',
      'Node.js REST APIs and SQL basics',
      'End-to-end debugging across network & state',
    ],
    whoShouldApply: [
      'Tinkerers who have shipped full small projects (frontend + backend + DB) during coursework or independently.',
      'People comfortable moving smoothly between UI craft and clean server logic.',
    ],
    sampleProjects: [
      'End-to-end directory search and saved-draft form prototype running against synthetic API data.',
      'Automated browser check covering form error recovery and keyboard tab order.',
    ],
    supervisionFeedback:
      'Regular milestone check-ins covering full-stack architecture trade-offs, test coverage, and readable TypeScript patterns within isolated staging branches.',
    roleQuestion: 'Tell us about something you built and one technical challenge you solved.',
  }),

  // 2. Artificial Intelligence (2)
  makeRole({
    departmentSlug: 'artificial-intelligence',
    departmentName: 'Artificial Intelligence',
    slug: 'ai-ml-engineer-intern',
    title: 'AI/ML Engineer Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 4,
    aboutRole:
      'Focus on mentorship recommendations, search relevance, machine learning experiments, and evaluation using approved, anonymised, or synthetic datasets.',
    whatYouWillLearn: [
      'Framing matching and search-relevance problems clearly before choosing model complexity.',
      'Designing reproducible offline evaluation benchmarks using synthetic and anonymised datasets.',
      'Balancing semantic retrieval with transparent rules around languages, topics, and availability.',
    ],
    whatYouWillWorkOn: [
      'Experimenting with lightweight ranking and query-expansion prototypes on synthetic mentor/learner datasets.',
      'Measuring precision, calibration, and multilingual query handling without overfitting.',
      'Documenting reproducible evaluation reports for engineering review.',
    ],
    helpfulSkills: [
      'Python data & ML fundamentals',
      'Search ranking or recommendation basics',
      'Clear experimental evaluation habits',
    ],
    whoShouldApply: [
      'Students or self-taught builders who enjoy applied NLP, retrieval, or evaluation beyond prompt wrappers.',
      'Applicants who value privacy-preserving experimentation on synthetic/anonymised data.',
    ],
    sampleProjects: [
      'Synthetic mentor-learner relevance benchmark comparing keyword matching with hybrid similarity.',
      'Multilingual topic-taxonomy mapper tested across English and transliterated Indian queries.',
    ],
    supervisionFeedback:
      'Weekly experiment design reviews emphasizing reproducible metrics and strict privacy boundaries—experiments use only approved synthetic or anonymised datasets.',
    roleQuestion:
      'Describe an ML, ranking, or evaluation experiment you ran and how you judged whether it genuinely improved.',
  }),
  makeRole({
    departmentSlug: 'artificial-intelligence',
    departmentName: 'Artificial Intelligence',
    slug: 'ai-automation-intern',
    title: 'AI Automation Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 5,
    aboutRole:
      'Focus on workflow automation, AI-assisted productivity, internal tools, and responsible AI experimentation with clear human oversight.',
    whatYouWillLearn: [
      'Identifying repetitive internal workflows where structured scripts outperform brittle AI prompts.',
      'Building reliable human-in-the-loop automation checks and deterministic validations.',
      'Evaluating accuracy, latency, failure modes, and data-minimization guardrails.',
    ],
    whatYouWillWorkOn: [
      'Prototyping internal content tagging helpers, FAQ taxonomy organizers, and QA scripts on synthetic inputs.',
      'Building verification checklists so automation assists team judgment rather than replacing human decisions.',
      'Writing concise operational runbooks for repeatable tooling.',
    ],
    helpfulSkills: [
      'Python or TypeScript scripting',
      'JSON schemas, APIs, and structured prompts',
      'Practical judgment on when not to use AI',
    ],
    whoShouldApply: [
      'Builders curious about practical developer tooling, scripts, and safe workflow automation.',
      'Applicants excited by clean, verifiable internal utilities that save small teams real hours.',
    ],
    sampleProjects: [
      'Deterministic broken-link and metadata validator script paired with an editorial readability summary helper.',
      'Synthetic topic-classification pipeline with explicit confidence thresholds and human review flags.',
    ],
    supervisionFeedback:
      'Regular pairing and architecture feedback centered on reliability, zero accidental data leakage, and human-in-the-loop safeguards.',
    roleQuestion:
      'Share one workflow you automated (or would automate) and how you would keep mistakes from slipping through silently.',
  }),

  // 3. Product & Design (2)
  makeRole({
    departmentSlug: 'product-design',
    departmentName: 'Product & Design',
    slug: 'ui-ux-design-intern',
    title: 'UI/UX Design Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 6,
    aboutRole:
      'Focus on user research, wireframes, interactive prototypes, usability testing, and design systems tailored to calm mentorship discovery.',
    whatYouWillLearn: [
      'Conducting structured user interviews and synthesizing actionable friction points without leading questions.',
      'Translating complex flows (onboarding, discovery, booking clarity) into crisp, low-friction wireframes.',
      'Maintaining consistent typography, spacing, contrast, and reusable Figma components.',
    ],
    whatYouWillWorkOn: [
      'Mapping learner discovery and mentor onboarding journeys to spot confusion early.',
      'Prototyping responsive desktop and mobile screen flows aligned with Helpamart’s editorial visual system.',
      'Supporting structured usability walkthroughs and documenting concrete interface improvements.',
    ],
    helpfulSkills: [
      'Figma component & auto-layout craft',
      'User flow thinking & clean hierarchy',
      'Mobile-first responsiveness & contrast sensitivity',
    ],
    whoShouldApply: [
      'Design students or self-taught designers with case studies showing how they reasoned through real problems.',
      'Designers who appreciate editorial calm over cluttered dashboards.',
    ],
    sampleProjects: [
      'Mobile filter drawer & empty-state redesign study for first-time learners exploring mentors.',
      'Design-system token audit covering type scale, spacing rhythm, and focus visibility.',
    ],
    supervisionFeedback:
      'Bi-weekly design critiques on problem framing, typographic craft, accessibility states, and rationale clarity.',
    roleQuestion:
      'Walk us through a design decision you changed after observing someone struggle with a flow you created.',
  }),
  makeRole({
    departmentSlug: 'product-design',
    departmentName: 'Product & Design',
    slug: 'graphic-design-intern',
    title: 'Graphic Design Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 7,
    aboutRole:
      'Focus on brand communication, educational graphics, social media creatives, and visual storytelling rooted in authentic mentorship.',
    whatYouWillLearn: [
      'Building recognizable editorial layouts that balance restraint, color discipline, and typographic voice.',
      'Translating mentorship concepts and career insights into crisp, shareable visual explainers.',
      'Preparing clean multi-format assets for web, LinkedIn, Instagram, and campus materials.',
    ],
    whatYouWillWorkOn: [
      'Designing educational carousel templates, mentor spotlight graphics, and Udaan 30 visual explainers.',
      'Helping refine Helpamart’s visual asset library while avoiding noisy stock clutter.',
      'Collaborating closely with Content and Community interns on cohesive storytelling campaigns.',
    ],
    helpfulSkills: [
      'Figma, Illustrator, or Canva editorial layout craft',
      'Strong sense of typography and alignment',
      'Visual storytelling portfolio samples',
    ],
    whoShouldApply: [
      'Creatives with college festival, club, publication, or personal visual-design work to share.',
      'Designers drawn to modern editorial aesthetics rather than loud template graphics.',
    ],
    sampleProjects: [
      'Six-slide editorial visual guide on preparing thoughtful questions for a 1:1 mentor session.',
      'Campus mentorship poster series adapting Helpamart’s warm ivory, ink, and lime system.',
    ],
    supervisionFeedback:
      'Constructive portfolio critiques focused on grid structure, typographic hierarchy, and brand consistency.',
    roleQuestion:
      'Share a piece of visual communication you created and explain what you wanted the viewer to notice in the first three seconds.',
  }),

  // 4. Marketing & Growth (3)
  makeRole({
    departmentSlug: 'marketing-growth',
    departmentName: 'Marketing & Growth',
    slug: 'digital-marketing-intern',
    title: 'Digital Marketing Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 8,
    aboutRole:
      'Focus on organic growth campaigns, marketing research, campaign analysis, and respectful audience engagement for learners and mentors.',
    whatYouWillLearn: [
      'Designing honest, student-helpful growth campaigns without clickbait or exaggerated claims.',
      'Tracking organic funnel conversions and learning which messages resonate with distinct learner groups.',
      'Coordinating content, landing messaging, and campus distribution cohesively.',
    ],
    whatYouWillWorkOn: [
      'Researching where aspiring professionals and students look for trustworthy career and skill guidance.',
      'Planning small organic experiments across webinars, newsletters, and educational landing themes.',
      'Preparing structured weekly learnings on campaign clarity and engagement.',
    ],
    helpfulSkills: [
      'Clear written communication',
      'Analytical curiosity & spreadsheet comfort',
      'Empathy for student & early-career audiences',
    ],
    whoShouldApply: [
      'Students or recent graduates curious about ethical startup growth and audience positioning.',
      'Communicators who prefer substance and relevance over hype.',
    ],
    sampleProjects: [
      'Zero-budget launch plan introducing 1:1 mentorship workshops to final-year engineering & arts students.',
      'Landing-page messaging audit comparing clarity across different learner backgrounds.',
    ],
    supervisionFeedback:
      'Weekly campaign brainstorms and honest post-campaign reviews emphasizing positioning, clarity, and ethical growth practices.',
    roleQuestion:
      'How would you introduce Helpamart to college students with a limited marketing budget?',
  }),
  makeRole({
    departmentSlug: 'marketing-growth',
    departmentName: 'Marketing & Growth',
    slug: 'social-media-management-intern',
    title: 'Social Media Management Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 9,
    aboutRole:
      'Focus on LinkedIn and Instagram planning, brand storytelling, mentor spotlights, and thoughtful community conversation.',
    whatYouWillLearn: [
      'Building consistent editorial calendars tailored separately to LinkedIn and Instagram formats.',
      'Turning authentic mentor advice and student questions into crisp visual and written posts.',
      'Interpreting saves, shares, and comment quality rather than chasing shallow impressions.',
    ],
    whatYouWillWorkOn: [
      'Drafting recurring LinkedIn and Instagram series around real mentorship moments and Udaan 30 themes.',
      'Collaborating with Graphic Design and Video Editing interns to ship cohesive weekly posts.',
      'Engaging respectfully with student and mentor comments to spark helpful dialogue.',
    ],
    helpfulSkills: [
      'Editorial voice on LinkedIn & Instagram',
      'Content calendar organization',
      'Eye for clear visual hooks and captions',
    ],
    whoShouldApply: [
      'Storytellers who run student pages, clubs, newsletters, or personal LinkedIn/Instagram writing.',
      'People who naturally spot insights worth sharing cleanly.',
    ],
    sampleProjects: [
      'Two-week sample editorial calendar balancing mentor insights, student Q&As, and short study reels.',
      'Rewriting an abstract career tip into a crisp, warm LinkedIn post with zero buzzwords.',
    ],
    supervisionFeedback:
      'Editorial voice reviews, headline refinement feedback, and transparent performance retrospectives.',
    roleQuestion:
      'How would you introduce Helpamart to college students with a limited marketing budget?',
  }),
  makeRole({
    departmentSlug: 'marketing-growth',
    departmentName: 'Marketing & Growth',
    slug: 'seo-intern',
    title: 'SEO Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 10,
    aboutRole:
      'Focus on keyword research, organic search visibility, on-page SEO, and helpful content optimisation across mentorship domains.',
    whatYouWillLearn: [
      'Mapping real student and career-switcher search intent instead of keyword stuffing.',
      'Auditing title tags, meta descriptions, canonical links, internal linking, and structured data cleanly.',
      'Measuring search-console impressions, click-through clarity, and topical coverage.',
    ],
    whatYouWillWorkOn: [
      'Conducting topic research around high-intent mentorship questions across tech, design, exams, and business.',
      'Proposing clean title, H1/H2 structure, and internal link improvements for Helpamart public pages.',
      'Partnering with Content Writing interns to create deeply helpful, indexable resource guides.',
    ],
    helpfulSkills: [
      'On-page SEO fundamentals',
      'Analytical keyword & intent research',
      'Familiarity with structured data & clean writing',
    ],
    whoShouldApply: [
      'Analytical thinkers who have grown a personal blog, student publication, or project page organically.',
      'Candidates who believe good SEO starts with genuinely answering a reader’s question.',
    ],
    sampleProjects: [
      'Topic cluster & internal linking blueprint connecting career-transition guides to mentor discovery.',
      'Metadata and content-structure audit across five public educational landing pages.',
    ],
    supervisionFeedback:
      'Bi-weekly technical & content SEO reviews covering search intent accuracy, clean structured markup, and editorial quality.',
    roleQuestion:
      'How would you discover what first-time job seekers in India search for when they feel stuck—and avoid generic clickbait?',
  }),

  // 5. Content & Communications (2)
  makeRole({
    departmentSlug: 'content-communications',
    departmentName: 'Content & Communications',
    slug: 'content-writing-intern',
    title: 'Content Writing Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 11,
    aboutRole:
      'Focus on educational articles, practical career guidance, mentor perspective pieces, and clear platform communication.',
    whatYouWillLearn: [
      'Writing crisp, warm, human prose that avoids empty clichés and respects the reader’s time.',
      'Interviewing mentors and turning spoken insights into well-structured long-form guides.',
      'Adapting tone cleanly across long-form articles, email notes, and UI microcopy.',
    ],
    whatYouWillWorkOn: [
      'Drafting grounded articles on preparing for mentorship calls, portfolio building, and career pivots.',
      'Shaping mentor Q&A spotlights with authentic, non-exaggerated storytelling.',
      'Refining help-centre explanations so processes stay crystal clear for new learners.',
    ],
    helpfulSkills: [
      'Clear, structured English writing (extra Indian language fluency a bonus)',
      'Editorial curiosity & interviewing sensitivity',
      'Ability to simplify complex advice cleanly',
    ],
    whoShouldApply: [
      'Writers with blogs, Substack/Medium essays, campus magazines, or well-crafted project documentation.',
      'People who care deeply about clarity, rhythm, and factual honesty in words.',
    ],
    sampleProjects: [
      '800-word practical guide: "How to prepare three honest questions before your first mentorship call."',
      'Drafting a concise FAQ & microcopy pass for a multi-step web flow.',
    ],
    supervisionFeedback:
      'Line-by-line editorial edits focused on structure, voice restraint, active phrasing, and clarity.',
    roleQuestion:
      'Tell us about a piece you wrote that actually helped someone understand a confusing decision or topic.',
  }),
  makeRole({
    departmentSlug: 'content-communications',
    departmentName: 'Content & Communications',
    slug: 'video-editing-intern',
    title: 'Video Editing Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 12,
    aboutRole:
      'Focus on educational videos, short-form mentorship clips, mentor conversations, and calm visual storytelling.',
    whatYouWillLearn: [
      'Pacing educational conversations so key human insights land naturally without noisy distractions.',
      'Clean typography, caption legibility, audio leveling, and colour consistency across formats.',
      'Structuring horizontal explainers alongside crisp vertical clips for mobile viewers.',
    ],
    whatYouWillWorkOn: [
      'Editing short-form mentorship clips, mentor introductions, and platform walkthrough snippets.',
      'Adding clean accessible captions, lower thirds, and understated visual transitions.',
      'Collaborating with Social Media & Content interns on visual narrative structure.',
    ],
    helpfulSkills: [
      'Premiere Pro, DaVinci Resolve, CapCut, or Final Cut fluency',
      'Clean audio balance & pacing sense',
      'Editorial subtitle & typography care',
    ],
    whoShouldApply: [
      'Student creators or editors with YouTube explainers, short films, club recaps, or podcast edits.',
      'Editors who prefer crisp pacing and clear sound over flashy templates.',
    ],
    sampleProjects: [
      '60-second vertical cut from a mock mentor conversation highlighting one clear takeaway with captions.',
      'Calm, two-minute product walkthrough storyboard for first-time learners.',
    ],
    supervisionFeedback:
      'Frame-by-frame pacing notes, audio clarity checks, and storytelling structure coaching.',
    roleQuestion:
      'Link a short video edit you made and tell us what you chose to cut out—and why cutting it made the story stronger.',
  }),

  // 6. Business Development (2)
  makeRole({
    departmentSlug: 'business-development',
    departmentName: 'Business Development',
    slug: 'business-development-intern',
    title: 'Business Development Intern',
    workMode: 'Hybrid',
    location: 'Mumbai / Remote (Flexible)',
    sortOrder: 13,
    aboutRole:
      'Focus on market research, ecosystem growth opportunities, and supervised professional outreach with clear communication standards.',
    whatYouWillLearn: [
      'Mapping student, bootcamp, and early-career ecosystems systematically before sending outreach.',
      'Writing personalized, respectful, zero-spam outreach emails that open real conversations.',
      'Tracking outreach stages cleanly and learning from structured call notes.',
    ],
    whatYouWillWorkOn: [
      'Researching relevant student chapters, societies, and career-readiness teams across institutions.',
      'Preparing tailored collaboration briefs and supporting supervised founder outreach calls.',
      'Synthesizing feedback from prospective partners to refine Helpamart’s value communication.',
    ],
    helpfulSkills: [
      'Structured communication & note-taking',
      'Desk research & spreadsheet hygiene',
      'Calm, respectful follow-through',
    ],
    whoShouldApply: [
      'Initiative-takers who have organized college sponsorships, society events, or student partnerships.',
      'People comfortable hearing questions, listening well, and summarizing clearly.',
    ],
    sampleProjects: [
      'Curated landscape map of 25 student engineering/management clubs with tailored outreach angles.',
      'Concise one-page institutional collaboration overview deck draft.',
    ],
    supervisionFeedback:
      'Supervised outreach reviews, live call shadowing, and constructive feedback on written messaging and follow-up discipline.',
    roleQuestion:
      'Describe a time you convinced a club, speaker, or partner to collaborate—what objection did you hear first and how did you respond?',
  }),
  makeRole({
    departmentSlug: 'business-development',
    departmentName: 'Business Development',
    slug: 'strategic-partnerships-intern',
    title: 'Strategic Partnerships Intern',
    workMode: 'Hybrid',
    location: 'Mumbai / Remote (Flexible)',
    sortOrder: 14,
    aboutRole:
      'Focus on identifying thoughtful collaborations with colleges, student organisations, and professional communities.',
    whatYouWillLearn: [
      'Designing mutually beneficial partnership formats (career sessions, mentor Q&As, portfolio clinics).',
      'Preparing crisp partnership proposals anchored in student outcomes rather than vague promises.',
      'Coordinating timelines cleanly with college placement cells, clubs, and community leads.',
    ],
    whatYouWillWorkOn: [
      'Building a vetted pipeline of colleges, student technical societies, and professional alumni groups.',
      'Co-drafting workshop formats such as group mentorship orientations and Q&A roundtables.',
      'Documenting partnership outcomes and student feedback for ongoing improvement.',
    ],
    helpfulSkills: [
      'Clear verbal and written coordination',
      'Partnership proposal structuring',
      'Reliability across timelines and follow-ups',
    ],
    whoShouldApply: [
      'Students or early professionals active in placement cells, technical chapters, or alumni networks.',
      'Relationship builders who value long-term trust over one-off events.',
    ],
    sampleProjects: [
      'Blueprint for a co-hosted 45-minute college career transition clinic with feedback capture.',
      'Partnership tracker template covering outreach stage, mutual goals, and follow-up cadence.',
    ],
    supervisionFeedback:
      'Mentored proposal reviews and co-hosted planning sessions inside supervised partnership workflows.',
    roleQuestion:
      'If a college placement cell asked what their students gain from partnering with Helpamart without charging any fee, how would you structure a pilot session?',
  }),

  // 7. Mentor Relations (2)
  makeRole({
    departmentSlug: 'mentor-relations',
    departmentName: 'Mentor Relations',
    slug: 'mentor-acquisition-intern',
    title: 'Mentor Acquisition Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 15,
    aboutRole:
      'Focus on identifying experienced professionals, building authentic relationships, and supporting smooth mentor onboarding.',
    whatYouWillLearn: [
      'Spotting thoughtful practitioners across engineering, design, research, startups, exams, and finance.',
      'Writing warm, respectful invitations that convey why mentorship on Helpamart feels meaningful.',
      'Helping prospective mentors articulate their background clearly during onboarding.',
    ],
    whatYouWillWorkOn: [
      'Researching domain specialists, builders, and educators who actively enjoy helping students.',
      'Drafting tailored invitation notes for founder/team review—never automated spam blasts.',
      'Capturing common mentor onboarding questions to simplify future profile guidance.',
    ],
    helpfulSkills: [
      'Thoughtful research & LinkedIn reading comprehension',
      'Warm, respectful business writing',
      'Comfort engaging with senior practitioners politely',
    ],
    whoShouldApply: [
      'Communicators who have invited guest speakers, panelists, or alumni mentors for college events.',
      'People who genuinely appreciate the value of experienced practitioners sharing real lessons.',
    ],
    sampleProjects: [
      'Research brief identifying 15 accomplished practitioners across five non-overlapping mentorship domains.',
      'Three custom outreach note drafts explaining Helpamart’s mission without generic fluff.',
    ],
    supervisionFeedback:
      'Direct feedback on prospect selection quality, personalized outreach tone, and onboarding clarity.',
    roleQuestion:
      'How would you introduce Helpamart to a professional who has never considered becoming a mentor?',
  }),
  makeRole({
    departmentSlug: 'mentor-relations',
    departmentName: 'Mentor Relations',
    slug: 'mentor-success-intern',
    title: 'Mentor Success Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 16,
    aboutRole:
      'Focus on mentor communication, onboarding assistance, structured feedback collection, and experience improvement.',
    whatYouWillLearn: [
      'Running thoughtful check-ins that surface friction in scheduling, profile clarity, or session preparation.',
      'Turning qualitative mentor conversations into concise product and UX improvement briefs.',
      'Building clear mentor resource guides without exposing sensitive operational systems.',
    ],
    whatYouWillWorkOn: [
      'Supporting new mentors as they structure clear session topics, availability habits, and bio introductions.',
      'Designing and organizing short feedback surveys using only approved non-sensitive channels.',
      'Compiling common questions and onboarding tips for Product and Operations teams.',
    ],
    helpfulSkills: [
      'Empathetic communication & active listening',
      'Structured note-taking & synthesis',
      'Process organization & kindness',
    ],
    whoShouldApply: [
      'People who naturally make speakers, teammates, or community members feel prepared and welcomed.',
      'Applicants interested in customer/mentor experience and user-centered operations.',
    ],
    sampleProjects: [
      'One-page "First Week Mentor Welcome Guide" helping new mentors write relatable introductions.',
      'Structured synthesis framework organizing qualitative mentor feedback into actionable themes.',
    ],
    supervisionFeedback:
      'Weekly coaching on stakeholder communication, expectation setting, and writing clear product-feedback memos.',
    roleQuestion:
      'How would you introduce Helpamart to a professional who has never considered becoming a mentor?',
  }),

  // 8. Community & Outreach (2)
  makeRole({
    departmentSlug: 'community-outreach',
    departmentName: 'Community & Outreach',
    slug: 'community-management-intern',
    title: 'Community Management Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 17,
    aboutRole:
      'Focus on student engagement, educational discussions, community activities, and respectful member feedback.',
    whatYouWillLearn: [
      'Moderating constructive peer conversations so first-time learners feel safe asking honest questions.',
      'Designing recurring prompts, AMA themes, and topic threads that encourage practical sharing.',
      'Distilling recurring learner questions into high-signal feedback for Content and Product.',
    ],
    whatYouWillWorkOn: [
      'Curating weekly educational discussion prompts across career, skills, exams, and projects.',
      'Highlighting thoughtful community answers and flagging off-topic or unsafe behavior under supervision.',
      'Gathering structured learner suggestions to inform community circles.',
    ],
    helpfulSkills: [
      'Community facilitation & warm tone',
      'Moderation judgment & empathy',
      'Consistent engagement rhythm',
    ],
    whoShouldApply: [
      'Students who have nurtured active college clubs, Discord/WhatsApp study groups, or peer forums.',
      'People who enjoy bringing thoughtful questions and helpful peers into the same room.',
    ],
    sampleProjects: [
      'Four-week theme calendar for Helpamart Community Circles tailored to students preparing for transitions.',
      'Short community guidelines summary focused on constructive feedback and mutual respect.',
    ],
    supervisionFeedback:
      'Weekly community health reviews, tone coaching, and clear escalation boundaries for moderation decisions.',
    roleQuestion:
      'Tell us about a group or community you helped stay active and respectful—what kept people coming back?',
  }),
  makeRole({
    departmentSlug: 'community-outreach',
    departmentName: 'Community & Outreach',
    slug: 'campus-ambassador-intern',
    title: 'Campus Ambassador Intern',
    workMode: 'Hybrid',
    location: 'Campus / Remote (India)',
    sortOrder: 18,
    aboutRole:
      'Focus on college communities, student awareness programmes, peer engagement, and campus mentorship initiatives.',
    whatYouWillLearn: [
      'Organizing focused student conversations, Q&A circles, and awareness drives on campus.',
      'Gathering authentic feedback from peers in different academic years and degree streams.',
      'Coordinating transparently between campus student groups and the Helpamart team.',
    ],
    whatYouWillWorkOn: [
      'Hosting small peer orientation circles introducing how mentorship works honestly on campus.',
      'Sharing helpful campus feedback—what guidance topics classmates actually struggle to find.',
      'Partnering with departmental clubs to promote open, no-fee learning events.',
    ],
    helpfulSkills: [
      'Campus network & initiative',
      'Clear speaking and organizing skills',
      'Honesty & reliability representing Helpamart',
    ],
    whoShouldApply: [
      'Undergraduate or postgraduate students eager to make mentorship accessible within their college.',
      'Connectors who love helping juniors and batchmates discover clarity early.',
    ],
    sampleProjects: [
      'Plan for a 45-minute peer discussion circle on navigating internships, research, or non-linear careers.',
      'Campus needs snapshot summarizing top five questions from first- and final-year peers.',
    ],
    supervisionFeedback:
      'Bi-weekly check-ins with outreach leads, event playbook templates, and clear public representation guidelines.',
    roleQuestion:
      'How would you organize a genuinely helpful 30-student mentorship awareness session on your campus without any paid advertising?',
  }),

  // 9. Operations (2)
  makeRole({
    departmentSlug: 'operations',
    departmentName: 'Operations',
    slug: 'platform-operations-intern',
    title: 'Platform Operations Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 19,
    aboutRole:
      'Focus on process documentation, supervised quality checks, and calm operational coordination—without access to sensitive financial or production admin systems.',
    whatYouWillLearn: [
      'Documenting crisp standard operating procedures so processes remain predictable as teams grow.',
      'Running supervised quality checklists on public guides, copy consistency, and onboarding clarity.',
      'Coordinating cross-functional handoffs calmly when issues or edge cases arise.',
    ],
    whatYouWillWorkOn: [
      'Reviewing public documentation, onboarding walkthroughs, and FAQ accuracy in staging environments.',
      'Creating clear checklists for recurring programme and content workflows.',
      'Logging structured quality findings for Engineering and Product prioritization without accessing private user data.',
    ],
    helpfulSkills: [
      'High attention to detail & checklist discipline',
      'Clear documentation (Notion/Docs/Markdown)',
      'Structured problem isolation',
    ],
    whoShouldApply: [
      'Organized thinkers who notice tiny broken flows and enjoy making operations smoother for everyone.',
      'Students or graduates curious about how startup operations keep trust high.',
    ],
    sampleProjects: [
      'Clear multi-step checklist auditing public discovery and help pages for broken copy or unclear expectations.',
      'Concise SOP document mapping how a non-sensitive support inquiry should be triaged.',
    ],
    supervisionFeedback:
      'Supervised operations reviews emphasizing documentation precision, zero unverified assumptions, and strict least-privilege data boundaries.',
    roleQuestion:
      'Describe a messy process (college event, team project, or club handover) you turned into a clear checklist or workflow.',
  }),
  makeRole({
    departmentSlug: 'operations',
    departmentName: 'Operations',
    slug: 'customer-support-intern',
    title: 'Customer Support Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 20,
    aboutRole:
      'Focus on supervised user assistance, FAQ maintenance, and clear support documentation with warm, respectful communication.',
    whatYouWillLearn: [
      'Writing empathetic, accurate responses that resolve questions cleanly on the first reply.',
      'Identifying patterns in user confusion and turning recurring questions into self-serve FAQs.',
      'Following strict privacy boundaries while coordinating supervised support escalations.',
    ],
    whatYouWillWorkOn: [
      'Drafting helpful FAQ updates, how-to explanations, and template replies for supervisor approval.',
      'Helping categorize common public questions from students and prospective mentors using anonymised summaries.',
      'Testing help documentation against real user flows in staging environments.',
    ],
    helpfulSkills: [
      'Warm, calm, unambiguous written communication',
      'Empathy under pressure & careful listening',
      'Multilingual comprehension in Indian languages helpful',
    ],
    whoShouldApply: [
      'Patient communicators who genuinely enjoy helping people get unstuck clearly and politely.',
      'Applicants who value clear answers without robotic boilerplate.',
    ],
    sampleProjects: [
      'Rewriting three confusing technical answers into calm, plain-language help articles for students.',
      'Structured escalation decision table distinguishing user confusion from engineering bugs.',
    ],
    supervisionFeedback:
      'Supervised support communication reviews focused on accuracy, kindness, and strict data-privacy etiquette.',
    roleQuestion:
      'Draft a calm, helpful four-sentence reply to a worried student who asks whether mentorship sessions have any hidden fee.',
  }),

  // 10. Research & Analytics (2)
  makeRole({
    departmentSlug: 'research-analytics',
    departmentName: 'Research & Analytics',
    slug: 'data-analyst-intern',
    title: 'Data Analyst Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 21,
    aboutRole:
      'Focus on approved anonymised metrics, lightweight dashboards, performance analysis, and learner engagement trends.',
    whatYouWillLearn: [
      'Asking sharp product questions before building charts so analysis drives clear decisions.',
      'Cleaning, aggregating, and visualizing anonymised funnel trends accurately without misleading scales.',
      'Communicating caveats, sample sizes, and uncertainty clearly to non-technical stakeholders.',
    ],
    whatYouWillWorkOn: [
      'Analyzing approved anonymised or synthetic funnel and discovery engagement datasets.',
      'Building clear visual summaries of topic demand, search zero-result patterns, and guide readership.',
      'Writing reproducible SQL or Python notebooks strictly on anonymised/synthetic snapshots.',
    ],
    helpfulSkills: [
      'SQL, Python/Pandas, or clean spreadsheet modeling',
      'Clear chart design & statistical sanity checking',
      'Comfort summarizing findings in plain English',
    ],
    whoShouldApply: [
      'Students or graduates who enjoy turning messy numbers into honest, one-page answers.',
      'Analysts who verify denominators and edge cases before presenting numbers.',
    ],
    sampleProjects: [
      'Funnel drop-off and search-topic gap memo built on a synthetic discovery-event dataset.',
      'Clean cohort retention & content-readership visualization report with stated limitations.',
    ],
    supervisionFeedback:
      'Weekly analytical reviews focused on metric definitions, sample-size discipline, and strict privacy compliance using anonymised data only.',
    roleQuestion:
      'Share an analysis project where the data surprised your initial assumption—how did you check that the result wasn’t a measurement artifact?',
  }),
  makeRole({
    departmentSlug: 'research-analytics',
    departmentName: 'Research & Analytics',
    slug: 'market-research-intern',
    title: 'Market Research Intern',
    workMode: 'Remote',
    location: 'Remote (India)',
    sortOrder: 22,
    aboutRole:
      'Focus on education technology, mentorship trends across India, competitor analysis, and real student requirement research.',
    whatYouWillLearn: [
      'Designing unbiased student/professional surveys and structured qualitative interview guides.',
      'Comparing platform positioning, pricing transparency, and trust gaps rigorously.',
      'Synthesizing primary & secondary research into concise product and outreach recommendations.',
    ],
    whatYouWillWorkOn: [
      'Researching how learners across Tier 1, Tier 2, and Tier 3 cities discover career guidance today.',
      'Evaluating regional-language accessibility needs and mentorship pricing expectations across segments.',
      'Delivering well-sourced, decision-ready research memos with clear limitations.',
    ],
    helpfulSkills: [
      'Structured primary & secondary research craft',
      'Clear executive synthesis & citation discipline',
      'Curiosity about education, careers & India’s regional diversity',
    ],
    whoShouldApply: [
      'Curious researchers from any discipline who have authored reports, survey studies, or market analyses.',
      'Thinkers who verify primary sources instead of repeating generic statistics.',
    ],
    sampleProjects: [
      'Comparative landscape memo evaluating mentorship accessibility across three student personas in India.',
      'Unbiased 8-question survey design exploring why students hesitate to book 1:1 guidance.',
    ],
    supervisionFeedback:
      'Research methodology reviews covering question neutrality, source verification, and concise decision-oriented writing.',
    roleQuestion:
      'How would you research whether college students outside metro cities prefer short 1:1 calls or structured 30-day tracks—without asking leading questions?',
  }),
])()

export function getDepartmentBySlug(slug: string): CareerDepartment | undefined {
  return CAREER_DEPARTMENTS.find(d => d.slug === slug)
}

export function getPreparedRoleBySlug(slug: string): CareerJob | undefined {
  return PREPARED_CAREER_ROLES.find(r => r.slug === slug)
}
