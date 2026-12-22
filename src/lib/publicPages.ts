export const productionOrigin = 'https://helpamart.com'

export const publicPages = new Map([
  ['/', 'Helpamart — Your next breakthrough could begin with one conversation'],
  ['/find-mentor', 'Find a mentor'],
  ['/how-it-works', 'How mentorship works'],
  ['/stories', 'Mentorship stories'],
  ['/pricing', 'Session pricing'],
  ['/become-a-mentor', 'Become a mentor'],
  ['/offer-help', 'Offer help'],
  ['/udaan-30', 'Udaan 30 mentorship'],
  ['/community', 'Mentorship community'],
  ['/about', 'About Helpamart'],
  ['/contact', 'Contact Helpamart'],
  ['/help', 'Help and support'],
  ['/terms', 'Terms and conditions'],
  ['/privacy', 'Privacy policy'],
])

export function pageMetadata(pathname: string) {
  const path = pathname.replace(/\/+$/, '') || '/'
  const title = publicPages.get(path)
  const detail = /^\/(mentor|community)\/[a-zA-Z0-9_-]+$/.test(path) && path !== '/mentor/me'
  return {
    title: title ? (path === '/' ? title : title + ' | Helpamart') : 'Helpamart',
    url: title || detail ? productionOrigin + path : null,
  }
}
