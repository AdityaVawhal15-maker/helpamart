export const productionOrigin = 'https://helpamart.com'
export const logoUrl = productionOrigin + '/brand/helpamart-logo-on-light-bg.png'
export const officialSocialUrls = [
  'https://www.instagram.com/helpamart/',
  'https://www.linkedin.com/company/145319912/',
  'https://x.com/HelpaMart_India',
]

export const publicPages = new Map([
  ['/', {
    title: 'Helpamart — Your Journey. The Right Guidance.',
    heading: 'You don’t have to figure it all out alone.',
    description: 'Connect with experienced mentors, discover personalized guidance and build your future through meaningful conversations, practical learning and structured growth.',
  }],
  ['/find-mentor', {
    title: 'Find a Mentor | Helpamart',
    heading: 'Find a Mentor',
    description: 'Discover experienced mentors across technology, careers, academics, business and personal growth. Explore profiles and book personalized mentorship sessions.',
  }],
  ['/become-a-mentor', {
    title: 'Become a Mentor | Helpamart',
    heading: 'Become a Mentor',
    description: 'Share your expertise, create your mentorship profile, set your own session pricing and help others achieve meaningful progress.',
  }],
  ['/udaan-30', {
    title: 'Udaan 30 — Your 30-Day Growth Journey | Helpamart',
    heading: 'Udaan 30',
    description: 'Take the next step toward your goals with a structured 30-day mentorship journey, personalized direction and meaningful milestones.',
  }],
  ['/careers', {
    title: 'Careers at Helpamart',
    heading: 'Careers at Helpamart',
    description: 'Explore career and internship opportunities at Helpamart across technology, artificial intelligence, design, marketing, research and operations.',
  }],
  ['/careers/jobs', {
    title: 'Open Internship Roles | Careers at Helpamart',
    heading: 'Open internship roles',
    description: 'Check current internship openings at Helpamart. Filter roles by team or work mode and review responsibilities, eligibility and application details.',
  }],
  ['/courses', {
    title: 'Courses and Learning Studio | Helpamart',
    heading: 'Learning Studio',
    description: 'Practical, beginner-friendly learning experiences at Helpamart — including our AI Development course built around real projects and guided progress.',
  }],
  ['/about', {
    title: 'About Helpamart — Our Mission and Vision',
    heading: 'About Helpamart',
    description: 'Discover Helpamart’s mission to make meaningful mentorship, practical knowledge and professional guidance accessible to everyone.',
  }],
  ['/contact', {
    title: 'Contact Us | Helpamart',
    heading: 'Contact Us',
    description: 'Connect with the Helpamart team for mentorship enquiries, platform support, partnerships and general questions.',
  }],
  ['/how-it-works', {title: 'How Mentorship Works | Helpamart', heading: 'How mentorship works', description: 'Learn how to choose a mentor, prepare for a conversation and turn advice from your session into practical next steps.'}],
  ['/stories', {title: 'Mentorship Stories | Helpamart', heading: 'Mentorship stories', description: 'Read stories about the questions people bring to mentors and the decisions that follow a meaningful conversation.'}],
  ['/pricing', {title: 'Session Pricing | Helpamart', heading: 'Session pricing', description: 'Understand mentor session pricing and what to consider when comparing available formats and session lengths on Helpamart.'}],
  ['/offer-help', {title: 'Offer Help | Helpamart', heading: 'Offer help', description: 'Explore ways to share your knowledge and support people looking for direction through the Helpamart community.'}],
  ['/community', {title: 'Mentorship Community | Helpamart', heading: 'Mentorship community', description: 'Browse community discussions, ask questions and learn from the experiences of other people exploring their next steps.'}],
  ['/help', {title: 'Help and Support | Helpamart', heading: 'Help and support', description: 'Find answers to common Helpamart questions about booking sessions, applying as a mentor, managing your account and Udaan 30.'}],
  ['/terms', {title: 'Terms and Conditions | Helpamart', heading: 'Terms and conditions', description: 'Read the terms for using Helpamart, including account responsibilities and the conditions for participating in mentorship sessions.'}],
  ['/privacy', {title: 'Privacy Policy | Helpamart', heading: 'Privacy policy', description: 'Learn how Helpamart collects, uses and protects personal information, and how to contact us about your privacy.'}],
])

export const priority = ['/find-mentor','/become-a-mentor','/udaan-30','/careers','/about','/contact']

export function pageMetadata(pathname: string) {
  const path = pathname.replace(/\/+$/, '') || '/'
  const page = publicPages.get(path)
  const detail = /^\/(mentor|community)\/[a-zA-Z0-9_-]+$/.test(path) && path !== '/mentor/me'
  return {
    title: page?.title ?? 'Helpamart',
    description: page?.description ?? '',
    url: page || detail ? productionOrigin + path : null,
    jsonLd: page ? structuredData(path, page.heading, page.description) : null,
  }
}

export function structuredData(path: string, name: string, description: string, posting?: Record<string, unknown>) {
  const home = productionOrigin + '/'
  const url = productionOrigin + path
  const publisher = {'@id': home + '#organization'}
  const site = {'@id': home + '#website'}
  const jobs = path.startsWith('/careers/jobs')
  const crumbs = [
    ['Home', home],
    ...(jobs ? [['Careers', home + 'careers']] : []),
    ...(path.startsWith('/careers/jobs/') ? [['Open internship roles', home + 'careers/jobs']] : []),
    [name, url],
  ]
  const pageType = path === '/about' ? 'AboutPage' : path === '/contact' ? 'ContactPage' : 'WebPage'
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {...publisher, '@type':'Organization', name:'Helpamart', url:home, email:'hello@helpamart.com', logo:logoUrl, sameAs:officialSocialUrls},
      {...site, '@type':'WebSite', name:'Helpamart', url:home, publisher},
      {'@type':pageType, '@id':url+'#webpage', url, name, description, isPartOf:site,
        ...(path !== '/' && {breadcrumb:{'@id':url+'#breadcrumb'}})},
      ...(path === '/' ? [] : [{
        '@type':'BreadcrumbList', '@id':url+'#breadcrumb',
        itemListElement:crumbs.map(([label,item],i)=>({'@type':'ListItem',position:i+1,name:label,item})),
      }]),
      ...(posting ? [{...posting, '@type':'JobPosting', url, hiringOrganization:publisher}] : []),
    ],
  }
}
