import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { publicPages, pageMetadata, priority, logoUrl } from '../src/lib/publicPages.ts'
import { PREPARED_CAREER_ROLES } from '../src/data/careersCatalog.ts'

const read = file => readFileSync('dist/'+file,'utf8')
const preview = process.env.VERCEL_ENV === 'preview'
const sitemap = read('sitemap.xml')
const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1])
assert.equal(new Set(urls).size,urls.length)
for (const path of publicPages.keys()) {
  const html = read(path === '/'?'index.html':path.slice(1)+'.html')
  const {url,title,description,jsonLd} = pageMetadata(path)
  assert.ok(urls.includes(url))
  assert.equal(html.split('rel="canonical"').length,2)
  assert.ok(html.includes('rel="canonical" href="'+url+'"'))
  assert.ok(html.includes('<title>'+title+'</title>'))
  for (const key of ['description','og:description','twitter:description']) {
    assert.ok(html.includes('"'+key+'" content="'+description+'"'))
  }
  for (const key of ['og:title','twitter:title']) assert.ok(html.includes('"'+key+'" content="'+title+'"'))
  assert.ok(html.includes('"og:image" content="'+logoUrl+'"'))
  assert.equal(html.includes('noindex'),preview)
  assert.equal(html.split('application/ld+json').length,2)
  assert.deepEqual(JSON.parse(html.match(/id="hm-jsonld">(.+?)<\/script>/)[1]),jsonLd)
  for (const target of priority) assert.ok(html.includes('href="'+target+'"'))
  assert.equal(html.split('<h1>').length,2)
}
assert.match(read('app.html'),/noindex, nofollow/)
assert.doesNotMatch(read('app.html'),/rel="canonical"|application\/ld\+json/)
const scripts = readdirSync('dist/assets').filter(name=>name.endsWith('.js')).map(name=>read('assets/'+name)).join('\n')
for (const job of PREPARED_CAREER_ROLES) assert.ok(!scripts.includes(job.roleQuestion),'Draft content in public JavaScript')
console.log('Verified generated HTML and structured data for',publicPages.size,'pages. Sitemap entries:',urls.length)
