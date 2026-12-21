// Regression tests for the audit's M2 finding: /api/checkout accepted any Stripe price ID from the browser,
// so any active price in the account (an old, cheaper or test price) could be used to get Pro.
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

const { POST } = await import('../src/app/api/checkout/route.ts')
const { allowedPriceIds, isAllowedPrice, HAYVEN_PRO_PRICE_ID } = await import('../src/lib/checkout-plan.ts')

const req = (body) => new Request('http://localhost/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const creates = () => (globalThis.__stripe.calls ?? []).filter(([n]) => n === 'sessions.create')

beforeEach(() => {
  globalThis.__db = { user: { id: 'u1', email: 'u1@example.test' }, tables: { profiles: [{ id: 'u1', plan: 'free', stripe_customer_id: null }] }, rpc: null }
  globalThis.__stripe = { calls: [] }
})

test('the live Hayven Pro price is always allowed', () => {
  assert.equal(HAYVEN_PRO_PRICE_ID, 'price_1UmataHh9yQLJttUwGu9Iz81')
  assert.ok(isAllowedPrice(HAYVEN_PRO_PRICE_ID, {}))
})

test('prices configured in the deployment are allowed; blanks and non-price values are ignored', () => {
  const env = { NEXT_PUBLIC_STRIPE_PRO_PRICE_ID: 'price_configured', STRIPE_REPORT_PRICE_ID: 'price_report', STRIPE_ELITE_PRICE_ID: '', STRIPE_PRO_TRIAL_PRICE_ID: 'not-a-price' }
  const set = allowedPriceIds(env)
  assert.ok(set.has('price_configured'))
  assert.ok(set.has('price_report'))
  assert.ok(!set.has(''))
  assert.ok(!set.has('not-a-price'))
})

test('unknown, archived-style or malformed prices are refused', () => {
  for (const p of ['price_old5dollar', '', null, 42, { id: 'price_x' }]) assert.equal(isAllowedPrice(p, {}), false)
})

test('checkout refuses an unknown price before contacting Stripe', async () => {
  const res = await POST(req({ priceId: 'price_cheaper_old_one', returnPath: '/account/billing' }))
  assert.equal(res.status, 400)
  assert.equal(creates().length, 0)
})

test('checkout with the Hayven Pro price creates a Stripe session for that exact price', async () => {
  const res = await POST(req({ priceId: HAYVEN_PRO_PRICE_ID, returnPath: '/account/billing' }))
  assert.equal(res.status, 200)
  assert.equal((await res.json()).url, 'https://checkout.stripe.test/cs_test_new')
  assert.equal(creates().length, 1)
  assert.equal(creates()[0][1].line_items[0].price, HAYVEN_PRO_PRICE_ID)
})
