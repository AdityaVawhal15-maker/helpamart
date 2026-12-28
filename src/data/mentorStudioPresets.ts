export type StudioThemeId = 'porcelain' | 'ocean' | 'midnight' | 'lavender' | 'terracotta' | 'cobalt'
export type StudioCoverId = 'none' | 'editorial-wave' | 'warm-mesh' | 'architectural-grid' | 'sage-horizon' | 'indigo-arc'

export interface StudioThemePreset {
  id: StudioThemeId
  name: string
  tagline: string
  isDark: boolean
  pageBg: string
  surfaceBg: string
  surfaceMutedBg: string
  text: string
  textMuted: string
  accent: string
  accentText: string
  tintBg: string
  tintText: string
  border: string
}

export const STUDIO_THEMES: Record<StudioThemeId, StudioThemePreset> = {
  porcelain: {
    id: 'porcelain',
    name: 'Warm Porcelain',
    tagline: 'Editorial off-white with midnight slate accents',
    isDark: false,
    pageBg: '#FAF8F5',
    surfaceBg: '#FFFFFF',
    surfaceMutedBg: '#F3EFEA',
    text: '#151A24',
    textMuted: '#576071',
    accent: '#172B4D',
    accentText: '#FFFFFF',
    tintBg: '#E7EFFC',
    tintText: '#172B4D',
    border: '#E2E6EF',
  },
  ocean: {
    id: 'ocean',
    name: 'Ocean Mist',
    tagline: 'Calm sage-teal accents on crisp white',
    isDark: false,
    pageBg: '#F4F9F8',
    surfaceBg: '#FFFFFF',
    surfaceMutedBg: '#EAF4F1',
    text: '#0E242B',
    textMuted: '#4A656B',
    accent: '#126B65',
    accentText: '#FFFFFF',
    tintBg: '#E0F4EC',
    tintText: '#0E554F',
    border: '#D5E8E2',
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Ink',
    tagline: 'Studio dark surface with bright sapphire clarity',
    isDark: true,
    pageBg: '#0F1522',
    surfaceBg: '#172033',
    surfaceMutedBg: '#1E293E',
    text: '#F3F6FC',
    textMuted: '#A7B4CA',
    accent: '#60A5FA',
    accentText: '#0D1421',
    tintBg: '#23324D',
    tintText: '#BFDBFE',
    border: '#2A3956',
  },
  lavender: {
    id: 'lavender',
    name: 'Soft Lavender',
    tagline: 'Quiet studio violet with high readability',
    isDark: false,
    pageBg: '#F8F6FC',
    surfaceBg: '#FFFFFF',
    surfaceMutedBg: '#F0ECFC',
    text: '#1E1A2E',
    textMuted: '#5C5574',
    accent: '#54429E',
    accentText: '#FFFFFF',
    tintBg: '#F0ECFC',
    tintText: '#433384',
    border: '#E3DDF5',
  },
  terracotta: {
    id: 'terracotta',
    name: 'Terracotta Clay',
    tagline: 'Grounded warm clay tones for human storytelling',
    isDark: false,
    pageBg: '#FCF7F3',
    surfaceBg: '#FFFFFF',
    surfaceMutedBg: '#F9ECE4',
    text: '#291812',
    textMuted: '#6F5449',
    accent: '#B04A2A',
    accentText: '#FFFFFF',
    tintBg: '#FCE9DC',
    tintText: '#8E381D',
    border: '#F0D7C9',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Midnight Cobalt',
    tagline: 'Sharp academic blue for technical educators',
    isDark: false,
    pageBg: '#F4F7FC',
    surfaceBg: '#FFFFFF',
    surfaceMutedBg: '#EAEFF9',
    text: '#111D35',
    textMuted: '#52617E',
    accent: '#1E4BA8',
    accentText: '#FFFFFF',
    tintBg: '#E7EFFC',
    tintText: '#173C8B',
    border: '#D5E1F5',
  },
}

