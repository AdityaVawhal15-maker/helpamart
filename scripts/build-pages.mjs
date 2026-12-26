// Page-specific tags in the first HTTP response. No private API credentials or draft catalogue.
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { logoUrl, pageMetadata, priority, productionOrigin, publicPages } from '../src/lib/publicPages.ts'
import { isOpen } from '../src/lib/jobSeo.ts'

const shell = readFileSync('dist/index.html','utf8')
const preview = process.env.VERCEL_ENV === 'preview'
const releaseSha = process.env.VERCEL_GIT_COMMIT_SHA?.trim().slice(0, 7) || (() => {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'local'
  }
})()
const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const urls = [...publicPages.keys()].map(path => productionOrigin + path)
const sitemap = readFileSync('dist/sitemap.xml','utf8')
const links = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), m=>m[1])
if (links.length !== urls.length || urls.some(url=>!links.includes(url))) throw Error('Sitemap route mismatch')

function render(path, file, dynamic = false) {
  const {title,description,url,jsonLd} = pageMetadata(path)
  const tags = [
    '<title>'+escape(title)+'</title>',
    '<meta name="hm-release" content="'+escape(releaseSha)+'" />',
    '<meta property="og:image" content="'+logoUrl+'" />',
    '<meta property="og:image:alt" content="Helpamart logo" />',
    '<meta name="twitter:image" content="'+logoUrl+'" />',
    '<meta name="twitter:image:alt" content="Helpamart logo" />',
    '<meta property="og:title" content="'+escape(title)+'" />',
    '<meta name="twitter:title" content="'+escape(title)+'" />',
  ]
  if (preview || (!url && !dynamic)) tags.push('<meta name="robots" content="noindex, nofollow" />')
  if (path === '/') tags.push('<link rel="preload" as="image" href="/helpamart-mentorship-hero.webp" fetchpriority="high" />')
  if (url) tags.push(
    '<link rel="canonical" href="'+url+'" />',
    '<meta name="description" content="'+escape(description)+'" />',
    '<meta property="og:description" content="'+escape(description)+'" />',
    '<meta name="twitter:description" content="'+escape(description)+'" />',
    '<meta property="og:url" content="'+url+'" />',
    '<script type="application/ld+json" id="hm-jsonld">'+JSON.stringify(jsonLd).replaceAll('<','\\u003c')+'</script>',
  )
  let html = shell.replace(/<title>[^<]*<\/title>/,()=>tags.join('\n  '))
  if (url) {
    const anchors = [...priority,'/careers/jobs'].map(p=>{
      const label = p === '/careers' ? 'Careers' : publicPages.get(p).heading
      return '<a href="'+p+'">'+escape(label)+'</a>'
    })
    const fallback = '<noscript><main><h1>'+escape(publicPages.get(path).heading)+'</h1><p>'+escape(description)+
      '</p><nav><a href="/">Helpamart</a> · '+anchors.join(' · ')+'</nav><p>Enable JavaScript for interactive features.</p></main></noscript>'
    html = html.replace('<body>', '<body>\n  '+fallback)
    if (!html.includes('href="'+url+'"') || !html.includes(fallback)) throw Error('Missing metadata for '+path)
  }
  mkdirSync(dirname(file),{recursive:true})
  writeFileSync(file,html)
}

for (const path of publicPages.keys()) render(path, path==='/'?'dist/index.html':'dist'+path+'.html')
render('/private', 'dist/app.html')
// Dynamic roles are evaluated by the live directory API on every visit. Never bake job descriptions into HTML.
render('/dynamic-detail', 'dist/detail.html', true)

// Rebuild on publication/closure. Query only public fields via the anonymous API.
if (process.env.HELPAMART_CAREERS === 'enabled' && process.env.VERCEL_ENV === 'production') {
  const project = 'https://evprwbxuwrmevnutrfpj.supabase.co'
  if (process.env.VITE_SUPABASE_URL !== project) throw Error('Unexpected sitemap project')
  const fields = 'slug,status,publishedAt:published_at,closedAt:closed_at,applicationDeadline:application_deadline'
  const result = await fetch(project+'/rest/v1/hm_career_jobs?status=eq.published&select='+fields+'&order=slug.asc', {
    headers: {apikey:process.env.VITE_SUPABASE_PUBLISHABLE_KEY, Prefer:'count=exact'},
    redirect:'error', signal:AbortSignal.timeout(10000),
  })
  if (!result.ok) throw Error('Cannot verify published vacancies')
  const jobs = await result.json()
  if (!Array.isArray(jobs) || Number(result.headers.get('content-range')?.split('/')[1])!==jobs.length) throw Error('Incomplete vacancy list')
  const entries = jobs.filter(job=>isOpen(job)).map(job=>'  <url><loc>'+productionOrigin+'/careers/jobs/'+job.slug+'</loc></url>\n')
  writeFileSync('dist/sitemap.xml',sitemap.replace('</urlset>',[...new Set(entries)].join('')+'</urlset>'))
}
await import('./check-pages.mjs')
