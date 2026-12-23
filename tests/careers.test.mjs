import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { registerHooks } from 'node:module'
import {
  CAREER_DEPARTMENTS,
  PREPARED_CAREER_ROLES,
  PUBLIC_CAREERS_EMAIL,
  COMPENSATION_DISCLOSURE_TEXT,
  ZERO_FEE_DISCLOSURE_TEXT,
} from '../src/data/careersCatalog.ts'

registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/api/') && specifier.startsWith('.') && specifier.endsWith('.js')) {
      return next(specifier.slice(0, -3) + '.ts', context)
    }
    return next(specifier, context)
  },
})

const { validatePdfResume } = await import('../api/_careers.ts')
const {
  buildInternalApplicationEmail,
  buildApplicantConfirmationEmail,
  buildContactEnquiryEmail,
  isSafeEmailAddress,
  resolvePrivateInbox,
  sanitizeHeaderValue,
} = await import('../api/_careersEmail.ts')

test('1. Careers catalog contains all 10 departments and 22 roles strictly in draft status', () => {
  assert.equal(CAREER_DEPARTMENTS.length, 10)
  assert.equal(PREPARED_CAREER_ROLES.length, 22)
  assert.ok(PREPARED_CAREER_ROLES.every(r => r.status === 'draft'), 'Every prepared role must start as draft')

  const counts = Object.fromEntries(
    CAREER_DEPARTMENTS.map(d => [d.slug, PREPARED_CAREER_ROLES.filter(r => r.departmentSlug === d.slug).length]),
  )
  assert.deepEqual(counts, {
    'engineering-technology': 3,
    'artificial-intelligence': 2,
    'product-design': 2,
    'marketing-growth': 3,
    'content-communications': 2,
    'business-development': 2,
    'mentor-relations': 2,
    'community-outreach': 2,
    operations: 2,
    'research-analytics': 2,
  })

  // Ensure unique slugs and tailored role questions
  const slugs = new Set(PREPARED_CAREER_ROLES.map(r => r.slug))
  assert.equal(slugs.size, 22)
  assert.ok(PREPARED_CAREER_ROLES.every(r => r.roleQuestion.length > 20))
  assert.equal(PUBLIC_CAREERS_EMAIL, 'hello@helpamart.com')
  assert.ok(COMPENSATION_DISCLOSURE_TEXT.includes('unpaid internship'))
  assert.ok(ZERO_FEE_DISCLOSURE_TEXT.includes('does not charge'))
})

test('2. Private recruitment inbox never appears anywhere in client source, public assets, or HTML', () => {
  const privateNeedle = ['ourhelpatrust10', 'gmail.com'].join('@')
  function scan(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = `${dir}/${entry.name}`
      if (entry.isDirectory()) scan(full)
      else if (/\.(ts|tsx|js|mjs|css|html|xml|txt|json)$/.test(entry.name)) {
        const text = readFileSync(full, 'utf8')
        assert.ok(!text.toLowerCase().includes(privateNeedle), `Private inbox leaked in ${full}`)
      }
    }
  }
  scan('src')
  scan('public')
  assert.ok(!readFileSync('index.html', 'utf8').toLowerCase().includes(privateNeedle))
})

test('3. PDF resume validator accepts clean PDF signature and rejects spoofing, JS payloads, and oversized files', () => {
  const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n' + 'A'.repeat(200) + '\n%%EOF')
  const ok = validatePdfResume(validPdf.toString('base64'), 'candidate-resume.pdf')
  assert.equal(ok.ok, true)
  if (ok.ok) {
    assert.equal(ok.safeName, 'candidate-resume.pdf')
    assert.equal(ok.sha256.length, 64)
  }

  assert.equal(validatePdfResume(validPdf.toString('base64'), 'resume.docx').ok, false)
  assert.equal(validatePdfResume(Buffer.from('MZ' + 'X'.repeat(200)).toString('base64'), 'resume.pdf').ok, false)
  assert.equal(validatePdfResume(Buffer.from('%PDF-1.4\n/JavaScript (alert(1))\n' + 'A'.repeat(200)).toString('base64'), 'resume.pdf').ok, false)
  assert.equal(validatePdfResume(Buffer.alloc(5 * 1024 * 1024 + 10, 0x41).toString('base64'), 'big.pdf').ok, false)
  assert.equal(validatePdfResume(Buffer.from('%PDF-').toString('base64'), 'tiny.pdf').ok, false)
})

