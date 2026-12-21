// Give crawlers and social cards a self-referencing canonical before React runs.
import { readFileSync, writeFileSync } from 'node:fs'
import { pageMetadata, publicPages } from '../src/lib/publicPages.ts'
const home = readFileSync('dist/index.html','utf8')
const sitemap = readFileSync('dist/sitemap.xml','utf8')
const links = new Set(Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), m=>m[1]))
if (links.size !== publicPages.size) throw Error('Sitemap route count mismatch')
for (const path of publicPages.keys()) {
  const {title, url} = pageMetadata(path)
  if (!links.has(url)) throw Error('Missing sitemap location for ' + path)
  if (path === '/') continue
  const page = home.replaceAll(pageMetadata('/').title,title)
    .replaceAll('"https://helpamart.com/"','"'+url+'"')
  if (!page.includes('rel="canonical" href="'+url+'"') || !page.includes('<title>'+title+'</title>')) throw Error('Missing metadata for '+path)
  writeFileSync('dist'+path+'.html',page)
}
// The SPA fallback must not label a private or unknown route as the homepage.
writeFileSync('dist/app.html', home.replace(/  <link rel="canonical"[^>]+>/,'')
  .replace(/  <meta property="og:url"[^>]+>/,'')
  .replaceAll(pageMetadata('/').title,'Helpamart'))
