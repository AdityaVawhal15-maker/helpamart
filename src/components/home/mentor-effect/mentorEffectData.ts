export type MentorEffectGoalId = 'internship' | 'career-switch' | 'learn-ai'

export interface MentorEffectGoal {
  id: MentorEffectGoalId
  label: string
  ctaHref: string
  ctaLabel: string
  question: string
  questionTag: string
  mentorFeedback: string
  mentorRole: string
  resume: {
    name: string
    subtitle: string
    highlightLabel: string
    highlightMeta: string
    experienceLine: string
    skills: string[]
    marginNote: string
  }
  portfolio: {
    tag: string
    title: string
    caption: string
    status: string
    kind: 'notes' | 'teardown' | 'rag'
  }
  plan: {
    title: string
    subtitle: string
    steps: Array<{
      num: string
      text: string
    }>
    note: string
  }
}

export const MENTOR_EFFECT_GOALS: MentorEffectGoal[] = [
  {
    id: 'internship',
    label: 'Internship',
    ctaHref: '/find-mentor?category=Career%20%26%20Placements',
    ctaLabel: 'Find your mentor',
    question: 'How do I get my first internship?',
    questionTag: 'Career question',
    mentorFeedback: 'Show what you built, not just what you studied.',
    mentorRole: 'Mentor note',
    resume: {
      name: 'Aarav Mehta',
      subtitle: 'B.Tech CS · Final Year',
      highlightLabel: 'Campus Notes API',
      highlightMeta: 'Built REST search · 120 student users',
      experienceLine: 'Open-source docs contributor',
      skills: ['React', 'Node.js', 'SQL', 'Git'],
      marginNote: 'Lead here',
    },
    portfolio: {
      tag: 'Project 01',
      title: 'Campus Notes Archive',
      caption: 'Full-stack search and clean study reader',
      status: 'Shipped',
      kind: 'notes',
    },
    plan: {
      title: 'Your next 7 days',
      subtitle: 'Sample plan · Internship',
      steps: [
        { num: '01', text: 'Improve your resume.' },
        { num: '02', text: 'Complete one project.' },
        { num: '03', text: 'Prepare your introduction.' },
        { num: '04', text: 'Practice interview questions.' },
        { num: '05', text: 'Apply to relevant internships.' },
      ],
      note: 'Illustrative sample plan — your mentor tailors the real checklist to your stage.',
    },
  },
  {
    id: 'career-switch',
    label: 'Career switch',
    ctaHref: '/find-mentor?category=Career%20%26%20Placements',
    ctaLabel: 'Find your mentor',
    question: 'Should I change my career?',
    questionTag: 'Transition question',
    mentorFeedback: 'Start by identifying your transferable skills.',
    mentorRole: 'Mentor note',
    resume: {
      name: 'Priya Nair',
      subtitle: 'Operations · Moving to Product',
      highlightLabel: 'Partner Onboarding Flow',
      highlightMeta: 'Reduced drop-off for 140+ teams',
      experienceLine: 'Led cross-team process redesigns',
      skills: ['Ops', 'Research', 'Writing', 'Figma'],
      marginNote: 'Core strength',
    },
    portfolio: {
      tag: 'Case study',
      title: 'Onboarding Teardown',
      caption: 'User friction map and revised checklist',
      status: 'Drafted',
      kind: 'teardown',
    },
    plan: {
      title: 'Your next 7 days',
      subtitle: 'Sample plan · Career switch',
      steps: [
        { num: '01', text: 'Map your existing skills.' },
        { num: '02', text: 'Explore relevant roles.' },
        { num: '03', text: 'Identify learning gaps.' },
        { num: '04', text: 'Build a focused portfolio.' },
        { num: '05', text: 'Speak with industry professionals.' },
      ],
      note: 'Illustrative sample plan — your mentor tailors the real checklist to your background.',
    },
  },
  {
    id: 'learn-ai',
    label: 'Learn AI',
    ctaHref: '/find-mentor?category=AI%20%26%20Data%20Science',
    ctaLabel: 'Find your mentor',
    question: 'Where should I begin with AI?',
    questionTag: 'Learning question',
    mentorFeedback: 'Choose one small project and learn through building.',
    mentorRole: 'Mentor note',
    resume: {
      name: 'Rohan Verma',
      subtitle: 'BCA · 2nd Year Student',
      highlightLabel: 'Study Habit Tracker CLI',
      highlightMeta: 'Python scripts · weekly CSV summary',
      experienceLine: 'Peer study group coordinator',
      skills: ['Python', 'Pandas', 'SQL', 'APIs'],
      marginNote: 'Start small',
    },
    portfolio: {
      tag: 'Mini build',
      title: 'College FAQ Assistant',
      caption: 'Grounded search over 40 syllabus pages',
      status: 'Prototype',
      kind: 'rag',
    },
    plan: {
      title: 'Your next 7 days',
      subtitle: 'Sample plan · Learn AI',
      steps: [
        { num: '01', text: 'Review Python fundamentals.' },
        { num: '02', text: 'Explore a dataset.' },
        { num: '03', text: 'Understand a basic model.' },
        { num: '04', text: 'Build a small AI project.' },
        { num: '05', text: 'Get feedback from a mentor.' },
      ],
      note: 'Illustrative sample plan — your mentor tailors the real checklist to your pace.',
    },
  },
]
