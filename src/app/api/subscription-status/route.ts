import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isProPlan } from '@/lib/entitlements/policy'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({
        subscribed: false,
        userId: null,
        plan: 'free',
        isPro: false,
        canAnalyze: false,
      })
    }

    const { data } = await supabase
      .from('profiles')
      .select('plan')
      .eq('id', user.id)
      .single()

    const plan = (data?.plan ?? 'free').toLowerCase()
    // /api/analyze is Pro-only (pro/elite). A one-time "report" purchase is not Pro.
    const isPro = isProPlan(plan)
    return NextResponse.json({
      subscribed: isPro,
      userId: user.id,
      plan,
      isPro,
      canAnalyze: isPro,
    })
  } catch {
    return NextResponse.json({ subscribed: false, plan: 'free', isPro: false, canAnalyze: false })
  }
}