export const STUDIO_COVERS: Array<{ id: StudioCoverId; name: string; description: string }> = [
  { id: 'editorial-wave', name: 'Editorial Wave', description: 'Soft layered horizon curves' },
  { id: 'warm-mesh', name: 'Warm Glow', description: 'Calm ambient radial wash' },
  { id: 'architectural-grid', name: 'Notebook Grid', description: 'Subtle crisp drafting lines' },
  { id: 'sage-horizon', name: 'Sage Horizon', description: 'Botanical studio stripe' },
  { id: 'indigo-arc', name: 'Indigo Arc', description: 'Clean geometric curve' },
  { id: 'none', name: 'Minimal Paper', description: 'Pure clean surface' },
]

export interface ShowcaseServiceType {
  id: string
  title: string
  shortLabel: string
  defaultDuration: number
  suggestedInr: number
  headline: string
  description: string
  deliverable: string
  badge: string
  featuredInStep3?: boolean
}

export const MENTOR_SERVICE_SHOWCASE: ShowcaseServiceType[] = [
  {
    id: '1-1-call',
    title: '1:1 Mentorship Call',
    shortLabel: '1:1 Call',
    defaultDuration: 30,
    suggestedInr: 299,
    headline: 'A focused 30-minute conversation to solve real roadblocks.',
    description: 'Walk through career decisions, technical blockers, or study choices together with concrete action items.',
    deliverable: 'Google Meet link + clear summary plan',
    badge: 'Most popular',
    featuredInStep3: true,
  },
  {
    id: 'resume-review',
    title: 'Resume & Portfolio Review',
    shortLabel: 'Resume Review',
    defaultDuration: 30,
    suggestedInr: 199,
    headline: 'Line-by-line feedback that helps someone stand out clearly.',
    description: 'Critique structure, storytelling, and impact metrics live on call so the learner knows exactly what to improve.',
    deliverable: 'Live markup + Role-fit positioning tips',
    badge: 'Fast win',
    featuredInStep3: true,
  },
  {
    id: 'mock-interview',
    title: 'Mock Interview',
    shortLabel: 'Mock Interview',
    defaultDuration: 45,
    suggestedInr: 499,
    headline: 'Realistic interview simulation followed by candid scoring.',
    description: 'Practice technical, behavioural, or product interviews under real timing with gentle, honest debriefing.',
    deliverable: 'Timed simulation + 15-min structured feedback',
    badge: 'High impact',
    featuredInStep3: true,
  },
  {
    id: 'project-feedback',
    title: 'Project / Code Feedback',
    shortLabel: 'Project Review',
    defaultDuration: 45,
    suggestedInr: 399,
    headline: 'Review architecture, UX flows, or repos like a senior peer.',
    description: 'Inspect code quality, case studies, or academic projects together and prioritize what elevates the work.',
    deliverable: 'Architecture & quality checklist',
    badge: 'Hands-on',
  },
  {
    id: 'career-strategy',
    title: 'Career Strategy Session',
    shortLabel: 'Career Strategy',
    defaultDuration: 45,
    suggestedInr: 499,
    headline: 'Map a 90-day transition into a new role, industry, or city.',
    description: 'Clarify target roles, skill gaps, networking scripts, and realistic milestones without overwhelm.',
    deliverable: '90-day practical transition roadmap',
    badge: 'Clarity',
  },
  {
    id: 'study-roadmap',
    title: 'Study / Exam Roadmap',
    shortLabel: 'Study Roadmap',
    defaultDuration: 30,
    suggestedInr: 199,
    headline: 'Turn an intimidating syllabus into weekly doable blocks.',
    description: 'Help students preparing for admissions, certifications, or competitive exams avoid burnout and guesswork.',
    deliverable: 'Weekly revision & mock cadence',
    badge: 'Student favorite',
  },
  {
    id: 'founder-advice',
    title: 'Founder / Early Startup Advice',
    shortLabel: 'Startup Advice',
    defaultDuration: 45,
    suggestedInr: 999,
    headline: 'Validate ideas, pricing, and early distribution honestly.',
    description: 'Soundboard pitch decks, GTM experiments, or early product tradeoffs with someone who has shipped.',
    deliverable: 'Prioritized 2-week validation plan',
    badge: 'Founders',
  },
  {
    id: 'group-workshop',
    title: 'Small Group Session',
    shortLabel: 'Workshop',
    defaultDuration: 60,
    suggestedInr: 299,
    headline: 'Teach core skills interactively with structured Q&A.',
    description: 'Run small-cohort walkthroughs on fundamentals, tooling, or portfolio craft via live session slots.',
    deliverable: 'Structured walkthrough + live Q&A',
    badge: 'Interactive',
  },
  {
    id: 'recurring-series',
    title: 'Recurring Check-In',
    shortLabel: 'Check-in',
    defaultDuration: 30,
    suggestedInr: 299,
    headline: 'Steady accountability across sprints, applications, or semesters.',
    description: 'Check progress every fortnight, adjust targets, and keep momentum steady between sessions.',
    deliverable: 'Milestone accountability & follow-ups',
    badge: 'Momentum',
  },
]

