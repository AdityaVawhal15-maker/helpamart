export const productionOrigin = 'https://helpamart.com'
export const logoUrl = productionOrigin + '/brand/helpamart-logo-on-light-bg.png'

export const publicPages = new Map([
  ['/', {
    title: 'Helpamart — Guidance That Changes Lives',
    heading: 'You don’t have to figure it all out alone.',
    description: 'Find experienced mentors for one-to-one guidance on careers, education and business. Explore Udaan 30, become a mentor or join the Helpamart team.',
  }],
  ['/find-mentor', {
    title: 'Find a Mentor | Helpamart',
    heading: 'Find a Mentor',
    description: 'Explore mentor profiles by expertise and language. Compare session options and find someone who has already walked the path you’re considering.',
  }],
  ['/become-a-mentor', {
    title: 'Become a Mentor | Helpamart',
    heading: 'Become a Mentor',
    description: 'Share your experience on Helpamart. Create your mentor profile, choose session topics and availability, and submit your application for review.',
  }],
  ['/udaan-30', {
    title: 'Udaan 30 | Helpamart',
    heading: 'Udaan 30',
    description: 'Explore Udaan 30, a month of focused mentorship. Choose a track, set a goal and see how 30 days of guidance can help you take the next step.',
  }],
  ['/careers', {
    title: 'Careers at Helpamart | Explore Opportunities',
    heading: 'Careers at Helpamart',
    description: 'Meet the teams building Helpamart, learn how our unpaid internship programme works and explore opportunities to make mentorship more accessible.',
  }],
  ['/careers/jobs', {
    title: 'Open Internship Roles | Careers at Helpamart',
    heading: 'Open internship roles',
    description: 'Check current internship openings at Helpamart. Filter roles by team or work mode and review responsibilities, eligibility and application details.',
  }],
  ['/about', {
    title: 'About Helpamart | Our Mission and Vision',
    heading: 'About Helpamart',
    description: 'Learn why Helpamart connects people facing career, education and business decisions with experienced practitioners for personal guidance.',
  }],
  ['/contact', {
    title: 'Contact Us | Helpamart',
    heading: 'Contact Us',
    description: 'Contact Helpamart for help with mentor bookings, onboarding or Udaan 30. Send a question, share feedback or discuss a collaboration.',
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
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {...publisher, '@type':'Organization', name:'Helpamart', url:home, email:'hello@helpamart.com', logo:logoUrl},
      {...site, '@type':'WebSite', name:'Helpamart', url:home, publisher},
      {'@type':'WebPage', '@id':url+'#webpage', url, name, description, isPartOf:site,
        ...(path !== '/' && {breadcrumb:{'@id':url+'#breadcrumb'}})},
      ...(path === '/' ? [] : [{
        '@type':'BreadcrumbList', '@id':url+'#breadcrumb',
        itemListElement:crumbs.map(([label,item],i)=>({'@type':'ListItem',position:i+1,name:label,item})),
      }]),
      ...(posting ? [{...posting, '@type':'JobPosting', url, hiringOrganization:publisher}] : []),
    ],
  }
}
