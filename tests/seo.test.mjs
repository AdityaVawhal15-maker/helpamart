import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {publicPages, pageMetadata, logoUrl, priority} from '../src/lib/publicPages.ts'
import {roleMetadata, isOpen} from '../src/lib/jobSeo.ts'

test('all public pages have distinct descriptions, titles, and a connected graph',()=>{
  const descriptions=new Set(), titles=new Set()
  for(const path of publicPages.keys()){
    const {jsonLd,url,title,description}=pageMetadata(path)
    const graph=jsonLd['@graph']
    titles.add(title)
    descriptions.add(description)
    assert.equal(graph.find(n=>['WebPage','AboutPage','ContactPage'].includes(n['@type'])).url,url)
    assert.equal(graph.find(n=>n['@type']==='Organization').logo,logoUrl)
    assert.equal(graph.find(n=>n['@type']==='Organization').sameAs.length,3)
    assert.equal(graph.filter(n=>n['@type']==='BreadcrumbList').length,path==='/'?0:1)
    assert.ok(!JSON.stringify(graph).includes('JobPosting'))
  }
  assert.equal(titles.size,publicPages.size)
  assert.equal(descriptions.size,publicPages.size)
  assert.equal(priority.length,6)
  for(const path of ['/admin/careers','/careers/jobs/draft','/careers/jobs/test/apply','/account']) {
    assert.equal(pageMetadata(path).url,null)
    assert.equal(pageMetadata(path).jsonLd,null)
  }
})

test('only live vacancies with verified date and location produce JobPosting',()=>{
  const job={title:'Test role',slug:'test-role',status:'published',workMode:'Remote',location:'Remote (India)',publishedAt:'2020-01-02',aboutRole:'Test description',whatYouWillWorkOn:[],helpfulSkills:[],whoShouldApply:[]}
  for(const change of [{status:'closed'},{status:'draft'},{applicationDeadline:'2021-01-01'},{closedAt:'2021-01-01'},{publishedAt:'2999-01-01'},{slug:'bad/role'}]){
    assert.equal(isOpen({...job,...change}),false)
    assert.equal(roleMetadata({...job,...change},'Unpaid'),null)
  }
  const postings=change=>roleMetadata({...job,...change},'Unpaid').jsonLd['@graph'].filter(n=>n['@type']==='JobPosting')
  assert.equal(postings({}).length,1)
  assert.equal(postings({publishedAt:null}).length,0)
  assert.equal(postings({location:'Flexible'}).length,0)
})

test('square favicon family, ICO and official social image are available',()=>{
  const manifest=JSON.parse(readFileSync('public/site.webmanifest','utf8'))
  for(const size of [16,32,48,96,180,192,512]){
    const name=size===180?'apple-touch-icon':(size>180?'android-chrome':'favicon')+'-'+size+'x'+size
    const png=readFileSync('public/'+name+'.png')
    assert.equal(png.readUInt32BE(16),size)
    assert.equal(png.readUInt32BE(20),size)
    if(size>180)assert.ok(manifest.icons.some(i=>i.src==='/'+name+'.png'&&i.sizes===size+'x'+size))
  }
  assert.equal(readFileSync('public/favicon.ico').readUInt16LE(4),3)
  assert.ok(readFileSync('public'+new URL(logoUrl).pathname).length>0)
})
