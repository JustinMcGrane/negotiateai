import { billingKey } from "@/lib/billing-guard";
import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient, createServiceClient } from '@/lib/supabase/server'

function getStripe() { return new Stripe(billingKey(), { apiVersion: '2026-06-24.dahlia' }) }

// Subscription states that can still produce a charge. Each one must be cancelled before the account goes away,
// otherwise a deleted user keeps being billed and the webhook can no longer find their profile.
const BILLABLE: Stripe.Subscription.Status[] = ['active', 'trialing', 'past_due', 'unpaid', 'incomplete']

export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const svc = createServiceClient()
  const { data: profile } = await svc.from('profiles').select('stripe_customer_id').eq('id', user.id).maybeSingle()
  const customerId = profile?.stripe_customer_id

  if (customerId) {
    try {
      const stripe = getStripe()
      const subs = await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 100 })
      for (const sub of subs.data) {
        if (BILLABLE.includes(sub.status)) await stripe.subscriptions.cancel(sub.id)
      }
    } catch (e) {
      const err = e as { type?: string; code?: string; message?: string }
      // A customer that no longer exists in Stripe cannot bill anyone, so deletion may continue.
      if (err.code !== 'resource_missing') {
        console.error('[account/delete] could not cancel subscription', err.type, err.code, err.message)
        return NextResponse.json({
          error: 'We could not cancel your subscription, so your account was not deleted. Please try again, or email hello@gethayven.com and we will do it for you.',
        }, { status: 502 })
      }
    }
  }

  const { error } = await svc.auth.admin.deleteUser(user.id)
  if (error) {
    console.error('[account/delete]', error)
    return NextResponse.json({ error: 'Could not delete the account' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
