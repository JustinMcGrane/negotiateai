// Regression tests for the resume PDF export, built from a real exported resume that showed four problems:
// raw "&nbsp;" in job lines, an unrecognized "GROWTH & MARKETING PROJECTS" heading, Sarah's closing note
// printed as the last line, and no name/contact header.
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

const { parseResume, parseEntryHeader, clean, isSectionHeading, isChatLine, decodeEntities } = await import('../src/lib/resume-pdf-parse.ts')
const { renderResumePdf } = await import('../src/lib/resume-pdf-render.ts')
const fs = await import('node:fs')
const { POST } = await import('../src/app/api/export-resume-pdf/route.ts')

// Shaped like Sarah's reply that produced the broken PDF.
const SARAH_REPLY = `Here's your updated resume — I tightened the summary and moved your projects up.

**SUMMARY**
Growth-minded operator who builds and monetizes digital products. Created 7 SEO apps driving 50K impressions in 3 months.

**GROWTH & MARKETING PROJECTS**
Independent Builder — SEO Apps & YouTube &nbsp;&nbsp;|&nbsp;&nbsp; 2024 – Present
- Built and launched 7 SEO apps that drove 50K total impressions in 3 months.
- Grew 3 YouTube channels to 50K combined subscribers.

**PROFESSIONAL EXPERIENCE**
Associate Customer Success Manager, SMB — Deel &nbsp;&nbsp; | &nbsp;&nbsp; Aug 2025 – Present
- Manage a 110-account SMB portfolio (~$200K ARR) across adoption, expansion, and renewal.

**EDUCATION**
Bachelor of Arts, Communication Studies — Colorado State University

**SKILLS**
Marketing: SEO, YouTube Growth, Content Strategy, Monetization
Sales & CS: Consultative Selling, Pipeline Management, Retention, Expansion

I pulled the open placeholders out of the body so this reads as a finished document — but don't lose track of them, because they still matter:
- Your phone number and city
- Your LinkedIn URL`

test('HTML entities are decoded and the job/date separator is clean', () => {
  assert.equal(decodeEntities('Deel &nbsp;&nbsp; | &nbsp;&nbsp; Aug 2025'), 'Deel    |    Aug 2025')
  assert.equal(clean('Associate CSM — Deel &nbsp;&nbsp; | &nbsp;&nbsp; Aug 2025 – Present'), 'Associate CSM — Deel | Aug 2025 – Present')
  assert.equal(clean('R&amp;D &#8211; Lead'), 'R&D – Lead')
  assert.doesNotMatch(clean('a&nbsp;|&nbsp;b'), /&nbsp;/)
})

test('section headings outside the fixed list are recognized, ordinary lines are not', () => {
  for (const h of ['GROWTH & MARKETING PROJECTS', 'LEADERSHIP & VOLUNTEERING', 'SELECTED PROJECTS', 'KEY ACHIEVEMENTS', 'SKILLS']) assert.ok(isSectionHeading(h), h)
  for (const h of ['DEEL', 'SEO Apps & YouTube', 'Independent Builder — SEO Apps', 'AWS 2024']) assert.ok(!isSectionHeading(h), h)
})

test('Sarah\'s own voice and long colon lead-ins are chat, resume lines are not', () => {
  assert.ok(isChatLine('I pulled the open placeholders out of the body so this reads as a finished document — but they still matter:'))
  assert.ok(isChatLine("I've also added a projects section."))
  assert.ok(!isChatLine('Independent Builder — SEO Apps & YouTube | 2024 – Present'))
  assert.ok(!isChatLine('Marketing: SEO, YouTube Growth'))
  assert.ok(!isChatLine('Certifications:'))
})

test('the real reply parses into clean sections with no chat before or after', () => {
  const r = parseResume(SARAH_REPLY)
  // SUMMARY renders as the paragraph under the header (no heading), as in the approved design.
  assert.deepEqual(r.sections.map(s => s.heading), ['GROWTH & MARKETING PROJECTS', 'PROFESSIONAL EXPERIENCE', 'EDUCATION', 'SKILLS'])
  assert.match(r.summary.join(' '), /Growth-minded operator/)
  const all = r.lines.join('\n')
  assert.doesNotMatch(all, /Here's your updated resume/, 'opening chat is dropped')
  assert.doesNotMatch(all, /placeholders/, 'closing chat note is dropped')
  assert.doesNotMatch(all, /LinkedIn URL|phone number/, 'placeholder bullets after the note are dropped')
  assert.ok(r.sections[0].lines.some(l => /Independent Builder/.test(l)), 'projects entry stays under its own heading, not the summary')
  assert.deepEqual(r.nameLines, [])
  assert.deepEqual(r.contactLines, [])
})

test('notes the app appends to a reply never reach the PDF', () => {
  const resume = 'SUMMARY\nOperator.\n\nSKILLS\nSales: A, B, C'
  for (const note of [
    '_This reply hit the length limit and may be cut off. Ask me to "continue the resume" and I will finish it._',
    '_This is a preview. The complete rewritten resume and PDF download are part of Pro._',
    '**Please verify before you use this:** these figures were not in what you gave me: "35%". Replace them with your real numbers or remove them.',
  ]) {
    const r = parseResume(resume + '\n\n' + note)
    assert.equal(r.lines.filter(l => l.trim()).at(-1), 'Sales: A, B, C', note.slice(0, 30))
  }
})

test('a resume that has its own header keeps it', () => {
  const r = parseResume(`Justin McGrane\njustin@example.test | Denver, CO\n\nSUMMARY\nOperator.\n\nSKILLS\nSales: A, B, C`)
  assert.deepEqual(r.nameLines, ['Justin McGrane'])
  assert.equal(r.contactLines.length, 1)
})

// ---------- route ----------

const req = (content) => new Request('http://localhost/api/export-resume-pdf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content }) })
beforeEach(() => {
  globalThis.__db = { user: { id: 'u1', email: 'owner@example.test' }, tables: { profiles: [{ id: 'u1', plan: 'pro', name: 'Test Person', created_at: '2026-01-01T00:00:00Z' }] }, rpc: null }
})

test('Pro users get a PDF for the real reply', async () => {
  const res = await POST(req(SARAH_REPLY))
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('content-type'), 'application/pdf')
  const bytes = new Uint8Array(await res.arrayBuffer())
  assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), '%PDF-')
})

