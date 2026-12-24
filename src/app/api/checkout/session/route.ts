import { billingKey } from "@/lib/billing-guard";
import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'
import { allowRequest, clientIp } from '@/lib/rate-limit'

function getStripe() { return new Stripe(billingKey(), { apiVersion: '2026-06-24.dahlia' }) }

export async function GET(req: NextRequest) {
  const sessionId = new URL(req.url).searchParams.get('id')
  if (!sessionId || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
    return NextResponse.json({ error: 'Missing session id' }, { status: 400 })
  }
  if (!allowRequest(`checkout-session:${clientIp(req)}`, 20, 60_000)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }

  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId)
    const settled = session.status === 'complete' && (session.payment_status === 'paid' || session.payment_status === 'no_payment_required')
    if (!settled) return NextResponse.json({ error: 'Checkout is not complete' }, { status: 402 })

    // Never return the payer email to an unauthenticated caller who only has a Checkout Session ID.
    // Guest post-checkout setup still works: /api/checkout/complete reads the email from Stripe.
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const email = session.customer_details?.email || ''
    const ownerId = session.metadata?.userId || ''
    const emailMatches = Boolean(user?.email && email && user.email.toLowerCase() === email.toLowerCase())
    const ownerMatches = Boolean(user && ownerId && ownerId === user.id)

    if (user && (ownerMatches || emailMatches) && email) {
      return NextResponse.json({ settled: true, email })
    }
    return NextResponse.json({ settled: true })
  } catch {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 })
  }
}
