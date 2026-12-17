// Shared taxonomy data for Helpamart discovery domains & mentor categorization

export interface DiscoveryArea {
  id: string
  title: string
  shortLabel: string
  description: string
  /** Keywords/categories that match against live Supabase mentor categories & skills */
  matchCategories: string[]
  tone: 'ivory' | 'lavender' | 'ink' | 'lime' | 'white'
  image?: string
  imageAlt?: string
}

export const DISCOVERY_AREAS: DiscoveryArea[] = [
  {
    id: 'career-growth',
    title: 'Career and professional growth',
    shortLabel: 'Career & Growth',
    description:
      'Navigate role transitions, leadership decisions, portfolio strategy, and workplace clarity with someone ahead of the curve.',
    matchCategories: ['Career', 'Career Guidance', 'Leadership', 'Interview Preparation', 'Product Management'],
    tone: 'lavender',
    image: '/home-hero.jpg',
    imageAlt: 'A mentor and learner discussing career strategy across a bright wooden table',
  },
  {
    id: 'tech-engineering',
    title: 'Technology and engineering',
    shortLabel: 'Tech & Engineering',
    description:
      'Systems architecture, engineering craft, code reviews, and shipping resilient products with practicing builders.',
    matchCategories: ['Technology', 'Cloud & DevOps', 'Cybersecurity', 'Skills'],
    tone: 'white',
  },
  {
    id: 'ai-data-science',
    title: 'AI and data science',
    shortLabel: 'AI & Data Science',
    description:
      'Applied machine learning, research pathways, data storytelling, and cutting through hype into practical skill.',
    matchCategories: ['AI & Machine Learning', 'Data Science', 'Research'],
    tone: 'ink',
  },
  {
    id: 'business-entrepreneurship',
    title: 'Business and entrepreneurship',
    shortLabel: 'Business & Founders',
    description:
      'Zero-to-one customer discovery, strategy, operations, and honest lessons from founders and operators.',
    matchCategories: ['Business', 'Startups', 'Entrepreneurship', 'Marketing'],
    tone: 'ivory',
    image: '/home-how-02.jpg',
    imageAlt: 'An experienced advisor speaking with a founder in natural daylight',
  },
  {
    id: 'education-exams',
    title: 'Education and entrance examinations',
    shortLabel: 'Education & Exams',
    description:
      'University admissions, study abroad choices, JEE, NEET, and structured academic roadmaps grounded in real experience.',
    matchCategories: ['Education', 'Study Abroad', 'College', 'JEE', 'NEET', 'IIT', 'NDA', 'Medical', 'Study Guidance', 'Other Entrance Exams', 'Class 9', 'Class 10', 'Class 11', 'Class 12'],
    tone: 'white',
    image: '/home-how-01.jpg',
    imageAlt: 'A learner writing her academic milestones beside a sunlit window',
  },
  {
    id: 'communication-personal',
    title: 'Communication and personal development',
    shortLabel: 'Personal Growth',
    description:
      'Speaking with clarity, building lasting habits, overcoming imposter syndrome, and navigating major crossroads.',
    matchCategories: ['Personal Growth', 'Public Speaking', 'Life', 'Mental Health'],
    tone: 'lime',
  },
  {
    id: 'creative-design',
    title: 'Creative skills and design',
    shortLabel: 'Creative & Design',
    description:
      'Product design, typography, visual storytelling, content craft, and thoughtful critique on real work.',
    matchCategories: ['Design', 'Content & Writing'],
    tone: 'lavender',
    image: '/home-how-03.jpg',
    imageAlt: 'A creative mentor and learner sharing ideas at a sunlit workspace',
  },
  {
    id: 'finance-specialist',
    title: 'Finance and other specialist subjects',
    shortLabel: 'Finance & Specialist',
    description:
      'Financial literacy, analytics, domain-specific transitions, and tailored guidance across specialized fields.',
    matchCategories: ['Finance'],
    tone: 'white',
  },
]

export const CATEGORIES = [
  'Career',
  'Technology',
  'AI & Machine Learning',
  'Design',
  'Business',
  'Startups',
  'Education',
  'Study Abroad',
  'Finance',
  'Leadership',
  'Personal Growth',
  'Interview Preparation',
  'College',
  'Skills',
  'Life',
  // Student & Aspirant Categories
  'JEE',
  'NEET',
  'IIT',
  'NDA',
  'Medical',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
  'Other Entrance Exams',
  'Study Guidance',
  'Career Guidance',
  'Mental Health',
]

export const HERO_PILLS = [
  'Career',
  'Technology',
  'AI & Data',
  'Business',
  'Education',
  'Design',
  'Personal Growth',
  'Finance',
]
