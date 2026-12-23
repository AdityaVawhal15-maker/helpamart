export function setPageSeo(opts: {
  title: string
  description: string
  canonicalUrl?: string | null
  robots?: 'index, follow' | 'noindex, nofollow'
  jsonLd?: Record<string, unknown> | null
}) {
  document.title = opts.title
  const meta = (key: string, content?: string | null) => {
    const attr = key.startsWith('og:') ? 'property' : 'name'
    const element = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
    if (!content) return element?.remove()
    const tag = element ?? document.createElement('meta')
    tag.setAttribute(attr,key)
    tag.content = content
    if (!element) document.head.append(tag)
  }
  for (const prefix of ['og:', 'twitter:']) {
    meta(prefix+'title', opts.title)
    meta(prefix+'description', opts.description)
  }
  meta('description', opts.description)
  meta('og:url', opts.canonicalUrl)
  const index = location.hostname === 'helpamart.com' && opts.canonicalUrl && opts.robots !== 'noindex, nofollow'
  meta('robots', index ? 'index, follow' : 'noindex, nofollow')
  const link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (opts.canonicalUrl) {
    const tag = link ?? document.createElement('link')
    tag.rel = 'canonical'
    tag.href = opts.canonicalUrl
    if (!link) document.head.append(tag)
  } else link?.remove()
  document.getElementById('hm-jsonld')?.remove()
  if (opts.jsonLd) {
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.id = 'hm-jsonld'
    script.textContent = JSON.stringify(opts.jsonLd)
    document.head.append(script)
  }
}