export const QUICK_AVAILABILITY_PRESETS = [
  {
    id: 'weekday_evenings',
    label: 'Weekday evenings',
    summary: 'Mon–Fri · 6:00 PM – 9:00 PM',
    badge: 'Most flexible',
    rules: [1, 2, 3, 4, 5].map(weekday => ({ weekday, enabled: true, startTime: '18:00', endTime: '21:00' })),
  },
  {
    id: 'weekend_mornings',
    label: 'Weekend mornings',
    summary: 'Sat–Sun · 9:00 AM – 1:00 PM',
    badge: 'Calm pace',
    rules: [0, 6].map(weekday => ({ weekday, enabled: true, startTime: '09:00', endTime: '13:00' })),
  },
  {
    id: 'weekday_mornings',
    label: 'Early mornings',
    summary: 'Mon–Fri · 7:30 AM – 9:30 AM',
    badge: 'Before work',
    rules: [1, 2, 3, 4, 5].map(weekday => ({ weekday, enabled: true, startTime: '07:30', endTime: '09:30' })),
  },
  {
    id: 'balanced_mix',
    label: 'Midweek + Saturday',
    summary: 'Wed & Fri 6:30 PM – 8:30 PM + Sat 10:00 AM – 1:00 PM',
    badge: 'Light schedule',
    rules: [
      { weekday: 3, enabled: true, startTime: '18:30', endTime: '20:30' },
      { weekday: 5, enabled: true, startTime: '18:30', endTime: '20:30' },
      { weekday: 6, enabled: true, startTime: '10:00', endTime: '13:00' },
    ],
  },
]

export const EXPRESS_INTRO_TEMPLATES = [
  {
    id: 'practical',
    label: 'Practical & direct',
    build: (role: string, category: string) =>
      `Hands-on ${(category || 'career').toLowerCase()} mentor drawing from work as ${role || 'an experienced practitioner'} — focused on honest feedback and clear next steps.`,
  },
  {
    id: 'encouraging',
    label: 'Supportive guide',
    build: (role: string, category: string) =>
      `I help learners navigate ${(category || 'career growth').toLowerCase()} step by step, translating real-world ${role || 'industry'} lessons into practical plans.`,
  },
  {
    id: 'interview',
    label: 'Portfolio & interviews',
    build: (role: string, category: string) =>
      `Ready to review your projects, resume, and interview readiness in ${(category || 'your field').toLowerCase()} with structured insights from ${role || 'the field'}.`,
  },
]

