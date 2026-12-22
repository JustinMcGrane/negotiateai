// The chat shows "Download PDF" (and saves to the Resume Vault) only when a message is a complete resume.
// Regression: after Sarah switched to the Hayven layout ("SKILLS & TOOLS", "EDUCATION & TRAINING"), the old
// exact-match heading list stopped recognizing her resumes and the button disappeared.
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { looksLikeResume } = await import('../src/lib/resume-detect.ts')
const { RESUME_WRITING_RULES } = await import('../src/lib/resume-writing.ts')

const HAYVEN_LAYOUT = `Here's your resume. A Download PDF button is below this message.

Justin McGrane
Customer Success
Austin, TX | justin@example.test | (303) 555-0203

Customer success professional with 5+ years in B2B sales and account management, managing 110 SMB accounts.

PROFESSIONAL EXPERIENCE
Deel | Associate Customer Success Manager, SMB | Aug 2025 – Present
- Generated $160,000 in expansion revenue by analyzing product usage.
- Recovered 12 at-risk accounts by identifying early signs of churn.

SKILLS & TOOLS
Customer retention, churn prevention, renewals, account expansion
Salesforce, HubSpot, Zendesk, Gong

EDUCATION & TRAINING
Colorado State University | Bachelor of Arts in Communication Studies`

test('a resume in the Hayven layout gets the Download PDF button', () => {
  assert.equal(looksLikeResume(HAYVEN_LAYOUT), true)
})

test('the example layout in Sarah\'s instructions is always recognized as a resume', () => {
  const start = RESUME_WRITING_RULES.indexOf('Full Name')
  const end = RESUME_WRITING_RULES.indexOf('Training or certification • Training or certification')
  const example = RESUME_WRITING_RULES.slice(start, end + 60)
  assert.ok(start > 0 && end > start, 'example layout found in the rules')
  assert.equal(looksLikeResume(example + '\n' + 'x'.repeat(400)), true)
})

test('older formats still work: markdown bold headings and plain headings', () => {
  const md = `**SUMMARY**\nOperator with results.\n\n**EXPERIENCE**\nCSM — Deel | 2025 – Present\n- Did a thing well.\n\n**SKILLS**\nSales, CS\n\n**EDUCATION**\nBA — CSU\n` + ' '.repeat(400)
  assert.equal(looksLikeResume(md), true)
  const plain = `Summary\nOperator.\n\nExperience\nCSM, Deel 2025\n- Did a thing.\n\nEducation\nBA, CSU\n` + ' '.repeat(400)
  assert.equal(looksLikeResume(plain), true)
})

test('advice that only mentions resume sections does not get a PDF button', () => {
  const prose = 'Your experience section is strong, but your skills section needs more keywords. In the education part, add your certification. ' .repeat(5)
  assert.equal(looksLikeResume(prose), false)
  assert.equal(looksLikeResume('PROFESSIONAL EXPERIENCE\nDeel | CSM | 2025\n' + 'x'.repeat(400)), false, 'one heading is not a resume')
  assert.equal(looksLikeResume('SKILLS\nA\nEDUCATION\nB'), false, 'too short')
})
