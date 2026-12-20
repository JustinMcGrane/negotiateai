import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createServiceClient } from '@/lib/supabase/server'

function getStripe() { return new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2026-06-24.dahlia' }) }

function sessionSettled(session: Stripe.Checkout.Session) {
  return session.status === 'complete' && (session.payment_status === 'paid' || session.payment_status === 'no_payment_required')
}

export async function POST(req: NextRequest) {
  const { session_id, password } = await req.json()
  if (!session_id || !password) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
  }
  if (typeof password !== 'string' || password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 })
  }

  try {
    const session = await getStripe().checkout.sessions.retrieve(session_id)
    if (!sessionSettled(session)) {
      return NextResponse.json({ error: 'Checkout is not complete' }, { status: 402 })
    }
    const email = session.customer_details?.email
    if (!email) return NextResponse.json({ error: 'No email on session' }, { status: 400 })

    const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id
    const priceId = session.metadata?.priceId
    const plan = priceId === process.env.STRIPE_ELITE_PRICE_ID ? 'elite' : 'pro'

    const supabase = createServiceClient()

    const { data: created, error: createError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })

    let userId = created?.user?.id ?? null

    if (createError) {
      if (!createError.message.toLowerCase().includes('already')) {
        return NextResponse.json({ error: createError.message }, { status: 400 })
      }
      const { data: existing } = await supabase.from('profiles').select('id').eq('email', email).maybeSingle()
      userId = existing?.id ?? null
      if (!userId) {
        return NextResponse.json({ error: 'An account with this email already exists. Sign in to finish upgrading.' }, { status: 409 })
      }
    }

    if (!userId) return NextResponse.json({ error: 'Could not create the account' }, { status: 500 })

    await supabase.from('profiles').update({
      plan,
      ...(customerId ? { stripe_customer_id: customerId } : {}),
    }).eq('id', userId)

    if (customerId) {
      await getStripe().customers.update(customerId, { metadata: { userId } })
    }

    return NextResponse.json({ email })
  } catch (e) {
    console.error('[checkout/complete]', e)
    return NextResponse.json({ error: 'Failed to complete setup' }, { status: 500 })
  }
}
