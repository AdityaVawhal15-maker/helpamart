/**
 * Authoritative configuration for HELPAMART LEARNING STUDIO.
 * First course: AI Development: From Curiosity to Creation (₹9 / 900 paise, 25 January 2027).
 * Unconfirmed details are honestly marked "To be announced".
 */

export const AI_COURSE_SLUG = 'ai-development'
export const AI_COURSE_TITLE = 'AI Development: From Curiosity to Creation'
export const AI_COURSE_CAMPAIGN_HEADLINE = "Don't just use AI. Build with it."
export const AI_COURSE_DATE_DISPLAY = '25 January 2027'
export const AI_COURSE_DATE_ISO = '2027-01-25'
export const AI_COURSE_PRICE_RUPEES = 9
export const AI_COURSE_PRICE_CENTS = 900
export const AI_COURSE_CURRENCY = 'INR'

export interface CourseModule {
  number: string
  title: string
  summary: string
}

export const AI_COURSE_CURRICULUM: CourseModule[] = [
  {
    number: '01',
    title: 'Understanding Artificial Intelligence',
    summary: 'Introduce AI, machine learning and their practical applications.',
  },
  {
    number: '02',
    title: 'Generative AI and Large Language Models',
    summary: 'Explain how modern generative AI systems work at a beginner-friendly level.',
  },
  {
    number: '03',
    title: 'Prompt Engineering',
    summary: 'Introduce structured prompting, context, iteration and evaluation.',
  },
  {
    number: '04',
    title: 'AI Tools for Development',
    summary: 'Explore how AI can support coding, research, productivity and problem-solving.',
  },
  {
    number: '05',
    title: 'Building Your First AI Application',
    summary: 'Introduce the components of a practical AI-powered application.',
  },
  {
    number: '06',
    title: 'AI Agents and Automation',
    summary: 'Explain basic agent concepts, workflows and responsible automation.',
  },
  {
    number: '07',
    title: 'Your Next AI Learning Roadmap',
    summary: 'Provide a structured direction for continued learning.',
  },
]

export const AI_COURSE_DETAILS = {
  slug: AI_COURSE_SLUG,
  title: AI_COURSE_TITLE,
  campaignHeadline: AI_COURSE_CAMPAIGN_HEADLINE,
  dateDisplay: AI_COURSE_DATE_DISPLAY,
  dateIso: AI_COURSE_DATE_ISO,
  priceRupees: AI_COURSE_PRICE_RUPEES,
  priceCents: AI_COURSE_PRICE_CENTS,
  currency: AI_COURSE_CURRENCY,
  level: 'Beginner-friendly',
  instructor: 'To be announced',
  sessionTime: 'To be announced (Asia/Kolkata)',
  duration: 'To be announced',
  deliveryMode: 'To be announced',
  certificate: 'To be announced',
  statusNote: 'Proposed curriculum — subject to administrator confirmation.',
} as const
