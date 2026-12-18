import test from 'node:test'
import assert from 'node:assert/strict'
import { findUnsupportedClaims, looksLikeFullResume, resumePreview, FACTUAL_ACCURACY_RULES } from '../src/lib/resume-accuracy.ts'

const SOURCE = `Sales Development Representative, Acme (Jan 2021 - Mar 2024)
- Qualified 35 SaaS opportunities per quarter
- Booked 12 meetings per month and used Salesforce daily
- Worked with CS team on handoffs`

test('"35" must not become "35+" (the reported fabrication)', () => {
  const out = '- Qualified 35+ SaaS opportunities per quarter'
  const flagged = findUnsupportedClaims(SOURCE, out)
  assert.deepEqual(flagged.map(f => [f.token, f.reason]), [['35+', 'plus_added']])
})

test('invented figures, percentages and dates are caught', () => {
  const out = '- Increased pipeline 40% and generated $2.4M in revenue; promoted in 2023 after hitting 130% of quota'
  const tokens = findUnsupportedClaims(SOURCE, out).map(f => f.token)
  assert.ok(tokens.includes('40%'))
  assert.ok(tokens.includes('$2.4M'))
  assert.ok(tokens.includes('130%'))
  assert.ok(tokens.includes('2023'))
})

test('exact preserved numbers pass, and rewording without new numbers passes', () => {
  const out = '- Qualified 35 SaaS opportunities each quarter and booked 12 meetings per month in Salesforce (Jan 2021 - Mar 2024)'
  assert.deepEqual(findUnsupportedClaims(SOURCE, out), [])
})

test('numbers the user supplied later in the conversation count as supported', () => {
  const source = SOURCE + '\nUser: I also closed 18 renewals last year'
  assert.deepEqual(findUnsupportedClaims(source, '- Closed 18 renewals'), [])
})

test('single digits and list numbering are ignored', () => {
  assert.deepEqual(findUnsupportedClaims(SOURCE, '1. First point\n2. Second point\n3 bullets'), [])
})

test('rules text forbids the listed fabrications', () => {
  for (const w of ['revenue', 'quota', 'certifications', 'employment dates', 'renewal ownership', '35+']) {
    assert.ok(FACTUAL_ACCURACY_RULES.toLowerCase().includes(w.toLowerCase()), w)
  }
})

const FULL = `Jane Doe
jane@x.com

SUMMARY
Sales professional with experience.

EXPERIENCE
SDR — Acme | 2021 - 2024
- Did a thing
- Did another thing
- Third thing
- Fourth thing

EDUCATION
BA — State U

SKILLS
Salesforce, Outreach`

test('full-resume detection and free preview truncation', () => {
  assert.equal(looksLikeFullResume(FULL), true)
  assert.equal(looksLikeFullResume('Here are three tips:\n- one\n- two\n- three'), false)
  const preview = resumePreview(FULL)
  assert.ok(preview.includes('SUMMARY'))
  assert.ok(!preview.includes('EDUCATION'))
  assert.ok(!preview.includes('Salesforce, Outreach'))
})
