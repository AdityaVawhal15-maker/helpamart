import type { CareerJob } from '../data/careersCatalog.ts'
import { productionOrigin, structuredData } from './publicPages.ts'

export type Listing = Pick<CareerJob,'slug'|'status'|'publishedAt'|'closedAt'|'applicationDeadline'>

export function isOpen(job: Listing, now = Date.now()) {
  return job.status === 'published' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(job.slug) &&
    !job.closedAt && (!job.publishedAt || Date.parse(job.publishedAt) <= now) &&
    (!job.applicationDeadline || Date.parse(job.applicationDeadline) > now)
}

// JobPosting requires a real posting date and a verified location. Never infer either from draft templates.
export function roleMetadata(job: CareerJob, disclosure: string) {
  if (!isOpen(job)) return null
  const path = '/careers/jobs/' + job.slug
  const description = job.aboutRole.slice(0,155)
  const remoteIndia = job.workMode === 'Remote' && job.location.trim() === 'Remote (India)'
  const eligible = remoteIndia && job.publishedAt && job.title.trim() && description.trim()
  const posting = eligible ? {
    title: job.title,
    datePosted: job.publishedAt,
    description: [job.aboutRole, ...job.whatYouWillWorkOn, ...job.helpfulSkills, ...job.whoShouldApply, disclosure].join('\n'),
    employmentType: 'INTERN',
    jobLocationType: 'TELECOMMUTE',
    applicantLocationRequirements: {'@type':'Country', name:'India'},
    ...(job.applicationDeadline && {validThrough: job.applicationDeadline}),
  } : undefined
  return {
    title: job.title + ' | Careers at Helpamart',
    description,
    canonicalUrl: productionOrigin + path,
    jsonLd: structuredData(path,job.title,description,posting),
  }
}