test('4. Email builders escape HTML, prevent header injection, and omit private inbox from applicant confirmation', () => {
  assert.equal(isSafeEmailAddress('student@example.com'), true)
  assert.equal(isSafeEmailAddress('evil@example.com\r\nBcc: victim@example.com'), false)
  assert.equal(sanitizeHeaderValue('Role\r\nBcc: bad@example.com'), 'Role Bcc: bad@example.com')

  const internal = buildInternalApplicationEmail({
    applicationRef: 'HM-INT-2026-TEST01',
    jobTitle: 'Frontend Developer Intern\r\nBcc: x@y.z',
    departmentName: 'Engineering & Technology',
    fullName: '<script>alert(1)</script> Aarav',
    email: 'aarav@example.invalid',
    city: 'Pune',
    educationStatus: 'Undergraduate',
    relevantSkills: 'React & <b>TypeScript</b>',
    availability: 'Immediately',
    whyHelpamart: 'I want to help learners find real mentors.',
    roleQuestionPrompt: 'What did you build?',
    roleQuestionAnswer: 'An accessible tool <img src=x onerror=alert(1)>',
    resumeFileName: 'aarav.pdf',
    resumeSizeBytes: 24576,
    submittedAt: '2026-12-22T10:00:00.000Z',
  })
  assert.ok(!internal.subject.includes('\r'))
  assert.ok(!internal.subject.includes('\n'))
  assert.ok(!internal.html.includes('<script>'))
  assert.ok(internal.html.includes('&lt;script&gt;'))
  assert.ok(!internal.html.includes('<img src=x'))

  const confirm = buildApplicantConfirmationEmail({
    applicationRef: 'HM-INT-2026-TEST01',
    jobTitle: 'Frontend Developer Intern',
    fullName: 'Aarav Kulkarni',
  })
  assert.equal(confirm.subject, "We've received your application | Helpamart")
  assert.ok(confirm.text.includes('Hi Aarav,'))
  assert.ok(confirm.text.includes('hello@helpamart.com'))
  assert.ok(!confirm.text.includes('gmail.com'))
  assert.ok(!confirm.html.includes('gmail.com'))

  const contact = buildContactEnquiryEmail({
    referenceId: 'HM-MSG-2026-TEST01',
    name: '<b>Tester</b>',
    email: 'tester@example.invalid',
    topic: 'Partnerships',
    message: 'Hello <script>bad()</script>',
    submittedAt: '2026-12-22T10:00:00.000Z',
  })
  assert.ok(!contact.html.includes('<script>'))
  assert.ok(contact.html.includes('&lt;script&gt;'))
})

test('5. Private inbox resolution reads server-only env vars in order', () => {
  assert.equal(
    resolvePrivateInbox('careers', { CAREERS_NOTIFICATION_EMAIL: 'private-careers@example.invalid' }),
    'private-careers@example.invalid',
  )
  assert.equal(
    resolvePrivateInbox('contact', { CONTACT_NOTIFICATION_EMAIL: 'private-contact@example.invalid' }),
    'private-contact@example.invalid',
  )
  assert.equal(resolvePrivateInbox('careers', { CAREERS_NOTIFICATION_EMAIL: 'bad\r\nheader' }), null)
})

test('6. Vercel function count stays <= 12 and Careers apply route is disallowed from indexing', () => {
  const apiDir = readdirSync('api').filter(f => f.endsWith('.ts') && !f.startsWith('_'))
  assert.ok(apiDir.length <= 12, `Expected <= 12 Vercel functions, got ${apiDir.length}`)
  const robots = readFileSync('public/robots.txt', 'utf8')
  assert.ok(robots.includes('Disallow: /careers/jobs/*/apply'))
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'))
  assert.ok(vercel.rewrites.some(r => r.source === '/api/careers'))
  assert.ok(vercel.rewrites.some(r => r.source === '/api/contact'))
  assert.ok(vercel.rewrites.some(r => r.source === '/api/admin-careers'))
})
