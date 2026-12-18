import test from 'node:test'
import assert from 'node:assert/strict'
import { buildLifecycleEmail, canSendLifecycle, escapeHtml } from '../src/lib/lifecycle-emails.ts'

const kinds = ['incomplete_onboarding', 'incomplete_resume_analysis', 'saved_resume_reminder', 'career_plan_progress', 'unused_benefits', 'incomplete_checkout']

test('nobody is emailed without explicit opt-in', () => {
  assert.equal(canSendLifecycle(null), false)
  assert.equal(canSendLifecycle({}), false)
  assert.equal(canSendLifecycle({ lifecycle_emails: false }), false)
  assert.equal(canSendLifecycle({ lifecycle_emails: true, unsubscribed: true }), false)
  assert.equal(canSendLifecycle({ lifecycle_emails: true }), true)
})

test('every template has an unsubscribe link, no fake urgency, and escapes user-supplied names', () => {
  for (const k of kinds) {
    const e = buildLifecycleEmail(k, { firstName: '<script>alert(1)</script>', appUrl: 'https://www.gethayven.com/', targetRole: 'CSM "Lead"', remainingFreeItems: ['1 resume analysis'], completedSteps: 2, totalSteps: 6 })
    assert.match(e.html, /\/unsubscribe/, k)
    assert.ok(!e.html.includes('<script>'), k)
    for (const banned of ['limited time', 'last chance', 'expires', 'hurry', 'only today', 'act now']) assert.ok(!e.html.toLowerCase().includes(banned), `${k}: ${banned}`)
    assert.ok(e.subject.length > 3 && e.text.length > 10, k)
  }
})

test('checkout email states that nothing was charged, and the escape helper works', () => {
  assert.match(buildLifecycleEmail('incomplete_checkout', { appUrl: 'https://x.test' }).html, /Nothing was charged/)
  assert.equal(escapeHtml(`<a href="x">&'`), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;')
})
