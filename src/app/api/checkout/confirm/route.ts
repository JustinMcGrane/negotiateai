import { billingKey } from "@/lib/billing-guard";
import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { isProPlan } from '@/lib/entitlements/policy'
import { serverTrack } from '@/lib/analytics-server'
import { canClaimGuestPurchase, planForSession } from '@/lib/checkout-plan'

function getStripe() { return new Stripe(billingKey(), { apiVersion: '2026-06-24.dahlia' }) }

// Called when a user returns from Stripe checkout. It confirms the payment with Stripe and activates Pro right away,
// so the user does not have to wait for the webhook. Idempotent, and it only ever upgrades (never downgrades).
export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { sessionId } = await req.json().catch(() => ({}))
    if (typeof sessionId !== 'string' || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
      return NextResponse.json({ error: 'invalid_session' }, { status: 400 })
    }

    const stripe = getStripe()
    const session = await stripe.checkout.sessions.retrieve(sessionId)
    const owner = session.metadata?.userId || null
    // A signed-in purchase must belong to this user. A guest purchase (no owner) may be claimed below.
    if (owner && owner !== user.id) return NextResponse.json({ error: 'forbidden' }, { status: 403 })

    const settled = session.status === 'complete' && (session.payment_status === 'paid' || session.payment_status === 'no_payment_required')
    if (!settled || session.mode !== 'subscription') return NextResponse.json({ isPro: false, pending: true })

    // A Checkout Session stays complete and paid after its subscription is cancelled, so replaying an old
    // session must not re-grant Pro: check that the subscription itself is still live.
    const subscriptionId = typeof session.subscription === 'string' ? session.subscription : session.subscription?.id
    if (!subscriptionId) return NextResponse.json({ isPro: false, pending: true })
    const subscription = await stripe.subscriptions.retrieve(subscriptionId)
    if (subscription.status !== 'active' && subscription.status !== 'trialing') {
      return NextResponse.json({ isPro: false, pending: false, error: 'subscription_inactive' })
    }

    const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id
    if (!owner) {
      // Guest purchase by someone who already had an account: only the owner of the verified email can claim it.
      if (!customerId) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
      const customer = await stripe.customers.retrieve(customerId)
      const customerOwner = 'deleted' in customer && customer.deleted ? null : customer.metadata?.userId
      const ok = canClaimGuestPurchase({
        paidEmail: session.customer_details?.email,
        userEmail: user.email,
        userEmailConfirmed: Boolean(user.email_confirmed_at),
        customerOwner,
        userId: user.id,
      })
      if (!ok) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
    }

    const svc = createServiceClient()
    const { data: before } = await svc.from('profiles').select('plan, stripe_customer_id').eq('id', user.id).single()
    if (isProPlan(before?.plan)) return NextResponse.json({ isPro: true })
    // Never silently replace a different billing customer: that would orphan an existing subscription.
    if (!owner && before?.stripe_customer_id && customerId && before.stripe_customer_id !== customerId) {
      return NextResponse.json({ error: 'billing_conflict', message: 'Your account already has billing set up. Email hello@gethayven.com and we will link this purchase.' }, { status: 409 })
    }

    const plan = planForSession(session)
    const { error } = await svc.from('profiles').update({ plan, ...(customerId ? { stripe_customer_id: customerId } : {}) }).eq('id', user.id)
    if (error) {
      console.error('[checkout/confirm] update failed:', error)
      return NextResponse.json({ isPro: false, pending: true })
    }
    if (!owner && customerId) await stripe.customers.update(customerId, { metadata: { userId: user.id } })
    await serverTrack('subscription_activated', user.id, { plan, source_feature: session.metadata?.source ?? null, paywall_reason: session.metadata?.reason ?? null }, session.id)
    return NextResponse.json({ isPro: true })
  } catch (err) {
    console.error('[checkout/confirm] error:', err)
    return NextResponse.json({ isPro: false, pending: true })
  }
}
