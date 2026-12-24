import { billingKey } from "@/lib/billing-guard";
import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createServiceClient } from '@/lib/supabase/server'
import { planForSession } from '@/lib/checkout-plan'

function getStripe() { return new Stripe(billingKey(), { apiVersion: '2026-06-24.dahlia' }) }

function sessionSettled(session: Stripe.Checkout.Session) {
  return session.status === 'complete' && (session.payment_status === 'paid' || session.payment_status === 'no_payment_required')
}

// Guest checkout only: creates a NEW account for the email used at checkout and attaches the purchase to it.
// It never changes an existing account. Someone who already has an account signs in instead, and
// /api/checkout/confirm attaches the purchase after checking that their verified email matches the payment.
export async function POST(req: NextRequest) {
  const { session_id, password } = await req.json().catch(() => ({}))
  if (typeof session_id !== 'string' || !/^cs_[A-Za-z0-9_]+$/.test(session_id) || !password) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
  }
  if (typeof password !== 'string' || password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 })
  }

  try {
    const stripe = getStripe()
    const session = await stripe.checkout.sessions.retrieve(session_id)
    if (!sessionSettled(session)) {
      return NextResponse.json({ error: 'Checkout is not complete' }, { status: 402 })
    }
    if (session.mode === 'subscription') {
      const id = typeof session.subscription === 'string' ? session.subscription : session.subscription?.id
      if (!id || !['active', 'trialing'].includes((await stripe.subscriptions.retrieve(id)).status)) {
        return NextResponse.json({ error: 'Subscription is inactive' }, { status: 409 })
      }
    }
    // Purchases made while signed in are attached by /api/checkout/confirm, not here.
    if (session.metadata?.userId) {
      return NextResponse.json({ error: 'This purchase belongs to an existing account. Sign in to continue.', code: 'signed_in_purchase' }, { status: 409 })
    }
    const email = session.customer_details?.email
    if (!email) return NextResponse.json({ error: 'No email on session' }, { status: 400 })

    const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id
    const plan = planForSession(session)

    // Single use: once a purchase is attached to an account, its session cannot set up another one.
    if (customerId) {
      const customer = await stripe.customers.retrieve(customerId)
      if (!('deleted' in customer && customer.deleted) && customer.metadata?.userId) {
        return NextResponse.json({ error: 'This purchase is already set up. Sign in with your email to use it.', code: 'already_completed' }, { status: 409 })
      }
    }

    const supabase = createServiceClient()
    const { data: created, error: createError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })

    if (createError) {
      if (createError.message.toLowerCase().includes('already')) {
        // Never upgrade or re-link an existing account from a guest session: anyone can type any email at checkout.
        return NextResponse.json({
          error: 'An account with this email already exists. Sign in and your purchase will be added to it.',
          code: 'account_exists',
        }, { status: 409 })
      }
      console.error('[checkout/complete] createUser failed:', createError.message)
      return NextResponse.json({ error: 'Could not create the account' }, { status: 400 })
    }

    const userId = created?.user?.id
    if (!userId) return NextResponse.json({ error: 'Could not create the account' }, { status: 500 })

    await supabase.from('profiles').update({
      plan,
      ...(customerId ? { stripe_customer_id: customerId } : {}),
    }).eq('id', userId)

    if (customerId) {
      await stripe.customers.update(customerId, { metadata: { userId } })
    }

    return NextResponse.json({ email })
  } catch (e) {
    const err = e as { type?: string; code?: string; message?: string }
    console.error('[checkout/complete]', err.type, err.code, err.message)
    return NextResponse.json({ error: 'Failed to complete setup' }, { status: 500 })
  }
}
