import { billingOrigin, billingKey } from "@/lib/billing-guard";
import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient, createServiceClient } from '@/lib/supabase/server'

function getStripe() { return new Stripe(billingKey(), { apiVersion: '2026-06-24.dahlia' }) }

// Opens the Stripe Customer Portal so a subscriber can cancel, update their card or see invoices.
// The customer id is read server-side from the signed-in user's own profile: it is never taken from the request.
export async function POST() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

    const { data: profile } = await createServiceClient()
      .from('profiles').select('stripe_customer_id').eq('id', user.id).single()
    if (!profile?.stripe_customer_id) {
      return NextResponse.json({ error: 'no_customer' }, { status: 404 })
    }

    const baseUrl = billingOrigin(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000')
    const session = await getStripe().billingPortal.sessions.create({
      customer: profile.stripe_customer_id,
      return_url: `${baseUrl}/account/billing`,
    })
    return NextResponse.json({ url: session.url })
  } catch (e) {
    const err = e as { code?: string; type?: string; message?: string }
    console.error('billing-portal failed', err.type, err.code, err.message)
    return NextResponse.json({ error: 'portal_failed' }, { status: 500 })
  }
}
