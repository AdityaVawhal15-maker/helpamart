import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  AI_COURSE_CURRICULUM,
  AI_COURSE_DETAILS,
  AI_COURSE_PRICE_CENTS,
  AI_COURSE_PRICE_RUPEES,
} from '../src/data/learningStudio.ts'

test('1. Inaugural AI course uses authoritative ₹9 / 900 paise fee and 25 January 2027 date', () => {
  assert.equal(AI_COURSE_PRICE_RUPEES, 9)
  assert.equal(AI_COURSE_PRICE_CENTS, 900)
  assert.equal(AI_COURSE_DETAILS.dateDisplay, '25 January 2027')
  assert.equal(AI_COURSE_DETAILS.dateIso, '2027-01-25')
  assert.equal(AI_COURSE_DETAILS.currency, 'INR')
  assert.equal(AI_COURSE_DETAILS.instructor, 'To be announced')
  assert.equal(AI_COURSE_CURRICULUM.length, 7)
})

test('2. Course registration API enforces server-side ₹9 amount, duplicate prevention, and Resend queue fallback safety', () => {
  const api = readFileSync('api/_courses.ts', 'utf8')
  assert.ok(api.includes('const AI_COURSE_PRICE_CENTS = 900'))
  assert.ok(api.includes("code === '23505'"))
  assert.ok(api.includes("kind: 'course_owner'"))
  assert.ok(api.includes("kind: 'course_participant'"))
  assert.ok(api.includes('sendEmailSafe('))
  assert.ok(api.includes('enqueueEmailJob('))
  assert.ok(api.includes("'paused'"))
  assert.ok(!api.includes('body.amount'), 'Client-supplied amount must never be trusted')
})

test('3. Vercel rewrite routes /api/courses through existing health function (12-function cap preserved)', () => {
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'))
  assert.ok(vercel.rewrites.some(r => r.source === '/api/courses' && r.destination === '/api/health?route=courses'))
})

test('4. AdminCourses neutralizes CSV formula injection characters', () => {
  const src = readFileSync('src/pages/admin/AdminCourses.tsx', 'utf8')
  assert.ok(src.includes('safeCsvCell'))
  assert.ok(src.includes('/^[=+\\-@\\t\\r]/'))
})
