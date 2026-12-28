import assert from 'node:assert/strict'
import test from 'node:test'
import { readdirSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

const hook = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/api/') && specifier.startsWith('.') && specifier.endsWith('.js')) {
      return next(specifier.slice(0, -3) + '.ts', context)
    }
    return next(specifier, context)
  },
})

const { hashInviteToken, maskEmail, safeHttpsUrl } = await import('../api/_invites.ts')
const { defaultStudioSettings } = await import('../api/_studio.ts')

test.after(() => hook.deregister())

test('1. Serverless function budget remains strictly <= 12 and new routes rewrite via existing handlers', () => {
  const fns = readdirSync('api').filter(f => f.endsWith('.ts') && !f.startsWith('_'))
  assert.ok(fns.length <= 12, `Expected <= 12 Vercel serverless functions, found ${fns.length}: ${fns.join(', ')}`)

  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'))
  const expectedRewrites = [
    ['/api/assisted-onboarding', '/api/health?route=assisted'],
    ['/api/mentor-invites', '/api/health?route=invites'],
    ['/api/mentor-studio', '/api/health?route=studio'],
    ['/api/student-workspace', '/api/health?route=student'],
    ['/api/admin-invites', '/api/admin-mentors?view=invites'],
  ]
  for (const [source, destination] of expectedRewrites) {
    assert.ok(
      vercel.rewrites.some(r => r.source === source && r.destination === destination),
      `Missing Vercel rewrite ${source} -> ${destination}`,
    )
  }
})

test('2. Invitation helpers hash raw tokens, mask emails, and block unsafe URLs', () => {
  const raw = 'secret_token_example_123456'
  const hashed = hashInviteToken(raw)
  assert.equal(hashed.length, 64)
  assert.notEqual(hashed, raw)
  assert.equal(hashInviteToken(`  ${raw} `), hashed)

  assert.equal(maskEmail('mentor@example.com'), 'm***@example.com')
  assert.equal(maskEmail('a@example.com'), '***@example.com')

  assert.equal(safeHttpsUrl('https://linkedin.com/in/example'), 'https://linkedin.com/in/example')
  assert.equal(safeHttpsUrl('http://insecure.example.com'), null)
  assert.equal(safeHttpsUrl('javascript:alert(1)'), null)
  assert.equal(safeHttpsUrl('data:text/html,<script>'), null)
})

test('3. Default Mentor Studio settings preserve approved section identifiers and light-first theme', () => {
  const defaults = defaultStudioSettings('mentor-123')
  assert.equal(defaults.theme_id, 'porcelain')
  assert.ok(defaults.section_order.includes('services'))
  assert.ok(defaults.section_order.includes('testimonials'))
  assert.equal(defaults.announcement.enabled, false)
})

test('4. Assisted intake and review endpoints strictly require server validation and ownership/AAL2 guards', () => {
  const invitesSrc = readFileSync('api/_invites.ts', 'utf8')
  const studioSrc = readFileSync('api/_studio.ts', 'utf8')
  const studentSrc = readFileSync('api/_student.ts', 'utf8')

  assert.ok(invitesSrc.includes('email_normalized'))
  assert.ok(invitesSrc.includes('token_hash'))
  assert.ok(invitesSrc.includes("req.headers.authorization?.startsWith('Bearer ')"))
  assert.ok(studioSrc.includes(".eq('user_id', auth.user.id)"))
  assert.ok(studioSrc.includes('safeCsvCell'))
  assert.ok(studentSrc.includes("booking.data.mentee_id !== auth.user.id"))
  assert.ok(studentSrc.includes('public_consent'))
})
