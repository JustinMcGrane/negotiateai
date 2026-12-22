// Regression tests for the resume PDF export, built from a real exported resume that showed four problems:
// raw "&nbsp;" in job lines, an unrecognized "GROWTH & MARKETING PROJECTS" heading, Sarah's closing note
// printed as the last line, and no name/contact header.
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

const { parseResume, clean, isSectionHeading, isChatLine, decodeEntities } = await import('../src/lib/resume-pdf-parse.ts')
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
  assert.deepEqual(r.sections.map(s => s.heading), ['SUMMARY', 'GROWTH & MARKETING PROJECTS', 'PROFESSIONAL EXPERIENCE', 'EDUCATION', 'SKILLS'])
  const all = r.lines.join('\n')
  assert.doesNotMatch(all, /Here's your updated resume/, 'opening chat is dropped')
  assert.doesNotMatch(all, /placeholders/, 'closing chat note is dropped')
  assert.doesNotMatch(all, /LinkedIn URL|phone number/, 'placeholder bullets after the note are dropped')
  assert.ok(r.sections[1].lines.some(l => /Independent Builder/.test(l)), 'projects entry stays under its own heading, not the summary')
  assert.deepEqual(r.nameLines, [])
  assert.deepEqual(r.contactLines, [])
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
