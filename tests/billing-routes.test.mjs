// Regression tests for the two High audit findings:
//  H1: deleting an account must cancel any billable Stripe subscription first, and must not delete if that fails.
//  H2: a guest checkout must never upgrade or re-link an existing account, and a session can set up only one account.
//      A signed-in user can claim a guest purchase only with their own verified email.
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

const { POST: deleteAccount } = await import('../src/app/api/account/delete/route.ts')
const { POST: completeCheckout } = await import('../src/app/api/checkout/complete/route.ts')
const { POST: confirmCheckout } = await import('../src/app/api/checkout/confirm/route.ts')
const { planForSession, canClaimGuestPurchase } = await import('../src/lib/checkout-plan.ts')

const VERIFIED = '2026-12-01T00:00:00Z'
const req = (body) => new Request('http://localhost/x', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const calls = (name) => (globalThis.__stripe.calls ?? []).filter(([n]) => n === name)
const paidSession = (over = {}) => ({ id: 'cs_test_1', status: 'complete', payment_status: 'paid', mode: 'subscription', customer: 'cus_payer', subscription: 'sub_guest', customer_details: { email: 'victim@example.test' }, metadata: { priceId: 'price_pro' }, ...over })

beforeEach(() => {
  globalThis.__db = { tables: { profiles: [] }, rpc: null }
  globalThis.__stripe = { sessions: {}, customers: {}, subscriptions: [{ id: 'sub_guest', customer: 'cus_payer', status: 'active' }], calls: [] }
})

// ---------- H1: account deletion ----------

test('H1: signed-out delete is rejected', async () => {
  const res = await deleteAccount()
  assert.equal(res.status, 401)
})

test('H1: deleting a Pro account cancels every billable subscription before deleting the user', async () => {
  globalThis.__db.user = { id: 'u1', email: 'a@example.test' }
  globalThis.__db.tables.profiles.push({ id: 'u1', plan: 'pro', stripe_customer_id: 'cus_1' })
  globalThis.__stripe.subscriptions = [
    { id: 'sub_active', customer: 'cus_1', status: 'active' },
    { id: 'sub_pastdue', customer: 'cus_1', status: 'past_due' },
    { id: 'sub_old', customer: 'cus_1', status: 'canceled' },
  ]
  const res = await deleteAccount()
  assert.equal(res.status, 200)
  assert.deepEqual(calls('subscriptions.cancel').map(([, id]) => id).sort(), ['sub_active', 'sub_pastdue'])
  assert.deepEqual(globalThis.__db.deletedUsers, ['u1'])
})

test('H1: if Stripe cancellation fails, the account is NOT deleted', async () => {
  globalThis.__db.user = { id: 'u1', email: 'a@example.test' }
  globalThis.__db.tables.profiles.push({ id: 'u1', plan: 'pro', stripe_customer_id: 'cus_1' })
  globalThis.__stripe.listError = Object.assign(new Error('Stripe down'), { code: 'api_error' })
  const res = await deleteAccount()
  assert.equal(res.status, 502)
  assert.equal(globalThis.__db.deletedUsers, undefined)
})

test('H1: a Stripe customer that no longer exists does not block deletion', async () => {
  globalThis.__db.user = { id: 'u1', email: 'a@example.test' }
  globalThis.__db.tables.profiles.push({ id: 'u1', plan: 'free', stripe_customer_id: 'cus_gone' })
  globalThis.__stripe.listError = Object.assign(new Error('No such customer'), { code: 'resource_missing' })
  const res = await deleteAccount()
  assert.equal(res.status, 200)
  assert.deepEqual(globalThis.__db.deletedUsers, ['u1'])
})

test('H1: a free account with no Stripe customer is deleted without calling Stripe', async () => {
  globalThis.__db.user = { id: 'u1', email: 'a@example.test' }
  globalThis.__db.tables.profiles.push({ id: 'u1', plan: 'free', stripe_customer_id: null })
  const res = await deleteAccount()
  assert.equal(res.status, 200)
  assert.equal(calls('subscriptions.list').length, 0)
  assert.deepEqual(globalThis.__db.deletedUsers, ['u1'])
})

// ---------- H2: guest checkout completion ----------

test('H2: a guest payment using an existing account\'s email does not touch that account', async () => {
  globalThis.__stripe.sessions.cs_test_1 = paidSession()
  globalThis.__stripe.customers.cus_payer = { id: 'cus_payer', metadata: {} }
  globalThis.__db.tables.profiles.push({ id: 'victim', email: 'victim@example.test', plan: 'pro', stripe_customer_id: 'cus_victim' })
  globalThis.__db.createUser = async () => ({ data: { user: null }, error: { message: 'A user with this email address has already been registered' } })

  const res = await completeCheckout(req({ session_id: 'cs_test_1', password: 'longenough' }))
  const body = await res.json()
  assert.equal(res.status, 409)
  assert.equal(body.code, 'account_exists')
  const victim = globalThis.__db.tables.profiles[0]
  assert.equal(victim.stripe_customer_id, 'cus_victim', 'existing billing link is unchanged')
  assert.equal(victim.plan, 'pro')
  assert.equal(calls('customers.update').length, 0)
})

test('H2: a session that already set up an account cannot be replayed', async () => {
  globalThis.__stripe.sessions.cs_test_1 = paidSession({ customer_details: { email: 'new@example.test' } })
  globalThis.__stripe.customers.cus_payer = { id: 'cus_payer', metadata: { userId: 'already-linked' } }
  const res = await completeCheckout(req({ session_id: 'cs_test_1', password: 'longenough' }))
  assert.equal(res.status, 409)
  assert.equal((await res.json()).code, 'already_completed')
  assert.equal(globalThis.__db.createUserCalls, undefined, 'no account is created on replay')
})

test('H2: a purchase made while signed in is never completed through the guest route', async () => {
  globalThis.__stripe.sessions.cs_test_1 = paidSession({ metadata: { priceId: 'price_pro', userId: 'u-signed-in' } })
  const res = await completeCheckout(req({ session_id: 'cs_test_1', password: 'longenough' }))
  assert.equal(res.status, 409)
  assert.equal(globalThis.__db.createUserCalls, undefined)
})

test('H2: an unpaid session is rejected', async () => {
  globalThis.__stripe.sessions.cs_test_1 = paidSession({ status: 'open', payment_status: 'unpaid' })
  const res = await completeCheckout(req({ session_id: 'cs_test_1', password: 'longenough' }))
  assert.equal(res.status, 402)
})

test('H2: a new guest subscriber gets Pro, and the Stripe customer is linked to the new account', async () => {
  globalThis.__stripe.sessions.cs_test_1 = paidSession({ customer_details: { email: 'new@example.test' } })
  globalThis.__stripe.customers.cus_payer = { id: 'cus_payer', metadata: {} }
  globalThis.__db.tables.profiles.push({ id: 'new-user', plan: 'free', stripe_customer_id: null })
  const res = await completeCheckout(req({ session_id: 'cs_test_1', password: 'longenough' }))
  assert.equal(res.status, 200)
  assert.equal(globalThis.__db.tables.profiles[0].plan, 'pro')
  assert.equal(globalThis.__db.tables.profiles[0].stripe_customer_id, 'cus_payer')
  assert.equal(globalThis.__stripe.customers.cus_payer.metadata.userId, 'new-user')
})

test('H2: a one-time payment is a report, never Pro', async () => {
  globalThis.__stripe.sessions.cs_test_1 = paidSession({ mode: 'payment', customer: null, customer_details: { email: 'new@example.test' } })
  globalThis.__db.tables.profiles.push({ id: 'new-user', plan: 'free', stripe_customer_id: null })
  const res = await completeCheckout(req({ session_id: 'cs_test_1', password: 'longenough' }))
  assert.equal(res.status, 200)
  assert.equal(globalThis.__db.tables.profiles[0].plan, 'report')
})

// ---------- H2: signed-in claim of a guest purchase ----------

function signedIn(over = {}) {
  globalThis.__db.user = { id: 'u1', email: 'Victim@Example.test', email_confirmed_at: VERIFIED, ...over }
  globalThis.__db.tables.profiles.push({ id: 'u1', plan: 'free', stripe_customer_id: null })
}

test('H2: the owner of the verified email can claim their guest purchase', async () => {
  signedIn()
  globalThis.__stripe.sessions.cs_test_1 = paidSession()
  globalThis.__stripe.customers.cus_payer = { id: 'cus_payer', metadata: {} }
  const res = await confirmCheckout(req({ sessionId: 'cs_test_1' }))
  assert.equal(res.status, 200)
  assert.equal((await res.json()).isPro, true)
  assert.equal(globalThis.__db.tables.profiles[0].plan, 'pro')
  assert.equal(globalThis.__stripe.customers.cus_payer.metadata.userId, 'u1')
})

test('H2: a different email cannot claim a guest purchase', async () => {
  signedIn({ email: 'someone-else@example.test' })
  globalThis.__stripe.sessions.cs_test_1 = paidSession()
  globalThis.__stripe.customers.cus_payer = { id: 'cus_payer', metadata: {} }
  const res = await confirmCheckout(req({ sessionId: 'cs_test_1' }))
  assert.equal(res.status, 403)
  assert.equal(globalThis.__db.tables.profiles[0].plan, 'free')
})

test('H2: an unverified email cannot claim a guest purchase', async () => {
  signedIn({ email_confirmed_at: null })
  globalThis.__stripe.sessions.cs_test_1 = paidSession()
  globalThis.__stripe.customers.cus_payer = { id: 'cus_payer', metadata: {} }
  const res = await confirmCheckout(req({ sessionId: 'cs_test_1' }))
  assert.equal(res.status, 403)
})

test('H2: a purchase already linked to another account cannot be claimed', async () => {
  signedIn()
  globalThis.__stripe.sessions.cs_test_1 = paidSession()
  globalThis.__stripe.customers.cus_payer = { id: 'cus_payer', metadata: { userId: 'other-user' } }
  const res = await confirmCheckout(req({ sessionId: 'cs_test_1' }))
  assert.equal(res.status, 403)
})

test('H2: claiming never replaces an account\'s existing, different billing customer', async () => {
  globalThis.__db.user = { id: 'u1', email: 'victim@example.test', email_confirmed_at: VERIFIED }
  globalThis.__db.tables.profiles.push({ id: 'u1', plan: 'free', stripe_customer_id: 'cus_original' })
  globalThis.__stripe.sessions.cs_test_1 = paidSession()
  globalThis.__stripe.customers.cus_payer = { id: 'cus_payer', metadata: {} }
  const res = await confirmCheckout(req({ sessionId: 'cs_test_1' }))
  assert.equal(res.status, 409)
  assert.equal(globalThis.__db.tables.profiles[0].stripe_customer_id, 'cus_original')
})

test('H2: a signed-in purchase still cannot be confirmed by a different user', async () => {
  signedIn()
  globalThis.__stripe.sessions.cs_test_1 = paidSession({ metadata: { priceId: 'price_pro', userId: 'someone-else' } })
  const res = await confirmCheckout(req({ sessionId: 'cs_test_1' }))
  assert.equal(res.status, 403)
})

// ---------- helpers ----------

test('planForSession: payment is report, subscription is pro, elite only on the configured elite price', () => {
  assert.equal(planForSession({ mode: 'payment', metadata: {} }), 'report')
  assert.equal(planForSession({ mode: 'subscription', metadata: { priceId: 'price_pro' } }, 'price_elite'), 'pro')
  assert.equal(planForSession({ mode: 'subscription', metadata: { priceId: 'price_elite' } }, 'price_elite'), 'elite')
  assert.equal(planForSession({ mode: 'subscription', metadata: {} }, undefined), 'pro')
})

test('canClaimGuestPurchase: exact verified email match, case-insensitive, and not owned by someone else', () => {
  const base = { paidEmail: 'A@x.test', userEmail: 'a@x.test', userEmailConfirmed: true, customerOwner: null, userId: 'u1' }
  assert.equal(canClaimGuestPurchase(base), true)
  assert.equal(canClaimGuestPurchase({ ...base, customerOwner: 'u1' }), true)
  assert.equal(canClaimGuestPurchase({ ...base, customerOwner: 'u2' }), false)
  assert.equal(canClaimGuestPurchase({ ...base, userEmailConfirmed: false }), false)
  assert.equal(canClaimGuestPurchase({ ...base, userEmail: 'b@x.test' }), false)
  assert.equal(canClaimGuestPurchase({ ...base, paidEmail: null }), false)
})
