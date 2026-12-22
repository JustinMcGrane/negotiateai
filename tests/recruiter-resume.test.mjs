// Reliability tests for resume generation in Sarah's chat (/api/recruiter):
// - a Pro resume that hits the output limit is flagged instead of silently cut off, and no second pass is started;
// - the accuracy-repair pass is capped in time so it cannot push the request past the function's limit;
// - Pro replies have room for a complete long resume.
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

const { POST, maxDuration } = await import('../src/app/api/recruiter/route.ts')

const RESUME = `SUMMARY
Customer success leader.

EXPERIENCE
CSM — Deel | Aug 2025 – Present
- Grew expansion revenue by 35%

SKILLS
Sales: A, B, C`

const req = (messages) => new Request('http://localhost/api/recruiter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages }) })

async function result(res) {
  const text = await res.text()
  const i = text.lastIndexOf('\n\nRESULT:')
  if (i === -1) throw new Error('no RESULT in stream: ' + text.slice(-200))
  return JSON.parse(text.slice(i + 9))
}

beforeEach(() => {
  globalThis.__ai = { calls: [], reply: RESUME }
  globalThis.__db = {
    user: { id: 'u1', email: 'u1@example.test' },
    tables: { profiles: [{ id: 'u1', plan: 'pro', name: 'Test', created_at: '2026-01-01T00:00:00Z' }], sarah_memory: [] },
    rpc: null,
  }
})

test('the route allows enough time for a long Pro resume', () => {
  assert.ok(maxDuration >= 120)
})

test('Pro replies have room for a complete long resume', async () => {
  // "35%" is in the user's message, so no repair pass is needed.
  const res = await POST(req([{ role: 'user', content: 'Rewrite my resume. I grew expansion revenue by 35% at Deel.' }]))
  const r = await result(res)
  assert.match(r.content, /SUMMARY/)
  const streamCall = globalThis.__ai.calls.find(c => c && c.max_tokens)
  assert.ok(streamCall.max_tokens >= 8192)
})

test('a resume that hits the output limit is flagged, and no second pass is started', async () => {
  globalThis.__ai.stopReason = 'max_tokens'
  // "35%" is NOT in the user's message, which would normally trigger the repair pass.
  const res = await POST(req([{ role: 'user', content: 'Rewrite my resume.' }]))
  const r = await result(res)
  assert.match(r.content, /continue the resume/)
  assert.equal(globalThis.__ai.calls.filter(c => c && c.args).length, 0, 'no repair call on a truncated reply')
})

test('the accuracy repair pass runs with a time cap and no retries', async () => {
  globalThis.__ai.createReply = RESUME.replace('by 35%', 'significantly')
  const res = await POST(req([{ role: 'user', content: 'Rewrite my resume.' }]))
  const r = await result(res)
  const repair = globalThis.__ai.calls.find(c => c && c.args)
  assert.ok(repair, 'repair pass ran')
  assert.ok(repair.options.timeout > 0 && repair.options.timeout <= 60_000)
  assert.equal(repair.options.maxRetries, 0)
  assert.doesNotMatch(r.content, /35%/)
})

test('if the repair pass fails, the user still gets the resume with a verification note', async () => {
  globalThis.__ai.fail = 'Request timed out'
  const res = await POST(req([{ role: 'user', content: 'Rewrite my resume.' }]))
  const r = await result(res)
  assert.match(r.content, /SUMMARY/)
  assert.match(r.content, /Please verify before you use this/)
})

// ---------- What Sarah is told about writing resumes ----------

async function systemPromptFor(plan) {
  globalThis.__db.tables.profiles[0].plan = plan
  globalThis.__ai.reply = 'What roles are you targeting?'
  await (await POST(req([{ role: 'user', content: 'Can you write my resume?' }]))).text()
  return globalThis.__ai.calls.find(c => c && c.system)?.system ?? ''
}

for (const plan of ['pro', 'free']) {
  test(`${plan}: Sarah asks for missing details instead of writing a thin or placeholder resume`, async () => {
    const system = await systemPromptFor(plan)
    assert.match(system, /RESUME WRITING/)
    assert.match(system, /If anything is missing, do not write the resume yet/)
    assert.match(system, /Never put placeholders/)
  })

  test(`${plan}: Sarah writes in the Hayven layout and handles resumes longer than one page`, async () => {
    const system = await systemPromptFor(plan)
    assert.match(system, /Company Name \| Job Title \| Mon YYYY – Mon YYYY/)
    assert.match(system, /PROFESSIONAL EXPERIENCE/)
    assert.match(system, /two pages and why/)
    assert.match(system, /Earlier experience/)
    assert.doesNotMatch(system, /label it clearly as "\[Add your real number here\]"/)
  })
}

test('free users still get a preview, not the full resume, in the new layout', async () => {
  const { looksLikeFullResume, resumePreview } = await import('../src/lib/resume-accuracy.ts')
  const full = `Justin McGrane
Customer Success
Austin, TX | j@example.test | (303) 555-0203

Customer success professional with 5+ years in B2B sales.

PROFESSIONAL EXPERIENCE
Deel | Associate CSM | Aug 2025 – Present
- Recovered 12 at-risk accounts.

Paystand | Sales Coach | Jul 2024 – Aug 2025
- Achieved 122% of quota.

SKILLS & TOOLS
Salesforce, HubSpot

EDUCATION & TRAINING
Colorado State University | Bachelor of Arts`
  assert.ok(looksLikeFullResume(full))
  const preview = resumePreview(full)
  assert.match(preview, /Deel/)
  assert.doesNotMatch(preview, /Paystand/)
})
