import test from 'node:test'
import assert from 'node:assert/strict'
import {
  rowToCareerProfile, careerProfileToRow, sanitizeCareerProfileInput, dashboardMode, isCareerChanger,
  formatCareerContext, buildSarahGreeting, nextStep, missingForOnboarding, salaryRelevant,
} from '../src/lib/career-profile.ts'

const CSM = {
  name: 'Justin',
  currentJobTitle: 'SaaS Sales Development Representative',
  targetJobTitle: 'Customer Success Manager',
  yearsExperience: '3-5',
  currentSalaryUsd: 75000,
  targetSalaryUsd: 90000,
  location: 'Austin, TX',
  primaryGoal: 'career_change',
  careerTransition: true,
}

test('sales-to-CSM user is a career changer and gets the career-changer dashboard (not SDR promotion)', () => {
  assert.equal(isCareerChanger(CSM), true)
  assert.equal(dashboardMode(CSM), 'career_changer')
  const step = nextStep(CSM)
  assert.match(step.title, /Customer Success Manager/)
  assert.equal(step.href, '/resume')
  assert.doesNotMatch(JSON.stringify(step), /promotion|SDR/i)
})

test('AI context labels current vs target and forbids SDR growth advice', () => {
  const ctx = formatCareerContext({ ...CSM, primaryGoal: 'resume' })
  assert.match(ctx, /Current role: SaaS Sales Development Representative/)
  assert.match(ctx, /TARGET role \(what they want next\): Customer Success Manager/)
  assert.match(ctx, /CHANGING CAREERS/)
  assert.match(ctx, /Do not suggest promotion/)
  assert.match(ctx, /newer statement wins/)
})

test('salary is not sent to the AI for a resume-focused user, but is for a negotiation goal', () => {
  assert.equal(salaryRelevant({ ...CSM, primaryGoal: 'resume' }), false)
  assert.doesNotMatch(formatCareerContext({ ...CSM, primaryGoal: 'resume' }), /salary/i)
  assert.match(formatCareerContext({ ...CSM, primaryGoal: 'negotiate_offer' }), /Current salary: \$75,000/)
})

test('Sarah greeting uses what the user already said and offers the four actions', () => {
  const g = buildSarahGreeting(CSM)
  assert.equal(g.known, true)
  assert.match(g.message, /^Hey Justin!/)
  assert.match(g.message, /Customer Success Manager/)
  assert.match(g.message, /SaaS Sales Development Representative/)
  assert.doesNotMatch(g.message, /What are you working on right now/)
  assert.deepEqual(g.actions.map(a => a.label), ['Review my resume', 'Identify my transferable skills', 'Find gaps in my experience', 'Practice a Customer Success Manager interview'])
})

test('greeting never invents facts: with nothing known it falls back to a generic question', () => {
  const g = buildSarahGreeting({})
  assert.equal(g.known, false)
  assert.match(g.message, /What are you working on/)
  assert.equal(g.actions.length, 0)
})

test('a raise-seeker is NOT a career changer even though title fields exist', () => {
  const p = { currentJobTitle: 'Account Executive', primaryGoal: 'raise', careerTransition: false }
  assert.equal(isCareerChanger(p), false)
  assert.equal(dashboardMode(p), 'raise')
})

test('dashboard has a distinct mode for each audience', () => {
  const m = g => dashboardMode({ primaryGoal: g })
  assert.equal(m('new_job'), 'job_seeker')
  assert.equal(m('negotiate_offer'), 'offer')
  assert.equal(m('raise'), 'raise')
  assert.equal(m('promotion'), 'promotion')
  assert.equal(m('interview_prep'), 'interview')
  assert.equal(m('evaluate_comp'), 'comp')
  assert.equal(m('resume'), 'resume')
})

test('legacy rows: onboarding_role is read as the CURRENT title and target stays empty (never overwritten)', () => {
  const p = rowToCareerProfile({ onboarding_role: 'Software Engineer', onboarding_goal: 'negotiate', onboarding_experience: '6-10' })
  assert.equal(p.currentJobTitle, 'Software Engineer')
  assert.equal(p.targetJobTitle, undefined)
  assert.equal(p.primaryGoal, 'negotiate_offer')
  assert.equal(p.yearsExperience, '6-10')
})

test('writing a profile keeps target and current separate and mirrors legacy columns', () => {
  const row = careerProfileToRow({ currentJobTitle: 'SDR', targetJobTitle: 'CSM', primaryGoal: 'career_change' })
  assert.equal(row.current_job_title, 'SDR')
  assert.equal(row.target_job_title, 'CSM')
  assert.equal(row.onboarding_role, 'SDR') // legacy = current, not target
  assert.equal(row.primary_goal, 'career_change')
  assert.equal(row.onboarding_goal, 'new_job')
})

test('partial updates only touch the fields provided (no accidental wipes)', () => {
  const row = careerProfileToRow({ targetJobTitle: 'CSM' })
  assert.ok(!('current_job_title' in row))
  assert.ok(!('onboarding_role' in row))
})

test('input validation: unknown values and unreasonable salaries are dropped, strings are trimmed', () => {
  const s = sanitizeCareerProfileInput({
    currentJobTitle: '  SDR  ', primaryGoal: 'take_over_world', currentSalaryUsd: '75,000', targetSalaryUsd: 5, employmentStatus: 'hacker',
    yearsExperience: '3-5', secondaryGoals: ['resume', 'nope', 'raise'], isAdmin: true,
  })
  assert.equal(s.currentJobTitle, 'SDR')
  assert.equal(s.primaryGoal, undefined)
  assert.equal(s.currentSalaryUsd, 75000)
  assert.equal(s.targetSalaryUsd, undefined)
  assert.equal(s.employmentStatus, undefined)
  assert.deepEqual(s.secondaryGoals, ['resume', 'raise'])
  assert.ok(!('isAdmin' in s))
})

test('onboarding needs only goal + current role (+ target role for career changers), never salary', () => {
  assert.deepEqual(missingForOnboarding({}), ['primaryGoal', 'currentJobTitle'])
  assert.deepEqual(missingForOnboarding({ primaryGoal: 'resume', currentJobTitle: 'SDR' }), [])
  assert.deepEqual(missingForOnboarding({ primaryGoal: 'career_change', currentJobTitle: 'SDR' }), ['targetJobTitle'])
  assert.deepEqual(missingForOnboarding(CSM), [])
})
