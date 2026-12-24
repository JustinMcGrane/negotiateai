import { acceptsEvent, billingKey } from "@/lib/billing-guard";
import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createServiceClient } from '@/lib/supabase/server'
import { isProPlan } from '@/lib/entitlements/policy'
import { serverTrack } from '@/lib/analytics-server'

function getStripe() { return new Stripe(billingKey(), { apiVersion: '2026-06-24.dahlia' }) }


export async function POST(req: NextRequest) {
  const body = await req.text()
  const sig = req.headers.get('stripe-signature')!

  let event: Stripe.Event
  try {
    event = getStripe().webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!)
    if (!acceptsEvent(event.livemode)) throw new Error("Wrong Stripe environment.");
  } catch (e) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  if (
    event.type === 'customer.subscription.created' ||
    event.type === 'customer.subscription.updated' ||
    event.type === 'customer.subscription.deleted'
  ) {
    const eventSub = event.data.object as Stripe.Subscription
    // Stripe events can arrive out of order: act on the subscription's current state, not the event's snapshot.
    let sub: Stripe.Subscription
    try {
      sub = await getStripe().subscriptions.retrieve(eventSub.id)
    } catch (e) {
      console.error('[webhook] Failed to retrieve subscription', eventSub.id, e)
      return NextResponse.json({ error: 'Subscription lookup failed' }, { status: 500 })
    }
    const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id
    const supabase = createServiceClient()

    // Optional owner bypass: set OWNER_EMAIL in the server environment to keep that
    // account from being downgraded when Stripe reports a cancelled subscription.
    // Unset OWNER_EMAIL disables the bypass.
    const { data: profileCheck } = await supabase.from('profiles').select('id, email, plan').eq('stripe_customer_id', customerId).single()
    const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase()
    const isOwner = Boolean(ownerEmail && profileCheck?.email?.trim().toLowerCase() === ownerEmail)
    const wasPro = isProPlan(profileCheck?.plan)

    if (sub.status === 'active' || sub.status === 'trialing') {
      const priceId = sub.items.data[0]?.price.id
      const plan = priceId === process.env.STRIPE_ELITE_PRICE_ID ? 'elite' : 'pro'
      const { error } = await supabase.from('profiles').update({ plan }).eq('stripe_customer_id', customerId)
      if (error) {
        console.error('[webhook] Failed to upgrade profile for customer', customerId, error)
        return NextResponse.json({ error: 'Profile update failed' }, { status: 500 })
      }
      // Count the conversion once: only when the account actually moves from free to paid.
      if (!wasPro) await serverTrack('subscription_activated', profileCheck?.id, { plan, trial: sub.status === 'trialing' }, event.id)
    } else if (!isOwner && (sub.status === 'canceled' || sub.status === 'unpaid')) {
      // A canceled older subscription must not revoke an active replacement.
      const others = await getStripe().subscriptions.list({ customer: customerId, status: 'all', limit: 100 })
      if (others.has_more) return NextResponse.json({ error: 'Subscription history needs review' }, { status: 500 })
      if (others.data.some(s => s.id !== sub.id && ['active', 'trialing', 'past_due'].includes(s.status))) {
        return NextResponse.json({ received: true })
      }
      // past_due is intentionally NOT downgraded: Stripe keeps retrying the card for several days,
      // and a temporary card failure should not instantly lock out a paying customer.
      const { error } = await supabase.from('profiles').update({ plan: 'free' }).eq('stripe_customer_id', customerId)
      if (error) {
        console.error('[webhook] Failed to downgrade profile for customer', customerId, error)
        return NextResponse.json({ error: 'Profile update failed' }, { status: 500 })
      }
      if (wasPro) await serverTrack('subscription_cancelled', profileCheck?.id, { status: sub.status }, event.id)
    }
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session
    const userId = session.metadata?.userId
    const supabase = createServiceClient()
    let currentPrice = session.metadata?.priceId
    if (session.mode === 'subscription') {
      const id = typeof session.subscription === 'string' ? session.subscription : session.subscription?.id
      if (!id) return NextResponse.json({ received: true })
      const current = await getStripe().subscriptions.retrieve(id)
      currentPrice = current.items.data[0]?.price.id ?? currentPrice
      if (!['active', 'trialing'].includes(current.status)) return NextResponse.json({ received: true })
    }
    const isReport = session.mode === 'payment'
    let plan: string
    if (isReport) {
      plan = 'report'
    } else if (currentPrice && currentPrice === process.env.STRIPE_ELITE_PRICE_ID) {
      plan = 'elite'
    } else {
      plan = 'pro'
    }
    const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id

    if (userId) {
      const { data: before } = await supabase.from('profiles').select('plan').eq('id', userId).single()
      // A one-time report purchase must never overwrite an existing Pro/elite plan.
      const nextPlan = isReport && isProPlan(before?.plan) ? before?.plan : plan
      const { error } = await supabase
        .from('profiles')
        .update({ plan: nextPlan, ...(customerId && !isReport ? { stripe_customer_id: customerId } : {}) })
        .eq('id', userId)
      if (error) {
        console.error('[webhook] Failed to update profile for user', userId, error)
        return NextResponse.json({ error: 'Profile update failed' }, { status: 500 })
      } else if (!isReport && !isProPlan(before?.plan)) {
        await serverTrack('subscription_activated', userId, {
          plan,
          source_feature: session.metadata?.source ?? null,
          paywall_reason: session.metadata?.reason ?? null,
        }, event.id)
      }
    } else if (customerId) {
      // Guest checkout — account will be created on /upgrade/success.
      // Store stripe_customer_id now so the profile update on account creation can match it.
    }
  }

  return NextResponse.json({ received: true })
}
