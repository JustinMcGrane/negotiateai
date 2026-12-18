import test from 'node:test'
import assert from 'node:assert/strict'
import {
  FEATURES, decideAccess, isLegacyAccount, isProPlan, toPlan, periodKey, getAllowance, FREE_JOB_APPLICATION_LIMIT,
} from '../src/lib/entitlements/policy.ts'
import { getPaywallCopy } from '../src/lib/entitlements/paywall-copy.ts'

test('plan mapping: only pro/elite are Pro; report and unknown are free', () => {
  assert.equal(isProPlan('pro'), true)
  assert.equal(isProPlan('ELITE'), true)
  assert.equal(isProPlan('report'), false)
  assert.equal(isProPlan(null), false)
  assert.equal(toPlan('free'), 'free')
})

test('legacy accounts keep their previously promised allowances', () => {
  const start = '2026-12-20T00:00:00.000Z'
  assert.equal(isLegacyAccount('2026-11-01T00:00:00Z', start), true)
  assert.equal(isLegacyAccount('2026-12-21T00:00:00Z', start), false)
  assert.equal(isLegacyAccount(null, start), true) // unknown age never loses an allowance
  assert.equal(getAllowance('sarah_chat', true)?.limit, 10)
  assert.equal(getAllowance('sarah_chat', false)?.limit, 5)
  assert.equal(getAllowance('resume_analysis', true)?.limit, 1)
  assert.equal(getAllowance('resume_analysis', false)?.limit, 1)
})

test('free user with unused allowance is ALLOWED (page must not be blocked)', () => {
  for (const f of ['sarah_chat', 'resume_analysis', 'cover_letter', 'interview_practice', 'calculator_equity', 'calculator_comp']) {
    const d = decideAccess({ feature: f, plan: 'free', legacy: false, used: 0 })
    assert.equal(d.allowed, true, f)
    assert.ok(d.remaining > 0, f)
    assert.equal(d.reason, null, f)
  }
})

test('exhausted allowance blocks with the feature-specific reason, never a generic chat reason', () => {
  const chat = decideAccess({ feature: 'sarah_chat', plan: 'free', legacy: false, used: 5 })
  assert.equal(chat.allowed, false)
  assert.equal(chat.reason, 'chat_limit_reached')
  const resume = decideAccess({ feature: 'resume_analysis', plan: 'free', legacy: false, used: 1 })
  assert.equal(resume.reason, 'resume_analysis_limit_reached')
  const cl = decideAccess({ feature: 'cover_letter', plan: 'free', legacy: false, used: 1 })
  assert.equal(cl.reason, 'cover_letter_locked')
  const practice = decideAccess({ feature: 'interview_practice', plan: 'free', legacy: false, used: 2 })
  assert.equal(practice.reason, 'interview_practice_limit_reached')
})

test('remaining chat messages are exact: 8 of 10 left means NOT exhausted (the reported bug)', () => {
  const d = decideAccess({ feature: 'sarah_chat', plan: 'free', legacy: true, used: 2 })
  assert.equal(d.allowed, true)
  assert.equal(d.remaining, 8)
})

test('pro-only features are locked for free users with the right reason, open for Pro', () => {
  assert.equal(decideAccess({ feature: 'resume_download', plan: 'free', legacy: false, used: 0 }).reason, 'resume_download_locked')
  assert.equal(decideAccess({ feature: 'resume_rewrite', plan: 'free', legacy: false, used: 0 }).reason, 'resume_rewrite_locked')
  assert.equal(decideAccess({ feature: 'resume_tailoring', plan: 'free', legacy: false, used: 0 }).reason, 'resume_tailoring_locked')
  assert.equal(decideAccess({ feature: 'negotiation_tools', plan: 'free', legacy: false, used: 0 }).reason, 'negotiation_tool_locked')
  assert.equal(decideAccess({ feature: 'career_plan', plan: 'free', legacy: false, used: 0 }).reason, 'career_plan_locked')
  for (const f of Object.keys(FEATURES)) {
    const d = decideAccess({ feature: f, plan: 'pro', legacy: false, used: 9999 })
    assert.equal(d.allowed, true, `pro should access ${f}`)
    assert.equal(d.remaining, null)
  }
})

test('open features (job tracker, basic calculator) are never blocked by the usage counter', () => {
  assert.equal(decideAccess({ feature: 'job_tracker', plan: 'free', legacy: false, used: 99 }).allowed, true)
  assert.equal(decideAccess({ feature: 'calculator_basic', plan: 'free', legacy: false, used: 99 }).allowed, true)
  assert.equal(FREE_JOB_APPLICATION_LIMIT, 3)
})

test('periods: lifetime is constant, monthly rolls over', () => {
  assert.equal(periodKey('lifetime', new Date('2026-01-15')), 'lifetime')
  assert.equal(periodKey('monthly', new Date(2026, 0, 15)), '2026-01')
  assert.equal(periodKey('monthly', new Date(2026, 11, 15)), '2026-12')
})

test('usage keys are unchanged so existing counters carry over', () => {
  assert.equal(FEATURES.sarah_chat.usageKey, 'recruiter')
  assert.equal(FEATURES.resume_analysis.usageKey, 'resume')
  assert.equal(FEATURES.cover_letter.usageKey, 'cover-letter')
  assert.equal(FEATURES.interview_practice.usageKey, 'sarah')
})

test('every paywall reason has distinct honest copy; no fake urgency, no invented testimonials', () => {
  const reasons = ['chat_limit_reached','resume_analysis_limit_reached','resume_rewrite_locked','resume_download_locked','resume_tailoring_locked','cover_letter_locked','job_tracker_limit_reached','interview_practice_limit_reached','negotiation_tool_locked','advanced_calculator_locked','career_plan_locked','general_upgrade']
  const headlines = new Set()
  for (const r of reasons) {
    const c = getPaywallCopy(r, {})
    headlines.add(c.headline)
    const all = JSON.stringify(c).toLowerCase()
    for (const banned of ['limited time', 'only today', 'hurry', 'countdown', 'spots left', 'testimonial', '$20,000', 'leaving money']) {
      assert.ok(!all.includes(banned), `${r} contains "${banned}"`)
    }
    assert.ok(c.cta.includes('$20/month'), r)
  }
  assert.equal(headlines.size, reasons.length)
})

test('download paywall matches the approved copy and never says messages are used up', () => {
  const c = getPaywallCopy('resume_download_locked', {})
  assert.equal(c.headline, 'Your optimized resume is ready.')
  assert.equal(c.cta, 'Unlock my resume — $20/month')
  assert.ok(!/used your free messages/i.test(JSON.stringify(c)))
})

test('trial wording appears only when a trial really exists', () => {
  assert.ok(!/trial/i.test(getPaywallCopy('general_upgrade', { trialDays: 0 }).secondary))
  assert.match(getPaywallCopy('general_upgrade', { trialDays: 7 }).secondary, /7-day free trial, then \$20\/month/)
})

test('career-plan paywall uses the user\'s real target role, with a safe fallback', () => {
  const c = getPaywallCopy('career_plan_locked', { targetRole: 'Customer Success Manager', currentRole: 'sales' })
  assert.match(c.headline, /Customer Success Manager/)
  assert.match(getPaywallCopy('career_plan_locked', {}).headline, /next step/i)
})
