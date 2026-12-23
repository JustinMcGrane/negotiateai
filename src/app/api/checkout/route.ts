import { subscriptionCheckout, billingOrigin, billingKey } from "@/lib/billing-guard";
import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { safeInternalPath } from '@/lib/acquisition'
import { isProPlan } from '@/lib/entitlements/policy'
import { isAllowedPrice } from '@/lib/checkout-plan'
import { PRO_TRIAL_DAYS, trialDaysForPrice } from '@/lib/entitlements/server'
import { allowRequest, clientIp } from '@/lib/rate-limit'

function getStripe() { return new Stripe(billingKey(), { apiVersion: '2026-06-24.dahlia' }) }

// Adds a query flag to an internal path without disturbing existing query parameters.
function withFlag(path: string, key: string, value: string) {
  const url = new URL(path, 'https://placeholder.invalid')
  url.searchParams.set(key, value)
  return `${url.pathname}${url.search}`
}

export async function POST(req: NextRequest) {
  try {
    const { priceId, returnPath, source, reason } = await req.json()

    if (!priceId) {
      return NextResponse.json({ error: 'Missing priceId' }, { status: 400 })
    }
    // Only prices Hayven sells. A browser could otherwise start checkout for any active price in the Stripe account.
    if (!isAllowedPrice(priceId)) {
      return NextResponse.json({ error: 'Unknown price' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    // Guest checkout creates a Stripe session with no account attached, so cap unauthenticated starts.
    if (!user && !allowRequest(`checkout-guest:${clientIp(req)}`, 8, 10 * 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
    }
    if (user && !allowRequest(`checkout-user:${user.id}`, 20, 10 * 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
    }

    const baseUrl = billingOrigin(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000')
    const isOneTime = priceId === process.env.STRIPE_REPORT_PRICE_ID
    const isGuest = !user

    // Prevent duplicate subscriptions and reuse the existing Stripe customer.
    let stripeCustomerId: string | null = null
    if (user) {
      const { data: profile, error: lookupError } = await createServiceClient()
        .from('profiles').select('plan, stripe_customer_id').eq('id', user.id).single()
      if (lookupError) throw lookupError
      if (!isOneTime && isProPlan(profile?.plan)) {
        return NextResponse.json({ error: 'already_subscribed' }, { status: 409 })
      }
      stripeCustomerId = profile?.stripe_customer_id ?? null
    }

    // Only ever redirect to our own internal paths (no open redirects).
    const back = safeInternalPath(returnPath, '/dashboard')
    // {CHECKOUT_SESSION_ID} is a literal Stripe template, so it is appended after the URL is built.
    const successUrl = isGuest
      ? `${baseUrl}/upgrade/success?session_id={CHECKOUT_SESSION_ID}`
      : `${baseUrl}${withFlag(back, 'upgraded', '1')}&session_id={CHECKOUT_SESSION_ID}`
    const cancelUrl = `${baseUrl}${withFlag(back === '/dashboard' ? '/upgrade' : back, 'checkout', 'cancelled')}`

    const trialDays = trialDaysForPrice(priceId)
    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      mode: isOneTime ? 'payment' : 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        userId: user?.id || '',
        priceId,
        source: typeof source === 'string' ? source.slice(0, 60) : '',
        reason: typeof reason === 'string' ? reason.slice(0, 60) : '',
      },
      ...(stripeCustomerId ? { customer: stripeCustomerId } : user?.email ? { customer_email: user.email } : {}),
    }

    if (trialDays > 0) {
      sessionParams.subscription_data = {
        trial_period_days: PRO_TRIAL_DAYS,
        trial_settings: { end_behavior: { missing_payment_method: 'cancel' } },
      }
    }

    let session: Stripe.Checkout.Session
    try {
      if (user && !isOneTime) {
        const subscription = await subscriptionCheckout(getStripe(), user.id, sessionParams)
        if (!subscription) return NextResponse.json({ error: 'already_subscribed' }, { status: 409 })
        session = subscription
      } else {
        session = await getStripe().checkout.sessions.create(sessionParams)
      }
    } catch (e) {
      const err = e as { code?: string; param?: string }
      // A saved customer id that Stripe no longer knows (for example created in another mode) must not block a purchase.
      if (isOneTime && stripeCustomerId && (err.code === 'resource_missing' || err.param === 'customer')) {
        const { customer: _stale, ...rest } = sessionParams
        void _stale
        session = await getStripe().checkout.sessions.create({ ...rest, ...(user?.email ? { customer_email: user.email } : {}) })
      } else {
        throw e
      }
    }

    return NextResponse.json({ url: session.url })
  } catch (e) {
    const err = e as { type?: string; code?: string; message?: string }
    console.error('checkout failed', err.type, err.code, err.message)
    return NextResponse.json({ error: 'Checkout failed' }, { status: 500 })
  }
}