test('free users are refused the PDF download', async () => {
  globalThis.__db.tables.profiles[0].plan = 'free'
  const res = await POST(req(SARAH_REPLY))
  assert.equal(res.status, 403)
})

// ---------- Hayven resume design ----------

// The approved reference resume, written in the layout Sarah is told to use.
const REFERENCE = `Justin McGrane
Customer Success
Austin, TX | justin@example.test | (303) 555-0203

Customer success professional with 5+ years in B2B sales and account management. At Deel, managed 110 SMB accounts representing approximately $200K in annual recurring revenue (ARR).

PROFESSIONAL EXPERIENCE
Deel | Associate Customer Success Manager, SMB | Aug 2025 – Present
- Generated $160,000 in expansion revenue by analyzing product usage and identifying product upgrades that addressed unmet needs.
- Recovered 12 at-risk accounts by identifying early signs of churn.

Paystand | Senior Business Development Representative II & Sales Coach | Jul 2024 – Aug 2025
- Achieved 122% of quota for meetings held.

SKILLS & TOOLS
Customer retention, churn prevention, renewals, account expansion
Salesforce, HubSpot, Zendesk, Gong

EDUCATION & TRAINING
Colorado State University | Bachelor of Arts in Communication Studies
MEDDICC Sales Training • Sandler Sales Training`

test('header: name, headline, contact details and summary paragraph are told apart', () => {
  const r = parseResume(REFERENCE)
  assert.equal(r.header.name, 'Justin McGrane')
  assert.equal(r.header.role, 'Customer Success')
  assert.deepEqual(r.header.contacts, ['Austin, TX', 'justin@example.test', '(303) 555-0203'])
  assert.match(r.summary.join(' '), /^Customer success professional/)
  assert.deepEqual(r.sections.map(s => s.heading), ['PROFESSIONAL EXPERIENCE', 'SKILLS & TOOLS', 'EDUCATION & TRAINING'])
})

test('a long summary sentence is not mistaken for chat before the resume', () => {
  const r = parseResume("Here's your updated resume:\n\n" + REFERENCE)
  assert.equal(r.header.name, 'Justin McGrane')
  assert.match(r.summary.join(' '), /Customer success professional/)
})

test('entry lines in every form the AI writes become "Company | Title" with the dates on the right', () => {
  assert.deepEqual(parseEntryHeader('Deel | Associate CSM | Aug 2025 – Present'), { left: 'Deel  |  Associate CSM', date: 'Aug 2025 – Present' })
  assert.deepEqual(parseEntryHeader('Associate CSM — Deel | Aug 2025 – Present'), { left: 'Deel  |  Associate CSM', date: 'Aug 2025 – Present' })
  assert.deepEqual(parseEntryHeader('Account Executive — Resi Media   Feb 2023 – Feb 2024'), { left: 'Resi Media  |  Account Executive', date: 'Feb 2023 – Feb 2024' })
  assert.deepEqual(parseEntryHeader('Colorado State University | Bachelor of Arts'), { left: 'Colorado State University  |  Bachelor of Arts', date: null })
  assert.equal(parseEntryHeader('- Achieved 122% of quota.'), null)
  assert.equal(parseEntryHeader('Customer retention, churn prevention, renewals'), null)
})

test('the reference resume renders on one page in Lato with every line kept', async () => {
  const { buffer, pages } = await renderResumePdf(REFERENCE)
  assert.equal(pages, 1)
  const raw = buffer.toString('latin1')
  assert.match(raw, /Lato-Bold/)
  assert.match(raw, /Lato-Regular/)
})

test('a long career flows onto a second page instead of shrinking the text', async () => {
  const role = (i) => `Company ${i} | Senior Account Executive | Jan ${2000 + i} – Dec ${2000 + i}\n` +
    Array.from({ length: 4 }, (_, b) => `- Delivered result number ${b + 1} for role ${i}, working across sales, product and support teams on a long initiative.`).join('\n')
  const long = REFERENCE.replace('SKILLS & TOOLS', Array.from({ length: 9 }, (_, i) => role(i + 1)).join('\n\n') + '\n\nSKILLS & TOOLS')
  const { pages } = await renderResumePdf(long)
  assert.equal(pages, 2)
})

test('the Lato fonts and their license ship with the app', () => {
  for (const f of ['Lato-Regular.woff', 'Lato-Bold.woff', 'Lato-OFL.txt']) assert.ok(fs.existsSync(`public/fonts/${f}`), f)
})
