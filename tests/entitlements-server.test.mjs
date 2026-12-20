import test from 'node:test'
import assert from 'node:assert/strict'
import { getEntitlementContext, canUseFeature, recordSuccessfulUsage, requirePro, paywallResponseBody, bindUsageRequestId } from '../src/lib/entitlements/server.ts'

const NEW_USER = '2027-01-10T00:00:00Z' // created after the v2 start date
const OLD_USER = '2026-11-01T00:00:00Z'

function seed({ plan = 'free', created = NEW_USER, usage = [], rpc = null } = {}) {
  globalThis.__db = { tables: { profiles: [{ id: 'u1', plan, created_at: created }], usage_tracking: usage }, rpc }
  return getEntitlementContext('u1')
}

test('plan and legacy status come from the profile row', async () => {
  const a = await seed({ plan: 'pro', created: OLD_USER })
  assert.deepEqual(a, { userId: 'u1', plan: 'pro', legacy: true })
  const b = await seed({ plan: 'report', created: NEW_USER })
  assert.deepEqual(b, { userId: 'u1', plan: 'free', legacy: false }) // report is not Pro
})

test('canUseFeature is read-only and reflects stored usage (8 of 10 remaining is allowed)', async () => {
  const ctx = await seed({ created: OLD_USER, usage: [{ user_id: 'u1', feature: 'recruiter', period: 'lifetime', count: 2 }] })
  const d = await canUseFeature(ctx, 'sarah_chat')
  assert.equal(d.allowed, true); assert.equal(d.remaining, 8)
  const before = JSON.stringify(globalThis.__db.tables.usage_tracking)
  await canUseFeature(ctx, 'sarah_chat'); await canUseFeature(ctx, 'sarah_chat')
  assert.equal(JSON.stringify(globalThis.__db.tables.usage_tracking), before, 'checking must never change a counter')
})

test('new accounts get 5 chat messages; at 5 used they are blocked with the chat reason', async () => {
  const ctx = await seed({ usage: [{ user_id: 'u1', feature: 'recruiter', period: 'lifetime', count: 5 }] })
  const d = await canUseFeature(ctx, 'sarah_chat')
  assert.equal(d.allowed, false); assert.equal(d.reason, 'chat_limit_reached')
  assert.deepEqual(paywallResponseBody('sarah_chat', d), { error: 'paywall', feature: 'sarah_chat', reason: 'chat_limit_reached', used: 5, limit: 5, remaining: 0 })
})

test('Pro users are never counted or blocked', async () => {
  const ctx = await seed({ plan: 'pro' })
  assert.equal((await canUseFeature(ctx, 'resume_download')).allowed, true)
  const r = await recordSuccessfulUsage(ctx, 'sarah_chat')
  assert.deepEqual(r, { ok: true, used: 0, limit: null })
  assert.deepEqual(globalThis.__db.tables.usage_tracking, [])
})

test('free users are blocked from Pro-only features with the specific reason', async () => {
  const ctx = await seed()
  assert.deepEqual(await requirePro(ctx, 'resume_download'), { ok: false, reason: 'resume_download_locked' })
  assert.equal((await requirePro(await seed({ plan: 'pro' }), 'resume_download')).ok, true)
})

test('RPC path: passes the right arguments and maps the result', async () => {
  let seen
  const ctx = await seed({ rpc: async (name, args) => { seen = { name, args }; return { data: [{ ok: true, used: 2 }], error: null } } })
  const r = await recordSuccessfulUsage(ctx, 'resume_analysis', { requestId: 'req-1' })
  assert.deepEqual(r, { ok: true, used: 2, limit: 1 })
  assert.equal(seen.name, 'record_usage')
  assert.equal(seen.args.p_feature, 'resume'); assert.equal(seen.args.p_period, 'lifetime')
  assert.equal(seen.args.p_limit, 1); assert.equal(seen.args.p_request_id, 'req-1')
})

test('RPC says exhausted: result is ok:false so the route withholds the output', async () => {
  const ctx = await seed({ rpc: async () => ({ data: [{ ok: false, used: 1 }], error: null }) })
  assert.equal((await recordSuccessfulUsage(ctx, 'resume_analysis')).ok, false)
})

test('fallback (migration not applied): counts once on success and stops at the limit', async () => {
  const ctx = await seed() // no rpc -> error -> fallback
  const first = await recordSuccessfulUsage(ctx, 'resume_analysis')
  assert.equal(first.ok, true); assert.equal(first.used, 1)
  const second = await recordSuccessfulUsage(ctx, 'resume_analysis')
  assert.equal(second.ok, false)
  assert.equal(globalThis.__db.tables.usage_tracking[0].count, 1)
})

test('fallback: a failed insert is reported as not-recorded rather than silently succeeding', async () => {
  const ctx = await seed()
  globalThis.__db.failInsert = true
  assert.equal((await recordSuccessfulUsage(ctx, 'resume_analysis')).ok, false)
})

test('failed usage lookup is not treated as zero uses', async () => {
  const ctx = await seed()
  globalThis.__db.failUsageLookup = true
  await assert.rejects(() => canUseFeature(ctx, 'sarah_chat'), /usage lookup failed/)
})

test('open features (job tracker, basic calculator) are never metered', async () => {
  const ctx = await seed()
  assert.deepEqual(await recordSuccessfulUsage(ctx, 'job_tracker'), { ok: true, used: 0, limit: null })
  assert.equal((await canUseFeature(ctx, 'calculator_basic')).allowed, true)
})

test('bindUsageRequestId keeps retries stable and separates reused IDs with different inputs', () => {
  const payload = { role: 'Engineer', location: 'Austin' }
  const first = bindUsageRequestId('req-1', payload)
  const retry = bindUsageRequestId('req-1', { role: 'Engineer', location: 'Austin' })
  const reused = bindUsageRequestId('req-1', { role: 'Engineer', location: 'Denver' })
  assert.equal(first, retry)
  assert.notEqual(first, reused)
  assert.equal(bindUsageRequestId(undefined, payload), undefined)
  assert.match(first, /^req-1:[0-9a-f]{32}$/)
})
