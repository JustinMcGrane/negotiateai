import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { isProPlan } from '@/lib/entitlements/policy'
import { serverTrack } from '@/lib/analytics-server'

function getStripe() { return new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2026-06-24.dahlia' }) }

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

    const session = await getStripe().checkout.sessions.retrieve(sessionId)
    // The session must belong to this signed-in user.
    if (session.metadata?.userId !== user.id) return NextResponse.json({ error: 'forbidden' }, { status: 403 })

    const settled = session.status === 'complete' && (session.payment_status === 'paid' || session.payment_status === 'no_payment_required')
    if (!settled || session.mode !== 'subscription') return NextResponse.json({ isPro: false, pending: true })

    const svc = createServiceClient()
    const { data: before } = await svc.from('profiles').select('plan').eq('id', user.id).single()
    if (isProPlan(before?.plan)) return NextResponse.json({ isPro: true })

    const plan = session.metadata?.priceId === process.env.STRIPE_ELITE_PRICE_ID ? 'elite' : 'pro'
    const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id
    const { error } = await svc.from('profiles').update({ plan, ...(customerId ? { stripe_customer_id: customerId } : {}) }).eq('id', user.id)
    if (error) {
      console.error('[checkout/confirm] update failed:', error)
      return NextResponse.json({ isPro: false, pending: true })
    }
    await serverTrack('subscription_activated', user.id, { plan, source_feature: session.metadata?.source ?? null, paywall_reason: session.metadata?.reason ?? null }, session.id)
    return NextResponse.json({ isPro: true })
  } catch (err) {
    console.error('[checkout/confirm] error:', err)
    return NextResponse.json({ isPro: false, pending: true })
  }
}
