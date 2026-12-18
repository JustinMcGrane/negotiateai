import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { canUseFeature, getEntitlementContext, trialDaysForPrice } from '@/lib/entitlements/server'
import { FEATURES, FREE_JOB_APPLICATION_LIMIT, type FeatureId } from '@/lib/entitlements/policy'

export const dynamic = 'force-dynamic'

// What the signed-in user may do right now. The UI renders from this; the server re-checks on every action.
export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const trialDays = trialDaysForPrice(process.env.NEXT_PUBLIC_STRIPE_PRO_PRICE_ID)
    if (!user) return NextResponse.json({ authenticated: false, plan: 'free', isPro: false, features: {}, trialDays })

    const ctx = await getEntitlementContext(user.id)
    const ids = Object.keys(FEATURES) as FeatureId[]
    const decisions = await Promise.all(ids.map(id => canUseFeature(ctx, id)))
    const features: Record<string, unknown> = {}
    ids.forEach((id, i) => {
      const d = decisions[i]
      features[id] = { allowed: d.allowed, remaining: d.remaining, limit: d.limit, used: d.used, period: d.period, reason: d.reason, label: FEATURES[id].label }
    })

    const svc = createServiceClient()
    const { count } = await svc.from('job_applications').select('id', { count: 'exact', head: true }).eq('user_id', user.id)

    return NextResponse.json({
      authenticated: true,
      plan: ctx.plan,
      isPro: ctx.plan === 'pro',
      legacy: ctx.legacy,
      features,
      jobApplications: { used: count ?? 0, limit: ctx.plan === 'pro' ? null : FREE_JOB_APPLICATION_LIMIT },
      trialDays,
    })
  } catch (err) {
    console.error('[entitlements] error:', err)
    return NextResponse.json({ error: 'entitlements_unavailable' }, { status: 500 })
  }
}