export const LEARNER_GOAL_PRESETS = [
  {
    id: 'career-clarity',
    title: 'Get clear on my next career move',
    subtitle: 'Talk to mentors who made similar transitions',
    categoryQuery: 'Career guidance',
    colorBg: '#E7EFFC',
    colorInk: '#172B4D',
  },
  {
    id: 'interview-prep',
    title: 'Prepare for upcoming interviews',
    subtitle: 'Run realistic mock rounds & live feedback',
    categoryQuery: 'Interview prep',
    colorBg: '#E0F4EC',
    colorInk: '#126B65',
  },
  {
    id: 'resume-portfolio',
    title: 'Sharpen my resume or portfolio',
    subtitle: 'Line-by-line review from practitioners',
    categoryQuery: 'Design',
    colorBg: '#F0ECFC',
    colorInk: '#433384',
  },
  {
    id: 'tech-skills',
    title: 'Unblock coding & engineering projects',
    subtitle: 'Architecture, code quality, and skill focus',
    categoryQuery: 'Technology',
    colorBg: '#FCE9DC',
    colorInk: '#8E381D',
  },
  {
    id: 'startup-advice',
    title: 'Validate an early startup or idea',
    subtitle: 'Pricing, user discovery, and first roadmap',
    categoryQuery: 'Entrepreneurship',
    colorBg: '#FEF3C7',
    colorInk: '#92400E',
  },
  {
    id: 'higher-ed',
    title: 'Plan exams, fellowships, or higher studies',
    subtitle: 'Realistic prep timelines and statement reviews',
    categoryQuery: 'Education',
    colorBg: '#EAF4F4',
    colorInk: '#125E5B',
  },
]

export const HERO_SAMPLE_CATEGORIES = [
  {
    id: 'Technology',
    name: 'Aarav Mehta',
    role: 'Staff Backend Engineer',
    intro: 'System design clarity, backend code reviews, and engineering career pivots.',
    sessionTitle: '1:1 Architecture & Career Check-in',
    duration: '30 min',
    price: '₹299',
    slots: ['Today 7:00 PM', 'Thu 8:00 PM', 'Sat 10:30 AM'],
    tags: ['System Design', 'APIs', 'Backend Growth'],
  },
  {
    id: 'Career guidance',
    name: 'Ananya Nair',
    role: 'Product Manager & Career Coach',
    intro: 'Turning scattered experience into a confident role story and 90-day transition plan.',
    sessionTitle: 'Resume & Career Switch Review',
    duration: '30 min',
    price: '₹199',
    slots: ['Today 6:30 PM', 'Fri 7:30 PM', 'Sat 11:00 AM'],
    tags: ['Career Transitions', 'Storytelling', 'Mock Rounds'],
  },
  {
    id: 'Entrepreneurship',
    name: 'Rohan Kulkarni',
    role: 'Founder & Early GTM Advisor',
    intro: 'Stress-testing early ideas, first 10 customers, and pricing without fluff.',
    sessionTitle: 'Founder Soundboard Session',
    duration: '45 min',
    price: '₹499',
    slots: ['Tomorrow 7:00 PM', 'Fri 6:00 PM', 'Sun 10:00 AM'],
    tags: ['Zero-to-One', 'Pricing', 'Distribution'],
  },
  {
    id: 'Education',
    name: 'Dr. Kavita Iyer',
    role: 'Research Mentor & Educator',
    intro: 'Statement of purpose feedback, research habits, and higher-study clarity.',
    sessionTitle: 'Study Roadmap & SOP Review',
    duration: '30 min',
    price: '₹199',
    slots: ['Tomorrow 8:00 PM', 'Sat 9:30 AM', 'Sun 11:30 AM'],
    tags: ['Admissions', 'Research', 'Study Plans'],
  },
  {
    id: 'Design',
    name: 'Meera Krishnan',
    role: 'Principal Product Designer',
    intro: 'Portfolio case-study storytelling, visual hierarchy, and design critiques.',
    sessionTitle: 'Portfolio Case Study Critique',
    duration: '45 min',
    price: '₹399',
    slots: ['Today 7:30 PM', 'Thu 6:30 PM', 'Sat 11:30 AM'],
    tags: ['Product Design', 'Case Studies', 'Critique'],
  },
]
